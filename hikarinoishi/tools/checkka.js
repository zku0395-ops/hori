/* かんようくの くに の データ（data/kanyoku/kanyoku.js）を たしかめて、先生用の 一覧（ichiran.md）を 作る。
   つかいかた： node hikarinoishi/tools/checkka.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'kanyoku');
const w = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'kanyoku.js'), 'utf8'), { window: w });
const K = w.KANYOKU; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const plain = (s) => s.replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/[<>]/g, '');
const yomi = (s) => s.replace(/\[([^|\]]+)\|([^\]]+)\]/g, '$2').replace(/[<>]/g, '');
const ids = K.map((r) => r[0]), seen = {}, seenT = {}, all = {};
K.forEach((r) => { all[yomi(r[1]).replace(/\s/g, '')] = r[0]; });
let md = '# かんようくの くに：かんようくの 一覧\n\n- 3つの 形で 出します：①□に 入る ことばを えらぶ　②いみを えらぶ　③ばめんに 合う かんようくを えらぶ。\n- 「□と まちがい」は、□に 入る ことば（まちがいの カード 2まい）です。\n- 直したい ものは、番号（例：「q12」）で 教えてください。\n\n| 番号 | かんようく | □と まちがい | いみ | ことばどおりの まちがい | ばめん |\n|---|---|---|---|---|---|\n';
K.forEach((r) => {
  const id = r[0];
  if (seen[id]) bad(id + '：id が 重なって いる'); seen[id] = 1;
  if (r.length < 11 || [1, 2, 3, 4, 5, 6, 9].some((i) => !r[i])) bad(id + '：たりない ものが ある');
  const m = r[1].match(/<([^>]+)>/); if (!m) return bad(id + '：□に する ことばが ない');
  if (seenT[plain(r[1])]) bad(id + '：同じ かんようく'); seenT[plain(r[1])] = 1;
  [2, 3, 4, 9].forEach((i) => { if (/[\u4e00-\u9fff]/.test(r[i])) bad(id + '：いみ・ヒント・ばめんに 漢字が ある　' + r[i]); if (!/。$/.test(r[i])) bad(id + '：「。」で 終わって いない　' + r[i]); });
  if (r[5] === r[6] || r[5] === m[1] || r[6] === m[1]) bad(id + '：まちがいの カードが 重なって いる');
  // まちがいの ことばを 入れると、ほかの かんようくに ならないか
  [r[5], r[6]].forEach((x) => { const t = yomi(r[1].replace(/<[^>]+>/, x)).replace(/\s/g, ''); if (all[t]) bad(id + '：まちがい「' + plain(x) + '」を 入れると ' + all[t] + ' に なる'); });
  (r[10] || '').split(',').filter(Boolean).forEach((x) => { if (!ids.includes(x)) bad(id + '：いっしょに 出さない id が ない　' + x); });
  md += '| ' + id + ' | ' + plain(r[1]) + ' | ' + plain(m[1]) + '（' + plain(r[5]) + '・' + plain(r[6]) + '） | ' + r[2] + ' | ' + r[4] + ' | ' + r[9] + ' |\n';
});
const tags = (x) => [x[7], x[8]].filter(Boolean), no = (x) => (x[10] || '').split(',');
K.forEach((r) => { const ok = K.filter((x) => x[0] !== r[0] && x[2] !== r[2] && !tags(x).some((t) => tags(r).includes(t)) && !no(r).includes(x[0]) && !no(x).includes(r[0]));
  if (ok.length < 20) bad(r[0] + '：いっしょに 出せる ものが たりない'); });
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('かんようく ' + K.length + 'こ');
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
