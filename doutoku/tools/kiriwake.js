// ChatGPT で つくった 絵（よこ長の コマが 2×2 で ならんだ シート）を 切り分けて、img/*.webp に する
//
//   node doutoku/tools/kiriwake.js <画像> <なまえ> <なまえ> <なまえ> <なまえ>
//       … 左上 → 右上 → 左下 → 右下 の じゅんばん。「-」は とばす ます。
//         白い ふちと 茶色の わくを おとして、900×600 に する
//
// sharp が ひつようです（npm install sharp を した フォルダを SHARP_DIR に 入れます）。
const fs = require('fs');
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  try { sharp = require(path.join(process.env.SHARP_DIR || '', 'node_modules', 'sharp')); } catch (e2) { console.error('sharp が ありません。npm install sharp を して、SHARP_DIR に その フォルダを 入れて ください。'); process.exit(1); }
}
const IMG = path.join(__dirname, '..', 'img');
const [file, ...names] = process.argv.slice(2);
const COLS = 2, ROWS = 2;
const INSET = 8; // わくを おとす はば

// 1ます ぶんの 中で、白く ない ところ（コマ）の はんいを さがす
async function komaBox(src, box) {
  const { data, info } = await sharp(src).extract(box).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const dark = (x, y) => { const i = (y * w + x) * 3; return data[i] < 225 || data[i + 1] < 225 || data[i + 2] < 225; };
  const colN = new Array(w).fill(0), rowN = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dark(x, y)) { colN[x]++; rowN[y]++; }
  const xs = colN.map((n, i) => n > h * 0.3 ? i : -1).filter(i => i >= 0);
  const ys = rowN.map((n, i) => n > w * 0.3 ? i : -1).filter(i => i >= 0);
  if (!xs.length || !ys.length) return box;
  return { left: box.left + xs[0] + INSET, top: box.top + ys[0] + INSET, width: xs[xs.length - 1] - xs[0] + 1 - INSET * 2, height: ys[ys.length - 1] - ys[0] + 1 - INSET * 2 };
}

(async () => {
  if (!file || !names.length) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); return; }
  fs.mkdirSync(IMG, { recursive: true });
  const meta = await sharp(file).metadata();
  const cw = Math.floor(meta.width / COLS), ch = Math.floor(meta.height / ROWS);
  for (let i = 0; i < names.length && i < COLS * ROWS; i++) {
    if (names[i] === '-') continue;
    const box = { left: (i % COLS) * cw, top: Math.floor(i / COLS) * ch, width: cw, height: ch };
    const b = await komaBox(file, box);
    await sharp(file).extract(b).resize(900, 600, { fit: 'cover' }).webp({ quality: 84 }).toFile(path.join(IMG, names[i] + '.webp'));
    console.log('できました：', names[i], b.width + '×' + b.height);
  }
})().catch(e => { console.error(e); process.exit(1); });
