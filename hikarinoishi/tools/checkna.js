/* ナビの ようせい「ルミ」の せりふ（data/navi/serifu.js）を たしかめて、
   先生用の 一覧（serifu.md）と、ある 音声ファイルの 一覧（voice.js）を 作る。
   つかいかた： node hikarinoishi/tools/checkna.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'navi');
const w = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'serifu.js'), 'utf8'), { window: w });
const N = w.NAVI; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const seen = {};
let md = '# ナビの ようせい「' + N.name + '」：せりふの 一覧\n\n- 「番号」は、音声ファイルの 名前に なります（例：`voice/n01.mp3`）。音声ファイルが ない せりふは、端末の 読み上げで 読みます。\n- 問題を といて いる 間は、話しません。\n- 直したい ものは、番号（例：「n12」）で 教えてください。\n\n| 番号 | 場面 | せりふ | 音声 |\n|---|---|---|---|\n';
// 音声ファイルの 名前：n01〜＝ルミの せりふ／s01〜＝オープニングの 場面の 声
const vdir = path.join(dir, 'voice'); const have = fs.existsSync(vdir) ? fs.readdirSync(vdir).filter((f) => /^[ns]\d+\.(mp3|wav)$/.test(f)) : [];
N.LINES.forEach((r) => {
  if (!/^n\d\d$/.test(r[0])) bad(r[0] + '：番号の 形');
  if (seen[r[0]]) bad(r[0] + '：番号が 重なって いる'); seen[r[0]] = 1;
  if (!r[2] || /[\u4e00-\u9fff]/.test(r[2].replace(/石/g, ''))) bad(r[0] + '：せりふに 漢字が ある（「石」は よい）');
  md += '| ' + r[0] + ' | ' + r[1] + ' | ' + r[2] + ' | ' + (have.some((f) => f.split('.')[0] === r[0]) ? '○' : '') + ' |\n';
});
have.forEach((f) => { if (f[0] === 'n' && !seen[f.split('.')[0]]) bad(f + '：せりふが ない'); });
fs.writeFileSync(path.join(dir, 'serifu.md'), md);
fs.writeFileSync(path.join(dir, 'voice.js'), '/* tools/checkna.js が 作る。ある 音声ファイルの 番号 */\nwindow.NAVI_VOICE = ' + JSON.stringify(have) + ';\n');
console.log('せりふ ' + N.LINES.length + 'こ ／ 音声 ' + have.length + 'こ');
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
