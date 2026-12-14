/**
 * ピピットの テレパシー うちゅうせん（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：名簿・きろく・まとめ・せってい（なければ自動で作ります）
 *
 * みんなで いっしょに あそぶ ための「へや」（今の おだい・だれが えらんだか）は、
 * スクリプトの プロパティに 入れます（シートには 出ません）。
 */

const SHEET = { ROSTER: '名簿', LOG: 'きろく', SUM: 'まとめ', SET: 'せってい' };
const LOG_HEADER = ['日時', 'なまえ', 'おだい', 'えらんだ ことば', 'おなじ にんずう', 'ポイント', 'ID'];
const DEFAULT_PIN = '1234';
const TEACHER = 'せんせい';
const ALIVE_SEC = 25;            // この びょうすう 音さたが ないと「いない」と みなす
const STALE_MS = 3 * 3600 * 1000; // 3時間 うごきが ない ゲームは おわった ことに する

// おだいと ことば（id は 記録と むすびついて います。あとから 変えないで ください）
const TOPICS = [
  { id: 'k', name: 'くだもの', items: ['りんご', 'バナナ', 'みかん', 'いちご', 'ぶどう', 'メロン', 'すいか', 'もも', 'なし', 'さくらんぼ'] },
  { id: 'y', name: 'やさい', items: ['にんじん', 'トマト', 'きゅうり', 'じゃがいも', 'たまねぎ', 'キャベツ', 'かぼちゃ', 'なす', 'ピーマン', 'だいこん'] },
  { id: 'd', name: 'どうぶつ', items: ['いぬ', 'ねこ', 'うさぎ', 'ぞう', 'ライオン', 'パンダ', 'きりん', 'しまうま', 'カンガルー', 'ペンギン'] },
  { id: 'n', name: 'のりもの', items: ['くるま', 'でんしゃ', 'バス', 'ひこうき', 'じてんしゃ', 'ふね', 'しんかんせん', 'きゅうきゅうしゃ', 'ヘリコプター', 'トラック'] },
  { id: 't', name: 'たべもの', items: ['カレーライス', 'ラーメン', 'ハンバーグ', 'おにぎり', 'パン', 'すし', 'からあげ', 'うどん', 'オムライス', 'ぎょうざ'] },
  { id: 'i', name: 'いろ', items: ['あか', 'あお', 'きいろ', 'みどり', 'しろ', 'くろ', 'ピンク', 'むらさき', 'オレンジ', 'みずいろ'] },
  { id: 'o', name: 'おかし', items: ['チョコレート', 'クッキー', 'あめ', 'ケーキ', 'アイスクリーム', 'ドーナツ', 'プリン', 'せんべい', 'ようかん', 'マカロン'] },
  { id: 'm', name: 'のみもの', items: ['みず', 'おちゃ', 'ぎゅうにゅう', 'オレンジジュース', 'りんごジュース', 'ココア', 'サイダー', 'こうちゃ', 'コーヒー', 'とうにゅう'] },
  { id: 'u', name: 'うみの いきもの', items: ['イルカ', 'クジラ', 'サメ', 'タコ', 'イカ', 'カニ', 'ウミガメ', 'クラゲ', 'ヒトデ', 'タツノオトシゴ'] },
  { id: 's', name: 'むし', items: ['チョウ', 'カブトムシ', 'クワガタ', 'トンボ', 'セミ', 'アリ', 'テントウムシ', 'バッタ', 'カマキリ', 'ホタル'] },
  { id: 'r', name: 'とり', items: ['ニワトリ', 'ハト', 'カラス', 'スズメ', 'アヒル', 'フクロウ', 'インコ', 'ツバメ', 'ハクチョウ', 'フラミンゴ'] },
  { id: 'h', name: 'はな', items: ['さくら', 'チューリップ', 'ひまわり', 'あさがお', 'たんぽぽ', 'バラ', 'あじさい', 'コスモス', 'ゆり', 'すいせん'] },
  { id: 'p', name: 'スポーツ', items: ['サッカー', 'やきゅう', 'すいえい', 'なわとび', 'ドッジボール', 'バスケットボール', 'たっきゅう', 'テニス', 'バレーボール', 'スキー'] },
  { id: 'g', name: 'がっき', items: ['ピアノ', 'たいこ', 'すず', 'カスタネット', 'けんばんハーモニカ', 'リコーダー', 'タンバリン', 'ギター', 'バイオリン', 'トランペット'] },
  { id: 'a', name: 'あそび・おもちゃ', items: ['ブロック', 'ボール', 'すべりだい', 'ブランコ', 'トランプ', 'おりがみ', 'つみき', 'けんだま', 'こま', 'たこあげ'] },
  { id: 'b', name: 'ぶんぼうぐ', items: ['えんぴつ', 'けしゴム', 'ノート', 'じょうぎ', 'はさみ', 'のり', 'クレヨン', 'コンパス', 'ホチキス', 'セロハンテープ'] },
  { id: 'c', name: 'がっこうに ある もの', items: ['つくえ', 'いす', 'こくばん', 'ランドセル', 'とけい', 'ほん', 'てつぼう', 'ちきゅうぎ', 'けんびきょう', 'とびばこ'] },
  { id: 'e', name: 'いえに ある もの', items: ['テレビ', 'れいぞうこ', 'ベッド', 'せんたくき', 'でんわ', 'ソファ', 'かがみ', 'そうじき', 'でんしレンジ', 'せんぷうき'] },
  { id: 'f', name: 'みに つける もの', items: ['ぼうし', 'くつ', 'くつした', 'シャツ', 'ズボン', 'スカート', 'てぶくろ', 'マフラー', 'めがね', 'レインコート'] },
  { id: 'z', name: 'まちに ある もの', items: ['がっこう', 'こうえん', 'びょういん', 'えき', 'スーパーマーケット', 'コンビニ', 'パンや', 'としょかん', 'ゆうびんきょく', 'しょうぼうしょ'] },
];

const SETTING_ROWS = [
  ['rate', 'よみあげの はやさ', '0.8', '1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['count', '1回の おだいの かず', '5', '3・5・6'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
];
const ONOFF = { sound: ['ならす', 'ならさない'] };

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ピピットの テレパシー うちゅうせん')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('テレパシー うちゅうせん')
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
    sh.getRange(1, 1, 1, 2).setValues([['なまえ（ひらがな）', 'ずかん（自動で記録します。さわらないでください）']])
      .setFontWeight('bold').setBackground('#ede9fe');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
    sh.setColumnWidth(2, 420);
  }
  sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG);
    sh.getRange('B:D').setNumberFormat('@');
    sh.getRange('G:G').setNumberFormat('@');
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#ede9fe');
    sh.setFrozenRows(1);
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「テレパシー うちゅうせん → まとめを更新する」で作られます。');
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
    sh.setColumnWidth(3, 420);
  }
}

// 受け取った文字列が 式として うごかないように する（先頭が = + - @ のとき）
function safe_(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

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
  const count = Number(get('count'));
  const s = {
    rate: Number(get('rate')) || 0.8,
    font: Number(get('font')) || 1,
    count: [3, 5, 6].indexOf(count) >= 0 ? count : 5,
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

function parseJson_(s) {
  try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; }
}

// ---------------------------------------------------------------------
// へや（今の ゲームの ようす）
// ---------------------------------------------------------------------
function props_() { return PropertiesService.getScriptProperties(); }
function cache_() { return CacheService.getScriptCache(); }

function emptyRoom_() {
  return { phase: 'lobby', gid: '', round: 0, topics: [], picks: {}, result: null, game: 0, teacher: false, t: 0 };
}

function readRoom_() {
  const r = parseJson_(props_().getProperty('room'));
  if (!r.phase) return emptyRoom_();
  if (r.phase !== 'lobby' && Date.now() - (r.t || 0) > STALE_MS) return emptyRoom_();
  return r;
}

function writeRoom_(room) {
  room.t = Date.now();
  props_().setProperty('room', JSON.stringify(room));
}

function total_() { return Number(props_().getProperty('total')) || 0; }

function topic_(id) { return TOPICS.filter(function (t) { return t.id === id; })[0]; }
// ことばの id（k1〜k10 など）→ ことば
function itemLabel_(itemId) {
  const t = topic_(String(itemId).charAt(0));
  const n = Number(String(itemId).slice(1));
  return t && n >= 1 && n <= t.items.length ? t.items[n - 1] : '';
}

// いま いる 人（名簿の じゅん。先生が えらぶ人に 入って いれば さいごに）
function present_(room) {
  const names = rosterNames_();
  if (room.teacher) names.push(TEACHER);
  const got = cache_().getAll(names.map(function (n) { return 'p_' + n; }));
  return names.filter(function (n) { return got['p_' + n]; });
}

function touch_(name) {
  if (name) cache_().put('p_' + name, '1', ALIVE_SEC);
}

// 画面に わたす もの（えらんで いる 間は、だれが 何を えらんだかは わたさない）
function view_(room, name) {
  const players = present_(room);
  Object.keys(room.picks).forEach(function (n) { if (players.indexOf(n) < 0) players.push(n); });
  return {
    phase: room.phase, gid: room.gid, round: room.round, n: room.topics.length,
    topic: room.topics[room.round] || '',
    players: players,
    picked: Object.keys(room.picks),
    my: name ? (room.picks[name] || '') : '',
    result: room.phase === 'open' || room.phase === 'end' ? room.result : null,
    game: room.game || 0, total: total_(), teacher: !!room.teacher,
  };
}

// ---------------------------------------------------------------------
// アプリから呼ばれる関数（子ども）
// ---------------------------------------------------------------------
function getInitData() {
  ensureSheets_();
  return { students: rosterNames_(), settings: appSettings_() };
}

// 入る（ずかんも かえす）
function join(name) {
  name = String(name || '').trim();
  const row = findRosterRow_(name);
  if (row < 0) return { ok: false, reason: 'no-student' };
  touch_(name);
  return { ok: true, progress: String(ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2).getValue() || ''), view: view_(readRoom_(), name) };
}

// ようすを 聞く（2びょう ごとに 呼ばれる）。name が 空なら 見るだけ
function poll(name) {
  name = String(name || '').trim();
  touch_(name);
  return view_(readRoom_(), name);
}

function getProgress(name) {
  const row = findRosterRow_(String(name || '').trim());
  if (row < 0) return '';
  return String(ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2).getValue() || '');
}

// えらぶ（ひらく までは、えらびなおせる）
function pick(name, gid, round, itemId, pin) {
  name = String(name || '').trim();
  itemId = String(itemId || '');
  if (name === TEACHER) { if (!checkPin_(pin)) return { ok: false, reason: 'pin' }; }
  else if (findRosterRow_(name) < 0) return { ok: false, reason: 'no-student' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const room = readRoom_();
    touch_(name);
    if (room.phase !== 'choose' || room.gid !== gid || room.round !== Number(round)) return { ok: false, reason: 'late', view: view_(room, name) };
    if (itemId.charAt(0) !== room.topics[room.round] || !itemLabel_(itemId)) return { ok: false, reason: 'bad', view: view_(room, name) };
    if (name === TEACHER && !room.teacher) return { ok: false, reason: 'bad', view: view_(room, name) };
    room.picks[name] = itemId;
    writeRoom_(room);
    return { ok: true, view: view_(room, name) };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------
// アプリから呼ばれる関数（先生：ゲームを すすめる）
// ---------------------------------------------------------------------
function shuffle_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const x = a[i]; a[i] = a[j]; a[j] = x;
  }
  return a;
}

// あたらしい ゲームを はじめる。topicIds が 空なら、設定の 数だけ まぜて 出す
function hostStart(pin, teacherPlays, topicIds) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let ids = (topicIds || []).filter(function (id, i, a) { return topic_(id) && a.indexOf(id) === i; });
    if (!ids.length) ids = shuffle_(TOPICS.map(function (t) { return t.id; })).slice(0, appSettings_().count);
    const room = emptyRoom_();
    room.phase = 'choose';
    room.gid = 'g' + Date.now().toString(36);
    room.topics = ids;
    room.teacher = !!teacherPlays;
    writeRoom_(room);
    if (room.teacher) touch_(TEACHER);
    return { ok: true, view: view_(room, room.teacher ? TEACHER : '') };
  } finally {
    lock.releaseLock();
  }
}

// ひらく：同じ ことばを えらんだ 人数ぶんの ポイント（2人=2、3人=3 …。1人だけは 0）
function hostOpen(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const room = readRoom_();
    const me = room.teacher ? TEACHER : '';
    if (room.phase !== 'choose') return { ok: true, view: view_(room, me) };
    const by = {};
    const order = rosterNames_().concat([TEACHER]);
    Object.keys(room.picks).sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); })
      .forEach(function (n) { (by[room.picks[n]] = by[room.picks[n]] || []).push(n); });
    const groups = Object.keys(by).map(function (item) { return { item: item, names: by[item] }; })
      .sort(function (a, b) { return b.names.length - a.names.length; });
    let pts = 0;
    groups.forEach(function (g) { g.pts = g.names.length >= 2 ? g.names.length : 0; pts += g.pts; });
    room.result = { groups: groups, pts: pts };
    room.phase = 'open';
    room.game = (room.game || 0) + pts;
    writeRoom_(room);
    props_().setProperty('total', String(total_() + pts));
    writeRound_(room, groups);
    return { ok: true, view: view_(room, me) };
  } finally {
    lock.releaseLock();
  }
}

// 1回ぶんを「きろく」と「名簿（ずかん）」に 書く
function writeRound_(room, groups) {
  const now = new Date();
  const tname = topic_(room.topics[room.round]).name;
  const rows = [];
  const roster = rosterValues_();
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  groups.forEach(function (g) {
    g.names.forEach(function (n) {
      rows.push([now, n, tname, itemLabel_(g.item), g.names.length, g.pts, room.gid + '-' + room.round + '-' + n].map(safe_));
      if (n === TEACHER) return;
      for (let i = 0; i < roster.length; i++) {
        if (String(roster[i][0]).trim() !== n) continue;
        const p = parseJson_(roster[i][1]);
        p.w = p.w || {}; p.solo = p.solo || {};
        p.w[g.item] = (p.w[g.item] || 0) + 1;
        if (g.names.length === 1) p.solo[g.item] = 1;
        p.n = (p.n || 0) + 1;
        if (g.names.length >= 2) p.m = (p.m || 0) + 1;
        p.t = now.getTime();
        sh.getRange(i + 2, 2).setValue(JSON.stringify(p));
        break;
      }
    });
  });
  if (!rows.length) return;
  const log = ss_().getSheetByName(SHEET.LOG);
  const last = log.getLastRow();
  log.getRange(last + 1, 2, rows.length, 3).setNumberFormat('@');
  log.getRange(last + 1, 7, rows.length, 1).setNumberFormat('@');
  log.getRange(last + 1, 1, rows.length, LOG_HEADER.length).setValues(rows);
}

// つぎの おだいへ（さいごの おだいの あとは「おわり」の 画面）
function hostNext(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const room = readRoom_();
    const me = room.teacher ? TEACHER : '';
    if (room.phase !== 'open') return { ok: true, view: view_(room, me) };
    if (room.round + 1 < room.topics.length) { room.round++; room.picks = {}; room.result = null; room.phase = 'choose'; }
    else room.phase = 'end';
    writeRoom_(room);
    return { ok: true, view: view_(room, me) };
  } finally {
    lock.releaseLock();
  }
}

// ゲームを おわる（まちあいの 画面に もどす）
function hostEnd(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const room = emptyRoom_();
    writeRoom_(room);
    return { ok: true, view: view_(room, '') };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------
// アプリから呼ばれる関数（先生：記録・設定・データ）
// ---------------------------------------------------------------------
function emptyStudent_() {
  return { count: 0, match: 0, solo: 0, last: '', words: {}, topics: {} };
}

function getTeacherData(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const names = rosterNames_();
  const agg = aggregate_(readLog_());
  writeSummary_(agg, names);
  return {
    ok: true,
    isDefaultPin: String(pin) === DEFAULT_PIN,
    settings: appSettings_(),
    total: total_(),
    students: names.map(function (n) { const s = agg.students[n] || emptyStudent_(); s.name = n; return s; }),
    classWords: agg.classWords,
  };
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
  const tz = Session.getScriptTimeZone();
  const rows = readLog_().map(function (r) {
    return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy/MM/dd HH:mm') : v; });
  });
  return { ok: true, rows: [LOG_HEADER].concat(rows) };
}

function getBackup(pin) {
  if (!checkPin_(pin)) return { ok: false };
  return { ok: true, data: { app: 'pipitto', time: new Date().toISOString(), total: total_(),
    roster: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) { return [String(r[0]).trim(), String(r[1] || '')]; }),
    settings: appSettings_() } };
}

function restoreBackup(pin, data) {
  if (!checkPin_(pin)) return { ok: false };
  if (!data || data.app !== 'pipitto') return { ok: false };
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  (data.roster || []).forEach(function (r) {
    const name = String(r[0] || '').trim();
    if (!name) return;
    let row = findRosterRow_(name);
    if (row < 0) { sh.appendRow([safe_(name), '']); row = sh.getLastRow(); }
    sh.getRange(row, 2).setValue(String(r[1] || ''));
  });
  if (Number(data.total) >= 0) props_().setProperty('total', String(Number(data.total) || 0));
  return { ok: true };
}

// 記録を消す（name が空なら全員。全員の ときは みんなの ポイントも 0 に もどす）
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
      sh.getRange(i + 2, 2).setValue('');
    });
    if (!name) props_().setProperty('total', '0');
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

function aggregate_(rows) {
  const tz = Session.getScriptTimeZone();
  const students = {}, classWords = {};
  rows.forEach(function (r) {
    const name = String(r[1]).trim();
    const topic = String(r[2] || '').trim(), word = String(r[3] || '').trim();
    if (!name || !word) return;
    const c = Number(r[4]) || 0;
    const cw = classWords[topic] || (classWords[topic] = {});
    cw[word] = (cw[word] || 0) + 1;
    if (name === TEACHER) return;
    const s = students[name] || (students[name] = emptyStudent_());
    const day = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy/MM/dd') : String(r[0]).slice(0, 10);
    if (day > s.last) s.last = day;
    s.count++;
    if (c >= 2) s.match++;
    if (c === 1) s.solo++;
    s.words[word] = (s.words[word] || 0) + 1;
    const tw = s.topics[topic] || (s.topics[topic] = {});
    tw[word] = (tw[word] || 0) + 1;
  });
  return { students: students, classWords: classWords };
}

function top_(m, n) {
  return Object.keys(m || {}).sort(function (a, b) { return m[b] - m[a]; }).slice(0, n)
    .map(function (k) { return k + '（' + m[k] + '）'; }).join('・');
}

// 「まとめ」シート：子どもごとの ようす と、おだいごとの えらばれた 回数
function writeSummary_(agg, names) {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  const header = ['なまえ', 'あそんだ おだいの かず', 'だれかと そろった わりあい', 'ひとりだけ だった かず', 'えらんだ ことばの しゅるい', 'よく えらぶ ことば', 'さいごに あそんだ日'];
  const out = [header];
  names.forEach(function (n) {
    const s = agg.students[n];
    if (!s) { out.push([n, 0, '', 0, 0, '', '']); return; }
    out.push([n, s.count, s.count ? s.match / s.count : '', s.solo, Object.keys(s.words).length, top_(s.words, 8), s.last]);
  });
  out.push(['', '', '', '', '', '', '']);
  out.push(['おだい', 'ことば（えらばれた 回数。0 は まだ だれも えらんで いない ことば）', '', '', '', '', '']);
  TOPICS.forEach(function (t) {
    const cw = agg.classWords[t.name] || {};
    out.push([t.name, t.items.map(function (w) { return w + '（' + (cw[w] || 0) + '）'; }).join('・'), '', '', '', '', '']);
  });
  sh.getRange(1, 1, out.length, header.length).setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#ede9fe');
  sh.setFrozenRows(1);
  if (names.length) sh.getRange(2, 3, names.length, 1).setNumberFormat('0%');
  sh.getRange(out.length + 2, 1).setValue('みんなの ポイント：' + total_() + '　更新：' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
