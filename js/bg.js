// 動く背景: 暗い青の空間に角柱が立ち並び、光の玉が飛びかう (昔のゲーム機の起動画面ふう)
// 低い解像度で描いて拡大する。素材ファイルは使わず、すべてこのプログラムで描く
(() => {
  const canvas = document.createElement('canvas');
  canvas.id = 'bg';
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  if (!g) return;
  document.body.prepend(canvas);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, F = 0;

  // 毎回同じ並びになる乱数
  let seed = 7;
  const rand = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

  const pillars = [];
  for (let gx = -4; gx <= 4; gx++) {
    for (let gy = -4; gy <= 4; gy++) {
      if (Math.abs(gx) + Math.abs(gy) < 1 || rand(0, 1) < 0.3) continue;
      pillars.push({
        x: gx * 3.1 + rand(-0.7, 0.7), y: gy * 3.1 + rand(-0.7, 0.7), s: rand(0.45, 0.85),
        z: rand(10, 30), phase: rand(0, 6.3), speed: rand(0.15, 0.45), tone: rand(0.75, 1.15),
      });
    }
  }
  const cubes = Array.from({ length: 4 }, (_, i) => ({
    r: rand(4, 9), a: i * 1.7, z: rand(9, 16), s: rand(0.5, 0.9), spin: rand(0.2, 0.5),
  }));
  const orbs = [
    { color: '255,70,60', r: 3.2, speed: 0.9, tilt: 0.5, z: 15, phase: 0 },
    { color: '70,255,140', r: 2.4, speed: -1.2, tilt: 1.9, z: 17, phase: 2.1 },
    { color: '90,150,255', r: 4.1, speed: 0.65, tilt: 3.4, z: 16, phase: 4.2 },
  ];

  function resize() {
    W = Math.max(200, Math.min(640, Math.round(innerWidth / 3)));
    H = Math.max(150, Math.round(W * innerHeight / Math.max(1, innerWidth)));
    canvas.width = W;
    canvas.height = H;
    F = Math.max(W, H) * 0.85;
  }

  let cam = { x: 0, y: 0, cos: 1, sin: 0 };
  // 3次元の点を画面の位置にする (カメラはゆっくり回りながら奥を見ている)
  function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y;
    return [W / 2 + (dx * cam.cos - dy * cam.sin) * F / z, H / 2 + (dx * cam.sin + dy * cam.cos) * F / z];
  }

  function path(points) {
    g.beginPath();
    points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.closePath();
  }

  const rgb = (r, g2, b, k) => `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g2 * k) | 0},${Math.min(255, b * k) | 0})`;

  function drawPillar(p, t) {
    const z = p.z + Math.sin(t * p.speed + p.phase) * 3, far = 70, s = p.s;
    const corners = [[p.x - s, p.y - s], [p.x + s, p.y - s], [p.x + s, p.y + s], [p.x - s, p.y + s]];
    const near = corners.map(c => project(c[0], c[1], z));
    const back = corners.map(c => project(c[0], c[1], far));
    const fog = Math.max(0.25, Math.min(1, 1.45 - z / 32)) * p.tone;
    // 手前から見える側面だけを描く
    const visible = [cam.y < p.y - s, cam.x > p.x + s, cam.y > p.y + s, cam.x < p.x - s];
    const light = [0.95, 0.55, 0.4, 0.75];
    for (let i = 0; i < 4; i++) {
      if (!visible[i]) continue;
      const j = (i + 1) % 4;
      const from = [(near[i][0] + near[j][0]) / 2, (near[i][1] + near[j][1]) / 2];
      const to = [(back[i][0] + back[j][0]) / 2, (back[i][1] + back[j][1]) / 2];
      const shade = g.createLinearGradient(from[0], from[1], to[0], to[1]);
      shade.addColorStop(0, rgb(120, 130, 168, fog * light[i]));
      shade.addColorStop(0.45, rgb(34, 42, 96, fog * light[i] + 0.1));
      shade.addColorStop(1, 'rgb(3,4,22)');
      g.fillStyle = shade;
      path([near[i], near[j], back[j], back[i]]);
      g.fill();
    }
    // 手前の面 (石のようなむら)
    g.fillStyle = rgb(166, 176, 205, fog);
    path(near);
    g.fill();
    const inner = corners.map(c => project(p.x + (c[0] - p.x) * 0.72, p.y + (c[1] - p.y) * 0.72, z));
    g.fillStyle = rgb(196, 204, 228, fog);
    path([inner[0], inner[1], inner[2]]);
    g.fill();
    g.strokeStyle = rgb(225, 232, 255, fog);
    g.lineWidth = 1;
    path(near);
    g.stroke();
  }

  function drawCube(c, t) {
    const a = c.a + t * 0.12, x = Math.cos(a) * c.r, y = Math.sin(a) * c.r, turn = t * c.spin;
    const points = [];
    for (let i = 0; i < 8; i++) {
      let px = (i & 1 ? 1 : -1) * c.s, py = (i & 2 ? 1 : -1) * c.s, pz = (i & 4 ? 1 : -1) * c.s;
      [px, pz] = [px * Math.cos(turn) - pz * Math.sin(turn), px * Math.sin(turn) + pz * Math.cos(turn)];
      [py, pz] = [py * Math.cos(turn * 0.7) - pz * Math.sin(turn * 0.7), py * Math.sin(turn * 0.7) + pz * Math.cos(turn * 0.7)];
      points.push(project(x + px, y + py, c.z + pz));
    }
    g.globalCompositeOperation = 'lighter';
    for (const face of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) {
      path(face.map(i => points[i]));
      g.fillStyle = 'rgba(40,80,190,0.09)';
      g.fill();
      g.strokeStyle = 'rgba(120,170,255,0.35)';
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }

  function drawOrb(o, t) {
    const at = time => {
      const a = time * o.speed + o.phase, x = Math.cos(a) * o.r, y = Math.sin(a) * o.r * Math.cos(o.tilt + time * 0.21);
      return project(x * Math.cos(o.tilt) - y * Math.sin(o.tilt), x * Math.sin(o.tilt) + y * Math.cos(o.tilt),
        o.z + Math.sin(a * 0.7) * 3);
    };
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    let last = at(t);
    for (let i = 1; i <= 26; i++) {
      const next = at(t - i * 0.035), k = 1 - i / 27;
      g.strokeStyle = `rgba(${o.color},${k * 0.85})`;
      g.lineWidth = Math.max(0.5, k * W / 170);
      g.beginPath();
      g.moveTo(last[0], last[1]);
      g.lineTo(next[0], next[1]);
      g.stroke();
      last = next;
    }
    const head = at(t), size = W / 45;
    const glow = g.createRadialGradient(head[0], head[1], 0, head[0], head[1], size);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.3, `rgba(${o.color},0.7)`);
    glow.addColorStop(1, `rgba(${o.color},0)`);
    g.fillStyle = glow;
    g.fillRect(head[0] - size, head[1] - size, size * 2, size * 2);
    g.globalCompositeOperation = 'source-over';
  }

  function draw(t) {
    const roll = t * 0.045;
    cam = { x: Math.sin(t * 0.11) * 1.5, y: Math.cos(t * 0.083) * 1.5, cos: Math.cos(roll), sin: Math.sin(roll) };
    g.fillStyle = '#01020d';
    g.fillRect(0, 0, W, H);
    // 中央の青い光
    const mist = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.55);
    mist.addColorStop(0, 'rgba(40,70,210,0.75)');
    mist.addColorStop(0.5, 'rgba(14,24,100,0.5)');
    mist.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mist;
    g.fillRect(0, 0, W, H);
    // 中心から遠い柱ほど先に描くと、重なりが正しくなる
    const far = p => Math.max(Math.abs(p.x - cam.x), Math.abs(p.y - cam.y));
    [...pillars].sort((a, b) => far(b) - far(a)).forEach(p => drawPillar(p, t));
    cubes.forEach(c => drawCube(c, t));
    orbs.forEach(o => drawOrb(o, t));
  }

  // 1秒に約30コマ。画面が隠れているとき・ゲーム中・OFF のときは描かない
  let time = 8, last = 0, frameId = 0;
  const wanted = () => document.documentElement.classList.contains('movingbg') && !document.hidden;
  function loop(now) {
    frameId = 0;
    if (!wanted() || still.matches) return;
    frameId = requestAnimationFrame(loop);
    if (now - last < 32) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.querySelector('.player iframe')) return;
    time += dt;
    draw(time);
  }
  function start() {
    if (!wanted()) return;
    draw(time);
    if (!frameId && !still.matches) frameId = requestAnimationFrame(loop);
  }
  addEventListener('resize', () => { resize(); start(); });
  document.addEventListener('visibilitychange', start);
  still.addEventListener('change', start);
  addEventListener('movingbg', start); // ボタンで ON にしたとき
  resize();
  start();
})();
