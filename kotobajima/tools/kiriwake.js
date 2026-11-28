// ChatGPT で つくった 絵を 切り分けて、アプリ用の 絵（img/*.webp）に する
//
//   node kotobajima/tools/kiriwake.js cut <画像> <なまえ> <なまえ> … --cols=4 --rows=2 --w=320 --h=320
//       … ならんだ 絵を 1こずつに 切り分ける（白い 背景は すかす）。「-」は とばす ます
//   node kotobajima/tools/kiriwake.js bg <画像> <なまえ> [--w=1600 --h=1067]
//       … 地図・はいけい・だいめいの 絵（切り分けない。小さく して webp に する）
//
// ・白い 背景は すかします（絵の ふちから つながって いる 白だけ。体の 中の 白は のこります）。
// ・ますの さかいを またいで いても 切れないように、ものの かたまりごとに 分けて、いちばん 近い ますに 入れます。
// ・sharp が ひつようです（npm install sharp をして、その フォルダを SHARP_DIR に 入れます）。
const fs = require('fs');
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  try { sharp = require(path.join(process.env.SHARP_DIR || '', 'node_modules', 'sharp')); } catch (e2) { console.error('sharp が ありません。npm install sharp を して、SHARP_DIR に その フォルダを 入れて ください。'); process.exit(1); }
}
const IMG = path.join(__dirname, '..', 'img');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = {}; process.argv.slice(2).filter(a => a.startsWith('--')).forEach(a => { const [k, v] = a.slice(2).split('='); opt[k] = v === undefined ? true : v; });
const [mode, file, ...names] = args;

// ふちから つながって いる 白（うすい 灰色）を すかす
function clearWhite(buf, w, h) {
  const seen = new Uint8Array(w * h), stack = [];
  const isBg = (i) => { const a = buf[i * 4 + 3]; if (a < 20) return true; const r = buf[i * 4], g = buf[i * 4 + 1], b = buf[i * 4 + 2]; return r > 236 && g > 236 && b > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 14; };
  const push = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (seen[i]) return; seen[i] = 1; if (isBg(i)) stack.push(i); };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) { const i = stack.pop(); buf[i * 4 + 3] = 0; const x = i % w, y = (i - x) / w; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (buf[i * 4 + 3] === 0) continue;
    const n = [i - 1, i + 1, i - w, i + w].filter(j => buf[j * 4 + 3] === 0).length;
    if (n && buf[i * 4] > 225 && buf[i * 4 + 1] > 225 && buf[i * 4 + 2] > 225) buf[i * 4 + 3] = 90;
  }
}

async function cut(cols, rows, outW, outH) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  clearWhite(data, w, h);
  // --holes=400：かこまれた 白（ゆびわの あな など）も、この 大きさ（px）より 大きければ すかす
  if (opt.holes) {
    const min = Number(opt.holes), seen = new Uint8Array(w * h);
    const white = (i) => data[i * 4 + 3] > 200 && data[i * 4] > 240 && data[i * 4 + 1] > 240 && data[i * 4 + 2] > 240;
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || !white(s)) continue;
      const st = [s], all = []; seen[s] = 1;
      while (st.length) { const i = st.pop(); all.push(i); const x = i % w, y = (i - x) / w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!seen[j] && white(j)) { seen[j] = 1; st.push(j); } } }
      if (all.length >= min) all.forEach(i => { data[i * 4 + 3] = 0; });
    }
  }
  // かたまりに 分ける（すこし はなれた かけらも 同じ ものに なるよう、まず ますの まん中に 近い ほうへ 入れる）
  const lab = new Int32Array(w * h), comps = [null];
  for (let s = 0; s < w * h; s++) {
    if (lab[s] || data[s * 4 + 3] < 30) continue;
    const id = comps.length, c = { n: 0, sx: 0, sy: 0 }; comps.push(c);
    const st = [s]; lab[s] = id;
    while (st.length) { const i = st.pop(); const x = i % w, y = (i - x) / w; c.n++; c.sx += x; c.sy += y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!lab[j] && data[j * 4 + 3] >= 30) { lab[j] = id; st.push(j); } } }
  }
  const cw = w / cols, ch = h / rows;
  const cellOf = comps.map(c => c && c.n >= 30 ? Math.min(rows - 1, Math.floor(c.sy / c.n / ch)) * cols + Math.min(cols - 1, Math.floor(c.sx / c.n / cw)) : -1);
  for (let k = 0; k < names.length; k++) {
    if (names[k] === '-') continue;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < w * h; i++) if (lab[i] && cellOf[lab[i]] === k) { const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { console.error('  ' + names[k] + '：絵が 見つかりません'); continue; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, buf = Buffer.alloc(bw * bh * 4);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y + y0) * w + x + x0; if (lab[i] && cellOf[lab[i]] === k) data.copy(buf, (y * bw + x) * 4, i * 4, i * 4 + 4); }
    const pad = Math.round(outW * 0.03);
    const fitted = await sharp(buf, { raw: { width: bw, height: bh, channels: 4 } }).resize({ width: outW - pad * 2, height: outH - pad * 2, fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
    const left = Math.round((outW - fitted.info.width) / 2), top = outH - pad - fitted.info.height;
    const out = path.join(IMG, names[k] + '.webp');
    await sharp({ create: { width: outW, height: outH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: fitted.data, left, top }]).webp({ quality: 88, alphaQuality: 92 }).toFile(out);
    console.log('  ' + names[k] + '.webp  ' + Math.round(fs.statSync(out).size / 1024) + 'KB  (' + bw + 'x' + bh + ')');
  }
}
(async () => {
  if (!fs.existsSync(IMG)) fs.mkdirSync(IMG);
  if (!file || !fs.existsSync(file)) { console.error('画像が ありません：' + file); process.exit(1); }
  if (mode === 'cut') await cut(Number(opt.cols) || names.length, Number(opt.rows) || 1, Number(opt.w) || 320, Number(opt.h) || 320);
  else if (mode === 'bg') { const out = path.join(IMG, names[0] + '.webp'); await sharp(file).resize({ width: Number(opt.w) || 1600, height: Number(opt.h) || 1067, fit: 'cover' }).webp({ quality: 80 }).toFile(out); console.log('  ' + path.basename(out) + '  ' + Math.round(fs.statSync(out).size / 1024) + 'KB'); }
  else { console.error('つかいかた：cut / bg'); process.exit(1); }
})();
