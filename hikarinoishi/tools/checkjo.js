/* じょしの くに の 文（data/joshi/bun.js）を たしかめて、先生用の 一覧（ichiran.md）を 作る。
   つかいかた： node hikarinoishi/tools/checkjo.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'joshi');
const w = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'bun.js'), 'utf8'), { window: w });
const J = w.JOSHI; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const DEF = { 'は': 'わ・を', 'へ': 'え・を', 'を': 'お・へ' };
const seen = {}; let total = 0;
let md = '# じょしの くに：文の 一覧\n\n- 文の「□」に 入る 字を、カードから えらびます。\n- 「こたえ」が 正しい カード、「まちがい」が いっしょに 出す カードです。\n- 直したい 文は、番号（例：「が-3」）で 教えてください。とくに「まちがいの カードでも 合ってしまう 文」が あったら 教えてください。\n';
const ALL = [].concat.apply([], J.GROUPS);
ALL.forEach((p) => {
  const gi = J.GROUPS.findIndex((g) => g.includes(p));
  const list = J.BUN[p] || []; total += list.length;
  if (!list.length) bad(p + '：文が ない');
  md += '\n## 「' + p + '」（' + list.length + '文。「' + J.GROUPS[gi].join('・') + '」の なかまで まぜて 出す）\n\n| 番号 | 文 | こたえ | まちがい |\n|---|---|---|---|\n';
  list.forEach((r, i) => {
    const id = p + '-' + (i + 1), s = r[0], ans = r[1] || p, wr = (r[2] || DEF[p] || '').split('・').filter(Boolean);
    if (ans !== p) bad(id + '：こたえが「' + p + '」では ない');
    if (s.split('□').length !== 2) bad(id + '：□ が 1つでは ない　' + s);
    if (!/。$/.test(s)) bad(id + '：「。」で 終わって いない　' + s);
    if (/[\u4e00-\u9fff]/.test(s)) bad(id + '：漢字が ある　' + s);
    if (wr.length !== 2) bad(id + '：まちがいの カードが 2まいでは ない');
    if (wr.includes(ans)) bad(id + '：まちがいの カードに こたえが ある');
    if (gi > 0 && !r[2]) bad(id + '：まちがいの カードが 書いて ない');
    if (seen[s]) bad(id + '：' + seen[s] + ' と 同じ 文'); seen[s] = id;
    md += '| ' + id + ' | ' + s + ' | ' + ans + ' | ' + wr.join('・') + ' |\n';
  });
});
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('文：' + ALL.map((p) => p + ' ' + J.BUN[p].length).join(' / ') + ' ／ 合計 ' + total);
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
