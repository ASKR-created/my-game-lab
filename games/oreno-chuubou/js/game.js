'use strict';
// 経営の進行 (屋台 → 店舗)、営業、画面の切り替え

const LOCATIONS = [
  { id: 'homes',   name: '住宅街',     pos: [-6.5, 6.5],  fee: 0,    fame: 0,  gap: [12, 15], patience: 80, price: 0.9, like: { ramen: 1.3 }, flow: [0.8, 0.9, 1.3], desc: '場所代なし。のんびりした客が多いが値段は安め。' },
  { id: 'park',    name: 'ひだまり公園', pos: [6.5, 6.5],    fee: 500,  fame: 0,  gap: [11, 14], patience: 95, price: 1.0, like: { salad: 2, beer: 1.3 }, flow: [1.1, 1.4, 0.5], desc: '客は気長。散歩帰りに軽いものとビール。' },
  { id: 'station', name: '駅前',       pos: [0, 0],    fee: 2000, fame: 0,  gap: [7, 9],   patience: 55, price: 1.1, like: { ramen: 1.3, beer: 1.3 }, flow: [1.15, 0.65, 1.2], desc: '人通りが多い。客はせっかち。雨でも客足が落ちない。' },
  { id: 'office',  name: 'オフィス街', pos: [-6.5, 0], fee: 1500, fame: 10, gap: [8, 10],  patience: 60, price: 1.15, like: { ramen: 2, karaage: 1.5, rice: 1.5, beer: 0.5 }, flow: [1.5, 0.6, 0.9], desc: '昼飯どきの勤め人。麺と飯ものがよく出る。' },
  { id: 'shrine',  name: '神社の参道', pos: [6.5, -6.5],   fee: 2500, fame: 15, gap: [13, 16], patience: 75, price: 1.0, like: { karaage: 1.8 }, flow: [0.95, 1.25, 0.8], desc: 'ふだんは静か。祭りの日は大混雑で値段も上がる。' },
  { id: 'neon',    name: '繁華街',     pos: [0, -6.5],  fee: 3500, fame: 25, gap: [8, 10],  patience: 65, price: 1.35, like: { beer: 2.5, karaage: 1.5, burger: 1.5 }, flow: [0.5, 0.85, 1.65], desc: '羽振りのいい酔客。ビールとつまみが飛ぶように出る。' },
];

// 特殊マップ (出張屋台)。ticket の道具を持っていると行ける。indoor は天気の影響を受けない
const SPECIALS = [
  { id: 'space', name: '宇宙船',   ticket: 'pass_space',  indoor: true,  fee: 8000, gap: [9, 11],  patience: 90,  price: 1.8,  flow: [1, 1, 1],       like: { rice: 1.5, ramen: 1.3 }, desc: '値段は高い。出張費も高い', who: '宇宙人・宇宙飛行士・博士' },
  { id: 'lab',   name: '研究所',   ticket: 'pass_lab',    indoor: true,  fee: 2000, gap: [10, 12], patience: 85,  price: 1.2,  flow: [1.1, 0.9, 1],   like: { ramen: 1.5, rice: 1.5 }, desc: '研究者と受験生が集まる', who: '研究員・博士・がり勉' },
  { id: 'edo',   name: '江戸',     ticket: 'timemachine', indoor: false, fee: 3000, gap: [8, 10],  patience: 70,  price: 1.3,  flow: [1.2, 1, 0.8],   like: { ramen: 2, beer: 1.2 },   desc: '町人でにぎわう。麺が人気', who: '侍・忍者・商人・芸者' },
  { id: 'jomon', name: '縄文時代', ticket: 'timemachine', indoor: false, fee: 1000, gap: [11, 13], patience: 80,  price: 0.9,  flow: [1.2, 1.1, 0.7], like: { karaage: 2, burger: 3 }, desc: '肉が大人気。値段は安い', who: '原始人・調査の博士' },
  { id: 'heian', name: '平安京',   ticket: 'timemachine', indoor: false, fee: 3000, gap: [12, 14], patience: 100, price: 1.5,  flow: [0.9, 1.2, 0.9], like: { salad: 2 },              desc: '雅な客は気長で高く払う', who: '平安貴族・陰陽師・巫女' },
  { id: 'ship',  name: '船',       ticket: 'pass_ship',   indoor: false, fee: 2500, gap: [9, 11],  patience: 70,  price: 1.25, flow: [1, 0.9, 1.2],   like: { beer: 3 },               desc: '船乗りはビールが大好き', who: '船長・船員・海賊' },
];
for (const l of SPECIALS) l.special = true;
const locOf = id => LOCATIONS.find(l => l.id === id) || SPECIALS.find(l => l.id === id);
// その場所で営業に影響する天気
const weatherAt = l => l.indoor ? 'sunny' : save.today.weather;

// 場所ごとによく来る客 (客の番号。名前は TRAITS と README を参照)。ほかの客もたまに来る
const FOLK = {
  homes:   [1, 2, 3, 4, 6, 7, 8, 11, 14, 31, 41, 43, 45],                // 家族、お年寄り、子ども
  park:    [1, 2, 3, 4, 8, 14, 27, 31, 35, 36, 38, 43, 51],              // 散歩の人と大道芸
  station: [0, 1, 4, 5, 12, 13, 18, 19, 32, 33, 37, 43, 44, 45, 53],     // 通勤通学と旅の人
  office:  [0, 5, 26, 27, 28, 30, 31, 32, 33, 34, 48],                   // 勤め人と研究者
  shrine:  [3, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 39, 40, 41, 46], // 時代を超えた参拝客
  neon:    [9, 10, 11, 12, 13, 17, 25, 29, 30, 36, 37, 42, 47, 48, 50, 52], // 夜の街の客
  // 特殊マップは、ここに書いた客だけが来る
  space:   [26, 27, 28, 37, 47, 48, 53],
  lab:     [5, 26, 27, 28, 37, 40, 42, 44, 45],
  edo:     [14, 15, 16, 17, 18, 19, 20, 23, 24, 25, 41, 46],
  jomon:   [14, 26, 27, 37, 38, 40],
  heian:   [14, 15, 19, 21, 22, 25, 39, 41],
  ship:    [1, 5, 13, 19, 40, 47, 49, 50, 51, 52],
};
const FOLK_WEIGHT = 6;   // よく来る客は、ほかの客の何倍出やすいか

// 出現条件とレア度。書いていない客はレア度1で、いつでも来る
//   rare: 1～4 (大きいほど出にくい)  slots: 時間帯 (0昼 1午後 2夜)  weather: その日の天気
//   item: この道具を持っていると現れる  only: 町ではこの場所にだけ現れる
const SPAWN = {
  8:  { slots: [0, 1] },
  9:  { rare: 2 }, 10: { rare: 2 }, 15: { rare: 2 }, 16: { rare: 2 }, 17: { rare: 2 }, 18: { rare: 2 },
  20: { rare: 2, slots: [2] }, 21: { rare: 2 }, 23: { rare: 3 }, 24: { rare: 3 }, 25: { rare: 2 },
  29: { slots: [1, 2] },
  35: { rare: 2, weather: ['sunny', 'hot', 'cold'] }, 36: { rare: 2 },
  37: { rare: 3 }, 38: { rare: 3 }, 39: { rare: 3 },
  40: { rare: 3, slots: [2], item: 'senko' },
  41: { rare: 3, slots: [2], weather: ['rain'] },
  42: { rare: 2, slots: [2], weather: ['rain', 'cold'] },
  43: { slots: [1, 2] },
  44: { rare: 2 }, 45: { rare: 2 }, 46: { rare: 2 },
  47: { rare: 4, item: 'goldsign' },
  48: { rare: 3, item: 'maneki' },
  49: { rare: 3, only: ['park', 'station'] },
  50: { rare: 4, item: 'treasure', only: ['park', 'neon'] },
  51: { only: ['park', 'station', 'neon'] },
  52: { rare: 2, slots: [2], item: 'treasure', only: ['neon'] },
  53: { rare: 3, only: ['station'] },
};
const RARE_WEIGHT = [0, 1, 0.5, 0.2, 0.08];
const rareOf = i => (SPAWN[i] && SPAWN[i].rare) || 1;

// ctx = { loc, slot, weather, owned } のときに、客 i が来られるか
function canCome(i, ctx) {
  const r = SPAWN[i] || {}, special = locOf(ctx.loc).special;
  if (special ? !FOLK[ctx.loc].includes(i) : r.only && !r.only.includes(ctx.loc)) return false;
  return (!r.slots || r.slots.includes(ctx.slot)) && (!r.weather || r.weather.includes(ctx.weather)) && (!r.item || ctx.owned.includes(r.item));
}
// 出やすさ。特殊マップでは、珍しい客にも会いやすい
function lookWeight(i, loc) {
  const w = RARE_WEIGHT[rareOf(i)];
  return locOf(loc).special ? Math.sqrt(w) : w * (FOLK[loc].includes(i) ? FOLK_WEIGHT : 1);
}

// flow は時間帯ごとの客足の倍率 [昼, 午後, 夜]
const WEATHERS = {
  sunny: { name: '晴れ', note: 'いつも通りの客足', like: {}, flow: [1, 1, 1] },
  hot:   { name: '猛暑', note: 'ビール・サラダが人気。昼は減り夜に増える', like: { beer: 2.2, salad: 1.6, ramen: 0.5 }, flow: [0.85, 0.75, 1.25] },
  cold:  { name: '寒波', note: 'ラーメンが人気。夜は客が減る', like: { ramen: 2.2, rice: 1.3, beer: 0.4 }, flow: [1, 0.95, 0.8] },
  rain:  { name: '雨',   note: '客足が鈍る（駅前は平気）', like: { ramen: 1.3 }, flow: [0.74, 0.74, 0.74] },
};

// 時間帯: 営業時間を3つに分ける
const SLOTS = ['昼', '午後', '夜'];
const FEST_FLOW = [0.8, 1.1, 1.3];

// その場所・天気の、時間帯ごとの客足の倍率
function crowdFlow(l, weather, fest) {
  const dry = l.id === 'station' && weather === 'rain';   // 駅前は雨でも客足が落ちない
  return SLOTS.map((_, k) => (fest ? FEST_FLOW : l.flow)[k] * (dry ? 1 : WEATHERS[weather].flow[k]));
}
// 来客見込みを 1～5 の段階にする (1分あたりに来る組数から)
function crowdLevels(l, weather, fest) {
  const gap = fest ? 7 : (l.gap[0] + l.gap[1]) / 2;
  return crowdFlow(l, weather, fest).map(f => clamp(Math.round(60 / gap * f / 2.2), 1, 5));
}
const slotAtTime = (time, total) => clamp(Math.floor(time / total * 3), 0, 2);

const ORDER = ['beer', 'cut', 'boil', 'fry', 'grill', 'wok', 'wash'];
const MENU_KEYS = ['beer', 'salad', 'boil', 'fry', 'grill', 'wok'];   // 名店に必要なメニュー

// 個性の強い客 (客の番号ごと)。書いていない項目は、ふつうの客と同じ
//   wait: 待てる時間の倍率  pay: 支払いの倍率  like: 注文の好み (0 は頼まない)
//   pass: 満足する点数 (ふつうは70)。届かないと支払いが3割減る
//   items: 一度に頼む品数  grudge: 怒って帰ったときに追加で下がる評判 (x2)
//   hello: 来店のせりふ  good / bad: 料理を受け取ったとき  leave: 怒って帰るとき
const TRAITS = {
  6:  { name: '頑固婆',     hint: '気長・しぶちん・味にうるさい', wait: 1.35, pay: 0.85, pass: 75, like: { salad: 2.5, ramen: 1.3, burger: 0.3 },
    hello: '早くしておくれ', good: 'まあまあだね', bad: 'こんなの料理かい！', leave: '二度と来ないよ！' },
  7:  { name: '頑固爺',     hint: '味にうるさい・酒好き', wait: 0.9, pay: 1.15, pass: 80, like: { beer: 2.5, ramen: 1.5, burger: 0.3 },
    hello: 'うまいのを頼むぞ', good: '……うむ！', bad: '修業が足りん！', leave: 'もういらん！' },
  8:  { name: 'クソガキ',   hint: 'せっかち・小づかい払い・酒は飲まない', wait: 0.65, pay: 0.7, like: { beer: 0, karaage: 3, burger: 2.5, rice: 1.8, salad: 0.2 },
    hello: 'はやくはやくー！', good: 'うめー！', bad: 'まずーい！', leave: 'おっそーい！' },
  9:  { name: '成金男',     hint: '金払いがいい・せっかち', wait: 0.75, pay: 1.8, like: { beer: 1.8, burger: 2 },
    hello: '金ならあるぞ！', good: 'つりはいらん！', bad: '金をドブに捨てた', leave: '待たせるな！' },
  10: { name: '金ぴか女',   hint: '金払いがいい・野菜好き', wait: 0.85, pay: 1.6, like: { salad: 3, beer: 1.2, ramen: 0.6 },
    hello: 'おすすめは何かしら', good: 'あら、素敵！', bad: '期待はずれね', leave: 'ありえないわ！' },
  11: { name: 'ザマス婦人', hint: '味にうるさい・せっかち・評判を広める', wait: 0.75, pay: 1.35, pass: 80, grudge: 1, like: { salad: 2.5, ramen: 0.5, beer: 0.4 },
    hello: '急ぐザマス', good: '結構ザマス！', bad: 'ひどいザマス！', leave: '言いふらすザマス！' },
  12: { name: 'ヤンキー',   hint: '短気・怒らせると悪い評判', wait: 0.65, pay: 1, grudge: 2, like: { ramen: 2.5, karaage: 1.8, salad: 0.3 },
    hello: 'おう、早くしろや', good: 'やるじゃねえか', bad: 'なめてんのか', leave: 'ふざけんなコラ！' },
  13: { name: 'リュック男', hint: '大食い(必ず2品)・気長', wait: 1.25, pay: 1, items: 2, like: { ramen: 2, rice: 2, karaage: 2, salad: 0.4 },
    hello: 'おなかペコペコ…', good: 'おいしいっす！', bad: 'うーん、微妙…', leave: '帰るっす…' },
  14: { name: '百姓', hint: '気長・野菜と米', wait: 1.3, pay: 0.8, like: { salad: 3, rice: 2.5 },
    hello: 'ハラ減っただ', good: 'うんめえ！', bad: 'まずいだ', leave: '田んぼさ帰る' },
  15: { name: '侍', hint: '礼儀正しいが味にきびしい', wait: 1, pay: 1, pass: 75, like: { beer: 1.5, ramen: 1.5 },
    hello: 'たのもう', good: 'かたじけない', bad: '無礼者！', leave: 'もはやこれまで' },
  16: { name: '忍者', hint: 'とてもせっかち', wait: 0.6, pay: 1, like: { rice: 2, salad: 1.5 },
    hello: '……注文', good: '……見事', bad: '……不覚', leave: 'ドロン！' },
  17: { name: 'くのいち', hint: 'せっかち・野菜好き', wait: 0.75, pay: 1.1, like: { salad: 2.5, ramen: 0.6 },
    hello: '急ぎで頼むわ', good: 'お見事ね', bad: '毒かしら？', leave: '消えるわね' },
  18: { name: '力士', hint: '大食い(必ず2品)', wait: 1.1, pay: 1.1, items: 2, like: { ramen: 2, rice: 2, burger: 2, salad: 0.3 },
    hello: 'ごっつあんです', good: 'ごっつあん！', bad: '物足りんです', leave: 'のこった…' },
  19: { name: '商人', hint: '気長・値切り屋', wait: 1.2, pay: 0.85, like: { rice: 1.5 },
    hello: 'まけてんか', good: 'ええ仕事や', bad: '勘定合わんわ', leave: '商売あがったりや' },
  20: { name: '落ち武者', hint: '気長・金がない・たたる', wait: 1.3, pay: 0.7, grudge: 1, like: { beer: 2, ramen: 1.5 },
    hello: '何か食わせ…', good: '生き返る…', bad: 'うらめしや…', leave: 'たたるぞ…' },
  21: { name: '陰陽師', hint: '味にうるさい・呪う', wait: 1, pay: 1.15, pass: 75, grudge: 1, like: { salad: 2 },
    hello: 'よい相じゃ', good: '吉と出た', bad: '凶じゃ', leave: '呪うておく' },
  22: { name: '巫女', hint: '気長・酒はあまり', wait: 1.15, pay: 1, like: { salad: 2, beer: 0.2 },
    hello: 'お願いします', good: 'ありがたや', bad: 'お祓いしますね', leave: 'また今度に…' },
  23: { name: '殿様', hint: '大金払い・味にうるさい', wait: 0.8, pay: 1.8, pass: 80, like: { burger: 1.5, karaage: 1.5 },
    hello: 'よきにはからえ', good: '天晴れじゃ', bad: '打ち首じゃ', leave: '余は帰るぞ' },
  24: { name: '将軍', hint: '大金払い・怒ると大ごと', wait: 0.75, pay: 1.7, grudge: 2, like: { beer: 2, burger: 1.5 },
    hello: '余に出せ', good: '褒めてつかわす', bad: '切腹せい', leave: '出陣じゃ！' },
  25: { name: '芸者', hint: '金払いがいい', wait: 1, pay: 1.4, like: { salad: 1.5, beer: 1.5 },
    hello: 'おおきに', good: 'よろしおすなあ', bad: 'いけずやわ', leave: 'ほな、さいなら' },
  26: { name: '研究員', hint: 'やや せっかち', wait: 0.9, pay: 1, like: { rice: 1.5 },
    hello: '手早く栄養を', good: 'データ通り', bad: '失敗作です', leave: '実験に戻ります' },
  27: { name: '博士', hint: '気長・味を調べる', wait: 1.3, pay: 1.2, pass: 75, like: { ramen: 1.5, rice: 1.5 },
    hello: 'ふむ、実食じゃ', good: '大発見じゃ！', bad: '理論が崩れた', leave: '研究が先じゃ' },
  28: { name: 'エリート社員', hint: '超せっかち・金払いがいい', wait: 0.65, pay: 1.35, pass: 75, like: { salad: 1.8, burger: 1.5, beer: 0.5 },
    hello: '時間がない', good: '合格だ', bad: '論外だな', leave: '次の予定が' },
  29: { name: '酔っ払い', hint: 'ビールばかり', wait: 1.15, pay: 1, like: { beer: 6, salad: 0.3 },
    hello: 'もう一杯〜', good: 'ヒック、うまい', bad: 'なんだこりゃ〜', leave: '帰るぞぉ〜' },
  30: { name: '部長', hint: 'せっかち・怒ると広まる', wait: 0.85, pay: 1.2, grudge: 1, like: { beer: 2.5 },
    hello: 'とりあえず生', good: '君、いいね', bad: '話にならん', leave: '査定に響くぞ' },
  31: { name: '窓際族', hint: 'とても気長・安上がり', wait: 1.5, pay: 0.8, like: { beer: 1.5, ramen: 1.5 },
    hello: 'ひまでねえ', good: 'しみるねえ', bad: 'まあ慣れてる', leave: '席に戻るか' },
  32: { name: '平社員', hint: 'こづかい制', wait: 1, pay: 0.9, like: { ramen: 2.5 },
    hello: 'すみません…', good: '最高っす！', bad: '大丈夫です…', leave: '昼休み終わる！' },
  33: { name: 'OL', hint: '野菜好き', wait: 1, pay: 1, like: { salad: 2.5, ramen: 0.7 },
    hello: '今日はヘルシー', good: 'おいし〜い', bad: 'えー…', leave: 'もう時間ない' },
  34: { name: 'お局', hint: 'せっかち・味にうるさい・怒ると広まる', wait: 0.7, pay: 1.1, pass: 80, grudge: 1, like: { salad: 2 },
    hello: 'まだかしら？', good: 'まあ合格ね', bad: 'なってないわ', leave: '覚えてなさい' },
  35: { name: 'ピエロ', hint: 'ふつう', wait: 1, pay: 1, like: { karaage: 2, burger: 1.5 },
    hello: 'ハロ〜！', good: 'ワンダフル！', bad: '泣いちゃうよ', leave: 'バイバ〜イ' },
  36: { name: 'マジシャン', hint: '金払いがいい', wait: 1, pay: 1.25, like: { beer: 1.5 },
    hello: 'タネも仕掛けも', good: 'ブラボー！', bad: '消してしまおう', leave: 'では消えます' },
  37: { name: '宇宙人', hint: '大金払い・揚げ物と麺', wait: 1, pay: 1.5, like: { karaage: 2.5, ramen: 2 },
    hello: 'ワレワレハ', good: 'ウマイ チキュウ', bad: 'リカイフノウ', leave: 'ホシニ カエル' },
  38: { name: '原始人', hint: 'せっかち・肉が好き', wait: 0.7, pay: 0.7, like: { burger: 3, karaage: 3, salad: 0.2 },
    hello: 'ウホ！ メシ', good: 'ウホウホ！', bad: 'ウガー！', leave: 'ウガガー！' },
  39: { name: '平安貴族', hint: 'とても気長・金払いがいい', wait: 1.4, pay: 1.3, like: { salad: 1.5 },
    hello: 'おじゃる', good: '雅でおじゃる', bad: 'いとわろし', leave: '帰るでおじゃる' },
  40: { name: '骸骨', hint: '気長・酒好き', wait: 1.3, pay: 1, like: { beer: 3 },
    hello: '骨まで空腹…', good: '骨身にしみる', bad: '骨折り損だ', leave: '化けて出るぞ' },
  41: { name: '幽霊', hint: 'とても気長・たたる', wait: 1.4, pay: 1.2, grudge: 1, like: { salad: 2 },
    hello: 'うらめしや…', good: '成仏しそう…', bad: 'うらめしい…', leave: 'たたってやる' },
  42: { name: 'ゾンビ', hint: '必ず2品・肉好き', wait: 1.2, pay: 0.8, items: 2, like: { burger: 3, karaage: 2, salad: 0.2 },
    hello: 'ウゥ…ニク…', good: 'ウマ…イ…', bad: 'マズ…イ…', leave: 'ウガァァ…' },
  43: { name: '女子学生', hint: '酒は飲まない・こづかい', wait: 1, pay: 0.9, like: { beer: 0, salad: 2 },
    hello: 'おなかすいた〜', good: 'ばえる〜！', bad: 'ないわー', leave: '塾あるんで' },
  44: { name: 'がり勉', hint: '味にこだわる・酒は飲まない', wait: 1.2, pay: 0.9, pass: 75, like: { beer: 0, rice: 2, ramen: 1.5 },
    hello: '勉強の合間に', good: '計算どおり', bad: '非効率です', leave: '時間の無駄だ' },
  45: { name: '浪人生', hint: 'ラーメンの夜食・金欠', wait: 1.1, pay: 0.75, like: { beer: 0, ramen: 3 },
    hello: '夜食を…', good: '今年は受かる！', bad: '落ちた味だ…', leave: '予備校行かなきゃ' },
  46: { name: '浪人', hint: '酒好き・金欠・怒ると怖い', wait: 1, pay: 0.8, grudge: 1, like: { beer: 2.5 },
    hello: 'めしをくれ', good: 'かたじけねえ', bad: 'まずいな', leave: '斬るぞ' },
  47: { name: '石油王', hint: '超大金払い・味にうるさい', wait: 0.9, pay: 2.8, pass: 75, like: { burger: 2 },
    hello: '全部くれたまえ', good: 'ブリリアント！', bad: '残念だよ', leave: '油田に帰る' },
  48: { name: '社長', hint: '大金払い・せっかち', wait: 0.8, pay: 1.8, grudge: 1, like: { beer: 1.5, burger: 1.5 },
    hello: 'よろしく頼むよ', good: '我が社に欲しい', bad: '期待外れだな', leave: '二度と接待せん' },
  49: { name: '船長', hint: '金払いがいい', wait: 1, pay: 1.4, like: { beer: 2, rice: 1.5 },
    hello: 'ヨーソロー！', good: 'いい味じゃ！', bad: 'しけた味じゃ', leave: '出港するぞ！' },
  50: { name: '海賊船長', hint: '大金払い・怒ると大ごと', wait: 0.8, pay: 2.2, grudge: 2, like: { beer: 3, karaage: 1.5 },
    hello: '酒をよこせ！', good: 'お宝の味だ！', bad: '海に沈めるぞ', leave: '覚えてやがれ！' },
  51: { name: '船員', hint: '酒好き', wait: 1, pay: 0.9, like: { beer: 2.5, ramen: 1.5 },
    hello: 'ハラペコだぜ', good: 'うまいっす！', bad: '船酔いかな', leave: '船に戻るぜ' },
  52: { name: '海賊船員', hint: '短気・酒好き', wait: 0.75, pay: 1, grudge: 1, like: { beer: 3, karaage: 2 },
    hello: 'ヒャッハー！', good: 'ごきげんだぜ！', bad: 'ふざけんな！', leave: '船長に言うぞ' },
  53: { name: '宇宙飛行士', hint: '大金払い・麺が恋しい', wait: 1, pay: 1.6, like: { ramen: 2 },
    hello: '地球の味を！', good: '宇宙一だ！', bad: '宇宙食以下だ', leave: '帰還します' },
};
const traitOf = look => TRAITS[look] || {};

// その客の好みをかけた、注文されやすさ。頼める物がなくなるときは元のまま
function tasteMenu(menu, like) {
  if (!like) return menu;
  const m = Object.fromEntries(Object.entries(menu).map(([k, v]) => [k, v * (like[k] === undefined ? 1 : like[k])]));
  return Object.values(m).some(v => v > 0) ? m : menu;
}

// 商店で買えるもの
const ITEMS = [
  { id: 'salad',   name: 'キャベツの仕入れ', price: 3000,  desc: '千切りサラダを出せる',       dish: 'salad' },
  { id: 'fry',     name: '揚げ鍋',           price: 6000,  desc: '唐揚げを出せる',             dish: 'karaage' },
  { id: 'noren',   name: '特製のれん',       price: 4000,  desc: '客足が15%増える' },
  { id: 'seat',    name: '長いす（屋台）',   price: 5000,  desc: '屋台の席が2→3になる',       stallOnly: true },
  { id: 'soup',    name: '秘伝のスープ',     price: 9000,  desc: 'ラーメンが2割高く売れる' },
  { id: 'shop',    name: '店舗を構える',     price: 40000, desc: '4席・皿洗い場つき。値段も1割増' },
  { id: 'grill',   name: '業務用の鉄板',     price: 15000, desc: 'ハンバーグを出せる',         dish: 'burger', shopOnly: true },
  { id: 'wok',     name: '中華コンロ',       price: 18000, desc: 'チャーハンを出せる',         dish: 'rice', shopOnly: true },
  { id: 'server',  name: 'ビールサーバー',   price: 18000, desc: '瓶が生ビールになり2割高く売れる', dish: 'beer', shopOnly: true },
  { id: 'plates',  name: '食器の買い足し',   price: 5000,  desc: 'きれいな皿が4枚増える',     shopOnly: true },
  // お守り (特別な客を呼ぶ) と切符 (特殊マップへ行く)
  { id: 'senko',       name: 'お線香',         price: 2000,  desc: '夜の客に骸骨が加わる',         tab: 'lure', mark: '守' },
  { id: 'pass_ship',   name: '乗船券',         price: 5000,  desc: '特殊マップ「船」へ行ける',     tab: 'lure', mark: '券' },
  { id: 'maneki',      name: '招き猫',         price: 8000,  desc: '社長が来るようになる',         tab: 'lure', mark: '守' },
  { id: 'pass_lab',    name: '研究所の入館証', price: 8000,  desc: '特殊マップ「研究所」へ行ける', tab: 'lure', mark: '券', fame: 10 },
  { id: 'treasure',    name: '宝の地図',       price: 12000, desc: '海賊が来るようになる',         tab: 'lure', mark: '守' },
  { id: 'timemachine', name: 'タイムマシン',   price: 25000, desc: '江戸・縄文・平安京へ行ける',   tab: 'lure', mark: '券', fame: 20 },
  { id: 'goldsign',    name: '金の看板',       price: 30000, desc: '石油王が来るようになる',       tab: 'lure', mark: '守' },
  { id: 'pass_space',  name: '宇宙船の招待状', price: 35000, desc: '特殊マップ「宇宙船」へ行ける', tab: 'lure', mark: '券', fame: 35 },
];
const FAME_GOAL = 80;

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
