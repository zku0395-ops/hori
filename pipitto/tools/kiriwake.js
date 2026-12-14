// ChatGPT で つくった「10この 絵が ならんだ 1まい」を 切り分けて、アプリ用の 絵（img/*.webp）に する
//
//   node pipitto/tools/kiriwake.js <画像> <おだいの id> [--cols=5 --rows=2 --size=400]
//       … 例：node pipitto/tools/kiriwake.js "C:/Users/…/Downloads/kudamono.png" k
//          → img/k1.webp 〜 img/k10.webp（上の段の 左から じゅんに 1〜5、下の段が 6〜10）
//
// ・白い すきまを さがして 切るので、ますの 大きさが そろって いなくても 切れます。
// ・背景は 白の まま（すかしません。だいこん・おにぎり など 白い ものが 消えないように）。
// ・sharp が ひつようです（npm install sharp をして、その フォルダを SHARP_DIR に 入れます）。
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) {
  try { sharp = require(path.join(process.env.SHARP_DIR || '', 'node_modules', 'sharp')); } catch (e2) { console.error('sharp が ありません。npm install sharp を して、SHARP_DIR に その フォルダを 入れて ください。'); process.exit(1); }
}
const IMG = path.join(__dirname, '..', 'img');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = {}; process.argv.slice(2).filter(a => a.startsWith('--')).forEach(a => { const [k, v] = a.slice(2).split('='); opt[k] = v; });
const [file, id] = args;
const COLS = Number(opt.cols) || 5, ROWS = Number(opt.rows) || 2, SIZE = Number(opt.size) || 400;
if (!file || !id) { console.error('つかいかた：node pipitto/tools/kiriwake.js <画像> <おだいの id>'); process.exit(1); }

// prof（1列ごとの「白で ない 点」の 数）から、n こに 分ける 切れ目を さがす（いちばん 広い 白い すきまの まん中）
function cuts(prof, n) {
  const tol = Math.max(...prof) * 0.01;
  let a = 0, b = prof.length - 1;
  while (a < b && prof[a] <= tol) a++;
  while (b > a && prof[b] <= tol) b--;
  const gaps = [];
  for (let i = a; i <= b; i++) {
    if (prof[i] > tol) continue;
    let j = i; while (j <= b && prof[j] <= tol) j++;
    gaps.push([i, j - 1]); i = j;
  }
  gaps.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]));
  if (gaps.length < n - 1) return null;
  const mids = gaps.slice(0, n - 1).map(g => Math.round((g[0] + g[1]) / 2)).sort((x, y) => x - y);
  return [a].concat(mids, [b + 1]);
}

(async () => {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const ink = (x, y) => { const i = (y * w + x) * 3; return data[i] < 238 || data[i + 1] < 238 || data[i + 2] < 238 ? 1 : 0; };
  const rowProf = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rowProf[y] += ink(x, y);
  let ys = cuts(rowProf, ROWS);
  if (!ys) { console.log('段の すきまが 見つからないので、同じ 高さで 切ります'); ys = Array.from({ length: ROWS + 1 }, (_, i) => Math.round(h * i / ROWS)); }
  let n = 0;
  for (let r = 0; r < ROWS; r++) {
    const colProf = new Array(w).fill(0);
    for (let y = ys[r]; y < ys[r + 1]; y++) for (let x = 0; x < w; x++) colProf[x] += ink(x, y);
    let xs = cuts(colProf, COLS);
    if (!xs) { console.log((r + 1) + '段めの すきまが 見つからないので、同じ はばで 切ります'); xs = Array.from({ length: COLS + 1 }, (_, i) => Math.round(w * i / COLS)); }
    for (let c = 0; c < COLS; c++) {
      n++;
      const cell = await sharp(file).removeAlpha().extract({ left: xs[c], top: ys[r], width: xs[c + 1] - xs[c], height: ys[r + 1] - ys[r] }).toBuffer();
      const out = path.join(IMG, id + n + '.webp');
      await sharp(cell).trim({ background: '#ffffff', threshold: 18 }).resize(SIZE, SIZE, { fit: 'contain', background: '#ffffff' })
        .extend({ top: 12, bottom: 12, left: 12, right: 12, background: '#ffffff' }).webp({ quality: 84 }).toFile(out);
      console.log('✔ ' + path.basename(out));
    }
  }
})().catch(e => { console.error(e.message); process.exit(1); });
