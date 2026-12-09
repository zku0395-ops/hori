// ペータせんせいの おはなし プリントの PDF を 作ります（15の おはなし ぜんぶ 入り）。
// つかいかた：node ehonyaprint/tools/make-pdf.js          … 13この PDF ぜんぶ
//             node ehonyaprint/tools/make-pdf.js こたえ   … 「こたえ」の PDF だけ（リポジトリに 置くのは これ だけ。サイトが 大きく なりすぎない ように）
// ・ブラウザは、Windows の Microsoft Edge（なければ Google Chrome）を そのまま 使います（BROWSER_EXE で かえられます）。
//   ネットには つながって いる ことが いります（フォントを よみこむため）。
// ・ページは、この フォルダを 見せる かんたんな サーバーを 自分で 立てて 開きます（絵を よみこむため）。
// ・できた PDF は ehonyaprint/pdf/ に 入ります。名前は、ページ（index.html の PDFS）と 同じ きまりです。
// ・アプリの お話（ehonya/data.js）や 絵を 直したら、これを 動かして 作り直します。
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
const profile = fs.mkdtempSync(path.join(process.env.PROFILE_DIR || os.tmpdir(), 'ehprint-'));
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
  const OUT = path.join(HERE, 'pdf');
  fs.mkdirSync(OUT, { recursive: true });
  const base = 'http://127.0.0.1:' + port + '/ehonyaprint/index.html?s=all';
  const jobs = [];
  for (const o of [['1', 'じゅんばん'], ['0', 'ばらばら']]) for (const m of [['1', 'ことばをえらぶ'], ['2', 'かきだしあり'], ['3', 'ぜんぶじぶんで']]) for (const c of [['1', 'カラー'], ['0', 'しろくろ']]) {
    jobs.push({ name: 'おはなしプリント_' + o[1] + '_' + m[1] + '_' + c[1] + '.pdf', url: base + '&o=' + o[0] + '&m=' + m[0] + '&c=' + c[0] });
  }
  jobs.push({ name: 'おはなしプリント_こたえ.pdf', url: base + '&kotae=1' });
  for (const j of jobs) {
    if (only && j.name.indexOf(only) < 0) continue;
    const file = path.join(OUT, j.name);
    console.log((await pdf(j.url, file) ? 'できました：' : '✖ できませんでした：') + path.relative(process.cwd(), file));
  }
  server.close();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ブラウザが まだ つかって いる ときは のこす */ }
});
