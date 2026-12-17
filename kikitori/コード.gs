/**
 * ききとり めいじんへの みち（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：名簿・きろく・てがき・まとめ・せってい（なければ自動で作ります）
 *
 * 話と しつもん・絵・声は、GitHub Pages（kikitori/data・img・voice）から 読みこみます。
 * ここには、記録と 設定だけを 置きます。
 */

const SHEET = { ROSTER: '名簿', LOG: 'きろく', TEGAKI: 'てがき', SUM: 'まとめ', SET: 'せってい' };
const LOG_HEADER = ['日時', 'なまえ', 'はなし', 'レベル', 'もんだい', 'きいて いる こと', 'こたえかた', 'まちがえた かず', 'ヒント', 'ききなおし', 'けっか', 'こたえ', 'コード', 'ID'];
const TEGAKI_HEADER = ['日時', 'なまえ', 'はなし', 'もんだい', 'しつもん', 'こたえ（みほん）', 'まるつけ', 'え', 'コード', 'ID'];
const DEFAULT_PIN = '1234';
const APP_ID = 'kikitori';
const MODES = ['えらぶ', 'ひらがな', 'ローマ字', 'てがき'];
const RANGE_HEADER = 'はなしの はんい（先生用画面で 決めます。空なら ぜんぶ）';
const KINDS = ['だれ', 'いつ', 'どこ', 'なに', 'どうした', 'いくつ', 'どんな'];
const MARKS = ['', '○', '△'];
const MAX_IMG = 45000; // 1つの ますに 入る 文字の かず（5万）より 少なく する

const SETTING_ROWS = [
  ['rate', 'よみあげの はやさ', '0.8', '音声ファイルが ない ときと、しつもんの 読み上げ。1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
  ['open', 'ぜんぶの はなしを ひらく', 'ひらかない', 'ひらく／ひらかない（ひらかない ときは、前の 話を クリアすると 次が ひらきます）'],
];
const ONOFF = { sound: ['ならす', 'ならさない'], open: ['ひらく', 'ひらかない'] };

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ききとり めいじんへの みち')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('ききとり めいじん')
    .addItem('シートを準備する', 'setup')
    .addItem('まとめを更新する', 'updateSummary')
    .addToUi();
}

function setup() {
  ensureSheets_();
  SpreadsheetApp.getActiveSpreadsheet().toast('シートの準備ができました。「名簿」シートに子どもの名前を入れてください。');
}

function updateSummary() {
  writeSummary_(aggregate_(readLog_()), roster_());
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
    sh.getRange('A:C').setNumberFormat('@');
    sh.getRange(1, 1, 1, 3).setValues([['なまえ（ひらがな）', 'こたえかた（えらぶ／ひらがな／ローマ字／てがき）', 'すすみぐあい（自動で記録します。さわらないでください）']])
      .setFontWeight('bold').setBackground('#ede9fe');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
    sh.setColumnWidth(2, 330);
    sh.setColumnWidth(3, 420);
  }
  // D列「はなしの はんい」は あとから 足した 列。前から ある 名簿にも 見出しだけ 足す（A〜C列は 変えない）
  if (!String(sh.getRange(1, 4).getValue()).trim()) {
    sh.getRange('D:D').setNumberFormat('@');
    sh.getRange(1, 4).setValue(RANGE_HEADER).setFontWeight('bold').setBackground('#ede9fe');
    sh.setColumnWidth(4, 330);
  }
  sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG);
    // 文字の まま 入るように（「3-1」が 日づけに なったり、先頭の 0 が 消えたり しないように）
    sh.getRange('B:N').setNumberFormat('@');
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#ede9fe');
    sh.setFrozenRows(1);
    sh.setColumnWidth(3, 220);
  }
  sh = ss.getSheetByName(SHEET.TEGAKI);
  if (!sh) {
    sh = ss.insertSheet(SHEET.TEGAKI);
    sh.getRange('B:J').setNumberFormat('@');
    sh.getRange(1, 1, 1, TEGAKI_HEADER.length).setValues([TEGAKI_HEADER]).setFontWeight('bold').setBackground('#ede9fe');
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 320);
    sh.getRange(1, 12).setValue('「え」の 列は、手書きの 絵の データです。先生用画面の「✍ てがき」で 見られます。');
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「ききとり めいじん → まとめを更新する」で作られます。');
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

function str_(v, max) { return String(v === undefined || v === null ? '' : v).slice(0, max); }
function int_(v, max) { const n = Math.round(Number(v)); return n >= 0 ? Math.min(n, max) : 0; }

function settingsMap_() {
  const values = ss_().getSheetByName(SHEET.SET).getDataRange().getDisplayValues();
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
  s.sound = get('sound') !== ONOFF.sound[1];
  s.open = get('open') === ONOFF.open[0];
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
  return sh.getRange(2, 1, last - 1, 4).getValues();
}

function mode_(v) { v = String(v || '').trim(); return MODES.indexOf(v) >= 0 ? v : MODES[0]; }
// はなしの はんい：「1-3~1-8」の 形（はじめの 話の id ~ おわりの 話の id）。形が ちがえば 空（＝ぜんぶ）
function range_(v) { v = String(v || '').trim(); return /^\d+-\d+~\d+-\d+$/.test(v) ? v : ''; }

// 名簿：[{ name, mode }]
function roster_() {
  return rosterValues_().map(function (r) { return { name: String(r[0]).trim(), mode: mode_(r[1]), range: range_(r[3]) }; })
    .filter(function (s) { return s.name; });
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

function parseJson_(s) {
  try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; }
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
  return { students: roster_(), settings: appSettings_() };
}

// 名前を えらんだ とき：こたえかた と すすみぐあいを かえす
function join(name) {
  name = String(name || '').trim();
  const row = findRosterRow_(name);
  if (row < 0) return { ok: false, reason: 'no-student' };
  const v = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2, 1, 3).getValues()[0];
  return { ok: true, mode: mode_(v[0]), progress: String(v[1] || ''), range: range_(v[2]), settings: appSettings_() };
}

// こたえの 記録を うけとる（同じ記録は 二重に 書かない）
//   payload = { name, records: [{ id, time, story, title, lv, qn, kind, mode, miss, hint, replay, answer, model, q, img }], clear: '話の id'（5もん おわった とき） }
function saveResult(payload) {
  payload = payload || {};
  const name = String(payload.name || '').trim();
  if (!name) return { ok: false, reason: 'no-name' };
  return withLock_(function () {
    ensureSheets_();
    const row = findRosterRow_(name);
    if (row < 0) return { ok: false, reason: 'no-student' };
    const log = ss_().getSheetByName(SHEET.LOG);
    const last = log.getLastRow();
    const known = {};
    if (last >= 2) {
      const from = Math.max(2, last - 3000);
      log.getRange(from, LOG_HEADER.length, last - from + 1, 1).getValues().forEach(function (r) { known[String(r[0])] = true; });
    }
    const rows = [], pics = [];
    (payload.records || []).forEach(function (r) {
      const id = str_(r.id, 60), story = str_(r.story, 12), qn = int_(r.qn, 9);
      if (!id || known[id] || !/^\d+-\d+$/.test(story) || qn < 1) return;
      known[id] = true;
      const mode = mode_(r.mode), tegaki = mode === 'てがき';
      const when = new Date(Number(r.time) || Date.now());
      const code = story + '-' + qn;
      rows.push([when, name, str_(r.title, 40), String(int_(r.lv, 9)), String(qn), KINDS.indexOf(r.kind) >= 0 ? r.kind : '',
        mode, tegaki ? '' : String(int_(r.miss, 99)), String(int_(r.hint, 3)), String(int_(r.replay, 99)),
        tegaki ? 'せんせいが みる' : 'せいかい', tegaki ? '' : str_(r.answer, 40), code, id].map(safe_));
      const img = String(r.img || '');
      if (tegaki && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(img) && img.length <= MAX_IMG) {
        pics.push([when, name, str_(r.title, 40), String(qn), str_(r.q, 80), str_(r.model, 40), '', img, code, id].map(safe_));
      }
    });
    if (rows.length) {
      log.getRange(last + 1, 2, rows.length, LOG_HEADER.length - 1).setNumberFormat('@');
      log.getRange(last + 1, 1, rows.length, LOG_HEADER.length).setValues(rows);
    }
    if (pics.length) {
      const sh = ss_().getSheetByName(SHEET.TEGAKI), l2 = sh.getLastRow();
      sh.getRange(l2 + 1, 2, pics.length, TEGAKI_HEADER.length - 1).setNumberFormat('@');
      sh.getRange(l2 + 1, 1, pics.length, TEGAKI_HEADER.length).setValues(pics);
    }
    // すすみぐあい（クリアした 話と 回数）。同じ クリアを 二重に 数えない
    const clear = str_(payload.clear, 12), cid = str_(payload.clearId, 60);
    const cell = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 3);
    const p = parseJson_(cell.getValue());
    p.c = p.c || {};
    if (/^\d+-\d+$/.test(clear) && cid && p.last !== cid) {
      p.c[clear] = (Number(p.c[clear]) || 0) + 1;
      p.last = cid;
      p.t = Date.now();
      cell.setValue(JSON.stringify(p));
    }
    return { ok: true, progress: JSON.stringify(p) };
  });
}

// ---------------------------------------------------------------------
// 先生用画面から 呼ばれる 関数
// ---------------------------------------------------------------------
function readLog_() {
  const sh = ss_().getSheetByName(SHEET.LOG);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, LOG_HEADER.length).getValues().filter(function (r) { return String(r[1]).trim(); });
}

function emptyStudent_() {
  return { count: 0, last: '', stories: {}, kinds: {}, hard: {} };
}

// 子どもごとに まとめる
//   stories：{ 話の id: { title, n（こたえた もんだいの かず）, miss, hint, replay } }
//   kinds：{ きいて いる こと: { n, miss } }（「だれ」「いつ」「どこ」… の どれで つまずくか）
//   hard：{ コード（話-もんだい）: { title, qn, kind, n, miss, hint } }（まちがい・ヒントの あった もんだい）
function aggregate_(rows) {
  const tz = Session.getScriptTimeZone();
  const students = {};
  rows.forEach(function (r) {
    const name = String(r[1]).trim(), code = String(r[12]).trim();
    const m = /^(\d+-\d+)-(\d+)$/.exec(code);
    if (!name || !m) return;
    const s = students[name] || (students[name] = emptyStudent_());
    const day = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy/MM/dd') : String(r[0]).slice(0, 10);
    if (day > s.last) s.last = day;
    const miss = Number(r[7]) || 0, hint = Number(r[8]) || 0, replay = Number(r[9]) || 0;
    const kind = String(r[5] || ''), title = String(r[2] || '');
    s.count++;
    const st = s.stories[m[1]] || (s.stories[m[1]] = { title: title, lv: String(r[3] || ''), n: 0, miss: 0, hint: 0, replay: 0 });
    st.n++; st.miss += miss; st.hint += hint; st.replay += replay;
    if (kind && String(r[6]) !== 'てがき') {
      const k = s.kinds[kind] || (s.kinds[kind] = { n: 0, miss: 0 });
      k.n++; k.miss += miss;
    }
    if (miss > 0 || hint > 0) {
      const h = s.hard[code] || (s.hard[code] = { title: title, qn: m[2], kind: kind, n: 0, miss: 0, hint: 0 });
      h.n++; h.miss += miss; h.hint = Math.max(h.hint, hint);
    }
  });
  return { students: students };
}

// 手書きの 絵（あたらしい じゅんに 60まい まで）
function tegakiList_() {
  const sh = ss_().getSheetByName(SHEET.TEGAKI);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const from = Math.max(2, last - 59);
  const tz = Session.getScriptTimeZone();
  return sh.getRange(from, 1, last - from + 1, TEGAKI_HEADER.length).getValues().filter(function (r) { return String(r[9]).trim(); })
    .map(function (r) {
      return { time: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'MM/dd HH:mm') : String(r[0]), name: String(r[1]), title: String(r[2]),
        qn: String(r[3]), q: String(r[4]), model: String(r[5]), mark: String(r[6]), img: String(r[7]), id: String(r[9]) };
    }).reverse();
}

function getTeacherData(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const list = roster_();
  const agg = aggregate_(readLog_());
  writeSummary_(agg, list);
  const prog = {};
  rosterValues_().forEach(function (r) { if (String(r[0]).trim()) prog[String(r[0]).trim()] = parseJson_(r[2]).c || {}; });
  return {
    ok: true,
    isDefaultPin: String(pin) === DEFAULT_PIN,
    settings: appSettings_(),
    students: list.map(function (st) { const s = agg.students[st.name] || emptyStudent_(); s.name = st.name; s.mode = st.mode; s.range = st.range; s.clear = prog[st.name] || {}; return s; }),
    tegaki: tegakiList_(),
  };
}

// 子どもの こたえかたを 変える
function setMode(pin, name, mode) {
  if (!checkPin_(pin)) return { ok: false };
  const row = findRosterRow_(String(name || '').trim());
  if (row < 0 || MODES.indexOf(mode) < 0) return { ok: false };
  ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2).setValue(mode);
  return { ok: true };
}

// 手書きに 丸を つける（○・△・けす）
// 子どもが 取り組む 話の はんいを 決める（from・to は 話の id。どちらも 空なら ぜんぶ）
function setRange(pin, name, from, to) {
  if (!checkPin_(pin)) return { ok: false };
  ensureSheets_();
  const row = findRosterRow_(String(name || '').trim());
  from = String(from || '').trim(); to = String(to || '').trim();
  const v = from || to ? range_(from + '~' + to) : '';
  if (row < 0 || ((from || to) && !v)) return { ok: false };
  ss_().getSheetByName(SHEET.ROSTER).getRange(row, 4).setNumberFormat('@').setValue(v);
  return { ok: true };
}

function markTegaki(pin, id, mark) {
  if (!checkPin_(pin)) return { ok: false };
  if (MARKS.indexOf(mark) < 0) return { ok: false };
  return withLock_(function () {
    const sh = ss_().getSheetByName(SHEET.TEGAKI);
    const last = sh.getLastRow();
    if (last < 2) return { ok: false };
    const ids = sh.getRange(2, TEGAKI_HEADER.length, last - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(id)) { sh.getRange(i + 2, 7).setValue(mark); return { ok: true }; }
    }
    return { ok: false };
  });
}

function saveSettings(pin, s) {
  if (!checkPin_(pin)) return { ok: false };
  s = s || {};
  SETTING_ROWS.forEach(function (r) {
    if (s[r[0]] === undefined) return;
    let v = s[r[0]];
    if (ONOFF[r[0]]) v = v ? ONOFF[r[0]][0] : ONOFF[r[0]][1];
    else { v = Number(v); if (!(v >= 0.5 && v <= 1.5)) return; }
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
  return { ok: true, data: { app: APP_ID, time: new Date().toISOString(),
    roster: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) { return [String(r[0]).trim(), mode_(r[1]), String(r[2] || ''), range_(r[3])]; }),
    settings: appSettings_() } };
}

function restoreBackup(pin, data) {
  if (!checkPin_(pin)) return { ok: false };
  if (!data || data.app !== APP_ID) return { ok: false };
  return withLock_(function () {
    const sh = ss_().getSheetByName(SHEET.ROSTER);
    (data.roster || []).forEach(function (r) {
      const name = String(r[0] || '').trim();
      if (!name) return;
      let row = findRosterRow_(name);
      if (row < 0) { sh.appendRow([safe_(name), '', '', '']); row = sh.getLastRow(); }
      const p = parseJson_(r[2]);
      sh.getRange(row, 2, 1, 2).setNumberFormat('@').setValues([[mode_(r[1]), p.c ? JSON.stringify({ c: p.c, last: str_(p.last, 60), t: Number(p.t) || 0 }) : '']]);
      sh.getRange(row, 4).setNumberFormat('@').setValue(range_(r[3]));
    });
    return { ok: true };
  });
}

// 記録を消す（name が空なら全員）
function clearRecords(pin, name) {
  if (!checkPin_(pin)) return { ok: false };
  name = String(name || '').trim();
  return withLock_(function () {
    [[SHEET.LOG, LOG_HEADER.length], [SHEET.TEGAKI, TEGAKI_HEADER.length]].forEach(function (x) {
      const sh = ss_().getSheetByName(x[0]);
      const last = sh.getLastRow();
      if (last < 2) return;
      const range = sh.getRange(2, 1, last - 1, x[1]);
      const keep = name ? range.getValues().filter(function (r) { return String(r[1]).trim() !== name; }) : [];
      range.clearContent();
      if (keep.length) sh.getRange(2, 1, keep.length, x[1]).setValues(keep);
    });
    const sh = ss_().getSheetByName(SHEET.ROSTER);
    rosterValues_().forEach(function (r, i) {
      if (!String(r[0]).trim() || (name && String(r[0]).trim() !== name)) return;
      sh.getRange(i + 2, 3).setValue('');
    });
    return { ok: true };
  });
}

// ---------------------------------------------------------------------
// 「まとめ」シート：子どもごとに 1行
// ---------------------------------------------------------------------
function writeSummary_(agg, list) {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  const header = ['なまえ', 'こたえかた', 'クリアした はなし', 'こたえた もんだい', 'まちがえた かず'].concat(KINDS.map(function (k) { return '「' + k + '」の まちがい'; }))
    .concat(['つまずいた もんだい（はなし・もんだい・きいて いる こと）', 'さいごに した日']);
  sh.getRange(1, 1, 1, header.length).setNumberFormat('@');
  const prog = {};
  rosterValues_().forEach(function (r) { if (String(r[0]).trim()) prog[String(r[0]).trim()] = parseJson_(r[2]).c || {}; });
  const out = [header];
  list.forEach(function (st) {
    const s = agg.students[st.name] || emptyStudent_();
    let miss = 0;
    Object.keys(s.stories).forEach(function (k) { miss += s.stories[k].miss; });
    const hard = Object.keys(s.hard).sort().map(function (c) { const h = s.hard[c]; return h.title + ' ' + h.qn + '（' + h.kind + '）'; }).slice(0, 12).join('、');
    out.push([st.name, st.mode, String(Object.keys(prog[st.name] || {}).length), String(s.count), String(miss)]
      .concat(KINDS.map(function (k) { const x = s.kinds[k]; return x ? x.miss + '／' + x.n + 'もん' : ''; }))
      .concat([hard, s.last]).map(safe_));
  });
  sh.getRange(1, 1, out.length, header.length).setNumberFormat('@').setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#ede9fe');
  sh.setFrozenRows(1);
  sh.setColumnWidth(header.length - 1, 520);
  sh.getRange(out.length + 2, 1).setValue('※ 手書きで こたえた もんだいは、「まちがい」に 数えません（先生が「✍ てがき」で 見ます）。　更新：' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
