// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node kikitori/tools/test_gas.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- スプレッドシートの まね ----
function makeSheet(name) {
  const sh = { name, data: [], fmt: {} };
  const ensure = (r, c) => { while (sh.data.length < r) sh.data.push([]); sh.data.forEach(row => { while (row.length < c) row.push(''); }); };
  const width = () => Math.max(0, ...sh.data.map(r => r.length));
  sh.getLastRow = () => { for (let i = sh.data.length; i > 0; i--) if (sh.data[i - 1].some(v => v !== '' && v != null)) return i; return 0; };
  sh.getRange = (a, b, c, d) => {
    if (typeof a === 'string') return { setNumberFormat() { return this; } };
    const r0 = a, c0 = b, nr = c || 1, nc = d || 1;
    const rg = {
      getValues: () => { ensure(r0 + nr - 1, c0 + nc - 1); return sh.data.slice(r0 - 1, r0 - 1 + nr).map(row => row.slice(c0 - 1, c0 - 1 + nc)); },
      getValue: () => rg.getValues()[0][0],
      getDisplayValues: () => rg.getValues().map(r => r.map(String)),
      setValues: (v) => { ensure(r0 + nr - 1, c0 + nc - 1); v.forEach((row, i) => row.forEach((x, j) => { sh.data[r0 - 1 + i][c0 - 1 + j] = x; })); return rg; },
      setValue: (v) => rg.setValues([[v]]),
      clearContent: () => rg.setValues(Array.from({ length: nr }, () => Array(nc).fill(''))),
      setFontWeight: () => rg, setBackground: () => rg, setBackgrounds: () => rg, setNumberFormat: () => rg,
    };
    return rg;
  };
  sh.getDataRange = () => sh.getRange(1, 1, Math.max(1, sh.getLastRow()), Math.max(1, width()));
  sh.appendRow = (row) => { const r = sh.getLastRow() + 1; sh.getRange(r, 1, 1, row.length).setValues([row]); };
  sh.setFrozenRows = () => {}; sh.setColumnWidth = () => {};
  sh.clear = () => { sh.data = []; };
  return sh;
}
const sheets = {};
const ss = { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet(n)), toast: () => {} };
const propStore = {}, cacheStore = {};
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in propStore ? propStore[k] : null), setProperty: (k, v) => { propStore[k] = String(v); } }) },
  CacheService: { getScriptCache: () => ({ put: (k, v) => { cacheStore[k] = v; }, getAll: (ks) => { const o = {}; ks.forEach(k => { if (cacheStore[k]) o[k] = cacheStore[k]; }); return o; } }) },
  Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
  Utilities: { formatDate: (d) => d.toISOString().slice(0, 10).replace(/-/g, '/') + ' 10:00' },
  HtmlService: { createHtmlOutputFromFile: () => ({ setTitle() { return this; }, addMetaTag() { return this; }, setXFrameOptionsMode() { return this; } }), XFrameOptionsMode: {} },
  console, Date, JSON, Math, Object, String, Number, Array,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'コード.gs'), 'utf8'), ctx);

let bad = 0;
const ok = (c, msg) => { console.log((c ? '✔ ' : '✖ ') + msg); if (!c) bad++; };
const P = '1234';
const rec = (o) => Object.assign({ id: 'x', time: Date.UTC(2026, 11, 16), story: '1-1', title: 'こうえんで サッカー', lv: 1, qn: 1, kind: 'いつ', mode: 'えらぶ', miss: 0, hint: 0, replay: 0, answer: 'にちようび', model: 'にちようび', q: 'いつ いきましたか。' }, o);
const IMG = 'data:image/png;base64,' + 'A'.repeat(2000);

// 1. シートの じゅんび
ctx.setup();
ok(['名簿', 'きろく', 'てがき', 'まとめ', 'せってい'].every(n => sheets[n]), '5つの シートが できる');
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,はなし,レベル,もんだい,きいて いる こと,こたえかた,まちがえた かず,ヒント,ききなおし,けっか,こたえ,コード,ID', 'きろくの 見出し');
const kids = ['あ', 'い', 'う', 'え', 'お', 'か', 'き'];
sheets['名簿'].getRange(2, 1, 7, 2).setValues(kids.map((k, i) => [k, i === 1 ? 'てがき' : i === 2 ? 'へんな もじ' : '']));
const init = ctx.getInitData();
ok(init.students.length === 7 && init.students[0].mode === 'えらぶ' && init.students[1].mode === 'てがき' && init.students[2].mode === 'えらぶ', '名簿と こたえかた（空・知らない ことばは「えらぶ」）');
ok(init.settings.rate === 0.8 && init.settings.sound === true && init.settings.open === false, 'はじめの 設定');

// 2. 入る
ok(ctx.join('いない').ok === false, '名簿に ない 名前は 入れない');
ok(ctx.join('い').mode === 'てがき' && ctx.join('あ').progress === '', '入ると こたえかたと すすみぐあいが かえる');

// 3. 記録を うけとる
ok(ctx.saveResult({ name: 'いない', records: [rec({ id: 'n1' })] }).ok === false && ctx.saveResult({ records: [rec({ id: 'n2' })] }).ok === false, '名簿に ない 名前・名前なしは 書かない');
let r = ctx.saveResult({ name: 'あ', records: [rec({ id: 'a1', miss: 2, hint: 1 }), rec({ id: 'a2', qn: 2, kind: 'だれ', answer: 'おとうさん' })] });
ok(r.ok && sheets['きろく'].getLastRow() === 3, '2もんぶん 書ける');
ctx.saveResult({ name: 'あ', records: [rec({ id: 'a1', miss: 2, hint: 1 }), rec({ id: 'a2', qn: 2 })] });
ctx.saveResult({ name: 'あ', records: [rec({ id: 'a1' })] });
ok(sheets['きろく'].getLastRow() === 3, '同じ 記録を 何回 送っても ふえない');
const row = sheets['きろく'].data[1];
ok(row[1] === 'あ' && row[3] === '1' && row[4] === '1' && row[7] === '2' && row[8] === '1' && row[10] === 'せいかい' && row[12] === '1-1-1', '1ぎょうの 中身（文字で 入る）');
ctx.saveResult({ name: 'あ', records: [rec({ id: 'b1', story: 'abc' }), rec({ id: 'b2', qn: 0 }), rec({ id: '', qn: 3 })] });
ok(sheets['きろく'].getLastRow() === 3, 'へんな 話の id・もんだい 0・ID なしは 書かない');
ctx.saveResult({ name: 'あ', records: [rec({ id: 'c1', qn: 3, answer: '=1+1', title: '+わるい', kind: 'へん' })] });
const bad1 = sheets['きろく'].data[3];
ok(bad1[11] === "'=1+1" && bad1[2] === "'+わるい" && bad1[5] === '', '式に なる 文字は 止める・知らない「きいて いる こと」は 空に する');

// 4. クリア（すすみぐあい）
r = ctx.saveResult({ name: 'あ', records: [], clear: '1-1', clearId: 'k1' });
ctx.saveResult({ name: 'あ', records: [], clear: '1-1', clearId: 'k1' });
ok(JSON.parse(ctx.join('あ').progress).c['1-1'] === 1, '同じ クリアを 2回 送っても 1回');
ctx.saveResult({ name: 'あ', records: [], clear: '1-1', clearId: 'k2' });
ctx.saveResult({ name: 'あ', records: [], clear: '1-2', clearId: 'k3' });
const pr = JSON.parse(ctx.join('あ').progress);
ok(pr.c['1-1'] === 2 && pr.c['1-2'] === 1, 'もう1回 クリアすると 2回に なる・べつの 話も 入る');
ok(ctx.join('い').progress === '', 'ほかの 子の すすみぐあいは 変わらない');

// 5. 手書き
ctx.saveResult({ name: 'い', records: [rec({ id: 't1', mode: 'てがき', img: IMG, miss: 5 }), rec({ id: 't2', qn: 2, mode: 'てがき', img: 'javascript:alert(1)' }), rec({ id: 't3', qn: 3, mode: 'てがき', img: 'data:image/png;base64,' + 'A'.repeat(50000) })] });
ok(sheets['てがき'].getLastRow() === 2, '手書きの 絵は 正しい 形の ものだけ 入る（へんな 形・大きすぎる ものは 入れない）');
const trow = sheets['きろく'].data.find(x => x[13] === 't1');
ok(trow[10] === 'せんせいが みる' && trow[7] === '' && trow[11] === '', '手書きは「せんせいが みる」。まちがいの 数は つけない');
ok(ctx.markTegaki('0000', 't1', '○').ok === false && ctx.markTegaki(P, 't1', '×').ok === false && ctx.markTegaki(P, 'ない', '○').ok === false, '丸つけ：暗証番号ちがい・知らない しるし・ない ID は だめ');
ok(ctx.markTegaki(P, 't1', '○').ok && sheets['てがき'].data[1][6] === '○', '丸を つけられる');

// 6. 全員が 同時に 送る（7人 × 5もん）
kids.forEach((k, i) => ctx.saveResult({ name: k, records: [1, 2, 3, 4, 5].map(q => rec({ id: 's-' + k + '-' + q, story: '2-1', title: 'おつかい', lv: 2, qn: q, miss: i % 3 })), clear: '2-1', clearId: 's-' + k }));
const ids = sheets['きろく'].data.slice(1).map(x => x[13]);
ok(new Set(ids).size === ids.length && ids.filter(x => /^s-/.test(x)).length === 35, '7人ぶん 35ぎょうが かさならずに 入る');
ok(kids.every(k => JSON.parse(ctx.join(k).progress).c['2-1'] === 1), '7人とも クリアが 1回');

// 7. 先生用
ok(ctx.getTeacherData('0000').ok === false && ctx.getLogRows('0000').ok === false && ctx.saveSettings('0000', {}).ok === false && ctx.clearRecords('0000').ok === false && ctx.setMode('0000', 'あ', 'てがき').ok === false && ctx.getBackup('0000').ok === false, '暗証番号が ちがうと 先生用の ものは 使えない');
let t = ctx.getTeacherData(P);
const a = t.students[0];
ok(t.ok && t.isDefaultPin && t.students.length === 7 && a.name === 'あ' && a.stories['1-1'].n === 3 && a.stories['1-1'].miss === 2, '子どもごとの まとめ');
ok(a.kinds['いつ'].miss === 2 && a.hard['1-1-1'].miss === 2 && a.hard['1-1-1'].kind === 'いつ' && Object.keys(a.clear).length === 3, 'どの もんだい・どの「きいて いる こと」で つまずいたかが 分かる');
ok(t.tegaki.length === 1 && t.tegaki[0].mark === '○' && t.tegaki[0].img === IMG && t.tegaki[0].name === 'い', '手書きの 一覧');
ok(sheets['まとめ'].data.length >= 8 && sheets['まとめ'].data[1][0] === 'あ' && sheets['まとめ'].data[1][2] === '3', 'まとめシートが 作られる');
ok(ctx.setMode(P, 'あ', 'へん').ok === false && ctx.setMode(P, 'いない', 'てがき').ok === false && ctx.setMode(P, 'あ', 'ローマ字').ok && ctx.join('あ').mode === 'ローマ字', 'こたえかたを 変えられる');
ctx.saveSettings(P, { rate: 0.7, font: 1.15, sound: false, open: true, newPin: '0077' });
ok(ctx.getTeacherData(P).ok === false, '暗証番号を 変えると 前の 番号は 使えない');
t = ctx.getTeacherData('0077');
ok(t.ok && !t.isDefaultPin && t.settings.rate === 0.7 && t.settings.font === 1.15 && t.settings.sound === false && t.settings.open === true, '設定が 変わる（0077 の 0 が 消えない）');
ctx.saveSettings('0077', { rate: 99, newPin: '12' });
ok(ctx.getTeacherData('0077').settings.rate === 0.7, 'へんな 設定・4けたで ない 暗証番号は 入らない');
ok(ctx.getLogRows('0077').rows.length === sheets['きろく'].getLastRow(), 'CSV 用の 行');

// 8. バックアップ・消す
const bk = ctx.getBackup('0077').data;
ctx.clearRecords('0077', 'あ');
ok(!sheets['きろく'].data.slice(1).some(x => x[1] === 'あ') && sheets['きろく'].data.slice(1).some(x => x[1] === 'い') && ctx.join('あ').progress === '' && ctx.join('い').progress !== '', '1人だけ 消せる');
ok(ctx.restoreBackup('0077', { app: 'ほか' }).ok === false && ctx.restoreBackup('0077', bk).ok && JSON.parse(ctx.join('あ').progress).c['1-1'] === 2, 'バックアップから すすみぐあいを もどせる');
ctx.clearRecords('0077', '');
ok(sheets['きろく'].getLastRow() === 1 && sheets['てがき'].getLastRow() === 1 && kids.every(k => ctx.join(k).progress === ''), '全員ぶん 消せる（見出しは のこる）');

// はなしの はんい（子どもごと）
ok(sheets['名簿'].data[0].length === 4 && /はなしの はんい/.test(sheets['名簿'].data[0][3]), '名簿に D列「はなしの はんい」の 見出しが ある');
ok(ctx.join('あ').range === '' && ctx.getInitData().students[0].range === '', 'はんいが 空なら ぜんぶ（空で かえる）');
ok(ctx.setRange('0000', 'あ', '1-3', '1-8').ok === false && ctx.setRange('0077', 'いない', '1-3', '1-8').ok === false && ctx.setRange('0077', 'あ', '=1+1', '1-8').ok === false && ctx.setRange('0077', 'あ', '1-3', '').ok === false, 'はんい：暗証番号ちがい・いない子・へんな 形は 書かない');
ok(ctx.setRange('0077', 'あ', '1-3', '1-10').ok && ctx.join('あ').range === '1-3~1-10' && ctx.join('い').range === '' && ctx.getTeacherData('0077').students[0].range === '1-3~1-10', 'はんいを 決めると、その子だけに 入る');
{ const b = ctx.getBackup('0077').data; ok(b.roster[0][3] === '1-3~1-10', 'バックアップに はんいが 入る'); ctx.setRange('0077', 'あ', '', ''); ok(ctx.join('あ').range === '', 'はんいを 空に もどせる'); ctx.restoreBackup('0077', b); ok(ctx.join('あ').range === '1-3~1-10', 'バックアップから はんいが もどる'); }
sheets['名簿'].getRange(2, 4).setValue('へんな もじ'); ok(ctx.join('あ').range === '', 'シートに へんな 文字が 入って いても、ぜんぶに なる');

console.log(bad ? '\n✖ ' + bad + 'こ 失敗' : '\n✔ ぜんぶ 通りました');
process.exit(bad ? 1 : 0);
