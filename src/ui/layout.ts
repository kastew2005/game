export type Tab = 'city' | 'bench' | 'inv' | 'sales' | 'shop' | 'business';

export interface TabDef {
  id: Tab;
  label: string;
  icon: string;
  hint: string;
}

/** нижняя панель под большой палец */
export const TABS: TabDef[] = [
  { id: 'city', label: 'Район', icon: '🗺️', hint: 'Локации, поиск и находки' },
  { id: 'bench', label: 'Ремонт', icon: '🧰', hint: 'Осмотр, диагностика и ремонт' },
  { id: 'inv', label: 'Склад', icon: '📦', hint: 'Устройства, запчасти и доноры' },
  { id: 'sales', label: 'Рынок', icon: '🤝', hint: 'Объявления, покупатели и сделки' },
  { id: 'shop', label: 'Магазин', icon: '🛒', hint: 'Расходники, инструменты и навыки' },
  { id: 'business', label: 'Бизнес', icon: '🏪', hint: 'Мастерская, бренд и контакты' },
];

export const tabFromParam = (raw: string | null): Tab | null => {
  const found = TABS.find((t) => t.id === raw);
  return found ? found.id : null;
};
