import type { BudgetSettings, RecurringPayment, SavingsGoal, Transaction } from '../types/finance';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function getMonthKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function makeDate(monthsAgo: number, day: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(day, maxDay);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(safeDay)}`;
}

function makeFutureDate(monthsAhead: number, day: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(day, maxDay);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(safeDay)}`;
}

export function createSeedTransactions(): Transaction[] {
  return [
    // Current month
    {
      id: 'tx-101',
      type: 'income',
      amount: 145000,
      categoryId: 'salary',
      title: 'Основная зарплата',
      date: makeDate(0, 5),
      paymentMethod: 'card',
      note: 'Аванс и оклад',
    },
    {
      id: 'tx-102',
      type: 'expense',
      amount: 42000,
      categoryId: 'housing',
      title: 'Аренда квартиры',
      date: makeDate(0, 6),
      paymentMethod: 'card',
    },
    {
      id: 'tx-103',
      type: 'expense',
      amount: 6450,
      categoryId: 'groceries',
      title: 'ВкусВилл и Перекрёсток',
      date: makeDate(0, 8),
      paymentMethod: 'card',
    },
    {
      id: 'tx-104',
      type: 'expense',
      amount: 2150,
      categoryId: 'dining',
      title: 'Кофейня и бизнес-ланч',
      date: makeDate(0, 9),
      paymentMethod: 'card',
    },
    {
      id: 'tx-105',
      type: 'income',
      amount: 28000,
      categoryId: 'freelance',
      title: 'Дизайн лендинга (фриланс)',
      date: makeDate(0, 10),
      paymentMethod: 'card',
    },
    {
      id: 'tx-106',
      type: 'expense',
      amount: 3400,
      categoryId: 'transport',
      title: 'Проездной и такси',
      date: makeDate(0, 11),
      paymentMethod: 'card',
    },
    {
      id: 'tx-107',
      type: 'expense',
      amount: 4900,
      categoryId: 'health',
      title: 'Абонемент в спортзал',
      date: makeDate(0, 12),
      paymentMethod: 'card',
    },
    {
      id: 'tx-108',
      type: 'expense',
      amount: 5800,
      categoryId: 'groceries',
      title: 'Закупка продуктов на неделю',
      date: makeDate(0, 13),
      paymentMethod: 'card',
    },
    {
      id: 'tx-109',
      type: 'expense',
      amount: 1490,
      categoryId: 'subscriptions',
      title: 'Облако и стриминг-сервисы',
      date: makeDate(0, 14),
      paymentMethod: 'card',
    },
    {
      id: 'tx-110',
      type: 'income',
      amount: 3250,
      categoryId: 'cashback',
      title: 'Ежемесячный кэшбэк банка',
      date: makeDate(0, 14),
      paymentMethod: 'card',
    },

    // 1 month ago
    {
      id: 'tx-201',
      type: 'income',
      amount: 145000,
      categoryId: 'salary',
      title: 'Зарплата',
      date: makeDate(1, 5),
      paymentMethod: 'card',
    },
    {
      id: 'tx-202',
      type: 'income',
      amount: 18500,
      categoryId: 'investments',
      title: 'Проценты по накопительному счёту',
      date: makeDate(1, 20),
      paymentMethod: 'savings',
    },
    {
      id: 'tx-203',
      type: 'expense',
      amount: 42000,
      categoryId: 'housing',
      title: 'Аренда квартиры и ЖКХ',
      date: makeDate(1, 6),
      paymentMethod: 'card',
    },
    {
      id: 'tx-204',
      type: 'expense',
      amount: 24300,
      categoryId: 'groceries',
      title: 'Продукты за месяц',
      date: makeDate(1, 16),
      paymentMethod: 'card',
    },
    {
      id: 'tx-205',
      type: 'expense',
      amount: 14800,
      categoryId: 'shopping',
      title: 'Зимняя обувь и аксессуары',
      date: makeDate(1, 18),
      paymentMethod: 'card',
    },
    {
      id: 'tx-206',
      type: 'expense',
      amount: 8900,
      categoryId: 'dining',
      title: 'Ужины с друзьями',
      date: makeDate(1, 22),
      paymentMethod: 'card',
    },
    {
      id: 'tx-207',
      type: 'expense',
      amount: 6100,
      categoryId: 'entertainment',
      title: 'Кино, выставка и настолки',
      date: makeDate(1, 25),
      paymentMethod: 'cash',
    },

    // 2 months ago
    {
      id: 'tx-301',
      type: 'income',
      amount: 140000,
      categoryId: 'salary',
      title: 'Зарплата',
      date: makeDate(2, 5),
      paymentMethod: 'card',
    },
    {
      id: 'tx-302',
      type: 'income',
      amount: 22000,
      categoryId: 'freelance',
      title: 'Консультация по фронтенду',
      date: makeDate(2, 17),
      paymentMethod: 'card',
    },
    {
      id: 'tx-303',
      type: 'expense',
      amount: 41500,
      categoryId: 'housing',
      title: 'Аренда квартиры',
      date: makeDate(2, 6),
      paymentMethod: 'card',
    },
    {
      id: 'tx-304',
      type: 'expense',
      amount: 22100,
      categoryId: 'groceries',
      title: 'Продукты',
      date: makeDate(2, 14),
      paymentMethod: 'card',
    },
    {
      id: 'tx-305',
      type: 'expense',
      amount: 7600,
      categoryId: 'transport',
      title: 'Транспорт и поездки',
      date: makeDate(2, 19),
      paymentMethod: 'card',
    },
    {
      id: 'tx-306',
      type: 'expense',
      amount: 11200,
      categoryId: 'health',
      title: 'Стоматология и витамины',
      date: makeDate(2, 23),
      paymentMethod: 'card',
    },

    // 3 months ago
    {
      id: 'tx-401',
      type: 'income',
      amount: 140000,
      categoryId: 'salary',
      title: 'Зарплата',
      date: makeDate(3, 5),
      paymentMethod: 'card',
    },
    {
      id: 'tx-402',
      type: 'expense',
      amount: 41500,
      categoryId: 'housing',
      title: 'Аренда квартиры',
      date: makeDate(3, 6),
      paymentMethod: 'card',
    },
    {
      id: 'tx-403',
      type: 'expense',
      amount: 23400,
      categoryId: 'groceries',
      title: 'Продукты',
      date: makeDate(3, 15),
      paymentMethod: 'card',
    },
    {
      id: 'tx-404',
      type: 'expense',
      amount: 18500,
      categoryId: 'shopping',
      title: 'Монитор для дома',
      date: makeDate(3, 21),
      paymentMethod: 'card',
    },
  ];
}

export function createSeedGoals(): SavingsGoal[] {
  return [
    {
      id: 'goal-1',
      title: 'Подушка безопасности (6 мес.)',
      targetAmount: 450000,
      currentAmount: 315000,
      deadline: makeFutureDate(8, 1),
      emoji: '🛡️',
      color: '#0f766e',
    },
    {
      id: 'goal-2',
      title: 'Новый ноутбук для работы',
      targetAmount: 195000,
      currentAmount: 142000,
      deadline: makeFutureDate(3, 15),
      emoji: '💻',
      color: '#2563eb',
    },
    {
      id: 'goal-3',
      title: 'Путешествие в Японию',
      targetAmount: 280000,
      currentAmount: 98000,
      deadline: makeFutureDate(10, 10),
      emoji: '✈️',
      color: '#ea580c',
    },
    {
      id: 'goal-4',
      title: 'Обучение и сертификация',
      targetAmount: 65000,
      currentAmount: 52000,
      deadline: makeFutureDate(2, 1),
      emoji: '🎓',
      color: '#7c3aed',
    },
  ];
}

export function createSeedRecurring(): RecurringPayment[] {
  const currentMonth = getMonthKey();
  return [
    {
      id: 'rec-1',
      title: 'Аренда квартиры',
      amount: 42000,
      dayOfMonth: 6,
      categoryId: 'housing',
      paidMonths: [currentMonth],
      autopay: false,
    },
    {
      id: 'rec-2',
      title: 'Домашний интернет и связь',
      amount: 1350,
      dayOfMonth: 18,
      categoryId: 'subscriptions',
      paidMonths: [],
      autopay: true,
    },
    {
      id: 'rec-3',
      title: 'Спортзал (ежемесячно)',
      amount: 4900,
      dayOfMonth: 12,
      categoryId: 'health',
      paidMonths: [currentMonth],
      autopay: true,
    },
    {
      id: 'rec-4',
      title: 'Музыка и кино-подписка',
      amount: 699,
      dayOfMonth: 21,
      categoryId: 'subscriptions',
      paidMonths: [],
      autopay: true,
    },
    {
      id: 'rec-5',
      title: 'Облачное хранилище 2 ТБ',
      amount: 790,
      dayOfMonth: 25,
      categoryId: 'subscriptions',
      paidMonths: [],
      autopay: true,
    },
    {
      id: 'rec-6',
      title: 'Коммунальные платежи (ЖКХ)',
      amount: 6400,
      dayOfMonth: 28,
      categoryId: 'housing',
      paidMonths: [],
      autopay: false,
    },
  ];
}

export function createSeedSettings(): BudgetSettings {
  return {
    currency: 'RUB',
    monthlyLimit: 110000,
    categoryLimits: {
      groceries: 28000,
      housing: 50000,
      dining: 12000,
      transport: 8000,
      subscriptions: 4000,
      health: 10000,
      entertainment: 8000,
      shopping: 15000,
    },
    hideBalance: false,
  };
}
