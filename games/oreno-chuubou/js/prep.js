'use strict';
// 瓶ビール、仕込み(まな板)、ラーメン

const NEGI_MAX = 12, NEGI_PER = 6;   // タッパーの容量と、ねぎ1回分で増える量

function nearScr(x, y, p3, r) { const s = scr(p3[0], p3[1], p3[2]); return Math.hypot(x - s.x, y - s.y) < r; }
function steps(list, cur) {
  list.forEach((s, i) => {
    const y = 196 + i * 33;
    rr(14, y, 194, 29, 14, i === cur ? '#c4461c' : i < cur ? '#3d6b34' : 'rgba(28,14,6,.75)', '#ffe2b0', i === cur ? 3 : 1);
    text(`${i < cur ? '✔ ' : ''}${i + 1}. ${s}`, 111, y + 15, 17);
  });
}

// ===== 瓶ビール =====
const BottleStation = {
  id: 'beer', name: 'ビール',
  help: '瓶ケースをクリック → 栓を上へドラッグ → 長押しで注ぐ(下へ動かすと泡立つ) → 瓶を手前へ投げ捨てる',
  CASE: [-3.7, 0.5], STAND: [-1.5, 0.6], GLASS: [0.7, 0.9], BIN: [3.1, 1.8],
  reset() { this.phase = 'case'; this.liq = 0; this.foam = 0; this.spill = 0; this.left = 1.3; this.pouring = false; this.angle = 35; this.y0 = 0; this.press = null; this.drag = false; this.fly = null; },
  leave() { this.pouring = false; this.press = null; this.drag = false; Sound.loop('pour', 900, 0); },
  // つかんでいる瓶の位置と傾き。手前へ引くほど、口が手前を向くように倒れる
  held() {
    const m = tool(1.6), x = clamp(m.x, -4.5, 4.5), z = clamp(m.z, -1.2, 3);
    return { p: [x, 2.2, z], r: [clamp((z - this.STAND[1]) * 0.45, 0, 0.9), 0, -0.35] };
  },
  // 手を離した所から、手前の箱へ弧を描いて放り込む
  toss() {
    const { p, r } = this.held();
    // 瓶の原点は口なので、胴の中心の位置に直してから飛ばす (中心を軸に回る)
    this.fly = { t: 0, from: [p[0], p[1] - 1.05 * Math.cos(r[0]), p[2] - 1.05 * Math.sin(r[0])], r };
    this.phase = 'toss';
    Sound.noise(0.28, 1100, 0.25);
  },
  // 投げている途中の瓶 (中心の位置と回転)。k は 0 → 1
  flying() {
    const f = this.fly, k = Math.min(1, f.t / 0.55), [bx, bz] = this.BIN;
    const to = [bx + 0.26, 0.62, bz - 0.08];
    const p = f.from.map((v, i) => v + (to[i] - v) * k);
    p[1] += Math.sin(k * Math.PI) * 1.7;   // 山なりに飛ぶ
    return { p, r: [f.r[0] + (Math.PI / 2 + Math.PI * 2 - f.r[0]) * k, 0, f.r[2] * (1 - k)], s: 1 - 0.36 * k };
  },
  down(x, y, b) {
    if (b !== 0) return;
    if (this.phase === 'case') {
      if (nearScr(x, y, [this.CASE[0], 0.8, this.CASE[1]], 150)) { this.reset(); this.phase = 'cap'; Sound.bell(); }
    } else if (this.phase === 'cap') {
      if (nearScr(x, y, [this.STAND[0], 2.25, this.STAND[1]], 80)) this.press = { x, y };
    } else if (this.phase === 'pour') {
      this.pouring = true; this.y0 = y; this.angle = 35;
    } else if (this.phase === 'trash') {
      if (nearScr(x, y, [this.STAND[0], 1.2, this.STAND[1]], 130)) { this.drag = true; this.y0 = y; }
      else popText('空き瓶をつかんで手前に投げよう', 640, 330, '#9fd8ff', 22);
    }
  },
  move(x, y) {
    if (this.press && this.press.y - y > 45) {
      this.press = null; this.phase = 'pour'; Sound.noise(0.18, 3000, 0.6, 'highpass'); Sound.tone(900, 0.08, 'square', 0.12, 1500);
      popText('シュポッ！', x, y - 20, '#fff', 34);
      for (let i = 0; i < 8; i++) puff(this.STAND[0], 2.3, this.STAND[1], '#ffffff', 0.1, 1.5, 0.6, 0.7);
    }
    if (this.pouring) this.angle = clamp(35 + (y - this.y0) * 0.33, 20, 85);
  },
  up(x, y, b) {
    if (b !== 0) return;
    this.pouring = false; this.press = null;
    if (this.drag) {
      this.drag = false;
      // 手前 (画面の下) へ引いて離すか、箱の上で離すと投げる
      if (y - this.y0 > 60 || nearScr(x, y, [this.BIN[0], 0.6, this.BIN[1]], 170)) this.toss();
    }
  },
  key(k) { if (k === ' ' || k === 'Enter') this.done(); },
  done() {
    if (this.phase !== 'pour') return;
    if (this.liq + this.foam < 0.3) { popText('まだ全然入ってない！', 640, 330, '#ff9a8a'); Sound.bad(); return; }
    this.phase = 'trash'; this.leave(); Sound.tap();
  },
  finish() {
    const err = Math.abs(this.liq - 0.7) + Math.abs(this.foam - 0.27);
    const q = clamp(108 - err * 270 - this.spill * 150, 5, 100);
    Sound.noise(0.25, 2500, 0.35); Sound.tone(300, 0.15, 'triangle', 0.2, 150);
    this.reset();
    Game.finishDish('beer', q, 640, 360);
  },
  // 傾きから、注ぐ勢いと泡の割合を決める
  flow() { return 0.06 + (this.angle - 20) / 65 * 0.3; },
  foamRate() { return 0.05 + clamp((this.angle - 36) / 44, 0, 1) * 0.72; },
  update(dt, active) {
    if (this.phase === 'toss') {
      this.fly.t += dt;
      if (this.fly.t >= 0.55) {
        if (active) spark(scr(this.BIN[0], 0.6, this.BIN[1]).x, scr(this.BIN[0], 0.6, this.BIN[1]).y, '#d8b070', 14, 260);
        this.finish();
      }
      return;
    }
    const on = active && this.pouring && this.phase === 'pour';
    if (on) {
      const v = Math.min(this.left, this.flow() * dt), f = this.foamRate();
      this.left -= v; this.liq += v * (1 - f); this.foam += v * f * 1.6;
      if (this.left <= 0.001) { popText('瓶が空になった', 640, 330, '#ffe2b0', 24); if (this.liq + this.foam >= 0.3) this.done(); else { this.phase = 'trash'; this.pouring = false; } }
    } else if (this.foam > 0) { const d = Math.min(this.foam, 0.007 * dt); this.foam -= d; this.liq += d * 0.35; }
    const over = this.liq + this.foam - 1;
    if (over > 0) {
      this.spill += over;
      if (this.foam >= over) this.foam -= over; else this.liq = 1 - this.foam;
      if (Math.random() < 0.4) puff(this.GLASS[0] + rand(-0.8, 0.8), 1.9, this.GLASS[1] + 0.7, '#fffaf0', 0.13, -1.4, 0.8, 0.9);
    }
    Sound.loop('pour', 700 + this.foamRate() * 3000, on && this.pouring ? 0.08 + this.flow() * 0.4 : 0);
  },
  bottle(x, y, z, rz, capped, level) {
    GL3.group([x, y, z], [0, 0, rz], 1, () => swappable('beer_bottle', [0, 0, 0], { hide: capped ? [] : ['cap'] }, () => {
      cyl(0, -0.35, 0, 0.13, 0.7, '#7a4316');
      cone(0, -0.78, 0, 0.4, 0.42, '#7a4316');
      cyl(0, -1.55, 0, 0.4, 1.15, '#6e3a10');
      cyl(0, -1.55, 0, 0.415, 0.62, '#f2ead8'); cyl(0, -1.55, 0, 0.42, 0.16, '#c8301c');
      ring(0, -0.02, 0, 0.14, '#a8631f');
      if (capped) cyl(0, 0.06, 0, 0.17, 0.12, '#e8c24a', { part: 'cap' });
    }));
  },
  draw() {
    const t = now();
    // 瓶ケース
    const [cx, cz] = this.CASE;
    swappable('beer_case', [cx, 0, cz], {}, () => {
      box(cx, 0.4, cz, 2.0, 0.75, 1.7, '#d8a21c'); box(cx, 0.79, cz, 1.8, 0.03, 1.5, '#4a3408');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.bottle(cx - 0.6 + i * 0.6, 1.5, cz - 0.5 + j * 0.5, 0, true);
    });
    // 空き瓶箱
    const [bx, bz] = this.BIN;
    swappable('empty_box', [bx, 0, bz], {}, () => {
      // ふたのない浅い箱。空き瓶は口を手前に向けて、箱の中に寝かせる
      box(bx, 0.05, bz, 1.9, 0.1, 1.6, '#14222e');
      for (const s of [-1, 1]) { box(bx + s * 0.9, 0.3, bz, 0.12, 0.6, 1.6, '#3f6f9a'); box(bx, 0.3, bz + s * 0.74, 1.9, 0.6, 0.12, '#3f6f9a'); }
      for (let i = 0; i < 3; i++) GL3.group([bx - 0.52 + i * 0.52, 0.34, bz + 0.58 - (i % 2) * 0.1], [Math.PI / 2, 0, 0], 0.64, () => this.bottle(0, 0, 0, 0, false));
    });
    if (this.phase === 'trash' && this.drag) ring(bx, 0.7, bz, 1.2 + Math.sin(t * 8) * 0.08, '#ffe14d', { e: 1 });
    // グラス
    const [gx, gz] = this.GLASS, H = 1.8, R = 0.72, y0 = 0.12;
    const lh = H * this.liq, fh = H * this.foam;
    if (lh > 0.02) cyl(gx, y0 + lh / 2, gz, R - 0.06, lh, '#f2a71b', { e: 0.25 });
    if (fh > 0.02) { cyl(gx, y0 + lh + fh / 2, gz, R - 0.05, fh, '#fffaf0', { e: 0.35 }); for (let i = 0; i < 8; i++) ball(gx + Math.cos(i * 0.8) * 0.42, y0 + lh + fh, gz + Math.sin(i * 0.8) * 0.42, 0.19, Math.min(0.09, fh), 0.19, '#fffaf0', { e: 0.35 }); }
    swappable('glass', [gx, 0, gz], {}, () => {
      tube(gx, y0 + H / 2, gz, R, H, '#dcefff', { a: 0.16 }); cyl(gx, y0 - 0.04, gz, R + 0.03, 0.08, '#cfe4f4');
    });
    ring(gx, y0 + H * 0.70, gz, R + 0.03, '#ffd23f', { e: 1 });
    ring(gx, y0 + H * 0.97, gz, R + 0.03, '#ffffff', { e: 1 });
    // 手元の瓶
    if (this.phase === 'cap') {
      this.bottle(this.STAND[0], 2.2, this.STAND[1], this.press ? Math.sin(t * 40) * 0.02 : 0, true);
    } else if (this.phase === 'pour') {
      const a = (62 + (this.angle - 20) * 0.75) * Math.PI / 180;
      if (this.pouring) {
        const mx = gx - 0.35, top = y0 + lh + fh, mouth = 2.4;
        this.bottle(mx, mouth, gz, -a, false);
        cyl(mx + 0.1, (mouth + top) / 2, gz, 0.04 + this.flow() * 0.2, Math.max(0.01, mouth - top), this.foamRate() > 0.45 ? '#ffe9b0' : '#f2a71b', { e: 0.5, a: 0.85 });
      } else this.bottle(this.STAND[0], 2.2, this.STAND[1], 0, false);
    } else if (this.phase === 'trash') {
      if (this.drag) { const h = this.held(); GL3.group(h.p, h.r, 1, () => this.bottle(0, 0, 0, 0, false)); }
      else this.bottle(this.STAND[0], 2.2, this.STAND[1], 0, false);
    } else if (this.phase === 'toss') {
      const f = this.flying();
      GL3.group(f.p, f.r, f.s, () => this.bottle(0, 1.05, 0, 0, false));
    }
  },
  hud() {
    const idx = { case: 0, cap: 0, pour: 1, trash: 2, toss: 2 }[this.phase];
    steps(['栓を抜く', '注ぐ', '瓶を捨てる'], idx);
    if (this.phase === 'case') label(this.CASE[0], 2.1, this.CASE[1], 'クリックで瓶を出す', 20, '#ffe14d');
    if (this.phase === 'cap') label(this.STAND[0], 2.8, this.STAND[1], '栓を上へドラッグ ↑', 20, '#ffe14d');
    if (this.phase === 'trash') label(this.BIN[0], 1.4, this.BIN[1], '手前へ引いて投げる ↓', 20, '#ffe14d');
    if (this.phase !== 'pour' && this.phase !== 'trash') return;
    // 横から見た目盛り
    const gx = 74, gy = 340, gh = 245, gw = 58;
    rr(gx - 6, gy - 6, gw + 12, gh + 12, 10, 'rgba(0,0,0,.55)', '#dcefff', 2);
    const lh = gh * this.liq, fh = gh * this.foam;
    if (lh > 1) rr(gx, gy + gh - lh, gw, lh, 4, '#f2a71b');
    if (fh > 1) rr(gx, gy + gh - lh - fh, gw, fh, 4, '#fffaf0');
    const mark = (v, c, str) => {
      const y = gy + gh - gh * v;
      ctx.setLineDash([8, 5]); ctx.strokeStyle = c; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx - 12, y); ctx.lineTo(gx + gw + 12, y); ctx.stroke(); ctx.setLineDash([]);
      outlined(str, gx - 16, y, 16, c, '#2a1206', 'right');
    };
    mark(0.70, '#ffd23f', '液'); mark(0.97, '#ffffff', '泡');
    if (this.phase !== 'pour') return;
    // 傾きと泡立ち
    const f = this.foamRate();
    panel(150, 318, 258, 150);
    text(`瓶の傾き ${Math.round(this.angle)}°`, 279, 344, 21, '#ffe2b0');
    bar(172, 362, 214, 16, (this.angle - 20) / 65, f < 0.2 ? '#6fd0ff' : f < 0.5 ? '#ffd23f' : '#fffaf0');
    outlined(!this.pouring ? '長押しで注ぐ' : f < 0.2 ? '静かに注いでいる' : f < 0.5 ? 'ほどよく泡立つ' : '泡立ちすぎ注意！', 279, 408, 21, '#fff');
    text(`瓶の残り ${Math.round(this.left / 1.3 * 100)}%`, 279, 444, 17, '#cdb69a');
    button(172, 490, 214, 62, '注ぎ終わり', () => this.done(), { size: 24 });
  },
  status() { return { p: this.liq + this.foam, alert: this.phase === 'trash' ? '瓶を捨てる' : null }; },
};

// ===== 仕込み (まな板) =====
const CUTS = {
  negi:    { name: 'ねぎ',     L: 470, R: 810 },
  cabbage: { name: 'キャベツ', L: 428, R: 852 },
};
const CutStation = {
  id: 'cut', name: '仕込み',
  help: 'マウスで包丁の位置を合わせてクリック(スペース)で切る。白い線の少し左＝細切りが高評価',
  boardY: 470,
  reset() {
    this.mode = 'negi'; this.knife = 0; this.work = {};
    for (const k in CUTS) this.work[k] = { edge: CUTS[k].R, scores: [], slices: [] };
    this.wait = 0;
  },
  wx(px) { return GL3.onPlane(KCAM, px, this.boardY, 0.6).x; },
  update(dt) {
    this.knife = Math.max(0, this.knife - dt);
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.work[this.mode] = { edge: CUTS[this.mode].R, scores: [], slices: [] };
    }
  },
  rate(w) { return w <= 22 ? 100 : w <= 32 ? 75 : w <= 50 ? 45 : 12; },
  down(x, y, b) { if (b === 0 && x > 320 && x < 1000 && y > 300) this.chop(x); },
  key(k) { if (k === ' ' || k === 'Enter') this.chop(mouse.x); },
  chop(x) {
    if (this.wait > 0) return;
    const c = CUTS[this.mode], w = this.work[this.mode];
    if (this.mode === 'negi' && Game.negi.n + NEGI_PER > NEGI_MAX) { popText('タッパーがいっぱい！', 640, 330, '#9fd8ff', 26); Sound.tap(); return; }
    this.knife = 0.12;
    const width = w.edge - x;
    if (x < c.L - 30 || width < 4 || width > 90) { Sound.tap(); return; }
    const s = this.rate(width), nx = Math.max(c.L, x);
    w.scores.push({ s, w: w.edge - nx }); w.edge = nx;
    w.slices.push({ x: rand(-0.3, 0.3), z: rand(-0.45, 0.45), w: width, a: rand(0, 3.1) });
    Sound.chop(); spark(x, this.boardY - 30, '#c8ee98', 5, 180);
    if (s === 100) popText('トン！', x, 350, '#fff', 22); else if (s <= 45) popText('太い！', x, 350, '#ff9a8a', 24);
    if (w.edge - c.L < 14) {
      const total = w.scores.reduce((a, v) => a + v.w, 0);
      const q = w.scores.reduce((a, v) => a + v.s * v.w, 0) / total;
      this.wait = 0.9;
      if (this.mode === 'cabbage') Game.finishDish('salad', q, 640, 360);
      else {
        const n = Game.negi;
        n.q = (n.q * n.n + q * NEGI_PER) / (n.n + NEGI_PER); n.n += NEGI_PER; Game.cost += 80;
        const [word, color] = judge(q);
        popText(word, 640, 360, color, 40); popText(`ねぎ ${Math.round(q)}点 → タッパーに +${NEGI_PER}`, 640, 400, '#fff', 22); Sound.good();
      }
    }
  },
  draw() {
    const c = CUTS[this.mode], w = this.work[this.mode];
    swappable('board', [-0.1, 0, 0.5], {}, () => {
      box(-0.1, -0.01, 0.5, 7.4, 0.22, 3.2, '#d9ab6a');
      texPlane(-0.1, 0.132, 0.5, 7.4, 3.2, '#e6b873', 'board', 2, 1);
    });
    const l = this.wx(c.L), r = this.wx(c.R), e = this.wx(w.edge), mid = (l + r) / 2, half = (r - l) / 2;
    if (w.edge > c.L + 1) {
      if (this.mode === 'cabbage') {
        swappable('cabbage', [mid, 0.13, 0.5], { clip: e }, () => {
          ball(mid, 0.75, 0.5, half, 0.95, 1.2, '#8fce55', { clip: e });
          for (let i = 0; i < 5; i++) GL3.draw('ring', [mid, 0.75, 0.5], [half * 0.99, 0.6, 0.35 + i * 0.2], '#d6f5ae', { r: [Math.PI / 2, 0, 0], clip: e });
        });
        const k = Math.sqrt(Math.max(0, 1 - ((e - mid) / half) ** 2));
        // 切り口はコードで描く (差し替えモデルには付けない)
        if (!GL3.hasModel('cabbage')) for (let i = 0; i < 4; i++) { const m = k * (1 - i * 0.23); GL3.draw('cyl', [e - 0.02 + i * 0.012, 0.75, 0.5], [0.95 * m, 0.02, 1.2 * m], i % 2 ? '#a9da72' : '#e4f7c4', { r: [0, 0, Math.PI / 2] }); }
      } else {
        const stalks = [[0.05, 0.3], [0.65, 0.33], [1.25, 0.28]];
        swappable('negi', [0, 0.13, 0.65], { clip: e }, () => {
          for (const [z, rad] of stalks) {
            const seg = (a, b, k, col) => GL3.draw('cyl', [l + (r - l) * (a + b) / 2, 0.13 + rad, z], [rad * k, (r - l) * (b - a), rad * k], col, { r: [0, 0, Math.PI / 2], clip: e });
            seg(0, 0.45, 1, '#f4f6e8'); seg(0.45, 0.65, 0.98, '#c6e29a'); seg(0.65, 1, 0.94, '#4f9a3a');
            for (let i = -1; i <= 1; i++) ball(l - 0.08, 0.13 + rad + i * 0.07, z + i * 0.1, 0.18, 0.04, 0.04, '#e8d9b0');
          }
        });
        if (!GL3.hasModel('negi')) for (const [z, rad] of stalks) {
          const col = (e - l) / (r - l);
          GL3.draw('cyl', [e, 0.13 + rad, z], [rad * 0.96, 0.025, rad * 0.96], col < 0.45 ? '#ffffff' : '#d8efb8', { r: [0, 0, Math.PI / 2] });
          GL3.draw('ring', [e + 0.02, 0.13 + rad, z], [rad * 0.55, rad * 0.55, rad * 0.55], '#a9cf7a', { r: [0, 0, Math.PI / 2] });
        }
        box(e, 0.8, 0.65, 0.03, 0.03, 1.9, '#fff', { e: 1 });
      }
      if (this.mode === 'cabbage') box(e, 1.78, 0.5, 0.035, 0.035, 2.5, '#fff', { e: 1 });
    }
    // 切ったもの
    for (const s of w.slices) {
      const negi = this.mode === 'negi';
      GL3.draw(negi ? 'donut' : 'ring', [2.75 + s.x, 0.2 + (negi ? 0.04 : 0), 0.5 + s.z * 1.6], negi ? [0.17, 0.17 + s.w / 90, 0.17] : [0.35, 0.35 + s.w / 60, 0.25], s.w > 25 ? '#8fce55' : '#c8ee98', { r: [0, s.a, 0] });
    }
    tupper(4.35, 0.55);
    // 包丁
    const kx = this.wx(clamp(mouse.x, 330, 1000)), ky = this.knife > 0 ? 0.55 : 1.55;
    swappable('knife', [kx, ky - 0.35, 0.7], {}, () => {
      box(kx, ky, 0.7, 0.06, 0.7, 1.9, '#e4ebf1');
      box(kx, ky + 0.2, 2.05, 0.18, 0.26, 0.85, '#3a2115');
    });
  },
  hud() {
    const c = CUTS[this.mode], w = this.work[this.mode];
    // 次の一切れの幅を表示
    const x = clamp(mouse.x, 330, 1000), width = w.edge - x;
    if (this.wait <= 0 && mouse.y > 290 && mouse.y < 612) {
      const ok = width >= 4 && width <= 90, s = this.rate(width);
      const str = width < 4 ? 'もっと左へ' : width > 90 ? '離れすぎ' : s === 100 ? 'いい幅！' : s === 75 ? 'やや太い' : '太い';
      outlined(`${str}${ok ? `（幅 ${Math.round(width / 4)}mm）` : ''}`, x, 330, 22, ok && s === 100 ? '#8dff7a' : ok && s === 75 ? '#ffe14d' : '#ffb4a8');
    }
    bar(440, 585, 400, 14, (c.R - w.edge) / (c.R - c.L), '#8fce55');
    if (Game.stage.menu.salad !== undefined) {
      let i = 0;
      for (const k in CUTS) button(130, 330 + i++ * 62, 170, 50, `${CUTS[k].name}を切る`, () => { if (this.wait <= 0) this.mode = k; }, { size: 20, color: this.mode === k ? '#c4461c' : '#5b4636', hover: '#f0743a' });
    }
    label(4.35, 1.4, 0.55, `タッパー ${Game.negi.n}/${NEGI_MAX}`, 19, Game.negi.n ? '#bdf08a' : '#ffb4a8');
  },
  status() {
    const w = this.work[this.mode], c = CUTS[this.mode];
    return { p: (c.R - w.edge) / (c.R - c.L), alert: Game.negi.n === 0 ? 'ねぎ切れ！' : null };
  },
};

// きざみねぎのタッパー
function tupper(x, z) {
  swappable('tupper', [x, 0, z], {}, () => {
    box(x, 0.18, z, 1.25, 0.12, 1.7, '#d4ecf7');
    for (const s of [-1, 1]) { box(x + s * 0.64, 0.42, z, 0.06, 0.55, 1.75, '#bfe4f5', { a: 0.45 }); box(x, 0.42, z + s * 0.87, 1.3, 0.55, 0.06, '#bfe4f5', { a: 0.45 }); }
  });
  for (let i = 0; i < Game.negi.n * 5; i++) {
    const gx = ((i * 37) % 100) / 100 - 0.5, gz = ((i * 61) % 100) / 100 - 0.5;
    GL3.draw('donut', [x + gx * 1.0, 0.27 + Math.floor(i / 20) * 0.1, z + gz * 1.4], [0.09, 0.12, 0.09], i % 3 ? '#8fce55' : '#e4f7c4', { r: [0.2, i, 0.2] });
  }
}

// ===== ラーメン =====
function noodles(x, y, z, s) {
  for (let k = 0; k < 7; k++) GL3.draw('ring', [x + Math.sin(k * 2.1) * 0.22 * s, y + (k % 3) * 0.06 * s, z + Math.cos(k * 1.7) * 0.2 * s], [0.6 * s, 0.6 * s, 0.38 * s], k % 2 ? '#f6dc80' : '#e9c45c', { r: [Math.sin(k) * 0.3, k * 0.9, Math.cos(k) * 0.3] });
}
function topping(kind, x, y, z) {
  if (kind === 'charshu') swappable('chashu', [x, y, z], {}, () => { cyl(x, y, z, 0.5, 0.13, '#a8603a'); ring(x, y + 0.07, z, 0.44, '#7a3a1c'); GL3.draw('ring', [x, y + 0.07, z], [0.24, 0.2, 0.17], '#e8c0a0'); });
  else if (kind === 'menma') swappable('menma', [x, y, z], {}, () => { for (let i = 0; i < 4; i++) box(x + (i - 1.5) * 0.17, y + (i % 2) * 0.05, z + (i % 3) * 0.08, 0.13, 0.08, 0.7, i % 2 ? '#b98a3c' : '#a3732c', { r: [0, 0.3 - i * 0.15, 0] }); });
  else for (let i = 0; i < 16; i++) GL3.draw('donut', [x + (((i * 37) % 10) / 10 - 0.45) * 0.65, y + (i % 4) * 0.045, z + (((i * 53) % 10) / 10 - 0.45) * 0.6], [0.08, 0.11, 0.08], i % 3 ? '#7cc440' : '#e4f7c4', { r: [0.3, i, 0.2] });
}
const TOPS = [
  { id: 'charshu', name: 'チャーシュー', x: 2.6, z: -0.7, slot: [-0.5, -0.4] },
  { id: 'menma',   name: 'メンマ',       x: 4.25, z: -0.7, slot: [0.6, -0.3] },
  { id: 'negi',    name: 'ねぎ',         x: 3.5, z: 1.35, slot: [0.05, 0.5] },
];
const BoilStation = {
  id: 'boil', name: 'ラーメン',
  help: '麺を投入→引き上げて湯切り→タレとスープ→具をどんぶりへドラッグ→提供',
  pos: [{ x: -2.2, z: 0.3 }, { x: 2.2, z: 0.3 }],
  TARE: [-4.1, 1.45], SOUP: [-3.35, -0.45], BOWL: [-0.2, 0.55],
  reset() { this.slots = [null, null]; this.drain = null; this.bowl = null; this.view = 'pots'; this.drag = null; this.pouring = false; },
  leave() { if (this.drain) popText('湯切りは戻ってから', 640, 330, '#9fd8ff', 22); this.drag = null; this.pouring = false; Sound.loop('soup', 500, 0); },
  down(x, y, b) {
    if (b !== 0 || this.drain) return;
    if (this.view === 'bowl' && this.bowl) return this.bowlDown(x, y);
    const i = slotAt(x, y, this.pos, 1.0, 160, 120);
    if (i < 0) return;
    const p = this.pos[i], v = this.slots[i], s = scr(p.x, 1.2, p.z);
    if (v === null) { this.slots[i] = 0; Sound.splash(); for (let k = 0; k < 10; k++) puff(p.x + rand(-1, 1), 1.4, p.z + rand(-1, 1), '#e8f8ff', 0.16, 1.8, 0.6, 0.8); return; }
    if (v < 0.6) { popText('まだ固すぎる！', s.x, s.y - 100, '#9fd8ff', 24); Sound.tap(); return; }
    if (v >= 1.55) { this.slots[i] = null; popText('のびのび… 処分', s.x, s.y - 90, '#ff9a8a'); Sound.bad(); Game.waste('ramen'); return; }
    if (this.bowl) { popText('先にどんぶりを仕上げよう', s.x, s.y - 100, '#9fd8ff', 24); Sound.tap(); return; }
    this.slots[i] = null;
    this.drain = { q: clamp(100 - Math.max(0, Math.abs(v - 1) - 0.08) * 200, 5, 100), p: 0, t: 0, ext: y, dir: 0, y };
    Sound.splash();
  },
  bowlDown(x, y) {
    const b = this.bowl;
    if (nearScr(x, y, [this.TARE[0], 0.8, this.TARE[1]], 85)) {
      if (b.tare) return popText('タレはもう入れた', 640, 330, '#9fd8ff', 22);
      b.tare = true; Sound.splash(); popText('タレ投入！', x, y - 60, '#ffd23f', 28);
      return;
    }
    if (nearScr(x, y, [this.SOUP[0], 1.1, this.SOUP[1]], 110)) {
      if (!b.tare) return popText('先にタレを入れよう', 640, 330, '#9fd8ff', 24);
      if (Object.keys(b.tops).length) return popText('具をのせた後は注げない', 640, 330, '#9fd8ff', 22);
      this.pouring = true; return;
    }
    const t = TOPS.find(t => nearScr(x, y, [t.x, 0.4, t.z], 78));
    if (!t) return;
    if (b.soup < 0.3) return popText('先にスープを注ごう', 640, 330, '#9fd8ff', 24);
    if (b.tops[t.id] !== undefined) return popText('もうのせてある', 640, 330, '#9fd8ff', 22);
    if (t.id === 'negi' && Game.negi.n <= 0) { popText('ねぎがない！仕込みで切ろう', 640, 330, '#ff9a8a', 28); Sound.bad(); return; }
    this.drag = t.id; Sound.tap();
  },
  up(x, y, b) {
    if (b !== 0) return;
    this.pouring = false;
    if (!this.drag || !this.bowl) return;
    const id = this.drag; this.drag = null;
    if (!nearScr(x, y, [this.BOWL[0], 1.1, this.BOWL[1]], 175)) return;
    let q = 100;
    if (id === 'negi') { if (Game.negi.n <= 0) return; q = Game.negi.q; Game.negi.n--; }
    this.bowl.tops[id] = q; Sound.flip();
    popText(`${TOPS.find(t => t.id === id).name}！`, x, y - 50, '#8dff7a', 26);
  },
  move(x, y) {
    const d = this.drain;
    if (!d) return;
    d.y = y;
    // 振り幅 70px 以上の折り返しを1回と数える
    if (d.dir >= 0 && y < d.ext - 70) { d.dir = -1; d.ext = y; this.shake(x, y); }
    else if (d.dir <= 0 && y > d.ext + 70) { d.dir = 1; d.ext = y; this.shake(x, y); }
    else if ((d.dir === 1 && y > d.ext) || (d.dir === -1 && y < d.ext)) d.ext = y;
  },
  shake(x, y) {
    const d = this.drain;
    d.p += 0.125; Sound.noise(0.12, 1200, 0.3);
    spark(x, y + 60, '#cfeeff', 12, 300);
    if (d.p >= 0.999) {
      this.drain = null;
      this.bowl = { nq: clamp(d.q - Math.max(0, d.t - 3.5) * 8, 5, 100), tare: false, soup: 0, spill: 0, tops: {}, t: 0 };
      this.view = 'bowl'; Sound.good(); popText('麺をどんぶりへ！', 640, 340, '#ffe14d', 32);
    }
  },
  serve() {
    const b = this.bowl;
    if (!b) return;
    if (b.soup < 0.3) { popText('スープがまだ！', 640, 330, '#ff9a8a'); Sound.bad(); return; }
    const sq = clamp(106 - Math.abs(b.soup - 0.8) * 320 - b.spill * 200, 0, 100);
    const tq = TOPS.reduce((a, t) => a + (b.tops[t.id] || 0), 0) / TOPS.length;
    const q = b.nq * 0.4 + sq * 0.3 + tq * 0.3 - Math.max(0, b.t - 18) * 2;
    this.bowl = null; this.view = 'pots'; this.drag = null; this.pouring = false;
    Game.finishDish('ramen', q, 640, 360);
  },
  key(k) { if (k === ' ' || k === 'Enter') this.serve(); },
  update(dt, active) {
    let n = 0;
    this.slots = this.slots.map(v => { if (v === null) return null; n++; return Math.min(1.7, v + dt / 10); });
    if (this.drain) this.drain.t += dt;
    const b = this.bowl;
    if (b) {
      b.t += dt;
      if (active && this.pouring) {
        b.soup += 0.34 * dt;
        if (b.soup > 1) { b.spill += b.soup - 1; b.soup = 1; if (Math.random() < 0.4) puff(this.BOWL[0] + rand(-1.4, 1.4), 1.1, this.BOWL[1] + 1.4, '#e0a040', 0.12, -1, 0.6, 0.9); }
      }
      if (active && this.view === 'bowl' && b.soup > 0.2 && Math.random() < dt * 5) puff(this.BOWL[0] + rand(-0.8, 0.8), 1.4, this.BOWL[1] + rand(-0.6, 0.6), '#ffffff', 0.18, 1, 1.1, 0.3);
    }
    if (active && this.view === 'pots' && Math.random() < dt * 9) { const p = pick(this.pos); puff(p.x + rand(-0.8, 0.8), 1.5, p.z + rand(-0.8, 0.8), '#ffffff', 0.2, 1.1, 1.2, 0.35); }
    Sound.loop('soup', 500, active && this.pouring ? 0.3 : 0);
    Sound.loop('boil', 350, (active ? 0.2 : 0.05) * (n ? 1 : 0), 'lowpass');
  },
  draw() {
    if (this.view === 'bowl' && this.bowl && !this.drain) this.drawBowl(); else this.drawPots();
  },
  drawPots() {
    const t = now();
    this.pos.forEach((p, i) => {
      const v = this.slots[i];
      swappable('noodle_pot', [p.x, 0, p.z], {}, () => {
        cyl(p.x, 0.02, p.z, 1.65, 0.16, '#2a2d31');
        tube(p.x, 0.65, p.z, 1.45, 1.15, '#b6c0c9'); ring(p.x, 1.22, p.z, 1.45, '#e8eef3');
        for (const s of [-1, 1]) box(p.x + s * 1.65, 1.0, p.z, 0.4, 0.14, 0.5, '#6c757d');
      });
      cyl(p.x, 0.98, p.z, 1.4, 0.06, '#bfe0ea', { e: 0.2 });
      for (let k = 0; k < 10; k++) { const r = 0.09 + 0.07 * Math.abs(Math.sin(t * 5 + k)); ball(p.x + Math.sin(k * 4 + t) * 1.05, 1.03, p.z + Math.cos(k * 3 + t * 2) * 0.9, r, r * 0.6, r, '#ffffff', { e: 0.6 }); }
      if (v !== null) noodles(p.x, 1.08, p.z, 1.1);
    });
    const d = this.drain;
    if (d) {
      const x = clamp((mouse.x - 640) / 88, -4, 4), y = 1.5 + clamp((520 - d.y) / 220, 0, 1) * 1.8, z = 1.3;
      swappable('strainer', [x, y, z], {}, () => {
        bowl(x, y, z, 1.0, 0.9, 1.0, '#c9d2da', { a: 0.4 });
        ring(x, y, z, 1.0, '#eef4f8'); for (const a of [0, 1.05, 2.1]) GL3.draw('ring', [x, y, z], [1, 0.9, 1], '#aab6c0', { r: [Math.PI / 2, a, 0] });
        box(x + 1.7, y, z, 1.6, 0.16, 0.2, '#a5713c');
      });
      noodles(x, y - 0.35, z, 1.15);
    }
  },
  drawBowl() {
    const b = this.bowl, [bx, bz] = this.BOWL, R = 1.75;
    // どんぶり
    swappable('ramen_bowl', [bx, 0, bz], {}, () => {
      bowl(bx, 1.25, bz, R, 1.15, R, '#c8302a');
      cyl(bx, 0.12, bz, 0.8, 0.16, '#a8241e');
      ring(bx, 1.25, bz, R, '#f4ead8'); ring(bx, 1.05, bz, R * 0.99, '#ffd23f');
    });
    // 中身
    const lvl = 0.42 + b.soup * 0.66, k = Math.sqrt(Math.max(0, 1 - ((1.25 - (0.12 + lvl)) / 1.15) ** 2));
    noodles(bx - 0.05, 0.45, bz, 1.45);
    if (b.tare && b.soup < 0.05) cyl(bx, 0.3, bz, 0.8, 0.05, '#4a1e08', { a: 0.85 });
    if (b.soup > 0.02) cyl(bx, 0.12 + lvl, bz, R * k * 0.97, 0.04, b.soup < 0.25 ? '#8a4a14' : '#d9953a', { a: 0.82 });
    const target = 0.12 + 0.42 + 0.8 * 0.66, tk = Math.sqrt(1 - ((1.25 - target) / 1.15) ** 2);
    if (!Object.keys(b.tops).length) ring(bx, target, bz, R * tk * 0.97, '#ffffff', { e: 1 });
    for (const t of TOPS) if (b.tops[t.id] !== undefined) topping(t.id, bx + t.slot[0], 0.2 + lvl, bz + t.slot[1]);
    // タレ
    const [tx, tz] = this.TARE;
    swappable('tare', [tx, 0, tz], {}, () => {
      cyl(tx, 0.55, tz, 0.42, 1.0, '#3a1606'); cone(tx, 1.25, tz, 0.42, 0.4, '#3a1606'); cyl(tx, 1.5, tz, 0.14, 0.25, '#c8301c'); cyl(tx, 0.55, tz, 0.43, 0.45, '#f2ead8');
    });
    // スープの寸胴
    const [sx, sz] = this.SOUP;
    swappable('soup_pot', [sx, 0, sz], {}, () => { tube(sx, 0.75, sz, 0.95, 1.45, '#b6c0c9'); ring(sx, 1.48, sz, 0.95, '#e8eef3'); cyl(sx, 0.05, sz, 0.97, 0.1, '#8a949c'); });
    cyl(sx, 1.28, sz, 0.92, 0.05, '#d9953a', { e: 0.2 });
    if (this.pouring) {
      const lx = bx - 0.9, ly = 2.4;
      bowl(lx - 0.25, ly + 0.15, bz - 0.2, 0.45, 0.35, 0.45, '#cfd7de'); box(lx - 1.0, ly + 0.55, bz - 0.35, 1.3, 0.1, 0.12, '#cfd7de', { r: [0, 0.1, -0.45] });
      cyl(lx + 0.2, (ly + 0.12 + lvl) / 2, bz - 0.1, 0.1, Math.max(0.01, ly - 0.12 - lvl), '#d9953a', { a: 0.85, e: 0.4 });
    }
    // 具の容器
    for (const t of TOPS) {
      if (t.id === 'negi') { tupper(t.x, t.z); continue; }
      swappable('topping_tray', [t.x, 0, t.z], {}, () => { box(t.x, 0.2, t.z, 1.4, 0.35, 1.3, '#c9d2da'); box(t.x, 0.39, t.z, 1.25, 0.03, 1.15, '#6c757d'); });
      topping(t.id, t.x - 0.2, 0.48, t.z - 0.15); topping(t.id, t.x + 0.25, 0.54, t.z + 0.2);
    }
    if (this.drag) { const m = tool(1.9); topping(this.drag, clamp(m.x, -4.5, 4.8), 1.9, clamp(m.z, -1.4, 2.2)); }
  },
  hud() {
    const b = this.bowl, bowlView = this.view === 'bowl' && b && !this.drain;
    steps(['ゆでる', 'スープを作る', 'トッピング'], !b ? 0 : !Object.keys(b.tops).length ? 1 : 2);
    if (b && !this.drain) button(14, 300, 150, 50, bowlView ? '鍋を見る' : 'どんぶりへ', () => { this.view = bowlView ? 'pots' : 'bowl'; this.pouring = false; this.drag = null; }, { size: 20, color: '#5b4636', hover: '#7b604a' });
    if (!bowlView) {
      this.pos.forEach((p, i) => {
        if (this.slots[i] === null) { if (!this.drain) label(p.x, 1.3, p.z, 'クリックで麺を投入', 20); }
        else meter(p.x, 2.0, this.slots[i], 1.6, 1.08);
      });
      if (this.drain) { outlined('湯切り！ 上下に振れ！', 640, 330, 36, '#ffe14d'); bar(440, 580, 400, 24, this.drain.p, '#6fd0ff'); }
      return;
    }
    label(this.TARE[0], 2.0, this.TARE[1], b.tare ? 'タレ ✔' : 'タレ', 19, b.tare ? '#8dff7a' : '#ffe14d');
    label(this.SOUP[0], 2.2, this.SOUP[1], 'スープ(長押し)', 18, b.tare && !Object.keys(b.tops).length ? '#ffe14d' : '#fff');
    for (const t of TOPS) {
      const done = b.tops[t.id] !== undefined;
      label(t.x, t.id === 'negi' ? 1.15 : 1.1, t.z, t.id === 'negi' ? `ねぎ 残り${Game.negi.n}${done ? ' ✔' : ''}` : `${t.name}${done ? ' ✔' : ''}`, 17, done ? '#8dff7a' : t.id === 'negi' && !Game.negi.n ? '#ff9a8a' : '#fff');
    }
    text('スープの量', 250, 580, 17, '#ffe2b0'); rr(310, 570, 210, 20, 10, '#111', '#fff', 1);
    rr(310 + 210 * 0.74, 570, 210 * 0.12, 20, 3, '#2f8f3d');
    if (b.soup > 0.01) rr(310, 574, 210 * b.soup, 12, 6, '#d9953a');
    button(545, 552, 190, 52, '提供する', () => this.serve(), { size: 24, disabled: b.soup < 0.3 });
  },
  status() {
    if (this.drain) return { p: this.drain.p, alert: '湯切り中', danger: true };
    const v = Math.max(0, ...this.slots.map(s => s || 0));
    const alert = v > 1.15 ? 'のびる！' : v >= 0.9 ? 'ゆで上がり！' : this.bowl ? '盛り付け中' : null;
    return { p: v, alert, danger: v > 1.15 };
  },
};

const STATIONS = { beer: BottleStation, cut: CutStation, boil: BoilStation, fry: FryStation, grill: GrillStation, wok: WokStation, wash: WashStation };
