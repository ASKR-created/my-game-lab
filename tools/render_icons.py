# メニュー用アイコンを、低ポリゴン3Dのプリレンダリング風画像として書き出す。
# 実行: py -3.11 tools/render_icons.py   (numpy と Pillow が必要)
import os
import numpy as np
from PIL import Image

SIZE, SS = 48, 4          # 出来上がりの大きさと、描くときの拡大率
N = SIZE * SS
LIGHT = np.array([-0.5, 0.75, -0.45])
LIGHT /= np.linalg.norm(LIGHT)

tris = []


def tri(a, b, c, color):
    tris.append((np.array([a, b, c], float), np.array(color, float)))


def poly(pts, color):
    for i in range(1, len(pts) - 1):
        tri(pts[0], pts[i], pts[i + 1], color)


def extrude(outline, z0, z1, color):
    """正面の多角形(扇形に分割できる形)を奥行き方向に押し出す"""
    front = [(x, y, z0) for x, y in outline]
    back = [(x, y, z1) for x, y in outline]
    poly(front, color)
    poly(back[::-1], color)
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        poly([front[i], front[j], back[j], back[i]], color)


def box(x0, y0, z0, x1, y1, z1, color):
    extrude([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, color)


def disc(x, y, r, z0, z1, color, sides=10):
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    extrude([(x + r * np.cos(t), y + r * np.sin(t)) for t in a], z0, z1, color)


def render(name, yaw, pitch, size=SIZE):
    n_px = size * SS
    cy, sy = np.cos(yaw), np.sin(yaw)
    cp, sp = np.cos(pitch), np.sin(pitch)
    ry = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])
    rx = np.array([[1, 0, 0], [0, cp, sp], [0, -sp, cp]])
    m = rx @ ry
    view = [(p @ m.T, c) for p, c in tris]
    allp = np.concatenate([p for p, _ in view])
    lo, hi = allp[:, :2].min(0), allp[:, :2].max(0)
    scale = (n_px - 5 * SS) / (hi - lo).max()
    mid = (lo + hi) / 2
    img = np.zeros((n_px, n_px, 3))
    alpha = np.zeros((n_px, n_px), bool)
    zbuf = np.full((n_px, n_px), np.inf)
    gx, gy = np.meshgrid(np.arange(n_px) + 0.5, np.arange(n_px) + 0.5)
    for p, c in view:
        s = np.stack([n_px / 2 + (p[:, 0] - mid[0]) * scale, n_px / 2 - (p[:, 1] - mid[1]) * scale], 1)
        (ax, ay), (bx, by), (cx, cy_) = s
        den = (by - cy_) * (ax - cx) + (cx - bx) * (ay - cy_)
        if abs(den) < 1e-6:
            continue
        l0 = ((by - cy_) * (gx - cx) + (cx - bx) * (gy - cy_)) / den
        l1 = ((cy_ - ay) * (gx - cx) + (ax - cx) * (gy - cy_)) / den
        l2 = 1 - l0 - l1
        z = l0 * p[0, 2] + l1 * p[1, 2] + l2 * p[2, 2]
        win = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6) & (z < zbuf)
        n = np.cross(p[1] - p[0], p[2] - p[0])
        n /= np.linalg.norm(n) or 1
        if n[2] > 0:      # 手前向きにそろえる
            n = -n
        d = max(0.0, float(n @ LIGHT))
        col = c * (0.45 + 0.65 * d) + 90 * d ** 8   # 面ごとの陰影とつや
        shade = 1.12 - 0.28 * (gy[win] / n_px)          # 上が明るいグラデーション
        img[win] = np.clip(col * shade[:, None], 0, 255)
        alpha[win] = True
        zbuf[win] = z[win]
    # 縮小して輪郭をなめらかにし、透明部分を決める
    a = alpha.reshape(size, SS, size, SS).mean((1, 3))
    rgb = (img * alpha[..., None]).reshape(size, SS, size, SS, 3).sum((1, 3)) / np.maximum(a * SS * SS, 1)[..., None]
    solid = a >= 0.5
    # 15bitカラー風の色数と網目ディザ
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - 0.5
    dith = np.tile(bayer, (size // 4, size // 4))[..., None]
    rgb = np.clip(np.floor(rgb / 255 * 31 + 0.5 + dith), 0, 31) * 255 / 31
    # 暗いふち取り
    pad = np.pad(solid, 1)
    near = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    edge = near & ~solid
    rgb[edge] = (24, 20, 44)
    out = np.dstack([rgb, np.where(solid | edge, 255, 0)]).astype(np.uint8)
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    os.makedirs(os.path.join(root, 'img'), exist_ok=True)
    Image.fromarray(out, 'RGBA').save(os.path.join(root, 'img', f'icon_{name}.png'), optimize=True)
    tris.clear()


# 家
box(-1, -1, -0.8, 1, 0.35, 0.8, (245, 214, 150))
extrude([(-1.35, 0.3), (1.35, 0.3), (0, 1.45)], -1.0, 1.0, (215, 52, 38))
box(0.45, 0.65, -0.2, 0.8, 1.35, 0.2, (150, 90, 70))
box(-0.15, -1, -0.86, 0.45, -0.15, -0.8, (130, 76, 36))
box(-0.75, -0.45, -0.86, -0.32, 0.0, -0.8, (80, 190, 255))
render('home', 0.6, 0.42)

# 紙と鉛筆
box(-1.1, -1.35, 0, 0.8, 1.35, 0.25, (240, 244, 255))
for y in (0.75, 0.25, -0.25, -0.75):
    box(-0.8, y, -0.05, 0.45, y + 0.14, 0, (90, 120, 200))
c, s = np.cos(-0.7), np.sin(-0.7)
rot = lambda pts: [(0.45 + x * c - y * s, -0.15 + x * s + y * c) for x, y in pts]
extrude(rot([(-0.23, -0.75), (0.23, -0.75), (0.23, 0.95), (-0.23, 0.95)]), -0.55, -0.2, (255, 180, 20))
extrude(rot([(-0.23, -0.75), (0, -1.3), (0.23, -0.75)]), -0.55, -0.2, (225, 175, 125))
extrude(rot([(-0.23, 0.95), (0.23, 0.95), (0.23, 1.3), (-0.23, 1.3)]), -0.55, -0.2, (240, 90, 130))
render('blog', 0.4, 0.3)

# ゲームパッド
extrude([(-1.1, -0.45), (1.1, -0.45), (1.45, 0.1), (1.15, 0.65), (-1.15, 0.65), (-1.45, 0.1)], 0, 0.55, (128, 92, 232))
for x in (-1.1, 1.1):
    disc(x, -0.35, 0.52, 0.02, 0.53, (112, 78, 214))
box(-1.0, 0.02, -0.14, -0.36, 0.24, 0, (235, 235, 245))
box(-0.79, -0.19, -0.14, -0.57, 0.45, 0, (235, 235, 245))
disc(0.62, -0.02, 0.19, -0.18, 0, (255, 62, 62))
disc(0.99, 0.27, 0.19, -0.18, 0, (255, 220, 40))
render('game', 0.32, 0.55)

# ダウンロード
box(-0.35, 0.05, -0.3, 0.35, 1.35, 0.3, (40, 205, 90))
extrude([(-0.95, 0.15), (0, -0.75), (0.95, 0.15)], -0.3, 0.3, (40, 205, 90))
box(-1.3, -1.35, -0.6, 1.3, -1.0, 0.6, (180, 188, 205))
for x in (-1.3, 1.02):
    box(x, -1.0, -0.6, x + 0.28, -0.55, 0.6, (180, 188, 205))
render('download', 0.55, 0.38)
# おみくじ箱 (六角柱から棒が1本とび出す)
def column(r0, r1, y0, y1, color, sides=6):
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    low = [(r0 * np.cos(t), y0, r0 * np.sin(t)) for t in a]
    top = [(r1 * np.cos(t), y1, r1 * np.sin(t)) for t in a]
    poly(low, color)
    poly(top, color)
    for i in range(sides):
        j = (i + 1) % sides
        poly([low[i], low[j], top[j], top[i]], color)


column(0.85, 0.85, -1.3, 0.9, (205, 46, 32))
for y0, y1 in ((-1.45, -1.22), (0.82, 1.06)):
    column(0.95, 0.95, y0, y1, (230, 176, 48))
column(0.28, 0.28, 1.06, 1.1, (50, 18, 12))
box(-0.09, 1.05, -0.09, 0.09, 1.85, 0.09, (232, 196, 128))
box(-0.1, 1.85, -0.1, 0.1, 2.15, 0.1, (225, 40, 40))
# 正面の札と縦の模様 (六角柱の手前の面は z = -0.736)
box(-0.3, -0.85, -0.79, 0.3, 0.5, -0.73, (255, 244, 212))
for y in (0.12, -0.24, -0.6):
    box(-0.13, y, -0.82, 0.13, y + 0.18, -0.79, (40, 20, 16))
render('omikuji', 0.38, 0.38, size=64)
# 工事中 (しま模様のコーン)
box(-1.15, -1.35, -1.15, 1.15, -1.05, 1.15, (235, 105, 20))
bands = [(255, 120, 20), (250, 250, 245), (255, 120, 20), (250, 250, 245), (255, 120, 20)]
for i, color in enumerate(bands):
    r = lambda t: 0.9 - 0.74 * t / len(bands)
    y = lambda t: -1.05 + 2.5 * t / len(bands)
    column(r(i), r(i + 1), y(i), y(i + 1), color, sides=10)
render('construction', 0.5, 0.4)
# 一番人気 (王冠)
column(0.95, 0.95, -0.75, -0.15, (240, 180, 30), sides=10)
for i in range(5):
    t = 2 * np.pi * i / 5 - np.pi / 2
    x, z = 0.78 * np.cos(t), 0.78 * np.sin(t)
    tri((x - 0.35, -0.15, z), (x + 0.35, -0.15, z), (x * 1.12, 0.8, z * 1.12), (255, 205, 45))
    box(x * 1.12 - 0.12, 0.72, z * 1.12 - 0.12, x * 1.12 + 0.12, 0.96, z * 1.12 + 0.12, (230, 40, 50))
box(-0.18, -0.62, -1.0, 0.18, -0.28, -0.9, (40, 120, 255))
render('popular', 0.3, 0.38)

# 急上昇 (右上がりの矢印)
c, s = np.cos(-0.75), np.sin(-0.75)
turn = lambda pts: [(x * c - y * s, x * s + y * c) for x, y in pts]
extrude(turn([(-0.3, -1.35), (0.3, -1.35), (0.3, 0.25), (-0.3, 0.25)]), -0.3, 0.3, (240, 45, 35))
extrude(turn([(-0.85, 0.2), (0.85, 0.2), (0, 1.25)]), -0.3, 0.3, (240, 45, 35))
render('rising', 0.4, 0.3)
print('saved 8 icons')
