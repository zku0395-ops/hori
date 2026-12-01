/**
 * ホネホネかんちょうの すきすき はくぶつかん（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：名簿・きろく・てんじ・まとめ・せってい（なければ自動で作ります）
 */

const SHEET = { ROSTER: '名簿', LOG: 'きろく', EX: 'てんじ', SUM: 'まとめ', SET: 'せってい' };
const LOG_HEADER = ['日時', 'なまえ', 'ステージ', 'へや', 'すきな もの', 'くらべた もの', 'ぶん 1', 'ぶん 2', 'かきかた', 'けっか', 'まちがい', 'ヒント', 'まちがいの しゅるい', 'えらんだ カード', 'びょう', 'ID'];
// 「てんじ」：みんなで 見る さくひん。「データ」は アプリが つかう（もの の id・てがきの 線 など）
const EX_HEADER = ['日時', 'なまえ', 'へや', 'すきな もの', 'くらべた もの', 'ぶん 1', 'ぶん 2', 'かきかた', 'はくしゅ', 'データ', 'ID'];
const DEFAULT_PIN = '1234';
const SETTING_ROWS = [
  ['rate', 'よみあげの はやさ', '0.8', '1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['color', 'カードの いろわけ', 'あり', 'あり／なし（なし でも、ヒント②で 色が つきます）'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
  ['showName', 'モニターに なまえを だす', 'だす', 'だす／ださない'],
];
const ONOFF = { color: ['あり', 'なし'], sound: ['ならす', 'ならさない'], showName: ['だす', 'ださない'] };
// 先生が 変える フラグ（全部開く・はってん・つかってよい かきかた）
const FLAGS = ['unlockAll', 'hatten', 'mKana', 'mRoma', 'mHand', 'mCard'];
const WRITE_STAGES = ['3', '4', 'h1'];
const MAX_CELL = 48000; // 1つの ますに 入る 文字の かず（5万）より 少なく する

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ホネホネかんちょうの すきすき はくぶつかん')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('すきすき はくぶつかん')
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
    sh.getRange(1, 1, 1, 2).setValues([['なまえ（ひらがな）', 'しんちょく（自動で記録します。さわらないでください）']])
      .setFontWeight('bold').setBackground('#fde68a');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
    sh.setColumnWidth(2, 420);
  }
  sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG);
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#fef3c7');
    sh.setFrozenRows(1);
  }
  sh = ss.getSheetByName(SHEET.EX);
  if (!sh) {
    sh = ss.insertSheet(SHEET.EX);
    sh.getRange(1, 1, 1, EX_HEADER.length).setValues([EX_HEADER]).setFontWeight('bold').setBackground('#e0e7ff');
    sh.setFrozenRows(1);
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「すきすき はくぶつかん → まとめを更新する」で作られます。');
  }
  sh = ss.getSheetByName(SHEET.SET);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SET);
    sh.getRange('B:B').setNumberFormat('@'); // 暗証番号の先頭の0が消えないように文字列にする
    const rows = [['こうもく', 'あたい', 'せつめい'], ['暗証番号', DEFAULT_PIN, '先生用画面に入るための4けたの数字']]
      .concat(SETTING_ROWS.map(function (r) { return [r[1], r[2], r[3]]; }));
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#e0e7ff');
    sh.setColumnWidth(1, 260);
    sh.setColumnWidth(3, 460);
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
  const s = { rate: Number(get('rate')) || 0.8, font: Number(get('font')) || 1 };
  Object.keys(ONOFF).forEach(function (k) { s[k] = get(k) === ONOFF[k][0]; });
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

function fmt_(v) {
  return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm') : String(v);
}

// ID の 列を 見て、もう ある ID を しらべる
function knownIds_(sh, col) {
  const last = sh.getLastRow();
  const known = {};
  if (last >= 2) {
    const from = Math.max(2, last - 3000);
    sh.getRange(from, col, last - from + 1, 1).getValues().forEach(function (r) { known[String(r[0])] = true; });
  }
  return known;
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

// 記録・さくひん（てんじ）・しんちょくを うけとる（同じ記録は 二重に 書かない）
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
        if (old.flagT && old.flagT > (neu.flagT || 0)) {
          FLAGS.forEach(function (k) { if (old[k] !== undefined) neu[k] = !!old[k]; });
          neu.flagT = old.flagT;
        }
        cell.setValue(JSON.stringify(neu));
      }
    }
    const recs = payload.records || [];
    if (recs.length) {
      const t = new Date(payload.time || Date.now());
      const log = ss_().getSheetByName(SHEET.LOG);
      const known = knownIds_(log, LOG_HEADER.length);
      const rows = recs.filter(function (r) { return r.id && !known[r.id]; }).map(function (r) {
        return [t, name, String(r.stage), r.room || '', r.fav || '', r.other || '', r.s1 || '', r.s2 || '', r.how || '', r.result || '',
          Number(r.miss) || 0, Number(r.hint) || 0, r.types || '', r.picks || '', Number(r.secs) || 0, r.id].map(safe_);
      });
      if (rows.length) {
        const last = log.getLastRow();
        log.getRange(last + 1, 3, rows.length, 1).setNumberFormat('@'); // 「ステージ」は 文字列の まま
        log.getRange(last + 1, 1, rows.length, LOG_HEADER.length).setValues(rows);
      }
      // さくひん（てんじ）
      const ex = ss_().getSheetByName(SHEET.EX);
      const knownEx = knownIds_(ex, EX_HEADER.length);
      const exRows = recs.filter(function (r) { return r.id && r.ex && !knownEx[r.id]; }).map(function (r) {
        let data = '';
        try { data = JSON.stringify(r.ex); } catch (e) { data = ''; }
        if (data.length > MAX_CELL) { const e2 = JSON.parse(data); e2.hw = ''; data = JSON.stringify(e2); }
        return [t, name, r.room || '', r.fav || '', r.other || '', r.s1 || '', r.s2 || '', r.how || '', 0, data, r.id].map(safe_);
      });
      if (exRows.length) ex.getRange(ex.getLastRow() + 1, 1, exRows.length, EX_HEADER.length).setValues(exRows);
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// さくひん（てんじ）を よむ。name が あれば その子の ぶんだけ。あたらしい じゅん、さいだい 300
function getExhibits(name) {
  ensureSheets_();
  const sh = ss_().getSheetByName(SHEET.EX);
  const last = sh.getLastRow();
  if (last < 2) return { ok: true, rows: [], showName: appSettings_().showName };
  let rows = sh.getRange(2, 1, last - 1, EX_HEADER.length).getValues().filter(function (r) { return String(r[10]); });
  if (name) rows = rows.filter(function (r) { return String(r[1]).trim() === name; });
  rows = rows.slice(-300).reverse().map(function (r) { return r.map(function (v) { return v instanceof Date ? fmt_(v) : v; }); });
  return { ok: true, rows: rows, showName: appSettings_().showName };
}

function findExRow_(id) {
  const sh = ss_().getSheetByName(SHEET.EX);
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, EX_HEADER.length, last - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

// はくしゅ を 1つ ふやす
function clapExhibit(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const row = findExRow_(id);
    if (row < 0) return { ok: false };
    const cell = ss_().getSheetByName(SHEET.EX).getRange(row, 9);
    const n = (Number(cell.getValue()) || 0) + 1;
    cell.setValue(n);
    return { ok: true, clap: n };
  } finally {
    lock.releaseLock();
  }
}

// さくひんを てんじから はずす（先生）。きろくは のこる
function deleteExhibit(pin, id) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const row = findExRow_(id);
    if (row < 0) return { ok: false };
    ss_().getSheetByName(SHEET.EX).deleteRow(row);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function emptyStudent_() {
  return { count: 0, ok: 0, secs: 0, last: '', stages: {}, types: {}, wrong: {}, hows: {}, texts: [] };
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
      const s = agg.students[n] || emptyStudent_();
      s.name = n;
      s.progress = String(r[1] || '');
      return s;
    }),
    classTypes: agg.classTypes,
    classWrong: agg.classWrong,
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

function setFlag(pin, name, key, value) {
  if (!checkPin_(pin)) return { ok: false };
  if (FLAGS.indexOf(key) < 0) return { ok: false };
  return updateProgress_(name, function (p) { p[key] = !!value; p.flagT = Date.now(); });
}

function saveSettings(pin, s) {
  if (!checkPin_(pin)) return { ok: false };
  SETTING_ROWS.forEach(function (r) {
    if (s[r[0]] === undefined) return;
    let v = s[r[0]];
    if (ONOFF[r[0]]) v = v ? ONOFF[r[0]][0] : ONOFF[r[0]][1];
    setSetting_(r[1], v);
  });
  if (s.newPin && /^\d{4}$/.test(String(s.newPin))) setSetting_('暗証番号', String(s.newPin));
  return { ok: true };
}

function getLogRows(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const rows = readLog_().map(function (r) { return r.map(function (v) { return v instanceof Date ? fmt_(v) : v; }); });
  return { ok: true, rows: [LOG_HEADER].concat(rows) };
}

function getBackup(pin) {
  if (!checkPin_(pin)) return { ok: false };
  return { ok: true, data: { app: 'sukihaku', time: new Date().toISOString(), roster: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) { return [String(r[0]).trim(), String(r[1] || '')]; }), settings: appSettings_() } };
}

function restoreBackup(pin, data) {
  if (!checkPin_(pin)) return { ok: false };
  if (!data || data.app !== 'sukihaku') return { ok: false };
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

function keepOthers_(sh, width, name) {
  const last = sh.getLastRow();
  if (last < 2) return;
  const all = sh.getRange(2, 1, last - 1, width);
  const keep = name ? all.getValues().filter(function (r) { return String(r[1]).trim() !== name; }) : [];
  all.clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, width).setValues(keep);
}

// 記録と さくひんを 消す（name が空なら全員）
function clearRecords(pin, name) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    keepOthers_(ss_().getSheetByName(SHEET.LOG), LOG_HEADER.length, name);
    keepOthers_(ss_().getSheetByName(SHEET.EX), EX_HEADER.length, name);
    const sh = ss_().getSheetByName(SHEET.ROSTER);
    rosterValues_().forEach(function (r, i) {
      if (!name || String(r[0]).trim() === name) sh.getRange(i + 2, 2).setValue('');
    });
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------
// 集計（アプリの aggregate と おなじ しくみ）
// ---------------------------------------------------------------------
function readLog_() {
  const sh = ss_().getSheetByName(SHEET.LOG);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, LOG_HEADER.length).getValues().filter(function (r) { return String(r[1]).trim(); });
}

function aggregate_(rows) {
  const students = {}, classTypes = {}, classWrong = {};
  const inc = function (m, k) { m[k] = (m[k] || 0) + 1; };
  rows.forEach(function (r) {
    const name = String(r[1]).trim();
    if (!name) return;
    const s = students[name] || (students[name] = emptyStudent_());
    const when = fmt_(r[0]);
    const day = when.slice(0, 10);
    if (day > s.last) s.last = day;
    const st = String(r[2]), ok = r[9] === '○' ? 1 : 0, item = String(r[4] || '');
    s.count++; s.ok += ok; s.secs += Number(r[14]) || 0;
    const g = s.stages[st] || (s.stages[st] = [0, 0]);
    g[0]++; g[1] += ok;
    if (r[8]) inc(s.hows, String(r[8]));
    String(r[12] || '').split('・').forEach(function (k) { if (k) { inc(s.types, k); inc(classTypes, k); } });
    // あわない カード（「そらを とべる✖」）
    String(r[13] || '').split('・').forEach(function (k) {
      if (k.slice(-1) !== '✖') return;
      const key = item + '：' + k.slice(0, -1);
      inc(s.wrong, key); inc(classWrong, key);
    });
    if (WRITE_STAGES.indexOf(st) >= 0) s.texts.push([when, st, item, String(r[6] || '') + ' ' + String(r[7] || ''), String(r[9] || ''), String(r[8] || '')]);
  });
  Object.keys(students).forEach(function (n) { students[n].texts = students[n].texts.slice(-80).reverse(); });
  return { students: students, classTypes: classTypes, classWrong: classWrong };
}

function top_(m, n) {
  return Object.keys(m || {}).sort(function (a, b) { return m[b] - m[a]; }).slice(0, n)
    .map(function (k) { return k + '（' + m[k] + '）'; }).join('・');
}

const STAGE_NAME = { '1': '① えらぶ', '2': '② りゆうを えらぶ', '3': '③ りゆうを かく', '4': '④ じぶんで 2つ えらぶ', 'h1': 'はってん「〜より」' };

// 「まとめ」シート：子どもごと・ステージごとの 結果
function writeSummary_(agg, names) {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  const header = ['なまえ', 'ステージ', 'もんだい', 'まちがえずに できた わりあい', 'まちがいの しゅるい', 'あわない カード', 'かきかた'];
  const out = [header];
  names.forEach(function (n) {
    const s = agg.students[n];
    if (!s) return;
    out.push([n, 'ぜんたい', s.count, s.count ? s.ok / s.count : '', top_(s.types, 5), top_(s.wrong, 5), top_(s.hows, 4)]);
    Object.keys(s.stages).forEach(function (st) {
      const g = s.stages[st];
      out.push([n, STAGE_NAME[st] || st, g[0], g[0] ? g[1] / g[0] : '', '', '', '']);
    });
  });
  sh.getRange(1, 1, out.length, header.length).setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#fde68a');
  sh.setFrozenRows(1);
  if (out.length > 1) {
    const body = sh.getRange(2, 4, out.length - 1, 1);
    body.setNumberFormat('0%');
    body.setBackgrounds(body.getValues().map(function (r) {
      return r.map(function (v) { return v === '' ? null : v < 0.6 ? '#fecaca' : v < 0.8 ? '#fef08a' : '#bbf7d0'; });
    }));
  }
  sh.getRange(out.length + 2, 1).setValue('※ 赤：60%未満　黄：60〜79%　緑：80%以上。あわない カード：「いぬ：あまい」＝いぬの りゆうに「あまい」を えらんだ。　更新：' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
