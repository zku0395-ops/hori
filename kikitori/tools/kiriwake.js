// ChatGPT で つくった「コマが ならんだ 1まい」を 切り分けて、アプリ用の 絵（img/*.webp）に する
//
//   node kikitori/tools/kiriwake.js <画像> <名前1,名前2,…> [--cols=3 --rows=2 --size=512]
//       … 例：node kikitori/tools/kiriwake.js "C:/Users/…/Downloads/kikitori_chara.png" luna1,luna2,luna3,mimi1,mimi2,mimi3
//          → img/luna1.webp …（上の段の 左から じゅんに）
//
// ・白い すきまを さがして 切ります。コマの ふちの 白は けずります。
// ・sharp が ひつようです（npm install sharp を した フォルダを SHARP_DIR に 入れます）。
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  try { sharp = require(path.join(process.env.SHARP_DIR || '', 'node_modules', 'sharp')); } catch (e2) { console.error('sharp が ありません。npm install sharp を して、SHARP_DIR に その フォルダを 入れて ください。'); process.exit(1); }
}
const IMG = path.join(__dirname, '..', 'img');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = {}; process.argv.slice(2).filter(a => a.startsWith('--')).forEach(a => { const [k, v] = a.slice(2).split('='); opt[k] = v; });
const file = args[0], names = String(args[1] || '').split(',').filter(Boolean);
const COLS = Number(opt.cols) || 3, ROWS = Number(opt.rows) || 2, SIZE = Number(opt.size) || 512;
if (!file || names.length !== COLS * ROWS) { console.error('つかいかた：node kikitori/tools/kiriwake.js <画像> <名前を ' + (COLS * ROWS) + 'こ、コンマで つなぐ>'); process.exit(1); }

// prof（1列ごとの「白で ない 点」の 数）から、白で ない まとまりを 大きい じゅんに n こ えらぶ
function bands(prof, n, len) {
  const tol = len * 0.04, out = [];
  for (let i = 0; i < prof.length; i++) {
    if (prof[i] <= tol) continue;
    let j = i; while (j < prof.length && prof[j] > tol) j++;
    out.push([i, j - 1]); i = j;
  }
  out.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
  if (out.length < n) return null;
  return out.slice(0, n).sort((a, b) => a[0] - b[0]);
}

(async () => {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const ink = (x, y) => { const i = (y * w + x) * 3; return data[i] < 235 || data[i + 1] < 235 || data[i + 2] < 235 ? 1 : 0; };
  const rowProf = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rowProf[y] += ink(x, y);
  const ys = bands(rowProf, ROWS, w);
  if (!ys) { console.error('段が 見つかりません。'); process.exit(1); }
  let n = 0;
  for (let r = 0; r < ROWS; r++) {
    const colProf = new Array(w).fill(0);
    for (let y = ys[r][0]; y <= ys[r][1]; y++) for (let x = 0; x < w; x++) colProf[x] += ink(x, y);
    const xs = bands(colProf, COLS, ys[r][1] - ys[r][0] + 1);
    if (!xs) { console.error((r + 1) + '段めの コマが 見つかりません。'); process.exit(1); }
    for (let c = 0; c < COLS; c++) {
      const pad = 4; // ふちに のこる 白を けずる
      const out = path.join(IMG, names[n++] + '.webp');
      await sharp(file).removeAlpha()
        .extract({ left: xs[c][0] + pad, top: ys[r][0] + pad, width: xs[c][1] - xs[c][0] + 1 - pad * 2, height: ys[r][1] - ys[r][0] + 1 - pad * 2 })
        .resize(SIZE, SIZE, { fit: 'cover' }).webp({ quality: 84 }).toFile(out);
      console.log('✔ ' + path.basename(out));
    }
  }
})().catch(e => { console.error(e.message); process.exit(1); });
