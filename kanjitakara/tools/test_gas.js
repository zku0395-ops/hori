// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node kanjitakara/tools/test_gas.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- スプレッドシートの まね ----
function makeSheet(name) {
  const sh = { name, data: [] };
  const ensure = (r, c) => { while (sh.data.length < r) sh.data.push([]); sh.data.forEach(row => { while (row.length < c) row.push(''); }); };
  const width = () => Math.max(0, ...sh.data.map(r => r.length));
  sh.getMaxRows = () => 1000;
  sh.getLastRow = () => { for (let i = sh.data.length; i > 0; i--) if (sh.data[i - 1].some(v => v !== '' && v != null)) return i; return 0; };
  sh.getRange = (a, b, c, d) => {
    if (typeof a === 'string') return { setNumberFormat() { return this; } };
    const r0 = a, c0 = b, nr = c || 1, nc = d || 1;
    const rg = {
      getValues: () => { ensure(r0 + nr - 1, c0 + nc - 1); return sh.data.slice(r0 - 1, r0 - 1 + nr).map(row => row.slice(c0 - 1, c0 - 1 + nc)); },
      getValue: () => rg.getValues()[0][0],
      getDisplayValues: () => rg.getValues().map(r => r.map(String)),
      setValues: (v) => { ensure(Math.min(r0 + nr - 1, r0 + v.length - 1), c0 + nc - 1); v.forEach((row, i) => row.forEach((x, j) => { sh.data[r0 - 1 + i][c0 - 1 + j] = x; })); return rg; },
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
// ---- ドライブ・プロパティ・Gemini の まね ----
const files = {}; let fileNo = 0, folders = 0;
const mkFile = (blob) => { const id = 'file' + (++fileNo); const f = { id, blob, trashed: false, getId: () => id, getBlob: () => blob, setTrashed: (v) => { f.trashed = v; } }; files[id] = f; return f; };
const folder = { getId: () => 'folder1', getName: () => 'かんじの たからさがし（しゃしん）', isTrashed: () => false, createFile: mkFile };
const propStore = {};
let geminiCalls = [], geminiAnswer = null, lockDepth = 0, maxDepth = 0;
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }) },
  LockService: { getScriptLock: () => ({ waitLock() { lockDepth++; maxDepth = Math.max(maxDepth, lockDepth); }, releaseLock() { lockDepth--; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in propStore ? propStore[k] : null), setProperty: (k, v) => { propStore[k] = v; } }) },
  DriveApp: {
    createFolder: () => { folders++; return folder; },
    getFolderById: (id) => { if (id !== 'folder1') throw new Error('no folder'); return folder; },
    getFileById: (id) => { if (!files[id] || files[id].trashed) throw new Error('no file'); return files[id]; },
  },
  UrlFetchApp: { fetch: (url, opt) => { geminiCalls.push({ url, opt }); return geminiAnswer(url, opt); } },
  Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
  Utilities: {
    formatDate: (d, tz, f) => f === 'M/d' ? (d.getMonth() + 1) + '/' + d.getDate() : d.toISOString().slice(0, 10).replace(/-/g, '/') + (f.length > 10 ? ' 10:00' : ''),
    base64Decode: (s) => Array.from(Buffer.from(s, 'base64')),
    base64Encode: (b) => Buffer.from(b).toString('base64'),
    newBlob: (bytes, type, name) => ({ getBytes: () => bytes, type, name }),
  },
  HtmlService: { createHtmlOutputFromFile: () => ({ setTitle() { return this; }, addMetaTag() { return this; }, setXFrameOptionsMode() { return this; } }), XFrameOptionsMode: {} },
  console, Date, JSON, Math, Object, String, Number, Array,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'コード.gs'), 'utf8'), ctx);

let bad = 0;
const ok = (c, msg) => { console.log((c ? '✔ ' : '✖ ') + msg); if (!c) bad++; };
const IMG = 'data:image/jpeg;base64,' + Buffer.from('しゃしん').toString('base64');
const gem = (obj, code) => () => ({ getResponseCode: () => code || 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) });

// 1. シートの じゅんび
ctx.setup();
ok(['名簿', 'たから', 'きろく', 'まとめ', 'せってい'].every(n => sheets[n]), '5つの シートが できる');
ok(sheets['たから'].data[0].join(',') === '日時,なまえ,かんじ,よみかた,いみ,ちがう よみ,じょうたい,AIの よみ,AIの いみ,しゃしん,ID,ばしょ', 'たからの 見出し（ばしょは いちばん 右）');
ok(sheets['きろく'].data[0].join(',') === '日時,なまえ,かんじ,よみかた,けっか,まちがい,えらんだ よみ,つくった人,ID', 'きろくの 見出し');
ok(folders === 1 && propStore.PHOTO_FOLDER === 'folder1', '写真の フォルダが 1つ できる');
sheets['名簿'].getRange(2, 1, 3, 1).setValues([['たろう'], ['はなこ'], ['けん']]);
const s1 = ctx.getInitData().settings;
ok(s1.count === 5 && s1.rate === 0.8 && s1.font === 1 && s1.ai === true && s1.sound === true && s1.hasKey === false, 'はじめの 設定（キーは まだ ない）');

// 2. 子どもの 画面から 写真を AI に 読ませる 入口は ない
ok(typeof ctx.readPhoto === 'undefined', '子どもが 呼べる 読み取り（readPhoto）は ない');

// 3. たからを 保存する
const tk = (id, o = {}) => Object.assign({ id, name: 'たろう', image: IMG, kanji: '保健室', yomi: 'ほけんしつ', imi: 'けがの とき やすむ へや。', wrong: ['ほけんへや', 'ほうけんしつ'], aiYomi: 'ほけんしつ', aiImi: 'けがの とき やすむ へや。', progress: JSON.stringify({ t: 100, coins: 10 }) }, o);
ok(ctx.saveTakara(tk('t1')).ok && sheets['たから'].getLastRow() === 2 && fileNo === 1, 'たからが 1ぎょう ふえ、写真が 1まい できる');
ok(ctx.saveTakara(tk('t1')).ok && sheets['たから'].getLastRow() === 2 && fileNo === 1, 'おなじ ID は 二重に 書かない（写真も ふやさない）');
ok(sheets['たから'].data[1][6] === 'かくにんまち' && sheets['たから'].data[1][5] === 'ほけんへや・ほうけんしつ', 'はじめは かくにんまち');
ok(ctx.saveTakara(tk('t2', { kanji: '=1+1', yomi: '-3', name: 'はなこ' })).ok && sheets['たから'].data[2][2] === "'=1+1" && sheets['たから'].data[2][3] === "'-3", '式に ならないように する');
ok(ctx.saveTakara(tk('t3', { name: 'だれか' })).ok === false && ctx.saveTakara(tk('t4', { id: '' })).ok === false && ctx.saveTakara(tk('t5', { image: '' })).ok === false, '名簿に ない・ID が ない・写真が ない ものは 書かない');
ok(JSON.parse(ctx.getStudent('たろう').progress).coins === 10, 'しんちょくが 名簿に のこる');
ctx.saveTakara(tk('t6', { kanji: '図書室', yomi: 'としょしつ', progress: JSON.stringify({ t: 50, coins: 999 }) }));
ok(JSON.parse(ctx.getStudent('たろう').progress).coins === 10, '古い しんちょくでは 上書きしない');
// 7人が つづけて 保存しても 消えない・重ならない
for (let i = 0; i < 7; i++) ctx.saveTakara(tk('m' + i, { name: ['たろう', 'はなこ', 'けん'][i % 3], kanji: '音楽室', yomi: 'おんがくしつ', progress: '' }));
const ids = sheets['たから'].data.slice(1).map(r => r[10]);
ok(ids.length === 10 && new Set(ids).size === 10 && maxDepth === 1, '7人ぶんが ぜんぶ のこる（ロックは 1つずつ）');

// 3.5 ばしょ
ctx.saveTakara(tk('b1', { kanji: '階段', yomi: 'かいだん', basho: '=かいだん', progress: '' }));
let brow = sheets['たから'].data.filter(r => r[10] === 'b1')[0];
ok(brow[11] === "'=かいだん" && brow[10] === 'b1' && brow[9].indexOf('file') === 0, 'ばしょは ID の 右に 入る（式に ならない）');
ok(ctx.getStudent('たろう').takara.filter(t => t.id === 'b1')[0].basho === "'=かいだん" && ctx.getStudent('たろう').takara.filter(t => t.id === 't1')[0].basho === '', 'ばしょが 子どもの 画面に 出る（無い ものは 空）');
ok(ctx.checkTakara('1234', 'b1', { basho: 'かいだん' }, false).ok && sheets['たから'].data.filter(r => r[10] === 'b1')[0][11] === 'かいだん', '先生が ばしょを 直せる');
ok(ctx.deleteTakara('1234', 'b1').ok, 'ためしの たからを 消す');
ok(ctx.getInitData().settings.places.join('・') === 'きょうしつ・ろうか・かいだん・げんかん・ほけんしつ・しょくいんしつ・としょしつ・たいいくかん', 'はじめの ばしょの 名前');
// 前の 版の シート（ばしょの 列・設定の 行が ない）に 足す
sheets['たから'].data.forEach(r => { r.length = 11; });
sheets['せってい'].data = sheets['せってい'].data.filter(r => r[0] !== 'ばしょの なまえ');
ctx.getInitData();
ok(sheets['たから'].data[0][11] === 'ばしょ' && sheets['たから'].data[1][10] === 't1' && sheets['たから'].data[1][2] === '保健室', '前の 版の シートに「ばしょ」の 見出しが 足される（今ある 記録は そのまま）');
ok(sheets['せってい'].data.some(r => r[0] === 'ばしょの なまえ'), '前の 版の「せってい」に 行が 足される');

// 3.7 子どもは 写真だけを 送り、先生が「よんで もらう」を 押した ときだけ AI が 読む
geminiCalls = [];
ok(ctx.saveTakara({ id: 'c1', name: 'けん', image: IMG, basho: 'ろうか', progress: '' }).ok, '写真と ばしょ だけで 保存できる');
let crow = () => sheets['たから'].data.filter(r => r[10] === 'c1')[0];
ok(crow()[2] === '' && crow()[3] === '' && crow()[6] === 'かくにんまち' && crow()[11] === 'ろうか' && geminiCalls.length === 0, 'かんじは 空の まま かくにんまち（AI は 動かない）');
ok(ctx.checkTakara('1234', 'c1', {}, true).reason === 'empty' && crow()[6] === 'かくにんまち', 'かんじと よみかたが 空の ままでは OK に できない');
ok(ctx.readTakara('0000', 'c1').ok === false && geminiCalls.length === 0, '暗証番号が ちがうと 読まない');
ok(ctx.readTakara('1234', 'c1').reason === 'no-ai' && geminiCalls.length === 0, 'キーが ないときは 読まない');
propStore.GEMINI_API_KEY = 'testkey';
geminiAnswer = gem({ hito: false, items: [
  { kanji: '保健室', yomi: 'ほけんしつ', imi: 'けがや びょうきの とき、やすむ へや。', wrong: ['ほけんへや', 'ほけんしつ', 'ほうけんしつ'] },
  { kanji: 'ほけん', yomi: 'ほけん', imi: 'かんじが ない' },
  { kanji: '=階段', yomi: 'かいだん', imi: 'だん。' },
] });
let r = ctx.readTakara('1234', 'c1');
ok(r.ok && r.items.length === 2 && r.items[0].kanji === '保健室' && r.hito === false, '漢字の ある ことば だけを かえす');
ok(r.items[0].wrong.join() === 'ほけんへや,ほうけんしつ', 'ちがう よみから 正しい よみを のぞく');
ok(geminiCalls[0].opt.headers['x-goog-api-key'] === 'testkey' && geminiCalls[0].url.indexOf('testkey') < 0, 'キーは URL に 入れない');
ok(JSON.parse(geminiCalls[0].opt.payload).contents[0].parts[0].inlineData.data === IMG.split(',')[1], 'ドライブの 写真を わたす');
ok(crow()[2] === '保健室' && crow()[3] === 'ほけんしつ' && crow()[5] === 'ほけんへや・ほうけんしつ' && crow()[6] === 'かくにんまち' && crow()[7] === 'ほけんしつ' && crow()[8] === crow()[4], '1つめの こたえが 行に 入る（かくにんまちの まま）');
ok(ctx.getStudent('はなこ').takara.every(t => t.id !== 'c1'), '先生が OK するまで、ほかの 子には 見えない');
ok(ctx.readTakara('1234', 'nai').reason === 'no-takara', 'ない たからは 読まない');
geminiCalls = []; geminiAnswer = gem({}, 500);
r = ctx.readTakara('1234', 'c1');
ok(r.ok === false && r.reason === 'ai-error' && r.detail.indexOf('HTTP 500') >= 0 && geminiCalls.length === 2 && crow()[2] === '保健室', 'つながらない ときは つぎの モデルを ためす。だめでも 行は そのまま');
geminiAnswer = gem({ hito: true, items: [] });
r = ctx.readTakara('1234', 'c1');
ok(r.ok && r.hito === true && r.items.length === 0 && crow()[2] === '保健室', '人が うつって いる しるし（見つからない ときは 行を 変えない）');
ok(ctx.checkTakara('1234', 'c1', {}, true).ok && crow()[6] === 'OK', '入った あとは OK に できる');
geminiCalls = [];
ok(ctx.readTakara('1234', 'c1').reason === 'already-ok' && geminiCalls.length === 0, 'OK に した ものは 読み直さない');
ok(ctx.deleteTakara('1234', 'c1').ok, 'ためしの たからを 消す');

// 4. 見える もの
ok(ctx.getStudent('はなこ').takara.every(t => t.name === 'はなこ'), 'かくにんまちは じぶんの もの だけ 見える');
ok(ctx.getPhoto('はなこ', 't1').ok === false && ctx.getPhoto('たろう', 't1').data === IMG, 'かくにんまちの 写真は つくった子 だけ');
ok(ctx.getPhoto('たろう', 'file1').ok === false && ctx.getPhoto('たろう', 'nai').ok === false, 'たからに ない 写真は 出さない');
ok(ctx.checkTakara('0000', 't1', {}, true).ok === false, '暗証番号が ちがうと OK に できない');
ok(ctx.checkTakara('1234', 't1', { yomi: 'ほけんしつ', imi: 'けがや びょうきの とき、やすむ へや。', wrong: ['ほけんしつ', 'ほけんべや'] }, true).ok, '先生が 直して OK に する');
ok(sheets['たから'].data[1][6] === 'OK' && sheets['たから'].data[1][4] === 'けがや びょうきの とき、やすむ へや。' && sheets['たから'].data[1][5] === 'ほけんべや', '直した 中身が 入る');
const hv = ctx.getStudent('はなこ').takara;
ok(hv.some(t => t.id === 't1' && t.ok && t.wrong.join() === 'ほけんべや') && ctx.getPhoto('はなこ', 't1').ok, 'OK に なると みんなに 見える');

// 5. クイズの きろく
const rec = (id, o = {}) => Object.assign({ id, kanji: '保健室', yomi: 'ほけんしつ', result: '○', miss: 0, picked: '', maker: 'たろう' }, o);
r = ctx.saveResult({ name: 'はなこ', progress: JSON.stringify({ t: 200, coins: 4 }), time: Date.now(), records: [rec('q1'), rec('q2', { result: '△', miss: 1, picked: '=ほけんべや' })] });
ok(r.ok && sheets['きろく'].getLastRow() === 3 && r.takara.length > 0, 'きろくが 2ぎょう ふえる');
ok(sheets['きろく'].data[2][6] === "'=ほけんべや", 'きろくも 式に ならない');
ctx.saveResult({ name: 'はなこ', records: [rec('q1'), rec('q3', { result: '△', miss: 2 })], time: Date.now() });
ok(sheets['きろく'].getLastRow() === 4, 'おなじ きろくは 二重に 書かない');
ok(ctx.saveResult({ name: 'だれか', records: [rec('z')] }).ok === false, '名簿に ない なまえは 書かない');

// 6. 先生用
ok(ctx.getTeacherData('9999').ok === false, '暗証番号が ちがうと 見られない');
const t = ctx.getTeacherData('1234');
const hana = t.students[1], taro = t.students[0];
ok(t.ok && t.isDefaultPin && t.takara.length === 10 && taro.found === 5 && taro.okd === 1 && taro.wait === 4, '見つけた かず');
ok(hana.quiz === 3 && hana.quizOk === 1 && hana.kanji['保健室'] === 2 && t.classKanji['保健室'] === 2, 'つまずいた かんじ');
ok(sheets['まとめ'].data[0][0] === 'なまえ' && sheets['まとめ'].data[2][4] === 3, 'まとめシートが できる');
ok(ctx.getPhotoT('1234', 't2').ok && ctx.getPhotoT('0000', 't2').ok === false, '先生は どの 写真も 見られる');
ok(ctx.deleteTakara('1234', 't2').ok && sheets['たから'].getLastRow() === 10 && files.file2.trashed === true, 'たからを 消すと 写真は ゴミ箱へ');
ok(ctx.deleteTakara('0000', 't1').ok === false && ctx.deleteTakara('1234', 'nai').ok === false, '暗証番号が ちがう・無い ものは 消せない');

// 7. 設定・書き出し・バックアップ・消去・チェック
ok(ctx.saveSettings('1234', { rate: 0.7, font: 1.15, count: 3, ai: false, sound: false, places: 'きょうしつ・ ひまわり・そのほか・きょうしつ・=1+1', newPin: '0421' }).ok, '設定を 保存');
ok(ctx.getInitData().settings.places.join('|') === 'きょうしつ|ひまわり|=1+1' && String(sheets['せってい'].data.filter(r => r[0] === 'ばしょの なまえ')[0][1]).indexOf('きょうしつ') === 0, 'ばしょの 名前を 変えられる（かさなり・そのほか は のぞく）');
const s2 = ctx.getInitData().settings;
ok(s2.rate === 0.7 && s2.font === 1.15 && s2.count === 3 && s2.ai === false && s2.sound === false && s2.hasKey === true, '設定が かわる');
ok(ctx.readTakara('0421', 't2').reason === 'no-ai', '「つかわない」に すると 読まない');
ok(ctx.getTeacherData('1234').ok === false && ctx.getTeacherData('0421').ok, '暗証番号が かわる（先頭の 0 も のこる）');
ok(ctx.getCsvRows('0421', 'takara').rows.length === 10 && ctx.getCsvRows('0421', 'log').rows.length === 4, '書き出し');
const b = ctx.getBackup('0421');
ok(b.ok && b.data.app === 'kanjitakara' && b.data.roster.length === 3, 'バックアップ');
ok(ctx.restoreBackup('0421', b.data).ok && ctx.restoreBackup('0421', { app: 'kotobajima' }).ok === false, 'バックアップから もどす（ほかの アプリの ものは うけつけない）');
ok(ctx.clearRecords('0421', 'はなこ').ok && sheets['きろく'].getLastRow() === 1 && sheets['たから'].getLastRow() === 10, 'クイズの きろく だけ 消える（たからは のこる）');
geminiAnswer = () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ models: [{ name: 'models/gemini-flash-latest' }] }) });
const ck = ctx.selfCheck('0421');
ok(ck.ok && ck.lines.every(l => l.indexOf('✅') === 0), '動作チェック：' + ck.lines.join(' ／ '));

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
