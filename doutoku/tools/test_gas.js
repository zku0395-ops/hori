// コード.gs の テスト（Apps Script の まねを する しくみで うごかす）：node doutoku/tools/test_gas.js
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
const sheets = {}, props = {};
const ss = { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet(n)), toast: () => {} };
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) },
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
const PIN = '1234';

// 1. シートの じゅんび（名簿は つくらない）
ctx.setup();
ok(['きろく', 'まとめ', 'せってい'].every(n => sheets[n]) && !sheets['名簿'], '3つの シートが できる（名簿は ない）');
ok(sheets['きろく'].data[0].join(',') === '日時,じゅぎょう,ばんごう,ばめん,えらんだ もの,りゆうの 入れかた,りゆう,コード,ID', 'きろくの 見出し');
const init = ctx.getInitData();
ok(init.settings.n === 23 && init.settings.rate === 0.8 && init.settings.font === 1 && init.settings.sound === true, 'はじめの 設定（23にん・0.8倍・おと あり）');
ok(init.state.phase === 0 && init.state.sid && init.state.taken.length === 0, 'はじめは ばんごうの だんかい');
const sid = init.state.sid;

// 2. ばんごうを とる
ok(ctx.claim(7, 'devA').ok === true, '7ばんを とれる');
const r2 = ctx.claim(7, 'devB');
ok(r2.ok === false && r2.taken.indexOf(7) >= 0, 'ほかの 端末は 同じ 7ばんを とれない');
ok(ctx.claim(7, 'devA').ok === true, '同じ 端末は もういちど 7ばんを とれる（ひらきなおし）');
ctx.claim(8, 'devA');
ok(ctx.poll(7, 'devA').mine === false && ctx.poll(8, 'devA').mine === true && ctx.poll(0, 'x').taken.join() === '8', '同じ 端末が 8ばんに かえると、7ばんは あく');
ok(ctx.claim(24, 'devZ').ok === false && ctx.claim(0, 'devZ').ok === false && ctx.claim('abc', 'devZ').ok === false, 'にんずうより 大きい 番号・0・文字は とれない');
for (let i = 1; i <= 23; i++) ctx.claim(i, 'dev' + i);
ok(ctx.poll(0, '').taken.length === 23, '23人 ぜんいんが 番号を とれる');

// 3. きろくを うけとる
const rec = (num, step, choice, extra) => Object.assign({ id: sid + '-' + num + '-' + step + '-' + choice + (extra && extra.k || ''), step, choice, how: '', reason: '', time: Date.now() }, extra || {});
for (let i = 1; i <= 23; i++) ctx.saveAnswer({ sid, num: i, dev: 'dev' + i, records: [rec(i, 's1', i % 2 + 1)] });
ok(sheets['きろく'].getLastRow() === 24, '23人が つづけて 送ると 23ぎょう ふえる');
ctx.saveAnswer({ sid, num: 1, records: [rec(1, 's1', 2)] });
ok(sheets['きろく'].getLastRow() === 24, '同じ ID の 記録は 二重に 書かない');
ctx.saveAnswer({ sid, num: 1, records: [rec(1, 's2b', 1), rec(1, 'g', 2, { how: 'じぶんで', reason: '=1+1' }), rec(1, 'zzz', 1), rec(1, 'g', 9, { k: 'x' }), { step: 'g', choice: 1 }] });
const lastRow = sheets['きろく'].data[sheets['きろく'].getLastRow() - 1];
ok(sheets['きろく'].getLastRow() === 26, '知らない 場面・はんいの そとの 番号・ID なしは 書かない');
ok(lastRow[6] === "'=1+1" && lastRow[5] === 'じぶんで' && lastRow[2] === '1' && lastRow[7] === 'g:2', '式に なりそうな 理由は 文字に する／番号は 文字で 入る');
ok(lastRow[4] === '「そうじ しようよ」と こえを かける' && lastRow[3] === 'がっこう（そうじ）', 'えらんだ ものは サーバーの ことばで 書く');
ok(ctx.saveAnswer({ sid, num: 0, records: [rec(0, 's1', 1)] }).ok === false && ctx.saveAnswer({ num: 3, records: [] }).ok === false, '番号や じゅぎょうの しるしが ない ものは うけとらない');
ctx.saveAnswer({ sid, num: 2, records: [rec(2, 'g', 1, { how: 'れい', reason: 'たのしそう だから' })] });
ctx.saveAnswer({ sid, num: 2, records: [rec(2, 'g', 3, { how: 'れい', reason: 'けんかに なりたく ない から', k: 'b' })] });
ctx.saveAnswer({ sid, num: 3, records: [rec(3, 'g', 1, { how: 'へんな', reason: 'あ'.repeat(200) })] });
const row3 = sheets['きろく'].data[sheets['きろく'].getLastRow() - 1];
ok(row3[5] === '' && row3[6].length === 80, '知らない 入れかたは 空に／理由は 80文字まで');

// 4. モニター
ok(ctx.getBoard('0000').ok === false && ctx.setPhase('0000', 2).ok === false && ctx.newLesson('0000').ok === false && ctx.clearRecords('0000').ok === false && ctx.getLogRows('0000').ok === false, '暗証番号が ちがうと 何も できない');
let bd = ctx.getBoard(PIN);
ok(bd.ok && bd.n === 23 && bd.taken.length === 23 && Object.keys(bd.answers).length === 23, 'モニター：23人ぶんが 見える');
ok(bd.answers[1].s1 === 2 && bd.answers[1].s2b === 1 && bd.answers[1].g === 2 && bd.answers[1].reason === "'=1+1", '1ばんの えらんだ もの');
ok(bd.answers[2].g === 3 && bd.answers[2].reason === 'けんかに なりたく ない から', 'えらびなおすと、あとの ものに なる');
ok(ctx.setPhase(PIN, 4).phase === 4 && ctx.poll(1, 'dev1').phase === 4 && ctx.setPhase(PIN, 9).phase === 4 && ctx.setPhase(PIN, -1).phase === 4, 'だんかいを 進めると 子どもに つたわる（はんいの そとは 変えない）');
{
  const b1 = ctx.setPhase(PIN, 2, 'b', 0);
  ok(b1.phase === 2 && b1.br === 'b' && ctx.poll(1, 'dev1').br === 'b', 'みんなで 進む 話（br）が 子どもに つたわる');
  const b2 = ctx.setPhase(PIN, 3, '', 2);
  ok(b2.phase === 3 && b2.br === 'b' && b2.en === 2 && ctx.poll(1, 'dev1').en === 2, 'おわり（en）が つたわる。br は 空なら 今の まま');
  const b3 = ctx.setPhase(PIN, 3, 'x', 7);
  ok(b3.br === 'b' && b3.en === 2, 'おかしな br・en は 変えない');
  ok(ctx.setPhase(PIN, 6).phase === 6 && ctx.setPhase(PIN, 7).phase === 6, 'だんかいは 6（おしまい）まで');
  ctx.setPhase(PIN, 4);
}
ok(ctx.hideCard(PIN, 2, true).hidden.join() === '2' && ctx.hideCard(PIN, 2, false).hidden.length === 0, '理由を かくす・出す');
ok(ctx.releaseNumber(PIN, 5).taken.indexOf(5) < 0 && ctx.poll(5, 'dev5').mine === false && ctx.claim(5, 'devNew').ok === true, '番号を あけると、ほかの 端末が とれる');

// 5. 先生用画面
const td = ctx.getTeacherData(PIN);
ok(td.ok && td.isDefaultPin && td.lessons.length === 1 && td.lessons[0].list.length === 23 && td.lessons[0].list[0].num === 1, '先生用：じゅぎょうごとに 番号の 順');
ok(sheets['まとめ'].data[0][0] === 'じゅぎょう' && sheets['まとめ'].data[1][1] === '1' && sheets['まとめ'].data[1][3] === 'とめる', 'まとめシート：番号ごとに 1行');
ok(ctx.saveSettings(PIN, { n: 8, font: 1.15, sound: false, newPin: '0420' }).ok && ctx.getTeacherData('0420').settings.n === 8 && ctx.getTeacherData('0420').settings.sound === false && ctx.getTeacherData(PIN).ok === false, '設定と 暗証番号を 変えられる（先頭の 0 も のこる）');
ok(ctx.getTeacherData('0420').settings.kiku === true && ctx.saveSettings('0420', { kiku: false }).ok && ctx.getInitData().settings.kiku === false && ctx.saveSettings('0420', { kiku: true }).ok && ctx.getInitData().settings.kiku === true, '「おはなしを きく」ボタンを かくす・だす');
ctx.saveSettings('0420', { n: 99, newPin: '12' });
ok(ctx.getTeacherData('0420').settings.n === 8, 'にんずうは 1〜40 だけ／4けたで ない 暗証番号は 変えない');
ok(ctx.getLogRows('0420').rows.length === sheets['きろく'].getLastRow(), 'CSV 用の 行');

// 6. あたらしい じゅぎょう・記録を 消す
ctx.Utilities.formatDate = () => '20990101-000000'; // つぎの じゅぎょうの しるし（まねの 時計は 進まないので）
const nl = ctx.newLesson('0420');
ok(nl.sid !== sid && nl.phase === 0 && nl.taken.length === 0 && Object.keys(nl.answers).length === 0, 'あたらしい じゅぎょう：番号と モニターが 空に なる');
ok(ctx.poll(1, 'dev1').mine === false && ctx.getTeacherData('0420').lessons.length >= 1, '前の 端末は 番号から。記録は のこる');
ok(ctx.clearRecords('0420').ok && sheets['きろく'].getLastRow() === 1 && ctx.getTeacherData('0420').lessons.length === 0, '記録を ぜんぶ 消す（見出しは のこる）');

console.log(bad ? '\n✖ ' + bad + 'こ しっぱい' : '\n✔ ぜんぶ とおりました');
process.exit(bad ? 1 : 0);
