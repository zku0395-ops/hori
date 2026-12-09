// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node ehonya/tools/test_gas.js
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
      setFontWeight: () => rg, setBackground: () => rg, setBackgrounds: () => rg, setNumberFormat: () => rg, setWrap: () => rg,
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
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,おはなし,ばめん,しえん,まちがい,ヒント,まちがえた ことば,つなぎことば,かいた ぶん,びょう,ID', 'きろくの 見出し');
sheets['名簿'].getRange(2, 1, 7, 1).setValues([['たろう'], ['はなこ'], ['けん'], ['みお'], ['そら'], ['ゆい'], ['りく']]);
const init = ctx.getInitData();
ok(init.students.length === 7 && init.settings.rate === 0.8 && init.settings.font === 1 && init.settings.sup === 1 && init.settings.inp === 1 && init.settings.sound === true, 'はじめの 設定（0.8倍・ことばカード・50音ボード・おと あり）');

// 2. きろくを うけとる（1つの おはなし＝「ならべ」1ぎょう＋カードの かずだけ）
const book = (pre, story, n, o = {}) => {
  const a = [{ id: pre + '-o', story, scene: 'ならべ', sup: '', miss: o.om || 0, hint: o.oh || 0, words: '', tg: '', text: '', secs: 20 }];
  for (let i = 1; i <= n; i++) a.push({ id: pre + '-' + i, story, scene: String(i), sup: o.sup || 'カード', miss: i === 1 ? (o.cm || 0) : 0, hint: 0, words: i === 1 ? (o.words || '') : '', tg: i === 2 ? (o.tg || '') : '', text: (o.text || 'ぶん') + i, secs: 30 });
  return a;
};
let r = ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 100, done: { s41: 1 } }), time: Date.now(),
  records: book('a', '4-1 ぼうしが とばされた', 4, { om: 1, cm: 2, words: 'えきいん・えきいん・あめ', tg: 'とつぜん' }) });
ok(r.ok && sheets['きろく'].getLastRow() === 6, 'きろくが 5ぎょう ふえる（ならべ＋4まい）');
ok(sheets['きろく'].data[1][2] === '4-1 ぼうしが とばされた' && sheets['きろく'].data[2][3] === '1', 'おはなし・ばめんは 文字の まま');
ctx.saveResult({ name: 'たろう', progress: '', time: Date.now(), records: book('a', '4-1 ぼうしが とばされた', 4) });
ok(sheets['きろく'].getLastRow() === 6, 'おなじ きろくは 二重に 書かない');
ctx.saveResult({ name: 'はなこ', progress: '', time: Date.now(), records: book('b', '2-1 あめが ふって きた', 2, { sup: 'じぶんで', text: '=SUM(A1)' }) });
ok(sheets['きろく'].data[7][9] === "'=SUM(A1)1", '書いた 文は 式に ならないように する');
ok(ctx.saveResult({ name: 'だれか', records: book('z', '2-1 x', 2) }).ok === false, '名簿に ない なまえは 書かない');
ok(JSON.parse(ctx.getStudent('たろう')).done.s41 === 1, 'しんちょくが 名簿に のこる');
const long = 'あ'.repeat(900);
ctx.saveResult({ name: 'はなこ', progress: '', records: [{ id: 'L1', story: '2-2 てが よごれた', scene: '1', sup: 'じぶんで', text: long }] });
ok(sheets['きろく'].data[sheets['きろく'].getLastRow() - 1][9].length === 400, 'ながすぎる 文は 400字で 切る');

// 3. 古い しんちょくでは 上書きしない・ひとりずつの 設定は のこる
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 50, done: {} }), records: [] });
ok(JSON.parse(ctx.getStudent('たろう')).done.s41 === 1, '古い しんちょくでは 上書きしない');
ok(ctx.setFlag('1234', 'たろう', 'sup', 3).ok && ctx.setFlag('1234', 'たろう', 'inp', 2).ok && ctx.setFlag('1234', 'たろう', 'openTo', 9).ok, 'ひとりずつの 設定');
let tp = JSON.parse(ctx.getStudent('たろう'));
ok(tp.sup === 3 && tp.inp === 2 && tp.openTo === 9 && tp.done.s41 === 1, 'ひとりずつ：しえん・入れかた・ひらく たな（しんちょくは そのまま）');
ctx.setFlag('1234', 'たろう', 'sup', 8);
ok(JSON.parse(ctx.getStudent('たろう')).sup === 0, 'きまって いない 数は「クラスと同じ」に する');
ok(ctx.setFlag('1234', 'たろう', 'done', 1).ok === false && ctx.setFlag('0000', 'たろう', 'sup', 2).ok === false, 'ほかの ものは 変えられない・暗証番号が いる');
ctx.setFlag('1234', 'たろう', 'sup', 2);
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() - 1000, done: { s41: 1 }, sup: 0, inp: 0, openTo: 0 }), records: [] });
tp = JSON.parse(ctx.getStudent('たろう'));
ok(tp.sup === 2 && tp.inp === 2 && tp.openTo === 9, '古い たんまつの しんちょくでは、ひとりずつの 設定は 消えない');

// 3.5 先生が えらんだ おはなし（クラス・ひとりずつ）
ok(ctx.getInitData().settings.only === '', 'はじめは ぜんぶの おはなし');
ok(ctx.saveSettings('1234', { only: 's41, s42,=x,s41' }).ok && ctx.getInitData().settings.only === 's41,s42', 'クラスの「つくる おはなし」（へんな 文字は すてる）');
ok(ctx.setFlag('1234', 'はなこ', 'only', 's21,s31').ok && JSON.parse(ctx.getStudent('はなこ')).only === 's21,s31', 'ひとりずつの「つくる おはなし」');
ctx.saveResult({ name: 'はなこ', progress: JSON.stringify({ t: Date.now() - 1000, done: {}, only: '' }), records: [] });
ok(JSON.parse(ctx.getStudent('はなこ')).only === 's21,s31', '古い たんまつの しんちょくでは、えらんだ おはなしは 消えない');
ctx.setFlag('1234', 'はなこ', 'only', '');
ok(JSON.parse(ctx.getStudent('はなこ')).only === '', '空に すると クラスと同じに もどる');
ctx.saveSettings('1234', { only: '' });

ok(ctx.setFlag('1234', 'はなこ', 'inp', 3).ok && JSON.parse(ctx.getStudent('はなこ')).inp === 3, 'ひとりずつ：もじの 入れかたを てがきに する');
ctx.saveSettings('1234', { inp: 3 });
ok(ctx.getInitData().settings.inp === 3, 'クラスの もじの 入れかたを てがきに する');
ctx.saveSettings('1234', { inp: 1 }); ctx.setFlag('1234', 'はなこ', 'inp', 0);

// 4. 学級の 全員が つづけて 送る（7人 × 5ぎょう）
const before = sheets['きろく'].getLastRow();
['たろう', 'はなこ', 'けん', 'みお', 'そら', 'ゆい', 'りく'].forEach((n, i) => {
  ctx.saveResult({ name: n, progress: JSON.stringify(Object.assign(JSON.parse(ctx.getStudent(n) || '{}'), { t: Date.now() + 9000, done: { s42: 1 } })), time: Date.now(), records: book('c' + i, '4-2 たんじょうび', 4) });
});
ok(sheets['きろく'].getLastRow() === before + 35, '7人ぶん 35ぎょうが ぜんぶ 入る');
const ids = sheets['きろく'].data.slice(1).map(r => r[11]);
ok(new Set(ids).size === ids.length, 'ID が かさならない');

// 5. 先生用の まとめ
ok(ctx.getTeacherData('9999').ok === false, '暗証番号が ちがうと 見られない');
const t = ctx.getTeacherData('1234');
const g = t.students[0].stories['4-1 ぼうしが とばされた'];
ok(t.ok && t.isDefaultPin && t.students.length === 7 && g.n === 1 && g.order[0] === 1 && g.card === 2, '子どもごと・おはなしごとの 集計');
ok(g.words['えきいん'] === 2 && g.words['あめ'] === 1 && g.tg['2'] === 'とつぜん' && g.texts['4'] === 'ぶん4' && g.sup === 'カード', 'まちがえた ことば・つなぎことば・書いた 文');
ok(sheets['まとめ'].data[0][1] === 'おはなし' && sheets['まとめ'].data.some(r => r[0] === 'たろう' && /えきいん（2）/.test(r[6])), 'まとめシートが できる');

// 6. 設定・書き出し・バックアップ・消去
ok(ctx.saveSettings('1234', { rate: 0.7, font: 1.15, sup: 2, inp: 2, sound: false, newPin: '4321' }).ok, '設定を 保存');
const s2 = ctx.getInitData().settings;
ok(s2.rate === 0.7 && s2.font === 1.15 && s2.sup === 2 && s2.inp === 2 && s2.sound === false, '設定が かわる');
ok(ctx.getTeacherData('1234').ok === false && ctx.getTeacherData('4321').ok, '暗証番号が かわる');
ok(ctx.getLogRows('4321').rows.length === sheets['きろく'].getLastRow(), 'きろくの 書き出し');
const b = ctx.getBackup('4321');
ok(b.ok && b.data.app === 'ehonya' && b.data.roster.length === 7, 'バックアップ');
const n0 = sheets['きろく'].getLastRow(), t0 = Date.now();
ok(ctx.clearRecords('4321', 'たろう').ok && sheets['きろく'].getLastRow() === n0 - 10, 'たろう さんの きろくだけ 消す');
const cl = JSON.parse(ctx.getStudent('たろう'));
ok(!cl.done && cl.sup === 2 && cl.openTo === 9 && cl.t >= t0, 'はじめからに しても、ひとりずつの 設定は のこる');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: t0 - 5000, done: { s41: 1 } }), records: [] });
ok(!JSON.parse(ctx.getStudent('たろう')).done, '消した あと、古い たんまつの しんちょくでは もどらない');
ok(ctx.restoreBackup('4321', b.data).ok && JSON.parse(ctx.getStudent('たろう')).done.s42 === 1, 'バックアップから もどす');
ok(ctx.restoreBackup('4321', { app: 'kotobajima' }).ok === false, 'ほかの アプリの バックアップは うけつけない');
ok(ctx.clearRecords('4321', '').ok && sheets['きろく'].getLastRow() === 1, '全員の きろくを 消す');

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
