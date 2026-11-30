# ホームページの背景(夕方の屋台街)を、低ポリゴン・PS1風の一枚絵として書き出す。
# 実行: py -3.11 tools/render_site_bg.py   (numpy と Pillow が必要)
import os
import numpy as np
from PIL import Image

W, H = 480, 270
rng = np.random.default_rng(7)

# 空: 紫からだいだい色のグラデーション
HORIZON = 118
stops_y = [0, 45, 80, HORIZON, H]
stops_c = np.array([[18, 12, 52], [58, 32, 92], [150, 62, 96], [244, 140, 80], [244, 140, 80]], float)
ys = np.arange(H)
img = np.stack([np.interp(ys, stops_y, stops_c[:, i]) for i in range(3)], 1)[:, None, :].repeat(W, 1)
for _ in range(90):
    x, y = rng.integers(0, W), rng.integers(0, 55)
    img[y, x] = (255, 250, 200)
zbuf = np.full((H, W), np.inf)

CAM = np.array([0.0, 3.3, -6.0])
PITCH = 0.09
FOCAL = 300.0
CX, CY = W / 2, HORIZON + FOCAL * np.tan(PITCH) - 4
SUN = np.array([-0.4, 0.8, -0.45])
SUN /= np.linalg.norm(SUN)
FOG = np.array([190, 100, 96], float)


def to_view(p):
    q = np.asarray(p, float) - CAM
    c, s = np.cos(PITCH), np.sin(PITCH)
    return np.array([q[0], q[1] * c + q[2] * s, -q[1] * s + q[2] * c])


def tri(pts, color, glow=False, uv=None, tex=None):
    v = [to_view(p) for p in pts]
    if min(p[2] for p in v) < 0.5:
        return
    # PS1風: 投影した頂点を画素の格子に吸い付かせる
    s = np.array([[round(CX + FOCAL * p[0] / p[2]), round(CY - FOCAL * p[1] / p[2])] for p in v], float)
    x0, y0 = np.maximum(s.min(0).astype(int), 0)
    x1, y1 = np.minimum(s.max(0).astype(int) + 1, [W, H])
    if x0 >= x1 or y0 >= y1:
        return
    (ax, ay), (bx, by), (cx, cy) = s
    den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if den == 0:
        return
    gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    l0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / den
    l1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / den
    l2 = 1 - l0 - l1
    inside = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
    inv = l0 / v[0][2] + l1 / v[1][2] + l2 / v[2][2]
    z = 1 / np.where(inv == 0, 1e-9, inv)
    win = inside & (z < zbuf[y0:y1, x0:x1])
    if not win.any():
        return
    if tex is not None:
        # アフィン補間: 奥行きを考えないので、模様が三角形の境目で折れる
        u = l0 * uv[0][0] + l1 * uv[1][0] + l2 * uv[2][0]
        w = l0 * uv[0][1] + l1 * uv[1][1] + l2 * uv[2][1]
        col = tex[(w.astype(int)) % tex.shape[0], (u.astype(int)) % tex.shape[1]].astype(float)
    else:
        col = np.broadcast_to(np.array(color, float), z.shape + (3,)).copy()
    if not glow:
        n = np.cross(np.subtract(pts[1], pts[0]), np.subtract(pts[2], pts[0]))
        n = n / (np.linalg.norm(n) or 1)
        if np.dot(n, CAM - np.asarray(pts[0])) < 0:
            n = -n
        light = 0.5 + 0.6 * max(0.0, float(np.dot(n, SUN)))
        col = col * light * np.array([1.08, 0.94, 0.98])
    fog = np.clip((z - 14) / 55, 0, 0.8)[..., None] * (0.35 if glow else 1.0)
    col = col * (1 - fog) + FOG * fog
    img[y0:y1, x0:x1][win] = col[win]
    zbuf[y0:y1, x0:x1][win] = z[win]


def quad(a, b, c, d, color=None, **kw):
    uv = kw.pop('uv', None)
    tri([a, b, c], color, uv=None if uv is None else [uv[0], uv[1], uv[2]], **kw)
    tri([a, c, d], color, uv=None if uv is None else [uv[0], uv[2], uv[3]], **kw)


def box(x, y, z, w, h, d, color, **kw):
    X, Y, Z = x + w, y + h, z + d
    quad((x, y, z), (X, y, z), (X, Y, z), (x, Y, z), color, **kw)
    quad((x, y, Z), (X, y, Z), (X, Y, Z), (x, Y, Z), color, **kw)
    quad((x, y, z), (x, y, Z), (x, Y, Z), (x, Y, z), color, **kw)
    quad((X, y, z), (X, y, Z), (X, Y, Z), (X, Y, z), color, **kw)
    quad((x, Y, z), (X, Y, z), (X, Y, Z), (x, Y, Z), color, **kw)


def prism(x, y, z, r0, r1, h, color, sides=6, **kw):
    ang = np.linspace(0, 2 * np.pi, sides + 1)
    for a, b in zip(ang[:-1], ang[1:]):
        p = lambda t, r, yy: (x + r * np.cos(t), yy, z + r * np.sin(t))
        quad(p(a, r0, y), p(b, r0, y), p(b, r1, y + h), p(a, r1, y + h), color, **kw)
        tri([p(a, r1, y + h), p(b, r1, y + h), (x, y + h, z)], color, **kw)


# 地面: 石畳 (大きな四角形をそのまま貼り、PS1の歪みを出す)
tile = np.zeros((32, 32, 3), np.uint8)
for ty in range(4):
    for tx in range(4):
        shade = int(rng.integers(-12, 13))
        tile[ty * 8:ty * 8 + 8, tx * 8:tx * 8 + 8] = np.clip(np.array([112, 84, 88]) + shade, 0, 255)
tile[::8, :] = (58, 40, 52)
tile[:, ::8] = (58, 40, 52)
for gz in range(-3, 70, 5):
    for gx in range(-35, 35, 5):
        c = tile if -5 <= gx < 5 else (tile * 0.62).astype(np.uint8)
        quad((gx, 0, gz), (gx + 5, 0, gz), (gx + 5, 0, gz + 5), (gx, 0, gz + 5),
             uv=[(0, 0), (64, 0), (64, 64), (0, 64)], tex=c)


def building(x, z, w, h, d, color):
    box(x, 0, z, w, h, d, color)
    for wy in np.arange(1.0, h - 0.8, 1.3):
        for wx in np.arange(x + 0.4, x + w - 0.6, 1.1):
            if rng.random() < 0.55:
                lit = [(255, 214, 110), (255, 170, 90), (170, 220, 255)][rng.integers(0, 3)]
                quad((wx, wy, z - 0.05), (wx + 0.55, wy, z - 0.05),
                     (wx + 0.55, wy + 0.65, z - 0.05), (wx, wy + 0.65, z - 0.05), lit, glow=True)


# 遠くの街並み
x = -34.0
while x < 34:
    w = float(rng.uniform(2.5, 5))
    h = float(rng.uniform(3, 9.5)) if abs(x + w / 2) > 6 else float(rng.uniform(2, 5))
    building(x, float(rng.uniform(42, 54)), w, h, 3, (66, 46, 82))
    x += w + 0.3
# 通りの両側の建物
for side in (-1, 1):
    for i, z in enumerate(range(14, 40, 6)):
        w = 4.0
        bx = -12.5 if side < 0 else 8.5
        building(bx, z, w, float(rng.uniform(3.5, 6.5)), 5,
                 [(120, 74, 78), (86, 78, 112), (132, 96, 72)][(i + side) % 3])


def lantern(x, y, z, r=0.28):
    prism(x, y, z, r * 0.65, r, r * 0.8, (255, 80, 40), glow=True)
    prism(x, y + r * 0.8, z, r, r * 0.65, r * 0.8, (255, 120, 60), glow=True)
    box(x - r * 0.4, y + r * 1.6, z - r * 0.4, r * 0.8, 0.07, r * 0.8, (40, 20, 20))
    box(x - r * 0.4, y - 0.07, z - r * 0.4, r * 0.8, 0.07, r * 0.8, (40, 20, 20))


def stall(x, z, cloth):
    box(x, 0.45, z, 3.0, 0.85, 1.4, (150, 98, 52))
    box(x - 0.1, 1.3, z - 0.15, 3.2, 0.12, 1.7, (208, 158, 90))
    for wx in (x + 0.45, x + 2.55):
        prism(wx, 0.0, z - 0.05, 0.42, 0.42, 0.75, (46, 30, 28), sides=8)
    for px in (x + 0.05, x + 2.83):
        for pz in (z, z + 1.25):
            box(px, 1.4, pz, 0.12, 1.6, 0.12, (96, 56, 34))
    box(x - 0.25, 3.0, z - 0.35, 3.5, 0.28, 2.1, (118, 34, 30))
    for i in range(6):  # のれん
        nx = x + 0.15 + i * 0.46
        quad((nx, 2.35, z - 0.3), (nx + 0.4, 2.35, z - 0.3), (nx + 0.4, 3.0, z - 0.3), (nx, 3.0, z - 0.3), cloth)
    prism(x + 0.8, 1.42, z + 0.5, 0.3, 0.3, 0.55, (176, 180, 190), sides=8)
    prism(x + 1.9, 1.42, z + 0.4, 0.22, 0.28, 0.22, (236, 232, 220), sides=8)
    lantern(x - 0.35, 2.1, z - 0.4, 0.32)
    lantern(x + 3.35, 2.1, z - 0.4, 0.32)


stall(-8.4, 6.5, (186, 38, 34))
stall(5.2, 7.5, (36, 62, 140))
stall(-7.4, 17, (36, 110, 74))
stall(4.6, 20, (186, 38, 34))

# 街灯と木
for z in (9, 19, 29, 39):
    for lx in (-4.2, 4.2):
        box(lx - 0.06, 0, z, 0.12, 3.4, 0.12, (30, 24, 40))
        prism(lx, 3.4, z + 0.06, 0.16, 0.28, 0.35, (255, 236, 160), glow=True)
for tx, tz in ((-6.2, 13), (6.4, 14.5), (-6.0, 26), (6.2, 28)):
    box(tx - 0.12, 0, tz, 0.24, 1.1, 0.24, (90, 56, 36))
    prism(tx, 1.0, tz, 0.95, 0.05, 1.5, (48, 100, 66), sides=5)
    prism(tx, 1.9, tz, 0.7, 0.05, 1.3, (62, 122, 74), sides=5)
# 空にわたした提灯の列
for z, y in ((16, 4.7), (28, 4.5)):
    for i in range(9):
        t = i / 8
        lantern(-5 + 10 * t, y - 0.8 * np.sin(np.pi * t), z, 0.2)

# 15bitカラー風の色数と網目ディザ
bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - 0.5
d = np.tile(bayer, (H // 4 + 1, W // 4 + 1))[:H, :W, None]
out = np.clip(np.floor(img / 255 * 31 + 0.5 + d), 0, 31) * 255 / 31
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.makedirs(os.path.join(root, 'img'), exist_ok=True)
Image.fromarray(out.astype(np.uint8)).save(os.path.join(root, 'img', 'bg.png'), optimize=True)
print('saved img/bg.png')
