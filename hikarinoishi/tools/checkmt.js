// まる・てん・かぎの くに の 点検（node hikarinoishi/tools/checkmt.js）
// data/maruten/maruten.js を 読み、数・形・しるしの 入れ方を 確かめて、data/maruten/ichiran.md（先生が 見る 一覧）を 作る
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'maruten');
global.window = {};
require(path.join(dir, 'maruten.js'));
const Q = window.MARUTEN_Q || [], errs = [];
// index.html の mtParse と 同じ きまり
function mtParse(src, form) {
  const child = { m: '。', t: '、', k: '「」', a: '。、「」' }[form] || '';
  const toks = [], seq = [[]];
  src.split(/\s+/).filter(Boolean).forEach((c) => { const m = c.match(/^(「?)(.*?)([。、」]*)$/); if (m[1]) seq[toks.length].push('「'); toks.push(m[2]); seq.push([...m[3]]); });
  const gaps = seq.map((a) => {
    let ci = -1, many = false;
    a.forEach((x, i) => { const isC = child.includes(x) && !(form === 'a' && ((x === '。' && a[i + 1] === '」') || (x === '、' && src.includes('「')))); if (isC) { if (ci >= 0) many = true; ci = i; } });
    return { pre: a.slice(0, ci < 0 ? a.length : ci).join(''), exp: ci < 0 ? '' : a[ci], post: ci < 0 ? '' : a.slice(ci + 1).join(''), many };
  });
  return { toks, gaps };
}
const pretty = (p) => p.gaps[0].pre + p.gaps[0].exp + p.gaps[0].post + p.toks.map((t, i) => t + p.gaps[i + 1].pre + p.gaps[i + 1].exp + p.gaps[i + 1].post).join('');
if (Q.length !== 300) errs.push('数が 300 では ない：' + Q.length);
const seen = {};
const TAG = (no) => (no <= 8 ? 'まる' : no <= 18 ? 'てん' : no <= 25 ? 'かぎ' : 'まとめ');
const out = ['# まる・てん・かぎの くに　もんだいの 一覧', '', '文は ぜんぶ オリジナルです。【 】の しるしを、子どもが 入れます。', ''];
Q.forEach((r, i) => {
  const no = Math.floor(i / 10) + 1;
  if (r[0] !== ('00' + (i + 1)).slice(-3)) errs.push('番号が ずれて いる：' + r[0]);
  if (!'mtka'.includes(r[1])) errs.push(r[0] + ' 形');
  if (/[^ぁ-んァ-ヶー。、「」\s]/.test(r[3])) errs.push(r[0] + ' ひらがな・カタカナ いがいの 字：' + r[3]);
  const p = mtParse(r[3], r[1]);
  if (p.toks.some((t) => !t || /[。、「」]/.test(t))) errs.push(r[0] + ' ことばの 中に しるし：' + r[3]);
  if (p.gaps.some((g) => g.many)) errs.push(r[0] + ' 1つの すきまに 子どもの しるしが 2つ：' + r[3]);
  const n = p.gaps.filter((g) => g.exp).length;
  if (!n) errs.push(r[0] + ' 入れる しるしが ない');
  if (r[1] === 'm' && /[、「」]/.test(r[3])) errs.push(r[0] + ' まるの もんだいに ほかの しるし');
  if (r[1] === 't' && /[「」]/.test(r[3])) errs.push(r[0] + ' てんの もんだいに かぎ');
  if ((r[3].match(/「/g) || []).length !== (r[3].match(/」/g) || []).length) errs.push(r[0] + ' かぎの 数');
  if (!/。$/.test(r[3])) errs.push(r[0] + ' おわりに まるが ない');
  const key = pretty(p); if (seen[key]) errs.push(r[0] + ' 同じ 文：' + seen[key]); seen[key] = r[0];
  if (i % 10 === 0) out.push('', '## ばしょ ' + no + '（' + TAG(no) + '）', '', '| 番号 | 絵 | 文 |', '|---|---|---|');
  out.push('| ' + r[0] + ' | ' + r[2] + ' | ' + p.gaps[0].pre + (p.gaps[0].exp ? '【' + p.gaps[0].exp + '】' : '') + p.toks.map((t, j) => { const g = p.gaps[j + 1]; return t + g.pre + (g.exp ? '【' + g.exp + '】' : '') + g.post; }).join(' ') + ' |');
});
fs.writeFileSync(path.join(dir, 'ichiran.md'), out.join('\n') + '\n');
// 絵の 一覧（data/maruten/img/mt001.jpg など。ある 文だけ 絵を 出す）
const imgs = {}; let nimg = 0;
Q.forEach((r) => { if (fs.existsSync(path.join(dir, 'img', 'mt' + r[0] + '.jpg'))) { imgs[r[0]] = 'mt' + r[0] + '.jpg'; nimg++; } });
fs.writeFileSync(path.join(dir, 'img.js'), '/* tools/checkmt.js が 作る。文の 番号 → 絵の ファイル */\nwindow.MARUTEN_IMG = ' + JSON.stringify(imgs) + ';\n');
if (errs.length) { console.log(errs.join('\n')); console.log('✗ ' + errs.length + 'こ'); process.exit(1); }
console.log('文 ' + Q.length + 'こ ／ ばしょ ' + Q.length / 10 + 'こ ／ 絵 ' + nimg + 'こ');
console.log('ぜんぶ OK');
