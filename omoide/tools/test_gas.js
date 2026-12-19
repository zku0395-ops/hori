// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node omoide/tools/test_gas.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- スプレッドシートの まね ----
function makeSheet(name) {
  const sh = { name, data: [] };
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
      setFontWeight: () => rg, setBackground: () => rg, setNumberFormat: () => rg, setWrap: () => rg,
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

// ---- ドライブの まね ----
const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const file = (id, name, mime, size) => ({ getId: () => id, getName: () => name, getMimeType: () => mime || 'image/jpeg', getSize: () => size || 1000,
  getBlob: () => ({ getContentType: () => mime || 'image/jpeg', getBytes: () => [1, 2, 3] }), getThumbnail: () => ({ getContentType: () => 'image/png', getBytes: () => [9] }) });
const folder = (name, files, subs) => ({ getName: () => name, getFiles: () => iter(files || []), getFolders: () => iter(subs || []) });
const FILES = {};
const mk = (id, name, mime) => (FILES[id] = file(id, name, mime));
const ROOT = folder('体験学習', [mk('r1', 'zenbu.jpg'), mk('doc', 'メモ.pdf', 'application/pdf')], [
  folder('1 バス', [mk('a2', 'b.jpg'), mk('a1', 'a.jpg')]),
  folder('３ キーホルダー', [mk('c1', 'k.png', 'image/png')]),
  folder('そのた', [mk('z1', 'z.jpg')]),
]);
const cacheStore = {};
let fetchCount = 0, fetchOk = true;
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }), alert() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
  Utilities: { formatDate: (d) => d.toISOString().slice(0, 10).replace(/-/g, '/') + ' 10:00', base64Encode: (b) => 'B64' + b.length },
  HtmlService: { createHtmlOutputFromFile: () => ({ setTitle() { return this; }, addMetaTag() { return this; }, setXFrameOptionsMode() { return this; } }), XFrameOptionsMode: {} },
  CacheService: { getScriptCache: () => ({ get: (k) => cacheStore[k] || null, put: (k, v) => { cacheStore[k] = v; } }) },
  DriveApp: { getFolderById: (id) => { if (id !== 'FOLDERID_1234567890') throw new Error('フォルダが ありません'); return ROOT; }, getFileById: (id) => FILES[id] },
  UrlFetchApp: { fetch: () => { fetchCount++; return { getResponseCode: () => (fetchOk ? 200 : 403), getBlob: () => ({ getContentType: () => 'image/jpeg', getBytes: () => [1, 2, 3, 4, 5] }) }; } },
  ScriptApp: { getOAuthToken: () => 'tok' },
  console, Date, JSON, Math, Object, String, Number, Array,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'コード.gs'), 'utf8'), ctx);

let bad = 0;
const ok = (c, msg) => { console.log((c ? '✔ ' : '✖ ') + msg); if (!c) bad++; };
const NAMES = ['たろう', 'はなこ', 'けん', 'みお', 'そら', 'ゆい', 'りく'];

// 1. シートの じゅんび
ctx.setup();
ok(['名簿', 'きろく', 'まとめ', 'せってい'].every(n => sheets[n]), '4つの シートが できる');
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,だいめい,えらんだ こと,さくぶん,しゃしん,はじめの文の まちがい,じぶんで かいた ところ,ID', 'きろくの 見出し');
sheets['名簿'].getRange(2, 1, 7, 3).setValues(NAMES.map((n, i) => [n, i === 0 ? '三年' : '', i === 0 ? '山田 太郎' : '']));
const init = ctx.getInitData();
ok(init.students.length === 7 && init.students[0].grade === '三年' && init.students[0].pname === '山田 太郎', '名簿（なまえ・がくねん・いんさつする なまえ）');
ok(init.settings.rate === 0.8 && init.settings.font === 1 && init.settings.grid === 3 && init.settings.space === false && init.settings.sound === true && init.settings.hasFolder === false, 'はじめの 設定（0.8倍・15字18行・あけない・おと あり）');

// 2. とちゅうの 作文と できあがりの きろく
const rec = (id, o = {}) => ({ id, time: Date.now(), title: o.title || 'たいけんがくしゅう', picks: 'キーホルダーづくり', text: o.text || '12月18日に、いきました。', photo: 'k.png', miss: '0・1・0', own: 'したこと' });
let r = ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 100, step: 'write', me: 'ぼく', text: 'とちゅう' }), records: [] });
ok(r.ok && sheets['きろく'].getLastRow() === 1 && JSON.parse(ctx.getStudent('たろう')).step === 'write', 'とちゅうは しんちょくだけ のこる（きろくは ふえない）');
r = ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 200, step: 'done', done: 200, title: 'たいけんがくしゅう', text: '12月18日に、いきました。', photo: { id: 'c1', name: 'k.png' }, miss: [0, 1, 0] }), records: [rec('たろう-200')] });
ok(r.ok && sheets['きろく'].getLastRow() === 2 && sheets['きろく'].data[1][6] === '0・1・0', 'できあがりで きろくが 1ぎょう ふえる（まちがいは 文字の まま）');
ctx.saveResult({ name: 'たろう', progress: '', records: [rec('たろう-200')] });
ok(sheets['きろく'].getLastRow() === 2, 'おなじ きろくは 二重に 書かない');
ctx.saveResult({ name: 'はなこ', progress: '', records: [rec('はなこ-1', { title: '=SUM(A1)', text: '+1' })] });
ok(sheets['きろく'].data[2][2] === "'=SUM(A1)" && sheets['きろく'].data[2][4] === "'+1", '題名・作文は 式に ならないように する');
ok(ctx.saveResult({ name: 'だれか', records: [rec('x')] }).ok === false, '名簿に ない なまえは 書かない');
ctx.saveResult({ name: 'はなこ', progress: '', records: [rec('L1', { text: 'あ'.repeat(2000) })] });
ok(sheets['きろく'].data[sheets['きろく'].getLastRow() - 1][4].length === 1200, 'ながすぎる 作文は 1200字で 切る');

// 3. 古い しんちょくでは 上書きしない・ひとりずつの ますめは のこる
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 50, step: 'me' }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).step === 'done', '古い しんちょくでは 上書きしない');
ok(ctx.setFlag('1234', 'たろう', 'grid', 1).ok && JSON.parse(ctx.getStudent('たろう')).grid === 1 && JSON.parse(ctx.getStudent('たろう')).step === 'done', 'ひとりずつの ますめ（作文は そのまま）');
ctx.setFlag('1234', 'たろう', 'grid', 9);
ok(JSON.parse(ctx.getStudent('たろう')).grid === 0, 'きまって いない 数は「クラスと同じ」に する');
ok(ctx.setFlag('1234', 'たろう', 'step', 1).ok === false && ctx.setFlag('0000', 'たろう', 'grid', 2).ok === false, 'ほかの ものは 変えられない・暗証番号が いる');
ctx.setFlag('1234', 'たろう', 'grid', 2);
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() - 1000, step: 'read', grid: 0 }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).grid === 2, '古い たんまつの しんちょくでは、ひとりずつの ますめは 消えない');
ok(ctx.setRoster('1234', 'はなこ', '二年', '=x').ok && sheets['名簿'].data[2][1] === '二年' && sheets['名簿'].data[2][2] === "'=x", '学年・印刷する 名前を 直す');

// 4. 学級の 全員が つづけて 送る
const before = sheets['きろく'].getLastRow();
NAMES.forEach((n, i) => ctx.saveResult({ name: n, progress: JSON.stringify(Object.assign(JSON.parse(ctx.getStudent(n) || '{}'), { t: Date.now() + 9000, step: 'done', done: 1, title: 'だい' + i, text: 'ぶん' + i })), records: [rec(n + '-all')] }));
ok(sheets['きろく'].getLastRow() === before + 7, '7人ぶんが ぜんぶ 入る');
const ids = sheets['きろく'].data.slice(1).map(r => r[8]);
ok(new Set(ids).size === ids.length, 'ID が かさならない');
ok(NAMES.every((n, i) => JSON.parse(ctx.getStudent(n)).text === 'ぶん' + i), '7人ぶんの 作文が それぞれの 行に のこる');

// 5. 写真（ドライブの フォルダ）
ok(ctx.getPhotoList().ok === false && ctx.getPhoto('a1', false) === '', 'フォルダが きまる までは 写真なし');
ok(ctx.saveSettings('1234', { folder: 'https:' + '/' + '/drive.google.com/drive/folders/FOLDERID_1234567890?usp=sharing' }).ok && ctx.getInitData().settings.hasFolder, 'フォルダの URL を 保存');
const pl = ctx.refreshPhotos('1234');
ok(pl.ok && pl.photos.length === 5 && pl.photos.map(p => p.id).join(',') === 'z1,r1,a1,a2,c1', '写真の 一覧（画像だけ・ばめんの 番号じゅん・名前じゅん）');
ok(pl.photos.find(p => p.id === 'c1').scene === 3 && pl.photos.find(p => p.id === 'z1').scene === 0, '全角の 番号も 読む・番号の ない フォルダは「そのほか」');
ok(ctx.refreshPhotos('0000').ok === false, '写真の 読み直しは 暗証番号が いる');
ok(ctx.getPhoto('a1', false) === 'data:image/jpeg;base64,B645' && fetchCount === 1, '写真を 1まい 返す（小さく した もの）');
ctx.getPhoto('a1', false);
ok(fetchCount === 1, '小さい 写真は おぼえて おく（2回目は 取りに 行かない）');
ok(ctx.getPhoto('doc', false) === '' && ctx.getPhoto('ほかの ファイル', true) === '', 'フォルダの 写真 いがいは 返さない');
fetchOk = false;
ok(ctx.getPhoto('c1', true) === 'data:image/png;base64,B643', '小さく できない ときは もとの 写真を 返す');
fetchOk = true;
ctx.saveSettings('1234', { folder: 'でたらめ' });
ok(ctx.getPhotoList().ok === false, 'URL が ちがうと 写真なし（エラーに ならない）');

// 6. 先生用・まとめ・設定
ok(ctx.getTeacherData('9999').ok === false, '暗証番号が ちがうと 見られない');
const t = ctx.getTeacherData('1234');
ok(t.ok && t.isDefaultPin && t.students.length === 7 && JSON.parse(t.students[1].progress).title === 'だい1', '先生用の データ');
ok(sheets['まとめ'].data[0][4] === 'さくぶん' && sheets['まとめ'].data.some(r => r[0] === 'はなこ' && r[2] === 'できあがり' && r[4] === 'ぶん1'), 'まとめシートが できる');
const ev = JSON.stringify({ open: [{ q: 'いつ', ask: '?', right: '5月1日に', wrong: [] }], scenes: [{ id: 1, name: 'こうえん', noun: 'こうえん', did: [], fun: [] }], titles: [] });
ok(ctx.saveSettings('1234', { rate: 0.7, font: 1.15, grid: 1, space: true, sound: false, event: ev, newPin: '4321' }).ok, '設定を 保存');
const s2 = ctx.getInitData().settings;
ok(s2.rate === 0.7 && s2.font === 1.15 && s2.grid === 1 && s2.space === true && s2.sound === false && JSON.parse(s2.event).open[0].right === '5月1日に', '設定・行事の 内容が かわる');
ctx.saveSettings('4321', { event: '{こわれた' });
ok(JSON.parse(ctx.getInitData().settings.event).scenes.length === 1, 'こわれた 行事の 内容は 保存しない');
ok(ctx.getTeacherData('1234').ok === false && ctx.getTeacherData('4321').ok, '暗証番号が かわる');
ok(ctx.getLogRows('4321').rows.length === sheets['きろく'].getLastRow(), 'きろくの 書き出し');
const b = ctx.getBackup('4321');
ok(b.ok && b.data.app === 'omoide' && b.data.roster.length === 7, 'バックアップ');
const n0 = sheets['きろく'].getLastRow(), t0 = Date.now();
ok(ctx.clearRecords('4321', 'たろう').ok && sheets['きろく'].getLastRow() === n0 - 2, 'たろう さんの きろくだけ 消す');
const cl = JSON.parse(ctx.getStudent('たろう'));
ok(!cl.step && !cl.text && cl.grid === 2 && cl.t >= t0, '消しても、ひとりずつの ますめは のこる');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: t0 - 5000, step: 'done', text: 'ふるい' }), records: [] });
ok(!JSON.parse(ctx.getStudent('たろう')).text, '消した あと、古い たんまつの しんちょくでは もどらない');
ok(ctx.restoreBackup('4321', b.data).ok && JSON.parse(ctx.getStudent('たろう')).text === 'ぶん0' && sheets['名簿'].data[1][2] === '山田 太郎', 'バックアップから もどす');
ok(ctx.restoreBackup('4321', { app: 'ehonya' }).ok === false, 'ほかの アプリの バックアップは うけつけない');
ok(ctx.clearRecords('4321', '').ok && sheets['きろく'].getLastRow() === 1, '全員の きろくを 消す');

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
