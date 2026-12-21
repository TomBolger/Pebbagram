// Generated from strings.json by tools/build-i18n.mjs: edit that file, not this.
#include "i18n.h"

#include <pebble.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define I18N_RU_BLOB_SIZE 3043
#define I18N_SALT 0x9e3779b9u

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
  {0x011d, 877},
  {0x0231, 1170},
  {0x0326, 1872},
  {0x065f, 1093},
  {0x098d, 426},
  {0x0ab4, 2004},
  {0x0cb9, 1278},
  {0x0d0d, 2225},
  {0x135f, 692},
  {0x1561, 2516},
  {0x16d5, 2913},
  {0x1a47, 491},
  {0x1ae4, 923},
  {0x1b0e, 104},
  {0x1d1e, 1790},
  {0x21bd, 1687},
  {0x232f, 333},
  {0x2526, 513},
  {0x25c3, 1131},
  {0x25c6, 1234},
  {0x2802, 139},
  {0x2d9c, 2533},
  {0x2fde, 2584},
  {0x3082, 828},
  {0x315b, 1757},
  {0x359b, 1632},
  {0x3a72, 286},
  {0x3fa8, 312},
  {0x404e, 2411},
  {0x41f8, 2346},
  {0x42bb, 453},
  {0x47d1, 910},
  {0x4a40, 2672},
  {0x4b9e, 2106},
  {0x4baf, 374},
  {0x4def, 988},
  {0x4e3d, 705},
  {0x4eed, 2698},
  {0x5046, 2214},
  {0x50aa, 2804},
  {0x516d, 1967},
  {0x51c8, 1527},
  {0x5292, 1013},
  {0x532f, 2564},
  {0x5376, 1475},
  {0x5828, 2056},
  {0x588a, 1595},
  {0x5a4a, 52},
  {0x5a62, 2091},
  {0x5dd0, 1007},
  {0x5fdf, 1114},
  {0x6179, 2294},
  {0x624d, 2819},
  {0x6832, 2359},
  {0x6a02, 139},
  {0x6b1a, 1377},
  {0x6e1f, 247},
  {0x72e3, 571},
  {0x7483, 936},
  {0x7542, 2843},
  {0x776c, 1298},
  {0x7823, 893},
  {0x78b6, 1298},
  {0x7a89, 791},
  {0x7aa5, 1906},
  {0x7b8a, 640},
  {0x7efd, 2267},
  {0x849a, 2456},
  {0x8649, 1804},
  {0x8737, 1201},
  {0x87c4, 2614},
  {0x89a8, 1347},
  {0x8e24, 955},
  {0x9415, 68},
  {0x9acc, 2281},
  {0x9b32, 841},
  {0x9c83, 2724},
  {0x9eee, 726},
  {0x9f85, 2142},
  {0xa0cf, 1325},
  {0xa224, 38},
  {0xa39d, 1058},
  {0xa3bf, 605},
  {0xab38, 1497},
  {0xae2f, 2173},
  {0xb175, 2771},
  {0xb499, 2333},
  {0xb94d, 536},
  {0xbd16, 1254},
  {0xc1c4, 2748},
  {0xc394, 1069},
  {0xc407, 2256},
  {0xc648, 2791},
  {0xc7d9, 666},
  {0xc80f, 1659},
  {0xc887, 763},
  {0xc99e, 2593},
  {0xca1c, 165},
  {0xca72, 0},
  {0xcd3a, 1432},
  {0xcebf, 1958},
  {0xcef2, 468},
  {0xcff2, 2430},
  {0xd04e, 1396},
  {0xd2d8, 2644},
  {0xd41b, 1028},
  {0xd86d, 1545},
  {0xd9c3, 620},
  {0xe095, 206},
  {0xe18b, 1722},
  {0xe1ad, 877},
  {0xe5ad, 1527},
  {0xea8e, 2238},
  {0xefa4, 2383},
  {0xf296, 2908},
  {0xf97f, 1024},
  {0xfa2c, 2035},
  {0xfdbe, 126},
  {0xff9e, 357},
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
      (locale[2] != '\0' && locale[2] != '_' && locale[2] != '-')) {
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
