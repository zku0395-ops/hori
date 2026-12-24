// くわしくする ことばの くに の 点検。 node tools/checkku.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'kuwashiku');
global.window = {}; require(path.join(dir, 'kuwashiku.js'));
const Q = window.KUWASHIKU_Q; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const KANA = /^[ぁ-んァ-ヶー]+$/, KN = { d: 'どんな', y: 'どのように', i: 'いつ', w: 'どこで', n: 'なにを' }, FN = { a: 'えらんで いれる', b: '見つける', c: 'どの ことばを' };
if (Q.length !== 300) bad('数が 300 では ない：' + Q.length);
const seen = {}; let md = '# くわしくする ことばの くに　もんだいの 一覧\n\n`tools/checkku.js` が 作ります。【 】＝くわしくする ことば、＿＿＝くわしく される ことば。\n';
Q.forEach((r, i) => {
  const [id, f, k, t, mi, ti, ask, ds] = r, st = Math.floor(i / 10) + 1, tag = id + '「' + t.join(' ') + '」';
  if (i % 10 === 0) md += '\n## ばしょ ' + st + '\n\n| 番号 | 形 | しゅるい | 文 | まちがいの 札 |\n|---|---|---|---|---|\n';
  if (!FN[f] || !KN[k]) bad(tag + ' 形か しゅるいが ちがう');
  if (mi < 0 || ti < 0 || mi === ti) bad(tag + ' * か + が ない');
  if (mi > ti) bad(tag + ' くわしくする ことばが うしろに ある');
  t.forEach((w) => { if (!KANA.test(w)) bad(tag + ' かな 以外：' + w); });
  if (new Set(t).size !== t.length) bad(tag + ' 同じ ことばが 2つ');
  if (!ask || !t[ti].startsWith(ask)) bad(tag + ' たずねる ことばが へん：' + ask);
  if (k === 'd' && ask === t[ti]) bad(tag + ' どんな なのに _ が ない');
  if (k !== 'd' && ti !== t.length - 1) bad(tag + ' くわしく される ことばが 文の おわりで ない');
  if (k === 'd' && ti !== mi + 1) bad(tag + ' どんな の すぐ あとに ことばが ない');
  if (k === 'w' && !/で$/.test(t[mi])) bad(tag + ' どこで なのに「で」で おわらない');
  if (k === 'n' && !/を$/.test(t[mi])) bad(tag + ' なにを なのに「を」で おわらない');
  if (f === 'a') { if (ds.length !== 2) bad(tag + ' まちがいの 札が 2つ では ない'); ds.forEach((d) => { if (!KANA.test(d[0] || '') || !KN[d[1]]) bad(tag + ' まちがいの 札が へん：' + d); if (d[1] === k) bad(tag + ' まちがいの 札が 同じ しゅるい：' + d[0]); if (t.includes(d[0])) bad(tag + ' まちがいの 札が 文に ある：' + d[0]); if (d[1] === 'w' && !/で$/.test(d[0])) bad(tag + ' どこで の 札が「で」で おわらない：' + d[0]); }); if (ds.length === 2 && ds[0][0] === ds[1][0]) bad(tag + ' まちがいの 札が 同じ'); }
  else if (ds.length) bad(tag + ' a で ないのに まちがいの 札が ある');
  if (f !== 'a' && t.length < 3) bad(tag + ' ことばが 3つ より 少ない');
  const key = f + t.join(' '); if (seen[key]) bad(tag + ' 同じ もんだい'); seen[key] = 1;
  md += '| ' + id + ' | ' + FN[f] + ' | ' + KN[k] + ' | ' + t.map((w, j) => (j === mi ? '【' + w + '】' : j === ti ? '＿' + w + '＿' : w)).join(' ') + '。 | ' + ds.map((d) => d[0] + '（' + KN[d[1]] + '）').join('、') + ' |\n';
});
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('もんだい ' + Q.length); console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
