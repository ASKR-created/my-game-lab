'use strict';
// セーブデータの読み書きと、その日の営業条件の組み立て

const SAVE_KEY = 'oreno-chubo-v2';
let save = null;
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (s && s.day && Array.isArray(s.owned)) {
    // 旧版の記録: 'cut' はサラダを意味していたので置きかえる
    if (s.ver !== 3) { s.owned = s.owned.includes('cut') ? [...s.owned, 'salad'] : [...s.owned, 'cut']; s.ver = 3; }
    save = s;
  }
} catch (e) {}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

function rollToday() {
  const r = Math.random();
  const weather = r < 0.5 ? 'sunny' : r < 0.66 ? 'hot' : r < 0.82 ? 'cold' : 'rain';
  return { weather: save.day === 1 ? 'sunny' : weather, festival: save.fame >= 15 && weather !== 'rain' && Math.random() < 0.25 };
}
function newGame() {
  save = { ver: 3, day: 1, money: 3000, owned: ['beer', 'cut', 'boil'], shop: null, fame: 0, regulars: {}, total: 0, best: 0, meiten: false };
  save.today = rollToday();
  persist();
}

const isOpen = l => save.fame >= l.fame;
const feeOf = l => save.shop ? 2000 + l.fee : l.fee;
const stationsNow = () => ORDER.filter(id => save.owned.includes(id));

// その日の営業条件を組み立てる
function dayConfig(locId) {
  const l = locOf(locId), weather = weatherAt(l), w = WEATHERS[weather], shop = !!save.shop;
  const fest = save.today.festival && locId === 'shrine';
  const reg = save.regulars[locId] || 0;
  const stations = stationsNow();
  const menu = {};
  for (const [type, d] of Object.entries(DISHES)) if (save.owned.includes(d.need)) menu[type] = (l.like[type] || 1) * (w.like[type] || 1);
  let rate = (1 + Math.min(save.fame, 100) / 200) * (1 + reg * 0.025);
  if (save.owned.includes('noren')) rate *= 1.15;
  if (shop) rate *= 1.15;
  const base = fest ? [6, 8] : l.gap;
  return {
    loc: locId, shop, fest, menu, stations, weather,
    special: !!l.special, indoor: shop && !l.special,   // 出張では店の道具を持って屋台を出す
    gap: base.map(g => g / rate),
    flow: crowdFlow(l, weather, fest),
    levels: crowdLevels(l, weather, fest),
    patience: l.patience + reg * 2,
    price: l.price * (fest ? 1.35 : 1) * (shop ? 1.1 : 1),
    seats: shop ? 4 : save.owned.includes('seat') ? 3 : 2,
    multi: shop ? 0.45 : 0.25,
    plates: shop ? (save.owned.includes('plates') ? 11 : 7) : 0,
    time: shop ? 160 : 120,
    fee: feeOf(l),
  };
}

function pickMenu(menu) {
  let r = Math.random() * Object.values(menu).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(menu)) { r -= v; if (r <= 0) return k; }
  return Object.keys(menu)[0];
}

