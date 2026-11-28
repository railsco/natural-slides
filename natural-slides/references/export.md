# 書き出し（PDF・PowerPoint・Googleスライド・Canva）

## 仕組み

`scripts/check_slides.js --layout` がブラウザで組んだ各要素の位置・大きさ・色・文字を読み取り、`scripts/build_pptx.py` がそれを PowerPoint の図形とテキストボックスに置き換える。画像として貼り付けるのではないので、書き出したあとも文字も図形も直せる。

```bash
node <skill>/scripts/check_slides.js deck.html --layout layout.json --pdf deck.pdf
python3 <skill>/scripts/build_pptx.py layout.json deck.pptx
```

- Googleスライド：PPTX をGoogleドライブにアップロードして「Googleスライドで開く」。
- Canva：PPTX を Canva にアップロード（「アップロード」→ ファイル）。
- Keynote：PPTX をそのまま開ける。

Playwright（Node）がない環境では、`anthropic-skills:pptx` などの PPTX スキルで、HTML と同じ座標・サイズ・色を python-pptx で直接組む。design-rules の数字はそのまま使う（1px = 0.5pt = 6350 EMU、スライドは 13.333 × 7.5 インチ）。

## 崩れないための組み方の決まり

変換できるのは次の部品だけ。新しい型を作るときもこの範囲で組む。

| HTML/CSS | PowerPoint |
|---|---|
| 背景色・枠線のある要素 | 四角形（角丸があれば角丸四角形） |
| `border-radius: 50%` | 楕円・正円 |
| 4辺のうち一部だけの枠線 | その辺に細長い四角形（線として） |
| `.arrow-r` / `.arrow-d` | 右矢印・下矢印 |
| `.layer`（`--w0` `--w1` 付き） | 台形・三角形 |
| 直下に文字を持つ要素 | テキストボックス（改行位置はブラウザと同じ） |
| `<img>` | 画像 |

- 文字は必ず HTML の文字として書く。文字入りの画像、SVG の `<text>`、`::before` / `::after` の `content` に入れた文字は書き出されない。
- 図形は CSS の箱で作る。SVG の `<path>`、`clip-path` の自由な多角形、`transform: rotate` は書き出されない（矢印・台形・三角はクラスで指定したものだけ対応）。
- 影・グラデーション・半透明・`mix-blend-mode` は使わない（そもそも design-rules で禁止）。
- 画像は資料と同じフォルダか `images/` に置き、相対パスで参照する。
- 1つの文の途中で文字サイズや色を変えるのは `<span>` で。PowerPoint でも同じ文字列の一部として残る。

## 書体

PPTX の中では欧文に `Montserrat`、和文に `Noto Sans JP`（brand.md で変えていればその書体）を指定している。

- Googleスライド・Canva では最初から使える。
- PowerPoint・Keynote では、パソコンに書体が入っていないと代替書体で表示され、文字幅が少し変わる。Google Fonts から無料で入れられることを、報告のときに一言添える。
- 代替書体でも崩れにくいよう、テキストボックスは幅に 6% ほど余裕を持たせ、自動の折り返しを切ってある。ブラウザで改行した位置以外では改行しない。

## PDF

`--pdf` で 1920×1080 のページサイズの PDF が出る。ブラウザで Google Fonts を読み込んで描くので、ネットワークがない環境では代替書体になる（点検スクリプトが WARN を出す）。

## 書き出し後の確認

PPTX を作ったら、可能なら LibreOffice で PDF にして目で確かめる：

```bash
soffice --headless --convert-to pdf --outdir /絶対パス/pptx_check /絶対パス/deck.pptx
```

`--outdir` を省くと、コマンドを実行したフォルダに PDF ができる。

LibreOffice は和文と欧文の間に少し空きを入れて描くので、行内の `[00]` の網掛けが数px ずれて見えることがある。PowerPoint・Googleスライドでは問題にならないので、それ以外の崩れ（はみ出し、重なり、図形の欠け）だけを直す。
