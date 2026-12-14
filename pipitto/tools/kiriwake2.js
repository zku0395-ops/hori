// ChatGPT で つくった「10この 絵が ならんだ 1まい」を 切り分ける（かたまりで 切る 版）
//
//   node pipitto/tools/kiriwake2.js <画像> <おだいの id> [--cols=5 --rows=2 --size=400 --join=7]
//       → img/<id>1.webp 〜 img/<id>10.webp（上の段の 左から 1〜5、下の段が 6〜10）
//
// ・kiriwake.js は 白い すきまで まっすぐ 切ります。絵が 近くて すきまが ない ときは、となりの 絵が まざります。
// ・こちらは、つながった「かたまり」を さがして、ますごとに まとめます。となりの 絵の はしは 白で 消します。
// ・背景は 白の まま（すかしません）。sharp が ひつようです（SHARP_DIR に 入れた フォルダ）。
const path = require('path');
const fs = require('fs');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  try { sharp = require(path.join(process.env.SHARP_DIR || '', 'node_modules', 'sharp')); } catch (e2) { console.error('sharp が ありません。npm install sharp を して、SHARP_DIR に その フォルダを 入れて ください。'); process.exit(1); }
}
sharp.cache(false);
const IMG = path.join(__dirname, '..', 'img');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = {}; process.argv.slice(2).filter(a => a.startsWith('--')).forEach(a => { const [k, v] = a.slice(2).split('='); opt[k] = v; });
const [file, id] = args;
const COLS = Number(opt.cols) || 5, ROWS = Number(opt.rows) || 2, SIZE = Number(opt.size) || 400, JOIN = Number(opt.join) || 7;
if (!file || !id) { console.error('つかいかた：node pipitto/tools/kiriwake2.js <画像> <おだいの id>'); process.exit(1); }

(async () => {
  const { data, info } = await sharp(fs.readFileSync(file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  // 1. 白で ない 点
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) ink[i] = (data[i * 3] < 236 || data[i * 3 + 1] < 236 || data[i * 3 + 2] < 236) ? 1 : 0;
  // 2. 少し ふくらませる（1つの 絵の 中の 小さな すきまを つなぐ）
  const fat = new Uint8Array(w * h);
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let run = -1e9; for (let x = 0; x < w; x++) { if (ink[y * w + x]) run = x; if (x - run <= JOIN) tmp[y * w + x] = 1; } run = 1e9; for (let x = w - 1; x >= 0; x--) { if (ink[y * w + x]) run = x; if (run - x <= JOIN) tmp[y * w + x] = 1; } }
  for (let x = 0; x < w; x++) { let run = -1e9; for (let y = 0; y < h; y++) { if (tmp[y * w + x]) run = y; if (y - run <= JOIN) fat[y * w + x] = 1; } run = 1e9; for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) run = y; if (run - y <= JOIN) fat[y * w + x] = 1; } }
  // 3. かたまりに 番号を つける
  const lab = new Int32Array(w * h); const comps = [null];
  for (let s = 0; s < w * h; s++) {
    if (!fat[s] || lab[s]) continue;
    const n = comps.length; const c = { n, area: 0, x0: w, y0: h, x1: 0, y1: 0, sx: 0, sy: 0 }; comps.push(c);
    const st = [s]; lab[s] = n;
    while (st.length) {
      const i = st.pop(); const x = i % w, y = (i - x) / w;
      c.area++; c.sx += x; c.sy += y; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      if (x > 0 && fat[i - 1] && !lab[i - 1]) { lab[i - 1] = n; st.push(i - 1); }
      if (x < w - 1 && fat[i + 1] && !lab[i + 1]) { lab[i + 1] = n; st.push(i + 1); }
      if (y > 0 && fat[i - w] && !lab[i - w]) { lab[i - w] = n; st.push(i - w); }
      if (y < h - 1 && fat[i + w] && !lab[i + w]) { lab[i + w] = n; st.push(i + w); }
    }
  }
  const list = comps.slice(1).filter(c => c.area >= 60);
  // 4. ますごとに「いちばん 大きい かたまり」を 親に する
  const cellOf = (c) => { const cx = c.sx / c.area, cy = c.sy / c.area; return Math.min(ROWS - 1, Math.floor(cy / (h / ROWS))) * COLS + Math.min(COLS - 1, Math.floor(cx / (w / COLS))); };
  const anchors = new Array(COLS * ROWS).fill(null);
  list.forEach(c => { const k = cellOf(c); if (!anchors[k] || c.area > anchors[k].area) anchors[k] = c; });
  if (anchors.some(a => !a)) { console.error('絵が 見つからない ますが あります：' + anchors.map((a, i) => a ? '' : (i + 1)).filter(Boolean).join(',')); process.exit(1); }
  // 5. のこりの かたまりは、いちばん 近い 親に 入れる
  const gap = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
  const owner = new Int32Array(comps.length).fill(-1);
  anchors.forEach((a, k) => { owner[a.n] = k; });
  const box = anchors.map(a => ({ x0: a.x0, y0: a.y0, x1: a.x1, y1: a.y1 }));
  list.filter(c => owner[c.n] < 0).sort((a, b) => b.area - a.area).forEach(c => {
    let best = 0, bd = 1e9;
    anchors.forEach((a, k) => { const d = gap(c, box[k]); if (d < bd) { bd = d; best = k; } });
    owner[c.n] = best;
    const b = box[best]; b.x0 = Math.min(b.x0, c.x0); b.y0 = Math.min(b.y0, c.y0); b.x1 = Math.max(b.x1, c.x1); b.y1 = Math.max(b.y1, c.y1);
  });
  // 6. ますごとに 切りぬく（ほかの ますの かたまりは 白で 消す）
  for (let k = 0; k < COLS * ROWS; k++) {
    const b = box[k]; const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
    const out = Buffer.alloc(bw * bh * 3, 255);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = (b.y0 + y) * w + (b.x0 + x); const l = lab[i];
      if (l && owner[l] !== k) continue;      // となりの 絵は 白の まま
      out[(y * bw + x) * 3] = data[i * 3]; out[(y * bw + x) * 3 + 1] = data[i * 3 + 1]; out[(y * bw + x) * 3 + 2] = data[i * 3 + 2];
    }
    const dest = path.join(IMG, id + (k + 1) + '.webp');
    const buf = await sharp(out, { raw: { width: bw, height: bh, channels: 3 } }).resize(SIZE, SIZE, { fit: 'contain', background: '#ffffff' })
      .extend({ top: 12, bottom: 12, left: 12, right: 12, background: '#ffffff' }).webp({ quality: 84 }).toBuffer();
    fs.writeFileSync(dest, buf);
  }
  console.log('✔ ' + id + '1 〜 ' + id + (COLS * ROWS) + '（かたまり ' + list.length + 'こ）');
})().catch(e => { console.error(e.message); process.exit(1); });
