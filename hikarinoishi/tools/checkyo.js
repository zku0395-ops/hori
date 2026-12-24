/* よじじゅくごの くに の データ（data/yoji/yoji.js）を たしかめて、先生用の 一覧（ichiran.md）を 作る。
   つかいかた： node hikarinoishi/tools/checkyo.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..', '..'), dir = path.join(__dirname, '..', 'data', 'yoji');
function load(f) { const w = {}; vm.runInNewContext(fs.readFileSync(path.join(root, f), 'utf8'), { window: w }); return w; }
// 学年ごとの 漢字（1〜3年は kanji1〜3、4年は data/kanji4）
const files = { 1: 'kanji1/data/mondai.js', 2: 'kanji2/data/mondai.js', 3: 'kanji3/data/mondai.js', 4: 'hikarinoishi/data/kanji4/mondai.js' };
const G = {};
for (const g in files) { const D = load(files[g]).KANJI_DATA; const K = Array.isArray(D.KANJI) ? D.KANJI.map((x) => x.k) : Object.keys(D.KANJI); K.forEach((k) => { G[k] = +g; }); }
const Y = load('hikarinoishi/data/yoji/yoji.js').YOJI; let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const plain = (s) => s.replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/[<>]/g, '');
const yomi = (s) => s.replace(/\[([^|\]]+)\|([^\]]+)\]/g, '$2').replace(/[<>]/g, '');
const grade = (w) => { let m = 0, p = 0; for (const c of w) { const g = c === '々' ? p : (G[c] || 9); p = g; if (g > m) m = g; } return m; };
const ids = Y.map((r) => r[0]), seen = {}, seenT = {}, all = {};
Y.forEach((r) => { all[plain(r[1])] = r[0]; });
const rows = { in: [], out: [] }; let numEnd = 0;
Y.forEach((r, i) => {
  const id = r[0], w = plain(r[1]);
  if (id !== 'y' + String(i + 1).padStart(3, '0')) bad(id + '：番号の 順が ちがう');
  if (seen[id]) bad(id + '：id が 重なって いる'); seen[id] = 1;
  if (r.length < 11 || [1, 2, 3, 4, 5, 6, 9].some((k) => !r[k])) bad(id + '：たりない ものが ある');
  if ([...w].length !== 4) bad(id + ' ' + w + '：4字では ない');
  if (!/^(\[[^|\]]\|[ぁ-ゖー]+\]|[<>])+$/.test(r[1])) bad(id + ' ' + w + '：1字ずつ [漢字|よみ] に なって いない');
  const m = r[1].match(/<([^>]+)>/); if (!m) return bad(id + '：□□に する ところが ない');
  if ([...plain(m[1])].length !== 2) bad(id + '：□□は 2字に する');
  if (seenT[w]) bad(id + '：同じ 四字熟語'); seenT[w] = 1;
  [2, 3, 4, 9].forEach((k) => { if (/[\u4e00-\u9fff]/.test(r[k])) bad(id + '：いみ・ヒント・ばめんに 漢字が ある　' + r[k]); if (!/。$/.test(r[k])) bad(id + '：「。」で 終わって いない　' + r[k]); });
  if (r[9].includes(yomi(r[1]))) bad(id + '：ばめんに こたえが 入って いる');
  [r[5], r[6]].forEach((x) => {
    if (!/^(\[[^|\]]\|[ぁ-ゖー]+\]){2}$/.test(x)) bad(id + '：まちがいの カードは 2字　' + x);
    if (yomi(x) === yomi(m[1])) bad(id + '：まちがいの カードの 読みが こたえと 同じ　' + plain(x));
    const t = plain(r[1].replace(/<[^>]+>/, x)); if (all[t]) bad(id + '：まちがい「' + plain(x) + '」を 入れると ' + all[t] + ' に なる');
  });
  if (r[5] === r[6] || plain(r[5]) === plain(m[1]) || plain(r[6]) === plain(m[1])) bad(id + '：まちがいの カードが 重なって いる');
  (r[10] || '').split(',').filter(Boolean).forEach((x) => { if (!ids.includes(x)) bad(id + '：いっしょに 出さない id が ない　' + x); });
  const g = grade(w), isNum = /[一二三四五六七八九十百千万]/.test(w);
  if (isNum && i === numEnd) numEnd = i + 1;
  const over = [...w].filter((c) => c !== '々' && (G[c] || 9) > 4).join('・');
  (g <= 4 ? rows.in : rows.out).push('| ' + id + ' | ' + w + ' | ' + yomi(r[1]) + ' | ' + (g <= 4 ? g + '年まで' : '習わない字：' + over) + ' | ' + plain(m[1]) + '（' + plain(r[5]) + '・' + plain(r[6]) + '） | ' + r[2] + ' | ' + r[4] + ' | ' + r[9] + ' |');
});
const tags = (x) => [x[7], x[8]].filter(Boolean), no = (x) => (x[10] || '').split(',');
Y.forEach((r) => { const ok = Y.filter((x) => x[0] !== r[0] && x[2] !== r[2] && !tags(x).some((t) => tags(r).includes(t)) && !no(r).includes(x[0]) && !no(x).includes(r[0]));
  if (ok.length < 20) bad(r[0] + '：いっしょに 出せる ものが たりない'); });
const head = '| 番号 | 四字熟語 | よみ | 字の 学年 | □□と まちがい | いみ | ことばどおりの まちがい | ばめん |\n|---|---|---|---|---|---|---|---|\n';
let md = '# よじじゅくごの くに：四字熟語の 一覧\n\n- 3つの 形で 出します：①□□に 入る 2字を えらぶ　②いみを えらぶ　③ばめんに 合う 四字熟語を えらぶ。\n- 「□□と まちがい」は、□□に 入る 2字（まちがいの カード 2まい）です。\n- y001〜y' + String(numEnd).padStart(3, '0') + ' は、数字の 入った ものです（さいしょの ばしょに まとめます）。\n- 直したい ものは、番号（例：「y012」）で 教えてください。\n- いみは、辞書で 1つずつ 確かめて いません（要確認）。\n';
md += '\n## 4年生までに 習う 字だけで できて いる もの（' + rows.in.length + 'こ）\n\n' + head + rows.in.join('\n') + '\n';
md += '\n## 習わない 字が 入って いる もの（よく 使うので 足した もの。' + rows.out.length + 'こ）\n\n' + head + rows.out.join('\n') + '\n';
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('四字熟語 ' + Y.length + 'こ（4年生までの 字だけ ' + rows.in.length + 'こ／足した もの ' + rows.out.length + 'こ）。数字の 入った もの：さいしょの ' + numEnd + 'こ');
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);
