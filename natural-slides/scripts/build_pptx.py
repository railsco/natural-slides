#!/usr/bin/env python3
"""
natural-slides: check_slides.js --layout が出したレイアウト情報から、編集可能な PPTX を組み立てる。

    python3 build_pptx.py layout.json deck.pptx

- 図形は PowerPoint の図形（四角・角丸・円・矢印・台形・三角）として、文字はテキストボックスとして入る。
  Googleスライド・Canva に読み込んでもそのまま直せる。
- 文字の改行位置はブラウザで組んだ位置をそのまま保つ（PowerPoint 側で勝手に折り返さない）。
- 書体は PowerPoint 側にインストールされていないと代替書体になる。Montserrat / Noto Sans JP は
  Google Fonts から無料で入れられる（Googleスライド・Canva では最初から使える）。
"""
import base64
import io
import json
import os
import sys
import urllib.parse
import urllib.request

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt

PX = 6350  # 1920px = 13.333in のとき 1px = 0.5pt = 6350 EMU

GEOMS = {
    "rect": MSO_SHAPE.RECTANGLE,
    "roundRect": MSO_SHAPE.ROUNDED_RECTANGLE,
    "ellipse": MSO_SHAPE.OVAL,
    "rightArrow": MSO_SHAPE.RIGHT_ARROW,
    "downArrow": MSO_SHAPE.DOWN_ARROW,
    "trapezoid": MSO_SHAPE.TRAPEZOID,
    "triangle": MSO_SHAPE.ISOSCELES_TRIANGLE,
}
ALIGN = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT, "justify": PP_ALIGN.LEFT}


def emu(v):
    return Emu(int(round(v * PX)))


def add_shape(slide, it):
    shp = slide.shapes.add_shape(GEOMS.get(it["geom"], MSO_SHAPE.RECTANGLE), emu(it["x"]), emu(it["y"]), emu(max(it["w"], 0.5)), emu(max(it["h"], 0.5)))
    if it.get("adj") is not None and len(shp.adjustments):
        shp.adjustments[0] = max(0.0, min(1.0, it["adj"] / 100000))
    if it["geom"] in ("rightArrow", "downArrow") and len(shp.adjustments) >= 2:
        shp.adjustments[0] = 0.4   # 軸の太さ（テンプレートの矢印に合わせる）
        shp.adjustments[1] = 0.8
    if it.get("fill"):
        shp.fill.solid()
        shp.fill.fore_color.rgb = RGBColor.from_string(it["fill"])
    else:
        shp.fill.background()
    if it.get("line") and it["line"]["w"] > 0:
        shp.line.color.rgb = RGBColor.from_string(it["line"]["c"] or "000000")
        shp.line.width = emu(it["line"]["w"])
    else:
        shp.line.fill.background()
    # テーマ由来の影・効果を外す（p:style ごと消す）
    style = shp._element.find(qn("p:style"))
    if style is not None:
        shp._element.remove(style)
    # 図形の中に勝手に文字枠ができないよう空にしておく
    shp.text_frame.text = ""
    return shp


def set_fonts(run, latin, ja):
    rPr = run._r.get_or_add_rPr()
    for tag, face in (("a:latin", latin), ("a:ea", ja), ("a:cs", ja)):
        el = rPr.find(qn(tag))
        if el is None:
            el = rPr.makeelement(qn(tag), {})
            rPr.append(el)
        el.set("typeface", face)


def add_text(slide, it, latin, ja):
    # ブラウザとPowerPointの字幅の差で折り返さないよう、幅に余裕を持たせて折り返しを切る
    pad = it["w"] * 0.06 + 12
    x, w = it["x"], it["w"] + pad
    if it["align"] == "center":
        x -= pad / 2
    elif it["align"] == "right":
        x -= pad
    tb = slide.shapes.add_textbox(emu(x), emu(it["y"]), emu(w), emu(it["h"]))
    tf = tb.text_frame
    tf.word_wrap = False
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    for i, runs in enumerate(it["paras"]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = ALIGN.get(it["align"], PP_ALIGN.LEFT)
        p.line_spacing = Pt(it["lineHeight"] * 0.5)
        p.space_before = p.space_after = Pt(0)
        for r in runs:
            run = p.add_run()
            run.text = r["text"]
            f = run.font
            f.size = Pt(round(r["size"] * 0.5 * 2) / 2)
            f.bold = bool(r["bold"])
            if r.get("color"):
                f.color.rgb = RGBColor.from_string(r["color"])
            set_fonts(run, latin, ja)
            if r.get("spacing"):
                run._r.get_or_add_rPr().set("spc", str(int(round(r["spacing"] * 0.5 * 100))))
    return tb


def load_image(src, base):
    if src.startswith("data:"):
        head, data = src.split(",", 1)
        return io.BytesIO(base64.b64decode(data) if ";base64" in head else urllib.parse.unquote_to_bytes(data))
    if src.startswith("file://"):
        return urllib.parse.unquote(urllib.parse.urlparse(src).path)
    if src.startswith("http://") or src.startswith("https://"):
        with urllib.request.urlopen(src, timeout=30) as r:
            return io.BytesIO(r.read())
    return os.path.join(base, src)


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    layout = json.load(open(sys.argv[1], encoding="utf-8"))
    out = sys.argv[2]
    base = layout.get("base", os.path.dirname(os.path.abspath(sys.argv[1])))
    latin, ja = layout.get("fontLatin", "Montserrat"), layout.get("fontJa", "Noto Sans JP")

    prs = Presentation()
    prs.slide_width = emu(layout["width"])
    prs.slide_height = emu(layout["height"])
    blank = prs.slide_layouts[6]

    for s in layout["slides"]:
        slide = prs.slides.add_slide(blank)
        bg = slide.background.fill
        bg.solid()
        bg.fore_color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        for it in s["items"]:
            if it["type"] == "shape":
                add_shape(slide, it)
            elif it["type"] == "text":
                add_text(slide, it, latin, ja)
            elif it["type"] == "image":
                try:
                    slide.shapes.add_picture(load_image(it["src"], base), emu(it["x"]), emu(it["y"]), emu(it["w"]), emu(it["h"]))
                except Exception as e:  # 画像が読めなくても他のページは作る
                    print(f"  WARN 画像を入れられなかった: {it['src'][:80]} ({e})")
    prs.save(out)
    print(f"PPTX: {os.path.abspath(out)}（{len(layout['slides'])}枚）")


if __name__ == "__main__":
    main()
