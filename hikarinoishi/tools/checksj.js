// しゅご・じゅつごの くに の 点検。data/shugo/shugo.js を 見て、ichiran.md（先生が 見る 一覧）を 作ります。
// つかいかた： node tools/checksj.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'shugo');
global.window = {};
require(path.join(dir, 'shugo.js'));
const Q = window.SHUGO_Q, bad = [], ng = (m) => bad.push(m);
const kanji = /[\u4e00-\u9fff]/, KN = { d: 'どうする', k: 'どんなだ', n: 'なんだ' };
// ばしょごとの 形（a＝しゅご・b＝じゅつご・c＝あう ことば・x＝まぜ）
const PLAN = 'aaaaaaaaaabbbbbbbmmmccccccxxxx';
if (Q.length !== 300) ng('数が 300 では ない：' + Q.length);
const seen = {}, cnt = { a: 0, b: 0, c: 0 };
Q.forEach((r, i) => {
  const id = r[0], f = r[1], no = Math.floor(i / 10) + 1, pl = PLAN[no - 1];
  cnt[f] = (cnt[f] || 0) + 1;
  if ((pl === 'a' || pl === 'b' || pl === 'c') && f !== pl) ng(id + ' ばしょ ' + no + ' の 形が ちがう');
  if (pl === 'm' && f === 'c') ng(id + ' まぜ（18〜20）に c が ある');
  if (f === 'c') {
    const [, , k, stem, a, x, y] = r;
    if (k !== 'p' && k !== 's') ng(id + ' p か s');
    if (!stem || !a || !x || !y) ng(id + ' ことばが たりない');
    if (new Set([a, x, y]).size !== 3) ng(id + ' こたえが かさなる');
    if (kanji.test(stem + a + x + y)) ng(id + ' 漢字');
    if (k === 's' && [a, x, y].some((t) => !/[がはも]$/.test(t))) ng(id + ' しゅごの 形');
    if (k === 'p' && !/[がはも]( |$)/.test(stem)) ng(id + ' もとの ことばに しゅごが ない');
    const key = 'c' + k + stem + a; if (seen[key]) ng(id + ' 同じ もんだい'); seen[key] = 1;
    return;
  }
  const [, , k, t, si] = r;
  if (!KN[k]) ng(id + ' 文の かたち');
  if (si < 0) ng(id + ' しゅごの しるし（*）が ない');
  if (t.length < 2 || t.length > 4) ng(id + ' 札の 数：' + t.length);
  if (new Set(t).size !== t.length) ng(id + ' 同じ 札が ある');
  if (kanji.test(t.join(''))) ng(id + ' 漢字');
  if (si === t.length - 1) ng(id + ' しゅごが さいご');
  if (!/[がはも]$/.test(t[si] || '')) ng(id + ' しゅごが「が・は・も」で おわらない');
  t.forEach((w, j) => { if (j !== si && w !== 'とても' && /[がはも]$/.test(w)) ng(id + ' しゅご いがいが「が・は・も」で おわる：' + w); });
  if (no <= 4 && (t.length !== 2 || !/が$/.test(t[si]) || k !== 'd')) ng(id + ' ばしょ 1〜4 は 2つの ことば・「が」・どうする');
  if (no >= 5 && no <= 7 && (!/が$/.test(t[si]) || k !== 'd')) ng(id + ' ばしょ 5〜7 は「が」・どうする');
  if (no >= 11 && no <= 14 && k !== 'd') ng(id + ' ばしょ 11〜14 は どうする');
  const key = t.join(' '); if (seen[key]) ng(id + ' 同じ 文：' + key); seen[key] = 1;
});
for (let s = 26; s < 30; s++) { const L = Q.slice(s * 10, s * 10 + 10).map((r) => r[1]).join(''); if (L.split('a').length !== 5 || L.split('b').length !== 5 || L.split('c').length !== 3) ng('ばしょ ' + (s + 1) + ' の まぜ方：' + L); }

const NAME = { a: 'しゅごを えらぶ', b: 'じゅつごを えらぶ', c: 'あう ことばを えらぶ' };
let md = '# しゅご・じゅつごの くに　もんだいの 一覧\n\n`node tools/checksj.js` が 作ります。手で 直さないで ください（直すのは shugo.js）。\n\n- 【 】が こたえです。\n- ばしょ 18〜20 から、画面に「しゅご」「じゅつご」と いう ことばが 出ます。\n\n';
for (let s = 0; s < 30; s++) {
  md += '## ばしょ ' + (s + 1) + '\n\n| 番号 | 形 | 文 | こたえ | まちがい |\n|---|---|---|---|---|\n';
  Q.slice(s * 10, s * 10 + 10).forEach((r) => {
    if (r[1] === 'c') { const t = r[2] === 'p' ? r[3] + ' □。' : '□ ' + r[3] + '。'; md += `| ${r[0]} | ${NAME.c} | ${t} | ${r[4]} | ${r[5]}・${r[6]} |\n`; return; }
    const t = r[3], a = r[1] === 'a' ? r[4] : t.length - 1;
    md += `| ${r[0]} | ${NAME[r[1]]}（${KN[r[2]]}） | ${t.map((w, j) => (j === a ? '【' + w + '】' : w)).join(' ')}。 | ${t[a]} | ${t.filter((w, j) => j !== a).join('・')} |\n`;
  });
  md += '\n';
}
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('しゅご ' + cnt.a + '・じゅつご ' + cnt.b + '・あう ことば ' + cnt.c);
if (bad.length) { console.log('✖ ' + bad.length + 'こ'); bad.forEach((b) => console.log('  ' + b)); process.exit(1); }
console.log('ぜんぶ OK');
