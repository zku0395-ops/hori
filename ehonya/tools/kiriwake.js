// ChatGPT で つくった 絵（コマが ならんだ シート）を 切り分けて、img/*.webp に する
//
//   node ehonya/tools/kiriwake.js koma <画像> <なまえ> <なまえ> … --cols=2 --rows=2
//       … お話の コマ。左上から よこに じゅんばん。「-」は とばす ます。白い ふちを つめて 560×560 に する
//   node ehonya/tools/kiriwake.js chara <画像> <なまえ> … --cols=3 --rows=1
//       … キャラクター。白い 背景を すかして 480×480 に する
//   node ehonya/tools/kiriwake.js bg <画像> <なまえ>
//       … はいけい。1まい そのまま 1600×900 に する
//
// sharp が ひつようです（npm install sharp を した フォルダを SHARP_DIR に 入れます）。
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

// ふちから つながって いる 白を すかす
function clearWhite(buf, w, h) {
  const seen = new Uint8Array(w * h), stack = [];
  const isBg = (i) => { const r = buf[i * 4], g = buf[i * 4 + 1], b = buf[i * 4 + 2]; return buf[i * 4 + 3] < 20 || (r > 236 && g > 236 && b > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 14); };
  const push = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (seen[i]) return; seen[i] = 1; if (isBg(i)) stack.push(i); };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) { const i = stack.pop(); buf[i * 4 + 3] = 0; const x = i % w, y = (i - x) / w; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
}

// 1ます ぶんの 中で、白く ない ところ（コマ）の はんいを さがす
async function komaBox(src, box) {
  const { data, info } = await sharp(src).extract(box).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const dark = (x, y) => { const i = (y * w + x) * 3; return data[i] < 225 || data[i + 1] < 225 || data[i + 2] < 225; };
  const colN = new Array(w).fill(0), rowN = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dark(x, y)) { colN[x]++; rowN[y]++; }
  // コマの わくは、たて・よこに 長く つづく。ますの 3わり いじょうが 白く ない 列・行を コマの 中と みる
  const xs = colN.map((n, i) => n > h * 0.3 ? i : -1).filter(i => i >= 0);
  const ys = rowN.map((n, i) => n > w * 0.3 ? i : -1).filter(i => i >= 0);
  if (!xs.length || !ys.length) return box;
  return { left: box.left + xs[0], top: box.top + ys[0], width: xs[xs.length - 1] - xs[0] + 1, height: ys[ys.length - 1] - ys[0] + 1 };
}

(async () => {
  if (!mode || !file || !names.length) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); return; }
  fs.mkdirSync(IMG, { recursive: true });
  const meta = await sharp(file).metadata();
  if (mode === 'bg') {
    await sharp(file).resize(1600, 900, { fit: 'cover' }).webp({ quality: 80 }).toFile(path.join(IMG, names[0] + '.webp'));
    console.log('できました：', names[0]); return;
  }
  const cols = Number(opt.cols) || names.length, rows = Number(opt.rows) || 1;
  const cw = Math.floor(meta.width / cols), ch = Math.floor(meta.height / rows);
  for (let i = 0; i < names.length; i++) {
    if (names[i] === '-') continue;
    const box = { left: (i % cols) * cw, top: Math.floor(i / cols) * ch, width: cw, height: ch };
    const out = path.join(IMG, names[i] + '.webp');
    if (mode === 'koma') {
      const b = await komaBox(file, box);
      await sharp(file).extract(b).resize(560, 560, { fit: 'contain', background: '#ffffff' }).webp({ quality: 82 }).toFile(out);
    } else {
      const { data, info } = await sharp(file).extract(box).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      clearWhite(data, info.width, info.height);
      const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
      const t = await sharp(png).trim({ threshold: 1 }).toBuffer();
      await sharp(t).resize(480, 480, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86 }).toFile(out);
    }
    console.log('できました：', names[i]);
  }
})().catch(e => { console.error(e); process.exit(1); });
