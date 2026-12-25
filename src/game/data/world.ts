import type { Channel, DeviceClass, Seller, Slot, Weather } from '../types';

/* ============================================================
   УЛИЦА. Локации, продавцы, покупатели, атмосфера.
   ============================================================ */

export interface Location {
  id: string;
  name: string;
  sub: string;
  icon: string;
  ap: number;
  /** где именно можно найти thing */
  spots: string[];
  finds: number;
  lots: number;
  /** смещение цены закупки (<1 = дешевле) */
  priceBias: number;
  unlockDay: number;
  unlockRep: number;
  /** палитра сцены для фона */
  scene: [string, string];
  risk: number;
}

export const LOCATIONS: Location[] = [
  {
    id: 'yard',
    name: 'Двор на Панельной',
    sub: 'лавочки, подъезд, детская яма',
    icon: '🏢',
    ap: 1,
    spots: ['скамейка у подъезда', 'под детскими качелями', 'козырёк подъезда', 'лавка у магазина'],
    finds: 1.15,
    lots: 0.35,
    priceBias: 0.86,
    unlockDay: 1,
    unlockRep: 0,
    scene: ['#16233d', '#0a1120'],
    risk: 0.05,
  },
  {
    id: 'bus-stop',
    name: 'Остановка «Кольцевая»',
    sub: 'прохожие, таксисты, урны',
    icon: '🚏',
    ap: 1,
    spots: ['под лавкой остановки', 'урна', 'такси у бордюра', 'павильон шаурмы'],
    finds: 1.25,
    lots: 0.5,
    priceBias: 0.92,
    unlockDay: 1,
    unlockRep: 0,
    scene: ['#1b2444', '#0b1020'],
    risk: 0.1,
  },
  {
    id: 'market',
    name: 'Рынок «Южный»',
    sub: 'барахолка, лотки, торг уместен',
    icon: '🛒',
    ap: 2,
    spots: ['ряд б/у техники', 'лоток «всё по 20»', 'подсобка охраны'],
    finds: 0.55,
    lots: 1.6,
    priceBias: 1.02,
    unlockDay: 1,
    unlockRep: 12,
    scene: ['#241f3a', '#0e0b1c'],
    risk: 0.14,
  },
  {
    id: 'mall',
    name: 'ТРЦ «Сигма», курилка',
    sub: 'толпа, много потерь, цены кусаются',
    icon: '🏬',
    ap: 2,
    spots: ['у курительной комнаты', 'фудкорт', 'паркинг B2', 'туалеты на 2-м этаже'],
    finds: 1.1,
    lots: 1.15,
    priceBias: 1.18,
    unlockDay: 2,
    unlockRep: 25,
    scene: ['#122a3a', '#08161f'],
    risk: 0.2,
  },
  {
    id: 'garage',
    name: 'Гаражи у депо',
    sub: 'серые точки, доноры ящиками',
    icon: '🔧',
    ap: 3,
    spots: ['гараж «Коля-Паяльник»', 'контейнер с металлоломом', 'будка охранника'],
    finds: 0.8,
    lots: 1.9,
    priceBias: 0.72,
    unlockDay: 4,
    unlockRep: 38,
    scene: ['#2a2016', '#100c07'],
    risk: 0.3,
  },
  {
    id: 'depot',
    name: 'Оптовый склад «Три толстяка»',
    sub: 'коробками, но нервотрёпка',
    icon: '📦',
    ap: 3,
    spots: ['паллета с возвратами', 'короб «микс 30 шт»', 'бой'],
    finds: 0.35,
    lots: 2.4,
    priceBias: 0.64,
    unlockDay: 7,
    unlockRep: 55,
    scene: ['#101c2c', '#060b14'],
    risk: 0.4,
  },
];

export const SELLERS: Seller[] = [
  { id: 'dimon', name: 'Димон', avatar: '🧢', honesty: 0.45, temper: 'торгуется' },
  { id: 'lekha', name: 'Лёха-Барахолка', avatar: '🎩', honesty: 0.3, temper: 'наглый' },
  { id: 'maryna', name: 'Марина с панелей', avatar: '🧣', honesty: 0.85, temper: 'спокойный' },
  { id: 'vlad', name: 'Студент Влад', avatar: '🎧', honesty: 0.7, temper: 'спешит' },
  { id: 'kaspar', name: 'Каспер', avatar: '🕶️', honesty: 0.2, temper: 'наглый' },
  { id: 'zoya', name: 'Тётя Зоя', avatar: '👵', honesty: 0.9, temper: 'спокойный' },
  { id: 'den', name: 'Ден-оптовик', avatar: '📦', honesty: 0.55, temper: 'торгуется' },
  { id: 'kolya', name: 'Коля-Паяльник', avatar: '🔥', honesty: 0.65, temper: 'спокойный' },
  { id: 'guram', name: 'Вахтанг', avatar: '🍇', honesty: 0.4, temper: 'торгуется' },
];

export const SELLER_BLURBS = [
  '«почти новый, брат, сам не курил»',
  '«взял в кредит, скинь хотя бы 5»',
  '«работает, просто не знаю как включается»',
  '«отдал бы в хорошие руки»',
  '«два таких, один сгарит»',
  '«цена не обсуждается… ладно, обсуждается»',
  '«короб без чека, но всё живое»',
  '«упал в лужу, потом в снег, потом в карман»',
];

export interface BuyerPersona {
  id: string;
  name: string;
  avatar: string;
  channel: Channel;
  money: number;
  picky: number;
  patience: number;
  lines: string[];
  wantsClass?: DeviceClass;
}

export const BUYERS: BuyerPersona[] = [
  {
    id: 'kostya',
    name: 'Костя-таксист',
    avatar: '🚕',
    channel: 'street',
    money: 1.0,
    picky: 0.4,
    patience: 2,
    lines: ['Мне б чтоб долго жил, я в рейсе', 'Бери наличку, только не ври про батарею'],
    wantsClass: 'disposable',
  },
  {
    id: 'sonya',
    name: 'Соня',
    avatar: '🌸',
    channel: 'friends',
    money: 0.85,
    picky: 0.65,
    patience: 3,
    lines: ['Хочу маленький, чтоб в косметичку', 'Ты же не подделку мне сунешь?'],
    wantsClass: 'pod',
  },
  {
    id: 'vitya',
    name: 'Витя-качок',
    avatar: '💪',
    channel: 'street',
    money: 1.15,
    picky: 0.3,
    patience: 1,
    lines: ['Дай что помощнее, мне по барабану цена', 'Быстрее, я на тренировку'],
    wantsClass: 'mod',
  },
  {
    id: 'artem',
    name: 'Артём-геймер',
    avatar: '🎮',
    channel: 'board',
    money: 1.3,
    picky: 0.8,
    patience: 4,
    lines: ['Нужен с экраном и rgb, прошу', 'Я всё проверю мультиметром, не парься'],
  },
  {
    id: 'grisha',
    name: 'Гриша-дальнобой',
    avatar: '🚛',
    channel: 'street',
    money: 1.2,
    picky: 0.35,
    patience: 1,
    lines: ['Мне два, и чтоб в кабине не воняло', 'Чек не надо, деньги есть'],
    wantsClass: 'disposable',
  },
  {
    id: 'olga',
    name: 'Оля из офиса',
    avatar: '☕',
    channel: 'regular',
    money: 1.1,
    picky: 0.7,
    patience: 3,
    lines: ['Только чистый, я же в люди выхожу', 'Мой прошлый сдох через день, ты помнишь?'],
    wantsClass: 'pod',
  },
  {
    id: 'timur',
    name: 'Тимур с района',
    avatar: '🐺',
    channel: 'street',
    money: 1.05,
    picky: 0.55,
    patience: 2,
    lines: ['Слышал, ты хорошо чинишь. Не подведи', 'Если вернусь с браком — сам понимаешь'],
  },
  {
    id: 'maks',
    name: 'Макс-коллекционер',
    avatar: '🎓',
    channel: 'regular',
    money: 1.7,
    picky: 0.9,
    patience: 5,
    lines: ['Ищу снятое с производства, плачу', 'Главное — оригинал, а не китайская подделка'],
  },
  {
    id: 'liza',
    name: 'Лиза из 9Б',
    avatar: '🎒',
    channel: 'friends',
    money: 0.6,
    picky: 0.25,
    patience: 1,
    lines: ['Дешевле 20 нет, но мне и так сойдёт', 'Только никому не говори'],
    wantsClass: 'disposable',
  },
  {
    id: 'oleg',
    name: 'Олег-электрик',
    avatar: '🔌',
    channel: 'board',
    money: 1.25,
    picky: 0.85,
    patience: 3,
    lines: ['Мне плату живую, остальное сам переделаю', 'Покажи прозвонку, потом поговорим'],
  },
];

export const CHANNEL_LABEL: Record<Channel, string> = {
  friends: 'Знакомые',
  street: 'Улица',
  board: 'Барахолка (объявление)',
  regular: 'Постоянные клиенты',
};

export const CHANNEL_INFO: Record<Channel, { icon: string; speed: number; price: number; risk: number; desc: string }> = {
  friends: { icon: '🤝', speed: 1.6, price: 0.78, risk: 0.35, desc: 'Быстро, но платят мало и рассказывают всем' },
  street: { icon: '🚶', speed: 1.2, price: 1.0, risk: 0.6, desc: 'Классика: встречаются тут и сейчас, придирчивы' },
  board: { icon: '📱', speed: 0.7, price: 1.22, risk: 0.8, desc: 'Объявление висит, торгуются наглые типы' },
  regular: { icon: '💎', speed: 0.9, price: 1.45, risk: 1.25, desc: 'Особые запросы, щедрая оплата, но цена за провал высокая' },
};

export const SLOT_LABEL = ['Утро', 'День', 'Вечер', 'Ночь'] as const;
export const SLOT_ICON = ['🌅', '☀️', '🌆', '🌙'] as const;

/** сколько действий в слоте и что происходит с городом */
export const SLOT_CONFIG: { ap: number; finds: number; buyers: number; price: number }[] = [
  { ap: 4, finds: 1.1, buyers: 0.8, price: 0.95 },
  { ap: 5, finds: 0.9, buyers: 1.0, price: 1.0 },
  { ap: 4, finds: 1.25, buyers: 1.35, price: 1.1 },
  { ap: 3, finds: 0.6, buyers: 0.6, price: 1.05 },
];

export const WEATHER_INFO: Record<Weather, { label: string; icon: string; finds: number; price: number; rain: number }> = {
  clear: { label: 'Ясно', icon: '☀️', finds: 1.0, price: 1.0, rain: 0 },
  cloudy: { label: 'Пасмурно', icon: '⛅', finds: 1.05, price: 0.98, rain: 0 },
  rain: { label: 'Дождь', icon: '🌧️', finds: 0.75, price: 1.08, rain: 1 },
  fog: { label: 'Туман', icon: '🌫️', finds: 1.2, price: 1.02, rain: 0.15 },
  neon: { label: 'Неон и толпа', icon: '🌃', finds: 1.3, price: 1.15, rain: 0 },
};

export const RAIN_WEATHERS: Weather[] = ['rain', 'fog'];

export const SEASONS = ['Весна', 'Лето', 'Осень', 'Зима'];
/** спрос по классам по сезонам: зимой берут поды и одноразки чаще */
export const SEASON_DEMAND: Record<number, Record<DeviceClass, number>> = [
  { disposable: 1.0, pod: 1.05, mod: 1.0 },
  { disposable: 1.12, pod: 0.95, mod: 0.9 },
  { disposable: 1.0, pod: 1.08, mod: 1.05 },
  { disposable: 0.95, pod: 1.18, mod: 1.15 },
];

/** сезон меняется каждые N дней */
export const SEASON_LENGTH = 8;
