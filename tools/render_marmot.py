# ごあいさつ欄のマーモット (2Dの絵) を、出現 → 叫ぶ → 立ち去る の GIF アニメにする。
# 実行: py -3.11 tools/render_marmot.py   (Pillow が必要)
import os
from PIL import Image, ImageDraw, ImageFont

W, H, SS = 240, 320, 3
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'img', 'marmot')

LINE = (58, 34, 22)
FUR, DARK, CREAM = (186, 126, 70), (128, 82, 46), (244, 218, 168)
WHITE, BLACK, MOUTH, TONGUE = (255, 255, 255), (30, 20, 18), (128, 28, 34), (240, 112, 122)
FONT = ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc', 27 * SS)


class Pen:
    """座標は出来上がりの大きさで指定し、3倍で描いてから縮める"""
    def __init__(self, image, dx=0, dy=0):
        self.d, self.dx, self.dy = ImageDraw.Draw(image), dx, dy

    def p(self, x, y):
        return ((x + self.dx) * SS, (y + self.dy) * SS)

    def oval(self, cx, cy, rx, ry, fill, line=3):
        self.d.ellipse([self.p(cx - rx, cy - ry), self.p(cx + rx, cy + ry)], fill=fill,
                       outline=LINE if line else None, width=line * SS)

    def poly(self, points, fill, line=3):
        pts = [self.p(*q) for q in points]
        self.d.polygon(pts, fill=fill)
        if line:
            self.d.line(pts + [pts[0], pts[1]], fill=LINE, width=line * SS, joint='curve')

    def line(self, points, width=3, fill=LINE):
        self.d.line([self.p(*q) for q in points], fill=fill, width=width * SS, joint='curve')

    def limb(self, a, b, width, fill):
        """先の丸い手足"""
        for w, c in ((width + 6, LINE), (width, fill)):
            self.d.line([self.p(*a), self.p(*b)], fill=c, width=w * SS)
            for x, y in (a, b):
                self.oval(x, y, w / 2, w / 2, c, 0)


def scenery():
    im = Image.new('RGB', (W * SS, H * SS))
    d = ImageDraw.Draw(im)
    for y in range(H * SS):
        t = min(1, y / (200 * SS))
        d.line((0, y, W * SS, y), fill=(int(104 + 100 * t), int(182 + 55 * t), int(244 + 8 * t)))
    pen = Pen(im)
    for cx, cy in ((48, 44), (188, 74)):
        for dx, dy, r in ((-18, 5, 14), (0, -2, 20), (20, 6, 13)):
            pen.oval(cx + dx, cy + dy, r, r * 0.65, WHITE, 0)
    pen.poly([(-20, 210), (60, 104), (140, 210)], (126, 150, 190), 2)
    pen.poly([(90, 210), (180, 126), (265, 210)], (104, 126, 168), 2)
    pen.poly([(43, 127), (60, 104), (78, 128), (66, 124), (57, 134), (50, 123)], WHITE, 0)
    pen.poly([(164, 141), (180, 126), (197, 142), (186, 139), (177, 148), (171, 138)], WHITE, 0)
    pen.poly([(-5, 204), (70, 196), (160, 206), (245, 198), (245, 325), (-5, 325)], (112, 188, 82), 2)
    for x, y in ((18, 232), (52, 216), (206, 228), (186, 252), (30, 300), (220, 296), (150, 222), (96, 214)):
        pen.line([(x - 5, y - 7), (x, y), (x, y - 10)], 2, (62, 134, 54))
        pen.line([(x, y), (x + 5, y - 7)], 2, (62, 134, 54))
    return im


def rock(im):
    pen = Pen(im)
    pen.poly([(22, 322), (38, 272), (74, 252), (124, 262), (170, 248), (206, 278), (220, 322)], (158, 152, 158), 3)
    pen.poly([(44, 272), (74, 258), (104, 264), (80, 282)], (192, 188, 192), 0)
    pen.line([(104, 264), (122, 292), (112, 322)], 2, (104, 98, 106))
    pen.line([(170, 252), (160, 286), (190, 306)], 2, (104, 98, 106))


def front(pen, scream=False, blink=False):
    """正面を向いて立つ。基準の足もとは y=262"""
    pen.limb((163, 238), (186, 252), 20, DARK)                       # しっぽ
    pen.oval(120, 208, 50, 66, FUR)
    pen.oval(120, 218, 32, 49, CREAM, 0)
    for x in (92, 148):
        pen.oval(x, 267, 19, 11, DARK)
    head = 112 if scream else 128
    for x in (80, 160):
        pen.oval(x, head - 30, 14, 15, DARK)
        pen.oval(x, head - 29, 6, 7, TONGUE, 0)
    pen.oval(120, head, 48, 42, FUR)
    pen.poly([(92, head - 34), (120, head - 43), (148, head - 34), (136, head - 25), (120, head - 31), (104, head - 25)], DARK, 0)
    if scream:
        for x, s in ((98, 1), (142, -1)):                            # ぎゅっと閉じた目 > <
            pen.line([(x - 10 * s, head - 19), (x + 7 * s, head - 11), (x - 10 * s, head - 4)], 4)
        pen.oval(120, head + 20, 28, 32, CREAM, 0)
        pen.oval(120, head + 22, 20, 28, MOUTH)
        pen.oval(120, head + 39, 13, 9, TONGUE, 0)
        pen.poly([(111, head - 5), (129, head - 5), (128, head + 6), (121, head + 6), (120, head + 1), (119, head + 6), (112, head + 6)], WHITE, 2)
        pen.oval(120, head - 9, 11, 7, BLACK, 0)
        pen.limb((84, 180), (46, 148), 19, DARK)                     # 腕を広げる
        pen.limb((156, 180), (194, 148), 19, DARK)
    else:
        for x in (100, 140):
            if blink:
                pen.line([(x - 8, head - 8), (x + 8, head - 8)], 4)
            else:
                pen.oval(x, head - 9, 7, 9, BLACK, 0)
                pen.oval(x - 2, head - 12, 3, 3, WHITE, 0)
        pen.oval(120, head + 13, 25, 18, CREAM, 0)
        pen.poly([(113, head + 18), (127, head + 18), (126, head + 31), (114, head + 31)], WHITE, 2)
        pen.line([(120, head + 19), (120, head + 30)], 2)
        pen.line([(106, head + 17), (113, head + 21), (120, head + 15), (127, head + 21), (134, head + 17)], 2)
        pen.oval(120, head + 6, 10, 7, BLACK, 0)
        pen.limb((91, 184), (108, 214), 18, DARK)                    # 手を胸の前に
        pen.limb((149, 184), (132, 214), 18, DARK)


def side(pen, step):
    """左を向いて歩く。基準の中心は x=120、足もとは y=285"""
    a = 14 if step else -14
    pen.limb((100, 258), (100 + a, 280), 17, DARK)
    pen.limb((158, 258), (158 - a, 280), 17, DARK)
    pen.limb((176, 232), (208, 212 + (4 if step else -4)), 21, DARK)  # しっぽ
    pen.oval(130, 236, 58, 38, FUR)
    pen.oval(122, 252, 38, 17, CREAM, 0)
    pen.limb((86, 260), (86 - a, 280), 17, DARK)
    pen.limb((144, 262), (144 + a, 280), 17, DARK)
    pen.oval(92, 184, 12, 13, DARK)
    pen.oval(76, 210, 35, 31, FUR)
    pen.oval(50, 220, 19, 14, CREAM, 0)
    pen.oval(35, 213, 8, 6, BLACK, 0)
    pen.oval(66, 201, 5, 7, BLACK, 0)
    pen.oval(65, 199, 2, 2, WHITE, 0)
    pen.line([(36, 226), (47, 231), (58, 227)], 2)


def voice(im, big):
    pen = Pen(im)
    pen.oval(120, 36, 104 if big else 96, 30 if big else 27, WHITE)
    pen.poly([(132, 58), (156, 60), (140, 80)], WHITE, 0)
    pen.line([(132, 62), (140, 80), (155, 63)], 3)
    ImageDraw.Draw(im).text((120 * SS, 36 * SS), 'アーーーッ！', font=FONT, anchor='mm', fill=(224, 20, 20))


base = scenery()


def frame(kind, dx=0, dy=0, **options):
    im = base.copy()
    if kind == 'front':
        layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
        front(Pen(layer, dx, dy), **options)
        im.paste(layer, (0, 0), layer)
    rock(im)
    if kind == 'front' and options.get('scream'):
        voice(im, dx > 0)
    if kind == 'side':
        side(Pen(im, dx, dy), options['step'])
    return im.resize((W, H), Image.LANCZOS)


frames, times = [], []


def add(image, ms):
    frames.append(image)
    times.append(ms)


add(frame('empty'), 600)
for dy in (170, 128, 88, 50, 18, -8):                 # ひょこっと出てくる
    add(frame('front', 0, dy), 80)
add(frame('front'), 500)
add(frame('front', blink=True), 120)
add(frame('front'), 400)
scream_at = sum(times)
for i in range(18):                                   # 叫ぶ (ふるえる)
    add(frame('front', 3 if i % 2 else -3, -2 if i % 2 else 0, scream=True), 90)
add(frame('front'), 450)
add(frame('front', blink=True), 120)
add(frame('front'), 250)
for i, (dx, dy) in enumerate(((0, -48), (-8, -62), (-18, -36), (-26, -10))):   # 岩から飛びおりる
    add(frame('side', dx, dy, step=i % 2), 110)
for i in range(12):                                   # 左へ立ち去る
    add(frame('side', -44 - i * 20, 8 - (4 if i % 2 else 0), step=i % 2), 130)
add(frame('empty'), 1600)

os.makedirs(OUT, exist_ok=True)
# 全部のコマで同じ色の組を使うと、ちらつかない
sheet = Image.new('RGB', (W * 4, H))
for i, index in enumerate((0, 8, 10, len(frames) - 8)):
    sheet.paste(frames[index], (i * W, 0))
palette = sheet.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
quantized = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
quantized[0].save(os.path.join(OUT, 'marmot.gif'), save_all=True, append_images=quantized[1:],
                  duration=times, loop=0, optimize=False, disposal=1)
frame('front').save(os.path.join(OUT, 'still.png'), optimize=True)   # 動きを減らす設定のときの絵
print(f'frames {len(frames)}  total {sum(times)}ms  scream at {scream_at}ms')
