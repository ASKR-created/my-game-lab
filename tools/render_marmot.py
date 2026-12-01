# ごあいさつ欄に出るマーモットと背景を、低ポリゴン3Dのプリレンダリング風画像として書き出す。
# 実行: py -3.11 tools/render_marmot.py   (numpy と Pillow が必要)
import os
import numpy as np
from PIL import Image, ImageDraw

W, H, SS = 110, 140, 4
SCALE = 41 * SS                      # 1 の長さ = 41 画素
LIGHT = np.array([-0.5, 0.7, -0.5])
LIGHT /= np.linalg.norm(LIGHT)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'img', 'marmot')
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - 0.5

FUR, DARK, CREAM = (166, 112, 62), (104, 66, 40), (232, 204, 152)
BLACK, MOUTH, TONGUE, TOOTH = (28, 18, 16), (96, 18, 22), (232, 104, 112), (252, 246, 224)

tris = []


def ellipsoid(center, radii, color, nu=12, nv=8, pitch=0.0, roll=0.0):
    """角ばった楕円体。pitch は前後の傾き、roll は左右の傾き"""
    cp, sp, cr, sr = np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    m = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])

    def point(i, j):
        a, b = i / nu * 2 * np.pi, j / nv * np.pi
        v = np.array([np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)]) * radii
        return m @ v + center
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)
            tris.append((np.array([a, b, c]), np.array(color, float)))
            tris.append((np.array([a, c, d]), np.array(color, float)))


def marmot(pose):
    """手前が -z。pose: stand / scream / walk1 / walk2"""
    walk = pose.startswith('walk')
    scream = pose == 'scream'
    step = 0.16 if pose == 'walk1' else -0.16
    if walk:
        # 四つ足で歩く (横向きに回して描く)
        ellipsoid((0, -0.55, 0.15), (0.55, 0.55, 0.92), FUR, pitch=-0.08)
        ellipsoid((0, -0.78, 0.02), (0.45, 0.34, 0.7), CREAM)
        head, tilt = np.array([0, -0.05, -0.82]), 0.0
        for x, z, s in ((-0.34, -0.52, step), (0.34, -0.52, -step), (-0.38, 0.62, -step), (0.38, 0.62, step)):
            ellipsoid((x, -1.15 + max(0, s) * 0.5, z + s), (0.17, 0.3, 0.2), DARK, 8, 6)
        ellipsoid((0, -0.5, 1.15), (0.2, 0.2, 0.45), DARK, 8, 6, pitch=-0.5)
    else:
        # 後ろ足で立つ
        ellipsoid((0, -0.55, 0.1), (0.62, 0.9, 0.55), FUR)
        ellipsoid((0, -0.62, -0.2), (0.43, 0.7, 0.34), CREAM)
        head, tilt = np.array([0, 0.62 if scream else 0.52, -0.02]), (-0.38 if scream else 0.0)
        for x in (-0.36, 0.36):
            ellipsoid((x, -1.38, -0.28), (0.24, 0.15, 0.36), DARK, 8, 6)
            if scream:   # 腕を前に出してふんばる
                ellipsoid((x * 1.65, -0.22, -0.33), (0.15, 0.42, 0.17), DARK, 8, 6, roll=x * 1.9)
            else:
                ellipsoid((x * 1.1, -0.35, -0.52), (0.15, 0.36, 0.16), DARK, 8, 6, roll=-x * 0.6)
        ellipsoid((0.5, -1.25, 0.35), (0.22, 0.18, 0.42), DARK, 8, 6, pitch=0.3)

    hx, hy, hz = head

    def on_head(x, y, z):
        c, s = np.cos(tilt), np.sin(tilt)
        return (hx + x, hy + y * c - z * s, hz + y * s + z * c)

    ellipsoid(head, (0.52, 0.47, 0.46), FUR, pitch=tilt)
    ellipsoid(on_head(0, 0.25, -0.12), (0.4, 0.2, 0.34), DARK, 10, 6, pitch=tilt)
    for x in (-0.42, 0.42):
        ellipsoid(on_head(x, 0.35, 0.02), (0.15, 0.16, 0.09), DARK, 8, 6)
    if scream:
        # 大きく開けた口
        ellipsoid(on_head(0, -0.19, -0.42), (0.31, 0.34, 0.17), CREAM, pitch=tilt)
        ellipsoid(on_head(0, -0.2, -0.55), (0.2, 0.27, 0.07), MOUTH, pitch=tilt)
        ellipsoid(on_head(0, -0.35, -0.6), (0.13, 0.09, 0.05), TONGUE, 8, 6, pitch=tilt)
        ellipsoid(on_head(0, 0.02, -0.63), (0.1, 0.07, 0.04), TOOTH, 6, 4, pitch=tilt)
        ellipsoid(on_head(0, 0.14, -0.56), (0.12, 0.09, 0.1), BLACK, 8, 6)
        for x in (-0.24, 0.24):   # ぎゅっと閉じた目
            ellipsoid(on_head(x, 0.2, -0.45), (0.14, 0.032, 0.04), BLACK, 8, 4, roll=-x * 1.9)
    else:
        ellipsoid(on_head(0, -0.12, -0.37), (0.28, 0.2, 0.2), CREAM)
        ellipsoid(on_head(0, -0.01, -0.57), (0.11, 0.08, 0.08), BLACK, 8, 6)
        ellipsoid(on_head(0, -0.22, -0.55), (0.07, 0.08, 0.03), TOOTH, 6, 4)
        for x in (-0.25, 0.25):
            ellipsoid(on_head(x, 0.11, -0.43), (0.075, 0.09, 0.05), BLACK, 8, 6)
            ellipsoid(on_head(x - 0.02, 0.14, -0.49), (0.025, 0.025, 0.02), (255, 255, 255), 6, 4)


def render(name, yaw):
    n = np.array([W * SS, H * SS])
    cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(0.12), np.sin(0.12)
    m = np.array([[1, 0, 0], [0, cp, sp], [0, -sp, cp]]) @ np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])
    img = np.zeros((n[1], n[0], 3))
    alpha = np.zeros((n[1], n[0]), bool)
    zbuf = np.full((n[1], n[0]), np.inf)
    for pts, color in tris:
        p = pts @ m.T
        s = np.stack([n[0] / 2 + p[:, 0] * SCALE, n[1] * 0.49 - p[:, 1] * SCALE], 1)
        (ax, ay), (bx, by), (cx, cy_) = s
        den = (by - cy_) * (ax - cx) + (cx - bx) * (ay - cy_)
        if abs(den) < 1e-6:
            continue
        x0, y0 = np.maximum(np.floor(s.min(0)).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(s.max(0)).astype(int) + 1, n)
        if x0 >= x1 or y0 >= y1:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        l0 = ((by - cy_) * (gx - cx) + (cx - bx) * (gy - cy_)) / den
        l1 = ((cy_ - ay) * (gx - cx) + (ax - cx) * (gy - cy_)) / den
        l2 = 1 - l0 - l1
        z = l0 * p[0, 2] + l1 * p[1, 2] + l2 * p[2, 2]
        win = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6) & (z < zbuf[y0:y1, x0:x1])
        normal = np.cross(p[1] - p[0], p[2] - p[0])
        normal /= np.linalg.norm(normal) or 1
        if normal[2] > 0:
            normal = -normal
        light = 0.55 + 0.55 * max(0.0, float(normal @ LIGHT))
        img[y0:y1, x0:x1][win] = np.clip(color * light, 0, 255)
        alpha[y0:y1, x0:x1][win] = True
        zbuf[y0:y1, x0:x1][win] = z[win]
    a = alpha.reshape(H, SS, W, SS).mean((1, 3))
    rgb = (img * alpha[..., None]).reshape(H, SS, W, SS, 3).sum((1, 3)) / np.maximum(a * SS * SS, 1)[..., None]
    solid = a >= 0.5
    dither = np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W, None]
    rgb = np.clip(np.floor(rgb / 255 * 31 + 0.5 + dither), 0, 31) * 255 / 31
    pad = np.pad(solid, 1)
    edge = (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]) & ~solid
    rgb[edge] = (36, 20, 18)
    out = np.dstack([rgb, np.where(solid | edge, 255, 0)]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(os.path.join(OUT, f'{name}.png'), optimize=True)
    tris.clear()


def scenery():
    """背景 (空と山) と、手前の岩。180×240"""
    rng = np.random.default_rng(5)
    bg = Image.new('RGB', (180, 240))
    d = ImageDraw.Draw(bg)
    for y in range(240):
        t = min(1, y / 150)
        d.line((0, y, 180, y), fill=(int(70 + 130 * t), int(140 + 90 * t), int(225 + 20 * t)))
    for cx, cy in ((38, 34), (140, 56)):
        for dx, dy, r in ((-14, 4, 10), (0, 0, 15), (15, 5, 9)):
            d.ellipse((cx + dx - r, cy + dy - r * 0.6, cx + dx + r, cy + dy + r * 0.6), fill=(246, 248, 255))
    for peak, top, half in (((40, 68), 68, 80), ((135, 86), 86, 75)):
        x = peak[0]
        d.polygon([(x - half, 170), (x, top), (x, 170)], fill=(112, 128, 160))
        d.polygon([(x, top), (x + half, 170), (x, 170)], fill=(82, 94, 128))
        d.polygon([(x - 18, top + 20), (x, top), (x + 18, top + 20), (x + 6, top + 15), (x - 5, top + 23)], fill=(244, 246, 252))
    d.rectangle((0, 150, 180, 240), fill=(88, 156, 68))
    for _ in range(260):
        x, y = int(rng.integers(0, 180)), int(rng.integers(152, 238))
        c = [(112, 182, 78), (66, 128, 54), (140, 196, 90)][rng.integers(0, 3)]
        d.polygon([(x - 2, y + 2), (x, y - 3), (x + 2, y + 2)], fill=c)

    rock = Image.new('RGBA', (180, 240), (0, 0, 0, 0))
    r = ImageDraw.Draw(rock)
    r.polygon([(8, 240), (20, 205), (52, 188), (96, 194), (130, 184), (164, 208), (174, 240)], fill=(128, 124, 128, 255), outline=(40, 30, 36, 255))
    r.polygon([(20, 205), (52, 188), (74, 214), (40, 224)], fill=(164, 160, 164, 255))
    r.polygon([(96, 194), (130, 184), (164, 208), (118, 216)], fill=(150, 144, 150, 255))
    r.polygon([(74, 214), (96, 194), (118, 216), (100, 240), (62, 240)], fill=(106, 102, 108, 255))
    bg.save(os.path.join(OUT, 'sky.png'), optimize=True)
    rock.save(os.path.join(OUT, 'rock.png'), optimize=True)


os.makedirs(OUT, exist_ok=True)
for pose, yaw in (('stand', 0.25), ('scream', 0.32), ('walk1', -1.25), ('walk2', -1.25)):
    marmot(pose)
    render(pose, yaw)
scenery()
print('saved marmot images')
