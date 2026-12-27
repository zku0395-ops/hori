// かんじの おと・くんの くに の 点検（node hikarinoishi/tools/checkyk.js）
// data/onkun/onkun.js を 読み、数・形・漢字の 学年・よみの くぎり・まちがいの 選択肢を 確かめて、
// data/onkun/ichiran.md（先生が 見る 一覧）と、data/onkun/img.js（ある 絵の 一覧）を 作る
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'onkun');
global.window = {};
require(path.join(dir, 'onkun.js'));
const Q = window.ONKUN_Q || [], errs = [];
// 学年ごとの 漢字（1〜3年は ../kanjiN/data/mondai.js、4年は data/kanji4/mondai.js）
const KG = {};
[1, 2, 3, 4].forEach((g) => {
  window.KANJI_DATA = null;
  const f = g === 4 ? path.join(__dirname, '..', 'data', 'kanji4', 'mondai.js') : path.join(__dirname, '..', '..', 'kanji' + g, 'data', 'mondai.js');
  delete require.cache[require.resolve(f)]; require(f);
  window.KANJI_DATA.STAGES.filter((st) => st.type === 'kanji').forEach((st) => st.kanji.forEach((k) => { KG[k] = g; }));
});
// index.html の ykTag と 同じ きまり
const TAG = (no) => (no <= 8 ? 'くんよみ' : no <= 16 ? 'おんよみ' : no <= 22 ? 'くらべる' : no <= 27 ? 'かく' : 'まとめ');
const KANA = /^[ぁ-んァ-ヶー。、\s]*$/, HIRA = /^[ぁ-ん]+$/, isKana = (c) => /[ぁ-んァ-ヶー]/.test(c);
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
const rubyMd = (ps, tk) => ps.map(([c, y]) => (c === y ? c : c === tk ? '**' + c + '**（' + y + '）' : c + '（' + y + '）')).join('');
if (Q.length !== 300) errs.push('数が 300 では ない：' + Q.length);
const out = ['# かんじの おと・くんの くに　もんだいの 一覧', '', '文は ぜんぶ オリジナルです。漢字は 1〜4年の 字だけです。太字の 漢字の よみかたを、子どもが えらぶか、ひらがなで 書きます。', '',
  '- 「えらぶ」は、正しい よみかたと、まちがい 2つの 3つから えらびます。まちがいの 1つめは 同じ 漢字の べつの よみかた、2つめは にた 漢字の よみかたです。',
  '- 「かく」は、太字の 漢字の よみかたを ひらがなで 書きます。',
  '- 「くらべる」の ばしょでは、同じ 漢字の べつの よみかたの れいを、もんだいの 上に 出します。',
  '- **見て いただきたい こと**：よみかたが、教科書で 習う よみかたと 合って いるか（学年より 先の よみかたが ないか）。', ''];
Q.forEach((r, i) => {
  const no = Math.floor(i / 10) + 1, [id, form, mae, word, yomi, ato, wrongs, kind, tk, ref] = r, pos = i % 10;
  if (id !== ('00' + (i + 1)).slice(-3)) errs.push('番号が ずれて いる：' + id);
  if (!['e', 'w'].includes(form)) errs.push(id + ' 形：' + form);
  if (!['k', 'o'].includes(kind)) errs.push(id + ' しゅるい：' + kind);
  if (!mae || !KANA.test(mae) || !KANA.test(ato)) errs.push(id + ' まえ・あとに ひらがな・カタカナ いがいの 字：' + mae + ' / ' + ato);
  if (!/。$/.test(ato)) errs.push(id + ' 文の おわりに「。」が ない');
  const ps = parts(word, yomi, id);
  if ([...word].filter((c) => c === tk).length !== 1 || !KG[tk]) errs.push(id + ' 目あての 漢字が ことばに 1つ だけ 入って いない：' + tk);
  const ans = ps ? (ps.find((p) => p[0] === tk) || [])[1] : '';
  if (ps && !ans) errs.push(id + ' 答えが ない');
  if (form === 'e') {
    if (wrongs.length !== 2) errs.push(id + ' まちがいの 数：' + wrongs.length);
    wrongs.forEach((w) => { if (w === ans) errs.push(id + ' まちがいが 答えと 同じ：' + w); if (!HIRA.test(w)) errs.push(id + ' まちがいの 形：' + w); });
    if (new Set(wrongs).size !== wrongs.length) errs.push(id + ' まちがいが 重なって いる');
    // こたえが 見えて しまわないか（ほかの 字の ふりがなと 同じ まちがいは 出さない）
    if (ps) ps.forEach(([c, y]) => { if (c !== tk && c !== y && wrongs.includes(y)) errs.push(id + ' まちがいが、ほかの 字の ふりがなと 同じ：' + y); });
  } else if (wrongs.length) errs.push(id + ' かく もんだいに まちがいは いらない');
  // ばしょごとの きまり
  if (no <= 8 && (form !== 'e' || kind !== 'k')) errs.push(id + ' ばしょ 1〜8 は くんよみを えらぶ');
  if (no >= 9 && no <= 16 && (form !== 'e' || kind !== 'o')) errs.push(id + ' ばしょ 9〜16 は おんよみを えらぶ');
  if (no >= 17 && no <= 22 && (form !== 'e' || !ref)) errs.push(id + ' ばしょ 17〜22 は くらべる ことばが いる');
  if ((no < 17 || no > 22) && ref) errs.push(id + ' くらべる ことばは ばしょ 17〜22 だけ');
  if (no >= 23 && no <= 27 && form !== 'w') errs.push(id + ' ばしょ 23〜27 は かく');
  if (no >= 28 && form !== (pos < 7 ? 'e' : 'w')) errs.push(id + ' まとめは えらぶ 7もん → かく 3もん');
  let refMd = '';
  if (ref) {
    const rp = parts(ref[0], ref[1], id + '（くらべる）');
    if (!KANA.test(ref[2])) errs.push(id + ' くらべる ことばの つづき：' + ref[2]);
    if (rp) {
      const ry = (rp.find((p) => p[0] === tk) || [])[1];
      if (!ry) errs.push(id + ' くらべる ことばに 目あての 漢字が ない');
      if (ry === ans) errs.push(id + ' くらべる ことばの よみが 答えと 同じ');
      if (wrongs[0] !== ry) errs.push(id + ' まちがいの 1つめは、くらべる ことばの よみに する：' + ry);
      refMd = rubyMd(rp, tk) + ref[2];
    }
  }
  if (i % 10 === 0) out.push('', '## ばしょ ' + no + '（' + TAG(no) + '）', '', '| 番号 | 形 | 文 | 答え | まちがい | しゅるい | 漢字の 学年 |' + (ref ? ' くらべる ことば |' : ''), '|---|---|---|---|---|---|---|' + (ref ? '---|' : ''));
  out.push('| ' + id + ' | ' + (form === 'e' ? 'えらぶ' : 'かく') + ' | ' + mae + ' ' + (ps ? rubyMd(ps, tk) : word) + ato + ' | **' + ans + '** | ' + wrongs.join('・') + ' | ' + (kind === 'k' ? 'くん' : 'おん') + ' | ' + [...word].filter((c) => KG[c]).map((c) => KG[c]).join('・') + '年 |' + (ref ? ' ' + refMd + ' |' : ''));
});
// 同じ 文が 2回 ないか
const seen = {};
Q.forEach((r) => { const k = r[2] + r[3] + r[5] + r[8]; if (seen[k]) errs.push(r[0] + ' 同じ 文が ある：' + seen[k]); seen[k] = r[0]; });
fs.writeFileSync(path.join(dir, 'ichiran.md'), out.join('\n') + '\n');
// 絵（data/onkun/img/yk001.jpg など）。ある 番号だけ 一覧に する
const idir = path.join(dir, 'img'), have = {};
if (fs.existsSync(idir)) fs.readdirSync(idir).forEach((f) => { const m = f.match(/^yk(\d{3})\.jpg$/); if (m) have[m[1]] = f; });
fs.writeFileSync(path.join(dir, 'img.js'), '// tools/checkyk.js が 作ります（文に 合わせた 絵の 一覧）\nwindow.ONKUN_IMG = ' + JSON.stringify(have) + ';\n');
console.log('文 ' + Q.length + 'こ ／ ばしょ ' + Math.ceil(Q.length / 10) + 'こ ／ 絵 ' + Object.keys(have).length + 'こ');
if (errs.length) { console.log(errs.join('\n')); console.log('✖ ' + errs.length + 'こ'); process.exit(1); }
console.log('ぜんぶ OK');
