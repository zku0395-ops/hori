// ポルカの ぶんしょうだい プリントの PDF を作ります。
// つかいかた：node hoshimeguriprint/tools/make-pdf.js
// （Playwright と Chromium が いります。できた PDF は hoshimeguriprint/pdf/ に入ります）
// CHROME_PATH に Chrome や Edge の 場所を 入れると、その ブラウザで 作ります。
// FONT_CSS に フォントの CSS の 場所を 入れると、Google Fonts の かわりに それを 使います（ネットに つながらない ところで 作るとき）。
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
let playwright;
try { playwright = require('playwright'); } catch (e) { try { playwright = require('playwright-core'); } catch (e2) { playwright = require('/opt/node-tools/node_modules/playwright'); } }

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'pdf');
const STARS = [[1, 'おかしのほし'], [2, 'こおりのほし'], [3, 'かざんのほし'], [4, 'にじのほし']];
const SUBS = [1, 2, 3, 4];
// ファイル名には 記号を 使わない（メールや ほかの パソコンで 文字化け しないように）
const FILES = [];
for (const [v, label] of [['color', 'カラー'], ['mono', 'しろくろ']])
  for (const [id, name] of STARS) FILES.push({ q: `v=${v}&st=${SUBS.map(u => `${id}-${u}`).join(',')}`, name: `ほしめぐりプリント_${id}_${name}_${label}.pdf` });
FILES.push({ q: 'v=key&st=all', name: 'ほしめぐりプリント_こたえ.pdf' });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await playwright.chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext();
  if (process.env.FONT_CSS) {
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ body: fs.readFileSync(process.env.FONT_CSS), contentType: 'text/css' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  }
  const page = await ctx.newPage();
  for (const f of FILES) {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '?print=1&' + f.q, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 120000 });
    await page.waitForTimeout(500);
    await page.emulateMedia({ media: 'print' });
    const file = path.join(OUT, f.name);
    await page.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true });
    console.log('できました：', path.relative(process.cwd(), file), (await page.$$('.page')).length + 'まい');
  }
  await browser.close();
})();
