// こそあどことばの くに の 点検。data/kosoado/kosoado.js を 見て、ichiran.md（先生が 見る 一覧）を 作ります。
// つかいかた： node tools/checkks.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'kosoado');
global.window = {};
require(path.join(dir, 'kosoado.js'));
const W = window.KOSOADO_WORDS, A = window.KOSOADO_A, B = window.KOSOADO_B, C = window.KOSOADO_C, H = window.KOSOADO_HINT;
const bad = [], ng = (m) => bad.push(m);
const kanji = /[\u4e00-\u9fff]/;
const one = (s, c) => s.split(c).length === 2;
if (Object.keys(W).length !== 12) ng('ことばが 12こ では ない');
Object.keys(W).forEach((k) => { if (!H[W[k][1]]) ng('ヒントが ない：' + k); });
if (A.length !== 100 || B.length !== 100 || C.length !== 100) ng('数が ちがう：' + [A.length, B.length, C.length]);
const cnt = {};
A.forEach((r) => {
  const [id, w, img, t, op] = r; cnt[w] = (cnt[w] || 0) + 1;
  if (!W[w]) ng(id + ' ことば');
  if (!one(t, '□')) ng(id + ' □');
  if (op.length !== 3 || new Set(op).size !== 3 || !op.includes(w) || op.some((o) => !W[o])) ng(id + ' えらぶ ことば');
  if (!fs.existsSync(path.join(__dirname, '..', 'img', img + '.webp'))) ng(id + ' 絵が ない：' + img);
  if (kanji.test(t)) ng(id + ' 漢字');
  const sc = img.split('_')[2]; if (sc !== W[w][1]) ng(id + ' 絵と ことばが あわない');
});
B.forEach((r) => {
  const [id, w, t, d] = r; cnt[w] = (cnt[w] || 0) + 1;
  if (!W[w]) ng(id + ' ことば');
  if (!one(t, '□')) ng(id + ' □');
  if (d.length !== 2 || d.includes(w) || d[0] === d[1] || d.some((o) => !W[o])) ng(id + ' まちがいの ことば');
  if (kanji.test(t)) ng(id + ' 漢字');
});
const seen = {};
C.forEach((r) => {
  const [id, w, t, a, x, y] = r;
  if (!W[w]) ng(id + ' ことば');
  if (!one(t, '【' + w + '】')) ng(id + ' 【 】');
  if (new Set([a, x, y]).size !== 3) ng(id + ' こたえが かさなる');
  if (kanji.test(t + a + x + y)) ng(id + ' 漢字');
  if (t.indexOf('【') < t.indexOf('。')) ng(id + ' さす ことばが はじめの 文に ある');
  if (seen[t]) ng(id + ' 同じ 文'); seen[t] = 1;
});
[A, B].forEach((L) => { const s = {}; L.forEach((r) => { const k = r.slice(1, 4).join('|'); if (s[k]) ng(r[0] + ' 同じ もんだい'); s[k] = 1; }); });
let md = '# こそあどことばの くに　もんだいの 一覧\n\n`node tools/checkks.js` が 作ります。手で 直さないで ください（直すのは kosoado.js）。\n\n';
md += '## ① 絵で えらぶ（ばしょ 1〜10）\n\n| 番号 | ばしょ | 絵 | 文 | こたえ | えらぶ ことば |\n|---|---|---|---|---|---|\n';
A.forEach((r, i) => { md += `| ${r[0]} | ${Math.floor(i / 10) + 1} | ${r[2]} | ${r[3]} | ${r[1]} | ${r[4].join('・')} |\n`; });
md += '\n## ② 文で えらぶ（ばしょ 11〜20）\n\n| 番号 | ばしょ | 文 | こたえ | まちがい |\n|---|---|---|---|---|\n';
B.forEach((r, i) => { md += `| ${r[0]} | ${Math.floor(i / 10) + 11} | ${r[2]} | ${r[1]} | ${r[3].join('・')} |\n`; });
md += '\n## ③ さす ものを えらぶ（ばしょ 21〜30）\n\n| 番号 | ばしょ | 文 | こたえ | まちがい |\n|---|---|---|---|---|\n';
C.forEach((r, i) => { md += `| ${r[0]} | ${Math.floor(i / 10) + 21} | ${r[2]} | ${r[3]} | ${r[4]}・${r[5]} |\n`; });
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('①②の こたえ：' + Object.keys(W).map((k) => k + ' ' + (cnt[k] || 0)).join('・'));
console.log(bad.length ? '✖ ' + bad.length + 'こ\n' + bad.slice(0, 30).join('\n') : '① 100・② 100・③ 100　ぜんぶ OK');
