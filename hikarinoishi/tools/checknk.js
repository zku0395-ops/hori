// なかまの ことばの くに の 点検。 node tools/checknk.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'nakama');
global.window = {}; require(path.join(dir, 'nakama.js'));
const Q = window.NAKAMA_Q, G = window.NAKAMA_G; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const word = (s) => s.replace(/^[^ぁ-んァ-ヶー]+/, ''), KANA = /^[ぁ-んァ-ヶー ]+$/;
const FN = { a: 'なかまの なまえ', b: 'なかまの ことば', c: 'なかまはずれ', d: 'ことばの しゅるい' }, KN = { n: 'ものの なまえ', v: 'うごきの ことば', a: 'ようすの ことば' };
const own = {}; G.forEach(([name, m]) => { if (!KANA.test(name)) bad('なかまの 名前：' + name); if (m.length < 4) bad(name + ' ことばが 4つ より 少ない'); m.forEach((x) => { const w = word(x); if (!KANA.test(w)) bad(name + ' かな 以外：' + x); if (own[w]) bad('2つの なかまに ある：' + w + '（' + own[w] + '・' + name + '）'); own[w] = name; }); });
// いっしょに 出すと 答えが 2つに なる 組み合わせ（とり・むし・さかな は どうぶつ とも いえる など）
const NG = [['どうぶつ', 'とり'], ['どうぶつ', 'むし'], ['どうぶつ', 'さかな'], ['どうぶつ', 'かぞく']].filter((p) => p[1] !== 'かぞく');
const clash = (a, b) => NG.some((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
if (Q.length !== 300) bad('数が 300 では ない：' + Q.length);
const seen = {}; let md = '# なかまの ことばの くに　もんだいの 一覧\n\n`tools/checknk.js` が 作ります。\n\n## なかま\n\n| なかま | ことば |\n|---|---|\n' + G.map(([n, m]) => '| ' + n + ' | ' + m.join('、') + ' |').join('\n') + '\n';
Q.forEach((r, i) => {
  const [id, f, g, sh, ans, ds] = r, st = Math.floor(i / 10) + 1, tag = id + '（' + f + ' ' + g + '）';
  if (i % 10 === 0) md += '\n## ばしょ ' + st + '\n\n| 番号 | 形 | もんだい | こたえ | まちがい |\n|---|---|---|---|---|\n';
  if (!FN[f]) bad(tag + ' 形');
  let key, line, wrong;
  if (f === 'a') { key = 'a' + sh.slice().sort().join(); sh.forEach((x) => { if (own[word(x)] !== g) bad(tag + ' なかまで ない：' + x); }); if (new Set(sh).size !== 3) bad(tag + ' 同じ ことば'); if (ans !== g) bad(tag + ' こたえ'); if (ds.length !== 2 || ds[0] === ds[1]) bad(tag + ' まちがい'); ds.forEach((d) => { if (!G.some((x) => x[0] === d) || d === g || clash(d, g)) bad(tag + ' まちがいの なかま：' + d); }); line = sh.join('・'); wrong = ds.join('、'); }
  else if (f === 'b') { key = 'b' + g + ans; if (own[word(ans)] !== g) bad(tag + ' こたえが なかまで ない：' + ans); if (ds.length !== 2 || ds[0][0] === ds[1][0]) bad(tag + ' まちがい'); ds.forEach((d) => { if (own[word(d[0])] !== d[1] || d[1] === g || clash(d[1], g)) bad(tag + ' まちがい：' + d); }); line = '「' + g + '」の なかま'; wrong = ds.map((d) => d[0]).join('、'); }
  else if (f === 'c') { key = 'c' + sh.slice().sort().join() + ans; sh.forEach((x) => { if (own[word(x)] !== g) bad(tag + ' なかまで ない：' + x); }); if (new Set(sh).size !== 3) bad(tag + ' 同じ ことば'); if (own[word(ans)] !== ds[0] || ds[0] === g || clash(ds[0], g)) bad(tag + ' なかまはずれ：' + ans); line = sh.join('・') + ' と ' + ans; wrong = '（「' + g + '」の 3つ）'; }
  else { key = 'd' + sh[0]; if (!KN[g] || ans !== g || !KANA.test(sh[0] || '')) bad(tag + ' しゅるい'); line = sh[0]; wrong = ''; }
  if (seen[key]) bad(tag + ' 同じ もんだい（' + seen[key] + '）'); seen[key] = id;
  md += '| ' + id + ' | ' + FN[f] + ' | ' + line + ' | ' + (f === 'd' ? KN[ans] : ans) + ' | ' + wrong + ' |\n';
});
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('もんだい ' + Q.length); console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
