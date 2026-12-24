/* ことわざの くに：kotowaza/ の アプリから ことわざの データを うつし（data/kotowaza/kotowaza.js）、
   ばめんの 文（data/kotowaza/bamen.js）を たしかめて、先生用の 一覧（ichiran.md）を 作る。
   つかいかた： node hikarinoishi/tools/checkko.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'kotowaza');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'kotowaza', 'index.html'), 'utf8');
const a = src.indexOf('const K_RAW = ['), b = src.indexOf('\n    ];', a);
if (a < 0 || b < 0) { console.log('✖ kotowaza/index.html に K_RAW が ない'); process.exit(1); }
const K0 = vm.runInNewContext(src.slice(a + 14, b + 6));
fs.writeFileSync(path.join(dir, 'kotowaza.js'), '/* kotowaza/index.html の K_RAW を うつした もの（tools/checkko.js が 作る。手で 直さない）\n   [id, ことわざ, いみ, つかう とき, ことばどおりの まちがい, □の まちがい1, 2, にた いみの くみ, いっしょに 出さない くみ] */\nwindow.KOTOWAZA = ' + JSON.stringify(K0).replace(/\],\[/g, '],\n[') + ';\n');
const w = {}; ['bamen.js', 'tsuika.js'].forEach((f) => vm.runInNewContext(fs.readFileSync(path.join(dir, f), 'utf8'), { window: w }));
const K = K0.concat(w.KOTOWAZA_TSUIKA);
const B = w.KOTOWAZA_BAMEN; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const plain = (s) => s.replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/[<>]/g, '');
const ids = K.map((r) => r[0]), seen = {}, seenId = {};
let md = '# ことわざの くに：ばめんの 文の 一覧\n\n- 「ばめん」を 読んで、合う ことわざを 3つの カードから えらぶ 問題です。\n- k で はじまる 56こは、ことわざの アプリ（kotowaza/）と 同じ ことわざです。n で はじまる 44こは、この アプリの ために 足した ことわざです（いみ・□に 入る ことば・まちがいの カードも 新しく 作りました）。\n- 直したい 文は、番号（例：「k11」）で 教えてください。\n\n| 番号 | ことわざ | □と まちがい | いみ | ばめん |\n|---|---|---|---|---|\n';
K.forEach((r) => {
  const id = r[0], e = B[id];
  if (!e) return bad(id + '：ばめんの 文が ない');
  const s = e[0];
  if (!/。$/.test(s)) bad(id + '：「。」で 終わって いない');
  if (/[\u4e00-\u9fff]/.test(s)) bad(id + '：漢字が ある　' + s);
  if (seen[s]) bad(id + '：' + seen[s] + ' と 同じ 文'); seen[s] = id;
  (e[1] || '').split(',').filter(Boolean).forEach((x) => { if (!ids.includes(x)) bad(id + '：いっしょに 出さない id が ない　' + x); if (x === id) bad(id + '：じぶんの id'); });
  if (!/<[^>]+>/.test(r[1])) bad(id + '：□に する ことばが ない');
  if (seenId[id]) bad(id + '：id が 重なって いる'); seenId[id] = 1;
  if (r.length < 7 || !r[2] || !r[3] || !r[4] || !r[5] || !r[6]) bad(id + '：たりない ものが ある');
  md += '| ' + id + ' | ' + plain(r[1]) + ' | ' + plain((r[1].match(/<([^>]+)>/) || ['', ''])[1]) + '（' + plain(r[5]) + '・' + plain(r[6]) + '） | ' + r[2] + ' | ' + s + ' |\n';
});
Object.keys(B).forEach((id) => { if (!ids.includes(id)) bad(id + '：ことわざが ない'); });
// どの ことわざにも、いっしょに 出せる ことわざが 2つ いじょう あるか
K.forEach((r) => { const tags = (x) => [x[7], x[8]].filter(Boolean); const no = (id) => ((B[id] || [])[1] || '').split(',');
  const ok = K.filter((x) => x[0] !== r[0] && !tags(x).some((t) => tags(r).includes(t)) && !no(r[0]).includes(x[0]) && !no(x[0]).includes(r[0]) && x[2] !== r[2]);
  if (ok.length < 20) bad(r[0] + '：いっしょに 出せる ことわざが たりない'); });
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('ことわざ ' + K.length + 'こ ／ ばめん ' + Object.keys(B).length + '文');
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
