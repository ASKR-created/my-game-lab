'use strict';
// 場所・客・天気・道具などの定義データ (旧 game.js の前半)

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

