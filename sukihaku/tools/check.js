// データの 点検：node sukihaku/tools/check.js
// ・1つの へやに もの が 20こ（10ペア）あるか、id や なまえが かさならないか
// ・カードの なまえが あるか、漢字が ないか
// ・どの ものにも、あう カードが 3まい いじょう あるか。へやの「あわない カード」が、その へやの ものの「あう カード」に 入って いないか
const path = require('path');
require(path.join(__dirname, '..', 'data', 'sukihaku.js'));
const D = globalThis.SUKIHAKU;
let bad = 0;
const ng = (m) => { console.log('✖ ' + m); bad++; };
const KANJI = /[一-鿿々]/;
const CARD = {};
D.CARDS.forEach(c => {
  if (CARD[c.id]) ng(`カード ${c.id} が かさなって います`);
  CARD[c.id] = c;
  if (KANJI.test(c.t)) ng(`カード ${c.id}：漢字が あります`);
  if (![1, 2, 3, 4, 5].includes(c.k)) ng(`カード ${c.id}：しゅるいが ちがいます`);
  if (!['k', 'd'].includes(c.f)) ng(`カード ${c.id}：あとの ことばが ちがいます`);
});
const ids = new Set(), names = new Set(), used = new Set();
D.ROOMS.forEach(r => {
  const its = D.ITEMS.filter(i => i.r === r.id);
  if (its.length !== 20) ng(`${r.name}：もの が 20こ では ありません（${its.length}）`);
  if (r.ng.length < 4) ng(`${r.name}：あわない カードが 4まい より すくない`);
  r.ng.forEach(id => { if (!CARD[id]) ng(`${r.name}：あわない カード ${id} が ありません`); });
  its.forEach(it => it.ok.forEach(id => { if (r.ng.includes(id)) ng(`${it.n}：あう カード ${id} が、へやの あわない カードに 入って います`); }));
});
D.ITEMS.forEach(it => {
  if (ids.has(it.id)) ng(`${it.id}：id が かさなって います`); ids.add(it.id);
  if (names.has(it.n)) ng(`${it.n}：なまえが かさなって います`); names.add(it.n);
  if (KANJI.test(it.n)) ng(`${it.n}：漢字が あります`);
  if (!D.ROOMS.some(r => r.id === it.r)) ng(`${it.id}：へやが ありません`);
  if (it.ok.length < 3) ng(`${it.n}：あう カードが 3まい より すくない`);
  if (new Set(it.ok).size !== it.ok.length) ng(`${it.n}：おなじ カードが 2かい あります`);
  it.ok.forEach(id => { if (!CARD[id]) ng(`${it.n}：カード ${id} が ありません`); used.add(id); });
});
D.CARDS.forEach(c => { if (!used.has(c.id) && !D.ROOMS.some(r => r.ng.includes(c.id))) ng(`カード ${c.id}（${c.t}）は どこにも つかわれて いません`); });
console.log(bad ? `\n${bad}この もんだいが あります` : `✔ もんだい ありません（へや ${D.ROOMS.length}・もの ${D.ITEMS.length}・カード ${D.CARDS.length}）`);
process.exit(bad ? 1 : 0);
