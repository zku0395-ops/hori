/* じゅくごの くに の ことば（data/jukugo/kotoba.js）を たしかめて、先生用の 一覧（ichiran.md）を 作る。
   つかいかた： node hikarinoishi/tools/checkj.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..', '..');
function load(f) { const w = {}; vm.runInNewContext(fs.readFileSync(path.join(root, f), 'utf8'), { window: w }); return w; }
const files = { 1: 'kanji1/data/mondai.js', 2: 'kanji2/data/mondai.js', 3: 'kanji3/data/mondai.js', 4: 'hikarinoishi/data/kanji4/mondai.js' };
const G = {};
for (const g in files) { const D = load(files[g]).KANJI_DATA; const K = Array.isArray(D.KANJI) ? D.KANJI.map(x => x.k) : Object.keys(D.KANJI); K.forEach(k => { G[k] = +g; }); }
const J = load('hikarinoishi/data/jukugo/kotoba.js').JUKUGO;
const isKanji = c => /[\u4e00-\u9fff々]/.test(c);
let ng = 0; const seen = {}; const used = {}; const fix = [];
const bad = (m) => { ng++; console.log('✖ ' + m); };
let md = '# じゅくごの くに：ことばの 一覧\n\n- その学年までに 習った 字だけで できた、二字の ことばです。\n- 文の「□□」に ことばが 入ります。〔 〕は 読みです。\n- 直したい ことば・文は、番号で 教えてください。\n';
for (const g of [1, 2, 3, 4]) {
  md += '\n## ' + g + '年生（' + J[g].length + 'こ）\n\n| 番号 | ことば | 読み | 文 |\n|---|---|---|---|\n';
  J[g].forEach((r, i) => {
    const [w, y, s] = r; const id = g + '-' + (i + 1);
    if (r.length !== 3) bad(id + ' ' + w + '：3つの 組に なっていない');
    if ([...w].length !== 2) bad(id + ' ' + w + '：2字では ない');
    const gs = [...w].map(c => G[c] || 99);
    if (Math.max(...gs) !== g) bad(id + ' ' + w + '：学年が ちがう（字の 学年 ' + gs.join('・') + '）');
    if (seen[w]) bad(id + ' ' + w + '：' + seen[w] + ' と 同じ ことば'); seen[w] = id;
    if (!/^[ぁ-ゖー]+$/.test(y)) bad(id + ' ' + w + '：読みが ひらがなでは ない');
    if (!s.includes('□□')) bad(id + ' ' + w + '：文に □□ が ない');
    const ks = [...s].filter(isKanji);
    if (ks.length) { bad(id + ' ' + w + '：文に 漢字が ある「' + ks.join('') + '」 ' + s); }
    if (!/[。]$/.test(s)) bad(id + ' ' + w + '：文の 終わりに 「。」が ない');
    [...w].forEach(c => { used[c] = 1; });
    md += '| ' + id + ' | ' + w + ' | ' + y + ' | ' + s + ' |\n';
  });
}
const all = Object.keys(G); const un = {}; all.forEach(k => { if (!used[k]) (un[G[k]] = un[G[k]] || []).push(k); });
md += '\n## ことばに 出てこない 字\n\n';
for (const g of [1, 2, 3, 4]) md += '- ' + g + '年生：' + ((un[g] || []).join(' ') || 'なし') + '\n';
fs.writeFileSync(path.join(root, 'hikarinoishi/data/jukugo/ichiran.md'), md);
console.log('ことば：' + [1, 2, 3, 4].map(g => g + '年 ' + J[g].length).join(' / ') + ' ／ 合計 ' + [1, 2, 3, 4].reduce((a, g) => a + J[g].length, 0));
for (const g of [1, 2, 3, 4]) console.log('出てこない字 ' + g + '年（' + (un[g] || []).length + '）：' + (un[g] || []).join(''));
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
