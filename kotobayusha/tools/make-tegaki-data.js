// てがきの 見本データ（kotobayusha/tegaki-data.js）を つくる道具。
// kanji1/data/strokes.js と katakana/index.html（KanjiVG の 書き順データ）から、ひらがなと カタカナの線を 点の ならびに して 書き出す。
// つかいかた：node kotobayusha/tools/make-tegaki-data.js
const fs = require('fs'), path = require('path');
const rootDir = path.join(__dirname, '..', '..');
global.window = {};
require(path.join(rootDir, 'kanji1', 'data', 'strokes.js'));
const S = window.KANJI_STROKES;
// カタカナは katakana/index.html の 中の 書き順データ（これも KanjiVG）から とる
const kHtml = fs.readFileSync(path.join(rootDir, 'katakana', 'index.html'), 'utf8');
const kLine = kHtml.split(/\r?\n/).find(l => l.includes('const STROKES = {'));
Object.assign(S, JSON.parse(kLine.slice(kLine.indexOf('{'), kLine.lastIndexOf('}') + 1)));

const CHARS = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
const KATA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
// ゛゜の つく字は 見本に 入れない（tegaki.js が、右上の ゛゜ を 見つけて 付ける）

// SVG の path（M L H V C S Q T、大文字・小文字）を 点の ならびに する
function sample(d) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g);
  let i = 0, cmd = '', x = 0, y = 0, px = 0, py = 0, sx = 0, sy = 0; const out = [];
  const num = () => parseFloat(tok[i++]);
  const bez = (p0, p1, p2, p3) => { for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t;
    out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M') { x = ox + num(); y = oy + num(); sx = x; sy = y; out.push([x, y]); cmd = rel ? 'l' : 'L'; px = x; py = y; }
    else if (C === 'L') { x = ox + num(); y = oy + num(); out.push([x, y]); px = x; py = y; }
    else if (C === 'H') { x = ox + num(); out.push([x, y]); px = x; py = y; }
    else if (C === 'V') { y = oy + num(); out.push([x, y]); px = x; py = y; }
    else if (C === 'C') { const a = [ox + num(), oy + num()], b = [ox + num(), oy + num()], e = [ox + num(), oy + num()];
      bez([x, y], a, b, e); px = b[0]; py = b[1]; x = e[0]; y = e[1]; }
    else if (C === 'S') { const a = [2 * x - px, 2 * y - py], b = [ox + num(), oy + num()], e = [ox + num(), oy + num()];
      bez([x, y], a, b, e); px = b[0]; py = b[1]; x = e[0]; y = e[1]; }
    else if (C === 'Q') { const q = [ox + num(), oy + num()], e = [ox + num(), oy + num()];
      bez([x, y], [x + 2 / 3 * (q[0] - x), y + 2 / 3 * (q[1] - y)], [e[0] + 2 / 3 * (q[0] - e[0]), e[1] + 2 / 3 * (q[1] - e[1])], e); px = q[0]; py = q[1]; x = e[0]; y = e[1]; }
    else if (C === 'Z') { x = sx; y = sy; out.push([x, y]); }
    else throw new Error('しらない命令: ' + cmd + ' in ' + d);
  }
  return out;
}

function build(chars) { const data = {};
[...chars].forEach(ch => {
  if (!S[ch]) throw new Error('データが ない: ' + ch);
  data[ch] = S[ch].map(d => sample(d).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
});
return data; }
module.exports = { build };
if (require.main !== module) return;
const data = build(CHARS + KATA);
data['ー'] = [[[14, 54], [40, 52], [70, 53], [96, 54]]]; // のばす音（オリジナル）
const head = '/* てがきの 見本データ：ひらがなと カタカナは KanjiVG（CC BY-SA 3.0 / Ulrich Apel ほか, https://kanjivg.tagaini.net/）の 書き順データを 点の ならびに したもの。\n   kotobayusha/tools/make-tegaki-data.js で つくる。手で なおさない。 */\n';
fs.writeFileSync(path.join(rootDir, 'kotobayusha', 'tegaki-data.js'), head + 'window.TEGAKI_DATA = ' + JSON.stringify(data) + ';\n');
console.log('文字の数', Object.keys(data).length);

// ---- 1〜6年の漢字（kanji1〜3/data/strokes.js と tools/kanji4〜6-strokes.json）→ tegaki-kanji.js ----
// 点を へらして（まっすぐな ところの 点を とる）、ファイルを 小さく する
function thin(pts, tol) {
  if (pts.length < 3) return pts;
  let far = 0, idx = 0; const a = pts[0], b = pts[pts.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L; if (d > far) { far = d; idx = i; } }
  if (far <= tol) return [a, b];
  return thin(pts.slice(0, idx + 1), tol).slice(0, -1).concat(thin(pts.slice(idx), tol));
}
const kanji = {};
['kanji1', 'kanji2', 'kanji3'].forEach(k => {
  window.KANJI_STROKES = null; delete require.cache[require.resolve(path.join(rootDir, k, 'data', 'strokes.js'))];
  require(path.join(rootDir, k, 'data', 'strokes.js'));
  Object.keys(window.KANJI_STROKES).filter(c => /[\u4e00-\u9fff]/.test(c)).forEach(c => {
    kanji[c] = window.KANJI_STROKES[c].map(d => thin(sample(d), 0.7).map(p => [Math.round(p[0]), Math.round(p[1])]));
  });
});
// 4〜6年の漢字は tools/kanji4-strokes.json・kanji5-strokes.json・kanji6-strokes.json（get-kanji.js で KanjiVG から とったもの）
[4, 5, 6].forEach(g => {
  const kg = JSON.parse(fs.readFileSync(path.join(__dirname, 'kanji' + g + '-strokes.json'), 'utf8'));
  Object.keys(kg).forEach(c => { if (kanji[c]) throw new Error('同じ字が 2回: ' + c); kanji[c] = kg[c].map(d => thin(sample(d), 0.7).map(p => [Math.round(p[0]), Math.round(p[1])])); });
});
const headK = '/* てがきの 見本データ：1〜6年の漢字（小学校で 習う 1026字）。KanjiVG（CC BY-SA 3.0 / Ulrich Apel ほか, https://kanjivg.tagaini.net/）の 書き順データを 点の ならびに したもの。\n   kotobayusha/tools/make-tegaki-data.js で つくる。手で なおさない。 */\n';
fs.writeFileSync(path.join(rootDir, 'kotobayusha', 'tegaki-kanji.js'), headK + 'window.TEGAKI_KANJI = ' + JSON.stringify(kanji) + ';\n');
console.log('漢字の数', Object.keys(kanji).length);
