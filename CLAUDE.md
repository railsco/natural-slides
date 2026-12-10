# CLAUDE.md

このファイルは毎セッションの開始時に読み込まれます。**1ページ以内**に収め、
古くなった記述は消してください（長いほどノイズになります）。

## プロジェクト概要
- 目的: AIで作った資料の「AIっぽさ」を消す Claude スキル（`natural-slides/`）を作り、公開する
- 利用者: このスキルを Claude Code / Claude のチャットに入れて資料を作る人（公開リポジトリ）
- 現在のフェーズ: 公開中。ルールとスクリプトの改善

## 技術スタック
- 言語 / ランタイム: Markdown（スキル本体）、Node.js（点検）、Python 3（PPTX書き出し・画像処理）
- フレームワーク: なし。HTMLスライド（1920×1080）を Playwright で点検・書き出し
- テスト: 自動テストなし。`check_slides.js` で見本デッキを点検する（ERROR で終了コード1）
- その他: Playwright、python-pptx、Pillow（スクリプト利用時のみ。リポジトリに依存定義はない）

## コマンド
```bash
# セットアップ（スクリプトを使うときだけ）
npm i -g playwright && npx playwright install chromium
pip install python-pptx pillow
# 見本デッキの点検（スクリプトやルールを変えたら実行）
node natural-slides/scripts/check_slides.js natural-slides/assets/sample-deck.html --no-png
# フック自体のテスト
bash .claude/hooks/tests/test_hooks.sh
```

## ルール（常に守ること）
- 変更したら必ずテストを実行し、通ってから完了とする
- 作業の区切りごとに `STATE.md` を更新する（何をしたか / 次に何をするか）
- 不明点は推測で埋めず、`STATE.md` の「ブロック中」に書いて止まる
- デザインの数字・ルールは `natural-slides/references/design-rules.md` が正。ほかのファイルと食い違わせない
- 公開リポジトリなので、実在の顧客名・社外秘の数字・個人情報をサンプルに入れない

## セキュリティ
機械的に判定できるもの（秘密情報の直書き・`.env` の読み取り・`innerHTML` 系・SQL の連結・CORS `*`・
テスト削除・`--no-verify`・force push）は `.claude/` のフックとパーミッションが止める。
止められたら迂回せず、表示された理由に従って直す。以下はフックで判定できないので自分で守る。
- 全APIでサーバー側が毎回「ログイン済みか」「この操作をしてよいか」を確認する（他人のIDで見えないか）
- ログインは実績あるライブラリを使い、回数制限を入れる。パスワードは bcrypt/Argon2/scrypt
- 入力検証はサーバー側。悪用されうる処理（回数・AI API呼び出しなど）に上限とレート制限を設ける
- エラー文言でアカウントの有無やスタックトレースを漏らさない。ログに秘密情報・個人情報を出さない
- 新しいパッケージは実在と利用実績を確認し、追加理由を報告する

## 決定事項（なぜそうしたか）
<!-- 一度決めたことをAIに何度も説明しないためのメモ。日付つきで追記 -->
- YYYY-MM-DD: <!-- 例: 認証は自前実装せず〇〇を使う。理由: … -->

## 参照すべきファイル
<!-- 全部ではなく「タスクに本当に必要な3つ」を意識して書く -->
- `STATE.md` — 進行状況と次のタスク
- `LOOP.md` — 定期実行（/loop）の手順とブレーキ
- `natural-slides/SKILL.md` — スキルの作業の流れ（Claude が最初に読む）
- `natural-slides/references/design-rules.md` — ルールの本体
