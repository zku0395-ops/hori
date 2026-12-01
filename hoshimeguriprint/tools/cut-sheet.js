// ChatGPT で作った「10この絵が 1まいに ならんだ画像（2だん×5れつ）」を、1こずつに 切り分けます。
// つかいかた：node hoshimeguriprint/tools/cut-sheet.js <画像> <出す フォルダ> <大きさpx> <名前1> … <名前10>
// （sharp が いります。絵の まわりの 白い ところを 見つけて 切るので、ならびが 少し ずれて いても 大丈夫です）
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const [src, outDir, sizeArg, ...names] = process.argv.slice(2);
const SIZE = Number(sizeArg), ROWS = 2, COLS = names.length / ROWS;

// 白でない ところの ある 帯（おび）を さがし、n本に まとめる
function bands(ink, n) {
  const max = Math.max(...ink), th = Math.max(2, max * 0.004);
  let b = [], s = -1;
  ink.forEach((v, i) => { if (v > th && s < 0) s = i; if (v <= th && s >= 0) { b.push([s, i - 1]); s = -1; } });
  if (s >= 0) b.push([s, ink.length - 1]);
  b = b.filter(x => x[1] - x[0] > 3);
  while (b.length > n) {   // いちばん せまい すきまを つなぐ
    let k = 0, g = Infinity;
    for (let i = 0; i + 1 < b.length; i++) { const d = b[i + 1][0] - b[i][1]; if (d < g) { g = d; k = i; } }
    b.splice(k, 2, [b[k][0], b[k + 1][1]]);
  }
  if (b.length < n) {
    // 絵が くっついて いて すきまが ない とき：n等分の 近くで、いちばん 絵の うすい ところで 切る
    const lo = b[0][0], hi = b[b.length - 1][1], cell = (hi - lo + 1) / n, cuts = [lo];
    for (let i = 1; i < n; i++) {
      const c = Math.round(lo + cell * i), r = Math.round(cell * 0.22);
      let best = c;
      for (let x = c - r; x <= c + r; x++) if (ink[x] < ink[best] || (ink[x] === ink[best] && Math.abs(x - c) < Math.abs(best - c))) best = x;
      cuts.push(best);
    }
    cuts.push(hi + 1);
    b = cuts.slice(0, -1).map((s0, i) => [s0, cuts[i + 1] - 1]);
  }
  return b;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { data, info } = await sharp(src).flatten({ background: '#ffffff' }).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  const isInk = (x, y) => { const i = (y * W + x) * C; return data[i] < 232 || data[i + 1] < 232 || data[i + 2] < 232; };
  const rowInk = Array.from({ length: H }, (_, y) => { let n = 0; for (let x = 0; x < W; x++) if (isInk(x, y)) n++; return n; });
  const rb = bands(rowInk, ROWS);
  let k = 0;
  for (const [y0, y1] of rb) {
    const colInk = Array.from({ length: W }, (_, x) => { let n = 0; for (let y = y0; y <= y1; y++) if (isInk(x, y)) n++; return n; });
    for (const [x0, x1] of bands(colInk, COLS)) {
      // その ますの 中で、上下を もういちど つめる
      let t = y1, bt = y0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (isInk(x, y)) { if (y < t) t = y; if (y > bt) bt = y; }
      const w = x1 - x0 + 1, h = bt - t + 1, side = Math.round(Math.max(w, h) * 1.06);
      const out = path.join(outDir, names[k++] + '.webp');
      // （sharp は 大きさを 変えてから まわりを 足すので、2回に 分ける）
      const sq = await sharp(src).flatten({ background: '#ffffff' }).extract({ left: x0, top: t, width: w, height: h })
        .extend({ top: Math.floor((side - h) / 2), bottom: Math.ceil((side - h) / 2), left: Math.floor((side - w) / 2), right: Math.ceil((side - w) / 2), background: '#ffffff' }).png().toBuffer();
      await sharp(sq).resize(SIZE, SIZE).webp({ quality: 86 }).toFile(out);
      console.log(path.basename(out), `${w}x${h}`);
    }
  }
})().catch(e => { console.error(String(e.message || e)); process.exit(1); });
