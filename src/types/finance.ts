export type TransactionType = 'income' | 'expense';

export type CurrencyCode = 'RUB' | 'USD' | 'EUR' | 'KZT';

export type ColorPalette = 'emerald' | 'cobalt' | 'amber' | 'violet';

export type PaymentMethod = 'card' | 'cash' | 'savings';

export interface CategoryMeta {
  id: string;
  label: string;
  type: TransactionType;
  color: string;
  emoji: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number; // stored in base currency (RUB)
  categoryId: string;
  title: string;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  note?: string;
  recurringKey?: string; // `${recurringId}_${YYYY-MM}` to link recurring payment & prevent duplicates
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number; // base RUB
  currentAmount: number; // base RUB
  deadline: string; // YYYY-MM-DD
  emoji: string;
  color: string;
}

export interface RecurringPayment {
  id: string;
  title: string;
  amount: number; // base RUB
  dayOfMonth: number; // 1..31
  categoryId: string;
  paidMonths: string[]; // ['2026-12', ...]
  autopay: boolean;
}

export interface BudgetSettings {
  currency: CurrencyCode;
  monthlyLimit: number; // base RUB
  categoryLimits: Record<string, number>; // categoryId -> base RUB
  hideBalance: boolean;
}

export interface ToastItem {
  id: string;
  message: string;
  kind?: 'success' | 'info' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}
