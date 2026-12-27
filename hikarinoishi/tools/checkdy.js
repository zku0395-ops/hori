// おなじ よみの かんじの くに の 点検（node hikarinoishi/tools/checkdy.js）
// data/doyomi/doyomi.js を 読み、数・形・漢字の 学年・よみが 同じか・いみの ことばが あるか を 確かめて、
// data/doyomi/ichiran.md（先生が 見る 一覧）と、data/doyomi/img.js（ある 絵の 一覧）を 作る
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'doyomi');
global.window = {};
require(path.join(dir, 'doyomi.js'));
const Q = window.DOYOMI_Q || [], IMI = window.DOYOMI_IMI || {}, errs = [];
// 学年ごとの 漢字（1〜3年は ../kanjiN/data/mondai.js、4年は data/kanji4/mondai.js）
const KG = {};
[1, 2, 3, 4].forEach((g) => {
  window.KANJI_DATA = null;
  const f = g === 4 ? path.join(__dirname, '..', 'data', 'kanji4', 'mondai.js') : path.join(__dirname, '..', '..', 'kanji' + g, 'data', 'mondai.js');
  delete require.cache[require.resolve(f)]; require(f);
  window.KANJI_DATA.STAGES.filter((st) => st.type === 'kanji').forEach((st) => st.kanji.forEach((k) => { KG[k] = g; }));
});
// index.html の dyTag と 同じ きまり
const TAG = (no) => (no <= 8 ? 'くんよみ' : no <= 14 ? 'おんよみ' : no <= 20 ? 'じゅくご' : no <= 26 ? 'かく' : 'まとめ');
const KANA = /^[ぁ-んァ-ヶー。、0-9\s]*$/, HIRA = /^[ぁ-ん]+$/, isKana = (c) => /[ぁ-んァ-ヶー]/.test(c);
// まちがいの ことば・漢字の うち、答えと して 出て こない ものの よみ（同じ よみか どうかを 確かめる ため）
const YOMI_W = { '会わせる': 'あわせる', '速く': 'はやく', '変わって': 'かわって', '代わる': 'かわる', '始めて': 'はじめて', '初めて': 'はじめて', '使命': 'しめい', '付く': 'つく' };
const ON_W = { '高': 'こう', '子': 'し', '深': 'しん', '青': 'せい', '声': 'せい', '冬': 'とう', '当': 'とう', '用': 'よう', '洋': 'よう', '課': 'か', '器': 'き', '好': 'こう', '心': 'しん', '身': 'しん', '星': 'せい', '生': 'せい' };
// ことばと よみを 1字ずつに 分ける。合わない ときは null
function parts(word, yomi, id) {
  const cs = [...word], ys = String(yomi).split('|');
  if (cs.length !== ys.length) { errs.push(id + ' ことばと よみの 数が 合わない：' + word + ' / ' + yomi); return null; }
  let ok = true;
  cs.forEach((c, i) => {
    if (isKana(c)) { if (ys[i] !== c) { errs.push(id + ' ひらがなの 字の よみが ちがう：' + c + ' / ' + ys[i]); ok = false; } }
    else if (!KG[c]) { errs.push(id + ' 1〜4年の 漢字では ない：' + c); ok = false; }
    else if (!HIRA.test(ys[i])) { errs.push(id + ' よみ：' + ys[i]); ok = false; }
  });
  return ok ? cs.map((c, i) => [c, ys[i]]) : null;
}
// ことば → よみ（答えに 出て くる もの）、漢字 → おんよみ（おんよみ・じゅくごの 行から）
const WY = Object.assign({}, YOMI_W), ON = {};
Object.keys(ON_W).forEach((k) => { ON[k] = new Set([ON_W[k]]); });
Q.forEach((r) => {
  const cs = [...r[4]], ys = String(r[5]).split('|'); if (cs.length !== ys.length) return;
  WY[r[4]] = ys.join('');
  if (r[2] !== 'k') cs.forEach((c, i) => { if (!isKana(c)) (ON[c] = ON[c] || new Set()).add(ys[i].replace(/っ$/, '')); });
});
const rubyMd = (ps, tk) => ps.map(([c, y]) => (c === y ? c : c === tk ? '**' + c + '**（' + y + '）' : c + '（' + y + '）')).join('');
const KIND = { k: 'くん', o: 'おん', j: 'じゅくご' };
if (Q.length !== 300) errs.push('数が 300 では ない：' + Q.length);
const out = ['# おなじ よみの かんじの くに　もんだいの 一覧', '', '文は ぜんぶ オリジナルです。漢字は 1〜4年の 字だけです。読みが 同じで、意味が ちがう 漢字（ことば）を、文に 合わせて えらぶか、書きます。', '',
  '- 「えらぶ」は、正しい 漢字（ことば）と、**同じ 読みの べつの 漢字（ことば）** 1〜2つから えらびます。',
  '- 「かく」は、太字の 漢字 1字を、書き順どおりに 書きます。',
  '- 「いみ」は、ヒントと、まちがえた ときの 声かけに 出る ことばです。',
  '- **見て いただきたい こと**：①どちらの 漢字でも 合って しまう 文が ないか。②学年より 先の よみかたが ないか。③「いみ」の ことばが、子どもに 分かるか。', ''];
Q.forEach((r, i) => {
  const no = Math.floor(i / 10) + 1, [id, form, kind, mae, word, yomi, ato, tk, wrongs] = r, pos = i % 10;
  if (id !== ('00' + (i + 1)).slice(-3)) errs.push('番号が ずれて いる：' + id);
  if (!['e', 'w'].includes(form)) errs.push(id + ' 形：' + form);
  if (!KIND[kind]) errs.push(id + ' しゅるい：' + kind);
  if (!mae || !KANA.test(mae) || !KANA.test(ato)) errs.push(id + ' まえ・あとに ひらがな・カタカナ いがいの 字：' + mae + ' / ' + ato);
  if (!/。$/.test(ato)) errs.push(id + ' 文の おわりに「。」が ない');
  const ps = parts(word, yomi, id), kana = ps ? ps.map((p) => p[1]).join('') : '';
  let ans = word, imi = IMI[word];
  if (tk) {
    if ([...word].filter((c) => c === tk).length !== 1 || !KG[tk]) errs.push(id + ' 目あての 漢字が ことばに 1つ だけ 入って いない：' + tk);
    ans = tk; if (kind !== 'k' || form === 'e') imi = IMI[tk];
  }
  if (!imi) errs.push(id + ' 答えの いみが ない：' + (tk && (kind !== 'k' || form === 'e') ? tk : word));
  const ty = tk && ps ? (ps.find((p) => p[0] === tk) || [])[1] : '';
  if (form === 'e') {
    if (wrongs.length < 1 || wrongs.length > 2) errs.push(id + ' まちがいの 数：' + wrongs.length);
    if (new Set(wrongs).size !== wrongs.length) errs.push(id + ' まちがいが 重なって いる');
    if (kind === 'o' ? !tk : !!tk) errs.push(id + ' おんよみは 漢字 1字、くんよみ・じゅくごは ことばを えらぶ');
    wrongs.forEach((w) => {
      if (w === ans) errs.push(id + ' まちがいが 答えと 同じ：' + w);
      if (!IMI[w]) errs.push(id + ' まちがいの いみが ない：' + w);
      [...w].forEach((c) => { if (!isKana(c) && !KG[c]) errs.push(id + ' まちがいに 1〜4年の 漢字では ない 字：' + c); });
      if (tk) {
        if ([...w].length !== 1) errs.push(id + ' まちがいは 漢字 1字に する：' + w);
        else if (!ON[w] || !ON[w].has(ty.replace(/っ$/, ''))) errs.push(id + ' まちがいの 漢字の よみが 同じか 分からない：' + w + '（' + ty + '）');
        if ([...word].includes(w)) errs.push(id + ' まちがいの 漢字が ことばの 中に ある：' + w);
      } else if (!WY[w]) errs.push(id + ' まちがいの ことばの よみが 分からない：' + w);
      else if (WY[w] !== kana) errs.push(id + ' まちがいの ことばの よみが ちがう：' + w + '（' + WY[w] + ' / ' + kana + '）');
    });
  } else {
    if (wrongs.length) errs.push(id + ' かく もんだいに まちがいは いらない');
    if (!tk) errs.push(id + ' かく もんだいには 目あての 漢字が いる');
  }
  // ばしょごとの きまり
  if (no <= 8 && (form !== 'e' || kind !== 'k')) errs.push(id + ' ばしょ 1〜8 は くんよみを えらぶ');
  if (no >= 9 && no <= 14 && (form !== 'e' || kind !== 'o')) errs.push(id + ' ばしょ 9〜14 は おんよみを えらぶ');
  if (no >= 15 && no <= 20 && (form !== 'e' || kind !== 'j')) errs.push(id + ' ばしょ 15〜20 は じゅくごを えらぶ');
  if (no >= 21 && no <= 26 && form !== 'w') errs.push(id + ' ばしょ 21〜26 は かく');
  if (no >= 27 && form !== (pos < 7 ? 'e' : 'w')) errs.push(id + ' まとめは えらぶ 7もん → かく 3もん');
  if (i % 10 === 0) out.push('', '## ばしょ ' + no + '（' + TAG(no) + '）', '', '| 番号 | 形 | 文 | 答え | まちがい | しゅるい | 漢字の 学年 | いみ |', '|---|---|---|---|---|---|---|---|');
  out.push('| ' + id + ' | ' + (form === 'e' ? 'えらぶ' : 'かく') + ' | ' + mae + ' ' + (ps ? rubyMd(ps, tk) : word) + ato + ' | **' + ans + '** | ' + wrongs.join('・') + ' | ' + KIND[kind] + ' | ' + [...word].filter((c) => KG[c]).map((c) => KG[c]).join('・') + '年 | ' + (imi || '') + ' |');
});
// 同じ 文が 2回 ないか
const seen = {};
Q.forEach((r) => { const k = r[3] + r[4] + r[6]; if (seen[k]) errs.push(r[0] + ' 同じ 文が ある：' + seen[k]); seen[k] = r[0]; });
// つかって いない いみ
const used = new Set(); Q.forEach((r) => { used.add(r[4]); if (r[7]) used.add(r[7]); r[8].forEach((w) => used.add(w)); });
Object.keys(IMI).forEach((k) => { if (!used.has(k)) errs.push('つかって いない いみ：' + k); });
out.push('', '## いみの ことば', '', '| ことば・漢字 | いみ |', '|---|---|');
Object.keys(IMI).forEach((k) => out.push('| ' + k + ' | ' + IMI[k] + ' |'));
fs.writeFileSync(path.join(dir, 'ichiran.md'), out.join('\n') + '\n');
// 絵（data/doyomi/img/dy001.jpg など）。ある 番号だけ 一覧に する
const idir = path.join(dir, 'img'), have = {};
if (fs.existsSync(idir)) fs.readdirSync(idir).forEach((f) => { const m = f.match(/^dy(\d{3})\.jpg$/); if (m) have[m[1]] = f; });
fs.writeFileSync(path.join(dir, 'img.js'), '// tools/checkdy.js が 作ります（文に 合わせた 絵の 一覧）\nwindow.DOYOMI_IMG = ' + JSON.stringify(have) + ';\n');
// かく 漢字（書き順の データが いる）
console.log('かく 漢字：' + [...new Set(Q.filter((r) => r[1] === 'w').map((r) => r[7]))].join(''));
console.log('文 ' + Q.length + 'こ ／ ばしょ ' + Math.ceil(Q.length / 10) + 'こ ／ 絵 ' + Object.keys(have).length + 'こ');
if (errs.length) { console.log(errs.join('\n')); console.log('✖ ' + errs.length + 'こ'); process.exit(1); }
console.log('ぜんぶ OK');
