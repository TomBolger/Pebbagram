// Generates the watch (C) and phone (JS) translation tables from strings.json.
//
//   node tools/build-i18n.mjs      (run from the repository root)
//
// strings.json is the single place where translations are edited; the generated
// files are committed so the Pebble build itself needs no extra tooling.
//
// The Russian strings are written to resources/data/i18n_ru.bin (a raw resource)
// instead of being compiled into the app image. Emery and Gabbro have only a
// small margin under the 64 KB PebbleProcessInfo.load_size limit, and the app
// reads the resource into a static buffer once at start-up.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const data = JSON.parse(readFileSync('strings.json', 'utf8'));
const merged = Object.assign({}, data.common, data.clay, data.phone || {});

function cEscape(s) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

function jsEscape(s) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

const keys = Object.keys(data.common).sort((a, b) => a.localeCompare(b, 'en'));

// --- Russian string blob (deduplicated, NUL-terminated UTF-8) ----------------
const parts = [];
const offsets = new Map();
let blobLength = 0;
for (const key of keys) {
  const text = data.common[key];
  if (!offsets.has(text)) {
    const bytes = Buffer.from(text, 'utf8');
    offsets.set(text, blobLength);
    parts.push(bytes, Buffer.from([0]));
    blobLength += bytes.length + 1;
  }
  if (blobLength > 65535) {
    throw new Error('Russian string blob does not fit in 16-bit offsets');
  }
}
const blob = Buffer.concat(parts);

// 16-bit FNV-1a hash of the English key. A salt is picked so all keys hash
// distinctly; the table then only needs {hash, offset} (4 bytes per entry)
// instead of an English pointer plus a Russian pointer (8 bytes).
function fnv1a16(text, salt) {
  const bytes = Buffer.from(text, 'utf8');
  let h = (2166136261 ^ salt) >>> 0;
  for (const byte of bytes) {
    h ^= byte;
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  return h & 0xffff;
}

let salt = 0;
let hashByKey = null;
for (let attempt = 0; attempt < 100000 && !hashByKey; attempt++) {
  const candidate = (0x9e3779b9 + attempt * 0x01000193) >>> 0;
  const seen = new Set();
  const map = new Map();
  let ok = true;
  for (const key of keys) {
    const h = fnv1a16(key, candidate);
    if (seen.has(h)) {
      ok = false;
      break;
    }
    seen.add(h);
    map.set(key, h);
  }
  if (ok) {
    salt = candidate;
    hashByKey = map;
  }
}
if (!hashByKey) {
  throw new Error('no collision-free 16-bit hash salt found');
}
const orderedKeys = keys.slice().sort((a, b) => hashByKey.get(a) - hashByKey.get(b));
const cRows = orderedKeys
  .map((key) => `  {0x${hashByKey.get(key).toString(16).padStart(4, '0')}, ${offsets.get(data.common[key])}},`)
  .join('\n');

const c = `// Generated from strings.json by tools/build-i18n.mjs: edit that file, not this.
#include "i18n.h"

#include <pebble.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define I18N_RU_BLOB_SIZE ${blob.length}
#define I18N_SALT 0x${salt.toString(16)}u

typedef struct {
  uint16_t hash;
  uint16_t offset;
} I18nEntry;

// The Russian text is stored in the I18N_RU raw resource
// (resources/data/i18n_ru.bin) rather than in the app image: Emery and Gabbro
// only have a small margin under the 64 KB PebbleProcessInfo.load_size and
// virtual_size limits. Each entry points into the blob that is loaded into the
// heap at start-up, keyed by a 16-bit hash of the English text used at the call
// sites (_("Sending...")). Keeping the blob on the heap (only on Russian
// watches) means it is not counted in PebbleProcessInfo.virtual_size
// (.text+.data+.bss), and the table costs 4 bytes per string instead of 8.
static const I18nEntry s_entries[] = {
${cRows}
};

static char *s_ru_blob;
static bool s_ru;
static const char *s_last_en;
static const char *s_last_out;

void i18n_init(const char *locale) {
  ResHandle handle;
  size_t size;
  s_ru = false;
  s_last_en = NULL;
  s_last_out = NULL;
  if (!locale || locale[0] != 'r' || locale[1] != 'u' ||
      (locale[2] != '\\0' && locale[2] != '_' && locale[2] != '-')) {
    return;
  }
  handle = resource_get_handle(RESOURCE_ID_I18N_RU);
  size = handle ? resource_size(handle) : 0;
  if (size != I18N_RU_BLOB_SIZE) {
    return;
  }
  if (s_ru_blob) {
    free(s_ru_blob);
    s_ru_blob = NULL;
  }
  s_ru_blob = (char *)malloc(size);
  if (!s_ru_blob) {
    return;
  }
  if (resource_load(handle, (uint8_t *)s_ru_blob, size) != size) {
    free(s_ru_blob);
    s_ru_blob = NULL;
    return;
  }
  s_ru = true;
}

bool i18n_is_ru(void) {
  return s_ru;
}

static uint16_t i18n_hash(const char *text) {
  uint32_t hash = 2166136261u ^ I18N_SALT;
  while (*text) {
    hash ^= (uint8_t)*text++;
    hash *= 16777619u;
  }
  hash ^= hash >> 16;
  return (uint16_t)(hash & 0xffffu);
}

const char *i18n_tr(const char *english) {
  size_t i;
  uint16_t hash;
  if (!english) {
    return "";
  }
  if (!s_ru) {
    return english;
  }
  // Literals are pooled, so the same call site hits this cache every frame.
  if (english == s_last_en) {
    return s_last_out;
  }
  hash = i18n_hash(english);
  for (i = 0; i < sizeof(s_entries) / sizeof(s_entries[0]); i++) {
    if (s_entries[i].hash == hash) {
      s_last_en = english;
      s_last_out = s_ru_blob + s_entries[i].offset;
      return s_last_out;
    }
  }
  s_last_en = english;
  s_last_out = english;
  return english;
}

bool i18n_starts_with(const char *text, const char *english_prefix) {
  const char *prefix = i18n_tr(english_prefix);
  size_t len;
  if (!text || !prefix) {
    return false;
  }
  len = strlen(prefix);
  return len > 0 && strncmp(text, prefix, len) == 0;
}

bool i18n_equals(const char *text, const char *english) {
  return text && strcmp(text, i18n_tr(english)) == 0;
}
`;

const jsKeys = Object.keys(merged).sort((a, b) => a.localeCompare(b, 'en'));
const jsRows = jsKeys
  .map((key) => `  '${jsEscape(key)}': '${jsEscape(merged[key])}',`)
  .join('\n');

const js = `// Phone-side localisation. The watch and the phone share some strings (statuses,
// the "Fwd from" quote header), so this table mirrors src/c/i18n.c; keep the two
// in sync (tools/build-i18n.mjs generates both from strings.json).
var strings = {
${jsRows}
};

var language = null;

function detect() {
  try {
    var info = Pebble.getActiveWatchInfo ? Pebble.getActiveWatchInfo() : null;
    language = info && info.language ? String(info.language) : '';
  } catch (e) {
    language = '';
  }
}

function isRu() {
  if (language === null) {
    detect();
  }
  return /^ru([_-]|$)/i.test(language);
}

// Returns the Russian text for an English key, or the key itself.
function t(english) {
  if (!isRu()) {
    return english;
  }
  return Object.prototype.hasOwnProperty.call(strings, english) ? strings[english] : english;
}

module.exports = {
  t: t,
  isRu: isRu
};
`;

mkdirSync('resources/data', { recursive: true });
writeFileSync('resources/data/i18n_ru.bin', blob);
writeFileSync('src/c/i18n.c', c, 'utf8');
writeFileSync('src/pkjs/i18n.js', js, 'utf8');
console.log(`wrote i18n_ru.bin (${blob.length} bytes), src/c/i18n.c (${keys.length} entries) and src/pkjs/i18n.js (${jsKeys.length} entries)`);
