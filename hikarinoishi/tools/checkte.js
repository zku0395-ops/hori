/* ていねいの くに の 文（data/teinei/bun.js）を たしかめて、先生用の 一覧（ichiran.md）を 作る。
   つかいかた： node hikarinoishi/tools/checkte.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'teinei');
const w = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'bun.js'), 'utf8'), { window: w });
const J = w.TEINEI; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const ALL = [].concat.apply([], J.GROUPS); const seen = {}; let total = 0;
let md = '# ていねいの くに：文の 一覧\n\n- 「ばめん」は、ばめんを 読んで、合う いいかたの カードを えらびます。\n- そのほかは、ふつうの いいかたの 文の さいごの ことばを「□」にして、ていねいな いいかたの カードを えらびます。\n- 直したい 文は、番号（例：「ます-3」）で 教えてください。\n';
ALL.forEach((p) => {
  const list = J.BUN[p] || []; total += list.length; if (!list.length) bad(p + '：文が ない');
  const gi = J.GROUPS.findIndex((g) => g.includes(p));
  md += '\n## 「' + p + '」（' + list.length + '文。なかま ' + (gi + 1) + '）\n\n| 番号 | ' + (p === 'ばめん' ? 'ばめん' : 'ふつうの いいかた') + ' | こたえ | まちがい |\n|---|---|---|---|\n';
  list.forEach((r, i) => {
    const id = p + '-' + (i + 1), s = r[0], ans = r[1], wr = (r[2] || '').split('・').filter(Boolean);
    if (!/。$/.test(s)) bad(id + '：「。」で 終わって いない　' + s);
    if (/[\u4e00-\u9fff]/.test(r.join(''))) bad(id + '：漢字が ある　' + s);
    if (wr.length !== 2 || wr[0] === wr[1]) bad(id + '：まちがいの カードが 2まいでは ない');
    if (wr.includes(ans)) bad(id + '：まちがいの カードに こたえが ある');
    if (p !== 'ばめん' && s.indexOf(' ') < 0) bad(id + '：文に くぎりが ない　' + s);
    if (p !== 'ばめん' && ans.slice(-p.length) !== p) bad(id + '：こたえが「' + p + '」で 終わって いない');
    if (seen[s]) bad(id + '：' + seen[s] + ' と 同じ 文'); seen[s] = id;
    md += '| ' + id + ' | ' + s + ' | ' + ans + ' | ' + wr.join('・') + ' |\n';
  });
});
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('文：' + ALL.map((p) => p + ' ' + J.BUN[p].length).join(' / ') + ' ／ 合計 ' + total);
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
