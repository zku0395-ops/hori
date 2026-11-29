// コトハの ことばの プリントの PDF を 作ります（もんだい 5もん・こたえ つき）。
// つかいかた：node kotobajimaprint/tools/make-pdf.js        … 24ステージ ぜんぶ と「ぜんぶ」、「しかし」の ぶん（9-1〜9-3 の えらぶ・かく）
//             node kotobajimaprint/tools/make-pdf.js 1-1    … 1-1 だけ（ためしに 作るとき。「ぜんぶ」は 作りません）
//             node kotobajimaprint/tools/make-pdf.js 9      … 「しかし」の ぶんの 6つ だけ
// ・ブラウザは、Windows の Microsoft Edge（なければ Google Chrome）を そのまま 使います。
//   ほかに 入れる ものは ありません（ネットには つながって いる ことが いります：フォントを よみこむため）。
// ・ページは、この フォルダを 見せる かんたんな サーバーを 自分で 立てて 開きます（絵を よみこむため）。
// ・できた PDF は kotobajimaprint/pdf/ に 入ります。
// ・アプリの ことばを 直したら、先に node kotobajimaprint/tools/make-data.js を 動かします。
const path = require('path');
const fs = require('fs');
const http = require('http');
const os = require('os');
const { execFile } = require('child_process');
// サーバーが こたえられるように、ブラウザは まって いる あいだも ほかの しごとが できる 形で 動かす
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (args) => new Promise((resolve) => execFile(BROWSER, args, { timeout: 120000 }, () => resolve()));

const ROOT = path.join(__dirname, '..', '..'); // hori
const HERE = path.join(__dirname, '..');
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const BROWSER = process.env.BROWSER_EXE || BROWSERS.find((b) => fs.existsSync(b));
if (!BROWSER) { console.error('Edge か Chrome が 見つかりません。BROWSER_EXE に 場所を 入れてください。'); process.exit(1); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

// ブラウザの 一時的な せっていの 場所（PROFILE_DIR で かえられます）
const profile = fs.mkdtempSync(path.join(process.env.PROFILE_DIR || os.tmpdir(), 'kjprint-'));
// ブラウザは いったん 一時的な 場所に 書き出し、それを コピーします（日本語の 名前や 書きこめない 場所でも 作れるように）
async function pdf(url, file) {
  const tmp = path.join(profile, 'out.pdf');
  for (let t = 0; t < 6; t++) {
    try { fs.unlinkSync(tmp); } catch (e) { /* ない */ }
    try {
      await run(['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--no-pdf-header-footer',
        '--virtual-time-budget=20000', `--print-to-pdf=${tmp}`, url]);
    } catch (e) { /* つぎへ */ }
    // Edge は 先に もどって きて、うしろで 書きつづける ことが あるので、大きさが かわらなく なるまで まつ
    let last = -1;
    for (let w = 0; w < 60; w++) {
      await sleep(1000);
      const size = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0;
      if (size > 10000 && size === last) { fs.copyFileSync(tmp, file); return true; }
      last = size;
    }
  }
  return false;
}

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  const only = process.argv[2];
  const vm = require('vm');
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(HERE, 'data.js'), 'utf8'), ctx);
  // ファイルの 名前は ページ（index.html の pdfName）と おなじ きまりで つくる
  const STEPS = ctx.window.KJ.places.flatMap((p) => p.steps.map((n, i) => ({ id: p.id + '-' + (i + 1), name: 'ことばプリント_' + p.id + '-' + (i + 1) + '_' + (p.n + '_' + n).replace(/[ 　（）]/g, '') + '.pdf' })));
  const OUT = path.join(HERE, 'pdf');
  fs.mkdirSync(OUT, { recursive: true });
  const url = (s) => `http://127.0.0.1:${port}/kotobajimaprint/index.html?s=${s}&n=5&v=0&ans=1`;
  for (const st of STEPS) {
    if (only && st.id !== only) continue;
    const file = path.join(OUT, st.name);
    console.log((await pdf(url(st.id), file) ? 'できました：' : '✖ できませんでした：') + path.relative(process.cwd(), file));
  }
  // 「しかし」の ぶん（9 あべこべの たに）：えらぶ と かく（ことばの わく つき）の 2しゅるい。名前は ページの spdfName と おなじ きまり
  const MNAME = { e: 'えらぶ', k: 'かく' };
  for (const p of ctx.window.KJ.sentPlaces) for (let i = 0; i < p.steps.length; i++) for (const m of ['e', 'k']) {
    const id = p.id + '-' + (i + 1);
    if (only && only !== id && only !== String(p.id)) continue;
    const file = path.join(OUT, 'ことばプリント_' + id + '_' + (p.n + '_' + p.steps[i]).replace(/[ 　（）「」]/g, '') + '_' + MNAME[m] + '.pdf');
    console.log((await pdf(url(id) + '&m=' + m + '&box=1', file) ? 'できました：' : '✖ できませんでした：') + path.relative(process.cwd(), file));
  }
  if (!only) {
    const all = path.join(OUT, 'ことばプリント_ぜんぶ.pdf');
    console.log((await pdf(url('all'), all) ? 'できました：' : '✖ できませんでした：') + path.relative(process.cwd(), all));
  }
  server.close();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ブラウザが まだ つかって いる ときは のこす */ }
});
