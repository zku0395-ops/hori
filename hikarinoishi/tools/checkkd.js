// かなづかいの くに の 点検。 node tools/checkkd.js
// data/kana/kana.js を 読んで、数・字・まちがいの 書き方を たしかめ、data/kana/ichiran.md（先生が 見る 一覧）を 作ります。
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'kana');
global.window = {}; require(path.join(dir, 'kana.js'));
const Q = window.KANA_Q; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const HIRA = /^[ぁ-ん]+$/, HIRA2 = /^[ぁ-んー]+$/;
if (Q.length !== 330) bad('数が 330 では ない：' + Q.length);
const NAME = (st) => st <= 5 ? 'つまる おと' : st <= 10 ? 'ねじれる おと' : st <= 17 ? 'のばす おと' : st <= 20 ? 'のばす おと（とくべつ）' : st <= 24 ? 'くみあわせ' : st <= 27 ? '文の 中で' : st <= 30 ? 'まとめ' : 'はってん（じ・ぢ、ず・づ）';
const seenAll = {}; let dup = 0;
let md = '# かなづかいの くに　もんだいの 一覧\n\n`tools/checkkd.js` が 作ります。ばしょ 31〜33 は 発展です（先生が ひらいた ときだけ 出ます）。\n';
for (let st = 1; st <= 33; st++) {
  const rows = Q.slice((st - 1) * 10, st * 10); if (rows.length !== 10) bad('ばしょ ' + st + ' が 10もん では ない');
  md += '\n## ばしょ ' + st + '　' + NAME(st) + '\n\n| 番号 | 絵 | 文 | こたえ | まちがい |\n|---|---|---|---|---|\n';
  const seen = {};
  rows.forEach((r) => {
    const [no, f, em, a, wr, why, sen, feat, hi] = r, tag = no + '「' + a + '」';
    if (!HIRA.test(a)) bad(tag + ' こたえに ひらがな 以外');
    if (wr.length !== (st <= 10 ? 1 : 2)) bad(tag + ' まちがいの 数：' + wr.length);
    wr.forEach((x) => { if (!HIRA2.test(x)) bad(tag + ' まちがいに ひらがな 以外：' + x); if (x === a) bad(tag + ' まちがいが こたえと 同じ'); if (!x) bad(tag + ' まちがいが 空'); });
    if (new Set(wr).size !== wr.length) bad(tag + ' まちがいが 同じ');
    if (why.some((c) => !c || c === 'x')) bad(tag + ' まちがいの わけが ない：' + why);
    if (!feat) bad(tag + ' めあてが ない'); if (!hi.length) bad(tag + ' 色を つける 字が ない');
    if (f === 's' && sen.split('□').length !== 2) bad(tag + ' 文の □ が 1つ では ない');
    if (f === 'w' && sen) bad(tag + ' ことばの もんだいに 文が ある');
    if (seen[a]) bad(tag + ' 同じ ばしょに 同じ こたえ'); seen[a] = 1;
    if (seenAll[a]) dup++; seenAll[a] = 1;
    md += '| ' + no + ' | ' + (em || '') + ' | ' + (sen || '') + ' | ' + a + ' | ' + wr.join('、') + ' |\n';
  });
}
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('もんだい ' + Q.length + '　ことばの しゅるい ' + Object.keys(seenAll).length + '（ほかの ばしょと 同じ ことば ' + dup + '）');
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
