// いくつかの ことばを まとめて 読んだ 声の ファイル（wav）を、音の ない ところで 切り分けます。
// つかいかた： node hikarinoishi/tools/kirikoe.js "C:/…/まとめた声.wav" 出す先のフォルダ k001,k002,k003
//   ・名前の 数と、切り分けた 数が 合わない ときは、何も 書かずに 止まります（切れ目の 一覧を 出します）。
//   ・4つめに 数字を 書くと、切れ目と みなす 音の ない 長さ（ミリ秒。はじめは 900。小さい「っ」の 間（0.5秒ほど）で 切れない 長さに します）を 変えられます。
const fs = require('fs'), path = require('path');
const [src, outDir, namesArg, gapArg] = process.argv.slice(2);
if (!src || !outDir || !namesArg) { console.log('つかいかた： node kirikoe.js まとめた声.wav 出す先 名前1,名前2,…'); process.exit(1); }
const names = namesArg.split(',').map((s) => s.trim()).filter(Boolean);
const b = fs.readFileSync(src);
let o = 12, fmt = null;
while (b.toString('ascii', o, o + 4) !== 'data') { if (b.toString('ascii', o, o + 4) === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; o += 8 + b.readUInt32LE(o + 4); }
const dataLen = Math.min(b.readUInt32LE(o + 4), b.length - o - 8); o += 8;
if (!fmt || fmt.ch !== 1 || fmt.bits !== 16) { console.log('この 形の wav は 切れません：', JSON.stringify(fmt)); process.exit(1); }
const sr = fmt.sr, n = dataLen >> 1, x = new Int16Array(n);
for (let i = 0; i < n; i++) x[i] = b.readInt16LE(o + i * 2);
// 10ミリ秒ごとの 大きさ
const F = Math.round(sr / 100), nf = Math.floor(n / F), lv = new Float32Array(nf);
for (let f = 0; f < nf; f++) { let e = 0; for (let i = 0; i < F; i++) { const v = x[f * F + i] / 32768; e += v * v; } lv[f] = Math.sqrt(e / F); }
const TH = 0.012, GAP = Math.round((Number(gapArg) || 900) / 10);
const segs = []; let s = -1, quiet = 0;
for (let f = 0; f <= nf; f++) {
  const on = f < nf && lv[f] > TH;
  if (on) { if (s < 0) s = f; quiet = 0; }
  else if (s >= 0) { quiet++; if (quiet >= GAP || f === nf) { segs.push([s, f - quiet + 1]); s = -1; quiet = 0; } }
}
const big = segs.filter(([a, e]) => e - a >= 5); // 0.05秒より 短い ものは 雑音と みなす
console.log('切り分けた 数：' + big.length + '／名前の 数：' + names.length);
big.forEach(([a, e], i) => console.log((names[i] || '?') + '  ' + (a / 100).toFixed(2) + '〜' + (e / 100).toFixed(2) + '秒（' + ((e - a) / 100).toFixed(2) + '秒）'));
if (big.length !== names.length) { console.log('数が 合わないので、書きませんでした。'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const PAD = 8; // 前後に 0.08秒の ゆとり
big.forEach(([a, e], i) => {
  const s0 = Math.max(0, (a - PAD) * F), s1 = Math.min(n, (e + PAD) * F), len = s1 - s0;
  const out = Buffer.alloc(44 + len * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + len * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(sr, 24); out.writeUInt32LE(sr * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(len * 2, 40);
  const fade = Math.round(sr * 0.02);
  for (let k = 0; k < len; k++) { let v = x[s0 + k]; if (k < fade) v = v * k / fade; else if (len - k < fade) v = v * (len - k) / fade; out.writeInt16LE(Math.round(v), 44 + k * 2); }
  fs.writeFileSync(path.join(outDir, names[i] + '.wav'), out);
});
console.log('書きました：' + outDir);
