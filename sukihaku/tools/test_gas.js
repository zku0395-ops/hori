// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node sukihaku/tools/test_gas.js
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
  sh.deleteRow = (r) => { sh.data.splice(r - 1, 1); };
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
ok(['名簿', 'きろく', 'てんじ', 'まとめ', 'せってい'].every(n => sheets[n]), '5つの シートが できる');
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,ステージ,へや,すきな もの,くらべた もの,ぶん 1,ぶん 2,かきかた,けっか,まちがい,ヒント,まちがいの しゅるい,えらんだ カード,びょう,ID', 'きろくの 見出し');
ok(sheets['てんじ'].data[0].join(',') === '日時,なまえ,へや,すきな もの,くらべた もの,ぶん 1,ぶん 2,かきかた,はくしゅ,データ,ID', 'てんじの 見出し');
sheets['名簿'].getRange(2, 1, 2, 1).setValues([['たろう'], ['はなこ']]);
const init = ctx.getInitData();
ok(init.students.length === 2 && init.settings.rate === 0.8 && init.settings.font === 1 && init.settings.color && init.settings.sound && init.settings.showName, 'はじめの 設定');

// 2. 記録と さくひん
const rec = (id, o = {}) => ({ id, stage: '3', room: 'どうぶつ', fav: 'ねこ', other: 'いぬ', s1: 'ぼくは、ねこの ほうが すきです。', s2: 'なぜなら、ふわふわだからです。', how: '50おん',
  result: '○', miss: 0, hint: 0, types: '', picks: '', secs: 30, ex: { f: 'd02', o: 'd01', pre: '', t: 'ふわふわ', e: 'd', hw: '' }, ...o });
let r = ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 100, n: 1 }), time: Date.now(), records: [rec('a1'), rec('a2', { result: '△', miss: 2, types: 'あわない カード・から→だから', picks: 'あまい✖・ふわふわ', s2: '=1+1' })] });
ok(r.ok && sheets['きろく'].getLastRow() === 3 && sheets['てんじ'].getLastRow() === 3, '記録 2件と さくひん 2件が 入る');
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: 101, n: 1 }), time: Date.now(), records: [rec('a1')] });
ok(sheets['きろく'].getLastRow() === 3 && sheets['てんじ'].getLastRow() === 3, '同じ 記録は 二重に 書かない');
ok(sheets['きろく'].data[2][7] === "'=1+1" && sheets['てんじ'].data[2][6] === "'=1+1", '式に なる 文字列は うごかないように する');
ok(ctx.saveResult({ name: 'しらない', records: [rec('x')] }).ok === false, '名簿に ない 名前は 書かない');
// てがき（大きすぎる ものは 線を おとす）
ctx.saveResult({ name: 'はなこ', progress: '{"t":5}', time: Date.now(), records: [rec('b1', { how: 'てがき', ex: { f: 'd02', o: 'd01', pre: '', t: '', e: 'k', hw: '10,10 20,20;30,30 40,40' } }), rec('b2', { ex: { f: 'd02', o: 'd01', pre: '', t: '', e: 'k', hw: 'x'.repeat(60000) } })] });
const exAll = ctx.getExhibits('');
ok(exAll.rows.length === 4 && exAll.rows[0][10] === 'b2' && exAll.showName === true, 'さくひんを 新しい じゅんに よむ');
ok(JSON.parse(exAll.rows[1][9]).hw === '10,10 20,20;30,30 40,40' && JSON.parse(exAll.rows[0][9]).hw === '', 'てがきの 線が 入る（大きすぎる ものは おとす）');
ok(ctx.getExhibits('はなこ').rows.length === 2, 'その子の さくひんだけ よむ');

// 3. はくしゅ・はずす
ok(ctx.clapExhibit('a1').clap === 1 && ctx.clapExhibit('a1').clap === 2 && ctx.clapExhibit('zzz').ok === false, 'はくしゅが ふえる');
ok(ctx.deleteExhibit('0000', 'a2').ok === false && ctx.deleteExhibit('1234', 'a2').ok === true && ctx.getExhibits('').rows.length === 3 && sheets['きろく'].getLastRow() === 5, '先生だけが てんじから はずせる（きろくは のこる）');

// 4. 先生用
ok(ctx.getTeacherData('9999').ok === false, '暗証番号が ちがうと 見られない');
const t = ctx.getTeacherData('1234');
const taro = t.students[0];
ok(t.ok && t.isDefaultPin && taro.count === 2 && taro.ok === 1 && taro.stages['3'][0] === 2 && taro.types['から→だから'] === 1 && taro.wrong['ねこ：あまい'] === 1 && taro.hows['50おん'] === 2 && taro.texts.length === 2, '集計（まちがいの しゅるい・あわない カード・かきかた・かいた 文）');
ok(sheets['まとめ'].data[0][0] === 'なまえ' && sheets['まとめ'].data[1][0] === 'たろう', 'まとめシートが できる');

// 5. フラグ
ok(ctx.setFlag('1234', 'たろう', 'mRoma', true).ok && ctx.setFlag('1234', 'たろう', 'pin', true).ok === false && ctx.setFlag('0', 'たろう', 'mRoma', true).ok === false, 'フラグを 変える（きまった ものだけ）');
ctx.setFlag('1234', 'たろう', 'mHand', false);
// 古い フラグの しんちょくが とどいても、先生の フラグは のこる。先生が さわって いない フラグ（mKana）は 子どもの 端末の ままに する
ctx.saveResult({ name: 'たろう', progress: JSON.stringify({ t: Date.now() + 5000, n: 3, mRoma: false, mHand: true, mKana: true }), records: [] });
const p = JSON.parse(ctx.getStudent('たろう'));
ok(p.n === 3 && p.mRoma === true && p.mHand === false && p.mKana === true, '先生の フラグは しんちょくの 上書きで 消えない');

// 6. 設定
ok(ctx.saveSettings('1234', { rate: 0.7, showName: false, newPin: '0420' }).ok && ctx.getTeacherData('0420').ok && ctx.getInitData().settings.rate === 0.7 && ctx.getExhibits('').showName === false, '設定と 暗証番号を 変える');

// 7. バックアップ・消す
const bk = ctx.getBackup('0420');
ok(bk.ok && bk.data.app === 'sukihaku' && bk.data.roster.length === 2 && ctx.restoreBackup('0420', { app: 'ほか' }).ok === false && ctx.restoreBackup('0420', bk.data).ok, 'バックアップと もどす');
ok(ctx.getLogRows('0420').rows.length === 5, 'CSV 用の 行');
ctx.clearRecords('0420', 'たろう');
ok(sheets['きろく'].getLastRow() === 3 && ctx.getExhibits('').rows.length === 2 && ctx.getStudent('たろう') === '', '1人の 記録・さくひん・しんちょくを 消す');
ctx.clearRecords('0420', '');
ok(sheets['きろく'].getLastRow() === 1 && ctx.getExhibits('').rows.length === 0, '全員の 記録を 消す');

console.log(bad ? `\n${bad}この テストが しっぱい しました` : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
