# jigumi — 字組

字組（じぐみ）：組版で、活字を一つずつ並べて版を組むこと。

正方形のグリッドを IDS（漢字の構成記述）由来のピース――長方形・L 字・U 字・口――で敷き詰め、
各ピースに形の合う漢字の部品を流し込む。部品は意味を持たないブロックとして積まれる。

tile a square grid with pieces derived from IDS (rectangles, L-, U- and O-shapes),
then pour a kanji component of the matching shape into each piece.

## 使い方

- **Grid / Seed / ⚄ New**：グリッドの大きさと乱数。同じ設定なら同じ敷き詰めになる
- **Rotate**：部品の回転を許す（既定 OFF。OFF だと部品は本来の向きのまま）
- **Enclose / Max / Rect max**：囲み系ピースの割合、囲みの最大マス数、長方形の最大辺
- **Style / Stroke / Pad / Margin / Ink / Paper**：線の描き方、線幅、ピース内の余白、外周の余白、色
- **Boxes / Ruler / Parts**：ピースの境界、マス目盛り、各ピースの部品名
- ピースをクリックして選択 → ドラッグ・ホイール・ピンチ・矢印キーで、そのピースの中の部品の位置と大きさを微調整（ピース自体は動かない）
- **SVG / PNG**：静止画
- **▶ Export**：ピースが上から1つずつ落ちてきて下から敷き詰まる動画（テトリス風）。落下中は灰色、着地で黒く固定。1:1 / 30fps の MP4（H.264 + AAC、音つき）。非対応のブラウザでは WebM

## 仕組み（要点）

- 形は IDC の「トポロジー」だけを使う：長方形（⿰⿱⿲⿳ の各区画）、L 字（⿸⿹⿺⿽）、U 字（⿵⿶⿷⿼）、口（⿴）。比率はグリッドが決める
- 部品はピースの外枠と穴の境界に合わせて区分線形に写す。腕の帯は部品全体の自然な倍率までに抑えてマスの中央に置く（細い腕を引き伸ばすと傾きが増幅されるため）
- 線幅は全ピースで一定

## ファイル

| file | |
|---|---|
| `index.html` / `jigumi.js` | 通常ページ |
| `jigumi-export.html` / `jigumi-export.js` | 動画書き出しページ |
| `jigumi-core.js` | 敷き詰め・部品選択・写像・描画（両ページ共通） |
| `parts.json` | 部品データ：長方形用 7,442 / 囲み用 126（`src/build_parts.py` で生成） |
| `export-credits.js` | 出力内の出典・ライセンス表示 |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | アイコン。`favicon/` の案から `node favicon/gen.js` で書き出す（`favicon/preview.html` で案と動きを見比べられる） |
| `mono.woff2`, `mono-bold.woff2` | JetBrains Mono (OFL 1.1) |
| `mp4-muxer.js`, `webm-muxer.js` | [mp4-muxer](https://github.com/Vanilagy/mp4-muxer), [webm-muxer](https://github.com/Vanilagy/webm-muxer) (MIT) |

ビルド工程はない。静的ファイルをそのまま置けば動く。

## データと謝辞

- 字形・部品の木：[KanjiVG](https://kanjivg.tagaini.net/) © Ulrich Apel — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- フォント：[JetBrains Mono](https://www.jetbrains.com/lp/mono/) — SIL OFL 1.1

## ライセンス

自作コードは MIT License。外部ライブラリ・フォント・データには、それぞれの配布条件が適用されます。

[出典・第三者ライセンス](THIRD_PARTY_NOTICES.md)に、対象ファイル、著作権表示、加工内容、元データを記載しています。原文は `licenses/` に同梱しています。`parts.json` は KanjiVG の派生物なので CC BY-SA 3.0 です。

SVG・PNG・動画には下部中央に `credits: ogrew.github.io/jigumi/credits.html` の1行を小さく自動表示します。SVG には埋め込みフォントの OFL 原文も含めます。

画像・動画を公開するときの表示例は [credits.txt](credits.txt)、画面から読める案内は [出典・ライセンス](https://ogrew.github.io/jigumi/credits.html)を参照してください。

## 関連

- [rigo](https://ogrew.github.io/rigo/) — 漢字を部品にほどき、部品を別の字へ渡す装置
- [naiji](https://ogrew.github.io/naiji/) — IDS の骨格に字を入れ子にして、無い字を組み立てる装置
