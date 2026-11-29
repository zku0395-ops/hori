// アプリ（kotobajima/index.html）の ことばの データを、プリント用の data.js に 取り出します。
// つかいかた：node kotobajimaprint/tools/make-data.js
// ・アプリの ことば（WORDS）や 場所（PLACES）を 直したら、これを 動かして data.js を 作り直します。
// ・data.js は 手で 直しません（アプリと プリントの ことばが ずれないように するため）。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'kotobajima', 'index.html'), 'utf8');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('見つかりません：' + from); return src.slice(a, b); };
const code = cut('const P = (t, a, ea', 'const poolOf =') + cut('const M = (id, n, fb)', 'PLACES.forEach(') + '\nout = { WORDS, STEP_POOL, PLACES };';
const box = { out: null };
vm.runInNewContext(code, box);
const { WORDS, STEP_POOL, PLACES } = box.out;
const data = {
  words: Object.fromEntries(Object.keys(WORDS).map(id => [id, WORDS[id].map(q => ({ t: q.t, x: { w: q.x.w, ex: q.x.ex, trap: q.x.trap || '' }, y: { w: q.y.w, ex: q.y.ex, trap: q.y.trap || '' }, ng: q.ng }))])),
  pools: STEP_POOL,
  // 「あべこべの たに」（side。ぶんの もんだい）は、この プリントには 入れません
  places: PLACES.filter(p => !p.side).map(p => ({ id: p.id, n: p.n, sub: p.sub, hatten: !!p.hatten, mons: p.mons.map(m => m.id), boss: p.boss.id, maou: p.maou ? p.maou.id : '', steps: p.steps.map(s => s[0]) })),
};
const pairs = Object.values(data.words).reduce((a, l) => a + l.length, 0);
fs.writeFileSync(path.join(__dirname, '..', 'data.js'), '// アプリ（kotobajima/index.html）から tools/make-data.js で 作った ファイルです。手で 直しません。\nwindow.KJ = ' + JSON.stringify(data) + ';\n');
console.log('data.js を 書きました：ことば ' + pairs + '組、場所 ' + data.places.length + '、ステージ ' + data.places.length * 3);
