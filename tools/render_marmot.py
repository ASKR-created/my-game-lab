# ごあいさつ欄のマーモット (毛並みを描いた2Dの絵) を、出現 → 叫ぶ → 立ち去る の GIF アニメにする。
# すべてこのプログラムで描く (写真は使わない)。 実行: py -3.11 tools/render_marmot.py   (numpy と Pillow が必要)
import os
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

W, H, SS = 240, 320, 3
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'img', 'marmot')
FONT = ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc', 21 * SS)
SIZE = (W * SS, H * SS)


def S(points):
    return [(x * SS, y * SS) for x, y in points]


def smooth(points, steps=10):
    """点を通るなめらかな閉じた線 (Catmull-Rom)"""
    out = []
    n = len(points)
    for i in range(n):
        p0, p1, p2, p3 = (np.array(points[(i + k - 1) % n], float) for k in range(4))
        for t in np.linspace(0, 1, steps, endpoint=False):
            q = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                       + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
            out.append((float(q[0]), float(q[1])))
    return out


def fur(layer, outline, color, angle=1.57, length=7, density=0.5, seed=1, shade=0.32, soft=1.0):
    """輪郭の中を、陰影の付いた下地と短い毛の線でぬる。輪郭の外にも少し毛がはみ出す"""
    rng = np.random.default_rng(seed)
    shape = S(smooth(outline))
    mask = Image.new('L', SIZE, 0)
    ImageDraw.Draw(mask).polygon(shape, fill=255)
    xs, ys = [p[0] for p in shape], [p[1] for p in shape]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    gx, gy = np.meshgrid(np.arange(SIZE[0]), np.arange(SIZE[1]))
    u = np.clip((gx - x0) / max(1, x1 - x0), 0, 1)
    v = np.clip((gy - y0) / max(1, y1 - y0), 0, 1)
    light = 1 + shade * (0.65 - u) + shade * 0.5 * (0.45 - v)   # 左上が明るい
    light -= shade * 0.7 * np.clip(np.abs(u - 0.45) * 2 - 0.55, 0, 1)
    base = np.clip(np.array(color)[None, None, :] * light[..., None], 0, 255).astype(np.uint8)
    paint = Image.fromarray(base, 'RGB').convert('RGBA')
    d = ImageDraw.Draw(paint)
    wide = mask.filter(ImageFilter.MaxFilter(int(3 * soft) * 2 + 1))
    area = np.array(wide) > 0
    py, px = np.nonzero(area)
    count = int(len(px) / (SS * SS) * density)
    for i in rng.integers(0, len(px), count):
        x, y = px[i], py[i]
        a = angle + rng.normal(0, 0.28) + (x - (x0 + x1) / 2) / max(1, x1 - x0) * -0.55
        n = length * SS * rng.uniform(0.5, 1.2)
        k = light[y, x] * rng.choice([0.7, 0.85, 1.0, 1.18, 1.32], p=[0.16, 0.22, 0.28, 0.22, 0.12])
        c = tuple(int(min(255, v_ * k)) for v_ in color) + (255,)
        d.line((x, y, x + np.cos(a) * n, y + np.sin(a) * n), fill=c, width=max(1, SS - 1))
    # 毛先がふちから少し出るように、広げた形で切り抜く
    edge = np.array(wide.filter(ImageFilter.GaussianBlur(SS * 0.5)), float)
    speck = (rng.random(edge.shape) < 0.62) | (np.array(mask) > 0)
    cut = np.where(speck, edge, 0)
    paint.putalpha(Image.fromarray(cut.astype(np.uint8)))
    layer.alpha_composite(paint)


def blob(d, points, fill):
    d.polygon(S(smooth(points)), fill=fill)


def oval(d, cx, cy, rx, ry, fill):
    d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=fill)


PALE, GREY, TAN, DARK, DEEP = (190, 178, 150), (142, 132, 114), (164, 142, 112), (66, 48, 34), (38, 27, 20)


def standing(scream):
    """後ろ足で立つ姿。左上を向き、前足を胸にそろえる"""
    im = Image.new('RGBA', SIZE, (0, 0, 0, 0))
    fur(im, [(150, 268), (176, 262), (200, 282), (214, 296), (190, 298), (162, 290)], TAN, 0.7, 9, 0.55, 2)   # しっぽ
    # 胴
    fur(im, [(104, 108), (140, 100), (162, 130), (168, 178), (176, 226), (174, 266), (156, 292), (118, 296), (86, 286),
             (78, 250), (82, 205), (80, 168), (86, 132)], PALE, 1.62, 9, 0.62, 3, 0.4)
    fur(im, [(142, 128), (164, 158), (171, 214), (172, 262), (156, 284), (148, 236), (146, 186), (132, 142)], GREY, 1.5, 9, 0.35, 4, 0.25, 0.5)
    fur(im, [(96, 160), (118, 152), (130, 190), (126, 240), (108, 258), (94, 228)], (208, 196, 168), 1.68, 8, 0.28, 5, 0.18, 0.3)
    # 後ろ足
    fur(im, [(88, 250), (110, 256), (114, 284), (100, 298), (82, 296), (84, 274)], TAN, 1.8, 7, 0.55, 6)
    fur(im, [(136, 246), (162, 252), (160, 282), (146, 298), (128, 296), (132, 272)], TAN, 1.4, 7, 0.55, 7)
    d = ImageDraw.Draw(im)
    for x in (90, 140):
        blob(d, [(x - 11, 291), (x + 3, 288), (x + 14, 294), (x + 10, 301), (x - 8, 301)], DEEP)
    # 前足
    for k, (ox, oy) in enumerate(((0, 0), (24, 5))):
        shadow = Image.new('RGBA', SIZE, (0, 0, 0, 0))
        blob(ImageDraw.Draw(shadow), [(96 + ox, 146 + oy), (115 + ox, 150 + oy), (116 + ox, 174 + oy), (104 + ox, 200 + oy), (86 + ox, 196 + oy)], (40, 30, 18, 110))
        im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(3 * SS)))
        fur(im, [(90 + ox, 142 + oy), (108 + ox, 140 + oy), (110 + ox, 166 + oy), (100 + ox, 186 + oy), (86 + ox, 180 + oy), (84 + ox, 160 + oy)],
            TAN, 1.85, 6, 0.55, 8 + k)
        d = ImageDraw.Draw(im)
        blob(d, [(84 + ox, 176 + oy), (98 + ox, 178 + oy), (97 + ox, 192 + oy), (86 + ox, 196 + oy), (78 + ox, 190 + oy)], DARK)
        for j in range(3):
            d.line(S([(80 + ox + j * 5, 190 + oy), (77 + ox + j * 5, 199 + oy)]), fill=DEEP, width=2 * SS)
    # 頭 (叫ぶときは上を向く)
    dy = -2 if scream else 4
    P = lambda pts: [(x, y + dy) for x, y in pts]
    fur(im, P([(90, 74), (108, 58), (132, 58), (150, 74), (154, 100), (144, 122), (116, 128), (96, 118), (84, 96)]), PALE, 2.5, 6, 0.65, 12, 0.34)
    fur(im, P([(108, 56), (134, 57), (151, 74), (140, 82), (116, 74), (98, 74)]), (128, 108, 84), 2.9, 6, 0.45, 13, 0.2, 0.5)
    for x, y in ((146, 68), (102, 62)):
        fur(im, P([(x - 8, y), (x, y - 8), (x + 8, y - 1), (x + 4, y + 8), (x - 5, y + 7)]), (110, 86, 64), 2.0, 4, 0.5, 14, 0.2, 0.4)
    # 鼻づら
    top = 72 if scream else 82
    fur(im, P([(72, top + 6), (86, top - 6), (106, top - 2), (114, top + 14), (98, top + 22), (78, top + 18)]), (218, 206, 178), 2.7, 4, 0.7, 15, 0.22, 0.4)
    d = ImageDraw.Draw(im)
    D = lambda pts: [(x, y + dy) for x, y in pts]
    if scream:
        blob(d, D([(76, 90), (92, 86), (110, 94), (106, 114), (94, 122), (82, 112)]), (44, 14, 14))
        blob(d, D([(85, 104), (99, 102), (103, 113), (94, 119), (86, 113)]), (186, 92, 92))
        for x, y, h in ((81, 91, 8), (89, 89, 8)):                       # 上の歯
            d.polygon(S(D([(x, y), (x + 6, y - 1), (x + 5, y + h), (x + 1, y + h)])), fill=(236, 214, 150))
        d.polygon(S(D([(90, 118), (97, 118), (95, 110), (92, 110)])), fill=(228, 206, 148))
        d.line(S(D([(76, 90), (84, 112), (94, 123), (106, 114), (111, 95)])), fill=DARK, width=2 * SS, joint='curve')
        d.line(S(D([(113, 76), (121, 74), (128, 77)])), fill=DEEP, width=3 * SS, joint='curve')   # 細めた目
    else:
        d.line(S(D([(78, 100), (88, 104), (99, 100)])), fill=DARK, width=2 * SS, joint='curve')
        oval(d, 120, 78 + dy, 5, 5.5, DEEP)
        oval(d, 118.5, 76 + dy, 1.6, 1.6, (240, 240, 232))
    blob(d, D([(71, top + 2), (79, top - 5), (90, top - 4), (90, top + 4), (81, top + 9), (74, top + 8)]), (34, 24, 22))
    oval(d, 77, top - 1 + dy, 2, 1.3, (122, 104, 98))
    for k in range(5):                                                  # ひげ
        d.line(S(D([(86, top + 9 + k * 2), (56 - k * 2, top + 6 + k * 6)])), fill=(236, 230, 214, 190), width=1 * SS)
    return im


def walking(step):
    """四つ足で左へ歩く横向きの姿 (中心 x=120、足もと y=300)"""
    im = Image.new('RGBA', SIZE, (0, 0, 0, 0))
    a = 11 if step else -11

    def leg(x, foot, color, seed):
        fur(im, [(x - 12, 262), (x + 12, 262), (foot + 8, 292), (foot - 8, 292)], color, 1.57, 6, 0.55, seed)
        d = ImageDraw.Draw(im)
        blob(d, [(foot - 12, 290), (foot + 5, 287), (foot + 9, 298), (foot - 10, 300)], DEEP)
    leg(98, 98 + a, (122, 100, 76), 21)
    leg(170, 170 - a, (122, 100, 76), 22)
    lift = 5 if step else -3
    fur(im, [(188, 240), (214, 222 + lift), (236, 218 + lift), (232, 238 + lift), (206, 254)], TAN, 0.15, 10, 0.6, 23)
    fur(im, [(80, 232), (112, 212), (154, 208), (192, 226), (200, 256), (180, 278), (136, 282), (96, 274), (76, 256)], PALE, 0.2, 9, 0.62, 24, 0.36)
    fur(im, [(110, 212), (156, 209), (190, 228), (168, 234), (124, 230)], GREY, 0.15, 9, 0.4, 25, 0.2, 0.5)
    leg(100, 100 - a, TAN, 26)
    leg(166, 166 + a, TAN, 27)
    fur(im, [(46, 220), (64, 202), (90, 204), (102, 226), (94, 250), (66, 254), (46, 242)], PALE, 0.5, 6, 0.65, 28, 0.32)
    fur(im, [(30, 232), (46, 222), (58, 232), (54, 248), (36, 248)], (218, 206, 178), 0.4, 4, 0.7, 29, 0.2, 0.4)
    fur(im, [(76, 202), (86, 194), (93, 204), (84, 212)], (110, 86, 64), 1.0, 4, 0.5, 30, 0.2, 0.4)
    d = ImageDraw.Draw(im)
    blob(d, [(26, 232), (35, 227), (41, 233), (35, 239), (28, 238)], (34, 24, 22))
    d.line(S([(32, 243), (43, 246), (53, 242)]), fill=DARK, width=2 * SS, joint='curve')
    oval(d, 64, 220, 4.5, 5, DEEP)
    oval(d, 62.8, 218.4, 1.4, 1.4, (240, 240, 232))
    return im


def scenery():
    rng = np.random.default_rng(11)
    im = Image.new('RGBA', SIZE, (0, 0, 0, 255))
    d = ImageDraw.Draw(im)
    for y in range(150 * SS):
        t = y / (150 * SS)
        d.line((0, y, SIZE[0], y), fill=(int(176 + 36 * t), int(196 + 28 * t), int(206 + 14 * t), 255))
    blob(d, [(110, 50), (170, 8), (200, 26), (250, 6), (270, 130), (120, 130)], (132, 138, 108))
    blob(d, [(150, 40), (176, 20), (196, 46), (172, 72), (150, 64)], (168, 160, 138))

    def pine(x, base, h, color):
        for i in range(7):
            t = i / 7
            top = base - h + t * h * 0.82
            half = h * (0.05 + 0.17 * t) * rng.uniform(0.85, 1.15)
            d.polygon(S([(x, top), (x - half, top + h * 0.24), (x - half * 0.3, top + h * 0.2),
                         (x + half * 0.25, top + h * 0.21), (x + half, top + h * 0.25)]), fill=color)
    for x in range(-6, 150, 9):
        pine(x + rng.uniform(-4, 4), 175, rng.uniform(70, 140), (58, 80, 66, 255))
    for x in range(150, 260, 11):
        pine(x + rng.uniform(-4, 4), 160, rng.uniform(35, 80), (66, 88, 70, 255))
    blob(d, [(-20, 176), (60, 160), (130, 172), (180, 150), (260, 162), (260, 330), (-20, 330)], (112, 140, 74))
    for _ in range(900):
        x, y = rng.uniform(0, 240), rng.uniform(168, 300)
        c = [(138, 164, 88), (88, 118, 58), (160, 176, 104), (172, 166, 140)][rng.integers(0, 4)]
        d.line(S([(x, y), (x + rng.uniform(-3, 3), y - rng.uniform(2, 6))]), fill=c, width=SS)
    for x, base, h in ((10, 268, 100), (30, 250, 66), (222, 262, 96), (204, 240, 58), (62, 232, 48)):
        pine(x, base, h, (36, 56, 44, 255))
    return im.filter(ImageFilter.GaussianBlur(SS * 0.9))   # 背景は少しぼかして、手前を目立たせる


def foreground():
    """手前の岩と木の台"""
    rng = np.random.default_rng(3)
    im = Image.new('RGBA', SIZE, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    blob(d, [(40, 304), (72, 290), (120, 294), (170, 288), (208, 304), (200, 316), (52, 316)], (136, 134, 128))
    d.polygon(S([(-5, 298), (245, 310), (245, 325), (-5, 325)]), fill=(166, 116, 74))
    d.polygon(S([(-5, 298), (245, 310), (245, 315), (-5, 304)]), fill=(206, 160, 112))
    for _ in range(70):
        x, y = rng.uniform(-5, 235), rng.uniform(307, 320)
        d.line(S([(x, y), (x + rng.uniform(8, 30), y + rng.uniform(0, 2))]), fill=(130, 88, 56), width=SS)
    return im


def voice(im, big):
    d = ImageDraw.Draw(im)
    rx, ry = (84, 18) if big else (79, 16)
    d.ellipse(S([(146 - rx, 20 - ry), (146 + rx, 20 + ry)]), fill=(255, 255, 255), outline=(30, 20, 16), width=2 * SS)
    d.polygon(S([(94, 31), (74, 54), (112, 35)]), fill=(255, 255, 255))
    d.line(S([(94, 32), (74, 54), (112, 36)]), fill=(30, 20, 16), width=2 * SS)
    d.text((146 * SS, 20 * SS), 'アーーーッ！', font=FONT, anchor='mm', fill=(214, 18, 18))


BG, FG = scenery(), foreground()
POSES = {'quiet': standing(False), 'scream': standing(True), 'walk0': walking(0), 'walk1': walking(1)}


def frame(pose=None, dx=0, dy=0):
    im = BG.copy()
    if pose and pose.startswith('walk'):
        im.alpha_composite(FG)
    if pose:
        layer = Image.new('RGBA', SIZE, (0, 0, 0, 0))
        layer.paste(POSES[pose], (dx * SS, dy * SS))
        im.alpha_composite(layer)
    if not pose or not pose.startswith('walk'):
        im.alpha_composite(FG)
    if pose == 'scream':
        voice(im, dx > 0)
    return im.convert('RGB').resize((W, H), Image.LANCZOS)


frames, times = [], []


def add(image, ms):
    frames.append(image)
    times.append(ms)


add(frame(), 600)
for dy in (230, 176, 122, 70, 26, -6):               # 岩のうしろから立ち上がる
    add(frame('quiet', 0, dy), 80)
add(frame('quiet'), 1020)
scream_at = sum(times)
for i in range(18):                                   # 叫ぶ (ふるえる)
    add(frame('scream', 2 if i % 2 else -2, -1 if i % 2 else 1), 90)
add(frame('quiet'), 820)
for i, (dx, dy) in enumerate(((8, -34), (2, -40), (-8, -22), (-18, -4))):   # 台にとびのる
    add(frame(f'walk{i % 2}', dx, dy), 110)
for i in range(12):                                   # 左へ立ち去る
    add(frame(f'walk{i % 2}', -36 - i * 20, -2 if i % 2 else 2), 130)
add(frame(), 1600)

os.makedirs(OUT, exist_ok=True)
sheet = Image.new('RGB', (W * 4, H))
for i, index in enumerate((0, 7, 12, len(frames) - 10)):
    sheet.paste(frames[index], (i * W, 0))
palette = sheet.quantize(colors=200, method=Image.Quantize.MEDIANCUT)
quantized = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
quantized[0].save(os.path.join(OUT, 'marmot.gif'), save_all=True, append_images=quantized[1:],
                  duration=times, loop=0, optimize=False, disposal=1)
frame('quiet').save(os.path.join(OUT, 'still.png'), optimize=True)
print(f'frames {len(frames)}  total {sum(times)}ms  scream at {scream_at}ms')
