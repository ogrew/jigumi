# jigumi の出典・第三者ライセンス

自作コードの MIT License は [LICENSE](LICENSE) を参照してください。第三者のコード、フォント、データには、それぞれ以下の条件が適用されます。

この文書とライセンス原文は、リポジトリを複製・再配布するときも保持してください。

## 字形・部品：KanjiVG

- Copyright (C) 2009/2010/2011 Ulrich Apel.
- 出典：[KanjiVG](https://kanjivg.tagaini.net/) / [ソース](https://github.com/KanjiVG/kanjivg)
- ライセンス：[CC BY-SA 3.0 Unported](licenses/CC-BY-SA-3.0.txt)
- 対象：`parts.json` の全体（`rects`・`encl`）。
- 加工：KanjiVG の筆画を点列に変換して座標を整数化した部品の木（rigo / naiji の `kvg_all.json` の `tree`）から、名前のついた部品を取り出した。部品ごとに外枠を求め、囲み部品（垂れ・構え・繞）は穴と開いている辺から形を判定した。画の点列は 16 点から 9 点に間引き、名前と縦横比ごとに数例ずつに絞った。元の SVG そのものではない。
- 加工方法：[`src/build_parts.py`](src/build_parts.py)。

`kvg_all.json` には KANJIDIC2 由来の読み・意味（`info` など）も含まれますが、`build_parts.py` は `tree` だけを読みます。`parts.json` に KANJIDIC2 や IDS（CJKVI-IDS / CHISE）のデータは含まれません。

元の字形と、その加工により生じた派生字形の権利は、CC BY-SA の条件に従います。著作者が本作品を推奨・承認していることを意味しません。

## フォント：JetBrains Mono

- Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)
- 対象：`mono.woff2` / `mono-bold.woff2`。フォント内部のバージョンは 2.211。rigo / naiji と同じファイル。
- ライセンス：[SIL Open Font License 1.1](licenses/JetBrains-Mono-OFL.txt)
- 配布時のファイル名は `mono`。フォント内部の名称は JetBrains Mono のまま。これ以前の変換・サブセット処理の履歴は元配布物に記録されていない。
- jigumi が書き出す SVG と動画の各コマには、このフォントを base64 で埋め込む。

## 動画ライブラリ

| 対象 | 著作権表示 | 原文 |
|---|---|---|
| `mp4-muxer.js` | Copyright (c) 2023 Vanilagy | [MIT License](licenses/mp4-muxer-MIT.txt) |
| `webm-muxer.js` | Copyright (c) 2022 Vanilagy | [MIT License](licenses/webm-muxer-MIT.txt) |

ライブラリ本体は変更していません。rigo / naiji と同じファイルです。元のリリース番号は配布物に記録されていないため、未特定です。

## 照合した入力と確認日

確認日：2026-11-30。この日付はライセンス文書の整備・照合日です。

| 入力 | 照合した版 | 確認結果 |
|---|---|---|
| `kvg_all.json`（rigo） | [`d5b7dad29c1b78bcd3871dc321c9a7c29648aaac`](https://github.com/ogrew/rigo/blob/d5b7dad29c1b78bcd3871dc321c9a7c29648aaac/kvg_all.json)（SHA-256 `a33bff605742ca645ded8a395df954746f7a64b08f0752a5b75503026bd5b172`、naiji の同名ファイルと同一） | `python3 src/build_parts.py kvg_all.json parts.json` の出力が、公開中の `parts.json`（SHA-256 `550f29817d523408dc094affb2f338499ca7473756c85c6d56a0601f40981d02`）とバイト単位で一致 |

照合結果は、当初その版から生成したという履歴の証明とは区別します。`parts.json` は再生成していません（添字が変わると URL に保存した作品が再現できなくなるため）。

ライセンス原文は naiji の `licenses/` からコピーし、[licenses/sources.json](licenses/sources.json) に記録された SHA-256 と一致することを確認しました。取得元 URL と取得日（2026-11-26）も同ファイルにあります。

## 出力作品を公開・配布するとき

- jigumi の画像・動画には KanjiVG の部品から作った派生字形が含まれます。KanjiVG・Ulrich Apel・CC BY-SA 3.0 の表示とリンク、字形を加工した旨を添えてください。派生字形を共有するときは、CC BY-SA 3.0 または同ライセンスが認める条件に従ってください。
- クレジットは作品の説明欄、展示キャプション、配布物に同梱する文書など、作品を受け取る人が確認できる場所に置いてください。
- フォントを埋め込んだ SVG などを再配布するときは、[JetBrains Mono の著作権表示と OFL 原文](licenses/JetBrains-Mono-OFL.txt)を保持してください。jigumi が書き出す SVG には全文をメタデータとして含めます。

[公開用クレジット例](credits.txt)を用意しています。出力には、この案内への URL を下部中央に `credits: ogrew.github.io/jigumi/credits.html` の1行で小さく自動表示します。動画では全フレームに表示します。

SNS で公開するときは、トリミングやスタンプでクレジットを隠さないでください。クレジットを切り取る場合は、投稿の説明欄などで同じ情報を確認できるようにしてください。SNS の利用規約との整合は、利用するサービスごとに確認してください。

画像・動画全体にどの条件が及ぶかは、含まれる素材と加工の内容によります。自作コードの MIT License だけを根拠に、第三者の素材に由来する部分を独占的な条件で配布することはできません。
