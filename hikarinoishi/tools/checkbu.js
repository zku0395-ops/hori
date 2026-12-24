// ぶしゅの くに の データを たしかめて、先生が 見る 一覧（data/bushu/ichiran.md）を 作る。
// つかいかた： node hikarinoishi/tools/checkbu.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'bushu');
global.window = {}; require(path.join(dir, 'bushu.js'));
const B = window.BUSHU; let ng = 0; const bad = (t) => { ng++; console.log('✖ ' + t); };
const ids = {}, used = {}; const PLACE = ['へん', 'つくり', 'かんむり', 'あし', 'たれ', 'にょう', 'かまえ'];
B.forEach((r) => { ids[r[0]] = 1; });
let md = '# ぶしゅの くに：部首と 漢字の 一覧\n\n- 辞典の 部首と 見た目が ちがう 漢字（聞・問・字・空・鳴・酒・相 など）は、入れて いません。\n- 漢字ごとの 部首は、辞典で 確かめて いません（要確認）。ちがう 所は 教えて ください。\n\n| 番号 | なまえ | かたち | ばしょ | いみ | かんじ | 数 |\n|---|---|---|---|---|---|---|\n';
let total = 0;
B.forEach((r, i) => {
  const k = Array.from(r[5]);
  if (r[0] !== 'b' + String(i + 1).padStart(2, '0')) bad(r[0] + '：番号の 形・順');
  if (!PLACE.includes(r[3])) bad(r[0] + '：ばしょ');
  if (k.length < 3) bad(r[0] + '：かんじが 3こ より 少ない');
  if (/[\u4e00-\u9fff]/.test(r[1] + r[4])) bad(r[0] + '：なまえ・いみに 漢字');
  k.forEach((c) => { if (used[c]) bad(r[0] + '：「' + c + '」が ' + used[c] + ' にも ある'); used[c] = r[0]; });
  (r[6] || []).forEach((x) => { if (!ids[x] || x === r[0]) bad(r[0] + '：まちがえやすい 番号 ' + x); });
  total += k.length;
  md += '| ' + [r[0], r[1], r[2], r[3], r[4] || '（出さない）', k.join(' '), k.length].join(' | ') + ' |\n';
});
const NG = window.BUSHU_NG || {};
Object.keys(NG).forEach((id) => { if (!ids[id]) bad('BUSHU_NG：番号 ' + id); Array.from(NG[id]).forEach((ch) => { if (!used[ch]) bad('BUSHU_NG ' + id + '：「' + ch + '」は 一覧に ない'); else if (used[ch] === id) bad('BUSHU_NG ' + id + '：「' + ch + '」は 自分の 字'); }); });
B.forEach((r) => { const n = Object.keys(used).filter((ch) => used[ch] !== r[0] && !(NG[r[0]] || '').includes(ch)).length; if (n < 40) bad(r[0] + '：まちがいに 出せる 字が ' + n + 'こ'); });
if (process.argv[2]) { const set = new Set(Array.from(fs.readFileSync(process.argv[2], 'utf8'))); Object.keys(used).forEach((c) => { if (!set.has(c)) bad('「' + c + '」は 1〜4年の 漢字に ない'); }); }
fs.writeFileSync(path.join(dir, 'ichiran.md'), md);
console.log('ぶしゅ ' + B.length + 'こ ／ かんじ ' + total + 'こ　' + (ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK'));
process.exit(ng ? 1 : 0);
