'use strict';
// 3D の町の建物・屋台・店舗・調理台 (背景と客は art.js の画像)

const KCAM = GL3.camera([0, 7.2, 8.6], [0, 0.6, -0.6], 40);   // 調理台
const MCAM = GL3.isoCamera([3.9, -0.2, -3.9], 10.5);           // 町の地図 (アイソメ)
const TCAM = GL3.camera([0, 5, 13], [0, 1.6, 0], 40);         // 店先
const TITLECAM = GL3.camera([0, 5.4, 14], [0, 2.5, 0], 40);   // タイトル

const now = () => performance.now() / 1000;

// ---- 3D の粒 (湯気・煙・油はね) ----
let puffs = [];
function puff(x, y, z, color, r, vy, life, a) {
  if (puffs.length < 160) puffs.push({ x, y, z, vx: rand(-0.25, 0.25), vy, vz: rand(-0.2, 0.2), r, color, life, max: life, a: a || 0.5 });
}
function updatePuffs(dt) {
  for (const p of puffs) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  puffs = puffs.filter(p => p.life > 0);
}
function drawPuffs() {
  for (const p of puffs) { const k = p.life / p.max, r = p.r * (1.5 - k * 0.5); ball(p.x, p.y, p.z, r, r, r, p.color, { a: p.a * k, e: 0.5 }); }
}

// ---- 部品 ----
function tree(x, z, s) {
  cyl(x, 0.7 * s, z, 0.18 * s, 1.4 * s, '#6b4424');
  ball(x, 1.9 * s, z, 0.9 * s, 0.85 * s, 0.9 * s, '#3f8a3c');
  ball(x + 0.45 * s, 1.5 * s, z + 0.2, 0.55 * s, 0.5 * s, 0.55 * s, '#55a246');
}
function building(x, z, w, h, d, c, win) {
  box(x, h / 2, z, w, h, d, c);
  for (let j = 0.55; j < h - 0.3; j += 0.7) for (let i = -w / 2 + 0.35; i < w / 2 - 0.2; i += 0.6)
    box(x + i, j, z + d / 2 + 0.01, 0.34, 0.38, 0.03, win || '#bfe3f5', { e: win ? 0.8 : 0.25 });
}
function house(x, z, s, c, roof) {
  box(x, 0.6 * s, z, 1.6 * s, 1.2 * s, 1.3 * s, c);
  // 切妻屋根
  box(x, 1.32 * s, z, 0.9 * s, 0.26 * s, 1.28 * s, c);
  for (const d of [-1, 1]) box(x + d * 0.42 * s, 1.48 * s, z, 1.08 * s, 0.13 * s, 1.55 * s, roof, { r: [0, 0, -d * 0.55] });
  box(x - 0.3 * s, 0.38 * s, z + 0.66 * s, 0.4 * s, 0.76 * s, 0.04, '#6b4424');
  box(x + 0.4 * s, 0.7 * s, z + 0.66 * s, 0.45 * s, 0.4 * s, 0.04, '#bfe3f5', { e: 0.3 });
}
function lantern(x, y, z, s) {
  ball(x, y, z, 0.34 * s, 0.45 * s, 0.34 * s, '#e2381f', { e: 0.45 });
  cyl(x, y + 0.46 * s, z, 0.18 * s, 0.12 * s, '#1c0e08');
  cyl(x, y - 0.46 * s, z, 0.18 * s, 0.12 * s, '#1c0e08');
}

// 場所ごとの目印。幅およそ4の範囲に建つ
const LANDMARKS = {
  homes() { house(-1.2, 0, 1, '#e8d9bd', '#a4432f'); house(0.9, -0.4, 1.15, '#cfd9c2', '#3f5f7a'); tree(1.9, 0.8, 0.55); },
  park() {
    cyl(0, 0.03, 0.2, 1.9, 0.06, '#6fae4c'); cyl(0.2, 0.08, 0.5, 0.7, 0.06, '#5db4d8');
    tree(-1.3, -0.4, 1); tree(1.3, -0.7, 1.15); tree(1.5, 0.8, 0.7); box(-0.9, 0.3, 0.9, 0.9, 0.12, 0.35, '#a06a35');
  },
  station() {
    box(0, 0.8, -0.3, 3.6, 1.6, 1.3, '#d9d4c8'); box(0, 1.72, -0.3, 3.9, 0.22, 1.5, '#8a3b2c');
    cyl(0, 2.15, 0.2, 0.45, 0.2, '#fff', { r: [Math.PI / 2, 0, 0], e: 0.4 }); box(0, 2.25, 0.32, 0.05, 0.3, 0.02, '#222'); box(0.1, 2.15, 0.32, 0.22, 0.05, 0.02, '#222');
    for (let i = -1; i <= 1; i++) box(i * 1.05, 0.5, 0.37, 0.7, 1, 0.04, '#4a5a66');
    box(0, 0.06, 1.15, 4.2, 0.1, 0.12, '#555'); box(0, 0.06, 1.5, 4.2, 0.1, 0.12, '#555');
  },
  office() { building(-1.2, 0, 1.2, 3.4, 1.1, '#7d93a8'); building(0.25, -0.5, 1.3, 4.4, 1.1, '#9aa9b8'); building(1.55, 0.3, 1, 2.6, 1, '#6c7f8c'); },
  neon() {
    building(-1.2, 0, 1.3, 2.4, 1.1, '#4a2f55', '#ffd04a'); building(0.3, -0.3, 1.3, 3.2, 1.1, '#2f3558', '#ff6ab0'); building(1.7, 0.1, 1.2, 2, 1, '#55302f', '#6affd0');
  },
  shrine() {
    for (const s of [-1, 1]) cyl(s * 1.1, 1.1, 0.8, 0.15, 2.2, '#d8391f');
    box(0, 2.25, 0.8, 3.1, 0.22, 0.35, '#d8391f'); box(0, 1.8, 0.8, 2.5, 0.14, 0.2, '#d8391f');
    box(0, 0.55, -0.7, 1.8, 1.1, 1.1, '#c9a46a'); GL3.draw('cone', [0, 1.55, -0.7], [1.6, 0.9, 1.2], '#35424a', { r: [0, Math.PI / 4, 0] });
    tree(-1.8, -0.6, 0.9); tree(1.8, -0.7, 1);
  },
};

// 目印のうち動くもの。地図がプリレンダリング画像のときも、3Dで重ねて描く
const LANDMARK_MOTION = {
  station() {
    const tx = ((now() * 1.5) % 5) - 2.5;
    box(tx, 0.45, 1.32, 1.5, 0.6, 0.55, '#3fa35c'); box(tx, 0.55, 1.6, 1.2, 0.22, 0.02, '#dff4ff', { e: 0.6 });
  },
  neon() {
    const on = Math.floor(now() * 2) % 2;
    box(-0.5, 1.8, 0.75, 0.25, 1.4, 0.12, on ? '#ff3f9a' : '#ffd04a', { e: 1 });
    box(1.05, 1.2, 0.75, 0.25, 1.1, 0.12, on ? '#4ad8ff' : '#ff6a3a', { e: 1 });
  },
};

// 屋台の外観
function stallModel(x, y, z, s, ry) {
  GL3.group([x, y, z], ry || 0, s, () => swappable('stall', [0, 0, 0], {}, () => {
    box(0, 0.75, 0, 2.6, 0.9, 1.3, '#9b5f2c'); box(0, 1.24, 0.1, 2.8, 0.1, 1.55, '#c99557');
    for (const a of [-1.22, 1.22]) for (const b of [-0.58, 0.58]) box(a, 1.95, b, 0.1, 1.45, 0.1, '#6b3d1a');
    box(0, 2.78, 0, 3.1, 0.18, 1.8, '#7a2a18'); box(0, 2.94, 0, 2.4, 0.16, 1.2, '#92361f');
    for (let i = 0; i < 5; i++) box(-0.98 + i * 0.49, 2.38, 0.68, 0.44, 0.6, 0.04, i % 2 ? '#c8301c' : '#e0462c', { r: [Math.sin(now() * 2 + i) * 0.08, 0, 0] });
    lantern(-1.65, 2.15, 0.65, 0.9); lantern(1.65, 2.15, 0.65, 0.9);
    for (const a of [-0.9, 0.9]) { GL3.draw('donut', [a, 0.42, 0.72], [0.34, 0.34, 0.34], '#2a1a10', { r: [Math.PI / 2, 0, 0] }); cyl(a, 0.42, 0.72, 0.06, 0.12, '#bbb', { r: [Math.PI / 2, 0, 0] }); }
    cyl(0.5, 1.5, 0, 0.35, 0.45, '#aab4bd'); cyl(-0.5, 1.4, 0.1, 0.25, 0.2, '#e8e2d4');
  }));
}

// 構えた店の外観
function shopModel(x, y, z, s) {
  GL3.group([x, y, z], 0, s, () => swappable('shop', [0, 0, 0], {}, () => {
    box(0, 1.5, -0.4, 5, 3, 1.8, '#e6d3b0'); box(0, 3.15, -0.3, 5.6, 0.35, 2.3, '#3a2a24'); box(0, 3.45, -0.4, 4.6, 0.3, 1.6, '#4a342c');
    box(0, 2.5, 0.56, 3, 0.65, 0.1, '#5a2a14'); for (let i = 0; i < 4; i++) box(-0.9 + i * 0.6, 2.5, 0.63, 0.32, 0.34, 0.04, '#ffd23f', { e: 0.7 });
    box(0, 0.85, 0.52, 1.5, 1.7, 0.05, '#5a3a22'); for (let i = 0; i < 4; i++) box(-0.57 + i * 0.38, 1.5, 0.62, 0.34, 0.55, 0.04, '#c8301c');
    for (const a of [-1.7, 1.7]) { box(a, 1.2, 0.52, 1, 0.9, 0.05, '#ffe9b0', { e: 0.7 }); lantern(a, 2.25, 0.85, 0.9); }
  }));
}

const SEAT_X = { 2: [-1.9, 1.9], 3: [-3.2, 0, 3.2], 4: [-4.5, -1.5, 1.5, 4.5] };

// 手前の調理台とカウンター、屋台の柱や店の備品
function drawCounter(isShop) {
  swappable(isShop ? 'counter_shop' : 'counter_stall', [0, 0, 0], {}, () => {
    box(0, -0.5, 0.9, 17, 0.7, 6.4, isShop ? '#8e979f' : '#8a5a30');
    // 調理台の天板: 屋台は木の板、店は金属板
    texPlane(0, -0.09, 0.9, 17, 6.4, isShop ? '#bcc6cf' : '#bb8149', isShop ? 'metal' : 'wood', 6, 2);
    box(0, -0.12, -2.85, 17, 0.5, 0.75, isShop ? '#5a2a14' : '#c99557');
    if (isShop) { for (const x of [-6.6, 6.2]) { cyl(x, 0.32, -2.1, 0.32, 0.6, '#e8e2d4'); cyl(x, 0.7, -2.1, 0.08, 0.5, '#7a4a20'); } }
    else {
      for (const x of [-6.7, 6.2]) { box(x, 1, -3.2, 0.28, 3.8, 0.28, '#6b3d1a'); lantern(x + (x < 0 ? 0.6 : -0.6), 1.7, -3, 1); }
    }
  });
}

// 天気ごとの、地図の画像と3Dの光の色
const MAP_LIGHT = { sunny: '#fff4e0', hot: '#ffdcaa', rain: '#9fb0cc', cold: '#c4d4f4' };
const mapImage = weather => weather === 'sunny' ? 'map_pre' : `map_pre_${weather}`;

// 町の地図。画像の使い方は2通り:
//   map_pre.png  目印の建物まで描いたプリレンダリング画像 (tools/render_bg.py で作る)。建物は奥行きだけを3Dで書く
//                雨・猛暑・寒波の日は map_pre_rain / _hot / _cold を使う (なければ晴れの画像に色味を重ねる)
//   map          地面と街並みだけの画像。目印の建物は3Dで描く。
//                自分の map.png を置いた場合や、目印のモデル (lm_*) を差し替えた場合はこちらになる
const BLOCK = 6.5;
const usePrerenderedMap = locs => !!CACHE.map_pre && !(CACHE.map && ART.map.src.endsWith('.png')) && !locs.some(l => GL3.hasModel(`lm_${l.id}`));
function drawTownMap(locs, selected, festival, weather) {
  const pre = usePrerenderedMap(locs), own = pre && !!CACHE[mapImage(weather)];
  paint(own ? mapImage(weather) : pre ? 'map_pre' : 'map', 0, 0, W, H);
  drawMapWeather(weather, own);
  GL3.pass(MCAM, { light: [0.25, 0.85, 0.5], sun: MAP_LIGHT[weather] });
  const place = (l, fn) => GL3.group([l.pos[0] - 0.4, 0, l.pos[1] - 0.4], Math.PI / 8, 0.95, fn);
  // 車や目じるしが建物の後ろに隠れるように、建物の奥行きを先に書く
  if (pre) locs.forEach(l => place(l, () => GL3.occlude(LANDMARKS[l.id])));
  // 道を行き来する車
  for (let k = 0; k < 5; k++) {
    const q = ((now() * (1.4 + k * 0.3) + k * 9) % 36) - 18, c = ((k % 3) - 1.5) * BLOCK, col = ['#d8453a', '#3a7ad8', '#f0c030', '#eeeeee', '#3aa860'][k];
    if (k % 2) { box(c + 0.3, 0.2, q, 0.45, 0.3, 0.85, col); box(c + 0.3, 0.45, q, 0.4, 0.22, 0.4, '#cfe8f5'); }
    else { box(q, 0.2, c - 0.3, 0.85, 0.3, 0.45, col); box(q, 0.45, c - 0.3, 0.4, 0.22, 0.4, '#cfe8f5'); }
    if (weather === 'rain') {   // 雨の日は前のライトをつける
      for (const d of [-0.13, 0.13]) box(k % 2 ? c + 0.3 + d : q + 0.44, 0.2, k % 2 ? q + 0.44 : c - 0.3 + d, 0.1, 0.1, 0.1, '#fff2a8', { e: 1 });
    }
  }
  locs.forEach(l => {
    const [x, z] = l.pos;
    if (l.id === selected) {
      box(x, 0.02, z, 5.0, 0.04, 5.0, '#ffd23f', { e: 0.6, a: 0.65 });
      cone(x, 5.2 + Math.sin(now() * 4) * 0.25, z, 0.55, -1.1, '#ff5a2a', { e: 0.7 });
    }
    place(l, () => {
      const motion = LANDMARK_MOTION[l.id] || (() => {});
      if (pre) motion();
      else swappable(`lm_${l.id}`, [0, 0, 0], {}, () => { LANDMARKS[l.id](); motion(); });
    });
    if (l.id === festival) for (let i = 0; i < 7; i++) lantern(x - 2.2 + i * 0.73, 1.3 + Math.sin(i + now() * 3) * 0.1, z + 2.3, 0.55);
  });
}
