'use strict';
// 各画面の描画

// ===== 描画 =====
const yen = v => `${v.toLocaleString()}円`;
function seatScreenX(i, n) { return GL3.project(KCAM, SEAT_X[n][i], 1.3, -4.15).x; }
function panel(x, y, w, h) { rr(x, y, w, h, 16, 'rgba(28,14,6,.84)', '#d8a05a', 3); }
const dots = v => '●'.repeat(v) + '○'.repeat(5 - v);

// 天気の絵文字は書体に左右されるので、図形で描く。中心 (x,y)、大きさ s
function weatherIcon(weather, x, y, s) {
  const k = s / 40;
  const cloud = (cx, cy, c) => { for (const [dx, dy, r] of [[-10, 3, 9], [1, -4, 12], [12, 3, 8]]) oval(cx + dx * k, cy + dy * k, r * k, r * k, c); rr(cx - 18 * k, cy + 3 * k, 37 * k, 9 * k, 4 * k, c); };
  const line = (x0, y0, x1, y1, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(x + x0 * k, y + y0 * k); ctx.lineTo(x + x1 * k, y + y1 * k); ctx.stroke(); };
  if (weather === 'sunny' || weather === 'hot') {
    const c = weather === 'hot' ? '#ff6a2a' : '#ffc82a';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(Math.cos(a) * 13, Math.sin(a) * 13, Math.cos(a) * 20, Math.sin(a) * 20, c, 4); }
    oval(x, y, 10 * k, 10 * k, c);
    if (weather === 'hot') oval(x, y, 5 * k, 5 * k, '#ffd23f');
  } else if (weather === 'rain') {
    cloud(x, y - 6 * k, '#b8c4d4');
    for (const dx of [-11, 0, 11]) line(dx + 2, 10, dx - 3, 20, '#5ab4ff', 4);
  } else {
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; line(-Math.cos(a) * 18, -Math.sin(a) * 18, Math.cos(a) * 18, Math.sin(a) * 18, '#dff4ff', 4); }
    oval(x, y, 5 * k, 5 * k, '#ffffff');
  }
}

// 時間帯ごとの来客見込み。いちばん多い時間帯は黄色
function forecast(levels, x, y, lh) {
  const top = Math.max(...levels);
  SLOTS.forEach((name, i) => {
    text(name, x, y + i * lh, 18, '#cdb69a', 'left');
    text(dots(levels[i]), x + 70, y + i * lh, 19, levels[i] === top ? '#ffe14d' : '#fff', 'left');
    text(['少ない', '少なめ', 'ふつう', '多い', '大混雑'][levels[i] - 1], x + 200, y + i * lh, 17, levels[i] === top ? '#ffe14d' : '#fff', 'left');
  });
}

function drawOrder(c, i, n) {
  const cx = seatScreenX(i, n), y = 52, w = c.items.length * 92 + 12, x = cx - w / 2;
  const ratio = c.pat / c.max;
  ctx.globalAlpha = c.in;
  rr(x, y, w, 80, 12, 'rgba(30,16,8,.85)', ratio < 0.25 && c.eat <= 0 ? '#ff4a36' : '#e8c9a0', 2);
  c.items.forEach((it, k) => {
    const ix = x + 8 + k * 92;
    rr(ix, y + 6, 88, 54, 9, it.done ? '#3d6b34' : '#fff4dc');
    drawDishIcon(it.type, ix + 44, y + 26, 33);
    text(DISHES[it.type].short || DISHES[it.type].name, ix + 44, y + 50, 13, it.done ? '#fff' : '#3a1c0c');
    if (it.done) outlined('✔', ix + 72, y + 20, 22, '#8dff7a');
  });
  const t = traitOf(c.look);
  // 名札はカウンターの手前の奥に重ねる
  if (t.name) outlined(`${rareOf(c.look) >= 3 ? '★' : ''}${t.name}`, cx, 264, 17, t.pay > 1.2 ? '#ffe14d' : '#fff');
  if (c.eat > 0) outlined(c.mood < 0 ? t.bad || 'うーん…' : (c.mood > 0 && t.good) || 'いただきます！', cx, y + 72, 14, '#ffe2b0');
  else bar(x + 8, y + 65, w - 16, 9, ratio, ratio > 0.5 ? '#5fd45a' : ratio > 0.25 ? '#ffc233' : '#ff4a36');
  ctx.globalAlpha = 1;
}

function drawPlay() {
  const s = Game.stage, st = Game.station();
  drawBackdrop(s.loc, s.weather, s.indoor);
  Game.seats.forEach((c, i) => { if (c) drawCustomerArt(seatScreenX(i, Game.seats.length), c); });
  GL3.pass(KCAM, { light: [0.25, 0.85, 0.55] });
  drawCounter(s.indoor);
  GL3.group([Game.slide * 14, 0, 0], 0, 1, () => st.draw());
  drawPuffs();
  GL3.flush();

  rr(0, 0, W, 46, 0, 'rgba(0,0,0,.65)');
  const here = locOf(s.loc);
  text(`${save.day}日目　${here.name}${s.special ? 'へ出張' : s.shop ? '店' : 'の屋台'}　${here.indoor ? '屋内' : WEATHERS[s.weather].name}${s.fest ? '・祭り' : ''}`, 16, 24, 21, '#ffe2b0', 'left');
  text(`売上 ${yen(Game.sales)}`, 560, 24, 28, '#ffe14d');
  const left = Math.max(0, s.time - Game.time), tm = Math.ceil(left);
  text(Game.prep ? '開店前の仕込み中' : `閉店まで ${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}`, 840, 24, 24, !Game.prep && left < 25 ? '#ff7a66' : '#fff');
  text('♥'.repeat(Math.max(0, Game.hearts)) + '♡'.repeat(3 - Math.max(0, Game.hearts)), 1055, 24, 28, '#ff6b81');
  button(1155, 6, 112, 33, '一時停止', () => pause(), { size: 17 });

  Game.seats.forEach((c, i) => { if (c) drawOrder(c, i, Game.seats.length); });

  // 提供台と食器
  panel(1142, 138, 132, s.plates ? 474 : 380);
  text('提供台', 1208, 158, 19, '#ffe2b0');
  for (let i = 0; i < 6; i++) {
    const py = 174 + i * 55, p = Game.pass[i];
    rr(1150, py, 116, 51, 9, p ? '#6b4326' : 'rgba(255,255,255,.07)');
    if (!p) continue;
    drawDishIcon(p.type, 1178, py + 25, 36);
    text(`${p.q}点`, 1230, py + 18, 17, judge(p.q)[1]);
    text('✕捨てる', 1230, py + 36, 11, '#e0c8b0');
    bar(1156, py + 44, 104, 4, 1 - p.age / 40, '#ffb85c');
    buttons.push({ x: 1150, y: py, w: 116, h: 51, fn: () => { Game.pass.splice(i, 1); Sound.tap(); } });
  }
  if (s.plates) {
    text('きれいな皿', 1208, 518, 16, '#bdefff');
    outlined(String(Game.clean), 1208, 546, 32, Game.clean === 0 ? '#ff4a36' : '#fff');
    text(`汚れ ${Game.dirty}枚`, 1208, 586, 17, '#ffb08a');
  }
  const slot = Game.prep ? 0 : Game.slot;
  panel(1142, 50, 132, 62);
  text(`${SLOTS[slot]}の客足`, 1208, 68, 18, '#ffe2b0');
  text(dots(s.levels[slot]), 1208, 94, 19, s.levels[slot] >= 4 ? '#ffe14d' : '#fff');
  if (Game.combo >= 2) outlined(`${Game.combo}連続 好評！`, 1195, 125, 18, '#ffe14d');

  st.hud();
  drawCall();
  if (Game.prep) {
    panel(14, 56, 270, 190);
    outlined('開店前の仕込み', 149, 84, 24, '#ffe14d');
    text('ラーメン用のねぎを切って', 149, 120, 17);
    text('タッパーにためておこう', 149, 144, 17);
    button(44, 170, 210, 58, '開店する！', () => Game.open(), { size: 26 });
  }

  rr(0, 614, W, 106, 0, 'rgba(0,0,0,.6)');
  const tw = 158;
  s.stations.forEach((id, i) => {
    const o = STATIONS[id], x = 10 + i * tw, on = id === Game.cur, status = o.status();
    const blink = status.alert && Math.floor(performance.now() / (status.danger ? 150 : 350)) % 2 === 0;
    ctx.globalAlpha = Game.prep && id !== 'cut' ? 0.4 : 1;
    rr(x + 2, 622, tw - 6, 62, 10, on ? '#c4461c' : blink ? (status.danger ? '#8f1d12' : '#7a5a12') : '#3a2418', on ? '#ffe2b0' : '#7a5236', on ? 3 : 2);
    text(`${i + 1}  ${o.name}`, x + tw / 2 - 1, 639, 19);
    if (status.alert) text(status.alert, x + tw / 2 - 1, 660, 14, status.danger ? '#ffb4a8' : '#ffe14d');
    bar(x + 14, 672, tw - 30, 6, status.p, status.danger ? '#ff4a36' : '#ffc233');
    buttons.push({ x: x + 2, y: 622, w: tw - 6, h: 62, fn: () => Game.switchTo(id) });
    ctx.globalAlpha = 1;
  });
  text(st.help, 560, 702, 17, '#ffe2b0');
  button(1140, 636, 128, 36, Sound.muted ? '音：切' : '音：入', () => Sound.toggle(), { size: 18, color: '#5b4636', hover: '#7b604a' });

  if (Game.ready > 0) {
    rr(0, 0, W, H, 0, 'rgba(0,0,0,.4)');
    outlined(Game.ready > 0.9 ? '仕込み中…' : '開店！', W / 2, 360, 80, '#ffe14d');
  }
}

function drawCall() {
  if (Game.prep) return;
  const c = Game.call;
  button(14, 58, 170, 52, c.on ? '今だ、叫べ！' : c.cd > 0 ? `のど休め ${Math.ceil(c.cd)}秒` : '呼び込み (C)', () => Game.shout(), { size: 20, disabled: c.cd > 0 || Game.ready > 0, color: c.on ? '#e0302a' : '#2f7a44', hover: c.on ? '#ff5a46' : '#3f9a58' });
  if (!c.on) return;
  panel(14, 118, 200, 68);
  rr(28, 134, 172, 18, 9, '#111');
  rr(28 + 172 * 0.26, 134, 172 * 0.48, 18, 5, '#2f7a44');
  rr(28 + 172 * 0.41, 134, 172 * 0.18, 18, 4, '#ffd23f');
  rr(28 + 172 * Game.callPos() - 4, 127, 8, 32, 4, '#fff', '#000', 1);
  text('黄色でもう一度押せ！', 114, 172, 14, '#ffe2b0');
}

function pause() { if (Game.scene === 'play') { Game.scene = 'pause'; Sound.stopLoops(); const s = Game.station(); if (s.leave) s.leave(); } }

function drawTitle() {
  paint('bg_title', 0, 0, W, H);
  GL3.pass(TITLECAM, { sun: '#ffd9a8' });
  cyl(0, 0.02, 1, 2.9, 0.02, '#000000', { a: 0.25 });
  stallModel(0, 0, 1, 1.35, Math.sin(now() * 0.4) * 0.35);
  outlined('俺の厨房', W / 2, 105, 118, '#ffe14d', '#3a0d06');
  outlined('屋台一台から、自分の店へ。', W / 2, 206, 30, '#fff');
  if (save) button(325, 600, 300, 66, `つづきから（${save.day}日目）`, () => Game.morning(), { size: 26 });
  button(save ? 655 : 490, 600, 300, 66, 'はじめから', () => { if (save) Game.scene = 'confirm'; else { newGame(); Game.morning(); } }, { size: 26 });
  button(1070, 580, 170, 48, `画質 ${Gfx.cfg.name}`, () => toggleGfx(), { size: 17, color: '#2f4a7a', hover: '#41639f' });
  button(40, 640, 170, 48, '遊び方', () => { Game.scene = 'howto'; }, { size: 21 });
  button(1070, 640, 170, 48, Sound.muted ? '音：切' : '音：入', () => Sound.toggle(), { size: 20, color: '#5b4636', hover: '#7b604a' });
}

function drawConfirm() {
  drawTitle(); buttons = [];
  rr(0, 0, W, H, 0, 'rgba(0,0,0,.7)');
  panel(340, 230, 600, 260);
  outlined('はじめからやり直しますか？', 640, 295, 34, '#ffe14d');
  text(`今の記録（${save.day}日目・所持金 ${yen(save.money)}）は消えます`, 640, 355, 21);
  button(390, 405, 240, 58, 'やり直す', () => { newGame(); Game.morning(); });
  button(650, 405, 240, 58, 'やめる', () => { Game.scene = 'title'; }, { color: '#5b4636', hover: '#7b604a' });
}

function drawHowto() {
  drawBackdrop('homes', 'sunny', false);
  panel(60, 20, 1160, 680);
  outlined('遊び方', W / 2, 60, 42, '#ffe14d');
  const lines = [
    '毎朝、地図で出店場所を決め、仕込みをして開店。場所・天気・時間帯で客足と注文が変わる。',
    '売上から材料費と場所代を引いた分がもうけ。商店で道具をそろえ、40,000円で店舗を構えよう。',
    `ゴール：店で全メニューをそろえ、評判 ${FAME_GOAL} 以上で「名店」認定。`,
    '同じ場所で良い営業を続けると常連が増える。料理が良いほど評判が上がり、出店先も増える。',
    '客を3組怒らせると早じまい。出来た料理は自動で客に届く。呼び込み(C)で客を増やせる。',
    '名札のある客はくせ者。気の短さ、払い、好み、味へのうるささが違う (名札が黄色の客は払いがいい)。',
    ...ORDER.map(id => `【${STATIONS[id].name}】${STATIONS[id].help}`),
    '',
    '数字キー：調理場　Esc / P：一時停止　M：音　F：全画面　B：画質　V / T / G：PS1の効果',
  ];
  lines.forEach((l, i) => text(l, 90, 108 + i * 35, 19, l.startsWith('【') ? '#fff' : '#ffe2b0', 'left'));
  button(540, 635, 200, 50, 'もどる', () => { Game.scene = 'title'; });
}

function statusBar(noWeather) {
  rr(0, 0, W, 52, 0, 'rgba(0,0,0,.7)');
  const w = WEATHERS[save.today.weather];
  text(`${save.day}日目の朝`, 20, 27, 26, '#fff', 'left');
  text(`所持金 ${yen(save.money)}`, 340, 27, 28, '#ffe14d');
  text(`評判 ${save.fame}`, 540, 27, 24, '#ffb08a');
  if (!noWeather) text(`天気：${w.name}　${w.note}`, 640, 27, 20, '#bdefff', 'left');
}

function weatherCard(x, y) {
  const w = WEATHERS[save.today.weather];
  panel(x, y, 480, 62);
  weatherIcon(save.today.weather, x + 38, y + 31, 40);
  text(`今日の天気　${w.name}`, x + 76, y + 20, 21, '#bdefff', 'left');
  text(w.note, x + 76, y + 45, 15, '#fff', 'left');
}

// 屋台の場所決め / 店の立地決め
function drawMap(siteMode) {
  const fest = save.today.festival ? 'shrine' : null;
  drawTownMap(LOCATIONS, Game.sel, fest, siteMode ? 'sunny' : save.today.weather);
  const sp = locOf(Game.sel).pos;
  if (!Game.stallPos) Game.stallPos = [sp[0], sp[1]];
  Game.stallPos[0] += (sp[0] - Game.stallPos[0]) * 0.15; Game.stallPos[1] += (sp[1] - Game.stallPos[1]) * 0.15;
  const [px, pz] = Game.stallPos;
  if (siteMode) shopModel(px + 1.5, 0, pz + 1.5, 0.5); else stallModel(px + 1.6, 0, pz + 1.6, 0.7, Math.PI / 4);

  statusBar(true);
  if (!siteMode) {
    weatherCard(14, 58);
    button(510, 64, 200, 48, '特殊マップ', () => { Game.scene = 'travel'; }, { size: 21, color: '#5a3c8c', hover: '#7a54b8' });
  }
  LOCATIONS.forEach(l => {
    const p = GL3.project(MCAM, l.pos[0] + 2.1, 0, l.pos[1] + 2.1);
    p.y -= 8;
    const open = siteMode || isOpen(l), on = l.id === Game.sel;
    rr(p.x - 82, p.y - 10, 164, 52, 12, on ? '#c4461c' : 'rgba(28,14,6,.86)', on ? '#fff' : '#d8a05a', 2);
    text(l.name, p.x, p.y + 4, 20, open ? '#fff' : '#999');
    text(!open ? `評判${l.fame}で解放` : siteMode ? `家賃 ${yen(2000 + l.fee)}/日` : `場所代 ${yen(l.fee)}`, p.x, p.y + 29, 13, '#ffe2b0');
    const c = GL3.project(MCAM, l.pos[0], 1, l.pos[1]);
    if (l.id === fest && !siteMode) outlined('祭り開催！', c.x, c.y - 62, 22, '#ffe14d', '#8a1d0a');
    // 地図の建物をクリックしても選べる
    const choose = () => { Game.sel = l.id; };
    buttons.push({ x: c.x - 66, y: c.y - 48, w: 132, h: 80, fn: choose }, { x: p.x - 82, y: p.y - 10, w: 164, h: 52, fn: choose });
  });

  const l = locOf(Game.sel), x = 905;
  panel(x, 70, 360, 570);
  outlined(siteMode ? '店を構える場所' : '今日の出店場所', x + 180, 102, 24, '#ffb08a');
  outlined(l.name, x + 180, 150, 38, '#ffe14d');
  wrap(l.desc, x + 24, 196, 312, 26, 18);
  const row = (k, v, y) => { text(k, x + 24, y, 18, '#cdb69a', 'left'); text(v, x + 130, y, 19, '#fff', 'left'); };
  text(siteMode ? '来客見込み (晴れの日)' : '今日の来客見込み', x + 24, 256, 17, '#ffb08a', 'left');
  forecast(crowdLevels(l, siteMode ? 'sunny' : save.today.weather, l.id === fest && !siteMode), x + 40, 282, 25);
  row('客の気長さ', dots(clamp(Math.round((l.patience - 40) / 11), 1, 5)), 363);
  row('客単価', dots(clamp(Math.round((l.price - 0.75) / 0.13), 1, 5)), 389);
  row('常連', `${save.regulars[l.id] || 0} / 10`, 415);
  row(siteMode ? '家賃' : '場所代', siteMode ? `${yen(2000 + l.fee)} / 日` : yen(l.fee), 441);
  text('手持ちメニューの注文されやすさ', x + 24, 470, 17, '#cdb69a', 'left');
  const types = Object.keys(DISHES).filter(t => save.owned.includes(DISHES[t].need));
  const wt = types.map(t => (l.like[t] || 1) * (siteMode ? 1 : WEATHERS[save.today.weather].like[t] || 1));
  const sum = wt.reduce((a, b) => a + b, 0);
  types.forEach((t, i) => {
    const cx = x + 34 + (i % 4) * 84, cy = 503 + Math.floor(i / 4) * 42;
    drawDishIcon(t, cx, cy, 32); text(`${Math.round(wt[i] / sum * 100)}%`, cx + 38, cy + 4, 17);
  });
  if (siteMode) {
    const price = ITEMS.find(i => i.id === 'shop').price;
    button(x + 25, 570, 310, 52, `ここに開業（${yen(price)}）`, () => Game.buyShop(l.id), { size: 21 });
    button(30, 650, 190, 52, 'やめる', () => { Game.scene = 'store'; }, { color: '#5b4636', hover: '#7b604a' });
    outlined('店を構える場所は後から変えられません', 560, 676, 24, '#fff');
  } else {
    const ok = isOpen(l) && l.fee <= save.money;
    button(x + 25, 570, 310, 52, !isOpen(l) ? 'まだ出店できない' : l.fee > save.money ? '場所代が足りない' : 'ここで開店する！', () => Game.start(l.id), { size: 24, disabled: !ok });
    button(30, 650, 190, 52, '商店で買う', () => { Game.scene = 'store'; }, { size: 22 });
    button(235, 650, 160, 52, 'タイトル', () => { Game.scene = 'title'; }, { size: 20, color: '#5b4636', hover: '#7b604a' });
    if (save.money >= 40000) outlined('資金がたまった！ 商店で「店舗を構える」ことができる', 640, 676, 22, '#ffe14d');
    else { outlined(`店舗まで あと ${yen(40000 - save.money)}`, 560, 660, 20, '#fff'); bar(430, 678, 260, 14, save.money / 40000, '#ffc233'); }
  }
}

function wrap(str, x, y, w, lh, size) {
  size = textSize(size);
  ctx.font = textFont(size);
  let line = '';
  for (const ch of str) {
    if (ctx.measureText(line + ch).width > w) { text(line, x, y, size, '#fff', 'left'); y += lh; line = ''; ctx.font = textFont(size); }
    line += ch;
  }
  if (line) text(line, x, y, size, '#fff', 'left');
}

// 店の朝
function drawShopDay() {
  const l = locOf(save.shop), fest = save.today.festival && save.shop === 'shrine';
  drawBackdrop(l.id, save.today.weather, false);
  GL3.pass(TCAM, {});
  box(-1.8, 0.02, 0.2, 7.2, 0.02, 3.6, '#000000', { a: 0.22 });
  shopModel(-1.8, 0, 0, 1.25);
  statusBar(true);
  panel(860, 70, 390, 530);
  weatherIcon(save.today.weather, 898, 110, 36);
  text(`今日の天気　${WEATHERS[save.today.weather].name}`, 930, 110, 21, '#bdefff', 'left');
  outlined(`${l.name}店`, 1055, 170, 40, '#ffe14d');
  text(`家賃 ${yen(feeOf(l))}　常連 ${save.regulars[l.id] || 0}/10`, 1055, 225, 20);
  const done = MENU_KEYS.filter(id => save.owned.includes(id)).length;
  text(save.meiten ? '★ 名店認定ずみ ★' : '名店への道', 1055, 270, 22, '#ffb08a');
  text(`メニュー ${done} / 6`, 1055, 305, 20); bar(910, 321, 290, 14, done / 6, '#8fce55');
  text(`評判 ${save.fame} / ${FAME_GOAL}`, 1055, 360, 20); bar(910, 376, 290, 14, save.fame / FAME_GOAL, '#ff9a3c');
  text('今日の来客見込み', 1055, 430, 20, '#ffb08a');
  forecast(crowdLevels(l, save.today.weather, fest), 910, 464, 30);
  if (fest) text('今日は祭り！ 大混雑になるぞ', 1055, 566, 20, '#ffe14d');
  button(440, 620, 400, 70, '開店する！', () => Game.start(save.shop), { size: 32 });
  button(60, 630, 200, 54, '商店で買う', () => { Game.scene = 'store'; }, { size: 22 });
  button(855, 630, 170, 54, '特殊マップ', () => { Game.scene = 'travel'; }, { size: 19, color: '#5a3c8c', hover: '#7a54b8' });
  button(1040, 630, 180, 54, 'タイトル', () => { Game.scene = 'title'; }, { size: 20, color: '#5b4636', hover: '#7b604a' });
}

// 特殊マップの行き先を選ぶ
function drawTravel() {
  paint('bg_title', 0, 0, W, H);
  rr(0, 0, W, H, 0, 'rgba(8,4,16,.35)');
  statusBar();
  SPECIALS.forEach((l, i) => {
    const x = 25 + (i % 3) * 415, y = 60 + Math.floor(i / 3) * 270;
    const item = ITEMS.find(v => v.id === l.ticket), has = save.owned.includes(l.ticket), fee = feeOf(l);
    // 景色は下の層に描き、その部分だけ上の層を透かす
    const img = CACHE[`bg_${l.id}`];
    ctx.clearRect(x, y, 400, 122);
    if (img) back.drawImage(img, 0, 0, img.width, img.height * 390 / 720, x, y, 400, 122);
    rr(x, y + 122, 400, 136, 0, 'rgba(28,14,6,.92)');
    if (!has) { rr(x, y, 400, 122, 0, 'rgba(0,0,0,.62)'); outlined(`要：${item.name}`, x + 200, y + 62, 24, '#ffd23f'); }
    rr(x, y, 400, 258, 4, null, '#d8a05a', 3);
    text(l.name, x + 14, y + 142, 24, has ? '#ffe14d' : '#c8b8a8', 'left');
    text(l.desc, x + 14, y + 170, 15, '#fff', 'left');
    text(l.who, x + 14, y + 196, 15, '#bdefff', 'left');
    text(`出張費 ${yen(fee)}`, x + 14, y + 232, 17, '#ffb08a', 'left');
    button(x + 222, y + 212, 165, 38, !has ? '行けない' : save.money < fee ? '資金不足' : 'ここで営業', () => Game.start(l.id), { size: 19, disabled: !has || save.money < fee });
  });
  button(300, 625, 300, 56, save.shop ? '店にもどる' : '地図にもどる', () => Game.morning(), { size: 23 });
  button(680, 625, 300, 56, '商店で切符を買う', () => { Game.storeTab = 'lure'; Game.scene = 'store'; }, { size: 21 });
}

function drawStore() {
  drawBackdrop(save.shop || 'homes', 'sunny', !!save.shop);
  statusBar();
  panel(90, 64, 1100, 580);
  outlined('商店街で買い物', 640, 98, 34, '#ffe14d');
  const tab = Game.storeTab || 'goods';
  for (const [i, [id, name]] of [['goods', '道具'], ['lure', 'お守り・切符']].entries())
    button(i ? 900 : 120, 76, 250, 42, name, () => { Game.storeTab = id; }, { size: 19, color: tab === id ? '#c4461c' : '#5b4636', hover: tab === id ? '#f0743a' : '#7b604a' });
  const list = ITEMS.filter(i => (i.tab || 'goods') === tab && !(i.stallOnly && save.shop));
  list.forEach((it, i) => {
    const x = 115 + (i % 2) * 535, y = 126 + Math.floor(i / 2) * 102;
    const owned = save.owned.includes(it.id), locked = it.shopOnly && !save.shop;
    rr(x, y, 515, 90, 12, it.id === 'shop' ? 'rgba(150,90,20,.55)' : 'rgba(255,255,255,.07)', '#7a5236', 2);
    if (it.dish) drawDishIcon(it.dish, x + 40, y + 45, 46);
    else outlined(it.id === 'shop' ? '店' : it.mark || '具', x + 40, y + 45, 34, '#ffd23f');
    text(it.name, x + 82, y + 25, 22, locked ? '#a89888' : '#fff', 'left');
    text(it.desc, x + 82, y + 54, 15, '#cdb69a', 'left');
    text(yen(it.price), x + 82, y + 77, 17, '#ffe14d', 'left');
    const unknown = save.fame < (it.fame || 0);
    const label = owned ? '購入ずみ' : locked ? '店舗が必要' : unknown ? `評判${it.fame}` : save.money < it.price ? '資金不足' : '買う';
    button(x + 390, y + 5, 115, 36, label, () => Game.buy(it), { size: 18, disabled: owned || locked || unknown || save.money < it.price });
  });
  button(490, 655, 300, 54, save.shop ? '店にもどる' : '地図にもどる', () => Game.morning(), { size: 23 });
}

function drawResult() {
  const r = Game.result, s = Game.stage;
  drawBackdrop(s.loc, 'sunny', s.indoor);
  panel(300, 25, 680, 590);
  outlined(`${r.day}日目の精算`, 640, 75, 46, '#ffe14d');
  text(r.msg, 640, 128, 23);
  const row = (k, v, y, c) => { text(k, 400, y, 24, '#cdb69a', 'left'); text(v, 880, y, 28, c || '#fff', 'right'); };
  row('売上', yen(Game.sales), 185);
  row('材料費', `－${yen(Game.cost)}`, 225, '#ff9a8a');
  row(s.special ? (s.shop ? '出張費と家賃' : '出張費') : s.shop ? '家賃' : '場所代', `－${yen(r.fee)}`, 265, '#ff9a8a');
  rr(400, 290, 480, 3, 1, '#d8a05a');
  row('今日のもうけ', `${r.profit < 0 ? '－' : '＋'}${yen(Math.abs(r.profit))}`, 325, r.profit >= 0 ? '#ffe14d' : '#ff7a66');
  row('所持金', yen(save.money), 370);
  row('提供した料理', `${Game.served}品（平均 ${r.avg}点）`, 420);
  row('帰ってしまった客', `${Game.angry}組`, 460);
  row('評判', `${save.fame}（${r.fame >= 0 ? '＋' : '－'}${Math.abs(r.fame)}）`, 500);
  r.news.forEach((n, i) => outlined(n, 640, 552 + i * 34, 21, '#8dff7a'));
  button(330, 635, 290, 62, '商店で買い物', () => { Game.scene = 'store'; }, { size: 25 });
  button(660, 635, 290, 62, '次の日へ', () => Game.morning(), { size: 25 });
}

function render() {
  buttons = [];
  ctx.clearRect(0, 0, W, H);
  back.clearRect(0, 0, W, H);
  GL3.clear();
  switch (Game.scene) {
    case 'title': drawTitle(); break;
    case 'confirm': drawConfirm(); break;
    case 'howto': drawHowto(); break;
    case 'map': drawMap(false); break;
    case 'site': drawMap(true); break;
    case 'shopday': drawShopDay(); break;
    case 'store': drawStore(); break;
    case 'travel': drawTravel(); break;
    case 'result': drawResult(); break;
    default:
      drawPlay();
      if (Game.scene === 'pause') {
        buttons = [];
        rr(0, 0, W, H, 0, 'rgba(0,0,0,.75)');
        outlined('一時停止', W / 2, 220, 70, '#ffe14d');
        button(490, 320, 300, 64, '営業にもどる', () => { Game.scene = 'play'; });
        button(490, 410, 300, 64, '今日は店じまい', () => Game.end('早めに店じまいした。'));
        button(490, 500, 300, 64, 'タイトルへ', () => { Game.scene = 'title'; }, { color: '#5b4636', hover: '#7b604a' });
        text('「タイトルへ」を選ぶと、今日の営業はなかったことになります', W / 2, 600, 18, '#cdb69a');
      }
  }
  GL3.flush();
  if (Game.scene !== 'pause') drawFx();
}

