import type { CategoryMeta, CurrencyCode, PaymentMethod } from '../types/finance';

export const CATEGORIES: CategoryMeta[] = [
  // Expenses
  { id: 'groceries', label: 'Продукты', type: 'expense', color: '#0f766e', emoji: '🛒' },
  { id: 'housing', label: 'Жильё и ЖКХ', type: 'expense', color: '#2563eb', emoji: '🏠' },
  { id: 'dining', label: 'Кафе и рестораны', type: 'expense', color: '#ea580c', emoji: '☕' },
  { id: 'transport', label: 'Транспорт', type: 'expense', color: '#0891b2', emoji: '🚇' },
  { id: 'subscriptions', label: 'Подписки', type: 'expense', color: '#7c3aed', emoji: '📱' },
  { id: 'health', label: 'Здоровье и спорт', type: 'expense', color: '#db2777', emoji: '💪' },
  { id: 'entertainment', label: 'Досуг', type: 'expense', color: '#d97706', emoji: '🎬' },
  { id: 'shopping', label: 'Одежда и техника', type: 'expense', color: '#4f46e5', emoji: '🛍️' },
  { id: 'savings_transfer', label: 'В копилку', type: 'expense', color: '#059669', emoji: '🎯' },

  // Income
  { id: 'salary', label: 'Зарплата', type: 'income', color: '#059669', emoji: '💼' },
  { id: 'freelance', label: 'Фриланс', type: 'income', color: '#0d9488', emoji: '💻' },
  { id: 'investments', label: 'Дивиденды и %', type: 'income', color: '#2563eb', emoji: '📈' },
  { id: 'cashback', label: 'Кэшбэк и бонусы', type: 'income', color: '#d97706', emoji: '🎁' },
];

export const CATEGORY_MAP: Record<string, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
);

export const CURRENCIES: Record<
  CurrencyCode,
  { code: CurrencyCode; symbol: string; name: string; rateFromRub: number; locale: string }
> = {
  RUB: { code: 'RUB', symbol: '₽', name: 'Российский рубль (₽)', rateFromRub: 1, locale: 'ru-RU' },
  USD: { code: 'USD', symbol: '$', name: 'Доллар США ($)', rateFromRub: 0.0108, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Евро (€)', rateFromRub: 0.01, locale: 'de-DE' },
  KZT: { code: 'KZT', symbol: '₸', name: 'Казахстанский тенге (₸)', rateFromRub: 5.4, locale: 'ru-KZ' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Банковская карта',
  cash: 'Наличные',
  savings: 'Накопительный счёт',
};
