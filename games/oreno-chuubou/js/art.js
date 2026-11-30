'use strict';
// 画像(背景・客・地図)の読み込みと描画。3Dの層より下のキャンバスに描く。
// img/名前.png があればそれを使い、なければ img/名前.svg を使う。

const back = document.getElementById('back').getContext('2d');

const PLACES = ['homes', 'park', 'station', 'office', 'shrine', 'neon', 'space', 'lab', 'edo', 'jomon', 'heian', 'ship'];
const CUSTOMERS = 54;   // 客の人数 (img/customer0～53)
const ART_NAMES = [
  'map', 'map_pre', 'bg_title', 'bg_homes',   // 体験版: 住宅街・晴れの分だけ
  ...Array.from({ length: CUSTOMERS }, (_, i) => i).filter(i => i < 40 || (i >= 43 && i <= 46))
    .map(i => ['normal', 'happy', 'angry'].map(m => `customer${i}_${m}`)).flat(),
];
const ART = {}, CACHE = {};
for (const name of ART_NAMES) {
  const img = new Image();
  // SVG を毎フレーム描き直すと重いので、読み込み時に一度だけ描いて使い回す
  img.onload = () => buildArt(name);
  img.onerror = () => {
    if (img.fallback) return;
    img.fallback = true;
    img.src = `img/${name}.svg`;
  };
  img.src = `img/${name}.png`;
  ART[name] = img;
}

// 画像を現在の画質に合わせて作り直す。客は画面上の大きさ (190x199) で作る
function buildArt(name) {
  const img = ART[name];
  if (!img || !img.complete || !img.naturalWidth) return;
  const small = name.startsWith('customer');
  CACHE[name] = Gfx.process(img, small ? 190 : W, small ? 199 : H, small);
}
Gfx.listeners.push(() => ART_NAMES.forEach(buildArt));

function paint(name, x, y, w, h) {
  if (CACHE[name]) back.drawImage(CACHE[name], x, y, w, h);
}

// 地図の天気。own は天気に合わせて描いた画像があるとき (色味は重ねず、降るものと動きだけ足す)
function drawMapWeather(weather, own) {
  const t = performance.now() / 1000;
  drawWeather(weather, own);
  if (weather === 'rain') {   // 地面にできる波紋
    back.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const k = (t * 1.3 + i * 0.37) % 1, n = Math.floor(t * 1.3 + i * 0.37);
      const x = (i * 311.7 + n * 173.3) % W, y = 60 + (i * 127.1 + n * 269.5) % (H - 60);
      back.strokeStyle = `rgba(215,232,255,${(0.6 * (1 - k)).toFixed(2)})`;
      back.beginPath(); back.ellipse(x, y, 3 + k * 15, 1.5 + k * 7.5, 0, 0, Math.PI * 2); back.stroke();
    }
  }
  if (weather === 'hot') {   // 照りつける日ざし
    const g = back.createRadialGradient(0, 0, 60, 0, 0, 900);
    g.addColorStop(0, `rgba(255,230,140,${(0.34 + Math.sin(t * 1.7) * 0.07).toFixed(2)})`); g.addColorStop(1, 'rgba(255,200,80,0)');
    back.fillStyle = g; back.fillRect(0, 0, W, H);
  }
}

// 天気の色味と、雨・雪
function drawWeather(weather, noTint) {
  const t = performance.now() / 1000;
  const tint = { rain: 'rgba(30,45,70,.42)', cold: 'rgba(150,180,225,.28)', hot: 'rgba(255,140,30,.16)' }[weather];
  if (tint && !noTint) { back.fillStyle = tint; back.fillRect(0, 0, W, H); }
  if (weather === 'rain') {
    back.strokeStyle = 'rgba(220,235,255,.55)'; back.lineWidth = 1.5; back.beginPath();
    for (let i = 0; i < 160; i++) {
      const x = (i * 193.7) % W, y = ((t * 620 + i * 131) % (H + 40)) - 40;
      back.moveTo(x, y); back.lineTo(x - 5, y + 22);
    }
    back.stroke();
  }
  if (weather === 'cold') {
    back.fillStyle = 'rgba(255,255,255,.9)'; back.beginPath();
    for (let i = 0; i < 110; i++) {
      const x = ((i * 167.3) % W) + Math.sin(t + i) * 14, y = (t * (30 + i % 25) + i * 97) % H, r = 1.5 + (i % 3);
      back.moveTo(x + r, y); back.arc(x, y, r, 0, Math.PI * 2);
    }
    back.fill();
  }
}

function drawBackdrop(loc, weather, isShop) {
  if (isShop) { paint('bg_shop', 0, 0, W, H); return; }
  paint(`bg_${PLACES.includes(loc) ? loc : 'homes'}`, 0, 0, W, H);
  drawWeather(weather);
}

// 客の立ち絵。cx は画面上の横位置。下半分はカウンター(3D)に隠れる
function drawCustomerArt(cx, c) {
  const t = performance.now() / 1000, ratio = c.pat / c.max;
  const angry = ratio < 0.28 && c.eat <= 0, happy = c.eat > 0 && c.mood >= 0;
  const jx = angry ? Math.sin(t * 28) * 3 : 0;
  const bob = happy ? -Math.abs(Math.sin(t * 7)) * 9 : Math.sin(t * 2 + cx) * 2;
  const w = 190, h = w * 230 / 220;
  back.save();
  back.globalAlpha = clamp(c.in * 1.5, 0, 1);
  back.fillStyle = 'rgba(0,0,0,.18)';
  back.beginPath(); back.ellipse(cx, 284, 84, 16, 0, 0, Math.PI * 2); back.fill();
  paint(`customer${c.look}_${angry ? 'angry' : happy ? 'happy' : 'normal'}`, cx - w / 2 + jx, 122 + bob + (1 - c.in) * 90, w, h);
  back.restore();
}
