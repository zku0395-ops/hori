// おくりがなの くに の 点検（node hikarinoishi/tools/checkog.js）
// data/okurigana/okurigana.js を 読み、数・形・漢字の 学年・まちがいの 選択肢を 確かめて、
// data/okurigana/ichiran.md（先生が 見る 一覧）と、data/okurigana/img.js（ある 絵の 一覧）を 作る
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'okurigana');
global.window = {};
require(path.join(dir, 'okurigana.js'));
const Q = window.OKURI_Q || [], errs = [];
// 学年ごとの 漢字（1〜3年は ../kanjiN/data/mondai.js、4年は data/kanji4/mondai.js）
const KG = {};
[1, 2, 3, 4].forEach((g) => {
  window.KANJI_DATA = null;
  const f = g === 4 ? path.join(__dirname, '..', 'data', 'kanji4', 'mondai.js') : path.join(__dirname, '..', '..', 'kanji' + g, 'data', 'mondai.js');
  delete require.cache[require.resolve(f)]; require(f);
  window.KANJI_DATA.STAGES.filter((st) => st.type === 'kanji').forEach((st) => st.kanji.forEach((k) => { KG[k] = g; }));
});
// index.html の ogTag・ogFam と 同じ きまり
const TAG = (no) => (no <= 10 ? 'うごき' : no <= 13 ? 'ようす' : no <= 17 ? 'まちがえやすい' : no <= 23 ? 'かく' : no <= 27 ? 'かたちが かわる' : 'まとめ');
const GO = { く: 'かき', ぐ: 'がぎ', す: 'さし', つ: 'たち', ぬ: 'なに', ぶ: 'ばび', む: 'まみ', る: 'らり', う: 'わい' };
function fam(r) {
  const t = r[9], w = r[4] + r[6], st = w.slice(0, -1), l = w.slice(-1);
  if (t === 'u5') return GO[l] ? [st + GO[l][0] + 'ない', st + GO[l][1] + 'ます'] : null;
  if (t === 'u1') return l === 'る' ? [st + 'ない', st + 'ます'] : null;
  if (t === 'i' || t === 's' || t === 'x') return l === 'い' ? [st + 'く', st + 'かった'] : null;
  return [];
}
if (Q.length !== 300) errs.push('数が 300 では ない：' + Q.length);
const KANA = /^[ぁ-んァ-ヶー。、\s]*$/;
const out = ['# おくりがなの くに　もんだいの 一覧', '', '文は ぜんぶ オリジナルです。漢字は 1〜4年の 字だけです。【 】の ことばを、子どもが えらぶか、送りがなを 書きます。', '',
  '- 「えらぶ」は、正しい 書き方（太字）と まちがいの 書き方から えらびます。', '- 「かく」は、漢字の あとに つづく ひらがなを 書きます。', ''];
Q.forEach((r, i) => {
  const no = Math.floor(i / 10) + 1, [id, form, emo, pre, kj, yomi, oku, post, wrongs, type, ex] = r;
  if (id !== ('00' + (i + 1)).slice(-3)) errs.push('番号が ずれて いる：' + id);
  if (!['e', 'w'].includes(form)) errs.push(id + ' 形：' + form);
  if (!['u5', 'u1', 'i', 's', 'x', 'n0', 'n', 'k'].includes(type)) errs.push(id + ' しゅるい：' + type);
  if (!emo) errs.push(id + ' 絵文字が ない');
  if ([...kj].length !== 1 || !KG[kj]) errs.push(id + ' 1〜4年の 漢字では ない：' + kj);
  if (!KANA.test(pre) || !KANA.test(post) || !pre) errs.push(id + ' まえ・あとに ひらがな・カタカナ いがいの 字：' + pre + ' / ' + post);
  if (!/^[ぁ-ん]+$/.test(yomi)) errs.push(id + ' よみ：' + yomi);
  if (oku && !/^[ぁ-ん]+$/.test(oku)) errs.push(id + ' 送りがな：' + oku);
  if ((type === 'n0') !== !oku) errs.push(id + ' 送りがなの ある・なしと しゅるいが 合わない');
  if (!/[。]$/.test(post)) errs.push(id + ' 文の おわりに「。」が ない');
  const ans = kj + oku;
  if (form === 'e') {
    if (wrongs.length < 1 || wrongs.length > 2) errs.push(id + ' まちがいの 数：' + wrongs.length);
    if (no >= 14 && no <= 17 && wrongs.length !== 2) errs.push(id + ' まちがえやすい ことばは 3つから えらぶ');
    wrongs.forEach((w) => {
      if (w === ans) errs.push(id + ' まちがいが 答えと 同じ：' + w);
      if (w[0] !== kj || !/^[ぁ-ん]*$/.test(w.slice(1))) errs.push(id + ' まちがいの 形：' + w);
    });
    if (new Set(wrongs).size !== wrongs.length) errs.push(id + ' まちがいが 重なって いる');
  } else {
    if (!oku) errs.push(id + ' かく もんだいに 送りがなが ない');
    if (wrongs.length) errs.push(id + ' かく もんだいに まちがいは いらない');
  }
  if (type === 'k' && !ex) errs.push(id + ' もとの 形が ない');
  if (fam(r) === null) errs.push(id + ' 形を かえられない：' + ans);
  if (i % 10 === 0) out.push('', '## ばしょ ' + no + '（' + TAG(no) + '）', '', '| 番号 | 形 | 文 | 正しい 書き方 | まちがい | 漢字の 学年 |', '|---|---|---|---|---|---|');
  out.push('| ' + id + ' | ' + (form === 'e' ? 'えらぶ' : 'かく') + ' | ' + pre + ' 【' + yomi + oku + '】' + post.replace(/^\s/, ' ') + ' | **' + ans + '** | ' + wrongs.join('・') + ' | ' + (KG[kj] || '？') + '年 |');
});
// 同じ 文が 2回 ないか
const seen = {};
Q.forEach((r) => { const k = r[3] + r[4] + r[6] + r[7]; if (seen[k]) errs.push(r[0] + ' 同じ 文が ある：' + seen[k]); seen[k] = r[0]; });
fs.writeFileSync(path.join(dir, 'ichiran.md'), out.join('\n') + '\n');
// 絵（data/okurigana/img/og001.jpg など）。ある 番号だけ 一覧に する
const idir = path.join(dir, 'img'), have = {};
if (fs.existsSync(idir)) fs.readdirSync(idir).forEach((f) => { const m = f.match(/^og(\d{3})\.jpg$/); if (m) have[m[1]] = f; });
fs.writeFileSync(path.join(dir, 'img.js'), '// tools/checkog.js が 作ります（文に 合わせた 絵の 一覧）\nwindow.OKURI_IMG = ' + JSON.stringify(have) + ';\n');
console.log('文 ' + Q.length + 'こ ／ ばしょ ' + Math.ceil(Q.length / 10) + 'こ ／ 絵 ' + Object.keys(have).length + 'こ');
if (errs.length) { console.log(errs.join('\n')); console.log('✖ ' + errs.length + 'こ'); process.exit(1); }
console.log('ぜんぶ OK');
