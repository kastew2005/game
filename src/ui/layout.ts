export type Tab = 'city' | 'bench' | 'inv' | 'sales' | 'shop' | 'business';

export interface TabDef {
  id: Tab;
  label: string;
  icon: string;
  hint: string;
}

/** нижняя панель под большой палец */
export const TABS: TabDef[] = [
  { id: 'city', label: 'Город', icon: '🏙️', hint: 'Поиск и закупка' },
  { id: 'bench', label: 'Стол', icon: '🔧', hint: 'Диагностика и ремонт' },
  { id: 'inv', label: 'Склад', icon: '🎒', hint: 'Инвентарь и доноры' },
  { id: 'sales', label: 'Продажи', icon: '💵', hint: 'Объявления и клиенты' },
  { id: 'shop', label: 'Прокачка', icon: '🛠️', hint: 'Магазин, навыки, сейв' },
  { id: 'business', label: 'Дело', icon: '🏪', hint: 'Бизнес, задания, торги и люди' },
];

export const tabFromParam = (raw: string | null): Tab | null => {
  const found = TABS.find((t) => t.id === raw);
  return found ? found.id : null;
};
