'use strict';
// 調理場ごとのミニゲーム。draw() は3D、hud() は画面に重ねる2D表示。

const AREA = { x: 0, y: 250, w: 1130, h: 362 };   // 調理操作を受け付ける範囲

const DISHES = {
  beer:    { name: 'ビール',     price: 600, cost: 180, station: 'beer', need: 'beer' },
  salad:   { short: 'サラダ', name: '千切りサラダ', price: 400, cost: 80,  station: 'cut', need: 'salad' },
  burger:  { short: 'バーグ', name: 'ハンバーグ', price: 1100, cost: 330, station: 'grill', need: 'grill' },
  karaage: { name: '唐揚げ',     price: 700, cost: 210, station: 'fry', need: 'fry' },
  ramen:   { name: 'ラーメン',   price: 950, cost: 240, station: 'boil', need: 'boil' },
  rice:    { short: '炒飯', name: 'チャーハン', price: 900, cost: 230, station: 'wok', need: 'wok' },
};

function drawDishIcon(type, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 40, s / 40);
  if (type === 'beer') {
    rr(10, -8, 10, 18, 5, null, '#e8f4ff', 3);
    rr(-13, -14, 26, 32, 4, '#f2a71b', '#a8761a', 2);
    rr(-15, -20, 30, 12, 6, '#fffaf0', '#b9a07a', 1.5);
  } else {
    oval(0, 8, 20, 10, '#f4f1ea', '#b9b2a4', 2);
    if (type === 'salad') {
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = i % 2 ? '#8fce55' : '#c8ee98'; ctx.lineWidth = 3;
        ctx.beginPath();
        const px = -13 + (i * 7) % 27, py = 8 - (i * 5) % 13;
        ctx.moveTo(px - 5, py + 3); ctx.quadraticCurveTo(px, py - 8, px + 6, py);
        ctx.stroke();
      }
    } else if (type === 'burger') {
      oval(0, 2, 13, 9, '#6e3418');
      oval(-2, -1, 9, 4, '#3b150a');
    } else if (type === 'karaage') {
      [[-8, 4], [7, 4], [0, -4]].forEach(([a, b]) => { oval(a, b, 8, 7, '#c8781f', '#8a4a10', 1.5); oval(a - 2, b - 2, 3, 2, '#eab05a'); });
    } else if (type === 'ramen') {
      ctx.fillStyle = '#c8302a'; ctx.beginPath(); ctx.arc(0, -1, 18, 0, Math.PI); ctx.fill();
      oval(0, -1, 18, 7, '#d99a3b', '#fff', 2);
      oval(-6, -2, 6, 3, '#fff4dc'); oval(-6, -2, 2, 1.5, '#f3a51b'); rr(3, -7, 11, 7, 2, '#2e5b2a');
    } else if (type === 'rice') {
      ctx.fillStyle = '#eec24a'; ctx.beginPath(); ctx.arc(0, 7, 13, Math.PI, 0); ctx.fill();
      [[-6, 2, '#e5602d'], [4, -1, '#4f9a3a'], [7, 4, '#e5602d'], [-2, -3, '#fff3b0']].forEach(([a, b, c]) => oval(a, b, 2, 2, c));
    }
  }
  ctx.restore();
}

const scr = (x, y, z) => GL3.project(KCAM, x, y, z);
const tool = h => GL3.onPlane(KCAM, clamp(mouse.x, 120, 1110), clamp(mouse.y, 280, 600), h);

// 画面上で楕円内にある調理スロットを探す
function slotAt(x, y, list, y3, rx, ry) {
  return list.findIndex(p => { const s = scr(p.x, y3, p.z); return ((x - s.x) / rx) ** 2 + ((y - s.y) / ry) ** 2 <= 1; });
}
// 焼き加減などのメーター (3D の位置の下に表示)
function meter(x, z, v, max, hi) {
  const s = scr(x, 0, z), w = 180, mx = s.x - w / 2, my = clamp(s.y, 300, 590);
  rr(mx, my, w, 16, 8, '#111', '#fff', 1);
  rr(mx + w * 0.9 / max, my, w * (hi - 0.9) / max, 16, 3, '#2f8f3d');
  rr(mx + w * clamp(v / max, 0, 1) - 4, my - 5, 8, 26, 4, v > 1.15 ? '#ff4a36' : '#ffe14d');
}
function label(x, y, z, str, size, color) { const s = scr(x, y, z); outlined(str, s.x, s.y, size || 20, color || '#fff'); }

// ===== ビールサーバー =====
const TapStation = {
  id: 'beer', name: 'ビール',
  help: '左ボタン長押し(Z)で液体、右ボタン長押し(X)で泡。黄線まで液、白線まで泡でスペース',
  reset() { this.liq = 0; this.foam = 0; this.spill = 0; this.pl = false; this.pf = false; this.holdL = false; this.holdR = false; this.wait = 0; },
  leave() { this.holdL = this.holdR = this.pl = this.pf = false; Sound.loop('pour', 900, 0); },
  down(x, y, b) {
    if (b === 0) this.holdL = true;
    if (b === 2) this.holdR = true;
  },
  up(x, y, b) { if (b === 0) this.holdL = false; if (b === 2) this.holdR = false; },
  key(k) { if (k === ' ' || k === 'Enter') this.serve(); },
  serve() {
    if (this.wait > 0) return;
    if (this.liq + this.foam < 0.3) { popText('まだ全然入ってない！', 640, 330, '#ff9a8a'); Sound.bad(); return; }
    const err = Math.abs(this.liq - 0.7) + Math.abs(this.foam - 0.27);
    const q = clamp(108 - err * 280 - this.spill * 150, 5, 100);
    this.wait = 0.7; this.leave();
    Game.finishDish('beer', q, 640, 360);
  },
  update(dt, active) {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.liq = this.foam = this.spill = 0; } return; }
    this.pl = active && !!(this.holdL || keys.z);
    this.pf = active && !this.pl && !!(this.holdR || keys.x);
    if (this.pl) { this.liq += 0.26 * dt; this.foam += 0.025 * dt; }
    if (this.pf) this.foam += 0.17 * dt;
    // 泡は少しずつ消える
    if (!this.pl && !this.pf && this.foam > 0) { const d = Math.min(this.foam, 0.006 * dt); this.foam -= d; this.liq += d * 0.3; }
    const over = this.liq + this.foam - 1;
    if (over > 0) {
      this.spill += over;
      if (this.foam >= over) this.foam -= over; else this.liq = 1 - this.foam;
      if (Math.random() < 0.4) puff(rand(-0.9, 0.9), 2.2, 1.9, '#fffaf0', 0.14, -1.4, 0.8, 0.9);
    }
    Sound.loop('pour', this.pf ? 3500 : 800, this.pl || this.pf ? 0.18 : 0);
  },
  H: 2.1,
  draw() {
    const H = this.H, z = 1.2;
    // 客が隠れないよう、注ぎ口は横の支柱から伸ばす
    swappable('beer_server', [0, 0, z], {}, () => {
      cyl(-2.3, 1.45, z, 0.28, 2.9, '#9aa5ae'); box(-1.15, 2.95, z, 2.5, 0.24, 0.34, '#7d8992'); cyl(0, 2.7, z, 0.16, 0.4, '#c9d2d9');
      box(-2.3, 3.2, z, 0.2, 0.7, 0.2, '#2a1a10', { r: [0, 0, this.pl ? 0.6 : this.pf ? -0.6 : 0] });
      box(0, 0.03, z, 2.8, 0.12, 2.2, '#5f6a74');
    });
    const lh = H * this.liq, fh = H * this.foam, y0 = 0.15;
    if (lh > 0.02) cyl(0, y0 + lh / 2, z, 0.84, lh, '#f2a71b', { e: 0.25 });
    if (fh > 0.02) { cyl(0, y0 + lh + fh / 2, z, 0.85, fh, '#fffaf0', { e: 0.35 }); for (let i = 0; i < 9; i++) ball(Math.cos(i * 0.7) * 0.6, y0 + lh + fh, z + Math.sin(i * 0.7) * 0.6, 0.22, Math.min(0.1, fh), 0.22, '#fffaf0', { e: 0.35 }); }
    if (this.pl || this.pf) { const top = y0 + lh + fh; cyl(0, (2.55 + top) / 2, z, this.pl ? 0.08 : 0.13, Math.max(0.01, 2.55 - top), this.pl ? '#f2a71b' : '#fffaf0', { e: 0.5, a: 0.85 }); }
    swappable('server_glass', [0, 0, z], {}, () => {
      tube(0, y0 + H / 2, z, 0.9, H, '#dcefff', { a: 0.16 });
      cyl(0, y0 - 0.03, z, 0.92, 0.08, '#cfe4f4');
      GL3.draw('donut', [1.12, y0 + H * 0.5, z], [0.6, 0.6, 0.75], '#cfe4f4', { r: [Math.PI / 2, 0, 0], a: 0.45 });
    });
    ring(0, y0 + H * 0.70, z, 0.93, '#ffd23f', { e: 1 });
    ring(0, y0 + H * 0.97, z, 0.93, '#ffffff', { e: 1 });
  },
  hud() {
    // 横から見た目盛り
    const gx = 230, gy = 305, gh = 270, gw = 80;
    rr(gx - 6, gy - 6, gw + 12, gh + 12, 10, 'rgba(0,0,0,.55)', '#dcefff', 2);
    const lh = gh * this.liq, fh = gh * this.foam;
    if (lh > 1) rr(gx, gy + gh - lh, gw, lh, 4, '#f2a71b');
    if (fh > 1) rr(gx, gy + gh - lh - fh, gw, fh, 4, '#fffaf0');
    const mark = (v, c, str) => {
      const y = gy + gh - gh * v;
      ctx.setLineDash([8, 5]); ctx.strokeStyle = c; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx - 14, y); ctx.lineTo(gx + gw + 14, y); ctx.stroke(); ctx.setLineDash([]);
      outlined(str, gx - 20, y, 17, c, '#2a1206', 'right');
    };
    mark(0.70, '#ffd23f', '液はここ');
    mark(0.97, '#ffffff', '泡はここ');
    button(850, 400, 210, 74, '提供する', () => this.serve(), { size: 28 });
    outlined('左：ビール ／ 右：泡', 955, 505, 19, '#ffe2b0');
  },
  status() { return { p: this.liq + this.foam }; },
};

// ===== 鉄板 =====
const GrillStation = {
  id: 'grill', name: '鉄板',
  help: '空き場所をクリックで肉を置く。焼けたら上へドラッグで裏返し、両面焼けたらクリックで盛り付け',
  pos: [{ x: -2.3, z: 0.4 }, { x: 2.3, z: 0.4 }],
  reset() { this.slots = [null, null]; this.press = null; },
  leave() { this.press = null; },
  down(x, y, b) {
    if (b !== 0) return;
    const i = slotAt(x, y, this.pos, 0.3, 175, 110);
    if (i < 0) return;
    if (!this.slots[i]) { this.slots[i] = { sides: [0, 0], cur: 0, flip: 0 }; Sound.splash(); return; }
    this.press = { i, x, y };
  },
  up(x, y, b) {
    if (b !== 0 || !this.press) return;
    const { i, x: sx, y: sy } = this.press; this.press = null;
    const m = this.slots[i];
    if (!m || m.flip > 0) return;
    const p = scr(this.pos[i].x, 0.4, this.pos[i].z);
    if (sy - y > 45) { m.cur = 1 - m.cur; m.flip = 0.35; Sound.flip(); popText('ひっくり返し！', p.x, p.y - 90, '#fff', 24); return; }
    if (Math.hypot(x - sx, y - sy) > 30) return;
    if (m.sides[0] >= 1.45 || m.sides[1] >= 1.45) { this.slots[i] = null; popText('黒こげ… 処分', p.x, p.y - 80, '#ff9a8a'); Sound.bad(); Game.waste('burger'); return; }
    if (Math.min(m.sides[0], m.sides[1]) < 0.6) { popText('まだ生焼けだ！', p.x, p.y - 90, '#9fd8ff', 24); Sound.tap(); return; }
    const sc = v => clamp(100 - Math.max(0, Math.abs(v - 1) - 0.1) * 220, 0, 100);
    this.slots[i] = null;
    Game.finishDish('burger', (sc(m.sides[0]) + sc(m.sides[1])) / 2, p.x, p.y - 60);
  },
  update(dt, active) {
    let n = 0;
    this.slots.forEach((m, i) => {
      if (!m) return;
      m.flip = Math.max(0, m.flip - dt);
      if (m.flip <= 0) m.sides[m.cur] = Math.min(1.7, m.sides[m.cur] + dt / 8.5);
      n++;
      const u = m.sides[m.cur];
      if (active && Math.random() < dt * (u > 1.2 ? 22 : 8)) puff(this.pos[i].x + rand(-1.2, 1.2), 0.3, this.pos[i].z + rand(-0.6, 0.8), u > 1.2 ? '#444444' : '#eeeeee', 0.16, 1.4, 1, 0.45);
    });
    Sound.loop('grill', 3200, n * (active ? 0.09 : 0.025), 'highpass');
  },
  color(v) { return mix([[0, [222, 112, 112]], [0.5, [186, 112, 82]], [1, [124, 62, 24]], [1.25, [88, 40, 18]], [1.6, [22, 14, 10]]], v); },
  draw() {
    swappable('grill', [0, 0, 0.4], {}, () => {
      box(0, -0.04, 0.4, 9.6, 0.2, 3.6, '#34383d');
      texPlane(0, 0.102, 0.4, 9.6, 3.6, '#454b52', 'metal', 3, 1);
      for (const z of [-1.48, 2.28]) box(0, 0.08, z, 9.8, 0.34, 0.18, '#767e86');
    });
    this.pos.forEach((p, i) => {
      const m = this.slots[i];
      if (!m) { ring(p.x, 0.13, p.z, 1.3, '#8a929a'); return; }
      const lift = Math.sin((m.flip / 0.35) * Math.PI) * 1.7, a = Math.PI * (m.flip / 0.35);
      const top = this.color(m.sides[1 - m.cur]), under = this.color(m.sides[m.cur]);
      cyl(p.x, 0.115, p.z, 1.45, 0.01, '#000000', { a: 0.35 });
      const y = 0.42 + lift;
      swappable('patty', [p.x, y, p.z], { r: [a, 0, 0], tint: { top, bottom: under } }, () => {
        dome(p.x, y, p.z, 1.4, 0.34, 1.05, top, { r: [a, 0, 0], part: 'top' });
        // 側面は下になっている面の焼き色
        GL3.draw('cyl', [p.x, y - 0.12 * Math.cos(a), p.z - 0.12 * Math.sin(a)], [1.4, 0.24, 1.05], under, { r: [a, 0, 0], e: 0.3, part: 'bottom' });
        if (m.sides[1 - m.cur] > 0.4 && m.flip <= 0) for (let k = -2; k <= 2; k++) box(p.x + k * 0.42, y + 0.34 * Math.sqrt(1 - (k * 0.3) ** 2), p.z, 0.12, 0.05, 1.3 - Math.abs(k) * 0.18, '#3a1606', { part: 'mark' });
      });
    });
  },
  hud() {
    this.pos.forEach((p, i) => {
      const m = this.slots[i];
      if (!m) { label(p.x, 0.2, p.z, 'クリックで肉を置く', 20, '#dfe5ea'); return; }
      const under = m.sides[m.cur], top = m.sides[1 - m.cur];
      meter(p.x, 1.9, under, 1.6, 1.1);
      label(p.x, 0.4, -1.6, `焼き中の面：${this.word(under)} ／ 上の面：${this.word(top)}`, 18, '#ffe2b0');
    });
  },
  word(v) { return v < 0.1 ? '生' : v < 0.6 ? '生焼け' : v < 0.9 ? '浅め' : v <= 1.12 ? 'ばっちり' : v < 1.45 ? '焼きすぎ' : '黒こげ'; },
  status() {
    let p = 0, alert = null, danger = false;
    this.slots.forEach(m => {
      if (!m) return;
      const u = m.sides[m.cur], o = m.sides[1 - m.cur];
      p = Math.max(p, u);
      if (u > 1.15) { alert = 'こげる！'; danger = true; }
      else if (u >= 0.9 && !danger) alert = o >= 0.6 ? '盛り付け！' : '裏返せ！';
    });
    return { p, alert, danger };
  },
};

// ===== 揚げ場 =====
const FryStation = {
  id: 'fry', name: '揚げ場',
  help: '空きをクリックで鶏肉を投入。きつね色（緑の帯）になったらクリックで引き上げる',
  pos: [{ x: -3.1, z: 0.3 }, { x: 0, z: 0.3 }, { x: 3.1, z: 0.3 }],
  reset() { this.slots = [null, null, null]; },
  down(x, y, b) {
    if (b !== 0) return;
    const i = slotAt(x, y, this.pos, 0.5, 130, 100);
    if (i < 0) return;
    const p = this.pos[i], v = this.slots[i], s = scr(p.x, 0.6, p.z);
    if (v === null) { this.slots[i] = 0; Sound.splash(); for (let k = 0; k < 10; k++) puff(p.x + rand(-0.8, 0.8), 0.5, p.z + rand(-0.8, 0.8), '#ffe08a', 0.13, 2, 0.5, 0.8); return; }
    if (v < 0.6) { popText('まだ早い！', s.x, s.y - 90, '#9fd8ff', 24); Sound.tap(); return; }
    this.slots[i] = null;
    if (v >= 1.4) { popText('黒こげ… 処分', s.x, s.y - 80, '#ff9a8a'); Sound.bad(); Game.waste('karaage'); return; }
    Game.finishDish('karaage', clamp(100 - Math.max(0, Math.abs(v - 1) - 0.08) * 250, 5, 100), s.x, s.y - 60);
  },
  update(dt, active) {
    let n = 0, hi = 0;
    this.slots = this.slots.map(v => { if (v === null) return null; n++; hi = Math.max(hi, v); return Math.min(1.6, v + dt / 11); });
    if (active) this.slots.forEach((v, i) => { if (v !== null && v > 1.15 && Math.random() < dt * 10) puff(this.pos[i].x, 0.8, this.pos[i].z, '#555555', 0.2, 1.5, 1); });
    Sound.loop('fry', 2200 + hi * 3000, n * (active ? 0.07 : 0.02));
  },
  draw() {
    const t = now();
    swappable('fryer', [0, 0, 0.3], {}, () => {
      box(0, 0.1, 0.3, 9.8, 0.4, 3.4, '#aab4bd');
      box(0, 0.31, 0.3, 9.3, 0.04, 2.95, '#c9871c', { e: 0.15 });
    });
    this.pos.forEach((p, i) => {
      const v = this.slots[i];
      swappable('fry_basket', [p.x, 0, p.z], {}, () => {
        ring(p.x, 0.45, p.z, 1.2, '#dfe6ec');
        box(p.x, 0.55, p.z + 1.65, 0.16, 0.14, 0.9, '#5a636b');
      });
      if (v === null) return;
      const c = mix([[0, [240, 184, 168]], [0.4, [244, 214, 150]], [1, [201, 118, 28]], [1.25, [125, 62, 16]], [1.5, [30, 18, 8]]], v);
      [[-0.48, 0.2], [0.42, 0.3], [0, -0.45]].forEach(([a, b], k) => {
        const w = Math.sin(t * 6 + k * 2) * 0.05;
        swappable('karaage', [p.x + a, 0.52 + w, p.z + b], { tint: { coat: c } }, () => {
          ball(p.x + a, 0.52 + w, p.z + b, 0.46, 0.32, 0.4, c, { part: 'coat' });
          ball(p.x + a - 0.18, 0.7 + w, p.z + b + 0.1, 0.2, 0.16, 0.2, c, { part: 'coat' });
          ball(p.x + a + 0.2, 0.66 + w, p.z + b - 0.1, 0.17, 0.15, 0.17, c, { part: 'coat' });
        });
      });
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4 + t * 1.7, r = 0.5 + ((t * 0.8 + k * 0.23) % 0.62), s = 0.05 + (k % 3) * 0.025;
        ball(p.x + Math.cos(a) * r, 0.36, p.z + Math.sin(a) * r, s, s, s, '#fff2c0', { e: 0.8, a: 0.8 });
      }
    });
  },
  hud() {
    this.pos.forEach((p, i) => {
      if (this.slots[i] === null) label(p.x, 0.4, p.z, 'クリックで投入', 19, '#fff3c8');
      else meter(p.x, 2.0, this.slots[i], 1.5, 1.08);
    });
  },
  status() {
    const v = Math.max(0, ...this.slots.map(s => s || 0));
    return { p: v, alert: v > 1.15 ? 'こげる！' : v >= 0.9 ? '揚がった！' : null, danger: v > 1.15 };
  },
};

// ===== 中華鍋 =====
const WokStation = {
  id: 'wok', name: '中華鍋',
  help: 'クリックで具材を投入。鍋の上でマウスをグルグル回して炒める。手を止めると焦げる！',
  z: 0.4, R: 2.2,
  center() { return scr(0, 0.9, this.z); },
  reset() { this.on = false; this.prog = 0; this.heat = 0; this.scorch = 0; this.last = null; this.vel = 0; this.moved = 0; this.grains = []; },
  leave() { this.last = null; },
  down(x, y, b) {
    const c = this.center();
    if (b !== 0 || this.on || Math.hypot(x - c.x, (y - c.y) * 1.35) > 220) return;
    this.reset(); this.on = true; Sound.splash();
    for (let i = 0; i < 90; i++) this.grains.push({ a: rand(0, 6.28), r: Math.sqrt(Math.random()) * 1.45, c: pick(['#fff3c4', '#f6d35c', '#f6d35c', '#fff3c4', '#e5602d', '#4f9a3a']) });
  },
  move(x, y) {
    if (!this.on) return;
    const c = this.center(), dx = x - c.x, dy = (y - c.y) * 1.35, r = Math.hypot(dx, dy);
    if (r < 25 || r > 320) { this.last = null; return; }
    const a = Math.atan2(dy, dx);
    if (this.last !== null) {
      let d = a - this.last;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 1.6) {
        this.moved += Math.abs(d);
        for (const g of this.grains) g.a += d * rand(0.4, 1.1);
      }
    }
    this.last = a;
  },
  update(dt, active) {
    if (!this.on) { Sound.loop('wok', 1600, 0); return; }
    // 回転速度はならして計算する (毎秒1.4回転まで有効)
    const k = Math.exp(-dt * 8);
    this.vel = this.vel * k + (this.moved / Math.max(dt, 0.001)) * (1 - k);
    this.moved = 0;
    const speed = Math.min(this.vel, Math.PI * 2 * 1.4);
    this.prog += speed * dt / (Math.PI * 2 * 9);
    if (speed > 2.5) { this.heat -= 0.5 * dt; if (Math.random() < dt * 6) Sound.noise(0.1, 2500, 0.12); }
    else this.heat += (active ? 0.28 : 0.1) * dt;
    this.heat = clamp(this.heat, 0, 1);
    if (this.heat > 0.55) this.scorch += (this.heat - 0.55) * dt * 0.6;
    if (active && Math.random() < dt * (3 + this.heat * 15)) puff(rand(-1.2, 1.2), 1, this.z + rand(-1, 1), this.scorch > 0.4 ? '#555555' : '#eeeeee', 0.17, 1.5, 1, 0.4);
    Sound.loop('wok', 1600, active ? 0.08 + this.heat * 0.08 : 0.02);
    if (this.scorch >= 1) { this.reset(); popText('焦げついた…', 640, 330, '#ff9a8a'); Sound.bad(); Game.waste('rice'); }
    else if (this.prog >= 1) { const q = 100 - this.scorch * 110; this.reset(); Game.finishDish('rice', q, 640, 360); }
  },
  draw() {
    const z = this.z, R = this.R;
    swappable('wok', [0, 0, z], {}, () => {
      cyl(0, 0, z, 1.9, 0.14, '#222428');
      bowl(0, 1.2, z, R, 0.95, R * 0.92, '#2c2f34');
      GL3.draw('ring', [0, 1.2, z], [R, R, R * 0.92], '#6a727a');
      box(R + 1.0, 1.25, z, 2.1, 0.22, 0.34, '#4a3320');
    });
    if (this.on) for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.28, h = 0.25 + this.heat * 0.6 + Math.random() * 0.25;
      cone(Math.cos(a) * 2.0, h / 2, z + Math.sin(a) * 1.85, 0.13, h, i % 2 ? '#ff8a20' : '#4a90ff', { e: 1, a: 0.8 });
    }
    for (const g of this.grains) {
      const t = g.r / R, y = 1.2 - 0.95 * Math.sqrt(Math.max(0, 1 - t * t)) + 0.09;
      const c = this.scorch > 0.45 && g.r > 1.45 - this.scorch ? '#5a3210' : g.c;
      ball(Math.cos(g.a) * g.r, y, z + Math.sin(g.a) * g.r * 0.92, 0.13, 0.09, 0.11, c);
    }
    if (this.on) {
      const m = tool(1.1), x = clamp(m.x, -1.8, 1.8), mz = clamp(m.z, z - 1.6, z + 1.6);
      swappable('ladle', [x, 1.25, mz], {}, () => {
        bowl(x, 1.25, mz, 0.38, 0.22, 0.38, '#cfd7de');
        GL3.draw('cyl', [x - 0.55, 1.7, mz + 0.55], [0.07, 1.5, 0.07], '#cfd7de', { r: [0.65, 0.78, 0] });
      });
    }
  },
  hud() {
    if (!this.on) { label(0, 1.2, this.z, 'クリックで具材を投入', 24); return; }
    const g = (x, y, str, v, c) => { outlined(str, x + 90, y - 22, 20, '#ffe2b0'); bar(x, y, 180, 22, v, c); };
    g(930, 320, '炒め具合', this.prog, '#ffc233');
    g(930, 540, '鍋の熱さ', this.heat, this.heat > 0.55 ? '#ff4a36' : '#ff9a3c');
    g(90, 540, '焦げ', this.scorch, '#b8682a');
  },
  status() {
    return { p: this.on ? this.prog : 0, alert: this.on ? (this.heat > 0.55 ? '焦げる！' : '調理中') : null, danger: this.on && this.heat > 0.55 };
  },
};

// ===== 洗い場 =====
const WashStation = {
  id: 'wash', name: '洗い場',
  help: '左ボタンを押したままゴシゴシこすって皿を洗う。きれいな皿がないと料理が出せない！',
  z: 0.4,
  reset() { this.p = 0; this.holding = false; this.last = null; this.spots = this.makeSpots(); this.dist = 0; },
  makeSpots() { return Array.from({ length: 16 }, () => { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 1.25; return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: rand(0.18, 0.42) }; }); },
  leave() { this.holding = false; this.last = null; },
  down(x, y, b) { if (b === 0) { this.holding = true; this.last = { x, y }; } },
  up(x, y, b) { if (b === 0) this.leave(); },
  move(x, y) {
    if (!this.holding || Game.dirty <= 0) return;
    const c = scr(0, 0.5, this.z);
    if (this.last && Math.hypot(x - c.x, (y - c.y) * 1.4) < 220) {
      const d = Math.min(80, Math.hypot(x - this.last.x, y - this.last.y));
      this.p += d / 1700; this.dist += d;
      if (this.dist > 140) { this.dist = 0; Sound.noise(0.1, 4000, 0.15); const m = tool(0.7); puff(m.x, 0.8, m.z, '#eefaff', 0.16, 0.8, 0.8, 0.7); }
      if (this.p >= 1) {
        this.p = 0; this.spots = this.makeSpots();
        Game.dirty--; Game.clean++; Sound.bell(); popText('ピカピカ！', c.x, 300, '#bdefff');
      }
    }
    this.last = { x, y };
  },
  update() {},
  draw() {
    const z = this.z;
    swappable('sink', [0, 0, z], {}, () => {
      box(0, -0.04, z, 7.4, 0.14, 3.8, '#6f98ad');
      texPlane(0, 0.072, z, 7.4, 3.8, '#80abc2', 'metal', 3, 2);
      for (const s of [-1, 1]) { box(s * 3.8, 0.2, z, 0.24, 0.6, 4, '#c2ccd4'); box(0, 0.2, z + s * 1.98, 7.8, 0.6, 0.2, '#c2ccd4'); }
      cyl(-2.8, 1.0, -1.3, 0.12, 1.7, '#dfe6ec'); box(-2.4, 1.85, -1.3, 0.9, 0.18, 0.18, '#dfe6ec');
    });
    cyl(-2.0, 1.0, -1.3, 0.05, 1.6, '#bfe8ff', { a: 0.6, e: 0.5 });
    if (Game.dirty > 0) {
      swappable('plate', [0, 0.3, z], {}, () => { cyl(0, 0.3, z, 1.7, 0.14, '#f6f4ee'); ring(0, 0.39, z, 1.2, '#cfc8b8'); });
      for (const s of this.spots) cyl(s.x, 0.4, z + s.z, s.s, 0.02, '#9a6a28', { a: clamp(1 - this.p, 0, 1) * 0.95 });
    }
    for (let i = 0; i < Math.min(Game.dirty - 1, 8); i++) cyl(2.9, 0.15 + i * 0.13, -0.5, 0.75, 0.09, i % 2 ? '#d8c9a8' : '#c4b08a');
    for (let i = 0; i < Math.min(Game.clean, 8); i++) cyl(-2.9, 0.15 + i * 0.13, 1.1, 0.75, 0.09, i % 2 ? '#ffffff' : '#e4ecf4');
    const m = tool(0.65);
    swappable('sponge', [m.x, 0.62, m.z], {}, () => { box(m.x, 0.62, m.z, 0.85, 0.28, 0.6, '#ffd84a'); box(m.x, 0.8, m.z, 0.85, 0.1, 0.6, '#3f9b52'); });
  },
  hud() {
    if (Game.dirty > 0) bar(490, 585, 300, 16, this.p, '#6fd0ff');
    else label(0, 0.5, this.z, '洗う皿はありません', 28);
  },
  status() {
    const need = Game.clean <= 2 && Game.dirty > 0;
    return { p: this.p, alert: need ? '皿が足りない！' : null, danger: need && Game.clean === 0 };
  },
};

