/**
 * ペータせんせいの おはなし えほんやさん（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：名簿・きろく・まとめ・せってい（なければ自動で作ります）
 */

const SHEET = { ROSTER: '名簿', LOG: 'きろく', SUM: 'まとめ', SET: 'せってい' };
const LOG_HEADER = ['日時', 'なまえ', 'おはなし', 'ばめん', 'しえん', 'まちがい', 'ヒント', 'まちがえた ことば', 'つなぎことば', 'かいた ぶん', 'びょう', 'ID'];
const DEFAULT_PIN = '1234';
const APP_ID = 'ehonya';
// 「せってい」シートの項目（アプリの設定名 と 見出し）
const SETTING_ROWS = [
  ['rate', 'よみあげの はやさ', '0.8', '1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['sup', 'かく ときの しえん', '1', '1（ことばカードを えらぶ）・2（かきだしが ある）・3（ぜんぶ じぶんで かく）。子どもごとの 設定が 先です'],
  ['inp', 'もじの 入れかた', '1', '1（がめんの 50音ボード）・2（キーボード）・3（てがき）。子どもごとの 設定が 先です'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
  ['only', 'つくる おはなし', '', '先生用画面の「おはなしを えらぶ」で 決めます。空は ぜんぶ。s41,s42 のように 入ります（子どもごとの 設定が 先です）'],
];
const ONOFF = { sound: ['ならす', 'ならさない'] };

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ペータせんせいの おはなし えほんやさん')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('えほんやさん')
    .addItem('シートを準備する', 'setup')
    .addItem('まとめを更新する', 'updateSummary')
    .addToUi();
}

function setup() {
  ensureSheets_();
  SpreadsheetApp.getActiveSpreadsheet().toast('シートの準備ができました。「名簿」シートに子どもの名前を入れてください。');
}

function updateSummary() {
  writeSummary_(aggregate_(readLog_()), rosterNames_());
  SpreadsheetApp.getActiveSpreadsheet().toast('まとめを更新しました。');
}

// ---------------------------------------------------------------------
// シートの準備
// ---------------------------------------------------------------------
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function ensureSheets_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEET.ROSTER);
  if (!sh) {
    sh = ss.insertSheet(SHEET.ROSTER, 0);
    sh.getRange('A:B').setNumberFormat('@');
    sh.getRange(1, 1, 1, 2).setValues([['なまえ（ひらがな）', 'しんちょく（自動で記録します。さわらないでください）']])
      .setFontWeight('bold').setBackground('#fde68a');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
    sh.setColumnWidth(2, 420);
  }
  sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG);
    // 文字の まま 入るように（「3-1」が 日づけに なったり、先頭の 0 が 消えたり しないように）
    sh.getRange('B:E').setNumberFormat('@');
    sh.getRange('H:J').setNumberFormat('@');
    sh.getRange('L:L').setNumberFormat('@');
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#fef3c7');
    sh.setFrozenRows(1);
    sh.setColumnWidth(10, 520);
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「えほんやさん → まとめを更新する」で作られます。');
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
  const sup = Number(get('sup')), inp = Number(get('inp'));
  const s = {
    rate: Number(get('rate')) || 0.8,
    font: Number(get('font')) || 1,
    sup: [1, 2, 3].indexOf(sup) >= 0 ? sup : 1,
    inp: [1, 2, 3].indexOf(inp) >= 0 ? inp : 1,
  };
  Object.keys(ONOFF).forEach(function (k) { s[k] = get(k) !== ONOFF[k][1]; });
  s.only = cleanOnly_(get('only'));
  return s;
}

// 「つくる おはなし」：s41,s42 の 形だけを のこす（ほかの 文字は すてる）
function cleanOnly_(v) {
  const seen = {};
  return String(v || '').split(',').map(function (x) { return x.trim(); })
    .filter(function (x) { if (!/^s\d\d$/.test(x) || seen[x]) return false; seen[x] = true; return true; }).join(',');
}

function setSetting_(label, value) {
  const sh = ss_().getSheetByName(SHEET.SET);
  const values = sh.getDataRange().getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === label) { sh.getRange(i + 1, 2).setValue(String(value)); return; }
  }
  sh.appendRow([label, String(value), '']);
}

function rosterValues_() {
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues();
}

function rosterNames_() {
  return rosterValues_().map(function (r) { return String(r[0]).trim(); }).filter(String);
}

function findRosterRow_(name) {
  const values = rosterValues_();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === name) return i + 2;
  }
  return -1;
}

function checkPin_(pin) {
  const s = settingsMap_();
  return String(pin) === String(s['暗証番号'] || DEFAULT_PIN);
}

function parseProgress_(s) {
  try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; }
}

// ---------------------------------------------------------------------
// アプリから呼ばれる関数
// ---------------------------------------------------------------------
function getInitData() {
  ensureSheets_();
  return { students: rosterNames_(), settings: appSettings_() };
}

function getStudent(name) {
  const row = findRosterRow_(name);
  if (row < 0) throw new Error('名簿に「' + name + '」が見つかりません');
  return String(ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2).getValue() || '');
}

// 記録と しんちょくを うけとる（同じ記録は 二重に 書かない）
function saveResult(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureSheets_();
    const name = String(payload.name || '').trim();
    const row = findRosterRow_(name);
    if (row < 0) return { ok: false, reason: 'no-student' };
    if (payload.progress) {
      const cell = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2);
      const old = parseProgress_(cell.getValue());
      const neu = parseProgress_(payload.progress);
      // 先生が変えた フラグは のこす。古い 端末の しんちょくでは 上書きしない
      if (!old.t || (neu.t || 0) >= old.t) {
        if (old.flagT && old.flagT > (neu.t || 0)) copyFlags_(neu, old);
        cell.setValue(JSON.stringify(neu));
      }
    }
    const recs = payload.records || [];
    if (recs.length) {
      const log = ss_().getSheetByName(SHEET.LOG);
      const last = log.getLastRow();
      const known = {};
      if (last >= 2) {
        const from = Math.max(2, last - 3000);
        log.getRange(from, LOG_HEADER.length, last - from + 1, 1).getValues().forEach(function (r) { known[String(r[0])] = true; });
      }
      const rows = recs.filter(function (r) { return r.id && !known[r.id]; }).map(function (r) {
        return [new Date(r.time || payload.time || Date.now()), name, String(r.story || ''), String(r.scene || ''), String(r.sup || ''),
          Number(r.miss) || 0, Number(r.hint) || 0, String(r.words || ''), String(r.tg || ''), String(r.text || '').slice(0, 400), Number(r.secs) || 0, String(r.id)].map(safe_);
      });
      if (rows.length) {
        const rg = log.getRange(last + 1, 1, rows.length, LOG_HEADER.length);
        log.getRange(last + 1, 2, rows.length, 4).setNumberFormat('@');
        log.getRange(last + 1, 8, rows.length, 3).setNumberFormat('@');
        log.getRange(last + 1, 12, rows.length, 1).setNumberFormat('@');
        rg.setValues(rows);
      }
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function getTeacherData(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const roster = rosterValues_().filter(function (r) { return String(r[0]).trim(); });
  const agg = aggregate_(readLog_());
  writeSummary_(agg, roster.map(function (r) { return String(r[0]).trim(); }));
  return {
    ok: true,
    isDefaultPin: String(pin) === DEFAULT_PIN,
    settings: appSettings_(),
    students: roster.map(function (r) {
      const n = String(r[0]).trim();
      return { name: n, progress: String(r[1] || ''), stories: agg[n] || {} };
    }),
  };
}

function updateProgress_(name, fn) {
  const row = findRosterRow_(name);
  if (row < 0) return { ok: false };
  const cell = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2);
  const p = parseProgress_(cell.getValue());
  fn(p);
  p.t = Date.now();
  const json = JSON.stringify(p);
  cell.setValue(json);
  return { ok: true, progress: json };
}

// 先生が ひとりずつ きめる もの
//   sup：かく ときの しえん（1・2・3。0 は クラスと同じ）
//   inp：もじの 入れかた（1 ボード・2 キーボード・3 てがき。0 は クラスと同じ）
//   openTo：ひらく たな（0 じゅんばんに・3 は 3まいの たな まで・4 は 4まいの たな まで・9 は ぜんぶ）
//   only：つくる おはなし（s41,s42 の 形。空は クラスと同じ）
const FLAGS = ['sup', 'inp', 'openTo', 'only'];
function copyFlags_(to, from) {
  to.sup = Number(from.sup) || 0;
  to.inp = Number(from.inp) || 0;
  to.openTo = Number(from.openTo) || 0;
  to.only = cleanOnly_(from.only);
  to.flagT = from.flagT;
  return to;
}

function setFlag(pin, name, key, value) {
  if (!checkPin_(pin)) return { ok: false };
  if (FLAGS.indexOf(key) < 0) return { ok: false };
  const n = Number(value) || 0;
  const allowed = { sup: [0, 1, 2, 3], inp: [0, 1, 2, 3], openTo: [0, 3, 4, 9] }[key];
  return updateProgress_(name, function (p) {
    p[key] = key === 'only' ? cleanOnly_(value) : allowed.indexOf(n) >= 0 ? n : 0;
    p.flagT = Date.now();
  });
}

function saveSettings(pin, s) {
  if (!checkPin_(pin)) return { ok: false };
  SETTING_ROWS.forEach(function (r) {
    if (s[r[0]] === undefined) return;
    let v = s[r[0]];
    if (ONOFF[r[0]]) v = v ? ONOFF[r[0]][0] : ONOFF[r[0]][1];
    if (r[0] === 'only') v = cleanOnly_(v);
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

function getBackup(pin) {
  if (!checkPin_(pin)) return { ok: false };
  return { ok: true, data: { app: APP_ID, time: new Date().toISOString(), roster: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) { return [String(r[0]).trim(), String(r[1] || '')]; }), settings: appSettings_() } };
}

function restoreBackup(pin, data) {
  if (!checkPin_(pin)) return { ok: false };
  if (!data || data.app !== APP_ID) return { ok: false };
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  (data.roster || []).forEach(function (r) {
    const name = String(r[0] || '').trim();
    if (!name) return;
    let row = findRosterRow_(name);
    if (row < 0) { sh.appendRow([safe_(name), '']); row = sh.getLastRow(); }
    sh.getRange(row, 2).setValue(String(r[1] || ''));
  });
  return { ok: true };
}

// 記録を消す（name が空なら全員）。ひとりずつの 設定は のこす。
// しんちょくは 空に せず「今 消した」時こくを 入れる（子どもの たんまつに のこった 古い しんちょくで もどらないように）
function clearRecords(pin, name) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const log = ss_().getSheetByName(SHEET.LOG);
    const last = log.getLastRow();
    if (last >= 2) {
      if (!name) log.getRange(2, 1, last - 1, LOG_HEADER.length).clearContent();
      else {
        const keep = log.getRange(2, 1, last - 1, LOG_HEADER.length).getValues().filter(function (r) { return String(r[1]).trim() !== name; });
        log.getRange(2, 1, last - 1, LOG_HEADER.length).clearContent();
        if (keep.length) log.getRange(2, 1, keep.length, LOG_HEADER.length).setValues(keep);
      }
    }
    const sh = ss_().getSheetByName(SHEET.ROSTER);
    rosterValues_().forEach(function (r, i) {
      if (!String(r[0]).trim() || (name && String(r[0]).trim() !== name)) return;
      const old = parseProgress_(r[1]), now = Date.now();
      old.flagT = now;
      sh.getRange(i + 2, 2).setValue(JSON.stringify(copyFlags_({ t: now }, old)));
    });
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------
// 集計
// ---------------------------------------------------------------------
function readLog_() {
  const sh = ss_().getSheetByName(SHEET.LOG);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, LOG_HEADER.length).getValues().filter(function (r) { return String(r[1]).trim(); });
}

// 子ども → おはなし → { n: やった かいすう, last: さいごの 日, order: [ならべ まちがい, ヒント], card: カードの まちがい, words: {ことば: かず}, sup, texts: {ばめん: さいごに かいた ぶん} }
function aggregate_(rows) {
  const tz = Session.getScriptTimeZone();
  const out = {};
  rows.forEach(function (r) {
    const name = String(r[1]).trim(), story = String(r[2]).trim(), scene = String(r[3]).trim();
    if (!name || !story) return;
    const st = out[name] || (out[name] = {});
    const g = st[story] || (st[story] = { n: 0, last: '', order: [0, 0], card: 0, words: {}, sup: '', texts: {}, tg: {} });
    const day = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy/MM/dd') : String(r[0]).slice(0, 10);
    if (day > g.last) g.last = day;
    if (scene === 'ならべ') { g.n++; g.order[0] += Number(r[5]) || 0; g.order[1] += Number(r[6]) || 0; return; }
    g.card += Number(r[5]) || 0;
    g.sup = String(r[4] || '');
    String(r[7] || '').split('・').forEach(function (w) { if (w) g.words[w] = (g.words[w] || 0) + 1; });
    g.texts[scene] = String(r[9] || '');
    g.tg[scene] = String(r[8] || '');
  });
  return out;
}

function top_(m, n) {
  return Object.keys(m || {}).sort(function (a, b) { return m[b] - m[a]; }).slice(0, n)
    .map(function (k) { return k + '（' + m[k] + '）'; }).join('・');
}

// 「まとめ」シート：子どもごと・おはなしごと
function writeSummary_(agg, names) {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  sh.getRange('A:I').setNumberFormat('@');
  const header = ['なまえ', 'おはなし', 'やった かいすう', 'ならべる ときの まちがい', 'ならべる ときの ヒント', 'ことばカードの まちがい', 'まちがえた ことば', 'しえん', 'さいごに かいた ぶん'];
  const out = [header];
  names.forEach(function (n) {
    const st = agg[n];
    if (!st) return;
    Object.keys(st).sort().forEach(function (story) {
      const g = st[story];
      const text = Object.keys(g.texts).sort().map(function (k) { return '(' + k + ') ' + g.texts[k]; }).join('\n');
      out.push([n, story, String(g.n), String(g.order[0]), String(g.order[1]), String(g.card), top_(g.words, 6), g.sup, text].map(safe_));
    });
  });
  sh.getRange(1, 1, out.length, header.length).setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#fde68a');
  sh.setFrozenRows(1);
  sh.setColumnWidth(9, 620);
  sh.getRange(1, 9, out.length, 1).setWrap(true);
  sh.getRange(out.length + 2, 1).setValue('※ おはなしの ばんごうは「まいすう-ばんごう」です（4-1 は 4まいの 1つめ）。　更新：' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
