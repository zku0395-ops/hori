// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node kotowaza/tools/test_gas.js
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
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
  Utilities: { formatDate: (d) => d.toISOString().slice(0, 10).replace(/-/g, '/') + ' 10:00' },
  HtmlService: { createHtmlOutputFromFile: () => ({ setTitle() { return this; }, addMetaTag() { return this; }, setXFrameOptionsMode() { return this; } }), XFrameOptionsMode: {} },
  console, Date, JSON, Math, Object, String, Number, Array,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'コード.gs'), 'utf8'), ctx);

let bad = 0;
const ok = (c, msg) => { console.log((c ? '✔ ' : '✖ ') + msg); if (!c) bad++; };

// 1. シートの じゅんび
ctx.setup();
ok(['名簿', 'きろく', 'まとめ', 'せってい'].every(n => sheets[n]), '4つの シートが できる');
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,ステージ,もんだい,けっか,まちがい,ヒント,まちがいの しゅるい,びょう,ID', 'きろくの 見出し');
sheets['名簿'].getRange(2, 1, 2, 1).setValues([['たろう'], ['はなこ']]);
const init = ctx.getInitData();
ok(init.students.length === 2 && init.settings.count === 5 && init.settings.rate === 0.8 && init.settings.font === 1 && init.settings.sound === true && init.settings.hatten === false, 'はじめの 設定（5もん・0.8倍・おと あり・はってんは とじる）');

// 2. きろくを うけとる
const rec = (id, o = {}) => Object.assign({ id, stage: '1-2', label: 'ことば:猿も木から落ちる', result: '○', miss: 0, hint: 0, kinds: '', secs: 12 }, o);
let r = ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 100, xp: 30 }), time: Date.now(),
  records: [rec('a1'), rec('a2', { label: 'いみ:猫に小判', result: '△', miss: 2, hint: 3, kinds: 'ことばどおりの いみ' }), rec('a3', { stage: '6-1', label: '=SUM(A1)', result: '△', miss: 1, kinds: 'ほかの ことわざの いみ' })] });
ok(r.ok && sheets['きろく'].getLastRow() === 4, 'きろくが 3ぎょう ふえる');
ok(sheets['きろく'].data[3][3] === "'=SUM(A1)", '式に ならないように する');
ok(sheets['きろく'].data[1][2] === '1-2', 'ステージは 文字の まま');
ctx.saveResult({ name: 'たろう', progress: '', records: [rec('a1'), rec('a4')], time: Date.now() });
ok(sheets['きろく'].getLastRow() === 5, 'おなじ きろくは 二重に 書かない');
ok(ctx.saveResult({ name: 'だれか', records: [rec('z1')] }).ok === false, '名簿に ない なまえは 書かない');
ok(JSON.parse(ctx.getStudent('たろう')).xp === 30, 'しんちょくが 名簿に のこる');

// 3. 古い しんちょくでは 上書きしない・ひとりずつの 設定は のこる
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 50, xp: 990 }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).xp === 30, '古い しんちょくでは 上書きしない');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() + 5000, xp: 80, mons: ['m11'], coin: 120 }), records: [] });
let tp = JSON.parse(ctx.getStudent('たろう'));
ok(tp.xp === 80 && tp.mons[0] === 'm11' && tp.coin === 120, '新しい しんちょくで 上書きする');
ok(ctx.setFlag('1234', 'たろう', 'openTo', 4).ok && JSON.parse(ctx.getStudent('たろう')).openTo === 4, 'ひとりずつ：どの しままで 開くか');
ok(ctx.setFlag('1234', 'たろう', 'xp', 999).ok === false && ctx.setFlag('0000', 'たろう', 'openTo', 3).ok === false, 'ほかの ものは 変えられない・暗証番号が いる');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() - 1000, xp: 80, openTo: 0 }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).openTo === 4, '古い たんまつの しんちょくでは、先生の 設定は 消えない');
ctx.setFlag('1234', 'たろう', 'openTo', 99);
ok(JSON.parse(ctx.getStudent('たろう')).openTo === 0, 'きまって いない 数は「じゅんばんに」に する');
ctx.setFlag('1234', 'たろう', 'openTo', 8);

// 4. 先生用の まとめ
ok(ctx.getTeacherData('9999').ok === false, '暗証番号が ちがうと 見られない');
const t = ctx.getTeacherData('1234');
const taro = t.students[0];
ok(t.ok && t.isDefaultPin && taro.count === 4 && taro.ok === 2 && taro.miss === 3 && taro.hint === 1, '子どもごとの 集計');
ok(taro.stages['1-2'][0] === 3 && t.classKinds['ことばどおりの いみ'] === 1, 'ステージごと・まちがいの しゅるい');
ok(taro.words['いみ:猫に小判'] === 1 && !taro.words['ことば:猿も木から落ちる'] && t.classWords['いみ:猫に小判'] === 1, 'つまずいた ことわざ');
ok(sheets['まとめ'].data[1][1] === 'ぜんたい' && sheets['まとめ'].data[2][1] === '1-2' && /猫に小判/.test(sheets['まとめ'].data[1][7]), 'まとめシートが できる');

// 5. 設定・書き出し・バックアップ・消去
ok(ctx.saveSettings('1234', { rate: 0.7, font: 1.15, count: 7, sound: false, hatten: true, newPin: '0321' }).ok, '設定を 保存');
const s2 = ctx.getInitData().settings;
ok(s2.rate === 0.7 && s2.font === 1.15 && s2.count === 7 && s2.sound === false && s2.hatten === true, '設定が かわる（はってんも ひらく）');
ok(ctx.getTeacherData('1234').ok === false && ctx.getTeacherData('0321').ok, '暗証番号が かわる（先頭の 0 も のこる）');
ok(ctx.getLogRows('0321').rows.length === 5, 'きろくの 書き出し');
const b = ctx.getBackup('0321');
ok(b.ok && b.data.app === 'kotowaza' && b.data.roster.length === 2, 'バックアップ');
const before = Date.now();
ok(ctx.clearRecords('0321', 'たろう').ok && sheets['きろく'].getLastRow() === 1, 'きろくを 消す');
const cl = JSON.parse(ctx.getStudent('たろう'));
ok(!cl.xp && cl.openTo === 8 && cl.t >= before, 'はじめからに しても、先生の 設定は のこる');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: before - 5000, xp: 770 }), records: [] });
ok(!JSON.parse(ctx.getStudent('たろう')).xp, '消した あと、古い たんまつの しんちょくでは もどらない');
ok(ctx.restoreBackup('0321', b.data).ok && JSON.parse(ctx.getStudent('たろう')).xp === 80, 'バックアップから もどす');
ok(ctx.restoreBackup('0321', { app: 'kotobajima' }).ok === false, 'ほかの アプリの バックアップは うけつけない');

// 6. 学級の 全員（7人）が つづけて 送る
sheets['名簿'].getRange(4, 1, 5, 1).setValues([['あ'], ['い'], ['う'], ['え'], ['お']]);
const n0 = sheets['きろく'].getLastRow();
['たろう', 'はなこ', 'あ', 'い', 'う', 'え', 'お'].forEach((n, i) => {
  const recs = [1, 2, 3, 4, 5].map(j => rec('c' + i + '_' + j));
  ctx.saveResult({ name: n, progress: JSON.stringify({ t: Date.now() + 9000, xp: 50 }), records: recs, time: Date.now() });
  ctx.saveResult({ name: n, progress: JSON.stringify({ t: Date.now() + 9000, xp: 50 }), records: recs, time: Date.now() }); // 送り直し
});
ok(sheets['きろく'].getLastRow() === n0 + 35, '7人ぶん 35ぎょうが、重ならずに 入る');
ok(new Set(sheets['きろく'].data.slice(1).map(r => r[9])).size === sheets['きろく'].getLastRow() - 1, 'ID に 重なりが ない');

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
