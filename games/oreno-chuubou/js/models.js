'use strict';
// 差し替え用3Dモデルの読み込み。
// models/名前.obj を「モデル変換.bat」で models/名前.js にすると、コードで描く形の代わりに使われる。

// 差し替えできるモデル名 (tools/convert_models.py の一覧と合わせる)
const MODEL_NAMES = [
  'stall', 'shop', 'lm_homes', 'lm_park', 'lm_station', 'lm_office', 'lm_shrine', 'lm_neon', 'counter_stall', 'counter_shop',
  'beer_bottle', 'beer_case', 'empty_box', 'glass', 'beer_server', 'server_glass',
  'board', 'knife', 'negi', 'cabbage', 'tupper',
  'noodle_pot', 'strainer', 'ramen_bowl', 'tare', 'soup_pot', 'topping_tray', 'chashu', 'menma',
  'grill', 'patty', 'fryer', 'fry_basket', 'karaage', 'wok', 'ladle', 'sink', 'plate', 'sponge',
];

// 変換後のファイルがこの関数を呼ぶ
window.MODEL_DATA = (name, data) => {
  try { GL3.addModel(name, data); } catch (e) { console.warn(`モデル ${name} を読み込めませんでした`, e); }
};

// models/list.js に書かれたモデルを読み込む
for (const name of window.MODEL_LIST || []) {
  if (!MODEL_NAMES.includes(name)) continue;
  const s = document.createElement('script');
  s.src = `models/${name}.js`;
  document.head.appendChild(s);
}

// 差し替えモデルがあればそれを position に描き、なければ fallback (コードで描く形) を使う。
//   opt.r    回転        opt.clip  この x より右を描かない
//   opt.hide その名前で始まる部品を描かない
//   opt.tint {部品名の先頭: 色} … 焼き色などで部品の色を置きかえる
function swappable(name, position, opt, fallback) {
  if (GL3.hasModel(name)) GL3.model(name, position, opt);
  else fallback();
}
