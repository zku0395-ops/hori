// オノマトペの くに の データを たしかめて、先生が 見る 一覧（data/onomatope/ichiran.md）を 作る。
// つかいかた： node hikarinoishi/tools/checkon.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'onomatope');
global.window = {}; require(path.join(dir, 'onomatope.js'));
const L = window.ONOMATOPE; let ng = 0; const bad = (t) => { ng++; console.log('✖ ' + t); };
const byW = {}, imi = {}, usedAsWrong = {};
L.forEach((r) => { if (byW[r[1]]) bad(r[0] + '：ことばが 重なる ' + r[1]); byW[r[1]] = r; if (imi[r[3]]) bad(r[0] + '：いみが 重なる'); imi[r[3]] = 1; });
let md = '# オノマトペの くに：ことばと 文の 一覧\n\n- おと は カタカナ、ようす は ひらがな。ことばと 文は オリジナルです。\n- 「まちがいの こたえ」は、その 文に 合わない ことば です（にた ことばは 入れて いません）。\n\n| 番号 | ことば | しゅるい | いみ | ばめん | □の 文 | まちがいの こたえ |\n|---|---|---|---|---|---|---|\n';
L.forEach((r, i) => {
  if (r.length !== 7) bad(r[0] + '：こうもくの 数');
  if (r[0] !== 'o' + String(i + 1).padStart(3, '0')) bad(r[0] + '：番号の 形・順');
  if (r[2] === 'o' ? !/^[ァ-ヶー]+$/.test(r[1]) : r[2] === 'y' ? !/^[ぁ-ん]+$/.test(r[1]) : true) bad(r[0] + '：しゅるいと 書き方');
  if (r.join('').match(/[\u4e00-\u9fff]/)) bad(r[0] + '：漢字が ある');
  if (r[5].split('□').length !== 2) bad(r[0] + '：□ が 1つで ない');
  if (r[4].includes(r[1]) || r[3].includes(r[1])) bad(r[0] + '：ばめん・いみに こたえが 入って いる');
  const w = r[6].split('・');
  if (w.length !== 3 || new Set(w).size !== 3) bad(r[0] + '：まちがいの こたえが 3つで ない');
  w.forEach((x) => { const t = byW[x]; if (!t) bad(r[0] + '：「' + x + '」は 一覧に ない'); else if (t === r) bad(r[0] + '：自分が 入って いる'); else if (t[2] !== r[2]) bad(r[0] + '：「' + x + '」は しゅるいが ちがう'); usedAsWrong[x] = (usedAsWrong[x] || 0) + 1; });
  md += '| ' + [r[0], r[1], r[2] === 'o' ? 'おと' : 'ようす', r[3], r[4], r[5], r[6]].join(' | ') + ' |\n';
});
const top = Object.entries(usedAsWrong).sort((a, b) => b[1] - a[1]).slice(0, 6).map((x) => x[0] + ' ' + x[1] + '回').join('、');
md += '\n- まちがいの こたえに よく 出る ことば：' + top + '\n';
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('ことば ' + L.length + 'こ（おと ' + L.filter((r) => r[2] === 'o').length + '・ようす ' + L.filter((r) => r[2] === 'y').length + '）　よく 出る まちがい：' + top + '　' + (ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK'));
process.exit(ng ? 1 : 0);
