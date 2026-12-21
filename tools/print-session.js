#!/usr/bin/env node
'use strict';

// Prints a GramJS StringSession for Pebblegram's "GramJS Session String" field.
//
//   npm install telegram
//   node tools/print-session.js            # choose QR (default) or phone + code
//   node tools/print-session.js --qr
//   node tools/print-session.js --phone
//
// API ID and API hash can come from the TELEGRAM_API_ID / TELEGRAM_API_HASH
// environment variables instead of being typed in. The resulting string is
// printed and written to pebblegram-session.txt in the current directory.
//
// The StringSession is a full account credential: anyone holding it can read
// and send messages as the user. Do not paste it anywhere except Pebblegram's
// settings page, and delete the text file afterwards.

const fs = require('fs');
const path = require('path');
const readline = require('readline');

function usage() {
  console.log([
    'Использование:',
    '  node tools/print-session.js          спросит способ входа (QR или телефон)',
    '  node tools/print-session.js --qr     вход по QR-коду (по умолчанию)',
    '  node tools/print-session.js --phone  вход по номеру телефона и коду',
    '',
    'Нужны Telegram API ID и API hash с https://my.telegram.org (API development tools).',
    'Их можно передать переменными окружения TELEGRAM_API_ID и TELEGRAM_API_HASH.',
    'Для QR прямо в терминале (необязательно): npm install qrcode-terminal'
  ].join('\n'));
}

function errorText(err) {
  return err && (err.errorMessage || err.message) ? (err.errorMessage || err.message) : String(err);
}

function ask(question, hidden) {
  return new Promise(function(resolve) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!hidden || !process.stdout.isTTY) {
      rl.question(question, function(answer) {
        rl.close();
        resolve(answer.trim());
      });
      return;
    }
    process.stdout.write(question);
    rl._writeToOutput = function(chunk) {
      if (chunk.indexOf('\n') !== -1 || chunk.indexOf('\r') !== -1) {
        process.stdout.write('\n');
      }
    };
    rl.question('', function(answer) {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function showQr(url) {
  let terminal = null;
  try {
    terminal = require('qrcode-terminal');
  } catch (err) {
    terminal = null;
  }
  if (terminal && typeof terminal.generate === 'function') {
    terminal.generate(url, { small: true }, function(qr) {
      console.log(qr);
    });
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    usage();
    return;
  }

  let gram;
  try {
    gram = {
      TelegramClient: require('telegram').TelegramClient,
      StringSession: require('telegram/sessions').StringSession
    };
  } catch (err) {
    console.error('Не найден пакет telegram (GramJS). Установите его: npm install telegram');
    process.exitCode = 1;
    return;
  }

  let apiId = Number(process.env.TELEGRAM_API_ID || '');
  let apiHash = String(process.env.TELEGRAM_API_HASH || '').trim();
  if (!apiId) {
    apiId = Number(await ask('Telegram API ID (my.telegram.org → API development tools): '));
  }
  if (!apiHash) {
    apiHash = await ask('Telegram API hash: ');
  }
  if (!Number.isFinite(apiId) || apiId <= 0 || !apiHash) {
    console.error('Нужны корректные Telegram API ID и API hash.');
    process.exitCode = 1;
    return;
  }

  let method = '';
  if (args.includes('--phone')) {
    method = 'phone';
  } else if (args.includes('--qr')) {
    method = 'qr';
  } else {
    const answer = await ask('Способ входа: [1] QR-код (по умолчанию), [2] номер телефона и код: ');
    method = answer === '2' || /^phone$/i.test(answer) ? 'phone' : 'qr';
  }

  const client = new gram.TelegramClient(new gram.StringSession(''), apiId, apiHash, {
    connectionRetries: 5,
    useWSS: true,
    deviceModel: 'Pebblegram session generator',
    systemVersion: process.platform + ' ' + process.arch,
    appVersion: '1.0'
  });

  console.log('\nПодключаюсь к Telegram...');
  await client.connect();

  let user;
  if (method === 'qr') {
    console.log('В Telegram на телефоне откройте: Настройки → Устройства → Подключить устройство,');
    console.log('и отсканируйте QR-код. Если QR в терминале не виден, откройте ссылку ниже в Telegram\n');
    user = await client.signInUserWithQrCode({ apiId: apiId, apiHash: apiHash }, {
      qrCode: async function(code) {
        const url = 'tg://login?token=' + code.token.toString('base64url');
        showQr(url);
        console.log('Ссылка для входа: ' + url + '\n');
      },
      password: async function(hint) {
        return await ask('Пароль двухэтапной проверки' + (hint ? ' (' + hint + ')' : '') + ': ', true);
      },
      onError: async function(err) {
        console.error('Telegram вернул ошибку: ' + errorText(err));
        return true;
      }
    });
  } else {
    const phone = await ask('Номер телефона в международном формате (например, +79161234567): ');
    user = await client.start({
      phoneNumber: async function() {
        return phone;
      },
      phoneCode: async function() {
        return await ask('Код подтверждения из Telegram: ');
      },
      password: async function(hint) {
        return await ask('Пароль двухэтапной проверки' + (hint ? ' (' + hint + ')' : '') + ': ', true);
      },
      onError: async function(err) {
        console.error('Telegram вернул ошибку: ' + errorText(err));
        return true;
      }
    });
  }

  const session = client.session.save();
  if (!session) {
    throw new Error('Не удалось получить StringSession.');
  }
  const who = user && (user.username ? '@' + user.username : (user.firstName || ('id ' + user.id)));
  console.log('\nВход выполнен' + (who ? ': ' + who : '') + '.');
  console.log('\nGramJS StringSession (вставьте её в настройках Pebblegram):\n');
  console.log(session + '\n');
  const file = path.resolve(process.cwd(), 'pebblegram-session.txt');
  fs.writeFileSync(file, session + '\n', { encoding: 'utf8', mode: 0o600 });
  console.log('Строка также сохранена в ' + file);
  console.log('Это секрет: не пересылайте его и удалите файл после вставки в Pebblegram.');

  try {
    await client.disconnect();
  } catch (err) {
    // already gone
  }
}

main().catch(function(err) {
  console.error('\nОшибка: ' + errorText(err));
  process.exitCode = 1;
});
