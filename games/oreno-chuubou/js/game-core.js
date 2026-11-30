'use strict';
// ゲーム本体 (Game): 画面の切り替え・営業の進行・買い物

const Game = {
  scene: 'title', sel: 'homes',

  start(locId) {
    const s = dayConfig(locId);
    STATIONS.beer = save.owned.includes('server') ? TapStation : BottleStation;
    Object.assign(this, {
      scene: 'play', stage: s, time: 0, sales: 0, cost: 0, hearts: 3,
      seats: Array(s.seats).fill(null), pass: [], clean: s.plates || 99, dirty: 0,
      spawn: 1.5, slot: 0, cur: 'cut', prep: true, negi: { n: 0, q: 0 }, call: { on: false, t: 0, cd: 0 }, boost: false, served: 0, good: 0, angry: 0, grudge: 0, qsum: 0, combo: 0, ready: 0, rushSaid: false, slide: 0,
    });
    pops = []; parts = []; puffs = [];
    for (const id of s.stations) STATIONS[id].reset();
  },

  station() { return STATIONS[this.cur]; },
  switchTo(id) {
    if (id === this.cur || !this.stage.stations.includes(id)) return;
    if (this.prep && id !== 'cut') { popText('開店してから使える', 640, 560, '#9fd8ff', 22); return; }
    const old = this.station();
    if (old.leave) old.leave();
    this.slide = this.stage.stations.indexOf(id) > this.stage.stations.indexOf(this.cur) ? 1 : -1;
    this.cur = id; puffs = []; Sound.tap();
  },

  open() { if (!this.prep) return; this.prep = false; this.ready = 1.2; Sound.bell(); },

  // 呼び込み: 1回目で針が動き、2回目で中央に近いところで止めるほど客が来る
  callPos() { const v = (this.call.t * 0.85) % 2; return v < 1 ? v : 2 - v; },
  shout() {
    const c = this.call;
    if (this.prep || this.ready > 0 || c.cd > 0) return;
    if (this.time >= this.stage.time - 18) return popText('もうすぐ閉店だ', 150, 230, '#9fd8ff', 22);
    if (this.seats.every(v => v)) return popText('満席だ！', 150, 230, '#9fd8ff', 24);
    if (!c.on) { c.on = true; c.t = 0; Sound.tap(); return; }
    c.on = false;
    const miss = Math.abs(this.callPos() - 0.5);
    if (miss <= 0.09) {
      this.spawn = Math.min(this.spawn, 0.6); this.boost = true; c.cd = 12;
      popText('いらっしゃいませーっ！！', 260, 240, '#ffe14d', 36); Sound.good();
    } else if (miss <= 0.24) {
      this.spawn = Math.min(this.spawn * 0.5, 3); c.cd = 10;
      popText('いらっしゃい！', 230, 240, '#8dff7a', 30); Sound.coin();
    } else { c.cd = 6; popText('声が裏返った…', 220, 240, '#ff9a8a', 26); Sound.bad(); }
  },

  waste(type) { this.cost += DISHES[type].cost; this.combo = 0; },

  finishDish(type, q, x, y) {
    q = Math.round(clamp(q, 0, 100));
    const [word, color] = judge(q);
    popText(word, x, y, color, 40);
    popText(`${DISHES[type].name} ${q}点`, x, y + 40, '#fff', 22);
    if (q >= 70) Sound.good(); else Sound.tap();
    this.combo = q >= 70 ? this.combo + 1 : 0;
    this.cost += DISHES[type].cost;
    this.pass.push({ type, q, age: 0 });
    if (this.pass.length > 6) { this.pass.shift(); popText('提供台があふれた！', 1100, 300, '#ff9a8a', 20); }
    this.deliver();
  },

  // 提供台の料理を、待ち時間が残り少ない客から順に自動で配る
  deliver() {
    const waiting = this.seats.map((c, i) => c && { c, i }).filter(v => v && v.c.eat <= 0).sort((a, b) => a.c.pat - b.c.pat);
    for (const { c, i: seat } of waiting) {
      for (const it of c.items) {
        if (it.done || this.clean <= 0) continue;
        const i = this.pass.findIndex(p => p.type === it.type);
        if (i < 0) continue;
        const dish = this.pass.splice(i, 1)[0];
        it.done = true; this.clean--;
        const q = clamp(dish.q - Math.max(0, dish.age - 8), 0, 100);
        const bonus = (1 + Math.min(this.combo, 10) * 0.03) * (it.type === 'ramen' && save.owned.includes('soup') ? 1.2 : 1);
        const draft = it.type === 'beer' && save.owned.includes('server') ? 1.2 : 1;
        // 味にうるさい客は、満足する点数に届かないと払いが減る
        const t = traitOf(c.look), pass = t.pass || 70;
        const taste = (t.pay || 1) * (t.pass && q < pass ? 0.7 : 1);
        const gain = Math.round(DISHES[it.type].price * draft * this.stage.price * (0.4 + q / 100) * bonus * taste / 10) * 10;
        this.sales += gain; this.served++; this.qsum += q; if (q >= pass) this.good++;
        c.pat = Math.min(c.max, c.pat + c.max * 0.15);
        c.mood = q >= pass ? 1 : q < pass - 25 ? -1 : 0;
        popText(`+${gain.toLocaleString()}円`, seatScreenX(seat, this.seats.length), 150, '#ffe14d', 28);
        Sound.coin();
      }
      if (c.items.every(i => i.done)) c.eat = 3;
    }
  },

  // 今いる客とは違う人を、出現条件・レア度・場所の客層に合わせて選ぶ
  newLook() {
    const loc = this.stage.loc, used = this.seats.map(c => c && c.look);
    const ctx = { loc, slot: this.slot, weather: save.today.weather, owned: save.owned };
    const free = [...Array(CUSTOMERS).keys()].filter(i => !used.includes(i));
    let pool = free.filter(i => canCome(i, ctx));
    if (!pool.length) pool = free;
    let r = Math.random() * pool.reduce((sum, i) => sum + lookWeight(i, loc), 0);
    return pool.find(i => (r -= lookWeight(i, loc)) <= 0) ?? pool[pool.length - 1];
  },

  spawnCustomer() {
    const free = this.seats.map((c, i) => c ? -1 : i).filter(i => i >= 0);
    if (!free.length) return false;
    const s = this.stage, seat = pick(free);
    const look = this.newLook(), t = traitOf(look);
    const n = t.items || (this.time > 20 && Math.random() < s.multi ? 2 : 1);
    const menu = tasteMenu(s.menu, t.like);
    const items = Array.from({ length: n }, () => ({ type: pickMenu(menu), done: false }));
    // 手順の多いラーメンは長めに待ってくれる。うまい呼び込みで来た客はさらに気長
    let max = s.patience + (n - 1) * 20 + items.filter(i => i.type === 'ramen').length * 20;
    if (this.boost) { max *= 1.25; this.boost = false; }
    max *= t.wait || 1;
    this.seats[seat] = { items, pat: max, max, eat: 0, mood: 0, look, in: 0 };
    if (t.hello) popText(t.hello, seatScreenX(seat, this.seats.length), 205, '#ffe2b0', 20);
    if (rareOf(look) >= 3) { popText('レア客！', seatScreenX(seat, this.seats.length), 232, '#ffe14d', 28); Sound.good(); }
    Sound.bell();
    return true;
  },

  update(dt) {
    if (this.prep) { STATIONS.cut.update(dt, true); return; }
    if (this.ready > 0) { this.ready -= dt; return; }
    const s = this.stage, closing = s.time - 18;
    this.time += dt;
    this.spawn -= dt;
    if (this.call.on) this.call.t += dt;
    this.call.cd = Math.max(0, this.call.cd - dt);
    // 時間帯が変わったら知らせる。待っている次の客の来る時間も、倍率に合わせて縮める (伸ばす)
    const slot = slotAtTime(this.time, s.time), flow = s.flow[slot];
    if (slot !== this.slot) {
      const ratio = s.flow[this.slot] / flow;
      if (this.spawn < 900) this.spawn *= ratio;
      this.slot = slot;
      popText(`${SLOTS[slot]}になった　${ratio < 0.85 ? '客が増えてくるぞ！' : ratio > 1.18 ? '客足が落ち着いてきた' : '客足は変わらない'}`, 640, 270, '#bdefff', 30);
    }
    // 終了間際には新しい客を入れない
    if (this.spawn <= 0) this.spawn = this.time >= closing ? 999 : this.spawnCustomer() ? rand(...s.gap) / flow : 2;
    // 客がいない時間が長引きすぎないようにする
    const idle = s.gap[0] * 0.5 / flow;
    if (!this.seats.some(c => c) && this.time < closing && this.spawn > idle) this.spawn = idle;
    for (const id of s.stations) STATIONS[id].update(dt, id === this.cur);
    for (const p of this.pass) p.age += dt;
    const before = this.pass.length;
    this.pass = this.pass.filter(p => p.age < 40);
    if (this.pass.length < before) popText('冷めて廃棄…', 1100, 300, '#ff9a8a', 20);

    this.seats.forEach((c, i) => {
      if (!c) return;
      c.in = Math.min(1, c.in + dt * 2.5);
      if (c.eat > 0) {
        c.eat -= dt;
        if (c.eat <= 0) { if (s.plates) this.dirty += c.items.length; this.seats[i] = null; }
        return;
      }
      c.pat -= dt;
      if (c.pat <= 0) {
        if (s.plates) this.dirty += c.items.filter(x => x.done).length;
        const t = traitOf(c.look);
        this.seats[i] = null; this.hearts--; this.angry++; this.grudge += t.grudge || 0; this.combo = 0;
        popText(t.leave || 'もう帰る！', clamp(seatScreenX(i, this.seats.length), 230, 1050), 170, '#ff5a46', 32); Sound.bad();
        if (t.grudge) popText('悪いうわさが広まった…', clamp(seatScreenX(i, this.seats.length), 230, 1050), 215, '#ffb4a8', 22);
      }
    });
    this.deliver();
    if (!this.rushSaid && this.time > s.time - 25) {
      this.rushSaid = true; popText('ラストスパート！', 640, 330, '#ffe14d', 50); Sound.bell();
    }
    Sound.bgm(dt, this.rushSaid || s.fest);
    if (this.hearts <= 0) this.end('客を怒らせてしまい、早じまいした…');
    // 閉店時刻を過ぎて客がいなくなれば、そこで終了
    else if (this.time >= s.time || (this.time >= closing && !this.seats.some(c => c))) this.end('本日の営業終了！');
  },

  // 一日の精算
  end(msg) {
    const s = this.stage;
    Sound.stopLoops();
    if (this.station().leave) this.station().leave();
    const profit = this.sales - this.cost - s.fee;
    const fameBefore = save.fame, openBefore = LOCATIONS.filter(isOpen).length;
    save.money = Math.max(0, save.money + profit);
    save.fame = Math.max(0, save.fame + Math.floor(this.good / 2) - (this.angry + this.grudge) * 2);
    save.total += this.sales; save.best = Math.max(save.best, this.sales);
    const avg = this.served ? Math.round(this.qsum / this.served) : 0;
    if (avg >= 65 && !this.angry) save.regulars[s.loc] = Math.min(10, (save.regulars[s.loc] || 0) + 1);
    else if (this.angry >= 2) save.regulars[s.loc] = Math.max(0, (save.regulars[s.loc] || 0) - 1);
    const news = [];
    if (!save.shop && LOCATIONS.filter(isOpen).length > openBefore) news.push('評判が広まり、新しい場所に出店できるようになった！');
    const complete = save.shop && MENU_KEYS.every(id => save.owned.includes(id));
    if (!save.meiten && complete && save.fame >= FAME_GOAL) { save.meiten = true; news.push('★ あなたの店が「名店」に認定された！ 夢がかなった！ ★'); }
    this.call.on = false;
    this.result = { msg, profit, avg, fee: s.fee, fame: save.fame - fameBefore, day: save.day, news };
    save.day++;
    save.today = rollToday();
    persist();
    this.scene = 'result';
    if (profit > 0) Sound.good(); else Sound.bad();
  },

  morning() {
    if (!save.shop) {
      if (!isOpen(locOf(this.sel)) || feeOf(locOf(this.sel)) > save.money) this.sel = 'homes';
      this.scene = 'map';
    } else this.scene = 'shopday';
  },

  buy(item) {
    if (save.money < item.price || save.fame < (item.fame || 0) || save.owned.includes(item.id)) return;
    if (item.id === 'shop') { this.sel = 'station'; this.scene = 'site'; return; }
    save.money -= item.price; save.owned.push(item.id); persist(); Sound.coin();
    popText(`${item.name}を手に入れた！`, 640, 90, '#ffe14d', 30);
  },
  buyShop(locId) {
    const item = ITEMS.find(i => i.id === 'shop');
    if (save.money < item.price) return;
    save.money -= item.price; save.shop = locId; save.owned.push('shop', 'wash'); persist();
    Sound.good(); this.scene = 'shopday';
    popText('念願の自分の店だ！', 640, 140, '#ffe14d', 48);
  },
};

