// アプリ（kotobajima/index.html）の ことばの データを、プリント用の data.js に 取り出します。
// つかいかた：node kotobajimaprint/tools/make-data.js
// ・アプリの ことば（WORDS）や 場所（PLACES）を 直したら、これを 動かして data.js を 作り直します。
// ・data.js は 手で 直しません（アプリと プリントの ことばが ずれないように するため）。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'kotobajima', 'index.html'), 'utf8');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('見つかりません：' + from); return src.slice(a, b); };
const code = cut('const P = (t, a, ea', 'const poolOf =') + cut('const M = (id, n, fb)', 'PLACES.forEach(') + cut('const S = (ap', 'const SCOL =') + '\nout = { WORDS, STEP_POOL, PLACES, SENTS };';
const box = { out: null };
vm.runInNewContext(code, box);
const { WORDS, STEP_POOL, PLACES, SENTS } = box.out;
const place = (p) => ({ id: p.id, n: p.n, sub: p.sub, hatten: !!p.hatten, mons: p.mons.map(m => m.id), boss: p.boss.id, maou: p.maou ? p.maou.id : '', steps: p.steps.map(s => s[0]) });
const data = {
  words: Object.fromEntries(Object.keys(WORDS).map(id => [id, WORDS[id].map(q => ({ t: q.t, x: { w: q.x.w, ex: q.x.ex, trap: q.x.trap || '' }, y: { w: q.y.w, ex: q.y.ex, trap: q.y.trap || '' }, ng: q.ng }))])),
  pools: STEP_POOL,
  // ことばの プリント（24ステージ）の 場所。「あべこべの たに」（side。ぶんの もんだい）は sentPlaces に 分けます
  places: PLACES.filter(p => !p.side).map(place),
  // 「しかし」の ぶん：a＝まえの ぶん［はじめ, ことば, おわり］、b＝あとの ぶん、d＝ちがう ことば、em＝え、free＝まえと あとの ことばが ぎゃくでも よい
  sentPlaces: PLACES.filter(p => p.side).map(place),
  sents: Object.fromEntries(Object.keys(SENTS).map(id => [id, SENTS[id].map(q => ({ a: q.a, b: q.b, d: q.d, em: q.em, free: q.free }))])),
};
const pairs = Object.values(data.words).reduce((a, l) => a + l.length, 0);
fs.writeFileSync(path.join(__dirname, '..', 'data.js'), '// アプリ（kotobajima/index.html）から tools/make-data.js で 作った ファイルです。手で 直しません。\nwindow.KJ = ' + JSON.stringify(data) + ';\n');
console.log('data.js を 書きました：ことば ' + pairs + '組、場所 ' + data.places.length + '、ステージ ' + data.places.length * 3 + '、「しかし」の ぶん ' + Object.values(data.sents).reduce((a, l) => a + l.length, 0));
