'use strict';
// 画質の切り替え (PS1風フィルター)
//   ・低い解像度で描いて、拡大はドットのまま。PS1では文字もぼかしのないドット文字にする
//   ・色を各32段階 (15bitカラー) に落とし、格子状のディザをかける
//   ・PS01 投影後の頂点を画素の格子に吸着させる: round(p / step) * step   [V: 1画素 → 2画素 → オフ]
//   ・PS02 テクスチャをアフィン補間して、三角形の境目で模様を折る          [T: アフィン ⇔ 透視補正]
//   ・PS03 面を細かく割ると歪みが弱まる (2三角形 ⇔ 4x4分割の32三角形)      [G]
//   (参考: 利用者の「PS1風描画 技術仕様書」)
// ※数値を変えると見え方を調整できる

const GFX_MODES = {
  //        scene: 3Dと背景の横解像度 (320はPS1の横の画素数。画面は16:9なので縦は180)  hud: 文字やボタンの横解像度
  strong: { name: 'PS1',       scene: 320, hud: 640, levels: 32, dither: 0.09, bitmap: true },
  light:  { name: 'PS1（弱）', scene: 427, hud: 854, levels: 32, dither: 0.07 },
  off:    { name: '高画質',    scene: 1280, hud: 1280 },
};
const GFX_KEY = 'oreno-chubo-gfx2';
const GFX_OPT_KEY = 'oreno-chubo-ps1';

const Gfx = {
  mode: 'strong',
  get cfg() { return GFX_MODES[this.mode]; },
  get ps1() { return this.mode !== 'off'; },
  listeners: [],
  step: 1,          // 頂点を吸着させる間隔 (画素)。0 はオフ
  affine: true,     // true: アフィン補間 / false: 透視補正
  subdivide: false, // true: 面を4x4に分割
  // 頂点を吸着させる格子の数 [横, 縦]
  get snap() { return this.ps1 && this.step ? [this.cfg.scene / this.step, this.cfg.scene * 9 / 16 / this.step] : [0, 0]; },
  option(key) {
    if (!this.ps1) return '高画質ではPS1の効果は使いません (Bで画質を切替)';
    if (key === 'v') this.step = this.step === 1 ? 2 : this.step === 2 ? 0 : 1;
    if (key === 't') this.affine = !this.affine;
    if (key === 'g') this.subdivide = !this.subdivide;
    try { localStorage.setItem(GFX_OPT_KEY, JSON.stringify([this.step, this.affine, this.subdivide])); } catch (e) {}
    if (key === 'v') return this.step ? `頂点の量子化：${this.step}画素` : '頂点の量子化：オフ';
    if (key === 't') return this.affine ? 'テクスチャ：アフィン補間' : 'テクスチャ：透視補正';
    return this.subdivide ? '床の分割：4×4（32三角形）' : '床の分割：2三角形';
  },
  cycle() {
    const keys = Object.keys(GFX_MODES);
    this.set(keys[(keys.indexOf(this.mode) + 1) % keys.length]);
  },
  set(mode) {
    if (!GFX_MODES[mode]) return;
    this.mode = mode;
    try { localStorage.setItem(GFX_KEY, mode); } catch (e) {}
    this.apply();
  },
  apply() {
    // 画像の2枚のキャンバスは、解像度を変えても座標は 1280x720 のまま扱う
    for (const [id, width] of [['back', this.cfg.scene], ['screen', this.cfg.hud]]) {
      const c = document.getElementById(id);
      c.width = width; c.height = Math.round(width * 9 / 16);
      const g = c.getContext('2d');
      g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
      g.imageSmoothingEnabled = !this.ps1;
    }
    document.getElementById('stage').classList.toggle('pixel', this.ps1);
    // 色を落とすフィルターの段階数
    if (this.ps1) {
      const n = this.cfg.levels, table = Array.from({ length: n }, (_, i) => (i / (n - 1)).toFixed(4)).join(' ');
      for (const f of document.querySelectorAll('#ps1 feFuncR, #ps1 feFuncG, #ps1 feFuncB')) f.setAttribute('tableValues', table);
    }
    for (const fn of this.listeners) fn();
  },
  // 画像を現在の画質に変換して、w x h (1280x720基準) 用のキャンバスを作る
  process(img, w, h, cutout) {
    const k = this.cfg.scene / W;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    if (!this.ps1) return c;
    // 色を落とす前に、明るさを格子状に少しずらす (ディザ)。画像の透明部分には足さない
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = g.createPattern(this.bayer(this.cfg.dither), 'repeat');
    g.fillRect(0, 0, c.width, c.height);
    const out = document.createElement('canvas');
    out.width = c.width; out.height = c.height;
    const o = out.getContext('2d');
    o.filter = cutout ? 'url(#ps1cut)' : 'url(#ps1)';
    o.drawImage(c, 0, 0);
    return out;
  },
  bayer(strength) {
    const m = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const g = c.getContext('2d');
    m.forEach((v, i) => {
      const t = (v + 0.5) / 16 - 0.5;
      g.fillStyle = `rgba(${t > 0 ? '255,255,255' : '0,0,0'},${(Math.abs(t) * 2 * strength).toFixed(3)})`;
      g.fillRect(i % 4, Math.floor(i / 4), 1, 1);
    });
    return c;
  },
};
try { const m = localStorage.getItem(GFX_KEY); if (GFX_MODES[m]) Gfx.mode = m; } catch (e) {}
try {
  const o = JSON.parse(localStorage.getItem(GFX_OPT_KEY));
  if (Array.isArray(o) && [0, 1, 2].includes(o[0])) [Gfx.step, Gfx.affine, Gfx.subdivide] = [o[0], !!o[1], !!o[2]];
} catch (e) {}
