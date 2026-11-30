'use strict';
// 共通部品: 描画ヘルパー、ボタン、効果音、演出

const cv = document.getElementById('screen');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const FONT = '"Yu Gothic UI","Meiryo",sans-serif';

const mouse = { x: 0, y: 0, left: false, right: false };
const keys = {};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

function rr(x, y, w, h, r, fill, stroke, lw) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

function oval(x, y, rx, ry, fill, stroke, lw) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

// ---- ドット文字 (PS1画質): 低解像度で一度描き、半透明のふちを落として拡大する ----
const PXFONT = '"MS Gothic","MS ゴシック",monospace';
const glyphs = new Map();
const glyphCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function makeGlyph(str, px, color, edge) {
  const font = `${px >= 14 ? 'bold ' : ''}${px}px ${PXFONT}`;
  const probe = glyphCanvas(1, 1).getContext('2d'); probe.font = font;
  const tw = Math.ceil(probe.measureText(str).width), r = edge ? Math.max(1, Math.round(px / 10)) : 0, pad = r + 1;
  const w = tw + pad * 2, h = Math.ceil(px * 1.4) + pad * 2;
  const mask = glyphCanvas(w, h), m = mask.getContext('2d', { willReadFrequently: true });
  m.font = font; m.fillStyle = '#fff'; m.textBaseline = 'middle'; m.fillText(str, pad, Math.round(h / 2));
  const d = m.getImageData(0, 0, w, h);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 110 ? 255 : 0;
  m.putImageData(d, 0, 0);
  const tint = c => {
    const t = glyphCanvas(w, h), g = t.getContext('2d');
    g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = c; g.fillRect(0, 0, w, h);
    return t;
  };
  const out = glyphCanvas(w, h), o = out.getContext('2d');
  if (r) {
    const e = tint(edge);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx || dy) o.drawImage(e, dx, dy);
  }
  o.drawImage(tint(color), 0, 0);
  return { img: out, tw, pad };
}
function pixelText(str, x, y, size, color, align, edge) {
  str = String(str);
  if (!str) return;
  const k = Gfx.cfg.hud / W, px = Math.round(size * k), key = [px, color, edge, str].join('|');
  let g = glyphs.get(key);
  if (!g) {
    if (glyphs.size > 800) glyphs.clear();
    glyphs.set(key, g = makeGlyph(str, px, color, edge));
  }
  const left = x * k - (align === 'left' ? 0 : align === 'right' ? g.tw : g.tw / 2);
  ctx.drawImage(g.img, (Math.round(left) - g.pad) / k, Math.round(y * k - g.img.height / 2) / k, g.img.width / k, g.img.height / k);
}
// 画質ごとの文字の大きさと書体 (低解像度でも読める大きさにする)
const textSize = size => Gfx.ps1 ? Math.max(size, Gfx.cfg.bitmap ? 20 : 14) : size;
const textFont = (size, weight) => `${weight || 'bold'} ${size}px ${Gfx.cfg.bitmap ? PXFONT : FONT}`;

function text(str, x, y, size, color, align, weight) {
  size = textSize(size);
  if (Gfx.cfg.bitmap) { pixelText(str, x, y, size, color || '#fff', align || 'center'); return; }
  ctx.font = textFont(size, weight);
  ctx.fillStyle = color || '#fff';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function outlined(str, x, y, size, color, edge, align) {
  if (Gfx.cfg.bitmap) { pixelText(str, x, y, textSize(size), color || '#fff', align || 'center', edge || '#2a1206'); return; }
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = edge || '#2a1206';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || '#fff';
  ctx.fillText(str, x, y);
}

function bar(x, y, w, h, p, color, back) {
  rr(x, y, w, h, h / 2, back || 'rgba(0,0,0,.5)');
  if (p > 0.001) rr(x, y, Math.max(h, w * clamp(p, 0, 1)), h, h / 2, color);
}

// 色の補間 (焼き色などに使う)
function mix(stops, t) {
  t = clamp(t, stops[0][0], stops[stops.length - 1][0]);
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i], [t0, c0] = stops[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0 || 1);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(',')})`;
    }
  }
  return `rgb(${stops[stops.length - 1][1].join(',')})`;
}

// ---- ボタン (毎フレーム描画時に登録し、クリックで実行) ----
let buttons = [];
function button(x, y, w, h, label, fn, opt) {
  opt = opt || {};
  const r = { x, y, w, h, fn: opt.disabled ? null : fn };
  const hover = !opt.disabled && inRect(mouse.x, mouse.y, r);
  rr(x, y + 4, w, h, 12, 'rgba(0,0,0,.45)');
  rr(x, y + (hover ? 1 : 0), w, h, 12,
    opt.disabled ? '#555' : hover ? (opt.hover || '#f0743a') : (opt.color || '#c4461c'),
    '#ffe2b0', 2);
  text(label, x + w / 2, y + h / 2 + (hover ? 1 : 0), opt.size || 24, opt.disabled ? '#999' : '#fff');
  buttons.push(r);
}

// ---- 効果音 (WebAudio で合成) ----
const Sound = {
  ac: null, master: null, muted: false, loops: {}, bgmTimer: 0, step: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ac = new AC();
    this.master = this.ac.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(this.ac.destination);
    const len = this.ac.sampleRate * 2;
    this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },
  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.7;
  },
  tone(freq, dur, type, vol, slide, delay) {
    if (!this.ac) return;
    const t = this.ac.currentTime + (delay || 0);
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, freq, vol, type) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf;
    f.type = type || 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random()); s.stop(t + dur);
  },
  // 鳴り続ける音 (焼く・揚げる・注ぐ)。vol=0 で無音。
  loop(name, freq, vol, type) {
    if (!this.ac) return;
    let l = this.loops[name];
    if (!l) {
      if (vol <= 0) return;
      const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
      s.buffer = this.noiseBuf; s.loop = true;
      f.type = type || 'bandpass';
      g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(0, Math.random());
      l = this.loops[name] = { f, g };
    }
    l.f.frequency.value = freq;
    l.g.gain.setTargetAtTime(vol, this.ac.currentTime, 0.05);
  },
  stopLoops() {
    for (const k in this.loops) this.loops[k].g.gain.setTargetAtTime(0, this.ac.currentTime, 0.03);
  },
  bgm(dt, fast) {
    if (!this.ac || this.muted) return;
    this.bgmTimer -= dt;
    if (this.bgmTimer > 0) return;
    this.bgmTimer += fast ? 0.17 : 0.22;
    if (this.bgmTimer < 0) this.bgmTimer = 0.2;
    const mel = [523, 0, 659, 784, 0, 659, 587, 0, 523, 587, 659, 0, 440, 0, 392, 0,
      523, 0, 659, 784, 880, 0, 784, 659, 587, 0, 659, 587, 523, 0, 0, 0];
    const bass = [131, 131, 110, 110, 87, 87, 98, 98];
    const i = this.step++ % mel.length;
    if (mel[i]) this.tone(mel[i], 0.18, 'triangle', 0.05);
    if (i % 2 === 0) this.tone(bass[Math.floor(i / 4)], 0.2, 'square', 0.025);
  },
  chop() { this.noise(0.07, 1800, 0.5); this.tone(170, 0.06, 'triangle', 0.25, 80); },
  tap() { this.tone(420, 0.05, 'triangle', 0.15); },
  flip() { this.noise(0.25, 900, 0.3); this.tone(300, 0.2, 'sine', 0.15, 700); },
  splash() { this.noise(0.35, 700, 0.45, 'lowpass'); },
  good() { [784, 988, 1319].forEach((f, i) => this.tone(f, 0.16, 'square', 0.08, 0, i * 0.07)); },
  coin() { this.tone(988, 0.08, 'square', 0.09); this.tone(1319, 0.22, 'square', 0.09, 0, 0.08); },
  bad() { this.tone(220, 0.35, 'sawtooth', 0.14, 90); },
  bell() { this.tone(1568, 0.35, 'sine', 0.15); this.tone(2093, 0.4, 'sine', 0.08, 0, 0.05); },
};

// ---- 画面演出 (浮かぶ文字・粒) ----
let pops = [], parts = [];
function popText(str, x, y, color, size) {
  pops.push({ str, x, y, color: color || '#ffe66d', size: size || 30, t: 0 });
}
function spark(x, y, color, n, spd, grav) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(spd * 0.3, spd);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.4, color, life: rand(0.3, 0.8), r: rand(2, 5), g: grav === undefined ? 600 : grav });
  }
}
function updateFx(dt) {
  for (const p of pops) { p.t += dt; p.y -= dt * 40; }
  pops = pops.filter(p => p.t < 1.3);
  for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
  parts = parts.filter(p => p.life > 0);
}
function drawFx() {
  for (const p of parts) { ctx.globalAlpha = clamp(p.life * 2, 0, 1); oval(p.x, p.y, p.r, p.r, p.color); }
  for (const p of pops) {
    ctx.globalAlpha = clamp((1.3 - p.t) * 2.5, 0, 1);
    outlined(p.str, p.x, p.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;
}

function judge(q) {
  if (q >= 90) return ['絶品！', '#ffe14d'];
  if (q >= 70) return ['うまい！', '#8dff7a'];
  if (q >= 45) return ['まあまあ', '#9fd8ff'];
  return ['いまいち…', '#ff9a8a'];
}
