# ブランド設定

初回の資料作成時に Claude がこのファイルを読み、`status: unset` なら5項目を一度だけ確認する。
答えが入ったら `status: set` に変わり、次からは聞かれない。
「ブランド設定を変えて」と頼めば、もう一度聞き直す。

```yaml
status: unset

# メインカラー：タイトル・本文・太い枠線・図の塗りに使う
main: "#2F3237"
# アクセント：1枚に1か所だけ、いちばん見せたい数字や矢印に使う。空ならメインカラーのみで組む
accent: ""

# 書体（Google Fonts で手に入るもの）
font_latin: "Montserrat"     # 欧文・数字
font_ja: "Noto Sans JP"      # 和文

# ロゴ：画像ファイルのパス（assets/ に置く）。空ならロゴなし
logo: ""

# 会社名・サービス名：表紙とフッターに入る。空なら入れない
company: ""

# 主な出力先：pdf / pptx / google-slides / canva / html
output: "pdf"
```

## ブランド固有のメモ

（よく使う言い回し、毎回入れる図、キャラクター画像など。customization.md の手順で追記される）
