'use strict';
// 体験版: 住宅街の屋台で1日だけ遊べる。game.js のあとに読み込み、画面と進行を差し替える。
// 製品版の記録は読み書きしない (同じブラウザでは保存場所が共通になるため)。

const TRIAL_LOC = 'homes';
save = null;
persist = function () {};

Game.morning = function () { this.sel = TRIAL_LOC; this.stallPos = null; this.scene = 'map'; };
const startFull = Game.start;
Game.start = function () { startFull.call(this, TRIAL_LOC); };
Game.buy = Game.buyShop = function () {};

function trialStart() { newGame(); Game.morning(); }
const toTitle = () => { save = null; Game.scene = 'title'; };
const SUB = { color: '#5b4636', hover: '#7b604a' };

drawTitle = function () {
  paint('bg_title', 0, 0, W, H);
  GL3.pass(TITLECAM, { sun: '#ffd9a8' });
  cyl(0, 0.02, 1, 2.9, 0.02, '#000000', { a: 0.25 });
  stallModel(0, 0, 1, 1.35, Math.sin(now() * 0.4) * 0.35);
  outlined('俺の厨房', W / 2, 105, 118, '#ffe14d', '#3a0d06');
  outlined('体験版', W / 2, 206, 38, '#fff', '#8a1d0a');
  button(490, 600, 300, 66, '体験版をあそぶ', trialStart, { size: 26 });
  button(1070, 580, 170, 48, `画質 ${Gfx.cfg.name}`, () => toggleGfx(), { size: 17, color: '#2f4a7a', hover: '#41639f' });
  button(40, 640, 170, 48, '遊び方', () => { Game.scene = 'howto'; }, { size: 21 });
  button(1070, 640, 170, 48, Sound.muted ? '音：切' : '音：入', () => Sound.toggle(), Object.assign({ size: 20 }, SUB));
};

drawHowto = function () {
  drawBackdrop(TRIAL_LOC, 'sunny', false);
  panel(60, 20, 1160, 680);
  outlined('遊び方（体験版）', W / 2, 60, 42, '#ffe14d');
  const lines = [
    '住宅街の屋台で、1日だけ営業できます。ねぎを仕込んでから開店しよう（営業は120秒）。',
    '注文を見て調理場を切り替え、料理を作る。出来た料理は自動で客に届く。',
    '客を3組怒らせると早じまい。呼び込み(C)で客を増やせる。',
    '名札のある客はくせ者。気の短さ、払い、好みが違う。',
    ...['beer', 'cut', 'boil'].map(id => `【${STATIONS[id].name}】${STATIONS[id].help}`),
    '',
    '数字キー：調理場　Esc / P：一時停止　M：音　F：全画面　B：画質　V / T / G：PS1の効果',
  ];
  lines.forEach((l, i) => text(l, 90, 130 + i * 44, 19, l.startsWith('【') ? '#fff' : '#ffe2b0', 'left'));
  button(540, 635, 200, 50, 'もどる', () => { Game.scene = 'title'; });
};

drawMap = function () {
  const l = locOf(TRIAL_LOC), weather = save.today.weather, x = 905;
  drawTownMap(LOCATIONS, TRIAL_LOC, null, weather);
  stallModel(l.pos[0] + 1.6, 0, l.pos[1] + 1.6, 0.7, Math.PI / 4);
  statusBar(true);
  weatherCard(14, 58);
  for (const o of LOCATIONS) {
    const p = GL3.project(MCAM, o.pos[0] + 2.1, 0, o.pos[1] + 2.1), open = o.id === TRIAL_LOC;
    p.y -= 8;
    rr(p.x - 82, p.y - 10, 164, 52, 12, open ? '#c4461c' : 'rgba(28,14,6,.86)', open ? '#fff' : '#d8a05a', 2);
    text(o.name, p.x, p.y + 4, 20, open ? '#fff' : '#999');
    text(open ? `場所代 ${yen(o.fee)}` : '製品版で遊べます', p.x, p.y + 29, 13, '#ffe2b0');
  }
  panel(x, 70, 360, 570);
  outlined('体験版のステージ', x + 180, 102, 24, '#ffb08a');
  outlined(l.name, x + 180, 150, 38, '#ffe14d');
  wrap(l.desc, x + 24, 196, 312, 26, 18);
  text('今日の来客見込み', x + 24, 270, 17, '#ffb08a', 'left');
  forecast(crowdLevels(l, weather, false), x + 40, 300, 28);
  text('出せる料理', x + 24, 420, 17, '#cdb69a', 'left');
  Object.keys(DISHES).filter(t => save.owned.includes(DISHES[t].need))
    .forEach((t, i) => drawDishIcon(t, x + 60 + i * 80, 465, 44));
  button(x + 25, 570, 310, 52, 'ここで開店する！', () => Game.start(), { size: 24 });
  button(30, 650, 190, 52, 'タイトル', toTitle, Object.assign({ size: 20 }, SUB));
};

drawResult = function () {
  const r = Game.result;
  drawBackdrop(TRIAL_LOC, 'sunny', false);
  panel(300, 15, 680, 605);
  outlined('営業の結果', 640, 62, 46, '#ffe14d');
  text(r.msg, 640, 112, 23);
  const row = (k, v, y, c) => { text(k, 400, y, 24, '#cdb69a', 'left'); text(v, 880, y, 28, c || '#fff', 'right'); };
  row('売上', yen(Game.sales), 162);
  row('材料費', `－${yen(Game.cost)}`, 200, '#ff9a8a');
  row('場所代', `－${yen(r.fee)}`, 238, '#ff9a8a');
  rr(400, 262, 480, 3, 1, '#d8a05a');
  row('今日のもうけ', `${r.profit < 0 ? '－' : '＋'}${yen(Math.abs(r.profit))}`, 296, r.profit >= 0 ? '#ffe14d' : '#ff7a66');
  row('提供した料理', `${Game.served}品（平均 ${r.avg}点）`, 346);
  row('帰ってしまった客', `${Game.angry}組`, 386);
  rr(400, 414, 480, 3, 1, '#d8a05a');
  outlined('体験版はここまで！', 640, 455, 38, '#8dff7a');
  text('遊んでくれてありがとうございました', 640, 500, 22);
  text('製品版では、出店先や料理が増え、', 640, 546, 20, '#ffe2b0');
  text('自分の店を構えて「名店」を目指せます。', 640, 580, 20, '#ffe2b0');
  button(330, 635, 290, 62, 'もう一度あそぶ', trialStart, { size: 25 });
  button(660, 635, 290, 62, 'タイトルへ', toTitle, { size: 25 });
};
