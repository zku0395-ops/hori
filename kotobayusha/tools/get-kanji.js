// 4年生（202字）・5年生（193字）・6年生（191字）の漢字の 書き順データを KanjiVG から ダウンロードして、
// kotobayusha/tools/kanji4-strokes.json・kanji5-strokes.json・kanji6-strokes.json に 書き出す道具。
// （1〜3年の漢字は kanji1〜3/data/strokes.js に あるので、4〜6年だけ ここで とる。もう ある ファイルは とりなおさない）
// つかいかた：node kotobayusha/tools/get-kanji.js  → そのあと node kotobayusha/tools/make-tegaki-data.js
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

// 同じ表の 第5学年（193字）
const KANJI5 = '圧囲移因永営衛易益液演応往桜可仮価河過快解格確額刊幹慣眼紀基寄規喜技義逆久旧救居許境均禁句型経潔件険検限現減故個護効厚耕航鉱構興講告混査再災妻採際在財罪殺雑酸賛'
  + '士支史志枝師資飼示似識質舎謝授修述術準序招証象賞条状常情織職制性政勢精製税責績接設絶祖素総造像増則測属率損貸態団断築貯張停提程適統堂銅導得毒独任燃能破犯判版'
  + '比肥非費備評貧布婦武復複仏粉編弁保墓報豊防貿暴脈務夢迷綿輸余容略留領歴';
// 同じ表の 第6学年（191字）
const KANJI6 = '胃異遺域宇映延沿恩我灰拡革閣割株干巻看簡危机揮貴疑吸供胸郷勤筋系敬警劇激穴券絹権憲源厳己呼誤后孝皇紅降鋼刻穀骨困砂座済裁策冊蚕至私姿視詞誌磁射捨尺若樹収宗就衆従縦縮熟純処署諸除承将傷障蒸針仁'
  + '垂推寸盛聖誠舌宣専泉洗染銭善奏窓創装層操蔵臓存尊退宅担探誕段暖値宙忠著庁頂腸潮賃痛敵展討党糖届難乳認納脳派拝背肺俳班晩否批秘俵腹奮並陛閉片補暮宝訪亡忘棒枚幕密盟模訳郵優預幼欲翌乱卵覧裏律臨朗論';

(async () => {
  for (const [grade, chars, count] of [[4, KANJI4, 202], [5, KANJI5, 193], [6, KANJI6, 191]]) {
    const file = path.join(__dirname, 'kanji' + grade + '-strokes.json');
    if (fs.existsSync(file)) { console.log(grade + '年：もう ある'); continue; }
    const list = [...chars];
    if (list.length !== count || new Set(list).size !== count) throw new Error(grade + '年の漢字の数が ' + count + ' では ない: ' + list.length + ' / ' + new Set(list).size);
    const out = {};
    for (const ch of list) {
      const code = ch.codePointAt(0).toString(16).padStart(5, '0');
      const svg = await get(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${code}.svg`);
      const ds = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
      if (!ds.length) throw new Error('線が ない: ' + ch);
      out[ch] = ds;
    }
    fs.writeFileSync(file, JSON.stringify(out));
    console.log(grade + '年の漢字', Object.keys(out).length);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
