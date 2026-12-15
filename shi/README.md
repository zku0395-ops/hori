# オノマトペの 詩の 音読（20ぺん）

オノマトペ（ようすや 音を あらわす ことば）が たくさん出てくる詩を、1行ずつ 読んでいく 提示用のアプリです。
詩は20ぺんあり、どれも同じ形で動きます。

| 詩 | フォルダ | URL |
|---|---|---|
| ☔ あめの ひの おさんぽ | `ame/` | `https://zku0395-ops.github.io/hori/shi/ame/` |
| 🥁 どうぶつ たちの おまつり | `matsuri/` | `https://zku0395-ops.github.io/hori/shi/matsuri/` |
| 🛁 おふろ だいすき | `ofuro/` | `https://zku0395-ops.github.io/hori/shi/ofuro/` |
| 🏃 わくわく うんどうかい | `undoukai/` | `https://zku0395-ops.github.io/hori/shi/undoukai/` |
| ⛄ ゆきの ひ | `yuki/` | `https://zku0395-ops.github.io/hori/shi/yuki/` |
| 🌷 はるの のはら | `haru/` | `https://zku0395-ops.github.io/hori/shi/haru/` |
| 🌊 うみで あそぼう | `umi/` | `https://zku0395-ops.github.io/hori/shi/umi/` |
| 🦁 どうぶつえんへ いこう | `doubutsuen/` | `https://zku0395-ops.github.io/hori/shi/doubutsuen/` |
| 🍪 クッキーを つくろう | `cookie/` | `https://zku0395-ops.github.io/hori/shi/cookie/` |
| 🚃 でんしゃで おでかけ | `densha/` | `https://zku0395-ops.github.io/hori/shi/densha/` |
| 🎍 おしょうがつ | `shogatsu/` | `https://zku0395-ops.github.io/hori/shi/shogatsu/` |
| 🎄 クリスマスの よる | `christmas/` | `https://zku0395-ops.github.io/hori/shi/christmas/` |
| 🍛 カレーを つくろう | `curry/` | `https://zku0395-ops.github.io/hori/shi/curry/` |
| 🛝 こうえんで あそぼう | `kouen/` | `https://zku0395-ops.github.io/hori/shi/kouen/` |
| ⏰ あさの じゅんび | `asa/` | `https://zku0395-ops.github.io/hori/shi/asa/` |
| 🎆 なつの よる | `natsuyoru/` | `https://zku0395-ops.github.io/hori/shi/natsuyoru/` |
| 🐠 すいぞくかん | `suizokukan/` | `https://zku0395-ops.github.io/hori/shi/suizokukan/` |
| 🖍️ おえかき だいすき | `oekaki/` | `https://zku0395-ops.github.io/hori/shi/oekaki/` |
| 🍠 おいもほり | `imohori/` | `https://zku0395-ops.github.io/hori/shi/imohori/` |
| 🛒 おかいもの | `okaimono/` | `https://zku0395-ops.github.io/hori/shi/okaimono/` |

## できること

| こと | 内容 |
|---|---|
| 1行ずつ出す | 「つぎの ぎょう ▶」を押すと、詩が1行ずつ たて書きで出ます。「◀ もどる」「はじめから」「ぜんぶ だす」もあります |
| かくれた オノマトペ | オノマトペは、はじめの1文字だけ見えていて、残りは青いシートで かくれています。シートを押すと、ふわっと消えます |
| シートを もどす | 「シートを もどす」で、もう一度 かくせます |
| 行ごとの さしえ | 左に、その行の ようすを表す さしえが出ます（はじめの画面は 題名の さしえ） |
| さしえを いれる | 先生が、行ごとの さしえを 自分の画像に かえられます（その端末だけに保存） |
| 🔊 よむ | いま出ている行（はじめの画面では題名）の お手本を読みます。題名や行の文字を押しても、その行を読みます。はじめの5へんは Google AI Studio で作った声、はる・うみ・どうぶつえん・クッキー・でんしゃ の5へんは ブラウザの 日本語の声（0.8倍の速さ）です。ほかの15へんは Google AI Studio で作った声です（声のファイルがないときは ブラウザの声で読みます） |
| おおきく | 画面いっぱいに 広げます |

## ステージ構成

ステージは ありません。1つの詩は 題名と9行です。

## 支援の工夫

- 1行ずつ出すので、どこを読むかが分かりやすいです。
- オノマトペの はじめの1文字を見せて、残りを考えてから シートを めくれます。
- 文字は UD デジタル 教科書体（なければ Klee One）で、画面に合わせて大きさが変わります。題名と本文は同じ大きさです。
- 行ごとの さしえで、ことばと ようすを結びつけます。
- 「🔊 よむ」で、お手本を何回でも聞けます。先に聞いてから、まねして読めます。

## ファイル構成

| ファイル | 内容 |
|---|---|
| `index.html` | 20ぺんの詩を選ぶ ページ（`https://zku0395-ops.github.io/hori/shi/`）。としょかん の「▶ アプリを ひらく」も ここを開きます |
| `ame/index.html` ほか | 詩ごとのアプリ（1ファイルで動きます。ビルドはしません） |
| `ame/img/e0.jpg`〜`e9.jpg` ほか | さしえ（e0 は 題名、e1〜e9 は 1〜9行目） |
| `ame/voice/v0.mp3`〜`v9.mp3` ほか | お手本の声（v0 は 題名、v1〜v9 は 1〜9行目）。はじめの5へんだけです |

## 公開の手順

### 1. GitHub Pages

1. `main` ブランチに入ると、自動で公開されます。
2. URL は上の表のとおりです。

### 2. Apps Script とスプレッドシート

記録をとらないので、いりません。

### 3. Chromebook の準備

1. 「そらの うえの がっこう」の こくごの へや → よむ の たなに入っています。
2. 教室のテレビに映すときは、「おおきく」を押します。

### 4. Googleサイトに置くとき

1. 「挿入」→「ボタン」で、上のURLを入れます。

## 先生用画面

ありません。「さしえを いれる」で、行ごとの さしえを かえられます。

## 全員の記録を見る

記録は とりません。

## 注意事項

- 詩は オリジナルです。あとの10ぺん（おしょうがつ〜おかいもの）は、少し大人っぽい言い方にしています。
- さしえは、Canva と ChatGPT で作ったオリジナルです。
- はじめの5へんと、あとの10ぺん（おしょうがつ〜おかいもの）の お手本の声は、Google AI Studio（Gemini の音声。声は Hali、やさしく ゆっくり）で、詩を1へんずつ読ませて作り、行ごとに切り分けました。
- あとの5へんは、声のファイルを作っていません。Chromebook の 日本語の声で読みます。声が出ないときは、Chromebook の音量と、日本語の声が入っているかを確かめてください。
- 同じ詩の プリント（Word・A4よこ・たて書き、名前の らんつき）は、ユーザーの手元にあります。

## これから相談して決めること

- あとの5へんにも、Google AI Studio の声を作るかどうか

- 「おなかが ぐう」「あきの もりで」（いまは claude.ai のアーティファクト）も、ここに移すかどうか
