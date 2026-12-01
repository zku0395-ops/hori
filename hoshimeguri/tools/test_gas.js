// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node hoshimeguri/tools/test_gas.js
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
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,ステージ,もんだい,こたえ,けっか,まちがい,ヒント,まちがいの しゅるい,ばめん,ことば,びょう,ID', 'きろくの 見出し');
sheets['名簿'].getRange(2, 1, 2, 1).setValues([['たろう'], ['はなこ']]);
const s1 = ctx.getInitData().settings;
ok(s1.count === 5 && s1.mixCount === 30 && s1.rate === 0.8 && s1.font === 1 && s1.sound === true && s1.hissan === true && s1.openAll === false, 'はじめの 設定（5もん・0.8倍・ひっさん だす・じゅんばんに）');

// 2. きろくを うけとる
const rec = (id, o = {}) => Object.assign({ id, stage: '1-2', label: '7−2（のこりは）', ans: '5こ', result: '○', miss: 0, hint: 0, kinds: '', scene: 'へる', kw: 'のこりは', secs: 20 }, o);
let r = ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 100, stars: 3 }), time: Date.now(),
  records: [rec('a1'), rec('a2', { result: '△', miss: 2, hint: 3, kinds: 'ばめん・いれちがい' }), rec('a3', { stage: '1-3', label: '=SUM(A1)', ans: '-3', result: '△', miss: 1, kinds: 'けいさん', scene: 'くらべる', kw: 'ちがいは' })] });
ok(r.ok && sheets['きろく'].getLastRow() === 4, 'きろくが 3ぎょう ふえる');
ok(sheets['きろく'].data[3][3] === "'=SUM(A1)" && sheets['きろく'].data[3][4] === "'-3", '式に ならないように する');
ok(sheets['きろく'].data[1][2] === '1-2', 'ステージは 文字の まま');
ctx.saveResult({ name: 'たろう', progress: '', records: [rec('a1'), rec('a4', { scene: 'ふえる', kw: 'あわせて', label: '3＋4（あわせて）' })], time: Date.now() });
ok(sheets['きろく'].getLastRow() === 5, 'おなじ きろくは 二重に 書かない');
ok(ctx.saveResult({ name: 'だれか', records: [rec('z1')] }).ok === false, '名簿に ない なまえは 書かない');
ok(JSON.parse(ctx.getStudent('たろう')).stars === 3, 'しんちょくが 名簿に のこる');

// 3. 古い しんちょくでは 上書きしない・先生の 設定は のこる
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 50, stars: 99 }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).stars === 3, '古い しんちょくでは 上書きしない');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() + 5000, stars: 8, clear: { '1-1': 1 }, items: ['1-1'] }), records: [] });
let tp = JSON.parse(ctx.getStudent('たろう'));
ok(tp.stars === 8 && tp.clear['1-1'] === 1 && tp.items[0] === '1-1', '新しい しんちょくで 上書きする');
ok(ctx.setFlag('1234', 'たろう', 'unlockAll', true).ok && JSON.parse(ctx.getStudent('たろう')).unlockAll === true, 'その子だけ ぜんぶ ひらく');
ok(ctx.setFlag('1234', 'たろう', 'stars', 999).ok === false && ctx.setFlag('0000', 'たろう', 'unlockAll', true).ok === false, 'ほかの ものは 変えられない・暗証番号が いる');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() - 1000, stars: 8, unlockAll: false }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).unlockAll === true, '古い たんまつの しんちょくでは、先生の 設定は 消えない');

// 4. 先生用の まとめ
ok(ctx.getTeacherData('9999').ok === false, '暗証番号が ちがうと 見られない');
const t = ctx.getTeacherData('1234');
const taro = t.students[0];
ok(t.ok && t.isDefaultPin && taro.count === 4 && taro.ok === 2 && taro.miss === 3 && taro.hint === 1, '子どもごとの 集計');
ok(taro.stages['1-2'][0] === 3 && taro.stages['1-3'][2] === 1 && t.classKinds['ばめん'] === 1 && taro.kinds['いれちがい'] === 1, 'ステージごと・まちがいの しゅるい');
ok(taro.scenes['へる'][0] === 2 && taro.scenes['へる'][1] === 1 && taro.scenes['くらべる'][1] === 0 && taro.scenes['ふえる'][1] === 1, 'ばめん ごと');
ok(taro.words['のこりは'][0] === 2 && taro.words['ちがいは'][0] === 1 && t.classWords['あわせて'][1] === 1, 'ことば ごと');
ok(sheets['まとめ'].data[1][1] === 'ぜんたい' && sheets['まとめ'].data[2][1] === '1-2' && /へる 50%/.test(sheets['まとめ'].data[1][7]), 'まとめシートが できる');

// 5. 設定・書き出し・バックアップ・消去
ok(ctx.saveSettings('1234', { rate: 0.7, font: 1.15, count: 10, mixCount: 20, sound: false, hissan: false, openAll: true, newPin: '4321' }).ok, '設定を 保存');
const s2 = ctx.getInitData().settings;
ok(s2.rate === 0.7 && s2.font === 1.15 && s2.count === 10 && s2.mixCount === 20 && s2.sound === false && s2.hissan === false && s2.openAll === true, '設定が かわる');
ok(ctx.getTeacherData('1234').ok === false && ctx.getTeacherData('4321').ok, '暗証番号が かわる');
ok(ctx.getLogRows('4321').rows.length === 5, 'きろくの 書き出し');
const b = ctx.getBackup('4321');
ok(b.ok && b.data.app === 'hoshimeguri' && b.data.roster.length === 2, 'バックアップ');
const before = Date.now();
ok(ctx.clearRecords('4321', 'たろう').ok && sheets['きろく'].getLastRow() === 1, 'きろくを 消す');
const cl = JSON.parse(ctx.getStudent('たろう'));
ok(!cl.stars && !cl.clear && cl.unlockAll === true && cl.t >= before, 'はじめからに しても、先生の 設定は のこる');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: before - 5000, stars: 77 }), records: [] });
ok(!JSON.parse(ctx.getStudent('たろう')).stars, '消した あと、古い たんまつの しんちょくでは もどらない');
ok(ctx.restoreBackup('4321', b.data).ok && JSON.parse(ctx.getStudent('たろう')).stars === 8, 'バックアップから もどす');
ok(ctx.restoreBackup('4321', { app: 'kotobajima' }).ok === false, 'ほかの アプリの バックアップは うけつけない');

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
