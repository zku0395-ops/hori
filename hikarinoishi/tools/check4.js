// 4年生の 漢字データの 点検：node hikarinoishi/tools/check4.js
// ・4年生の 202字（学年別漢字配当表）が、もれなく 重ならずに ステージに 入っているか
// ・例文の中の 漢字が、1〜3年生の字と、そのステージまでに習った 4年生の字だけか
// ・ふりがなの ない 漢字が ないか／こたえの読みが、読みの一覧に 入っているか
// ・書き順データが あるか（漢字・こたえの ひらがな）
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const load = (f) => { global.window = {}; eval(fs.readFileSync(f, 'utf8')); return window; };
const learned = new Set(); const STROKES = {};
[1, 2, 3].forEach((g) => {
  const d = path.join(root, 'kanji' + g, 'data');
  load(path.join(d, 'mondai.js')).KANJI_DATA.STAGES.filter((s) => s.type === 'kanji').forEach((s) => s.kanji.forEach((k) => learned.add(k)));
  Object.assign(STROKES, load(path.join(d, 'strokes.js')).KANJI_STROKES);
});
const dir = path.join(__dirname, '..', 'data', 'kanji4');
const { KANJI, STAGES } = load(path.join(dir, 'mondai.js')).KANJI_DATA;
Object.assign(STROKES, load(path.join(dir, 'strokes.js')).KANJI_STROKES);
const GRADE4 = '愛案以衣位茨印英栄媛塩岡億加果貨課芽賀改械害街各覚潟完官管関観願岐希季旗器機議求泣給挙漁共協鏡競極熊訓軍郡群径景芸欠結建健験固功好香候康佐差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑唱焼照城縄臣信井成省清静席積折節説浅戦選然争倉巣束側続卒孫帯隊達単置仲沖兆低底的典伝徒努灯働特徳栃奈梨熱念敗梅博阪飯飛必票標不夫付府阜富副兵別辺変便包法望牧末満未民無約勇要養浴利陸良料量輪類令冷例連老労録';
let bad = 0;
const ng = (...a) => { console.log(...a); bad++; };
const isKanji = (c) => /[一-鿿]/.test(c);
if (learned.size !== 440) ng('1〜3年生の字が 440字でない', learned.size);
const inStages = STAGES.filter((s) => s.type === 'kanji').flatMap((s) => s.kanji);
if (inStages.length !== 202 || new Set(inStages).size !== 202) ng('ステージの字が 202字でない', inStages.length, new Set(inStages).size);
[...GRADE4].forEach((c) => { if (!inStages.includes(c)) ng('ステージに ない字', c); });
inStages.forEach((c) => { if (!GRADE4.includes(c)) ng('4年生の字ではない', c); });
Object.keys(KANJI).forEach((c) => { if (!inStages.includes(c)) ng('ステージに 入っていない データ', c); });
STAGES.filter((s) => s.type === 'review').forEach((r) => r.from.forEach((id) => { if (!STAGES.find((s) => s.id === id)) ng('ふくしゅうの ステージが ない', r.id, id); }));
const checkSentence = (who, s) => {
  [...s.matchAll(/\{(.+?)\|(.+?)\}/g)].forEach((r) => {
    [...r[1]].forEach((c) => { if (!learned.has(c)) ng('まだ習っていない字', who, c, s); });
    if (!/^[ぁ-ゖー]+$/.test(r[2])) ng('ふりがなが ひらがなでない', who, s);
  });
  const plain = s.replace(/\{(.+?)\|(.+?)\}/g, '').replace(/\[(.+?)\]/g, '');
  [...plain].forEach((c) => { if (isKanji(c)) ng('ふりがなのない漢字', who, c, s); });
  if (/\s{2,}|^\s|\s$/.test(s)) ng('空白が おかしい', who, s);
  if (/[{}\[\]|]/.test(plain)) ng('かっこが おかしい', who, s);
};
const seen = new Set();
STAGES.filter((s) => s.type === 'kanji').forEach((st) => {
  st.kanji.forEach((k) => learned.add(k));
  st.kanji.forEach((k) => {
    const d = KANJI[k];
    if (!d) { ng('データなし', k); return; }
    if (d.ex.length !== 3) ng('例文が3つでない', k);
    if (!STROKES[k]) ng('書き順なし', k);
    if (!d.story) ng('なりたちが ない', k);
    [...d.story].forEach((c) => { if (isKanji(c) && !learned.has(c) && !/[艹亻氵扌灬冫飠礻辶阝宀禾罒廴彳刂衤广囗斗糸系戈斤歹頁欠酉]/.test(c)) console.log('（注意）なりたちに ならっていない字', k, c); });
    if (!d.look.length) ng('にている字が ない', k);
    if (new Set(d.look).size !== d.look.length) ng('にている字が かさなる', k);
    d.look.forEach((l) => { if (l === k) ng('にている字に じぶん', k); if (!KANJI[l] && !learned.has(l)) ng('にている字が 1〜4年生の字では ない', k, l); });
    d.ex.forEach((x) => {
      const ms = [...x.s.matchAll(/\[(.+?)\]/g)];
      if (ms.length !== 1 || ms[0][1] !== k) { ng('[ ] が おかしい', k, x.s); return; }
      if (!d.yomi.includes(x.y)) ng('よみが一覧にない', k, x.y);
      if (!x.e) ng('絵が ない', k, x.s);
      [...x.y].forEach((c) => { if (!STROKES[c]) ng('ひらがなの書き順なし', c); });
      if (seen.has(x.s)) ng('おなじ 例文', k, x.s); seen.add(x.s);
      checkSentence(k, x.s);
    });
  });
});
console.log('漢字', Object.keys(KANJI).length, 'ステージ', STAGES.length, '例文', Object.values(KANJI).reduce((n, d) => n + d.ex.length, 0));
console.log(bad ? `⚠ ${bad} か所` : 'OK');
process.exit(bad ? 1 : 0);
