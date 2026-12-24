// つなぎことばの くに の データを たしかめて、先生が 見る 一覧（data/tsunagi/ichiran.md）を 作る。
// つかいかた： node hikarinoishi/tools/checkts.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'tsunagi');
global.window = {}; require(path.join(dir, 'tsunagi.js'));
const L = window.TSUNAGI, W = window.TSUNAGI_WORDS; let ng = 0; const bad = (t) => { ng++; console.log('✖ ' + t); };
const seen = {}, cnt = {};
Object.keys(W).forEach((w) => {
  const d = W[w];
  if (d.length !== 4 || d[3].length !== 2) bad(w + '：こうもくの 数');
  d[3].forEach((x) => { if (!W[x]) bad(w + '：まちがいの「' + x + '」が 一覧に ない'); else if (W[x][0] === d[0]) bad(w + '：まちがいの「' + x + '」が 同じ はたらき'); });
  if (W[d[3][0]] && W[d[3][1]] && W[d[3][0]][0] === W[d[3][1]][0]) bad(w + '：まちがいの 2つが 同じ はたらき');
});
let md = '# つなぎことばの くに：文の 一覧\n\n- 文は オリジナルです。ひらがな と カタカナ だけで 書いて います。\n- ①2つから えらぶ・②3つから えらぶ では、「まえの 文。□、あとの 文。」の □ に 入る つなぎことば を えらびます。\n- ③つづきの 文を えらぶ では、「まえの 文。つなぎことば、□」の □ に 入る 文を、あとの 文・まちがい 1・まちがい 2 から えらびます。\n- ①②の まちがいの つなぎことば は、はたらきの ちがう 組から 出します（下の 表）。\n\n| 番号 | ばしょ | つなぎことば | まえの 文 | あとの 文 | ③の まちがい 1 | ③の まちがい 2 |\n|---|---|---|---|---|---|---|\n';
L.forEach((r, i) => {
  if (r.length !== 6) bad(r[0] + '：こうもくの 数');
  if (r[0] !== 't' + String(i + 1).padStart(3, '0')) bad(r[0] + '：番号の 形・順');
  if (!W[r[1]]) bad(r[0] + '：「' + r[1] + '」が つなぎことばの 一覧に ない');
  if (r.join('').match(/[\u4e00-\u9fff]/)) bad(r[0] + '：漢字が ある');
  [2, 3, 4, 5].forEach((k) => { if (!/[。のぶ]$/.test(r[k])) bad(r[0] + '：文の おわりの 形 ' + r[k]); if (/　|  /.test(r[k])) bad(r[0] + '：空白の 形'); });
  if (new Set([r[3], r[4], r[5]]).size !== 3) bad(r[0] + '：③の こたえが 重なる');
  if (seen[r[2] + r[3]]) bad(r[0] + '：文が 重なる'); seen[r[2] + r[3]] = 1;
  Object.keys(W).forEach((w) => { if ((r[2] + r[3] + r[4] + r[5]).includes(w + '、')) bad(r[0] + '：文の 中に つなぎことば「' + w + '」が 入って いる'); });
  cnt[r[1]] = (cnt[r[1]] || 0) + 1;
  md += '| ' + [r[0], Math.floor(i / 10) + 1, r[1], r[2], r[3], r[4], r[5]].join(' | ') + ' |\n';
});
if (L.length !== 100) bad('文が 100組で ない（' + L.length + '）');
Object.keys(W).forEach((w) => { if (!cnt[w]) bad('「' + w + '」の 文が ない'); });
md += '\n## つなぎことば と はたらき\n\n| つなぎことば | 文の 数 | つかう とき | ヒント | ①②の まちがい |\n|---|---|---|---|---|\n';
Object.keys(W).forEach((w) => { md += '| ' + [w, cnt[w] || 0, W[w][1] + ' とき', W[w][2], W[w][3].join('・')].join(' | ') + ' |\n'; });
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('文 ' + L.length + '組　' + Object.keys(W).map((w) => w + ' ' + (cnt[w] || 0)).join('・') + '　' + (ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK'));
process.exit(ng ? 1 : 0);
