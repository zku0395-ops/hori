/**
 * ミツケたいちょうと かんじの たからさがし（サーバー側）
 *
 * スプレッドシートの「拡張機能 → Apps Script」に貼り付けて使います。
 * シート：名簿・たから・きろく・まとめ・せってい（なければ自動で作ります）
 * 前の 版から 貼りかえた ときは、開いた ときに「たから」シートの 右に「ばしょ」の 列が 自動で 足されます。
 * 写真は、先生の Google ドライブの フォルダ「かんじの たからさがし（しゃしん）」に入ります（だれにも共有しません）。
 * 写真の読み取り（Gemini）の APIキーは「プロジェクトの設定 → スクリプト プロパティ」の GEMINI_API_KEY に入れます。
 * 読み取りは、先生用画面の「よんで もらう」ボタンを 先生が 押した ときだけ 動きます（子どもの 操作では 動きません）。
 */

const SHEET = { ROSTER: '名簿', TAKARA: 'たから', LOG: 'きろく', SUM: 'まとめ', SET: 'せってい' };
// 「たから」＝子どもが 見つけた かんじ（1行に 1つ）。列の ならびは あとから 変えない
const TAKARA_HEADER = ['日時', 'なまえ', 'かんじ', 'よみかた', 'いみ', 'ちがう よみ', 'じょうたい', 'AIの よみ', 'AIの いみ', 'しゃしん', 'ID', 'ばしょ'];
const T = { TIME: 0, NAME: 1, KANJI: 2, YOMI: 3, IMI: 4, WRONG: 5, STATE: 6, AIYOMI: 7, AIIMI: 8, FILE: 9, ID: 10, BASHO: 11 };
// 「ばしょ」は あとから 足した 列（いちばん 右）。それより 左の ならびは 変えない
// 「きろく」＝クイズに 答えた きろく
const LOG_HEADER = ['日時', 'なまえ', 'かんじ', 'よみかた', 'けっか', 'まちがい', 'えらんだ よみ', 'つくった人', 'ID'];
const STATE = { WAIT: 'かくにんまち', OK: 'OK' };
const DEFAULT_PIN = '1234';
const FOLDER_NAME = 'かんじの たからさがし（しゃしん）';
const SETTING_ROWS = [
  ['rate', 'よみあげの はやさ', '0.8', '1がふつう。小さいほどゆっくり（0.5〜1.2）'],
  ['font', 'もじの おおきさ', '1', '0.9（ちいさめ）・1（ふつう）・1.15（おおきめ）・1.3（とても おおきい）'],
  ['count', 'クイズ 1回の もんだいの かず', '5', '3・5・7'],
  ['ai', 'しゃしんの よみとり（Gemini）', 'つかう', 'つかう／つかわない（先生用画面の「よんで もらう」ボタンで 使います。子どもの 操作では 動きません。つかわない ときは、先生が 手で 入れます）'],
  ['sound', 'こうかおん', 'ならす', 'ならす／ならさない'],
  ['places', 'ばしょの なまえ', 'きょうしつ・ろうか・かいだん・げんかん・ほけんしつ・しょくいんしつ・としょしつ・たいいくかん', '見つけた 場所の ボタンに 出す 名前。「・」で くぎって 入れます（「そのほか」は いつも 出ます）'],
];
const ONOFF = { sound: ['ならす', 'ならさない'], ai: ['つかう', 'つかわない'] };
// 写真を 読む モデル（上から ためす。スクリプト プロパティ GEMINI_VISION_MODEL で かえられる）
const VISION_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash'];
const MAX_IMAGE_B64 = 1500000; // 写真の 大きさの 上限（base64 の 文字数。およそ 1MB）

// ---------------------------------------------------------------------
// 画面を表示する
// ---------------------------------------------------------------------
function doGet() {
  ensureSheets_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ミツケたいちょうと かんじの たからさがし')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('たからさがし')
    .addItem('シートを準備する', 'setup')
    .addItem('まとめを更新する', 'updateSummary')
    .addToUi();
}

// はじめに 1回 うごかす（シートと 写真の フォルダを 作り、ドライブと 外部への 接続の 許可を もらう）
function setup() {
  ensureSheets_();
  photoFolder_();
  SpreadsheetApp.getActiveSpreadsheet().toast('シートの準備ができました。「名簿」シートに子どもの名前を入れてください。');
}

function updateSummary() {
  writeSummary_(aggregate_(readRows_(SHEET.TAKARA, TAKARA_HEADER), readRows_(SHEET.LOG, LOG_HEADER)), rosterNames_());
  SpreadsheetApp.getActiveSpreadsheet().toast('まとめを更新しました。');
}

// ---------------------------------------------------------------------
// シートの準備
// ---------------------------------------------------------------------
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function props_() { return PropertiesService.getScriptProperties(); }

function ensureSheets_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEET.ROSTER);
  if (!sh) {
    sh = ss.insertSheet(SHEET.ROSTER, 0);
    sh.getRange('A:B').setNumberFormat('@');
    sh.getRange(1, 1, 1, 2).setValues([['なまえ（ひらがな）', 'しんちょく（自動で記録します。さわらないでください）']])
      .setFontWeight('bold').setBackground('#fef3c7');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
    sh.setColumnWidth(2, 420);
  }
  sh = ss.getSheetByName(SHEET.TAKARA);
  if (!sh) {
    sh = ss.insertSheet(SHEET.TAKARA);
    sh.getRange(1, 2, sh.getMaxRows(), TAKARA_HEADER.length - 1).setNumberFormat('@'); // 文字の まま 入れる
    sh.getRange(1, 1, 1, TAKARA_HEADER.length).setValues([TAKARA_HEADER]).setFontWeight('bold').setBackground('#fde68a');
    sh.setFrozenRows(1);
    sh.setColumnWidth(5, 320);
  } else if (String(sh.getRange(1, T.BASHO + 1).getValue()) !== TAKARA_HEADER[T.BASHO]) {
    // 前の 版で 作った シートに「ばしょ」の 列を 足す（いちばん 右。今ある 記録は そのまま）
    sh.getRange(1, T.BASHO + 1, sh.getMaxRows(), 1).setNumberFormat('@');
    sh.getRange(1, T.BASHO + 1).setValue(TAKARA_HEADER[T.BASHO]).setFontWeight('bold').setBackground('#fde68a');
  }
  sh = ss.getSheetByName(SHEET.LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET.LOG);
    sh.getRange(1, 2, sh.getMaxRows(), 3).setNumberFormat('@');
    sh.getRange(1, 7, sh.getMaxRows(), 3).setNumberFormat('@');
    sh.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold').setBackground('#e0f2fe');
    sh.setFrozenRows(1);
  }
  sh = ss.getSheetByName(SHEET.SUM);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SUM);
    sh.getRange(1, 1).setValue('先生用画面を開くか、メニュー「たからさがし → まとめを更新する」で作られます。');
  }
  sh = ss.getSheetByName(SHEET.SET);
  if (!sh) {
    sh = ss.insertSheet(SHEET.SET);
    sh.getRange('B:B').setNumberFormat('@'); // 暗証番号の先頭の0が消えないように文字列にする
    const rows = [['こうもく', 'あたい', 'せつめい'], ['暗証番号', DEFAULT_PIN, '先生用画面に入るための4けたの数字']]
      .concat(SETTING_ROWS.map(function (r) { return [r[1], r[2], r[3]]; }));
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#ede9fe');
    sh.setColumnWidth(1, 240);
    sh.setColumnWidth(3, 420);
  } else {
    // 前の 版で 作った シートに、足りない 設定の 行を 足す
    const have = sh.getDataRange().getValues().map(function (r) { return String(r[0]).trim(); });
    SETTING_ROWS.forEach(function (r) { if (have.indexOf(r[1]) < 0) sh.appendRow([r[1], r[2], r[3]]); });
  }
}

// 受け取った文字列が 式として うごかないように する（先頭が = + - @ のとき）
function safe_(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function text_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 200); }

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
  const s = { rate: Number(get('rate')) || 0.8, font: Number(get('font')) || 1, count: [3, 5, 7].indexOf(count) >= 0 ? count : 5 };
  Object.keys(ONOFF).forEach(function (k) { s[k] = get(k) !== ONOFF[k][1]; });
  s.places = placeList_(get('places'));
  s.hasKey = !!props_().getProperty('GEMINI_API_KEY');
  return s;
}

// 「・」で くぎった 場所の 名前を、ならびに する（20こ まで）
function placeList_(v) {
  const out = [];
  String(v || '').split(/[・、,]/).forEach(function (p) { p = text_(p, 20); if (p && p !== 'そのほか' && out.indexOf(p) < 0 && out.length < 20) out.push(p); });
  return out;
}

function setSetting_(label, value) {
  const sh = ss_().getSheetByName(SHEET.SET);
  const values = sh.getDataRange().getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === label) { sh.getRange(i + 1, 2).setValue(safe_(String(value))); return; }
  }
  sh.appendRow([label, safe_(String(value)), '']);
}

function rosterValues_() {
  const sh = ss_().getSheetByName(SHEET.ROSTER);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues();
}
function rosterNames_() { return rosterValues_().map(function (r) { return String(r[0]).trim(); }).filter(String); }
function findRosterRow_(name) {
  const values = rosterValues_();
  for (let i = 0; i < values.length; i++) if (String(values[i][0]).trim() === name) return i + 2;
  return -1;
}
function checkPin_(pin) { return String(pin) === String(settingsMap_()['暗証番号'] || DEFAULT_PIN); }
function parseProgress_(s) { try { return JSON.parse(s || '{}') || {}; } catch (e) { return {}; } }

function readRows_(sheetName, header) {
  const sh = ss_().getSheetByName(sheetName);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, header.length).getValues().filter(function (r) { return String(r[1]).trim(); });
}

function photoFolder_() {
  const p = props_();
  const id = p.getProperty('PHOTO_FOLDER');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* 作り直す */ } }
  const folder = DriveApp.createFolder(FOLDER_NAME);
  p.setProperty('PHOTO_FOLDER', folder.getId());
  return folder;
}

// 写真は JPEG の base64 だけを うけとる
function cleanImage_(image) {
  const s = String(image || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!s || s.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(s)) return '';
  return s;
}

function takaraToObj_(r, tz) {
  return {
    id: String(r[T.ID]), name: String(r[T.NAME]).trim(), kanji: String(r[T.KANJI]), yomi: String(r[T.YOMI]), imi: String(r[T.IMI]),
    wrong: String(r[T.WRONG] || '').split('・').filter(String), ok: String(r[T.STATE]) === STATE.OK,
    day: r[T.TIME] instanceof Date ? Utilities.formatDate(r[T.TIME], tz, 'M/d') : '',
    basho: String(r[T.BASHO] || ''),
  };
}

// ---------------------------------------------------------------------
// アプリから呼ばれる関数（子ども）
// ---------------------------------------------------------------------
function getInitData() {
  ensureSheets_();
  return { students: rosterNames_(), settings: appSettings_() };
}

// その子の しんちょくと、見られる たから（先生が OK に した もの ぜんぶ ＋ じぶんの かくにんまち）
function getStudent(name) {
  name = text_(name, 40);
  const row = findRosterRow_(name);
  if (row < 0) throw new Error('名簿に「' + name + '」が見つかりません');
  return { progress: String(ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2).getValue() || ''), takara: takaraFor_(name) };
}

function takaraFor_(name) {
  const tz = Session.getScriptTimeZone();
  return readRows_(SHEET.TAKARA, TAKARA_HEADER).map(function (r) { return takaraToObj_(r, tz); })
    .filter(function (t) { return t.ok || t.name === name; });
}

const VISION_PROMPT = [
  'これは 日本の 小学校の 校舎の中で 子どもが 撮った、表示物（教室の札・案内・掲示・注意書きなど）の写真です。',
  '写真に はっきり写っている 言葉のうち、漢字をふくむ言葉を、大きく写っている順に 最大4つ 取り出してください。',
  '写真に無い言葉を 作らないでください。読めないときは items を空にしてください。',
  '各言葉について：',
  '- kanji：写真に書かれているとおりの表記（漢字をふくむ言葉。20字まで）',
  '- yomi：その言葉の読み方を ひらがなだけで',
  '- imi：その言葉の意味を、小学校1・2年生に話すように、ひらがなと分かち書き（言葉の切れ目に全角スペース）で、やさしく1文（40字まで）。漢字は使わない。例：「けがや びょうきの とき、やすむ へや。」',
  '- wrong：子どもが まちがえやすい読み方を ひらがなで2つ（別の音訓で読んだもの、にた音のもの。yomi と同じものは入れない）',
  'hito：写真に 人の顔、または 個人の名前（子どもの名前・名札・作品の名前など）が写っていれば true、そうでなければ false。',
].join('\n');

function callVision_(key, model, img) {
  const body = {
    contents: [{ parts: [{ inlineData: { mimeType: 'image/jpeg', data: img } }, { text: VISION_PROMPT }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { kanji: { type: 'STRING' }, yomi: { type: 'STRING' }, imi: { type: 'STRING' }, wrong: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['kanji', 'yomi', 'imi'] } },
          hito: { type: 'BOOLEAN' },
        },
        required: ['items', 'hito'],
      },
    },
  };
  let where = 'つうしん';
  try {
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key },
      payload: JSON.stringify(body), muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) return { err: 'HTTP ' + res.getResponseCode() };
    where = 'へんじの かたち';
    const j = JSON.parse(res.getContentText());
    const cand = j.candidates && j.candidates[0];
    if (!cand || !cand.content || !cand.content.parts) return { err: 'へんじが から（' + text_((cand && cand.finishReason) || (j.promptFeedback && j.promptFeedback.blockReason) || '', 30) + '）' };
    where = 'へんじの なかみ（' + text_(cand.finishReason || '', 30) + '）';
    const txt = cand.content.parts.map(function (p) { return p.text || ''; }).join('');
    const out = JSON.parse(txt);
    const items = (out.items || []).map(function (it) {
      const yomi = text_(it.yomi, 40);
      return {
        kanji: text_(it.kanji, 20), yomi: yomi, imi: text_(it.imi, 80),
        wrong: (it.wrong || []).map(function (w) { return text_(w, 40); }).filter(function (w) { return w && w !== yomi; }).slice(0, 2),
      };
    }).filter(function (it) { return it.kanji && /[㐀-鿿々]/.test(it.kanji); }).slice(0, 4);
    return { items: items, hito: !!out.hito };
  } catch (e) {
    return { err: where };
  }
}

// たからを 1つ 保存する（写真は ドライブへ）。同じ ID は 二重に 書かない
// 子どもは 写真と ばしょ だけを 送る。かんじ・よみかた・いみは 空の まま「かくにんまち」で 入り、先生が 入れる
function saveTakara(payload) {
  const name = text_(payload && payload.name, 40);
  const id = text_(payload.id, 60);
  const kanji = text_(payload.kanji, 20), yomi = text_(payload.yomi, 40), imi = text_(payload.imi, 80);
  const img = cleanImage_(payload.image);
  if (!id || !img) return { ok: false, reason: 'empty' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    ensureSheets_();
    const row = findRosterRow_(name);
    if (row < 0) return { ok: false, reason: 'no-student' };
    const sh = ss_().getSheetByName(SHEET.TAKARA);
    const last = sh.getLastRow();
    let dup = false;
    if (last >= 2) dup = sh.getRange(2, T.ID + 1, last - 1, 1).getValues().some(function (r) { return String(r[0]) === id; });
    if (!dup) {
      const file = photoFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(img), 'image/jpeg', id + '.jpg'));
      const wrong = (payload.wrong || []).map(function (w) { return text_(w, 40); }).filter(function (w) { return w && w !== yomi; }).slice(0, 2).join('・');
      const line = [new Date(), name, kanji, yomi, imi, wrong, STATE.WAIT, text_(payload.aiYomi, 40), text_(payload.aiImi, 80), file.getId(), id, text_(payload.basho, 20)].map(safe_);
      sh.getRange(last + 1, 2, 1, TAKARA_HEADER.length - 1).setNumberFormat('@');
      sh.getRange(last + 1, 1, 1, TAKARA_HEADER.length).setValues([line]);
    }
    if (payload.progress) saveProgress_(row, payload.progress);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// 古い 端末の しんちょくでは 上書きしない
function saveProgress_(row, json) {
  const cell = ss_().getSheetByName(SHEET.ROSTER).getRange(row, 2);
  const old = parseProgress_(cell.getValue());
  const neu = parseProgress_(json);
  if (!old.t || (neu.t || 0) >= old.t) cell.setValue(JSON.stringify(neu));
}

// たからの 写真を かえす（先生が OK に した もの と、じぶんの もの だけ）
function getPhoto(name, id) {
  name = text_(name, 40); id = text_(id, 60);
  const rows = readRows_(SHEET.TAKARA, TAKARA_HEADER);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (String(r[T.ID]) !== id) continue;
    if (String(r[T.STATE]) !== STATE.OK && String(r[T.NAME]).trim() !== name) return { ok: false };
    return photoData_(String(r[T.FILE]));
  }
  return { ok: false };
}

function photoData_(fileId) {
  try {
    const blob = DriveApp.getFileById(fileId).getBlob();
    return { ok: true, data: 'data:image/jpeg;base64,' + Utilities.base64Encode(blob.getBytes()) };
  } catch (e) {
    return { ok: false };
  }
}

// クイズの きろくと しんちょくを うけとる（同じ記録は 二重に 書かない）
function saveResult(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    ensureSheets_();
    const name = text_(payload && payload.name, 40);
    const row = findRosterRow_(name);
    if (row < 0) return { ok: false, reason: 'no-student' };
    if (payload.progress) saveProgress_(row, payload.progress);
    const recs = payload.records || [];
    if (recs.length) {
      const log = ss_().getSheetByName(SHEET.LOG);
      const last = log.getLastRow();
      const known = {};
      if (last >= 2) {
        const from = Math.max(2, last - 3000);
        log.getRange(from, LOG_HEADER.length, last - from + 1, 1).getValues().forEach(function (r) { known[String(r[0])] = true; });
      }
      const t = new Date(payload.time || Date.now());
      const rows = recs.filter(function (r) { return r.id && !known[r.id]; }).map(function (r) {
        return [t, name, text_(r.kanji, 20), text_(r.yomi, 40), r.result === '○' ? '○' : '△', Number(r.miss) || 0, text_(r.picked, 90), text_(r.maker, 40), text_(r.id, 80)].map(safe_);
      });
      if (rows.length) {
        log.getRange(last + 1, 2, rows.length, 3).setNumberFormat('@');
        log.getRange(last + 1, 7, rows.length, 3).setNumberFormat('@');
        log.getRange(last + 1, 1, rows.length, LOG_HEADER.length).setValues(rows);
      }
    }
    return { ok: true, takara: takaraFor_(name) };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------
// 先生用
// ---------------------------------------------------------------------
function getTeacherData(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const tz = Session.getScriptTimeZone();
  const takaraRows = readRows_(SHEET.TAKARA, TAKARA_HEADER);
  const agg = aggregate_(takaraRows, readRows_(SHEET.LOG, LOG_HEADER));
  const roster = rosterValues_().filter(function (r) { return String(r[0]).trim(); });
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
    takara: takaraRows.map(function (r) {
      const t = takaraToObj_(r, tz);
      t.aiYomi = String(r[T.AIYOMI] || ''); t.aiImi = String(r[T.AIIMI] || '');
      return t;
    }),
    classKanji: agg.classKanji,
  };
}

function getPhotoT(pin, id) {
  if (!checkPin_(pin)) return { ok: false };
  const f = findTakara_(text_(id, 60));
  return f ? photoData_(String(f.values[T.FILE])) : { ok: false };
}

function findTakara_(id) {
  const sh = ss_().getSheetByName(SHEET.TAKARA);
  const last = sh.getLastRow();
  if (last < 2) return null;
  const values = sh.getRange(2, 1, last - 1, TAKARA_HEADER.length).getValues();
  for (let i = 0; i < values.length; i++) if (String(values[i][T.ID]) === id) return { sheet: sh, row: i + 2, values: values[i] };
  return null;
}

// 先生が たしかめる：よみかた・いみを 直して「OK」に する（ok が false なら「かくにんまち」に もどす）
function checkTakara(pin, id, fields, ok) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const f = findTakara_(text_(id, 60));
    if (!f) return { ok: false };
    fields = fields || {};
    const kanji = text_(fields.kanji, 20) || String(f.values[T.KANJI]);
    const yomi = text_(fields.yomi, 40) || String(f.values[T.YOMI]);
    if (ok && (!kanji || !yomi)) return { ok: false, reason: 'empty' }; // かんじと よみかたが ないと クイズに 出せない
    const imi = fields.imi === undefined ? String(f.values[T.IMI]) : text_(fields.imi, 80);
    const wrong = fields.wrong === undefined ? String(f.values[T.WRONG] || '')
      : (fields.wrong || []).map(function (w) { return text_(w, 40); }).filter(function (w) { return w && w !== yomi; }).slice(0, 2).join('・');
    f.sheet.getRange(f.row, T.KANJI + 1, 1, 5).setNumberFormat('@')
      .setValues([[kanji, yomi, imi, wrong, ok ? STATE.OK : STATE.WAIT].map(safe_)]);
    if (fields.basho !== undefined) f.sheet.getRange(f.row, T.BASHO + 1).setNumberFormat('@').setValue(safe_(text_(fields.basho, 20)));
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// 先生が「よんで もらう」を 押した とき：その たからの 写真を Gemini で 読み、1つめの こたえを 行に 入れる（「かくにんまち」の まま）
// こたえ：{ ok, items:[{kanji,yomi,imi,wrong:[..]}], hito }。子どもの 画面からは 呼べない（暗証番号が いる）
function readTakara(pin, id) {
  if (!checkPin_(pin)) return { ok: false };
  const s = appSettings_();
  const key = props_().getProperty('GEMINI_API_KEY');
  if (!s.ai || !key) return { ok: false, reason: 'no-ai' };
  id = text_(id, 60);
  const f0 = findTakara_(id);
  if (!f0) return { ok: false, reason: 'no-takara' };
  if (String(f0.values[T.STATE]) === STATE.OK) return { ok: false, reason: 'already-ok' };
  const photo = photoData_(String(f0.values[T.FILE]));
  const img = photo.ok ? cleanImage_(photo.data) : '';
  if (!img) return { ok: false, reason: 'bad-image' };
  const custom = props_().getProperty('GEMINI_VISION_MODEL');
  const models = (custom ? [custom] : []).concat(VISION_MODELS);
  // うまく いかなかった わけ（detail）も 返す。先生が 画面で 原因を 見分けられる ように
  let res = null, detail = '';
  for (let i = 0; i < models.length && !res; i++) {
    const r = callVision_(key, models[i], img);
    if (r && !r.err) res = r; else detail = models[i] + '：' + (r && r.err ? r.err : 'エラー');
  }
  if (!res) return { ok: false, reason: 'ai-error', detail: detail };
  if (res.items.length) {
    const it = res.items[0];
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      // 読んで いる あいだに 行が 動いたり、OK に なったり して いないか 見直す
      const f = findTakara_(id);
      if (f && String(f.values[T.STATE]) !== STATE.OK) {
        f.sheet.getRange(f.row, T.KANJI + 1, 1, 4).setNumberFormat('@').setValues([[it.kanji, it.yomi, it.imi, it.wrong.join('・')].map(safe_)]);
        f.sheet.getRange(f.row, T.AIYOMI + 1, 1, 2).setNumberFormat('@').setValues([[it.yomi, it.imi].map(safe_)]);
      }
    } finally {
      lock.releaseLock();
    }
  }
  return { ok: true, items: res.items, hito: res.hito };
}

// たからを 消す（写真は ドライブの ゴミ箱へ。30日は もどせる）
function deleteTakara(pin, id) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const f = findTakara_(text_(id, 60));
    if (!f) return { ok: false };
    try { DriveApp.getFileById(String(f.values[T.FILE])).setTrashed(true); } catch (e) { /* 写真が もう 無い */ }
    f.sheet.deleteRow(f.row);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function saveSettings(pin, s) {
  if (!checkPin_(pin)) return { ok: false };
  SETTING_ROWS.forEach(function (r) {
    if (s[r[0]] === undefined) return;
    let v = s[r[0]];
    if (ONOFF[r[0]]) v = v ? ONOFF[r[0]][0] : ONOFF[r[0]][1];
    if (r[0] === 'places') v = placeList_(Array.isArray(v) ? v.join('・') : v).join('・');
    setSetting_(r[1], v);
  });
  if (s.newPin && /^\d{4}$/.test(String(s.newPin))) setSetting_('暗証番号', String(s.newPin));
  return { ok: true };
}

function sheetRows_(name, header) {
  const tz = Session.getScriptTimeZone();
  return [header].concat(readRows_(name, header).map(function (r) {
    return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy/MM/dd HH:mm') : v; });
  }));
}

// CSV 用（kind：'takara' か 'log'）
function getCsvRows(pin, kind) {
  if (!checkPin_(pin)) return { ok: false };
  return { ok: true, rows: kind === 'takara' ? sheetRows_(SHEET.TAKARA, TAKARA_HEADER) : sheetRows_(SHEET.LOG, LOG_HEADER) };
}

function getBackup(pin) {
  if (!checkPin_(pin)) return { ok: false };
  return { ok: true, data: { app: 'kanjitakara', time: new Date().toISOString(), roster: rosterValues_().filter(function (r) { return String(r[0]).trim(); }).map(function (r) { return [String(r[0]).trim(), String(r[1] || '')]; }), settings: appSettings_() } };
}

function restoreBackup(pin, data) {
  if (!checkPin_(pin)) return { ok: false };
  if (!data || data.app !== 'kanjitakara') return { ok: false };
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

// クイズの きろくを 消す（name が空なら全員）。たから（見つけた かんじ と 写真）は 消さない
function clearRecords(pin, name) {
  if (!checkPin_(pin)) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const log = ss_().getSheetByName(SHEET.LOG);
    const last = log.getLastRow();
    if (last >= 2) {
      const range = log.getRange(2, 1, last - 1, LOG_HEADER.length);
      const keep = name ? range.getValues().filter(function (r) { return String(r[1]).trim() !== name; }) : [];
      range.clearContent();
      if (keep.length) log.getRange(2, 1, keep.length, LOG_HEADER.length).setValues(keep);
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// 動作チェック（先生用画面の「🩺 どうさ チェック」）
function selfCheck(pin) {
  if (!checkPin_(pin)) return { ok: false };
  const out = [];
  const add = function (ok, text) { out.push((ok ? '✅ ' : '⚠ ') + text); };
  add(rosterNames_().length > 0, '名簿：' + rosterNames_().length + '人');
  try { add(true, '写真の フォルダ：' + photoFolder_().getName()); } catch (e) { add(false, '写真の フォルダが 作れません（setup を 実行して 許可して ください）：' + e.message); }
  const key = props_().getProperty('GEMINI_API_KEY');
  add(!!key, key ? 'Gemini の APIキー：あり' : 'Gemini の APIキー：なし（スクリプト プロパティ GEMINI_API_KEY）。手で 入れる 形で 動きます');
  if (key) {
    try {
      const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
      const code = res.getResponseCode();
      if (code !== 200) add(false, 'Gemini に つながりません（' + code + '）');
      else {
        const names = (JSON.parse(res.getContentText()).models || []).map(function (m) { return String(m.name).replace('models/', ''); });
        const custom = props_().getProperty('GEMINI_VISION_MODEL');
        const use = (custom ? [custom] : []).concat(VISION_MODELS).filter(function (m) { return names.indexOf(m) >= 0; });
        add(use.length > 0, use.length ? '写真を 読む モデル：' + use[0] : '写真を 読む モデルが 見つかりません（' + VISION_MODELS.join('・') + '）');
      }
    } catch (e) { add(false, 'Gemini に つながりません：' + e.message); }
  }
  return { ok: true, lines: out };
}

// ---------------------------------------------------------------------
// 集計
// ---------------------------------------------------------------------
function emptyStudent_() { return { found: 0, okd: 0, wait: 0, quiz: 0, quizOk: 0, last: '', kanji: {} }; }

function aggregate_(takaraRows, logRows) {
  const tz = Session.getScriptTimeZone();
  const students = {}, classKanji = {};
  const st = function (n) { return students[n] || (students[n] = emptyStudent_()); };
  const day = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy/MM/dd') : String(v).slice(0, 10); };
  takaraRows.forEach(function (r) {
    const s = st(String(r[T.NAME]).trim());
    s.found++;
    if (String(r[T.STATE]) === STATE.OK) s.okd++; else s.wait++;
    const d = day(r[T.TIME]); if (d > s.last) s.last = d;
  });
  logRows.forEach(function (r) {
    const s = st(String(r[1]).trim());
    const ok = r[4] === '○' ? 1 : 0, label = String(r[2] || '');
    s.quiz++; s.quizOk += ok;
    const d = day(r[0]); if (d > s.last) s.last = d;
    // 1かいで 正かい できなかった かんじ
    if (!ok && label) { s.kanji[label] = (s.kanji[label] || 0) + 1; classKanji[label] = (classKanji[label] || 0) + 1; }
  });
  return { students: students, classKanji: classKanji };
}

function top_(m, n) {
  return Object.keys(m || {}).sort(function (a, b) { return m[b] - m[a]; }).slice(0, n)
    .map(function (k) { return k + '（' + m[k] + '）'; }).join('・');
}

function writeSummary_(agg, names) {
  const sh = ss_().getSheetByName(SHEET.SUM);
  sh.clear();
  const header = ['なまえ', '見つけた かんじ', 'うち OK', 'かくにんまち', 'クイズに 答えた かず', '1かいで せいかいした わりあい', 'つまずいた かんじ（かいすう）', 'さいごの 日'];
  const out = [header];
  names.forEach(function (n) {
    const s = agg.students[n] || emptyStudent_();
    out.push([n, s.found, s.okd, s.wait, s.quiz, s.quiz ? s.quizOk / s.quiz : '', top_(s.kanji, 8), s.last]);
  });
  sh.getRange(1, 1, out.length, header.length).setValues(out);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#fef3c7');
  sh.setFrozenRows(1);
  if (out.length > 1) sh.getRange(2, 6, out.length - 1, 1).setNumberFormat('0%');
  sh.getRange(out.length + 2, 1).setValue('クラスで つまずきが 多い かんじ：' + (top_(agg.classKanji, 10) || 'まだ ありません') +
    '　更新：' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm'));
}
