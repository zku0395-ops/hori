// 声の 台本（voice/daihon.md）を、data/hanashi.js から 作り直す：node kikitori/tools/daihon.js
const fs = require('fs');
const path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'data', 'hanashi.js'));
const kanji = (s) => s.replace(/\{([^|}]+)\|([^}]+)\}/g, '$1').replace(/[ 　]/g, '');
const kana = (s) => s.replace(/\{([^|}]+)\|([^}]+)\}/g, '$2').replace(/[ 　]/g, '');
let out = '# 声の 台本（ききとり めいじんへの みち）\n\n' +
  'この ファイルは `node kikitori/tools/daihon.js` で 作り直します（`data/hanashi.js` を 直したら 動かします）。\n\n' +
  '## 作り方（Google AI Studio）\n\n' +
  '1. Google AI Studio を 開き、「Generate speech（音声を作る）」を えらびます。\n' +
  '2. 「Single-speaker audio（1人の声）」に します。\n' +
  '3. 「Style instructions（読み方の指示）」に、下の「読み方の 指示」を 貼ります。\n' +
  '4. 「Text」に、話の「読む 文」を 貼り、▶ Run を 押します。\n' +
  '5. できた 音声を ダウンロードし、**ファイル名を 表の とおり**（`1-1.mp3` など）に して、`kikitori/voice/` に 置きます。\n' +
  '   - wav で 保存された ときは、Claude に「mp3 に して 入れて」と 頼めば 入れます。\n\n' +
  '音声ファイルが ない 話は、端末の 読み上げ（合成の 声）で 読みます。\n\n' +
  '## 読み方の 指示\n\n' +
  '```\nやさしい お姉さんの 声で、小学校 低学年の 子どもに 読み聞かせるように、ゆっくり、はっきり 読んでください。文と 文の 間は、1秒ほど あけてください。\n```\n\n' +
  '## 話の 一覧\n\n| ファイル名 | レベル | 題名 | 文字数 |\n|---|---|---|---|\n';
window.KIKITORI_DATA.forEach(t => { out += '| `' + t.id + '.mp3` | ' + t.lv + ' | ' + t.title + ' | ' + t.s.map(kana).join('').length + ' |\n'; });
out += '\n## 読む 文\n';
window.KIKITORI_DATA.forEach(t => {
  out += '\n### ' + t.id + '.mp3　' + t.title + '\n\n```\n' + t.s.map(kanji).join('\n') + '\n```\n';
});
fs.writeFileSync(path.join(__dirname, '..', 'voice', 'daihon.md'), out);
console.log('voice/daihon.md を 作りました（' + window.KIKITORI_DATA.length + '話）');
