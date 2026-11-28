# 図の型（レイアウト集）

各ページは下の型のどれかで組む。HTML は `assets/template.html` の CSS で動く。`assets/sample-deck.html` に全部の型を並べた見本があるので、迷ったらブラウザで開いて見る。

どの型でも共通の骨組み：

```html
<section class="slide">
  <h2 class="title">ページの結論を言い切る一文</h2>
  <div class="content">
    <!-- ここに型を1つだけ置く -->
  </div>
  <div class="footer">
    <div class="source">出典：〇〇（2025年12月時点）</div>  <!-- 出典がなければ div ごと消す -->
    <div class="footer-right"><span class="company">会社名</span><span class="pageno"></span></div>
  </div>
</section>
```

## 型の選び方

| 伝えたいこと | 型 |
|---|---|
| 1つの数字のインパクト | big-number |
| 順番・手順・プロセス | flow（横）／ flow-vertical |
| 土台と上物、階層、依存関係 | pyramid |
| 並列の要点 3〜4個 | points |
| 2軸での位置づけ・4象限 | matrix |
| 複数項目×複数観点の比較 | table |
| 時系列・沿革・ロードマップ | timeline |
| 主役1つと補足2つ | hero-split |
| 人・場面・使い方のイメージ | illust（Canva があるときだけ） |
| 最後の結論・お願い | closing |

並列の3項目を「同じ幅のカード3枚」で並べたくなったら、points・flow・hero-split・pyramid のどれかに置き換える。

---

## cover（表紙）

```html
<section class="slide cover">
  <div class="cover-body">
    <h1 class="cover-title">SpaceXは<br>宇宙を産業に変えた</h1>
    <div class="cover-sub">企業解説資料</div>   <!-- 表紙だけはサブタイトル可。不要なら消す -->
  </div>
  <div class="cover-band">
    <div class="company">会社名</div>
    <div class="date latin">2026.11</div>
  </div>
</section>
```

ロゴがあるときは `.company` の代わりに `<img class="logo" src="logo.png" alt="">`。

## big-number（大きな数字）

```html
<div class="content">
  <div class="big">
    <div class="big-figure"><span class="big-value">1,360</span><span class="big-unit">万件</span></div>
    <div class="big-claim">
      Starlinkの契約者は<br>世界で1,360万件に達した
      <div class="point-sub">2025年末時点で150以上の国と地域に提供</div>
    </div>
  </div>
</div>
```

縦積み（数字が長いとき）：

```html
<div class="content">
  <div class="big stack">
    <div class="big-figure"><span class="big-value">1,360</span><span class="big-unit">万件</span></div>
    <div class="big-claim">Starlinkの個人契約は174の国と市場に広がった</div>
  </div>
</div>
```

- 横並びに収まるのは、数字と単位を合わせて4文字分まで（「165回」「2日」「1分」）。それより長い（「1,360万件」「750億ドル」）ときは `<div class="big stack">` にして、数字の下に一文を置く。
- 6桁以上なら単位を上げる（「13,600,000件」→「1,360万件」）。
- 数字が未確定なら `<span class="big-value ph">[00]</span>`（自動で 220px に小さくなる）。
- アクセントカラーを使うならこの数字に：`<span class="big-value em">`。

## points（円番号の要点）

```html
<div class="content">
  <div class="points">
    <div class="point">
      <div class="circle-num">1</div>
      <div><div class="point-text">ロケットを再使用して打ち上げ費用を下げた</div>
           <div class="point-sub">補足が要るときだけ1行</div></div>
    </div>
    <div class="point">
      <div class="circle-num">2</div>
      <div><div class="point-text">衛星通信で安定した収益源をつくった</div></div>
    </div>
    <div class="point">
      <div class="circle-num">3</div>
      <div><div class="point-text">政府契約で開発資金を確保した</div></div>
    </div>
  </div>
</div>
```

- 要点は3〜4個。2個なら big-number や hero-split のほうが映える。
- 各要点は薄い帯（`--tint-1`）に乗り、帯がコンテンツ領域の高さを等分して埋める。帯を敷かないとき（イラストの横など）は `<div class="points plain">`。

## flow（工程フロー・横）

```html
<div class="content">
  <div class="flow">
    <div class="step"><div class="step-no">01</div><div class="step-name">申請</div><div class="step-text">スマホで領収書を撮影して送る</div></div>
    <div class="arrow-r"></div>
    <div class="step"><div class="step-no">02</div><div class="step-name">承認</div><div class="step-text">上長が通知から1タップで承認</div></div>
    <div class="arrow-r"></div>
    <div class="step fill"><div class="step-no">03</div><div class="step-name">振込</div><div class="step-text">翌営業日に口座へ振り込まれる</div></div>
  </div>
</div>
```

- 3〜5段。最後の段（結果・ゴール）だけ `.fill` で塗る。
- 番号は箱の上、名前と説明は箱の下に寄る。説明は1行10〜12文字 × 2行まで（3段のとき）。長くなるなら段を減らすか、table にする。
- 縦に並べるときは `.flow` に `style="flex-direction:column"`、矢印を `.arrow-d` にする。

## pyramid（ピラミッド）

```html
<div class="content">
  <div class="pyramid-wrap">
    <div class="pyramid">
      <div class="layer top" style="--w0:0%;   --w1:33%">火星</div>
      <div class="layer mid" style="--w0:35%;  --w1:66%">Starlink</div>
      <div class="layer"     style="--w0:68%;  --w1:100%">打ち上げ事業</div>
    </div>
    <div class="pyramid-notes">
      <div class="point-text">利益で長期目標の開発費をまかなう</div>
      <div class="point-text">通信収益が打ち上げ回数を押し上げる</div>
      <div class="point-text">再使用ロケットがすべての土台になる</div>
    </div>
  </div>
</div>
```

- 3段が基本（4段まで）。右の一文は各段と同じ高さに並ぶ。上から順に書く。
- `--w0` は段の上辺、`--w1` は下辺の幅（ピラミッド全体に対する%）。上の段の `--w1` より下の段の `--w0` を 2% 広げると、段の隙間を挟んでも斜辺がまっすぐつながる。4段なら 0/25、27/50、52/75、77/100。
- いちばん上の段は三角形なので文字が入る幅が狭い。4文字以内の短い言葉にする。

## matrix（2×2）

```html
<div class="content">
  <div class="matrix">
    <div class="cell"><div class="cell-name">高頻度・少額</div><div class="cell-text">交通費・備品はアプリで即時精算</div></div>
    <div class="cell fill"><div class="cell-name">高頻度・高額</div><div class="cell-text">出張費は事前申請と紐づける</div></div>
    <div class="cell"><div class="cell-name">低頻度・少額</div><div class="cell-text">月末にまとめて申請してよい</div></div>
    <div class="cell"><div class="cell-name">低頻度・高額</div><div class="cell-text">稟議を経てから申請する</div></div>
  </div>
</div>
```

塗るのは結論になる1マスだけ。

## table（比較表）

```html
<div class="content">
  <table class="table">
    <thead><tr><th></th><th>これまで</th><th class="col-hl">導入後</th></tr></thead>
    <tbody>
      <tr><th class="row">申請にかかる時間</th><td class="num">15分</td><td class="num col-hl">1分</td></tr>
      <tr><th class="row">承認までの日数</th><td class="num">5日</td><td class="num col-hl">当日</td></tr>
      <tr><th class="row">紙の保管</th><td>必要</td><td class="col-hl">不要</td></tr>
    </tbody>
  </table>
</div>
```

- 罫線は横線だけ（2px）。縦線・外枠は引かない。
- 推したい列だけ `.col-hl` で薄く塗る。
- 行が少なくて下が空くときは `td` の padding を上げて表をコンテンツ領域いっぱいに広げる（`style="height:100%"` を table に付けてもよい）。

## timeline（タイムライン）

```html
<div class="content">
  <div class="timeline">
    <div class="timeline-bar"></div>
    <div class="tl-item"><div class="tl-year">2002</div><div class="tl-dot"></div><div class="tl-body"><div class="tl-name">創業</div><div class="tl-text">打ち上げ費用の削減を掲げる</div></div></div>
    <div class="tl-item"><div class="tl-year">2015</div><div class="tl-dot"></div><div class="tl-body"><div class="tl-name">初の垂直着陸</div></div></div>
    <div class="tl-item"><div class="tl-year">2020</div><div class="tl-dot"></div><div class="tl-body"><div class="tl-name">有人飛行を開始</div></div></div>
    <div class="tl-item now"><div class="tl-year">2025</div><div class="tl-dot"></div><div class="tl-body"><div class="tl-name">Starship試験を継続</div></div></div>
  </div>
</div>
```

4〜6点。いま・ゴールの点だけ `.now`。説明は1行8文字前後 × 2行まで（4点のとき）。それ以上書きたいなら点を減らす。

## hero-split（1つ大きく・2つ小さく）

```html
<div class="content">
  <div class="hero-split">
    <div class="main"><div class="cell-name">経費精算は<br>スマホで完結する</div><div class="cell-text">いちばん伝えたいこと</div></div>
    <div class="sub"><div class="cell-name">紙の領収書は不要</div><div class="cell-text">撮影した画像が原本になる</div></div>
    <div class="sub"><div class="cell-name">承認は通知から</div><div class="cell-text">上長は1タップで承認できる</div></div>
  </div>
</div>
```

## illust（イラスト＋要点）

Canva でイラストを作れたときだけ使う（`illustrations.md`）。

```html
<div class="content">
  <div class="illust-split">
    <img src="images/illust-01.png" alt="">
    <div class="points plain">
      <div class="point"><div class="circle-num">1</div><div><div class="point-text">会議の内容を自動で記録する</div></div></div>
      <div class="point"><div class="circle-num">2</div><div><div class="point-text">終わるとすぐ要点が届く</div></div></div>
    </div>
  </div>
</div>
```

## closing（結論・お願い）

```html
<div class="content">
  <div class="closing">
    <div class="closing-text">12月から全社で<br>新しい精算フローに切り替える</div>
    <div class="closing-box">11月30日までにアプリの初期設定を済ませてください</div>
  </div>
</div>
```

---

## 新しい型を作るとき

上の型で表せない図（ベン図、サイクル、ファネルなど）が必要なら、新しく組んでよい。そのときも design-rules の数字（枠線 6〜9px、文字サイズ、色3色まで）を守り、PowerPoint に書き出すなら `export.md` の制約に沿った部品（四角・円・矢印・台形・三角とテキスト）だけで組む。作った型が良ければ、この文書に追記しておく。
