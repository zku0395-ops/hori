/**
 * もりの どうとくきょうしつ（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：きろく・まとめ・せってい（なければ自動で作ります）
 * 子どもの名前は あつかいません。番号（数字）だけを 記録します。
 */

const SHEET = { LOG: 'きろく', SUM: 'まとめ', SET: 'せってい' };
const LOG_HEADER = ['日時', 'じゅぎょう', 'ばんごう', 'ばめん', 'えらんだ もの', 'りゆうの 入れかた', 'りゆう', 'コード', 'ID'];
const DEFAULT_PIN = '1234';
const APP_ID = 'doutoku';
const STATE_KEY = 'STATE';
const MAX_PHASE = 6;
// 「せってい」シートの項目（アプリの設定名 と 見出し）
const SETTING_ROWS = [
  ['n', 'にんずう', '23', '番号のボタンの数（1〜40）'],
  ['rate', 'よみあげの はやさ', '0.8', '音声ファイルが ないときの 読み上げ。1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
  ['kiku', 'おはなしを きく ボタン', 'だす', 'だす／かくす（子どもの 画面の「おはなしを きく」ボタン。モニターには いつも 出ます）'],
];
const ONOFF = { sound: ['ならす', 'ならさない'], kiku: ['だす', 'かくす'] };
// 場面と 選ぶもの（シートに 書く ことば）。アプリの 画面と 同じ 順番です。
const STEPS = {
  s1: { name: 'どうぶつ①', c: ['いっしょに とる', '「だめだよ」と 言う'] },
  s2a: { name: 'どうぶつ②（とった とき）', c: ['あやまる', 'だまって いる'] },
  s2b: { name: 'どうぶつ②（ことわった とき）', c: ['とめる', '見ない ふりを する'] },
  g: { name: 'がっこう（そうじ）', c: ['いっしょに あそぶ', '「そうじ しようよ」と こえを かける', 'なにも 言わないで、じぶんは そうじを つづける'] },
};
const HOWS = ['', 'れい', 'じぶんで'];

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('もりの どうとくきょうしつ')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('どうとくきょうしつ')
    .addItem('シートを準備する', 'setup')
    .addItem('まとめを更新する', 'updateSummary')
    .addToUi();
}

function setup() {
  ensureSheets_();
  SpreadsheetApp.getActiveSpreadsheet().toast('シートの準備ができました。');
}

function updateSummary() {
  writeSummary_(aggregate_(readLog_()));
  SpreadsheetApp.getActiveSpreadsheet().toast('まとめを更新しました。');
}

// ---------------------------------------------------------------------
// シートの準備
// ---------------------------------------------------------------------
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function ensureSheets_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG, 0);
    // 文字の まま 入るように（先頭の 0 が 消えたり、日づけに なったり しないように）
    sh.getRange('B:I').setNumberFormat('@');
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#dcfce7');
    sh.setFrozenRows(1);
    sh.setColumnWidth(4, 200);
    sh.setColumnWidth(5, 320);
    sh.setColumnWidth(7, 420);
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「どうとくきょうしつ → まとめを更新する」で作られます。');
  }
  sh = ss.getSheetByName(SHEET.SET);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SET);
    sh.getRange('B:B').setNumberFormat('@'); // 暗証番号の先頭の0が消えないように文字列にする
    const rows = [['こうもく', 'あたい', 'せつめい'], ['暗証番号', DEFAULT_PIN, '先生用画面に入るための4けたの数字']]
      .concat(SETTING_ROWS.map(function (r) { return [r[1], r[2], r[3]]; }));
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#ede9fe');
    sh.setColumnWidth(1, 220);
    sh.setColumnWidth(3, 520);
  }
}

// 受け取った文字列が 式として うごかないように する（先頭が = + - @ のとき）
function safe_(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function settingsMap_() {
  const sh = ss_().getSheetByName(SHEET.SET);
  const values = sh.getDataRange().getDisplayValues();
  const map = {};
  values.forEach(function (r) { if (r[0]) map[String(r[0]).trim()] = String(r[1]).trim(); });
  return map;
}

function appSettings_() {
  const m = settingsMap_();
  const get = function (key) {
    const row = SETTING_ROWS.filter(function (r) { return r[0] === key; })[0];
    const v = m[row[1]];
    return v === undefined || v === '' ? row[2] : v;
  };
  const n = Math.round(Number(get('n')));
  const s = {
    n: n >= 1 && n <= 40 ? n : 23,
    rate: Number(get('rate')) || 0.8,
    font: Number(get('font')) || 1,
  };
  Object.keys(ONOFF).forEach(function (k) { s[k] = get(k) !== ONOFF[k][1]; });
  return s;
}

function setSetting_(label, value) {
  const sh = ss_().getSheetByName(SHEET.SET);
  const values = sh.getDataRange().getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === label) { sh.getRange(i + 1, 2).setValue(String(value)); return; }
  }
  sh.appendRow([label, String(value), '']);
}

function checkPin_(pin) {
  const s = settingsMap_();
  return String(pin) === String(s['暗証番号'] || DEFAULT_PIN);
}

// ---------------------------------------------------------------------
// じゅぎょうの ようす（どこまで 進んだか・だれが どの番号か）
//   スクリプトのプロパティに 入れます。子どもの 端末が 何回も 読むので、シートは 読みません。
//   sid：じゅぎょうの しるし（日時）／phase：0 ばんごう・1 どうぶつ①・2 どうぶつ②・3 おわり・4 こんな とき・5 がっこう・6 おしまい
//   br：みんなで 進む 話（'a' とった とき・'b' ことわった とき）／en：みんなで 読む おわり（1・2）。先生が モニターで えらぶ
//   claims：{ 番号: 端末の しるし }／hidden：{ 番号: 1 }（モニターで 理由を かくす）
// ---------------------------------------------------------------------
function newState_() {
  return { sid: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss'), phase: 0, br: '', en: 0, claims: {}, hidden: {} };
}

function state_() {
  let s = null;
  try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty(STATE_KEY) || 'null'); } catch (e) {}
  if (!s || !s.sid) { s = newState_(); saveState_(s); }
  if (!s.claims) s.claims = {};
  if (!s.hidden) s.hidden = {};
  return s;
}

function saveState_(s) {
  PropertiesService.getScriptProperties().setProperty(STATE_KEY, JSON.stringify(s));
}

function pub_(s, num, dev) {
  return {
    sid: s.sid, phase: s.phase, br: s.br || '', en: s.en || 0,
    taken: Object.keys(s.claims).map(Number),
    forNum: num || 0,
    mine: !!num && s.claims[num] === dev,
  };
}

function num_(v) {
  const n = Math.round(Number(v));
  return n >= 1 && n <= 40 ? n : 0;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------------
// 子どもの 画面から 呼ばれる 関数
// ---------------------------------------------------------------------
function getInitData() {
  ensureSheets_();
  return { settings: appSettings_(), state: pub_(state_(), 0, '') };
}

// 今の ようすを きく（数秒ごとに 呼ばれます）
function poll(num, dev) {
  return pub_(state_(), num_(num), String(dev || ''));
}

// 番号を とる（ほかの 端末が 使っている 番号は とれない）
function claim(num, dev) {
  num = num_(num);
  dev = String(dev || '').slice(0, 40);
  if (!num || !dev) return { ok: false };
  const max = appSettings_().n;
  return withLock_(function () {
    const s = state_();
    if (num > max) return Object.assign({ ok: false }, pub_(s, 0, dev));
    if (s.claims[num] && s.claims[num] !== dev) return Object.assign({ ok: false }, pub_(s, 0, dev));
    Object.keys(s.claims).forEach(function (k) { if (s.claims[k] === dev) delete s.claims[k]; });
    s.claims[num] = dev;
    saveState_(s);
    return Object.assign({ ok: true }, pub_(s, num, dev));
  });
}

// 選んだもの と 理由を うけとる（同じ記録は 二重に 書かない）
function saveAnswer(payload) {
  payload = payload || {};
  const num = num_(payload.num);
  const sid = String(payload.sid || '').slice(0, 20);
  if (!num || !sid) return { ok: false };
  return withLock_(function () {
    ensureSheets_();
    const log = ss_().getSheetByName(SHEET.LOG);
    const last = log.getLastRow();
    const known = {};
    if (last >= 2) {
      const from = Math.max(2, last - 3000);
      log.getRange(from, LOG_HEADER.length, last - from + 1, 1).getValues().forEach(function (r) { known[String(r[0])] = true; });
    }
    const rows = [];
    (payload.records || []).forEach(function (r) {
      const st = STEPS[r.step], c = Math.round(Number(r.choice));
      if (!st || !r.id || known[r.id] || !(c >= 1 && c <= st.c.length)) return;
      known[r.id] = true;
      const how = HOWS.indexOf(String(r.how || '')) >= 0 ? String(r.how || '') : '';
      rows.push([new Date(Number(r.time) || Date.now()), sid, String(num), st.name, st.c[c - 1], how,
        String(r.reason || '').slice(0, 80), r.step + ':' + c, String(r.id).slice(0, 60)].map(safe_));
    });
    if (rows.length) {
      log.getRange(last + 1, 2, rows.length, LOG_HEADER.length - 1).setNumberFormat('@');
      log.getRange(last + 1, 1, rows.length, LOG_HEADER.length).setValues(rows);
    }
    return { ok: true };
  });
}

// ---------------------------------------------------------------------
// 先生（モニター・先生用画面）から 呼ばれる 関数
// ---------------------------------------------------------------------
function readLog_() {
  const sh = ss_().getSheetByName(SHEET.LOG);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, LOG_HEADER.length).getValues().filter(function (r) { return String(r[1]).trim(); });
}

// じゅぎょう → 番号 → { s1, s2a, s2b, g, how, reason }（あとから 送った ものが 勝つ）
function aggregate_(rows) {
  const out = {};
  rows.forEach(function (r) {
    const sid = String(r[1]).trim(), num = num_(r[2]), code = String(r[7]).split(':');
    if (!sid || !num || !STEPS[code[0]]) return;
    const les = out[sid] || (out[sid] = {});
    const a = les[num] || (les[num] = { num: num });
    a[code[0]] = Number(code[1]) || 0;
    if (code[0] === 'g') { a.how = String(r[5] || ''); a.reason = String(r[6] || ''); }
  });
  return out;
}

function board_(s) {
  const sh = ss_().getSheetByName(SHEET.LOG);
  const last = sh.getLastRow();
  let rows = [];
  if (last >= 2) {
    const from = Math.max(2, last - 800);
    rows = sh.getRange(from, 1, last - from + 1, LOG_HEADER.length).getValues();
  }
  return {
    ok: true, sid: s.sid, phase: s.phase, br: s.br || '', en: s.en || 0, n: appSettings_().n,
    taken: Object.keys(s.claims).map(Number),
    hidden: Object.keys(s.hidden).map(Number),
    answers: aggregate_(rows)[s.sid] || {},
  };
}

function getBoard(pin) {
  if (!checkPin_(pin)) return { ok: false };
  return board_(state_());
}

function change_(pin, fn) {
  if (!checkPin_(pin)) return { ok: false };
  return withLock_(function () {
    let s = state_();
    s = fn(s) || s;
    saveState_(s);
    return board_(s);
  });
}

// 段階を 進める。br（'a'・'b'）と en（1・2）は、みんなで 進む 話と おわり。空の ときは 今の ままに する
function setPhase(pin, phase, br, en) {
  const p = Math.round(Number(phase)), e = Math.round(Number(en));
  return change_(pin, function (s) {
    if (p >= 0 && p <= MAX_PHASE) s.phase = p;
    if (br === 'a' || br === 'b') s.br = br;
    if (e === 1 || e === 2) s.en = e;
  });
}

// あたらしい じゅぎょうを はじめる（番号と モニターが 空に なる。記録は のこる）
function newLesson(pin) {
  return change_(pin, function () { return newState_(); });
}

function releaseNumber(pin, num) {
  return change_(pin, function (s) { delete s.claims[num_(num)]; });
}

function hideCard(pin, num, flag) {
  return change_(pin, function (s) { if (flag) s.hidden[num_(num)] = 1; else delete s.hidden[num_(num)]; });
}

function lessons_(agg) {
  return Object.keys(agg).sort().reverse().map(function (sid) {
    return { sid: sid, list: Object.keys(agg[sid]).map(Number).sort(function (a, b) { return a - b; }).map(function (n) { return agg[sid][n]; }) };
  });
}

function getTeacherData(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const agg = aggregate_(readLog_());
  writeSummary_(agg);
  return { ok: true, isDefaultPin: String(pin) === DEFAULT_PIN, settings: appSettings_(), lessons: lessons_(agg) };
}

function saveSettings(pin, s) {
  if (!checkPin_(pin)) return { ok: false };
  SETTING_ROWS.forEach(function (r) {
    if (s[r[0]] === undefined) return;
    let v = s[r[0]];
    if (ONOFF[r[0]]) v = v ? ONOFF[r[0]][0] : ONOFF[r[0]][1];
    if (r[0] === 'n') { v = Math.round(Number(v)); if (!(v >= 1 && v <= 40)) return; }
    setSetting_(r[1], v);
  });
  if (s.newPin && /^\d{4}$/.test(String(s.newPin))) setSetting_('暗証番号', String(s.newPin));
  return { ok: true };
}

function getLogRows(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const tz = Session.getScriptTimeZone();
  const rows = readLog_().map(function (r) {
    return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy/MM/dd HH:mm') : v; });
  });
  return { ok: true, rows: [LOG_HEADER].concat(rows) };
}

// 記録を ぜんぶ 消す（じゅぎょうも あたらしく する）
function clearRecords(pin) {
  if (!checkPin_(pin)) return { ok: false };
  return withLock_(function () {
    const log = ss_().getSheetByName(SHEET.LOG);
    const last = log.getLastRow();
    if (last >= 2) log.getRange(2, 1, last - 1, LOG_HEADER.length).clearContent();
    saveState_(newState_());
    return { ok: true };
  });
}

// 「まとめ」シート：じゅぎょうごと・番号ごとに 1行
function writeSummary_(agg) {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  sh.getRange('A:G').setNumberFormat('@');
  const header = ['じゅぎょう', 'ばんごう', 'どうぶつ①', 'どうぶつ②', 'がっこう（そうじ）', 'りゆうの 入れかた', 'りゆう'];
  const out = [header];
  const pick = function (key, v) { return v ? STEPS[key].c[v - 1] || '' : ''; };
  lessons_(agg).forEach(function (les) {
    les.list.forEach(function (a) {
      out.push([les.sid, String(a.num), pick('s1', a.s1), [pick('s2a', a.s2a), pick('s2b', a.s2b)].filter(String).join(' ／ '), pick('g', a.g), a.how || '', a.reason || ''].map(safe_));
    });
  });
  sh.getRange(1, 1, out.length, header.length).setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#dcfce7');
  sh.setFrozenRows(1);
  sh.setColumnWidth(5, 320);
  sh.setColumnWidth(7, 420);
  sh.getRange(out.length + 2, 1).setValue('※ 名前は 記録しません。番号と 子どもの 対応は、先生の 手元で 管理してください。　更新：' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
