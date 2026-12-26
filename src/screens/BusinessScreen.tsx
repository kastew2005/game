import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGame, type GameStore } from '../game/store';
import { model, MODELS, RARITY_COLOR, RARITY_LABEL } from '../game/data/devices';
import { useUi } from '../ui/uiStore';
import { Sheet } from '../components/Sheet';
import { haptic } from '../fx/haptics';
import { SUPPLIES } from '../game/data/meta';

type BusinessSave = {
  version: 1;
  createdAt: number;
  level: number;
  lastIncomeDay: number;
  pendingIncome?: number;
  completed: string[];
  trust: Record<string, number>;
  lastTalkDay: Record<string, number>;
  relationshipRewards?: string[];
  collectionRewards?: string[];
  rooms?: string[];
  receptionLastDay?: number;
  labLastDay?: number;
  showroomUntilDay?: number;
  brand?: { name: string; productClass: 'disposable' | 'pod' | 'mod'; stage: number; lastIncomeDay: number; modelName?: string; shellColor?: string; finish?: 'matte' | 'gloss'; quality?: 'standard' | 'premium'; stock?: number; sold?: number; marketingUntilDay?: number; orders?: BrandOrder[]; lastOrderDay?: number };
};

type BrandOrder = { id: string; day: number; customer: string; quantity: number; unitPrice: number; status: 'new' | 'delivered' };

type AuctionRecord = {
  id: string;
  lotId: string;
  startBid: number;
  currentBid: number;
  leader: string;
  bids: number;
  endsAt: number;
  status: 'active' | 'won' | 'lost' | 'cancelled';
  resultText?: string;
};

const AUCTION_KEY = 'perekup:auctions:v1';
const NPC_BIDDERS = ['Димон', 'Лёха-Барахолка', 'Каспер', 'Марина'];
function readAuctions(createdAt: number): AuctionRecord[] {
  try {
    const raw = localStorage.getItem(AUCTION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: number; createdAt?: number; auctions?: AuctionRecord[] };
    if (parsed.version === 1 && parsed.createdAt === createdAt && Array.isArray(parsed.auctions)) return parsed.auctions;
  } catch { /* повреждённый аукционный сейв не затрагивает основной прогресс */ }
  return [];
}

const SAVE_KEY = 'perekup:business:v1';
const UPGRADES = [
  { title: 'Стол у знакомого', cost: 100, income: 8, desc: 'Небольшой уголок для первых заказов.' },
  { title: 'Своя мастерская', cost: 250, income: 20, desc: 'Отдельное помещение и поток постоянных клиентов.' },
  { title: 'Магазин у остановки', cost: 500, income: 45, desc: 'Вывеска, витрина и стабильный поток района.' },
];
const WORKSHOP_ROOMS = [
  { id: 'stockroom', title: 'Склад запчастей', icon: '📦', desc: 'Отдельное место для деталей и расходников. Дополнительный доход от порядка на складе.', cost: 180, rep: 10, level: 1, income: 5 },
  { id: 'reception', title: 'Приёмная клиентов', icon: '🛋️', desc: 'Удобная зона ожидания повышает доверие и привлекает больше заказов.', cost: 320, rep: 20, level: 2, income: 8 },
  { id: 'diagnostics', title: 'Диагностическая лаборатория', icon: '🔬', desc: 'Отдельная зона для сложных проверок и платной диагностики.', cost: 550, rep: 35, level: 2, income: 12 },
  { id: 'showroom', title: 'Выставочный зал', icon: '✨', desc: 'Витрины и презентация восстановленной техники для покупателей.', cost: 900, rep: 50, level: 3, income: 18 },
] as const;
const BRAND_STAGES = [
  { title: 'Фирменный стиль', desc: 'Логотип, упаковка и узнаваемый внешний вид.', cost: 80, rep: 20, level: 2 },
  { title: 'Разработка прототипа', desc: 'Первая собственная модель и проверка конструкции.', cost: 160, rep: 25, level: 2 },
  { title: 'Тестовая партия', desc: 'Небольшой выпуск, настройка качества и устранение недочётов.', cost: 280, rep: 35, level: 3 },
  { title: 'Официальный запуск', desc: 'Выход бренда на рынок района и первые постоянные заказы.', cost: 420, rep: 45, level: 3 },
];
const BRAND_CLASS_LABEL = { disposable: 'Компактная серия', pod: 'Pod-системы', mod: 'Премиальные устройства' } as const;
const BRAND_COLORS = [{ name: 'Графит', value: '#77808f' }, { name: 'Ледяной синий', value: '#62b8e8' }, { name: 'Изумруд', value: '#5fd0a8' }, { name: 'Фиолетовый', value: '#ad8bea' }, { name: 'Янтарь', value: '#e8b45d' }, { name: 'Коралловый', value: '#ef8190' }];
const CONTACTS = [
  { id: 'dimon', name: 'Димон', avatar: '🧢', role: 'Перекупщик', specialty: 'Редкие лоты и выгодный торг', chapters: ['Слышь, если увидишь нормальный лот — маякни. Я тоже буду держать тебя в курсе.', 'Есть пара знакомых на рынке. Могу подсказать, у кого не стоит брать кота в мешке.', 'Давай работать по-честному: я нахожу варианты, ты проверяешь состояние. Оба в плюсе.', 'Считай, ты теперь свой. Если всплывёт интересный экземпляр — первым узнаешь.'] },
  { id: 'marina', name: 'Марина', avatar: '🧣', role: 'Постоянная клиентка', specialty: 'Постоянные заказы и рекомендации', chapters: ['Мне нравится, что ты не пропадаешь. Будут хорошие варианты — сначала напиши мне.', 'Подруга тоже ищет надёжного мастера. Я могу вас познакомить.', 'Я уже советую тебя знакомым. Главное — не обещай того, чего не можешь сделать.', 'У меня к тебе доверие. Давай договоримся: сначала обсуждаем состояние и цену, потом сделка.'] },
  { id: 'kolya', name: 'Коля-Паяльник', avatar: '🔥', role: 'Мастер', specialty: 'Мастерская и ремонтные советы', chapters: ['Руки набьёшь — приходи. Подскажу, где раздобыть инструмент и детали.', 'Вижу, стараешься. Покажу, как организовать рабочее место без лишних трат.', 'Есть у меня запас полезных расходников. Своим иногда отдаю по знакомству.', 'Теперь могу доверить тебе сложные заказы. Только сначала всё проверяй и не спеши.'] },
];
const COLLECTION_REWARDS = [
  { id: 'collection-4', count: 4, money: 35, rep: 1, title: 'Первые экземпляры' },
  { id: 'collection-8', count: 8, money: 70, rep: 2, title: 'Уже коллекционер' },
  { id: 'collection-12', count: 12, money: 120, rep: 3, title: 'Знаток моделей' },
  { id: 'collection-all', count: MODELS.length, money: 250, rep: 6, title: 'Легенда коллекции' },
];
const QUESTS = [
  { id: 'first-sale', title: 'Первый клиент', desc: 'Продай хотя бы один предмет.', goal: (s: any) => s.stats.sold >= 1, reward: 35, rep: 2, progress: (s: any) => Math.min(1, s.stats.sold) },
  { id: 'repair-hand', title: 'Руки мастера', desc: 'Заверши хотя бы один ремонт.', goal: (s: any) => s.stats.repaired >= 1, reward: 45, rep: 3, progress: (s: any) => Math.min(1, s.stats.repaired) },
  { id: 'finder', title: 'Глаз-алмаз', desc: 'Найди три устройства.', goal: (s: any) => s.stats.found >= 3, reward: 30, rep: 2, progress: (s: any) => Math.min(3, s.stats.found) / 3 },
  { id: 'known-face', title: 'Своего знают', desc: 'Подними репутацию до 25.', goal: (s: any) => s.rep >= 25, reward: 55, rep: 4, progress: (s: any) => Math.min(1, s.rep / 25) },
];
const freshSave = (createdAt: number, day: number): BusinessSave => ({
  version: 1, createdAt, level: 0, lastIncomeDay: day, completed: [], trust: {}, lastTalkDay: {},
});

function readSave(createdAt: number, day: number): BusinessSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BusinessSave;
      if (parsed.version === 1 && parsed.createdAt === createdAt) return parsed;
    }
  } catch { /* повреждённый дополнительный сейв не трогает основной */ }
  return freshSave(createdAt, day);
}

function Section({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return <section className="mt-4"><div className="mb-2 flex items-center gap-2 rounded-xl border border-white/[.06] bg-white/[.025] px-3 py-2.5"><span className="text-base">{icon}</span><h3 className="text-[13px] font-black tracking-wide">{title}</h3><span className="hairline flex-1" /></div>{children}</section>;
}

export function BusinessScreen() {
  const day = useGame((s) => s.day);
  const slot = useGame((s) => s.slot);
  const money = useGame((s) => s.money);
  const rep = useGame((s) => s.rep);
  const createdAt = useGame((s) => s.createdAt);
  const stats = useGame((s) => s.stats);
  const collection = useGame((s) => s.collection);
  const lots = useGame((s) => s.lots);
  const supplies = useGame((s) => s.supplies);
  const diagSkill = useGame((s) => s.skills.diag);
  const [save, setSave] = useState<BusinessSave>(() => readSave(createdAt, day));
  const [notice, setNotice] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const adminTapRef = useRef({ count: 0, startedAt: 0 });
  const handleBusinessSecretTap = () => {
    const now = Date.now();
    if (now - adminTapRef.current.startedAt > 3500) adminTapRef.current = { count: 0, startedAt: now };
    adminTapRef.current.count += 1;
    if (adminTapRef.current.count >= 10) {
      adminTapRef.current.count = 0;
      setAdminOpen(true);
      haptic('success');
      useUi.getState().toast({ icon: '🛠️', title: 'Режим администратора', text: 'Секретная панель открыта.', tone: 'gold' });
    }
  };
  const [brandName, setBrandName] = useState(() => readSave(createdAt, day).brand?.name ?? '');
  const [brandClass, setBrandClass] = useState<'disposable' | 'pod' | 'mod'>(() => readSave(createdAt, day).brand?.productClass ?? 'pod');
  const [brandModelName, setBrandModelName] = useState('One');
  const [brandColor, setBrandColor] = useState('#62b8e8');
  const [brandFinish, setBrandFinish] = useState<'matte' | 'gloss'>('matte');
  const [brandQuality, setBrandQuality] = useState<'standard' | 'premium'>('standard');
  const [auctions, setAuctions] = useState<AuctionRecord[]>(() => readAuctions(createdAt));
  const auctionClock = useRef(-1);
  const fulfilledBrandOrders = useRef(new Set<string>());
  const clock = (day - 1) * 4 + slot;
  const roomIncome = WORKSHOP_ROOMS.reduce((total, room) => total + ((save.rooms ?? []).includes(room.id) ? room.income : 0), 0);
  const showroomActive = (save.showroomUntilDay ?? 0) >= day;
  const baseDailyIncome = (UPGRADES[save.level - 1]?.income ?? 0) + roomIncome;
  const dailyBusinessIncome = Math.round(baseDailyIncome * (showroomActive ? 1.25 : 1));
  const pending = Math.max(0, save.pendingIncome ?? Math.max(0, day - save.lastIncomeDay) * baseDailyIncome);
  const next = UPGRADES[save.level];
  const availableLots = lots.filter((lot) => !lot.gone).slice(0, 4);
  const brand = save.brand;
  const brandStage = brand ? BRAND_STAGES[brand.stage] : undefined;
  const brandDailyDemand = brand ? Math.max(1, Math.round(1 + rep / 22 + (brand.marketingUntilDay && brand.marketingUntilDay >= day ? 2 : 0) + (brand.quality === 'premium' ? 1 : 0))) : 0;
  const brandRetailPrice = brand ? Math.round((brand.productClass === 'mod' ? 42 : brand.productClass === 'pod' ? 30 : 18) * (brand.quality === 'premium' ? 1.45 : 1) * (brand.finish === 'gloss' ? 1.05 : 1)) : 0;
  const brandPending = brand ? (brand.orders ?? []).filter((order) => order.status === 'new').reduce((total, order) => total + order.quantity * order.unitPrice, 0) : 0;

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, [save]);

  // Начисляем доход отдельно за каждый прошедший игровой день. Это не даёт
  // новым комнатам и временным акциям задним числом менять уже заработанную выручку.
  useEffect(() => {
    if (save.createdAt !== createdAt || day <= save.lastIncomeDay) return;
    setSave((current) => {
      if (current.createdAt !== createdAt || day <= current.lastIncomeDay) return current;
      const elapsedDays = day - current.lastIncomeDay;
      const currentRoomIncome = WORKSHOP_ROOMS.reduce(
        (total, room) => total + ((current.rooms ?? []).includes(room.id) ? room.income : 0), 0,
      );
      const currentBaseIncome = (UPGRADES[current.level - 1]?.income ?? 0) + currentRoomIncome;
      // Для старых сохранений сохраняем накопленную базовую выручку без
      // ретроактивного применения рекламного бонуса.
      const accrued = current.pendingIncome == null
        ? elapsedDays * currentBaseIncome
        : Array.from({ length: elapsedDays }, (_, index) => {
            const incomeDay = current.lastIncomeDay + index + 1;
            return Math.round(currentBaseIncome * ((current.showroomUntilDay ?? 0) >= incomeDay ? 1.25 : 1));
          }).reduce((total, amount) => total + amount, 0);
      return {
        ...current,
        lastIncomeDay: day,
        pendingIncome: Math.max(0, (current.pendingIncome ?? 0) + accrued),
      };
    });
  }, [createdAt, day, save.createdAt, save.lastIncomeDay]);

  useEffect(() => {
    if (!brand) return;
    setBrandModelName(brand.modelName ?? 'One');
    setBrandColor(brand.shellColor ?? '#62b8e8');
    setBrandFinish(brand.finish ?? 'matte');
    setBrandQuality(brand.quality ?? 'standard');
  }, [brand?.name, brand?.modelName, brand?.shellColor, brand?.finish, brand?.quality]);

  useEffect(() => {
    if (save.createdAt !== createdAt) {
      setSave(freshSave(createdAt, day));
      setBrandName('');
      setBrandClass('pod');
      setBrandModelName('One');
      setBrandColor('#62b8e8');
      setBrandFinish('matte');
      setBrandQuality('standard');
    }
  }, [createdAt, day, save.createdAt]);

  useEffect(() => {
    localStorage.setItem(AUCTION_KEY, JSON.stringify({ version: 1, createdAt, auctions }));
  }, [createdAt, auctions]);

  useEffect(() => {
    if (save.createdAt !== createdAt) setAuctions([]);
  }, [createdAt, save.createdAt]);

  useEffect(() => {
    if (!brand || brand.stage < 4 || day <= (brand.lastOrderDay ?? day)) return;
    setSave((current) => {
      if (!current.brand || current.brand.stage < 4) return current;
      const currentBrand = current.brand;
      const orders = [...(currentBrand.orders ?? [])];
      const names = ['Артём', 'Вика', 'Максим', 'Саша', 'Илья', 'Даша', 'Егор', 'Лера'];
      const firstDay = Math.max((currentBrand.lastOrderDay ?? day - 1) + 1, day - 6);
      for (let orderDay = firstDay; orderDay <= day; orderDay++) {
        const dailyCount = Math.min(5, brandDailyDemand);
        for (let index = 0; index < dailyCount; index++) {
          const id = 'brand-' + orderDay + '-' + index;
          if (orders.some((order) => order.id === id)) continue;
          const quantity = 1 + ((orderDay + index) % 3);
          const unitPrice = Math.max(1, Math.round(brandRetailPrice * (index === 2 ? 0.94 : 1)));
          orders.push({ id, day: orderDay, customer: names[(orderDay * 3 + index) % names.length], quantity, unitPrice, status: 'new' });
        }
      }
      return { ...current, brand: { ...currentBrand, orders: orders.slice(-30), lastOrderDay: day } };
    });
  }, [day, brand?.stage, brand?.lastOrderDay, rep, brandRetailPrice]);

  useEffect(() => {
    if (auctionClock.current === clock) return;
    auctionClock.current = clock;
    let changed = false;
    const nextAuctions = auctions.map((auction) => {
      if (auction.status !== 'active') return auction;
      const state = useGame.getState();
      const lot = state.lots.find((item) => item.id === auction.lotId);
      if (!lot || lot.gone) {
        changed = true;
        return { ...auction, status: 'cancelled' as const, resultText: 'Лот исчез с барахолки. Торги отменены.' };
      }
      if (clock >= auction.endsAt) {
        changed = true;
        if (auction.leader === 'Ты') {
          if (state.money < auction.currentBid || state.inventory.length >= state.capacity()) {
            return { ...auction, status: 'cancelled' as const, resultText: state.money < auction.currentBid ? 'Торги завершены, но денег на оплату уже не хватает. Лот остался у продавца.' : 'Торги завершены, но инвентарь заполнен. Лот остался у продавца.' };
          }
          state.buyLot(auction.lotId, auction.currentBid);
          return { ...auction, status: 'won' as const, resultText: `Ты выиграл торги за ${Math.round(auction.currentBid)} Br.` };
        }
        useGame.setState((current) => ({ lots: current.lots.map((item) => item.id === auction.lotId ? { ...item, gone: true } : item) }));
        return { ...auction, status: 'lost' as const, resultText: `Лот забрал участник «${auction.leader}» за ${Math.round(auction.currentBid)} Br.` };
      }
      if (Math.random() < 0.42) {
        const candidates = NPC_BIDDERS.filter((name) => name !== auction.leader);
        const bidder = candidates[Math.floor(Math.random() * candidates.length)] ?? 'Участник района';
        const increment = Math.max(3, Math.ceil(auction.currentBid * (0.05 + Math.random() * 0.08)));
        changed = true;
        return { ...auction, currentBid: auction.currentBid + increment, leader: bidder, bids: auction.bids + 1 };
      }
      return auction;
    });
    if (changed) setAuctions(nextAuctions);
  }, [clock]);

  const quests = useMemo(() => QUESTS.map((q) => ({
    ...q, done: q.goal({ stats, rep }), progressValue: q.progress({ stats, rep }),
  })), [stats, rep]);

  const spend = (amount: number) => {
    const state = useGame.getState();
    if (state.money < amount) {
      useUi.getState().toast({ icon: '💸', title: 'Не хватает денег', text: `Нужно ещё ${Math.ceil(amount - state.money)} Br.`, tone: 'bad' });
      return false;
    }
    useGame.setState((s) => ({ money: Math.round((s.money - amount) * 10) / 10, stats: { ...s.stats, spent: s.stats.spent + amount } }));
    return true;
  };

  const createBrand = () => {
    const name = brandName.trim().replace(/\s+/g, ' ');
    if (save.level < 2 || rep < 20 || name.length < 3 || name.length > 20) return;
    setSave((s) => ({ ...s, brand: { name, productClass: brandClass, stage: 0, lastIncomeDay: day, modelName: 'One', shellColor: '#62b8e8', finish: 'matte', quality: 'standard', stock: 0, sold: 0, marketingUntilDay: 0 } }));
    useUi.getState().toast({ icon: '✨', title: 'Идея собственного бренда', text: `«${name}» теперь в разработке.`, tone: 'good' });
  };

  const developBrand = () => {
    if (!brand || !brandStage || save.level < brandStage.level || rep < brandStage.rep || !spend(brandStage.cost)) return;
    const nextStage = brand.stage + 1;
    setSave((s) => ({ ...s, brand: s.brand ? { ...s.brand, stage: nextStage, lastIncomeDay: day } : undefined }));
    useUi.getState().toast({ icon: nextStage === 4 ? '🚀' : '🧪', title: nextStage === 4 ? 'Бренд запущен!' : 'Этап разработки завершён', text: nextStage === 4 ? `«${brand.name}» вышел на рынок района.` : brandStage.title + ' — готово.', tone: 'good' });
  };

  const fulfillBrandOrder = (orderId: string) => {
    const order = brand?.orders?.find((item) => item.id === orderId && item.status === 'new');
    if (!brand || !order || fulfilledBrandOrders.current.has(orderId) || (brand.stock ?? 0) < order.quantity) return;
    fulfilledBrandOrders.current.add(orderId);
    const revenue = order.quantity * order.unitPrice;
    setSave((s) => ({ ...s, brand: s.brand ? { ...s.brand, stock: Math.max(0, (s.brand.stock ?? 0) - order.quantity), sold: (s.brand.sold ?? 0) + order.quantity, orders: (s.brand.orders ?? []).map((item) => item.id === orderId ? { ...item, status: 'delivered' } : item) } : undefined }));
    useGame.setState((s) => ({ money: s.money + revenue, stats: { ...s.stats, earned: s.stats.earned + revenue } }));
    useUi.getState().toast({ icon: '📦', title: 'Заказ доставлен', text: order.customer + ' · ' + order.quantity + ' шт. · +' + revenue + ' Br.', tone: 'good' });
  };

  const produceBrandBatch = () => {
    if (!brand || brand.stage < 3) return;
    const batchCost = brand.quality === 'premium' ? 130 : 80;
    if (!spend(batchCost)) return;
    setSave((s) => ({ ...s, brand: s.brand ? { ...s.brand, stock: (s.brand.stock ?? 0) + 10 } : undefined }));
    useUi.getState().toast({ icon: '📦', title: 'Партия готова', text: 'На склад поступило 10 устройств. Себестоимость: ' + batchCost + ' Br.', tone: 'good' });
  };

  const promoteBrand = () => {
    if (!brand || brand.stage < 4 || (brand.marketingUntilDay ?? 0) >= day || !spend(60)) return;
    setSave((s) => ({ ...s, brand: s.brand ? { ...s.brand, marketingUntilDay: day + 3 } : undefined }));
    useUi.getState().toast({ icon: '📣', title: 'Реклама запущена', text: 'Три игровых дня спрос будет выше.', tone: 'good' });
  };

  const saveBrandDesign = () => {
    if (!brand || brand.stage < 2) return;
    setSave((s) => ({ ...s, brand: s.brand ? { ...s.brand, modelName: brandModelName.trim().slice(0, 16) || 'One', shellColor: brandColor, finish: brandFinish, quality: brandQuality } : undefined }));
    useUi.getState().toast({ icon: '🎨', title: 'Дизайн обновлён', text: 'Модель ' + brand.name + ' ' + (brandModelName.trim() || 'One') + ' сохранена.', tone: 'good' });
  };

  const purchaseRoom = (roomId: string) => {
    const room = WORKSHOP_ROOMS.find((item) => item.id === roomId);
    if (!room || (save.rooms ?? []).includes(roomId)) return;
    if (save.level < room.level || rep < room.rep) {
      useUi.getState().toast({ icon: '🔒', title: 'Помещение пока закрыто', text: `Нужен уровень бизнеса ${room.level} и репутация ${room.rep}★.`, tone: 'bad' });
      return;
    }
    if (!spend(room.cost)) return;
    setSave((current) => ({
      ...current,
      rooms: [...(current.rooms ?? []), roomId],
      lastIncomeDay: day,
      pendingIncome: current.pendingIncome ?? pending,
    }));
    useUi.getState().toast({ icon: room.icon, title: 'Новое помещение открыто', text: `${room.title}: +${room.income} Br за игровой день.`, tone: 'good' });
    haptic('success');
  };

  const restockFromWarehouse = (supplyId: string) => {
    if (!(save.rooms ?? []).includes('stockroom')) return;
    const item = SUPPLIES.find((supply) => supply.id === supplyId);
    if (!item) return;
    useGame.getState().buySupply(supplyId, 3);
  };

  const runReceptionCampaign = () => {
    if (!(save.rooms ?? []).includes('reception') || save.receptionLastDay === day) return;
    if (!spend(35)) return;
    useGame.setState((s) => ({ rep: Math.min(100, s.rep + 2) }));
    setSave((s) => ({ ...s, receptionLastDay: day }));
    useUi.getState().toast({ icon: '🛋️', title: 'Клиенты довольны', text: 'Рекомендации сработали: +2 репутации.', tone: 'good' });
    haptic('success');
  };

  const trainDiagnostics = () => {
    if (!(save.rooms ?? []).includes('diagnostics') || save.labLastDay === day || diagSkill >= 6) return;
    const cost = 70 + diagSkill * 25;
    if (!spend(cost)) return;
    useGame.setState((s) => ({ skills: { ...s.skills, diag: Math.min(6, s.skills.diag + 1) } }));
    setSave((s) => ({ ...s, labLastDay: day }));
    useUi.getState().toast({ icon: '🔬', title: 'Калибровка завершена', text: `Навык диагностики повышен до ${Math.min(6, diagSkill + 1)} уровня.`, tone: 'good' });
    haptic('success');
  };

  const launchShowroomCampaign = () => {
    if (!(save.rooms ?? []).includes('showroom') || showroomActive || !spend(75)) return;
    setSave((s) => ({
      ...s,
      showroomUntilDay: day + 3,
      lastIncomeDay: day,
      pendingIncome: s.pendingIncome ?? pending,
    }));
    useUi.getState().toast({ icon: '✨', title: 'Витрина привлекает покупателей', text: 'Доход бизнеса увеличен на 25% на 3 игровых дня.', tone: 'good' });
    haptic('success');
  };

  const upgrade = () => {
    if (!next || !spend(next.cost)) return;
    setSave((s) => ({ ...s, level: s.level + 1, lastIncomeDay: day, pendingIncome: s.pendingIncome ?? pending }));
    useUi.getState().toast({ icon: '🏪', title: 'Бизнес расширен', text: next.title + ' теперь твой.', tone: 'good' });
  };

  const collectIncome = () => {
    if (pending <= 0) return;
    useGame.setState((s) => ({ money: s.money + pending, stats: { ...s.stats, earned: s.stats.earned + pending } }));
    setSave((s) => ({ ...s, lastIncomeDay: day, pendingIncome: 0 }));
    useUi.getState().toast({ icon: '💰', title: 'Выручка получена', text: `+${pending} Br от бизнеса.`, tone: 'good' });
  };

  const claimCollectionReward = (id: string) => {
    const reward = COLLECTION_REWARDS.find((item) => item.id === id);
    if (!reward || save.collectionRewards?.includes(id) || collection.length < reward.count) return;
    useGame.setState((s) => ({
      money: s.money + reward.money,
      rep: Math.min(100, s.rep + reward.rep),
      stats: { ...s.stats, earned: s.stats.earned + reward.money },
    }));
    setSave((s) => ({ ...s, collectionRewards: [...(s.collectionRewards ?? []), id] }));
    useUi.getState().toast({ icon: '🏆', title: 'Награда коллекционера', text: `+${reward.money} Br и +${reward.rep} репутации.`, tone: 'gold' });
  };

  const claimQuest = (id: string, reward: number, repReward: number) => {
    if (save.completed.includes(id)) return;
    const quest = quests.find((q) => q.id === id);
    if (!quest?.done) return;
    useGame.setState((s) => ({ money: s.money + reward, rep: Math.min(100, s.rep + repReward), stats: { ...s.stats, earned: s.stats.earned + reward } }));
    setSave((s) => ({ ...s, completed: [...s.completed, id] }));
    useUi.getState().toast({ icon: '🏅', title: 'Задание выполнено', text: `+${reward} Br и +${repReward} репутации.`, tone: 'good' });
  };

  const talk = (id: string) => {
    if (save.lastTalkDay[id] === day) return;
    const person = CONTACTS.find((p) => p.id === id);
    const nextTrust = Math.min(10, (save.trust[id] ?? 0) + 1);
    const milestone = nextTrust >= 3 && nextTrust % 3 === 0 ? `${id}-${nextTrust}` : null;
    const rewardTaken = milestone ? (save.relationshipRewards ?? []).includes(milestone) : false;
    const reward = milestone && !rewardTaken ? 20 + nextTrust * 3 : 0;
    setSave((s) => ({ ...s, trust: { ...s.trust, [id]: nextTrust }, lastTalkDay: { ...s.lastTalkDay, [id]: day }, relationshipRewards: reward && milestone ? [...(s.relationshipRewards ?? []), milestone] : (s.relationshipRewards ?? []) }));
    setNotice(person?.chapters[Math.min(3, Math.floor((nextTrust - 1) / 3))] ?? 'На связи.');
    if (reward) useGame.setState((s) => ({ money: s.money + reward, stats: { ...s.stats, earned: s.stats.earned + reward } }));
    useUi.getState().toast({ icon: '💬', title: nextTrust % 3 === 0 ? 'Новый уровень знакомства' : 'Контакт укреплён', text: reward ? `Доверие выросло. За полезное знакомство: +${reward} Br.` : 'Знакомство становится полезнее.', tone: 'info' });
  };

  const bid = (lot: (typeof availableLots)[number], ratio: number) => {
    const offer = Math.max(1, Math.floor(lot.ask * ratio));
    const result = useGame.getState().haggleLot(lot.id, offer);
    setNotice(result.text);
  };

  return (
    <div className="scroll-y h-full px-3 pb-[112px] pt-2">
      <div onClick={handleBusinessSecretTap} className="screen-hero business-hero business-grid relative overflow-hidden rounded-[26px] p-4 select-none">
        <div className="absolute -right-3 -top-5 text-[100px] opacity-[.10]">🏪</div>
        <div className="relative">
          <div className="flex items-center justify-between"><span className="chip border-emerald-200/15 text-emerald-200">РАЗВИТИЕ · СВОЙ БИЗНЕС</span><span className="text-[11px] opacity-60">ДЕНЬ {day}</span></div>
          <h2 className="mt-3 text-[24px] font-black tracking-tight">Своё дело</h2>
          <p className="mt-1 max-w-[270px] text-[12px] leading-relaxed opacity-70">Начни с небольшого рабочего места, развивай мастерскую и создай собственный бренд.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-black/25 p-2"><div className="text-[9px] uppercase opacity-55">Касса</div><div className="mt-1 font-mono text-[16px] font-black">{Math.round(money)} Br</div></div>
            <div className="rounded-2xl bg-black/25 p-2"><div className="text-[9px] uppercase opacity-55">Репутация</div><div className="mt-1 font-mono text-[16px] font-black">{Math.round(rep)}★</div></div>
            <div className="rounded-2xl bg-black/25 p-2"><div className="text-[9px] uppercase opacity-55">Коллекция</div><div className="mt-1 font-mono text-[16px] font-black">{collection.length}/16</div></div>
          </div>
        </div>
      </div>

      <Section title="Мастерская и рост" icon="🏗️">
        <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-3">
          <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-300/10 text-2xl">{save.level ? '🏪' : '🧰'}</div><div className="min-w-0 flex-1"><div className="font-extrabold">{save.level ? UPGRADES[save.level - 1].title : 'Работаешь на выезде'}</div><div className="text-[11px] opacity-60">{save.level ? `Доход: ${UPGRADES[save.level - 1].income} Br за игровой день` : 'Пока нет своего помещения'}</div></div><span className="chip">{save.level}/3</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-300 transition-all" style={{ width: `${save.level / 3 * 100}%` }} /></div>
          {pending > 0 && <button onClick={collectIncome} className="mt-3 w-full rounded-xl bg-emerald-300 py-3 text-[12px] font-black text-slate-950">Забрать выручку · +{pending} Br</button>}
          {next ? <button onClick={upgrade} disabled={money < next.cost} className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3 text-left disabled:opacity-40"><span><span className="block text-[12px] font-black">Открыть: {next.title}</span><span className="block text-[10px] opacity-55">{next.desc}</span></span><span className="font-mono text-[13px] font-black text-amber">{next.cost} Br</span></button> : <div className="mt-3 rounded-xl bg-emerald-300/10 p-3 text-center text-[12px] font-bold text-emerald-200">Максимальный уровень бизнеса открыт</div>}
        </div>
      </Section>

      <Section title="Расширение помещений" icon="🧱">
        <div className="grid grid-cols-1 gap-2">
          {WORKSHOP_ROOMS.map((room) => {
            const owned = (save.rooms ?? []).includes(room.id);
            const unlocked = save.level >= room.level && rep >= room.rep;
            const artTone = room.id === 'stockroom' ? 'from-amber-400/15 via-orange-950/25' : room.id === 'reception' ? 'from-sky-400/15 via-blue-950/25' : room.id === 'diagnostics' ? 'from-cyan-300/15 via-indigo-950/25' : 'from-violet-300/15 via-fuchsia-950/25';
            return <div key={room.id} className={`business-card relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br ${artTone} to-slate-950/95 p-3 ${owned ? 'border-emerald-300/25' : ''}`}>
              <div className="pointer-events-none absolute -right-2 -top-4 text-[88px] opacity-[.07]">{room.icon}</div>
              <div className="relative flex items-start gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-black/20 text-2xl shadow-inner">{room.icon}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><div className="text-[12px] font-black">{room.title}</div>{owned && <span className="chip border-emerald-300/20 text-emerald-200">Открыто</span>}</div>
                <p className="mt-1 text-[10px] leading-relaxed text-white/55">{room.desc}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]"><span className="text-emerald-200">+{room.income} Br / день</span><span className="text-white/40">Бизнес ур. {room.level} · {room.rep}★</span></div>
              </div>
              {!owned && <button onClick={() => purchaseRoom(room.id)} disabled={!unlocked || money < room.cost} className="shrink-0 rounded-xl border border-white/10 bg-white/[.06] px-3 py-2 text-[10px] font-black text-amber-100 disabled:opacity-35">{unlocked ? `${room.cost} Br` : 'Закрыто'}</button>}
              </div>
              {owned && room.id === 'stockroom' && <div className="relative mt-3 rounded-xl border border-amber-200/10 bg-black/20 p-2.5"><div className="mb-2 text-[10px] font-black uppercase tracking-wider text-amber-100/70">Быстрая закупка · по 3 шт.</div><div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{SUPPLIES.filter((item) => item.id !== 'liquid').map((item) => <button key={item.id} onClick={() => restockFromWarehouse(item.id)} disabled={money < item.price * 3} className="flex items-center justify-between gap-1 rounded-lg border border-white/10 bg-white/[.04] px-2 py-2 text-left text-[9px] disabled:opacity-35"><span>{item.icon} {item.label.split(' ')[0]} <span className="text-white/40">×{supplies[item.id] ?? 0}</span></span><b className="whitespace-nowrap text-amber-100">{item.price * 3} Br</b></button>)}</div></div>}
              {owned && room.id === 'reception' && <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-sky-200/10 bg-black/20 p-2.5"><div className="text-[10px] text-sky-100/70">Рекомендации клиентов · +2★</div><button onClick={runReceptionCampaign} disabled={save.receptionLastDay === day || money < 35} className="rounded-lg bg-sky-200/15 px-3 py-2 text-[10px] font-black text-sky-100 disabled:opacity-35">{save.receptionLastDay === day ? 'Сегодня готово' : 'Запустить · 35 Br'}</button></div>}
              {owned && room.id === 'diagnostics' && <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-cyan-200/10 bg-black/20 p-2.5"><div className="text-[10px] text-cyan-100/70">Навык диагностики · {diagSkill}/6</div><button onClick={trainDiagnostics} disabled={save.labLastDay === day || diagSkill >= 6 || money < 70 + diagSkill * 25} className="rounded-lg bg-cyan-200/15 px-3 py-2 text-[10px] font-black text-cyan-100 disabled:opacity-35">{diagSkill >= 6 ? 'Максимум' : save.labLastDay === day ? 'Сегодня готово' : `Калибровка · ${70 + diagSkill * 25} Br`}</button></div>}
              {owned && room.id === 'showroom' && <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-violet-200/10 bg-black/20 p-2.5"><div className="text-[10px] text-violet-100/70">{showroomActive ? `Реклама активна до дня ${save.showroomUntilDay}` : 'Продвижение витрины · +25% дохода'}</div><button onClick={launchShowroomCampaign} disabled={showroomActive || money < 75} className="rounded-lg bg-violet-200/15 px-3 py-2 text-[10px] font-black text-violet-100 disabled:opacity-35">{showroomActive ? 'Активно' : 'Реклама · 75 Br'}</button></div>}
            </div>;
          })}
        </div>
        <div className="mt-2 rounded-xl border border-emerald-300/10 bg-emerald-300/[.05] p-3 text-[10px] text-emerald-100/75">Дополнительный доход помещений: <b>+{roomIncome} Br</b> за игровой день. {showroomActive && <span className="font-bold text-violet-200">С рекламой: +25% к доходу.</span>} Выручка забирается общей кнопкой выше.</div>
      </Section>

      <Section title="Собственный бренд" icon="🏷️">
        <div className="relative overflow-hidden rounded-[22px] border border-violet-300/15 bg-gradient-to-br from-violet-950/45 via-slate-900 to-slate-950 p-3.5 shadow-[0_18px_38px_-26px_rgba(139,92,246,.55)]">
          <div className="pointer-events-none absolute -right-7 -top-8 h-32 w-32 rounded-full bg-violet-400/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between gap-2"><span className="text-[9px] font-black uppercase tracking-[.2em] text-violet-200/65">От мастерской к производителю</span><span className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[9px] font-bold">{brand ? `${brand.stage}/4 этапа` : 'Пока не создан'}</span></div>
            {save.level < 2 ? <div className="mt-3 rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[13px] font-extrabold">Сначала нужна своя мастерская</div><p className="mt-1 text-[10.5px] leading-relaxed text-white/55">Открой уровень «Своя мастерская», чтобы появилось место для разработки собственной линейки. Сейчас: {save.level}/2.</p></div> : !brand ? <>
              <div className="mt-3 text-[15px] font-black">Запусти собственную марку</div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-white/60">Придумай название и выбери направление. Для старта нужны мастерская и 20★ репутации.</p>
              <label className="mt-3 block text-[9px] font-bold uppercase tracking-wider text-white/45">Название бренда · 3–20 символов</label>
              <input value={brandName} maxLength={20} onChange={(e) => setBrandName(e.target.value)} placeholder="Например, NORTH LAB" className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-[13px] font-bold text-white outline-none focus:border-violet-300/50" />
              <label className="mt-3 block text-[9px] font-bold uppercase tracking-wider text-white/45">Первая линейка</label>
              <select value={brandClass} onChange={(e) => setBrandClass(e.target.value as typeof brandClass)} className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-[12px] font-bold text-white"><option value="disposable">Компактная серия</option><option value="pod">Pod-системы</option><option value="mod">Премиальные устройства</option></select>
              <div className="mt-3 flex items-center justify-between text-[10px] text-white/55"><span>Требование: 20★ репутации</span><span>{Math.round(rep)}/20★</span></div>
              <button disabled={rep < 20 || brandName.trim().length < 3} onClick={createBrand} className="mt-3 w-full rounded-xl bg-gradient-to-r from-violet-300 to-sky-300 py-3 text-[11px] font-black text-slate-950 disabled:opacity-30">Создать бренд · бесплатно</button>
            </> : <>
              <div className="mt-3 flex items-center gap-3">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-violet-200/20 bg-violet-300/10 text-3xl">🏷️</div>
                <div className="min-w-0 flex-1"><div className="truncate text-[20px] font-black tracking-tight">{brand.name}</div><div className="mt-0.5 text-[10px] text-violet-100/60">{BRAND_CLASS_LABEL[brand.productClass]} · собственная марка</div></div>
                <span className="text-[10px] font-black text-emerald-200">{brand.stage >= 4 ? 'В ПРОДАЖЕ' : 'В РАЗРАБОТКЕ'}</span>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-1.5">{BRAND_STAGES.map((stage, index) => <div key={stage.title} className={`h-1.5 rounded-full ${brand.stage > index ? 'bg-violet-300' : 'bg-white/10'}`} />)}</div>
              {brand.stage >= 2 && <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                <div className="text-[11px] font-black">🎨 Конструктор первой модели</div>
                <div className="mt-3 flex items-center gap-3"><div className="grid h-16 w-16 place-items-center rounded-2xl border border-white/10" style={{ background: 'linear-gradient(145deg, ' + (brand.shellColor ?? '#62b8e8') + '55, #101827)' }}><div className="h-10 w-5 rounded-lg border border-white/30" style={{ background: brand.shellColor ?? '#62b8e8' }} /></div><div><div className="text-[13px] font-black">{brand.name} {brand.modelName ?? 'One'}</div><div className="text-[9px] text-white/50">{brand.finish === 'gloss' ? 'Глянец' : 'Матовый'} · {brand.quality === 'premium' ? 'Премиум' : 'Стандарт'}</div><div className="text-[10px] text-emerald-200">Цена: {brandRetailPrice} Br</div></div></div>
                <input value={brandModelName} maxLength={16} onChange={(e) => setBrandModelName(e.target.value)} placeholder="Название модели" className="mt-3 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-[12px] text-white" />
                <div className="mt-2 flex flex-wrap gap-2">{BRAND_COLORS.map((color) => <button key={color.value} title={color.name} onClick={() => setBrandColor(color.value)} className={'h-8 w-8 rounded-full border-2 ' + (brandColor === color.value ? 'border-white ring-2 ring-violet-300/50' : 'border-white/15')} style={{ background: color.value }} />)}</div>
                <div className="mt-2 grid grid-cols-2 gap-2"><select value={brandFinish} onChange={(e) => setBrandFinish(e.target.value as typeof brandFinish)} className="rounded-lg bg-slate-950 p-2 text-[10px] text-white"><option value="matte">Матовый</option><option value="gloss">Глянцевый</option></select><select value={brandQuality} onChange={(e) => setBrandQuality(e.target.value as typeof brandQuality)} className="rounded-lg bg-slate-950 p-2 text-[10px] text-white"><option value="standard">Стандарт</option><option value="premium">Премиум</option></select></div>
                <button onClick={saveBrandDesign} className="mt-3 w-full rounded-xl bg-violet-300/15 py-2.5 text-[10px] font-black text-violet-100">Сохранить дизайн</button>
              </div>}
              {brand.stage >= 3 && <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex justify-between text-[11px] font-black"><span>📦 Производство</span><span>Склад: {brand.stock ?? 0} шт.</span></div><p className="mt-1 text-[9px] text-white/50">Партия из 10 устройств. Стандарт — 80 Br, премиум — 130 Br.</p><button onClick={produceBrandBatch} disabled={money < (brand.quality === 'premium' ? 130 : 80)} className="mt-2 w-full rounded-xl bg-sky-300 py-2.5 text-[10px] font-black text-slate-950 disabled:opacity-30">Произвести 10 шт.</button></div>}
              {brand.stage >= 4 && <div className="mt-3 rounded-xl border border-emerald-300/15 bg-emerald-300/5 p-3"><div className="flex justify-between text-[10px]"><span>Продано всего</span><b>{brand.sold ?? 0} шт.</b></div><div className="mt-1 flex justify-between text-[10px]"><span>Спрос за день</span><b>{brandDailyDemand} шт.</b></div><button onClick={promoteBrand} disabled={money < 60 || (brand.marketingUntilDay ?? 0) >= day} className="mt-2 w-full rounded-xl bg-violet-300/10 py-2.5 text-[10px] font-black text-violet-100 disabled:opacity-30">{(brand.marketingUntilDay ?? 0) >= day ? 'Реклама активна до дня ' + brand.marketingUntilDay : 'Реклама · 60 Br / 3 дня'}</button></div>}
              {brand.stage < 4 && brandStage ? <div className="mt-3 rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[12px] font-extrabold">Следующий этап: {brandStage.title}</div><p className="mt-1 text-[10px] leading-relaxed text-white/55">{brandStage.desc}</p><div className="mt-3 grid grid-cols-3 gap-2 text-center"><div className="rounded-lg bg-white/[.04] p-2"><div className="text-[8px] uppercase text-white/40">Стоимость</div><div className="mt-1 text-[12px] font-black text-amber-200">{brandStage.cost} Br</div></div><div className="rounded-lg bg-white/[.04] p-2"><div className="text-[8px] uppercase text-white/40">Репутация</div><div className="mt-1 text-[12px] font-black">{brandStage.rep}★</div></div><div className="rounded-lg bg-white/[.04] p-2"><div className="text-[8px] uppercase text-white/40">Мастерская</div><div className="mt-1 text-[12px] font-black">{brandStage.level}/3</div></div></div><button disabled={money < brandStage.cost || rep < brandStage.rep || save.level < brandStage.level} onClick={developBrand} className="mt-3 w-full rounded-xl bg-gradient-to-r from-violet-300 to-sky-300 py-3 text-[11px] font-black text-slate-950 disabled:opacity-30">Развивать бренд · {brandStage.cost} Br</button></div> : <div className="mt-3 rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-3"><div className="text-[13px] font-black text-emerald-100">🎉 Бренд официально запущен</div><p className="mt-1 text-[10px] text-white/55">Линейка {BRAND_CLASS_LABEL[brand.productClass].toLowerCase()} теперь продаётся в районе. Чем выше репутация, тем больше ежедневный спрос.</p><div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-lg bg-black/15 p-2"><div className="text-[9px] text-white/45">На складе</div><div className="text-[14px] font-black">{brand.stock ?? 0} шт.</div></div><div className="rounded-lg bg-black/15 p-2"><div className="text-[9px] text-white/45">Продажи к сбору</div><div className="text-[14px] font-black text-emerald-200">+{brandPending} Br</div></div></div><div className="mt-3 border-t border-white/10 pt-3"><div className="flex items-center justify-between"><div className="text-[11px] font-black">🏪 Фирменный магазин</div><span className="text-[9px] text-emerald-200">Заказы района</span></div><p className="mt-1 text-[9px] text-white/50">Покупатели оформляют заказы каждый игровой день. Собери нужное количество со склада и доставь заказ, чтобы получить оплату.</p><div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-lg bg-black/20 p-2"><div className="text-[8px] text-white/45">Выполнено заказов</div><div className="text-[14px] font-black">{(brand.orders ?? []).filter((order) => order.status === 'delivered').length}</div></div><div className="rounded-lg bg-black/20 p-2"><div className="text-[8px] text-white/45">Открытые заказы</div><div className="text-[14px] font-black">{(brand.orders ?? []).filter((order) => order.status === 'new').length}</div></div></div><div className="mt-2 grid gap-2">{(brand.orders ?? []).slice().reverse().slice(0, 8).map((order) => <div key={order.id} className="rounded-xl border border-white/8 bg-black/20 p-2.5"><div className="flex items-center justify-between gap-2"><div className="text-[10px] font-extrabold">{order.customer}</div><span className={order.status === 'delivered' ? 'text-[9px] text-emerald-200' : 'text-[9px] text-amber-200'}>{order.status === 'delivered' ? '✓ Доставлен' : 'Новый заказ'}</span></div><div className="mt-1 flex items-center justify-between text-[9px] text-white/55"><span>День {order.day} · {order.quantity} шт. × {order.unitPrice} Br</span><b className="text-white">{order.quantity * order.unitPrice} Br</b></div>{order.status === 'new' && <button disabled={(brand.stock ?? 0) < order.quantity} onClick={() => fulfillBrandOrder(order.id)} className="mt-2 w-full rounded-lg bg-emerald-300 py-2 text-[9px] font-black text-slate-950 disabled:opacity-30">{(brand.stock ?? 0) < order.quantity ? 'Не хватает товара на складе' : 'Собрать и доставить заказ'}</button>}</div>)}{!(brand.orders ?? []).length && <div className="rounded-lg bg-black/20 p-3 text-center text-[9px] text-white/45">Первые заказы появятся после следующего игрового дня.</div>}</div></div></div>}
            </>}
          </div>
        </div>
      </Section>

      <Section title="Доска заданий" icon="📋">
        <div className="grid gap-2">
          {quests.map((q) => {
            const claimed = save.completed.includes(q.id);
            return <div key={q.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-3"><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-[12px] font-extrabold">{q.title}</div><div className="mt-0.5 text-[10.5px] opacity-60">{q.desc}</div></div><span className="chip text-amber">+{q.reward} Br</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber to-emerald-300" style={{ width: `${q.progressValue * 100}%` }} /></div><div className="mt-2 flex items-center justify-between"><span className="text-[10px] opacity-50">{claimed ? 'Награда получена' : q.done ? 'Выполнено' : 'В процессе'}</span><button disabled={!q.done || claimed} onClick={() => claimQuest(q.id, q.reward, q.rep)} className="rounded-lg bg-amber/90 px-3 py-1.5 text-[10px] font-black text-slate-950 disabled:opacity-30">{claimed ? 'Готово' : 'Забрать'}</button></div></div>;
          })}
        </div>
      </Section>

      <Section title="Аукцион района" icon="🔨">
        <p className="mb-2 text-[10.5px] opacity-55">Запускай торги по лотам барахолки. Участники района перебивают ставки по мере смены игровых слотов. Деньги списываются только при победе.</p>
        <div className="grid gap-2">
          {availableLots.filter((lot) => !auctions.some((auction) => auction.lotId === lot.id && auction.status === 'active')).map((lot) => <div key={lot.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] flex items-center gap-3 p-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 text-xl">📦</div><div className="min-w-0 flex-1"><div className="truncate text-[11.5px] font-extrabold">{model(lot.device.modelId).brand} {model(lot.device.modelId).name}</div><div className="text-[10px] opacity-55">{lot.seller.name} · состояние заявлено {lot.claimedCondition}%</div><div className="font-mono text-[12px] font-black text-amber">Старт: {Math.max(1, Math.floor(lot.ask * 0.6))} Br</div></div><button onClick={() => setAuctions((items) => [...items, { id: `auction-${lot.id}-${clock}`, lotId: lot.id, startBid: Math.max(1, Math.floor(lot.ask * 0.6)), currentBid: Math.max(1, Math.floor(lot.ask * 0.6)), leader: 'Стартовая цена', bids: 0, endsAt: clock + 3, status: 'active' }])} className="rounded-xl bg-gradient-to-r from-sky-300 to-emerald-300 px-3 py-2 text-[10px] font-black text-slate-950">На торги</button></div>)}
          {auctions.filter((auction) => auction.status === 'active').map((auction) => {
            const lot = lots.find((item) => item.id === auction.lotId);
            const remaining = Math.max(0, auction.endsAt - clock);
            const nextBid = auction.currentBid + Math.max(3, Math.ceil(auction.currentBid * 0.08));
            return <div key={auction.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] overflow-hidden p-3">
              <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-[11.5px] font-extrabold">{lot ? `${model(lot.device.modelId).brand} ${model(lot.device.modelId).name}` : 'Лот района'}</div><div className="mt-0.5 text-[9px] opacity-55">{lot?.seller.name ?? 'Продавец'} · {auction.bids} ставок</div></div><span className="rounded-full border border-amber/20 bg-amber/10 px-2 py-1 text-[9px] font-black text-amber">⏳ {remaining} сл.</span></div>
              <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] opacity-50">Текущая ставка</div><div className="mt-0.5 font-mono text-[17px] font-black text-amber">{Math.round(auction.currentBid)} Br</div></div><div className="rounded-xl bg-white/[.04] p-2"><div className="text-[9px] opacity-50">Лидер торгов</div><div className="mt-1 truncate text-[12px] font-black">{auction.leader}</div></div></div>
              <button disabled={money < nextBid} onClick={() => setAuctions((items) => items.map((item) => item.id === auction.id ? { ...item, currentBid: nextBid, leader: 'Ты', bids: item.bids + 1 } : item))} className="mt-2 w-full rounded-xl border border-sky-300/20 bg-sky-300/10 py-2.5 text-[10px] font-black text-sky-100 disabled:opacity-30">Перебить ставку · {Math.round(nextBid)} Br</button>
              <div className="mt-1 text-center text-[9px] opacity-40">Осталось игровых слотов: {remaining}. Ставка спишется только при победе.</div>
            </div>;
          })}
          {!availableLots.length && !auctions.some((auction) => auction.status === 'active') && <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-4 text-center text-[11px] opacity-60">Пока нет лотов для торгов. Загляни на барахолку или исследуй район.</div>}
        </div>
        {auctions.some((auction) => auction.status !== 'active') && <div className="mt-3"><div className="mb-2 text-[10px] font-black uppercase tracking-wider opacity-50">История торгов</div><div className="grid gap-1.5">{auctions.filter((auction) => auction.status !== 'active').slice(-5).reverse().map((auction) => <div key={auction.id} className="rounded-xl border border-white/5 bg-white/[.025] px-3 py-2 text-[10px]"><div className="font-bold">{auction.status === 'won' ? '🏆 Победа' : auction.status === 'lost' ? '🔨 Перебили' : 'Отмена'}</div><div className="mt-0.5 opacity-60">{auction.resultText}</div></div>)}</div></div>}
      </Section>

      <Section title="Коллекция устройств" icon="💎">
        <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] p-3">
          <div className="flex items-end justify-between"><div><div className="text-[10px] uppercase tracking-wider opacity-50">Каталог моделей</div><div className="mt-1 text-[22px] font-black">{collection.length}<span className="text-[13px] opacity-40">/{MODELS.length}</span></div></div><div className="text-right text-[10px] opacity-55">Собрано уникальных<br/>моделей</div></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-300 via-violet-300 to-amber transition-all" style={{ width: `${Math.min(100, collection.length / MODELS.length * 100)}%` }} /></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {COLLECTION_REWARDS.map((reward) => {
              const claimed = save.collectionRewards?.includes(reward.id) ?? false;
              const ready = collection.length >= reward.count;
              return <div key={reward.id} className="rounded-xl border border-white/8 bg-white/[.025] p-2">
                <div className="text-[10px] font-extrabold">{reward.title}</div>
                <div className="mt-1 text-[9px] opacity-55">{reward.count} моделей · +{reward.money} Br · +{reward.rep}★</div>
                <button disabled={!ready || claimed} onClick={() => claimCollectionReward(reward.id)} className="mt-2 w-full rounded-lg bg-amber/90 py-1.5 text-[9px] font-black text-slate-950 disabled:opacity-30">{claimed ? 'Получено' : ready ? 'Забрать награду' : `Ещё ${reward.count - collection.length}`}</button>
              </div>;
            })}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {MODELS.map((item) => {
            const owned = collection.includes(item.id);
            return <div key={item.id} className={`business-card flex min-w-0 items-center gap-2 p-2 ${owned ? '' : 'opacity-55'}`}>
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: owned ? `${item.color}22` : 'rgba(255,255,255,.04)', border: `1px solid ${owned ? item.color + '55' : 'rgba(255,255,255,.06)'}` }}>{owned ? '📦' : '🔒'}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-[10px] font-extrabold">{owned ? `${item.brand} ${item.name}` : 'Не найдено'}</div><div className="mt-0.5 truncate text-[9px]" style={{ color: RARITY_COLOR[item.rarity] }}>{RARITY_LABEL[item.rarity]}{item.discontinued ? ' · снята' : ''}</div></div>
              {owned && <span className="text-[10px] text-emerald-300">✓</span>}
            </div>;
          })}
        </div>
      </Section>

      <Section title="Знакомые района" icon="🤝">
        <div className="grid gap-2">
          {CONTACTS.map((p) => <div key={p.id} className="relative overflow-hidden rounded-[20px] border border-white/10 bg-gradient-to-br from-slate-900/95 to-slate-950/85 shadow-[0_14px_32px_-24px_rgba(0,0,0,.95)] flex items-center gap-3 p-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-2xl">{p.avatar}</div><div className="min-w-0 flex-1"><div className="text-[12px] font-extrabold">{p.name}</div><div className="text-[10px] opacity-55">{p.role} · доверие {save.trust[p.id] ?? 0}/10</div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-300 to-emerald-300" style={{ width: `${(save.trust[p.id] ?? 0) * 10}%` }} /></div><div className="mt-1 text-[9px] text-sky-200/65">{p.specialty}</div></div><button disabled={save.lastTalkDay[p.id] === day || (save.trust[p.id] ?? 0) >= 10} onClick={() => talk(p.id)} className="rounded-xl border border-white/10 px-3 py-2 text-[10px] font-bold disabled:opacity-30">{(save.trust[p.id] ?? 0) >= 10 ? 'Свой человек' : save.lastTalkDay[p.id] === day ? 'До завтра' : 'Поговорить'}</button></div>)}
        </div>
        <AnimatePresence>{notice && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 rounded-xl border border-sky-300/15 bg-sky-300/5 p-3 text-[11px] leading-relaxed text-sky-100">{notice}</motion.div>}</AnimatePresence>
      </Section>

      <div className="mt-4 rounded-2xl border border-white/5 bg-white/[.025] p-3 text-center text-[9.5px] leading-relaxed opacity-45">Дополнительный прогресс бизнеса хранится отдельно от основного сейва. Старые сохранения, инвентарь и история ремонта не изменяются.</div>
      <AdminPanel open={adminOpen} onClose={() => setAdminOpen(false)} />
    </div>
  );
}


function AdminPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const money = useGame((s) => s.money);
  const rep = useGame((s) => s.rep);
  const day = useGame((s) => s.day);
  const ap = useGame((s) => s.ap);
  const slot = useGame((s) => s.slot);
  const inventory = useGame((s) => s.inventory);
  const stats = useGame((s) => s.stats);
  const skills = useGame((s) => s.skills);
  const [amount, setAmount] = useState('1000');
  const [tab, setTab] = useState<'overview' | 'economy' | 'player' | 'world'>('overview');
  const applyMoney = (mode: 'add' | 'set') => {
    const value = Math.max(0, Math.min(99999999, Number(amount) || 0));
    useGame.setState((s) => ({ money: mode === 'add' ? s.money + value : value }));
    useUi.getState().toast({ icon: '💰', title: 'Экономика обновлена', text: mode === 'add' ? '+' + value.toLocaleString('ru-RU') + ' Br' : 'Баланс: ' + value.toLocaleString('ru-RU') + ' Br', tone: 'good' });
  };
  const action = (title: string, text: string, patch: (state: GameStore) => Partial<GameStore>) => {
    useGame.setState(patch);
    useUi.getState().toast({ icon: '🛠️', title, text, tone: 'good' });
  };
  const tabs = [
    { id: 'overview', label: 'Обзор' }, { id: 'economy', label: 'Экономика' },
    { id: 'player', label: 'Игрок' }, { id: 'world', label: 'Мир' },
  ] as const;
  return (
    <Sheet open={open} onClose={onClose} title="Панель администратора · DEV">
      <div className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/[.07] p-3">
        <div className="flex items-center justify-between"><span className="text-[10px] font-black uppercase tracking-[.18em] text-amber-200">Секретный доступ</span><span className="rounded-full bg-amber-300/10 px-2 py-1 text-[9px] text-amber-100">LOCAL DEV</span></div>
        <p className="mt-1 text-[10px] leading-relaxed text-white/55">Изменения применяются к текущему сохранению и автоматически сохраняются. Кнопки не удаляют прогресс.</p>
      </div>
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-black/25 p-1">
        {tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={'rounded-lg px-1 py-2 text-[9px] font-black ' + (tab === item.id ? 'bg-white/15 text-white' : 'text-white/45')}>{item.label}</button>)}
      </div>
      {tab === 'overview' && <>
        <div className="grid grid-cols-2 gap-2">
          {[
            ['Баланс', Math.round(money).toLocaleString('ru-RU') + ' Br'],
            ['Репутация', Math.round(rep) + ' / 100'],
            ['День / период', day + ' / ' + (slot + 1)],
            ['Очки действий', String(ap)],
            ['Устройства', String(inventory.length)],
            ['Продажи', String(stats.sold)],
            ['Ремонты', String(stats.repaired)],
            ['Доход всего', Math.round(stats.earned).toLocaleString('ru-RU') + ' Br'],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-white/8 bg-white/[.04] p-3"><div className="text-[9px] text-white/45">{label}</div><div className="mt-1 text-[15px] font-black">{value}</div></div>)}
        </div>
        <div className="mt-3 rounded-xl bg-black/20 p-3"><div className="text-[10px] font-black">Навыки</div><div className="mt-2 grid grid-cols-5 gap-1">{Object.entries(skills).map(([key, value]) => <div key={key} className="text-center"><div className="text-[9px] text-white/45">{({diag:'Диаг.',solder:'Пайка',hands:'Руки',trade:'Торг',charm:'Общ.'} as Record<string,string>)[key] ?? key}</div><div className="text-[13px] font-black">{value}</div></div>)}</div></div>
      </>}
      {tab === 'economy' && <>
        <label className="block text-[10px] font-bold text-white/55">Сумма, Br</label>
        <input type="number" min="0" max="99999999" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-[15px] font-black text-white" />
        <div className="mt-2 grid grid-cols-2 gap-2"><button onClick={() => applyMoney('add')} className="rounded-xl bg-emerald-300 py-3 text-[11px] font-black text-slate-950">＋ Добавить деньги</button><button onClick={() => applyMoney('set')} className="rounded-xl border border-white/15 bg-white/5 py-3 text-[11px] font-black">Установить баланс</button></div>
        <div className="mt-3 grid grid-cols-3 gap-2">{[1000,10000,100000].map((n) => <button key={n} onClick={() => { useGame.setState((s) => ({ money: s.money + n })); useUi.getState().toast({icon:'💸',title:'Средства добавлены',text:'+'+n.toLocaleString('ru-RU')+' Br',tone:'good'}); }} className="rounded-lg border border-white/10 bg-white/5 py-2 text-[10px] font-bold">+{n.toLocaleString('ru-RU')}</button>)}</div>
      </>}
      {tab === 'player' && <>
        <div className="rounded-xl bg-black/20 p-3"><div className="text-[10px] text-white/50">Репутация: {Math.round(rep)} / 100</div><input aria-label="Репутация" type="range" min="0" max="100" value={Math.round(rep)} onChange={(e) => useGame.setState((s) => ({ rep: Number(e.target.value) }))} className="mt-2 w-full accent-emerald-300" /></div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => action('Энергия восстановлена', 'Очки действий восполнены.', (s) => ({ ap: 6 }))} className="rounded-xl bg-sky-300 py-3 text-[10px] font-black text-slate-950">⚡ Восстановить AP</button>
          <button onClick={() => action('Навыки улучшены', 'Все навыки установлены на максимум.', (s) => ({ skills: { diag: 5, solder: 5, hands: 5, trade: 5, charm: 5 } }))} className="rounded-xl bg-violet-300 py-3 text-[10px] font-black text-slate-950">★ Все навыки MAX</button>
          <button onClick={() => action('Инвентарь усилен', 'Состояние устройств восстановлено.', (s) => ({ inventory: s.inventory.map((d) => ({ ...d, stats: { case:100,battery:100,board:100,coil:100,liquid:100,clean:100 }, faults: [], known: [], diagnosed: true, condition: 100 })) }))} className="col-span-2 rounded-xl border border-emerald-300/20 bg-emerald-300/10 py-3 text-[10px] font-black text-emerald-100">🔧 Починить все устройства в инвентаре</button>
        </div>
      </>}
      {tab === 'world' && <>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => action('Новый день', 'Игровой день увеличен на 1.', (s) => ({ day: s.day + 1, slot: 0, ap: 3 }))} className="rounded-xl bg-amber-300 py-3 text-[10px] font-black text-slate-950">☀️ +1 игровой день</button>
          <button onClick={() => action('Время обновлено', 'Начался новый период.', (s) => ({ slot: 0, ap: 6 }))} className="rounded-xl bg-sky-300 py-3 text-[10px] font-black text-slate-950">⏭ Сбросить период</button>
          <button onClick={() => action('События очищены', 'Очередь событий пуста.', (s) => ({ eventQueue: [] }))} className="col-span-2 rounded-xl border border-white/10 bg-white/5 py-3 text-[10px] font-black">Очистить очередь событий</button>
        </div>
        <p className="mt-3 text-[9px] leading-relaxed text-white/40">Смена дня напрямую меняет календарь игры; используй её для тестирования циклов и ежедневных заказов.</p>
      </>}
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3"><span className="text-[9px] text-white/35">ПЕРЕКУП · DEV TOOLS</span><button onClick={onClose} className="rounded-xl bg-white/10 px-4 py-2 text-[10px] font-black">Закрыть панель</button></div>
    </Sheet>
  );
}
