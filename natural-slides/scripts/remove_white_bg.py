#!/usr/bin/env python3
"""
natural-slides: イラストの白い背景を透明にする。

    python3 remove_white_bg.py in.png out.png [--threshold 245] [--no-trim]

- 画像の外周からつながっている「ほぼ白」の領域だけを透明にする。
  イラストの中にある白（シャツ、紙、画面など）は外周とつながっていなければ残る。
- 境界は1px ぼかして、資料に置いたときにギザギザが出ないようにする。
- 最後に透明な余白を切り詰める（--no-trim で切らない）。
"""
import sys
from collections import deque

from PIL import Image, ImageFilter


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        print(__doc__)
        sys.exit(2)
    threshold = 245
    if "--threshold" in sys.argv:
        threshold = int(sys.argv[sys.argv.index("--threshold") + 1])
        args = [a for a in args if a != str(threshold)]
    trim = "--no-trim" not in sys.argv
    src, dst = args[0], args[1]

    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()

    def whiteish(p):
        r, g, b, a = p
        return a == 0 or (r >= threshold and g >= threshold and b >= threshold)

    # 外周から塗りつぶし
    bg = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        i = y * w + x
        if bg[i] or not whiteish(px[x, y]):
            continue
        bg[i] = 1
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))

    mask = Image.frombytes("L", (w, h), bytes(0 if v else 255 for v in bg))
    mask = mask.filter(ImageFilter.GaussianBlur(0.8))
    alpha = Image.composite(im.getchannel("A"), Image.new("L", (w, h), 0), mask)
    out = im.copy()
    out.putalpha(alpha)
    if trim:
        box = out.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        if box:
            out = out.crop(box)
    out.save(dst)
    print(f"saved: {dst} ({out.size[0]}x{out.size[1]})")


if __name__ == "__main__":
    main()
