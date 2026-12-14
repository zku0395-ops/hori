// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node pipitto/tools/test_gas.js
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

// 1. シートの じゅんび
ctx.setup();
ok(['名簿', 'きろく', 'まとめ', 'せってい'].every(n => sheets[n]), '4つの シートが できる');
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,おだい,えらんだ ことば,おなじ にんずう,ポイント,ID', 'きろくの 見出し');
const kids = ['あ', 'い', 'う', 'え', 'お', 'か', 'き'];
sheets['名簿'].getRange(2, 1, 7, 1).setValues(kids.map(k => [k]));
const init = ctx.getInitData();
ok(init.students.length === 7 && init.settings.count === 5 && init.settings.rate === 0.8, 'はじめの 設定（5つ・0.8倍）');

// 2. 入る・まちあい
ok(ctx.join('いない').ok === false, '名簿に ない 名前は 入れない');
kids.forEach(k => ctx.join(k));
let v = ctx.poll('あ');
ok(v.phase === 'lobby' && v.players.length === 7, '7人が まちあいに いる');
ok(ctx.hostStart('0000', false).ok === false && ctx.hostOpen('0000').ok === false && ctx.hostNext('0000').ok === false && ctx.hostEnd('0000').ok === false, '暗証番号が ちがうと すすめられない');
ok(ctx.pick('あ', '', 0, 'k1').ok === false, 'はじまる 前は えらべない');

// 3. はじめる・えらぶ
v = ctx.hostStart(P, false, ['k', 'd']).view;
ok(v.phase === 'choose' && v.n === 2 && v.topic === 'k', 'はじまる（おだい 2つ）');
const gid = v.gid;
ok(ctx.pick('あ', gid, 0, 'd1').ok === false && ctx.pick('あ', gid, 0, 'k11').ok === false && ctx.pick('あ', gid, 1, 'k1').ok === false, 'ちがう おだいの ことば・ない ことば・ちがう 回は うけつけない');
ok(ctx.pick('せんせい', gid, 0, 'k1', P).ok === false, '先生が 入って いない ときは 先生は えらべない');
// 7人が 同時に えらぶ（あ・い・う＝りんご、え・お＝バナナ、か＝もも、き＝みかん→もも に えらびなおす）
['k1', 'k1', 'k1', 'k2', 'k2', 'k8', 'k3'].forEach((it, i) => ctx.pick(kids[i], gid, 0, it));
ctx.pick('あ', gid, 0, 'k1'); ctx.pick('あ', gid, 0, 'k1'); // 同じ ボタンを 何回も
ctx.pick('き', gid, 0, 'k8');
v = ctx.poll('い');
ok(v.picked.length === 7 && v.my === 'k1' && v.result === null, 'えらんで いる 間は ほかの 人の 答えは 見えない');
ok(JSON.stringify(v).indexOf('k8') < 0, '画面に わたす ものに ほかの 人の 答えが 入って いない');

// 4. ひらく
v = ctx.hostOpen(P).view;
ok(v.phase === 'open' && v.result.pts === 7 && v.result.groups[0].names.length === 3 && v.result.groups[0].pts === 3, '3人=3、2人=2、2人=2 で 7ポイント');
ok(v.game === 7 && v.total === 7, 'きょうの ポイントと みんなの ポイント');
ctx.hostOpen(P); ctx.hostOpen(P);
ok(sheets['きろく'].getLastRow() === 8 && ctx.poll('').total === 7, '「ひらく」を 何回 おしても きろくは 7ぎょう・ポイントは 7 の まま');
const ids = sheets['きろく'].data.slice(1).map(r => r[6]);
ok(new Set(ids).size === 7, 'ID が かさならない');
ok(sheets['きろく'].data[1][2] === 'くだもの' && sheets['きろく'].data[1][3] === 'りんご' && sheets['きろく'].data[1][4] === 3, 'きろくの 中身');
ok(ctx.pick('あ', gid, 0, 'k5').ok === false, 'ひらいた あとは えらびなおせない');
const pa = JSON.parse(ctx.getProgress('あ'));
ok(pa.w.k1 === 1 && pa.n === 1 && pa.m === 1, 'ずかんに 入る');

// 5. つぎへ・ひとりだけ・えらばない 子
v = ctx.hostNext(P).view;
ok(v.phase === 'choose' && v.round === 1 && v.topic === 'd' && v.picked.length === 0, 'つぎの おだいへ');
ctx.pick('あ', gid, 1, 'd1'); ctx.pick('い', gid, 1, 'd2');
v = ctx.hostOpen(P).view;
ok(v.result.pts === 0 && v.result.groups.length === 2 && v.total === 7, 'そろわないと 0ポイント。えらばない 子が いても ひらける');
ok(JSON.parse(ctx.getProgress('あ')).solo.d1 === 1, '「じぶんだけの ことば」が ずかんに のる');
v = ctx.hostNext(P).view;
ok(v.phase === 'end' && v.game === 7, 'さいごの あとは おわりの 画面');
ok(ctx.hostNext(P).view.phase === 'end', 'おわりで「つぎへ」を おしても そのまま');
v = ctx.hostEnd(P).view;
ok(v.phase === 'lobby' && v.total === 7, 'おわると まちあいに もどる（みんなの ポイントは のこる）');

// 6. 先生も えらぶ
v = ctx.hostStart(P, true, ['i']).view;
ok(v.teacher && v.players.indexOf('せんせい') >= 0, '先生が えらぶ人に 入る');
ok(ctx.pick('せんせい', v.gid, 0, 'i1', '9999').ok === false, '先生の 分は 暗証番号が いる');
ctx.pick('せんせい', v.gid, 0, 'i1', P); ctx.pick('あ', v.gid, 0, 'i1');
v = ctx.hostOpen(P).view;
ok(v.result.pts === 2 && v.total === 9, '先生と 2人で 2ポイント');
ctx.hostEnd(P);

// 7. 式の 対策
sheets['名簿'].getRange(9, 1).setValue('=SUM(1)');
ctx.join('=SUM(1)');
v = ctx.hostStart(P, false, ['y']).view;
ctx.pick('=SUM(1)', v.gid, 0, 'y1'); ctx.hostOpen(P); ctx.hostEnd(P);
const lastRow = sheets['きろく'].data[sheets['きろく'].getLastRow() - 1];
ok(lastRow[1] === "'=SUM(1)" && String(lastRow[6]).charAt(0) !== '=', '= で はじまる 文字は 式に ならない');
sheets['名簿'].getRange(9, 1, 1, 2).setValues([['', '']]);

// 8. 先生用
ok(ctx.getTeacherData('0000').ok === false, '暗証番号が ちがうと 見られない');
const td = ctx.getTeacherData(P);
const a = td.students[0];
ok(td.ok && td.total === 9 && a.name === 'あ' && a.count === 3 && a.match === 2 && a.solo === 1 && a.words['りんご'] === 1, '子どもごとの まとめ');
ok(td.classWords['くだもの']['りんご'] === 3 && td.classWords['いろ']['あか'] === 2, 'おだいごとの 回数');
ok(sheets['まとめ'].data[0][0] === 'なまえ' && sheets['まとめ'].data.some(r => r[0] === 'くだもの' && /りんご（3）/.test(r[1]) && /メロン（0）/.test(r[1])), 'まとめシート');
ok(ctx.saveSettings(P, { count: 3, sound: false, newPin: '0077' }).ok && ctx.getInitData().settings.count === 3 && ctx.getInitData().settings.sound === false, '設定の 保存');
ok(ctx.getTeacherData('0077').ok && !ctx.getTeacherData(P).ok, '暗証番号（0 で はじまる）が 変わる');
const bk = ctx.getBackup('0077');
ok(bk.ok && bk.data.total === 9 && bk.data.roster.length === 7, 'バックアップ');
ok(ctx.getLogRows('0077').rows.length === sheets['きろく'].getLastRow(), 'CSV 用の 行');
ctx.clearRecords('0077', 'あ');
ok(ctx.getProgress('あ') === '' && ctx.getTeacherData('0077').students[0].count === 0 && ctx.getTeacherData('0077').students[1].count === 2, 'ひとりの きろくを 消す');
ctx.clearRecords('0077', '');
ok(sheets['きろく'].getLastRow() === 1 && ctx.poll('').total === 0, 'ぜんいんの きろくを 消す');
ok(ctx.restoreBackup('0077', bk.data).ok && ctx.poll('').total === 9 && JSON.parse(ctx.getProgress('あ')).w.k1 === 1, 'バックアップから もどす');

// 9. 3時間 うごきが ない ゲームは おわった ことに する
v = ctx.hostStart('0077', false, ['k']).view;
const room = JSON.parse(propStore.room); room.t = Date.now() - 4 * 3600 * 1000; propStore.room = JSON.stringify(room);
ok(ctx.poll('あ').phase === 'lobby', '古い ゲームは まちあいに もどる');


// ---- おだい 20こ ----
ctx.hostEnd('0077');
v = ctx.hostStart('0077', false, ['o', 'o', 'z', 'xx']).view;
ok(v.n === 2 && v.topic === 'o', 'えらんだ おだい（重なりと 知らない id は はずす）');
ctx.join('あ'); ctx.join('い');
ok(ctx.pick('あ', v.gid, 0, 'o10').ok === true && ctx.pick('い', v.gid, 0, 'z1').ok === false, '新しい おだいの ことばを えらべる');
ctx.hostEnd('0077');
v = ctx.hostStart('0077', false, []).view;
ok((v.n === 5 || v.n === 3 || v.n === 6), 'おまかせは 設定の 数だけ');
ctx.hostEnd('0077');

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
