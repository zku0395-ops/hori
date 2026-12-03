// パズルの しくみの テスト：node pitari/tools/test_engine.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const src = html.slice(html.indexOf('// ==ENGINE-START=='), html.indexOf('// ==ENGINE-END=='));
const ctx = { Math, Infinity, console }; vm.createContext(ctx);
vm.runInContext(src + '\nthis.PZ = PZ; this.PZ_SPECS = PZ_SPECS;', ctx);
const { PZ, PZ_SPECS } = ctx;
let bad = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✖ ') + m); if (!c) bad++; };

const L = [[0, 0], [0, 1], [0, 2], [1, 2]];
ok(PZ.keyOf(PZ.orient(L, 4 % 4, 0)) === PZ.keyOf(L) && PZ.keyOf(PZ.rot90(PZ.rot90(PZ.rot90(PZ.rot90(L))))) === PZ.keyOf(L), '4かい まわすと もとに もどる');
ok(PZ.isChiral(L) && !PZ.isChiral([[0, 0], [1, 0], [1, 1]]) && !PZ.isChiral([[0, 0], [1, 0], [0, 1], [1, 1]]), 'うらがえすと かわる 形・かわらない 形');
// 「うらがえす」ボタン：見えて いる 形を 左右に うらがえす（r → 4-r、f → 1-f）
let fine = true;
for (let r = 0; r < 4; r++) for (let f = 0; f < 2; f++) if (PZ.keyOf(PZ.orient(L, (4 - r) % 4, 1 - f)) !== PZ.keyOf(PZ.flipH(PZ.orient(L, r, f)))) fine = false;
ok(fine, 'うらがえす ボタンは、見えて いる 形を 左右に うらがえす');

let slowest = 0;
for (let a = 1; a <= 20; a++) {
  let good = true, why = '', t0 = Date.now(), needRot = 0, needFlip = 0, N = 60 * PZ_SPECS[a].length;
  for (let k = 0; k < N && good; k++) {
    const spec = PZ_SPECS[a][k % PZ_SPECS[a].length], t1 = Date.now(), pz = PZ.generate(spec); slowest = Math.max(slowest, Date.now() - t1);
    if (!pz) { good = false; why = 'つくれない'; break; }
    if (pz.pieces.length !== spec.n) { good = false; why = 'ピースの 数'; }
    const cells = pz.mask.flat().filter(Boolean).length, sum = pz.pieces.reduce((s, p) => s + p.base.length, 0);
    if (cells !== sum) { good = false; why = 'ますの 数'; }
    if (pz.pieces.some(p => p.base.length < 2 || p.base.length > 5)) { good = false; why = 'ピースの 大きさ'; }
    const placed = {}; pz.pieces.forEach(p => { placed[p.id] = { r: 0, f: 0, at: null }; });
    const sol = PZ.solve(pz, placed);
    if (!sol) { good = false; why = 'とけない'; break; }
    // こたえの とおりに おくと、ぜんぶ うまる
    pz.pieces.forEach(p => { placed[p.id] = sol[p.id]; });
    if (PZ.occupancy(pz, placed).flat().some(v => v === null)) { good = false; why = 'うまらない'; }
    if (pz.pieces.some(p => sol[p.id].r)) needRot++;
    if (pz.pieces.some(p => sol[p.id].f)) needFlip++;
    // 「そのまま」の エリアは、まわさなくても とける
    if (!spec.rot && pz.pieces.some(p => sol[p.id].r || sol[p.id].f)) { good = false; why = 'まわさないと とけない'; }
  }
  ok(good, `エリア${a}：${N}もん つくって、ぜんぶ とける（${Date.now() - t0}ms、まわす ${needRot}・うらがえす ${needFlip}）${why}`);
}
ok(slowest < 1500, `1もん つくる のに かかる 時間は、いちばん 長くて ${slowest}ms`);
// エリア15：わくの まん中に あなが 1こ ある
{
  let holes = 0, N = 80;
  for (let k = 0; k < N; k++) { const sp = PZ_SPECS[15][k % PZ_SPECS[15].length], pz = PZ.generate(sp); let h = 0;
    for (let y = 1; y < pz.h - 1; y++) for (let x = 1; x < pz.w - 1; x++) if (!pz.mask[y][x]) h++; if (h >= 1) holes++; }
  ok(holes === N, `エリア15：まん中に あなが ある（${holes}／${N}）`);
}
// エリア6：うらがえさないと とけない
{
  let must = 0, N = 100;
  for (let k = 0; k < N; k++) { const pz = PZ.generate(PZ_SPECS[6][k % 3]); const noFlip = { ...pz, ops: { rot: true, flip: false } }; const st = {}; if (!PZ.solve(noFlip, st)) must++; }
  ok(must === N, `エリア6：うらがえさないと とけない もんだい だけ（${must}／${N}）`);
  let mustR = 0;
  for (let k = 0; k < N; k++) { const pz = PZ.generate(PZ_SPECS[2][k % 4]); if (!PZ.solve({ ...pz, ops: { rot: false, flip: false } }, {})) mustR++; }
  ok(mustR === N, `エリア2：まわさないと とけない もんだい だけ（${mustR}／${N}）`);
}
console.log(bad ? `\n✖ ${bad}こ しっぱい` : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
