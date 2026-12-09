// 4年生の漢字（202字）の 書き順データを KanjiVG から ダウンロードして、
// kotobayusha/tools/kanji4-strokes.json に 書き出す道具。
// （1〜3年の漢字は kanji1〜3/data/strokes.js に あるので、4年だけ ここで とる）
// つかいかた：node kotobayusha/tools/get-kanji4.js  → そのあと node kotobayusha/tools/make-tegaki-data.js
// KanjiVG：https://kanjivg.tagaini.net/ （© Ulrich Apel ほか、CC BY-SA 3.0）
const fs = require('fs'), path = require('path'), https = require('https');

// 小学校学習指導要領（平成29年告示）学年別漢字配当表 第4学年（202字）
const KANJI4 = '愛案以衣位茨印英栄媛塩岡億加果貨課芽賀改械害街各覚潟完官管関観願岐希季旗器機議求泣給挙漁共協鏡競極熊訓軍郡群径景芸欠結建健験固功好香候康'
  + '佐差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑唱焼照城縄臣信井成省清静席積折節説浅戦選然争倉巣束側続卒孫帯隊達単置仲沖兆低底的典伝'
  + '徒努灯働特徳栃奈梨熱念敗梅博阪飯飛必票標不夫付府阜富副兵別辺変便包法望牧末満未民無約勇要養浴利陸良料量輪類令冷例連老労録';

const get = url => new Promise((ok, ng) => {
  https.get(url, res => {
    if (res.statusCode !== 200) { res.resume(); return ng(new Error(res.statusCode + ' ' + url)); }
    let t = ''; res.setEncoding('utf8'); res.on('data', d => t += d); res.on('end', () => ok(t));
  }).on('error', ng);
});

(async () => {
  const list = [...KANJI4];
  if (list.length !== 202 || new Set(list).size !== 202) throw new Error('4年の漢字の数が 202 では ない: ' + list.length + ' / ' + new Set(list).size);
  const out = {};
  for (const ch of list) {
    const code = ch.codePointAt(0).toString(16).padStart(5, '0');
    const svg = await get(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${code}.svg`);
    const ds = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
    if (!ds.length) throw new Error('線が ない: ' + ch);
    out[ch] = ds;
  }
  fs.writeFileSync(path.join(__dirname, 'kanji4-strokes.json'), JSON.stringify(out));
  console.log('4年の漢字', Object.keys(out).length);
})().catch(e => { console.error(e.message); process.exit(1); });
