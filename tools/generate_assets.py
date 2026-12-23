# -*- coding: utf-8 -*-
"""生成小程序 tabBar 图标与水墨插画资源。"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "miniprogram" / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)

NORMAL = "#8E8C86"
ACTIVE = "#A63A2C"
S = 648


def canvas():
    return Image.new("RGBA", (S, S), (0, 0, 0, 0))


def thick_line(draw, pts, color, width=44):
    draw.line(pts, fill=color, width=width, joint="curve")
    r = width // 2
    for x, y in pts:
        draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def draw_bookmark(color):
    im = canvas()
    d = ImageDraw.Draw(im)
    pts = [(180, 120), (468, 120), (468, 548), (324, 442), (180, 548), (180, 120)]
    thick_line(d, pts, color, 42)
    # 内部小印章方块
    d.rounded_rectangle((264, 208, 384, 328), radius=22, fill=color)
    d.rectangle((292, 238, 356, 298), fill=(0, 0, 0, 0))
    d.line([(314, 238), (314, 298)], fill=color, width=16)
    d.line([(292, 268), (356, 268)], fill=color, width=16)
    return im


def draw_home(color):
    im = canvas()
    d = ImageDraw.Draw(im)
    # 展开的书本
    thick_line(d, [(96, 190), (96, 500), (250, 478), (324, 518), (398, 478), (552, 500), (552, 190)], color, 40)
    thick_line(d, [(96, 190), (212, 164), (324, 198), (436, 164), (552, 190)], color, 40)
    d.line([(324, 204), (324, 514)], fill=color, width=34)
    # 内页横线
    thick_line(d, [(152, 258), (262, 244)], color, 24)
    thick_line(d, [(152, 326), (262, 314)], color, 24)
    thick_line(d, [(386, 244), (496, 258)], color, 24)
    thick_line(d, [(386, 314), (496, 326)], color, 24)
    return im


def draw_search(color):
    im = canvas()
    d = ImageDraw.Draw(im)
    d.ellipse((116, 108, 478, 470), outline=color, width=44)
    thick_line(d, [(442, 434), (566, 558)], color, 52)
    # 镜中“字”简化笔画（小印章横竖）
    d.line([(206, 244), (388, 244)], fill=color, width=26)
    d.line([(192, 306), (402, 306)], fill=color, width=26)
    d.line([(252, 190), (252, 374)], fill=color, width=24)
    d.line([(342, 190), (342, 374)], fill=color, width=24)
    return im


def draw_pen(color):
    im = canvas()
    d = ImageDraw.Draw(im)
    # 旋转绘制毛笔
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    # 垂直放置毛笔，笔杆在上，笔尖朝下
    ld.rounded_rectangle((286, 86, 362, 380), radius=30, outline=color, width=38)
    ld.polygon([(278, 372), (370, 372), (350, 462), (324, 522), (298, 462)], fill=color)
    ld.rectangle((282, 366, 366, 394), fill=color)
    # 挂绳
    ld.arc((300, 44, 348, 102), start=180, end=360, fill=color, width=20)
    rotated = layer.rotate(-38, resample=Image.BICUBIC, center=(324, 324))
    im = Image.alpha_composite(im, rotated)
    d = ImageDraw.Draw(im)
    # 墨迹曲线
    thick_line(d, [(108, 548), (232, 536), (356, 552), (520, 530)], color, 34)
    return im


def save_icon(name, fn):
    for suffix, color in (("", NORMAL), ("-active", ACTIVE)):
        im = fn(color).resize((81, 81), Image.LANCZOS)
        im.save(ASSETS / f"{name}{suffix}.png", optimize=True)


save_icon("tab-home", draw_home)
save_icon("tab-search", draw_search)
save_icon("tab-pen", draw_pen)
save_icon("tab-bookmark", draw_bookmark)


def smooth_profile(points, samples=600):
    """用余弦插值让折线山脊更自然。"""
    out = []
    n = len(points) - 1
    for i in range(samples):
        t = i / (samples - 1) * n
        k = min(int(t), n - 1)
        f = t - k
        f = (1 - math.cos(math.pi * f)) / 2
        x = points[k][0] * (1 - f) + points[k + 1][0] * f
        y = points[k][1] * (1 - f) + points[k + 1][1] * f
        out.append((x, y))
    return out


def make_ink_banner():
    random.seed(42)
    w, h = 900, 430
    im = Image.new("RGB", (w, h), (241, 236, 226))
    d = ImageDraw.Draw(im, "RGBA")

    # 宣纸云纹底纹晕染
    for cx, cy, r in [(160, 120, 220), (700, 150, 250), (450, 360, 260)]:
        for rr in range(r, 0, -8):
            alpha = int(1.2 * (1 - rr / r) * 6)
            d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(220, 213, 198, alpha))

    # 朱砂落日
    sun_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sun_layer)
    sd.ellipse((650, 74, 722, 146), fill=(176, 65, 49, 175))
    sun_layer = sun_layer.filter(ImageFilter.GaussianBlur(1.2))
    im = Image.alpha_composite(im.convert("RGBA"), sun_layer)
    d = ImageDraw.Draw(im, "RGBA")

    layers = [
        ([(0, 300), (90, 210), (170, 252), (285, 142), (380, 238), (470, 188), (580, 275), (700, 170), (810, 230), (900, 192)], (112, 130, 120, 48), 6),
        ([(0, 330), (120, 260), (240, 300), (350, 205), (455, 282), (560, 238), (680, 308), (790, 224), (900, 276)], (80, 103, 93, 82), 4),
        ([(0, 372), (110, 314), (220, 344), (340, 286), (470, 356), (610, 292), (720, 350), (830, 300), (900, 338)], (47, 72, 63, 135), 2),
        ([(0, 408), (150, 364), (290, 396), (430, 352), (590, 402), (760, 360), (900, 390)], (30, 50, 44, 190), 1),
    ]
    for pts, rgba, blur in layers:
        layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        profile = smooth_profile(pts)
        poly = profile + [(w, h), (0, h)]
        ld.polygon(poly, fill=rgba)
        if blur:
            layer = layer.filter(ImageFilter.GaussianBlur(blur))
        im = Image.alpha_composite(im, layer)

    # 远飞鸟
    d = ImageDraw.Draw(im, "RGBA")
    for bx, by, sc in [(330, 98, 1.0), (356, 84, 0.8), (380, 104, 0.65), (590, 120, 0.7)]:
        d.arc((bx - 14 * sc, by, bx, by + 12 * sc), 200, 340, fill=(52, 64, 60, 165), width=3)
        d.arc((bx, by, bx + 14 * sc, by + 12 * sc), 200, 340, fill=(52, 64, 60, 165), width=3)

    # 宣纸细颗粒
    px = im.load()
    for y in range(h):
        for x in range(w):
            if random.random() < 0.07:
                r, g, b, a = px[x, y]
                delta = random.choice((-5, -3, 3, 4))
                px[x, y] = (max(0, min(255, r + delta)), max(0, min(255, g + delta)), max(0, min(255, b + delta)), a)

    out = im.convert("RGB")
    out.save(ASSETS / "ink-banner.jpg", quality=84, optimize=True)
    print("ink-banner.jpg bytes:", (ASSETS / "ink-banner.jpg").stat().st_size)


make_ink_banner()
print("Icons generated.")
