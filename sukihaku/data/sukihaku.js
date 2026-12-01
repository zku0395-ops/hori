// ホネホネかんちょうの すきすき はくぶつかん：へや・もの・りゆうの カード の データ
// （index.html が GitHub Pages から よみこみます。点検：node sukihaku/tools/check.js）
(function () {
  // ---------------------------------------------------------------------
  // りゆうの カードの しゅるい（色わけ）
  // ---------------------------------------------------------------------
  const KINDS = [
    { id: 1, name: 'みため', e: '👀', bg: '#dbeafe', bd: '#2563eb', ask: 'いろや かたち、おおきさは どう？' },
    { id: 2, name: 'あじ・におい', e: '👅', bg: '#fee2e2', bd: '#dc2626', ask: 'あじや においは どう？' },
    { id: 3, name: 'おと・さわった かんじ', e: '✋', bg: '#dcfce7', bd: '#16a34a', ask: 'さわると どんな かんじ？ どんな おとが する？' },
    { id: 4, name: 'できること', e: '💪', bg: '#ffedd5', bd: '#ea580c', ask: 'なにが できる？' },
    { id: 5, name: 'きもち', e: '💗', bg: '#fce7f3', bd: '#db2777', ask: 'どんな きもちに なる？' },
  ];

  // ---------------------------------------------------------------------
  // りゆうの カード：なまえ｜ことば｜しゅるい｜あとに つづく ことば（k＝からです、d＝だからです）
  // ---------------------------------------------------------------------
  const CARDS = `
kawaii|かわいい|1|k
kakko|かっこいい|1|k
kirei|きれい|1|d
ookii|おおきい|1|k
chiisai|ちいさい|1|k
marui|まるい|1|k
nagai|ながい|1|k
iro|カラフル|1|d
tsuyosou|つよそう|1|d
hikaru|ぴかぴか ひかる|1|k
amai|あまい|2|k
karai|からい|2|k
suppai|あまずっぱい|2|k
oishii|おいしい|2|k
tsumetai|つめたい|2|k
shoppai|しょっぱい|2|k
nioi|いい におい|2|d
juicy|ジューシー|2|d
iroiro|いろいろな あじが ある|2|k
fuwa|ふわふわ|3|d
saku|サクサク|3|d
mochi|もちもち|3|d
tsuru|つるつる|3|d
pari|パリパリ|3|d
toro|とろとろ|3|d
shizuka|しずか|3|d
nigiyaka|にぎやか|3|d
yawa|やわらかい|3|k
katai|かたい|3|k
suzushii|すずしい|3|k
attaka|あたたかい|3|k
oto|いい おとが する|3|k
hayai|はやい|4|k
tobu|そらを とべる|4|k
oyogu|およげる|4|k
noreru|たくさん のれる|4|k
minna|いっしょに あそべる|4|k
hitori|ひとりで できる|4|k
sugu|すぐ たべられる|4|k
ugoku|からだを うごかせる|4|k
tsukuru|じぶんで つくれる|4|k
tsuyoi|つよい|4|k
kashikoi|かしこい|4|k
tooku|とおくへ いける|4|k
tasuke|ひとを たすける|4|k
hakobu|ものを はこべる|4|k
takai|たかい ところに いける|4|k
onaka|おなかが いっぱいに なる|4|k
asoberu|そとで あそべる|4|k
yuki|ゆきで あそべる|4|k
yasumi|おやすみが ある|4|k
tsukamaeru|つかまえられる|4|k
jump|たかく とべる|4|k
kakeru|すきな えが かける|4|k
utau|うたを うたえる|4|k
tanoshii|たのしい|5|k
waku|わくわく する|5|k
genki|げんきが でる|5|k
hotto|ほっと する|5|k
ureshii|うれしい|5|k
omoshiroi|おもしろい|5|k
kimochi|きもちが いい|5|k
doki|どきどき する|5|k
tokui|とくい|5|d
yasashii|やさしい|5|k
`.trim().split('\n').map(l => { const [id, t, k, f] = l.split('|'); return { id, t, k: Number(k), f }; });

  // ---------------------------------------------------------------------
  // へや（てんじしつ）。ng：その へやの ものには あわない カード（ステージ②で まぜる）
  // id は 記録に つかうので かえない
  // ---------------------------------------------------------------------
  const ROOMS = [
    { id: 't', no: 1, name: 'たべもの', e: '🍛', col: '#f97316', bg: '#ffedd5', ng: ['tobu', 'hayai', 'noreru', 'kashikoi', 'oyogu'] },
    { id: 'o', no: 2, name: 'おやつ', e: '🍰', col: '#ec4899', bg: '#fce7f3', ng: ['tobu', 'hayai', 'noreru', 'tsuyoi', 'oyogu'] },
    { id: 'd', no: 3, name: 'どうぶつ', e: '🐶', col: '#ca8a04', bg: '#fef9c3', ng: ['amai', 'karai', 'saku', 'noreru', 'sugu'] },
    { id: 'n', no: 4, name: 'のりもの', e: '🚃', col: '#2563eb', bg: '#dbeafe', ng: ['amai', 'karai', 'fuwa', 'mochi', 'sugu'] },
    { id: 's', no: 5, name: 'あそび', e: '⚽', col: '#16a34a', bg: '#dcfce7', ng: ['amai', 'karai', 'tobu', 'mochi', 'oishii'] },
    { id: 'k', no: 6, name: 'きせつ・ぎょうじ', e: '🌸', col: '#db2777', bg: '#ffe4e6', ng: ['karai', 'noreru', 'kashikoi', 'saku', 'hayai'] },
    { id: 'g', no: 7, name: 'がっこう', e: '🏫', col: '#7c3aed', bg: '#ede9fe', ng: ['tobu', 'noreru', 'tsuyosou', 'hikaru', 'tooku'] },
    { id: 'm', no: 8, name: 'きょうりゅう・むし', e: '🦖', col: '#0d9488', bg: '#ccfbf1', ng: ['amai', 'oishii', 'noreru', 'fuwa', 'sugu'] },
  ];

  // ---------------------------------------------------------------------
  // もの：id｜なまえ｜絵文字（絵が ない ときに 出す）｜あう カード
  // 01と02、03と04 … が くらべる ペア。id は 記録と 絵の なまえに つかうので かえない
  // ---------------------------------------------------------------------
  const ITEMS = `
t01|カレーライス|🍛|karai oishii genki onaka
t02|ラーメン|🍜|attaka oishii tsuru iroiro
t03|ハンバーグ|🍔|juicy oishii yawa onaka
t04|からあげ|🍗|saku juicy oishii ureshii
t05|おにぎり|🍙|sugu oishii tsukuru iroiro
t06|サンドイッチ|🥪|sugu yawa iroiro oishii
t07|うどん|🍲|attaka tsuru mochi oishii
t08|スパゲッティ|🍝|oishii iroiro tsuru ureshii
t09|すし|🍣|oishii iroiro kirei ureshii
t10|ピザ|🍕|marui oishii iroiro toro
t11|やきそば|🥡|oishii nioi genki onaka
t12|たこやき|🐙|marui attaka toro oishii
t13|オムライス|🍳|fuwa oishii kirei ureshii
t14|チャーハン|🥘|oishii nioi sugu onaka
t15|パン|🍞|fuwa nioi yawa iroiro
t16|ごはん|🍚|mochi attaka oishii genki
t17|やきにく|🥩|juicy nioi oishii genki
t18|やきざかな|🐟|oishii nioi genki shoppai
t19|シチュー|🫕|attaka toro oishii hotto
t20|みそしる|🥣|attaka hotto oishii nioi
o01|ケーキ|🍰|amai fuwa kirei ureshii
o02|ドーナツ|🍩|amai marui fuwa iroiro
o03|アイスクリーム|🍦|tsumetai amai iroiro toro
o04|かきごおり|🍧|tsumetai amai kirei suzushii
o05|チョコレート|🍫|amai toro oishii genki
o06|クッキー|🍪|saku amai tsukuru iroiro
o07|プリン|🍮|amai tsuru yawa toro
o08|ゼリー|🍨|tsumetai tsuru kirei amai
o09|ポテトチップス|🍟|pari shoppai oishii iroiro
o10|せんべい|🍘|pari katai shoppai nioi
o11|あめ|🍬|amai iroiro kirei marui
o12|ガム|🫧|amai iroiro nioi tanoshii
o13|だんご|🍡|mochi amai marui oishii
o14|たいやき|🎏|amai attaka kawaii oishii
o15|ホットケーキ|🥞|fuwa amai attaka tsukuru
o16|クレープ|🌯|amai yawa iroiro kirei
o17|りんご|🍎|amai suppai marui juicy
o18|バナナ|🍌|amai sugu yawa nagai
o19|いちご|🍓|amai suppai kawaii kirei
o20|みかん|🍊|amai suppai juicy sugu
d01|いぬ|🐶|kawaii kashikoi minna hayai
d02|ねこ|🐱|kawaii fuwa shizuka yawa
d03|ライオン|🦁|tsuyoi kakko ookii hayai
d04|トラ|🐯|tsuyoi kakko hayai ookii
d05|ゾウ|🐘|ookii tsuyoi yasashii kashikoi
d06|キリン|🦒|nagai ookii kawaii yasashii
d07|うさぎ|🐰|kawaii fuwa jump shizuka
d08|ハムスター|🐹|kawaii chiisai fuwa marui
d09|パンダ|🐼|kawaii marui fuwa omoshiroi
d10|コアラ|🐨|kawaii fuwa shizuka yasashii
d11|ペンギン|🐧|kawaii oyogu omoshiroi marui
d12|イルカ|🐬|oyogu kashikoi hayai jump
d13|さる|🐵|kashikoi omoshiroi kawaii takai
d14|ゴリラ|🦍|tsuyoi ookii kakko kashikoi
d15|うま|🐴|hayai kakko ookii kirei
d16|うし|🐮|ookii yasashii kawaii tsuyoi
d17|インコ|🦜|kawaii tobu iro chiisai
d18|きんぎょ|🐠|oyogu kirei kawaii chiisai
d19|カメ|🐢|kawaii oyogu katai shizuka
d20|カエル|🐸|jump kawaii oyogu omoshiroi
n01|でんしゃ|🚃|noreru hayai nagai kakko
n02|バス|🚌|noreru ookii tooku kakko
n03|しんかんせん|🚄|hayai kakko nagai tooku
n04|ひこうき|✈️|tobu hayai tooku ookii
n05|しょうぼうしゃ|🚒|kakko tasuke ookii tsuyosou
n06|パトカー|🚓|kakko tasuke hayai hikaru
n07|きゅうきゅうしゃ|🚑|tasuke hayai kakko hikaru
n08|ごみしゅうしゅうしゃ|🚛|hakobu ookii kakko tsuyosou
n09|じてんしゃ|🚲|ugoku kimochi hayai tooku
n10|いちりんしゃ|🛞|ugoku kakko tanoshii omoshiroi
n11|ふね|🚢|ookii noreru tooku kakko
n12|ヨット|⛵|kirei kimochi shizuka kakko
n13|ロケット|🚀|hayai tobu kakko waku
n14|ヘリコプター|🚁|tobu kakko tasuke takai
n15|トラック|🚚|hakobu ookii tsuyosou kakko
n16|ショベルカー|🚜|tsuyoi kakko ookii omoshiroi
n17|タクシー|🚕|tooku kakko shizuka hayai
n18|オートバイ|🏍️|hayai kakko kimochi tooku
n19|モノレール|🚝|takai noreru kakko shizuka
n20|ロープウェイ|🚡|takai kimochi waku shizuka
s01|サッカー|⚽|minna ugoku tanoshii kakko
s02|ドッジボール|🏐|minna ugoku doki tanoshii
s03|おにごっこ|🏃|minna ugoku doki asoberu
s04|かくれんぼ|🙈|minna doki waku omoshiroi
s05|ブランコ|🎢|kimochi tanoshii hitori takai
s06|すべりだい|🛝|hayai tanoshii waku takai
s07|なわとび|🪢|ugoku hitori tokui genki
s08|てつぼう|🤸|ugoku kakko tokui hitori
s09|おえかき|🖼️|kakeru hitori tanoshii shizuka
s10|おりがみ|🦢|tsukuru kirei hitori shizuka
s11|ブロック|🧱|tsukuru tanoshii kakko hitori
s12|パズル|🧩|hitori omoshiroi shizuka ureshii
s13|ゲーム|🎮|omoshiroi waku minna tanoshii
s14|ほん|📕|omoshiroi shizuka hitori waku
s15|トランプ|🃏|minna omoshiroi doki tanoshii
s16|かるた|🎴|minna tokui doki tanoshii
s17|プール|🏊|oyogu tsumetai kimochi ugoku
s18|すなば|🏖️|tsukuru minna tanoshii asoberu
s19|うた|🎤|utau tanoshii genki kimochi
s20|ダンス|💃|ugoku tanoshii kakko genki
k01|なつ|🌻|oyogu asoberu yasumi genki
k02|ふゆ|⛄|yuki yasumi kirei waku
k03|はる|🌸|attaka kirei kimochi ureshii
k04|あき|🍁|suzushii kirei kimochi iro
k05|うみ|🌊|oyogu ookii kirei kimochi
k06|やま|⛰️|takai kimochi ookii suzushii
k07|はなび|🎆|kirei ookii waku iro
k08|ゆきだるま|☃️|kawaii tsukuru marui yuki
k09|おはなみ|💮|kirei tanoshii attaka ureshii
k10|もみじがり|🍂|kirei iro suzushii kimochi
k11|クリスマス|🎄|waku kirei ureshii tanoshii
k12|おしょうがつ|🎍|yasumi tanoshii ureshii waku
k13|えんそく|🎒|waku tanoshii asoberu minna
k14|うんどうかい|🏁|ugoku doki genki minna
k15|たんじょうび|🎂|ureshii waku tanoshii amai
k16|なつまつり|🏮|nigiyaka tanoshii waku kirei
k17|あめの ひ|☔|shizuka suzushii hotto oto
k18|はれの ひ|☀️|asoberu kimochi genki attaka
k19|あさ|🌅|kimochi genki suzushii kirei
k20|よる|🌙|shizuka kirei hotto suzushii
g01|こくご|📖|omoshiroi tokui tanoshii waku
g02|さんすう|🔢|tokui omoshiroi tanoshii ureshii
g03|ずこう|✂️|kakeru tsukuru tanoshii tokui
g04|おんがく|🎵|utau tanoshii oto genki
g05|たいいく|🤾|ugoku tanoshii genki tokui
g06|せいかつ|🌱|omoshiroi tanoshii waku asoberu
g07|きゅうしょく|🍱|oishii iroiro genki onaka
g08|やすみじかん|⏰|minna asoberu tanoshii ugoku
g09|あげパン|🥖|amai saku oishii ureshii
g10|わかめごはん|🍙|oishii shoppai genki nioi
g11|としょしつ|📚|shizuka omoshiroi hotto waku
g12|たいいくかん|🏟️|ookii ugoku minna tanoshii
g13|えんぴつ|✏️|nagai kakeru kakko
g14|クレヨン|🖍️|iro kakeru kirei yawa
g15|ねんど|🏺|tsukuru yawa tanoshii kimochi
g16|えのぐ|🎨|iro kakeru kirei tanoshii
g17|そうじ|🧹|kimochi ugoku tokui ureshii
g18|きゅうしょくとうばん|🥄|tokui ureshii tanoshii kakko
g19|うんどうじょう|🏫|ookii asoberu ugoku minna
g20|きょうしつ|🪑|shizuka hotto minna tanoshii
m01|ティラノサウルス|🦖|tsuyoi kakko ookii hayai
m02|トリケラトプス|🦏|kakko tsuyosou katai ookii
m03|プテラノドン|🦅|tobu kakko ookii hayai
m04|ステゴサウルス|🦎|kakko ookii katai tsuyosou
m05|ブラキオサウルス|🦕|ookii nagai yasashii kakko
m06|アンキロサウルス|🐊|katai tsuyoi kakko tsuyosou
m07|カブトムシ|🪲|tsuyoi kakko katai tsukamaeru
m08|クワガタ|🦂|kakko tsuyoi hayai tsukamaeru
m09|チョウ|🦋|kirei tobu iro kawaii
m10|トンボ|🦟|tobu hayai kakko tsukamaeru
m11|セミ|🌳|nigiyaka tobu tsukamaeru genki
m12|バッタ|🦗|jump tsukamaeru hayai kakko
m13|テントウムシ|🐞|kawaii chiisai marui tobu
m14|ホタル|✨|hikaru kirei chiisai shizuka
m15|カマキリ|🗡️|kakko tsuyoi tsuyosou tsukamaeru
m16|ダンゴムシ|⚫|marui kawaii chiisai omoshiroi
m17|アリ|🐜|chiisai kashikoi hakobu kawaii
m18|ミツバチ|🐝|tobu kawaii kashikoi chiisai
m19|カタツムリ|🐌|kawaii shizuka omoshiroi marui
m20|ザリガニ|🦞|kakko tsuyosou tsukamaeru katai
`.trim().split('\n').map(l => { const [id, n, e, ok] = l.split('|'); return { id, n, e, r: id[0], ok: ok.split(' ') }; });

  // しょうごう（てんじした ものの かず）
  const TITLES = [
    { c: 0, n: 'みならい がくげいいん' },
    { c: 5, n: 'がくげいいん' },
    { c: 15, n: 'ベテラン がくげいいん' },
    { c: 30, n: 'ふくかんちょう' },
    { c: 60, n: 'かんちょう' },
    { c: 100, n: 'めいよ かんちょう' },
  ];

  const data = { KINDS, CARDS, ROOMS, ITEMS, TITLES };
  if (typeof window !== 'undefined') window.SUKIHAKU = data;
  if (typeof globalThis !== 'undefined') globalThis.SUKIHAKU = data;
})();
