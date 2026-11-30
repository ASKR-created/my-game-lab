'use strict';
// 入力 (マウス・キー) とメインループ

// ===== 入力 =====
const stageEl = document.getElementById('stage');
function toggleGfx() { Gfx.cycle(); popText(`画質：${Gfx.cfg.name}`, 640, 560, '#bdefff', 28); }
function resize() {
  const k = Math.min(window.innerWidth / W, window.innerHeight / H);
  stageEl.style.width = `${W * k}px`;
  stageEl.style.height = `${H * k}px`;
  // 画面の大きさに合わせて3Dの解像度を調整 (最大 1920x1080)
  const res = Gfx.ps1 ? Gfx.cfg.scene / W : clamp(k * (window.devicePixelRatio || 1), 0.75, 1.5);
  GL3.canvas.width = Math.round(W * res);
  GL3.canvas.height = Math.round(H * res);
}
window.addEventListener('resize', resize);
Gfx.listeners.push(resize);
Gfx.apply();

function locate(e) {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * W / r.width;
  mouse.y = (e.clientY - r.top) * H / r.height;
}
const playing = () => Game.scene === 'play' && Game.ready <= 0;

window.addEventListener('mousedown', e => {
  e.preventDefault();
  Sound.init(); locate(e);
  if (e.button === 0) {
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (inRect(mouse.x, mouse.y, b)) { if (b.fn) { Sound.tap(); b.fn(); buttons = []; } return; }
    }
  }
  const s = playing() && Game.station();
  if (s && s.down && inRect(mouse.x, mouse.y, AREA)) s.down(mouse.x, mouse.y, e.button);
});
window.addEventListener('mouseup', e => {
  locate(e);
  const s = playing() && Game.station();
  if (s && s.up) s.up(mouse.x, mouse.y, e.button);
});
window.addEventListener('mousemove', e => {
  locate(e);
  const s = playing() && Game.station();
  if (s && s.move) s.move(mouse.x, mouse.y);
});
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys[k] = true;
  if (k === ' ') e.preventDefault();
  if (e.repeat) return;
  Sound.init();
  if (k === 'm') Sound.toggle();
  if (k === 'b') toggleGfx();
  if (k === 'v' || k === 't' || k === 'g') popText(Gfx.option(k), 640, 560, '#bdefff', 28);
  if (k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }
  if (k === 'Escape' || k === 'p') {
    if (Game.scene === 'play') pause();
    else if (Game.scene === 'pause') Game.scene = 'play';
  }
  if (playing()) {
    const n = Number(k);
    if (n >= 1 && n <= Game.stage.stations.length) Game.switchTo(Game.stage.stations[n - 1]);
    else if (k === 'c') Game.shout();
    else if (Game.prep && k === 'o') Game.open();
    else if (Game.station().key) Game.station().key(k);
  }
});
window.addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; pause(); });

// ===== メインループ =====
let lastTime = performance.now();
function frame(t) {
  const dt = clamp((t - lastTime) / 1000, 0, 0.05);
  lastTime = t;
  if (Game.scene === 'play') {
    Game.update(dt);
    Game.slide = Math.abs(Game.slide) < 0.01 ? 0 : Game.slide * Math.exp(-dt * 14);
  }
  if (Game.scene !== 'pause') { updateFx(dt); updatePuffs(dt); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
