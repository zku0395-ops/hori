// 印刷用ページ（shosha/print/）で 使う 字の データ（print/ji.js）を、アプリ本体（index.html）から 作ります。
// ・使い方：node shosha/tools/print-data.js
// ・index.html の 字の 形（KVG・太さ・書き順）を 直したら、これを 動かして、print/ji.js も 一緒に コミットします。
// ・取り出す ところ：「const TEN = …」から、字を 決めている「Object.assign(KINDS, { … });」の 終わりまで。
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split(/\r?\n/);
const a = src.findIndex(l => l.startsWith('const TEN = '));
const b0 = src.findIndex((l, i) => i > a && l.startsWith('Object.assign(KINDS, {'));
const b = src.findIndex((l, i) => i > b0 && l === '});');
if (a < 0 || b0 < 0 || b < 0) { console.error('index.html の 中に、字の データが 見つかりません。'); process.exit(1); }
const out = [
  '/* この ファイルは、shosha/tools/print-data.js が ../index.html から 作ります。手で 直しません。 */',
  "const R = (k, y) => '<ruby>' + k + '<rt>' + y + '</rt></ruby>';",
  'const KINDS = {};'
].concat(src.slice(a, b + 1));
fs.writeFileSync(path.join(__dirname, '../print/ji.js'), out.join('\n') + '\n');
console.log('print/ji.js を 作りました（' + (b - a + 1) + ' 行）');
