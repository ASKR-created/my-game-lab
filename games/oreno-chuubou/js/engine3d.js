'use strict';
// 外部ライブラリを使わない小さな WebGL 描画エンジン

const GL3 = (() => {
  const canvas = document.getElementById('three');
  const gl = canvas.getContext('webgl', { antialias: !Gfx.ps1, alpha: true });
  if (!gl) {
    document.body.innerHTML = '<p style="color:#fff;font:20px sans-serif;padding:24px">このブラウザでは3D表示(WebGL)が使えません。Chrome か Edge の最新版でお試しください。</p>';
    throw new Error('WebGL unavailable');
  }

  const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUV;
uniform mat4 uVP, uModel; uniform mat3 uN; uniform vec2 uSnap;
varying vec3 vPos; varying vec3 vNor; varying vec2 vUV; varying vec3 vAff;
void main(){ vec4 w = uModel*vec4(aPos,1.0); vPos = w.xyz; vNor = uN*aNor; gl_Position = uVP*w;
  // PS1風: 画面上の頂点位置を粗い格子に吸着させる
  if (uSnap.x > 0.0 && gl_Position.w > 0.0) { vec2 g = uSnap*0.5; gl_Position.xy = floor(gl_Position.xy/gl_Position.w*g + 0.5)/g*gl_Position.w; }
  // アフィン補間: w を掛けてから渡し、画素側で割ると、画面上で直線的な補間になる
  vUV = aUV; vAff = vec3(aUV*gl_Position.w, gl_Position.w);
}`;
  const FS = `
precision mediump float;
uniform vec3 uColor, uEye, uLight, uSun, uFogColor; uniform vec2 uFog;
uniform float uAlpha, uEmis, uClip, uPS1, uUseTex, uAffine;
uniform sampler2D uTex;
varying vec3 vPos; varying vec3 vNor; varying vec2 vUV; varying vec3 vAff;
float bayer2(vec2 a){ a = floor(a); return fract(a.x*0.5 + a.y*a.y*0.75); }
void main(){
  if (vPos.x > uClip) discard;
  vec3 n = normalize(vNor); vec3 v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = -n;
  float d = max(dot(n, uLight), 0.0);
  vec3 hemi = mix(vec3(0.40,0.34,0.32), vec3(0.62,0.64,0.70), n.y*0.5+0.5);
  float sp = pow(max(dot(reflect(-uLight, n), v), 0.0), 24.0) * 0.18;
  vec3 base = uColor;
  if (uUseTex > 0.5) base *= texture2D(uTex, uAffine > 0.5 ? vAff.xy/vAff.z : vUV).rgb;
  vec3 c = base*(hemi + uSun*d*0.62) + uSun*sp*(1.0 - step(0.5, uPS1));
  c = mix(c, base, uEmis);
  float f = clamp((length(uEye - vPos) - uFog.x)/(uFog.y - uFog.x), 0.0, 1.0);
  c = mix(c, uFogColor, f);
  if (uPS1 > 0.5) {
    // 4x4 のディザをかけて、色を各 uPS1 段階に落とす
    float t = bayer2(gl_FragCoord.xy*0.5)*0.25 + bayer2(gl_FragCoord.xy);
    c = floor(clamp(c, 0.0, 1.0)*(uPS1 - 1.0) + t)/(uPS1 - 1.0);
  }
  gl_FragColor = vec4(c, uAlpha);
}`;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const A = { pos: gl.getAttribLocation(prog, 'aPos'), nor: gl.getAttribLocation(prog, 'aNor'), uv: gl.getAttribLocation(prog, 'aUV') };
  const U = {};
  for (const n of ['uVP', 'uModel', 'uN', 'uColor', 'uEye', 'uLight', 'uSun', 'uFogColor', 'uFog', 'uAlpha', 'uEmis', 'uClip', 'uSnap', 'uPS1', 'uUseTex', 'uAffine', 'uTex']) U[n] = gl.getUniformLocation(prog, n);
  gl.enableVertexAttribArray(A.pos);
  gl.enableVertexAttribArray(A.nor);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // ---- 形状 ----
  function mesh(pos, nor, idx, uv) {
    const buf = (target, data) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    // idx がなければ、頂点を3つずつ三角形として描く
    return { p: buf(gl.ARRAY_BUFFER, new Float32Array(pos)), n: buf(gl.ARRAY_BUFFER, new Float32Array(nor)), i: idx && buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)), count: idx ? idx.length : pos.length / 3, t: uv && buf(gl.ARRAY_BUFFER, new Float32Array(uv)), raw: { pos, nor, idx } };
  }
  // u,v の格子から面を作る
  function grid(nu, nv, fn) {
    const P = [], N = [], I = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, n] = fn(i / nu, j / nv); P.push(...p); N.push(...n); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    return mesh(P, N, I);
  }
  const TAU = Math.PI * 2;
  function boxMesh() {
    const P = [], N = [], I = [];
    const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
      [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
    faces.forEach(([n, u, v], f) => {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...n.map((c, k) => (c + u[k] * a + v[k] * b) / 2)); N.push(...n); }
      const o = f * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    return mesh(P, N, I);
  }
  // 円柱。top は上面の半径比 (0 で円すい)
  function cylMesh(caps, top) {
    const P = [], N = [], I = [], S = 24;
    for (let i = 0; i <= S; i++) {
      const a = i / S * TAU, c = Math.cos(a), s = Math.sin(a), ny = 1 - top, l = Math.hypot(1, ny);
      P.push(c, -0.5, s, c * top, 0.5, s * top); N.push(c / l, ny / l, s / l, c / l, ny / l, s / l);
    }
    for (let i = 0; i < S; i++) { const o = i * 2; I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    if (caps) for (const [y, r] of [[-0.5, 1], [0.5, top]]) {
      const o = P.length / 3;
      P.push(0, y, 0); N.push(0, Math.sign(y), 0);
      for (let i = 0; i <= S; i++) { const a = i / S * TAU; P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(0, Math.sign(y), 0); }
      for (let i = 1; i <= S; i++) I.push(o, o + i, o + i + 1);
    }
    return mesh(P, N, I);
  }
  const sphereMesh = (from, to, nv) => grid(24, nv, (u, v) => {
    const a = u * TAU, b = from + (to - from) * v;
    const p = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
    return [p, p];
  });
  const torusMesh = tube => grid(36, 10, (u, v) => {
    const a = u * TAU, b = v * TAU, r = 1 + tube * Math.cos(b);
    return [[Math.cos(a) * r, tube * Math.sin(b), Math.sin(a) * r], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]];
  });
  const MESH = {
    box: boxMesh(), cyl: cylMesh(true, 1), tube: cylMesh(false, 1), cone: cylMesh(true, 0), taper: cylMesh(false, 0.75),
    ball: sphereMesh(-Math.PI / 2, Math.PI / 2, 16), bowl: sphereMesh(-Math.PI / 2, 0, 8), dome: sphereMesh(0, Math.PI / 2, 8),
    ring: torusMesh(0.06), donut: torusMesh(0.25),
    plane1: planeMesh(1), plane4: planeMesh(4),
  };

  // 模様を貼る水平な板 (1x1)。n x n に分割する
  function planeMesh(n) {
    const P = [], N = [], T = [], I = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { P.push(i / n - 0.5, 0, j / n - 0.5); N.push(0, 1, 0); T.push(i / n, j / n); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    return mesh(P, N, I, T);
  }

  // ---- 模様 (コードで描く 64x64 の画像) ----
  const textures = {};
  function addTexture(name, paint) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    paint(c.getContext('2d'));
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    // 最近傍で取り出す (ぼかさない)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    textures[name] = t;
  }

  // ---- 行列 ----
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  // 平行移動 * Y回転 * X回転 * Z回転 * 拡大
  function trs(p, r, s) {
    const cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
    return new Float32Array([
      (cy * cz + sy * sx * sz) * s[0], (cx * sz) * s[0], (-sy * cz + cy * sx * sz) * s[0], 0,
      (-cy * sz + sy * sx * cz) * s[1], (cx * cz) * s[1], (sy * sz + cy * sx * cz) * s[1], 0,
      (sy * cx) * s[2], (-sx) * s[2], (cy * cx) * s[2], 0,
      p[0], p[1], p[2], 1]);
  }
  function normalMat(m) {
    const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
    const co = [e * i - f * h, f * g - d * i, d * h - e * g, c * h - b * i, a * i - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
    const sign = a * co[0] + b * co[1] + c * co[2] < 0 ? -1 : 1;
    return new Float32Array(co.map(v => v * sign));
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

  // ---- カメラ (画面座標は 1280x720 基準) ----
  function camera(eye, target, fov) {
    const f = norm(sub(target, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    const t = Math.tan(fov * Math.PI / 360);
    const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
    const near = 0.5, far = 120, asp = 16 / 9;
    const proj = new Float32Array([1 / (t * asp), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    return { eye, f, r, u, t, vp: mul(proj, view) };
  }
  // アイソメ(等角)投影のカメラ。halfH は画面の縦半分に映る長さ
  function isoCamera(target, halfH) {
    const dir = norm([1, 1, 1]), eye = target.map((v, k) => v + dir[k] * 50);
    const f = dir.map(v => -v), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
    const near = 0.5, far = 120, asp = 16 / 9;
    const proj = new Float32Array([1 / (halfH * asp), 0, 0, 0, 0, 1 / halfH, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
    return { eye, f, r, u, ortho: halfH, vp: mul(proj, view) };
  }
  function project(cam, x, y, z) {
    const d = sub([x, y, z], cam.eye), k = 360 / (cam.ortho || cam.t * dot(d, cam.f));
    return { x: 640 + dot(d, cam.r) * k, y: 360 - dot(d, cam.u) * k };
  }
  // 画面上の点が、高さ h の水平面のどこを指しているか
  function onPlane(cam, sx, sy, h) {
    const a = (sx - 640) / 360 * cam.t, b = (360 - sy) / 360 * cam.t;
    const dir = cam.f.map((v, k) => v + cam.r[k] * a + cam.u[k] * b);
    const n = dir[1] > -0.02 ? 20 : (h - cam.eye[1]) / dir[1];
    return { x: cam.eye[0] + dir[0] * n, z: cam.eye[2] + dir[2] * n };
  }

  // ---- 描画 ----
  const colors = {};
  function rgb(c) {
    let v = colors[c];
    if (v) return v;
    if (c[0] === '#') {
      const h = c.length === 4 ? c.slice(1).split('').map(x => x + x).join('') : c.slice(1);
      v = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255);
    } else v = c.match(/[\d.]+/g).slice(0, 3).map(n => n / 255);
    return (colors[c] = v);
  }
  let stack = [], later = [], cam = null, bound = null;

  function pass(c, env) {
    flush();
    cam = c; stack = []; bound = null;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.uVP, false, c.vp);
    gl.uniform3fv(U.uEye, c.eye);
    gl.uniform3fv(U.uLight, norm(env.light || [0.35, 0.85, 0.5]));
    gl.uniform3fv(U.uSun, rgb(env.sun || '#fff4e0'));
    gl.uniform3fv(U.uFogColor, rgb(env.fogColor || '#000000'));
    gl.uniform2fv(U.uFog, env.fog || [900, 1000]);
    gl.uniform2fv(U.uSnap, Gfx.snap);
    gl.uniform1f(U.uAffine, Gfx.ps1 && Gfx.affine ? 1 : 0);
    gl.uniform1i(U.uTex, 0);
    gl.uniform1f(U.uPS1, Gfx.cfg.levels || 0);
  }
  // 毎フレームの最初に、全体を透明に戻す
  function clear() { later = []; gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
  function emit(d) {
    const m = d.mesh;
    if (bound !== m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.n); gl.vertexAttribPointer(A.nor, 3, gl.FLOAT, false, 0, 0);
      if (m.t) { gl.enableVertexAttribArray(A.uv); gl.bindBuffer(gl.ARRAY_BUFFER, m.t); gl.vertexAttribPointer(A.uv, 2, gl.FLOAT, false, 0, 0); }
      else gl.disableVertexAttribArray(A.uv);
      if (m.i) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      bound = m;
    }
    gl.uniformMatrix4fv(U.uModel, false, d.m);
    gl.uniformMatrix3fv(U.uN, false, normalMat(d.m));
    gl.uniform3fv(U.uColor, rgb(d.color));
    gl.uniform1f(U.uAlpha, d.a);
    gl.uniform1f(U.uEmis, d.e);
    gl.uniform1f(U.uClip, d.clip);
    gl.uniform1f(U.uUseTex, d.tex ? 1 : 0);
    gl.colorMask(!d.occ, !d.occ, !d.occ, !d.occ);
    if (d.tex) gl.bindTexture(gl.TEXTURE_2D, textures[d.tex]);
    if (m.i) gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    else gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }
  function draw(name, p, s, color, o) {
    o = o || {};
    let m = trs(p, o.r || [0, 0, 0], s);
    if (stack.length) m = mul(stack[stack.length - 1], m);
    const d = { mesh: typeof name === 'string' ? MESH[name] : name, m, color, a: occluding || o.a === undefined ? 1 : o.a, occ: occluding, e: o.e || 0, clip: o.clip === undefined ? 1e5 : o.clip, part: o.part, tex: o.tex };
    if (record) record.push(d); else if (d.a < 1) later.push(d); else emit(d);
  }
  // fn の形は色を塗らず、奥行きだけを書く。画像に描いてある建物が、後ろの3Dを隠すようになる
  let occluding = false;
  function occlude(fn) { occluding = true; try { fn(); } finally { occluding = false; } }

  // ---- 差し替えモデル ----
  const models = {};
  function addModel(name, data) {
    models[name] = data.parts.map(p => {
      if (!p.pos.length || p.pos.length !== p.nor.length) throw new Error(`部品 ${p.name} の頂点が不正です`);
      return { name: p.name, color: p.color, a: p.alpha, e: p.emis, mesh: mesh(p.pos, p.nor) };
    });
    bound = null;
  }
  const hasModel = name => !!models[name];
  function model(name, p, o) {
    o = o || {};
    for (const part of models[name]) {
      if (o.hide && o.hide.some(h => part.name.startsWith(h))) continue;
      const key = o.tint && Object.keys(o.tint).find(k => part.name.startsWith(k));
      draw(part.mesh, p, [1, 1, 1], key ? o.tint[key] : part.color, { r: o.r, a: part.a, e: part.e, clip: o.clip });
    }
  }
  // fn の描画内容を画面に出さずに集める (見本OBJの書き出し用)
  let record = null;
  function capture(fn) {
    const keep = stack, list = [];
    stack = []; record = list;
    try { fn(); } finally { record = null; stack = keep; }
    return list;
  }
  // 半透明は不透明の後に、奥から順に描く
  function flush() {
    if (!later.length) return;
    const dist = d => (d.m[12] - cam.eye[0]) ** 2 + (d.m[13] - cam.eye[1]) ** 2 + (d.m[14] - cam.eye[2]) ** 2;
    later.sort((a, b) => dist(b) - dist(a));
    gl.enable(gl.BLEND); gl.depthMask(false);
    later.forEach(emit);
    gl.disable(gl.BLEND); gl.depthMask(true);
    later = [];
  }
  // fn 内の描画をまとめて移動・回転・拡大する
  function group(p, ry, scale, fn) {
    let m = trs(p, typeof ry === 'number' ? [0, ry, 0] : ry, [scale, scale, scale]);
    if (stack.length) m = mul(stack[stack.length - 1], m);
    stack.push(m); fn(); stack.pop();
  }

  return { canvas, gl, camera, isoCamera, project, onPlane, clear, pass, draw, group, flush, addModel, hasModel, model, capture, addTexture, occlude };
})();

// 短い呼び名
const box = (x, y, z, w, h, d, c, o) => GL3.draw('box', [x, y, z], [w, h, d], c, o);
const cyl = (x, y, z, r, h, c, o) => GL3.draw('cyl', [x, y, z], [r, h, r], c, o);
const tube = (x, y, z, r, h, c, o) => GL3.draw('tube', [x, y, z], [r, h, r], c, o);
const cone = (x, y, z, r, h, c, o) => GL3.draw('cone', [x, y, z], [r, h, r], c, o);
const ball = (x, y, z, rx, ry, rz, c, o) => GL3.draw('ball', [x, y, z], [rx, ry, rz], c, o);
const bowl = (x, y, z, rx, ry, rz, c, o) => GL3.draw('bowl', [x, y, z], [rx, ry, rz], c, o);
const dome = (x, y, z, rx, ry, rz, c, o) => GL3.draw('dome', [x, y, z], [rx, ry, rz], c, o);
const ring = (x, y, z, r, c, o) => GL3.draw('ring', [x, y, z], [r, r, r], c, o);
const donut = (x, y, z, r, c, o) => GL3.draw('donut', [x, y, z], [r, r, r], c, o);

// 模様つきの面。中心(x, y, z)の w x d を、cols x rows の区画に分けて貼る
function texPlane(x, y, z, w, d, c, tex, cols, rows) {
  const cw = w / cols, cd = d / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    GL3.draw(Gfx.subdivide || !Gfx.ps1 ? 'plane4' : 'plane1', [x - w / 2 + cw * (i + 0.5), y, z - d / 2 + cd * (j + 0.5)], [cw, 1, cd], c, { tex });
}

// ---- 模様 ----
const texFill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// 金属板: 継ぎ目、格子、リベット、長い斜線
GL3.addTexture('metal', g => {
  texFill(g, '#e8e8e8', 0, 0, 64, 64);
  for (let i = 0; i < 64; i += 16) { texFill(g, '#cfcfcf', i, 0, 1, 64); texFill(g, '#cfcfcf', 0, i, 64, 1); }
  g.strokeStyle = '#b4b4b4'; g.lineWidth = 2;
  for (const k of [-32, 0, 32]) { g.beginPath(); g.moveTo(k, 64); g.lineTo(k + 64, 0); g.stroke(); }
  texFill(g, '#8c8c8c', 0, 0, 64, 2); texFill(g, '#8c8c8c', 0, 0, 2, 64); texFill(g, '#ffffff', 2, 2, 62, 1);
  for (const [x, y] of [[5, 5], [56, 5], [5, 56], [56, 56]]) { texFill(g, '#777777', x, y, 4, 4); texFill(g, '#ffffff', x, y, 2, 2); }
});
// 木の板: 板の継ぎ目と木目
GL3.addTexture('wood', g => {
  for (let i = 0; i < 4; i++) {
    texFill(g, i % 2 ? '#f4f4f4' : '#e4e4e4', i * 16, 0, 16, 64);
    texFill(g, '#8e8e8e', i * 16, 0, 1, 64);
    for (let k = 0; k < 9; k++) texFill(g, '#c9c9c9', i * 16 + 2 + (k * 5 + i * 3) % 12, (k * 23 + i * 17) % 60, 1, 6 + (k * 7) % 14);
    texFill(g, '#9a9a9a', i * 16, (i * 27 + 11) % 64, 16, 1);
    texFill(g, '#b0b0b0', i * 16 + 6, (i * 39 + 30) % 60, 4, 3);
  }
});
// まな板: 細かい木目と包丁の跡
GL3.addTexture('board', g => {
  texFill(g, '#f6f6f6', 0, 0, 64, 64);
  for (let k = 0; k < 22; k++) texFill(g, '#dadada', (k * 17) % 56, (k * 3) % 64, 8 + (k * 11) % 30, 1);
  for (let k = 0; k < 14; k++) texFill(g, '#c2c2c2', (k * 29 + 7) % 60, (k * 19 + 5) % 60, 1, 4);
  texFill(g, '#b8b8b8', 0, 0, 64, 1); texFill(g, '#b8b8b8', 0, 0, 1, 64);
});
