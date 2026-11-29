# natural-slides

AIで作った資料の「AIっぽさ」を消す Claude スキル。

細い線で囲まれた箱、余白ばかりのページ、同じ幅で3つ並んだカード、「・」の箇条書き、見出しの下の灰色の小さな説明文。AIに資料を作らせると出てくるこうした見た目は、線の太さや余白の取り方で迷ったときに、AIが無難なほうを選ぶことから生まれます。natural-slides は、その迷いどころを先に数字とルールで決めておくスキルです。

「〇〇の資料を作って」と1行頼むだけで、テンプレートなしに 1920×1080 のスライドを組み、PDF・PowerPoint（Googleスライド・Canva に読み込み可）で書き出します。

## 決めてあること（一部）

- 箱や円の枠線は 6〜9px。細い線は表の罫線とタイトル下の区切り線だけ
- 左右の余白は 240px 以上。ページの主役でコンテンツ領域の 8割以上を埋める
- 要点は「・」で並べず、円で囲んだ番号と言い切る一文にする
- タイトルは結論の一文。句読点を入れない
- 薄い小さな文字は出典と数字の時点だけ
- 背景は真っ白。影・グラデーション・絵文字は使わない
- 渡されていない数字は作らず `[00]` の空欄にして報告する

全部の決め事は [`natural-slides/references/design-rules.md`](natural-slides/references/design-rules.md) にあります。

## 中身

```
natural-slides/
├── SKILL.md                    作業の流れ（Claude が最初に読む）
├── brand.md                    色・書体・ロゴ・会社名・出力先（初回に一度だけ聞かれる）
├── references/
│   ├── design-rules.md         AIっぽさを消す数字とルール（本体）
│   ├── layouts.md              図の型（大きな数字、フロー、ピラミッド、表、タイムラインなど）
│   ├── illustrations.md        Canva でイラストを作るときの手順
│   ├── export.md               PowerPoint・Googleスライド・Canva に崩さず書き出す決まり
│   └── customization.md        自社の資料や好みを覚えさせる手順
├── assets/
│   ├── template.html           スライドの部品をすべて含むテンプレート
│   └── sample-deck.html        全部の型を並べた見本（ブラウザで開ける）
└── scripts/
    ├── check_slides.js         AIっぽさの点検、PNG・PDF・レイアウト情報の書き出し（Node + Playwright）
    ├── build_pptx.py           編集可能な PPTX を組み立てる（python-pptx）
    └── remove_white_bg.py      イラストの白背景を透明にする（Pillow）
```

## 入れ方

### Claude のチャット（ブラウザ版・アプリ）

1. 「設定」→「機能」で「クラウドでコードを実行」と「外部ネットワークへの通信を許可」をオンにする。
2. 新しいチャットで「https://github.com/railsco/natural-slides のスキルを使えるようにして」と送る。
3. 「Skillsを保存」のカードが出たら保存を押す。

うまくいかないときは、`natural-slides` フォルダを zip にして「設定」→「Skills」からアップロードしてください。

### Claude Code

```bash
git clone https://github.com/railsco/natural-slides /tmp/natural-slides-repo
mkdir -p ~/.claude/skills
cp -r /tmp/natural-slides-repo/natural-slides ~/.claude/skills/
```

Claude Code に「このリポジトリの natural-slides を ~/.claude/skills に入れて」と頼んでも同じです。入れたら新しいセッションを開きます。

点検と PPTX 書き出しには Node.js + Playwright と Python + python-pptx を使います（`npm i -g playwright && npx playwright install chromium`、`pip install python-pptx pillow`）。なくても資料は作れますが、点検は目視のチェックリストになります。

## 使い方

「〇〇の営業資料を作って」のように頼むだけです。スキル名を書く必要はありません。

- 初回だけ、作り始める前にメインカラー・書体・ロゴ・会社名・出力先を聞かれます。「このままで」で全部デフォルト（`#2F3237`、Montserrat + Noto Sans JP、PDF）になります。
- 変えたくなったら「ブランド設定を変えて」。
- 過去の資料を渡して「この資料の色と組み方を覚えさせて」と頼むと、スキルに書き込まれて次から反映されます。
- Canva をコネクタでつないでいれば、内容に合わせたイラストも入ります。

## ライセンス

MIT
