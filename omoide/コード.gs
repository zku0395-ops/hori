/**
 * パシャリさんの おもいで さくぶん（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：名簿・きろく・まとめ・せってい（なければ自動で作ります）
 * 写真は、先生の Google ドライブの フォルダから 読みます（子どもに 共有しなくて よい）。
 */

const SHEET = { ROSTER: '名簿', LOG: 'きろく', SUM: 'まとめ', SET: 'せってい' };
const LOG_HEADER = ['日時', 'なまえ', 'だいめい', 'えらんだ こと', 'さくぶん', 'しゃしん', 'はじめの文の まちがい', 'じぶんで かいた ところ', 'ID'];
const ROSTER_HEADER = ['なまえ（ひらがな）', 'がくねん（れい：三年）', 'いんさつする なまえ（空は ひらがなの まま）', 'しんちょく（自動で記録します。さわらないでください）'];
const DEFAULT_PIN = '1234';
const APP_ID = 'omoide';
const EVENT_LABEL = 'ぎょうじの ないよう';
const FOLDER_LABEL = 'しゃしんの フォルダ';
// 「せってい」シートの項目（アプリの設定名 と 見出し）
const SETTING_ROWS = [
  ['rate', 'よみあげの はやさ', '0.8', '1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['grid', 'ますめ', '3', '1（1行12字・13行）・2（1行13字・15行）・3（1行15字・18行）。子どもごとの 設定が 先です'],
  ['space', 'ますの 中で ことばの あいだを あける', 'あけない', 'あける／あけない'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
];
const ONOFF = { sound: ['ならす', 'ならさない'], space: ['あける', 'あけない'] };

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('パシャリさんの おもいで さくぶん')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('おもいで さくぶん')
    .addItem('シートを準備する', 'setup')
    .addItem('まとめを更新する', 'updateSummary')
    .addItem('写真のフォルダを確かめる（はじめに1回）', 'checkPhotos')
    .addToUi();
}

function setup() {
  ensureSheets_();
  SpreadsheetApp.getActiveSpreadsheet().toast('シートの準備ができました。「名簿」シートに子どもの名前を入れてください。');
}

function updateSummary() {
  writeSummary_();
  SpreadsheetApp.getActiveSpreadsheet().toast('まとめを更新しました。');
}

// はじめに 1回 うごかすと、ドライブを 読む 許可の 画面が 出ます
function checkPhotos() {
  const r = listPhotos_(true);
  SpreadsheetApp.getUi().alert(r.ok ? '写真が ' + r.photos.length + 'まい 見つかりました。' : '写真を読めませんでした：' + r.err);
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
    sh.getRange('A:D').setNumberFormat('@');
    sh.getRange(1, 1, 1, ROSTER_HEADER.length).setValues([ROSTER_HEADER]).setFontWeight('bold').setBackground('#fde68a');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 180); sh.setColumnWidth(2, 160); sh.setColumnWidth(3, 260); sh.setColumnWidth(4, 420);
  }
  sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG);
    // 文字の まま 入るように（「3-1」が 日づけに なったり、先頭の 0 が 消えたり しないように）
    sh.getRange('B:I').setNumberFormat('@');
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#fef3c7');
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 520);
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「おもいで さくぶん → まとめを更新する」で作られます。');
  }
  sh = ss.getSheetByName(SHEET.SET);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SET);
    sh.getRange('B:B').setNumberFormat('@'); // 暗証番号の先頭の0が消えないように文字列にする
    const rows = [['こうもく', 'あたい', 'せつめい'], ['暗証番号', DEFAULT_PIN, '先生用画面に入るための4けたの数字']]
      .concat(SETTING_ROWS.map(function (r) { return [r[1], r[2], r[3]]; }))
      .concat([[FOLDER_LABEL, '', '写真を入れた Google ドライブの フォルダの URL。先生用画面の「しゃしん」で 入れます'],
        [EVENT_LABEL, '', '先生用画面の「ぎょうじ」で 書きかえます。ここは さわらないでください']]);
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#ede9fe');
    sh.setColumnWidth(1, 260);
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
  const grid = Number(get('grid'));
  const s = {
    rate: Number(get('rate')) || 0.8,
    font: Number(get('font')) || 1,
    grid: [1, 2, 3].indexOf(grid) >= 0 ? grid : 3,
  };
  Object.keys(ONOFF).forEach(function (k) { s[k] = get(k) === ONOFF[k][0]; });
  s.event = m[EVENT_LABEL] || '';
  s.hasFolder = !!folderId_(m[FOLDER_LABEL]);
  return s;
}

function setSetting_(label, value) {
  const sh = ss_().getSheetByName(SHEET.SET);
  const values = sh.getDataRange().getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === label) { sh.getRange(i + 1, 2).setNumberFormat('@').setValue(safe_(String(value))); return; }
  }
  sh.appendRow([label, '', '']);
  sh.getRange(sh.getLastRow(), 2).setNumberFormat('@').setValue(safe_(String(value)));
}

function rosterValues_() {
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 4).getValues();
}

function rosterList_() {
  return rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
    return { name: String(r[0]).trim(), grade: String(r[1] || '').trim(), pname: String(r[2] || '').trim() };
  });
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
// 写真（先生の ドライブの フォルダ）
//   フォルダの 中に「1 バス」「2 てんじしつ」のように 数字で はじまる フォルダを 作り、写真を 入れます。
//   数字が ばめんの 番号です。フォルダの すぐ下に 置いた 写真は「そのほか」（番号 0）に なります。
// ---------------------------------------------------------------------
function folderId_(v) {
  const s = String(v || '').trim();
  let m = s.match(/folders\/([-\w]{10,})/) || s.match(/[?&]id=([-\w]{10,})/);
  if (m) return m[1];
  return /^[-\w]{10,}$/.test(s) ? s : '';
}

const ZEN = '０１２３４５６７８９';
function sceneNo_(name) {
  const s = String(name).trim().split('').map(function (c) { const i = ZEN.indexOf(c); return i >= 0 ? String(i) : c; }).join('');
  const m = s.match(/^(\d{1,2})/);
  return m ? Number(m[1]) : 0;
}

function isImage_(f) { return String(f.getMimeType()).indexOf('image/') === 0; }

function listPhotos_(fresh) {
  const cache = CacheService.getScriptCache();
  const id = folderId_(settingsMap_()[FOLDER_LABEL]);
  if (!id) return { ok: false, err: 'フォルダが まだ 決まっていません', photos: [] };
  const key = 'list_' + id;
  if (!fresh) {
    const c = cache.get(key);
    if (c) { try { return { ok: true, photos: JSON.parse(c) }; } catch (e) {} }
  }
  try {
    const root = DriveApp.getFolderById(id);
    const photos = [];
    const add = function (folder, scene) {
      const it = folder.getFiles();
      while (it.hasNext()) { const f = it.next(); if (isImage_(f)) photos.push({ id: f.getId(), name: f.getName(), scene: scene }); }
    };
    add(root, 0);
    const subs = root.getFolders();
    while (subs.hasNext()) { const d = subs.next(); add(d, sceneNo_(d.getName())); }
    photos.sort(function (a, b) { return a.scene - b.scene || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
    try { cache.put(key, JSON.stringify(photos), 600); } catch (e) {}
    return { ok: true, photos: photos };
  } catch (e) {
    return { ok: false, err: String(e && e.message || e), photos: [] };
  }
}

function getPhotoList() {
  ensureSheets_();
  return listPhotos_(false);
}

// 写真を 1まい 返す（data: の 形）。フォルダの 中の 写真だけ。big は 印刷用（大きい）
function getPhoto(id, big) {
  id = String(id || '');
  const list = listPhotos_(false);
  if (!list.ok || !list.photos.some(function (p) { return p.id === id; })) return '';
  const w = big ? 1600 : 480;
  const cache = CacheService.getScriptCache(), key = 'ph_' + w + '_' + id;
  if (!big) { const c = cache.get(key); if (c) return c; }
  let blob = null;
  try {
    const res = UrlFetchApp.fetch('https:' + '/' + '/drive.google.com/thumbnail?id=' + id + '&sz=w' + w, {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() === 200 && String(res.getBlob().getContentType()).indexOf('image/') === 0) blob = res.getBlob();
  } catch (e) {}
  if (!blob) {
    const f = DriveApp.getFileById(id);
    if (!isImage_(f)) return '';
    blob = !big || f.getSize() > 6000000 ? (f.getThumbnail() || f.getBlob()) : f.getBlob();
  }
  const out = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  if (!big && out.length < 95000) { try { cache.put(key, out, 21600); } catch (e) {} }
  return out;
}

// ---------------------------------------------------------------------
// アプリから呼ばれる関数
// ---------------------------------------------------------------------
function getInitData() {
  ensureSheets_();
  return { students: rosterList_(), settings: appSettings_() };
}

function getStudent(name) {
  const row = findRosterRow_(name);
  if (row < 0) throw new Error('名簿に「' + name + '」が見つかりません');
  return String(ss_().getSheetByName(SHEET.ROSTER).getRange(row, 4).getValue() || '');
}

// 先生が ひとりずつ きめる もの：grid（ますめ 1・2・3。0 は クラスと同じ）
const FLAGS = ['grid'];
function copyFlags_(to, from) {
  to.grid = Number(from.grid) || 0;
  to.flagT = from.flagT;
  return to;
}

// 書いている とちゅうの 作文と、できあがりの 記録を うけとる（同じ記録は 二重に 書かない）
function saveResult(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureSheets_();
    const name = String(payload.name || '').trim();
    const row = findRosterRow_(name);
    if (row < 0) return { ok: false, reason: 'no-student' };
    if (payload.progress) {
      const cell = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 4);
      const old = parseProgress_(cell.getValue());
      const neu = parseProgress_(payload.progress);
      // 先生が変えた フラグは のこす。古い 端末の しんちょくでは 上書きしない
      if (!old.t || (neu.t || 0) >= old.t) {
        if (old.flagT && old.flagT > (neu.t || 0)) copyFlags_(neu, old);
        cell.setNumberFormat('@').setValue(JSON.stringify(neu).slice(0, 40000));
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
        return [new Date(r.time || Date.now()), name, String(r.title || '').slice(0, 60), String(r.picks || '').slice(0, 200), String(r.text || '').slice(0, 1200),
          String(r.photo || '').slice(0, 200), String(r.miss || ''), String(r.own || '').slice(0, 200), String(r.id)].map(safe_);
      });
      if (rows.length) {
        log.getRange(last + 1, 2, rows.length, LOG_HEADER.length - 1).setNumberFormat('@');
        log.getRange(last + 1, 1, rows.length, LOG_HEADER.length).setValues(rows);
      }
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function getTeacherData(pin) {
  if (!checkPin_(pin)) return { ok: false };
  writeSummary_();
  const m = settingsMap_();
  return {
    ok: true,
    isDefaultPin: String(pin) === DEFAULT_PIN,
    settings: appSettings_(),
    folder: m[FOLDER_LABEL] || '',
    students: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
      return { name: String(r[0]).trim(), grade: String(r[1] || '').trim(), pname: String(r[2] || '').trim(), progress: String(r[3] || '') };
    }),
  };
}

function updateProgress_(name, fn) {
  const row = findRosterRow_(name);
  if (row < 0) return { ok: false };
  const cell = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 4);
  const p = parseProgress_(cell.getValue());
  fn(p);
  p.t = Date.now();
  const json = JSON.stringify(p);
  cell.setNumberFormat('@').setValue(json);
  return { ok: true, progress: json };
}

function setFlag(pin, name, key, value) {
  if (!checkPin_(pin)) return { ok: false };
  if (FLAGS.indexOf(key) < 0) return { ok: false };
  const n = Number(value) || 0;
  return updateProgress_(name, function (p) {
    p[key] = [0, 1, 2, 3].indexOf(n) >= 0 ? n : 0;
    p.flagT = Date.now();
  });
}

// 名簿の「がくねん」「いんさつする なまえ」を 先生用画面から なおす
function setRoster(pin, name, grade, pname) {
  if (!checkPin_(pin)) return { ok: false };
  const row = findRosterRow_(name);
  if (row < 0) return { ok: false };
  ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2, 1, 2).setNumberFormat('@')
    .setValues([[safe_(String(grade || '').slice(0, 20)), safe_(String(pname || '').slice(0, 30))]]);
  return { ok: true };
}

function saveSettings(pin, s) {
  if (!checkPin_(pin)) return { ok: false };
  SETTING_ROWS.forEach(function (r) {
    if (s[r[0]] === undefined) return;
    let v = s[r[0]];
    if (ONOFF[r[0]]) v = v ? ONOFF[r[0]][0] : ONOFF[r[0]][1];
    setSetting_(r[1], v);
  });
  if (s.event !== undefined) {
    let ok = true;
    try { if (s.event) JSON.parse(s.event); } catch (e) { ok = false; }
    if (ok) setSetting_(EVENT_LABEL, String(s.event).slice(0, 45000));
  }
  if (s.folder !== undefined) setSetting_(FOLDER_LABEL, String(s.folder).slice(0, 300));
  if (s.newPin && /^\d{4}$/.test(String(s.newPin))) setSetting_('暗証番号', String(s.newPin));
  return { ok: true };
}

// 先生用：フォルダを 読み直して、ばめんごとの まいすうを 返す
function refreshPhotos(pin) {
  if (!checkPin_(pin)) return { ok: false, err: '' };
  return listPhotos_(true);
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
  const m = settingsMap_();
  return { ok: true, data: { app: APP_ID, time: new Date().toISOString(),
    roster: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) { return [String(r[0]).trim(), String(r[1] || ''), String(r[2] || ''), String(r[3] || '')]; }),
    settings: appSettings_(), folder: m[FOLDER_LABEL] || '' } };
}

function restoreBackup(pin, data) {
  if (!checkPin_(pin)) return { ok: false };
  if (!data || data.app !== APP_ID) return { ok: false };
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  (data.roster || []).forEach(function (r) {
    const name = String(r[0] || '').trim();
    if (!name) return;
    let row = findRosterRow_(name);
    if (row < 0) { sh.appendRow([safe_(name), '', '', '']); row = sh.getLastRow(); }
    sh.getRange(row, 2, 1, 3).setNumberFormat('@').setValues([[safe_(String(r[1] || '')), safe_(String(r[2] || '')), String(r[3] || '')]]);
  });
  if (data.settings && data.settings.event) setSetting_(EVENT_LABEL, String(data.settings.event));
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
      const old = parseProgress_(r[3]), now = Date.now();
      old.flagT = now;
      sh.getRange(i + 2, 4).setNumberFormat('@').setValue(JSON.stringify(copyFlags_({ t: now }, old)));
    });
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------
// まとめ
// ---------------------------------------------------------------------
function readLog_() {
  const sh = ss_().getSheetByName(SHEET.LOG);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, LOG_HEADER.length).getValues().filter(function (r) { return String(r[1]).trim(); });
}

const STEP_NAME = { me: 'ぼく・わたし', open: 'はじめの 文', pick: 'えらぶ', write: 'かく', read: 'よみなおす', title: 'だいめい', photo: 'しゃしん', done: 'できあがり' };

// 「まとめ」シート：子どもごとに、いまの 作文（名簿の しんちょく から 作る）
function writeSummary_() {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  sh.getRange('A:G').setNumberFormat('@');
  const header = ['なまえ', 'がくねん', 'すすみぐあい', 'だいめい', 'さくぶん', 'しゃしん', 'はじめの文の まちがい'];
  const out = [header];
  rosterValues_().forEach(function (r) {
    const n = String(r[0]).trim();
    if (!n) return;
    const p = parseProgress_(r[3]);
    const step = p.done ? 'できあがり' : p.step ? (STEP_NAME[p.step] || '') + ' の とちゅう' : 'まだ';
    out.push([n, String(r[1] || ''), step, String(p.title || ''), String(p.text || ''), String(p.photo && p.photo.name || ''), (p.miss || []).join('・')].map(safe_));
  });
  sh.getRange(1, 1, out.length, header.length).setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#fde68a');
  sh.setFrozenRows(1);
  sh.setColumnWidth(5, 620);
  sh.getRange(1, 5, out.length, 1).setWrap(true);
  sh.getRange(out.length + 2, 1).setValue('更新：' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
