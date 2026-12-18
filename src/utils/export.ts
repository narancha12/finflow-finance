import { CATEGORY_MAP, CURRENCIES, PAYMENT_METHOD_LABELS } from '../data/categories';
import { createSeedSettings } from '../data/seedData';
import type {
  BudgetSettings,
  CurrencyCode,
  PaymentMethod,
  RecurringPayment,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { convertFromRub } from './format';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  currency: BudgetSettings['currency']
): void {
  const meta = CURRENCIES[currency];
  const headers = ['Дата', 'Тип', 'Категория', 'Название', `Сумма (${meta.code})`, 'Способ оплаты', 'Заметка'];
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => {
      const converted = convertFromRub(tx.amount, currency);
      const signedVal = tx.type === 'income' ? converted : -converted;
      const amountStr =
        currency === 'RUB' || currency === 'KZT' ? String(Math.round(signedVal)) : signedVal.toFixed(2);
      return [
        tx.date,
        tx.type === 'income' ? 'Доход' : 'Расход',
        CATEGORY_MAP[tx.categoryId]?.label ?? tx.categoryId,
        tx.title,
        amountStr,
        PAYMENT_METHOD_LABELS[tx.paymentMethod],
        tx.note ?? '',
      ]
        .map(escapeCsvCell)
        .join(';');
    });

  // UTF-8 BOM so Microsoft Excel opens Russian Cyrillic cleanly
  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(';'), ...rows].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(csv, `finflow-report-${stamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportFullJson(payload: {
  transactions: Transaction[];
  goals: SavingsGoal[];
  recurring: RecurringPayment[];
  settings: BudgetSettings;
}): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const json = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'FinFlow Personal Finance',
      ...payload,
    },
    null,
    2
  );
  downloadBlob(json, `finflow-backup-${stamp}.json`, 'application/json;charset=utf-8;');
}

export interface BackupPayload {
  transactions: Transaction[];
  goals: SavingsGoal[];
  recurring: RecurringPayment[];
  settings: BudgetSettings;
}

const VALID_CURRENCIES: CurrencyCode[] = ['RUB', 'USD', 'EUR', 'KZT'];
const VALID_METHODS: PaymentMethod[] = ['card', 'cash', 'savings'];

export function parseBackupJson(
  rawText: string
): { ok: true; data: BackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Файл не является корректным JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Неверная структура файла резервной копии.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.transactions) || !Array.isArray(obj.goals) || !Array.isArray(obj.recurring)) {
    return {
      ok: false,
      error: 'В файле отсутствуют обязательные разделы (transactions, goals, recurring).',
    };
  }

  const transactions: Transaction[] = [];
  for (const item of obj.transactions) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    const amount = Number(t.amount);
    if (
      typeof t.id !== 'string' ||
      (t.type !== 'income' && t.type !== 'expense') ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      typeof t.categoryId !== 'string' ||
      typeof t.title !== 'string' ||
      typeof t.date !== 'string'
    ) {
      continue;
    }
    const method: PaymentMethod = VALID_METHODS.includes(t.paymentMethod as PaymentMethod)
      ? (t.paymentMethod as PaymentMethod)
      : 'card';
    transactions.push({
      id: t.id,
      type: t.type,
      amount,
      categoryId: t.categoryId,
      title: t.title.slice(0, 120),
      date: t.date,
      paymentMethod: method,
      note: typeof t.note === 'string' && t.note.trim() ? t.note.slice(0, 240) : undefined,
      recurringKey: typeof t.recurringKey === 'string' ? t.recurringKey : undefined,
    });
  }

  const goals: SavingsGoal[] = [];
  for (const item of obj.goals) {
    if (!item || typeof item !== 'object') continue;
    const g = item as Record<string, unknown>;
    const targetAmount = Number(g.targetAmount);
    const currentAmount = Number(g.currentAmount);
    if (
      typeof g.id !== 'string' ||
      typeof g.title !== 'string' ||
      !Number.isFinite(targetAmount) ||
      targetAmount <= 0 ||
      !Number.isFinite(currentAmount) ||
      currentAmount < 0 ||
      typeof g.deadline !== 'string'
    ) {
      continue;
    }
    goals.push({
      id: g.id,
      title: g.title.slice(0, 120),
      targetAmount,
      currentAmount,
      deadline: g.deadline,
      emoji: typeof g.emoji === 'string' ? g.emoji : '🎯',
      color: typeof g.color === 'string' ? g.color : '#0f766e',
    });
  }

  const recurring: RecurringPayment[] = [];
  for (const item of obj.recurring) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const amount = Number(r.amount);
    const dayOfMonth = Number(r.dayOfMonth);
    if (
      typeof r.id !== 'string' ||
      typeof r.title !== 'string' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isFinite(dayOfMonth)
    ) {
      continue;
    }
    recurring.push({
      id: r.id,
      title: r.title.slice(0, 120),
      amount,
      dayOfMonth: Math.min(31, Math.max(1, Math.round(dayOfMonth))),
      categoryId: typeof r.categoryId === 'string' ? r.categoryId : 'subscriptions',
      paidMonths: Array.isArray(r.paidMonths)
        ? r.paidMonths.filter((m): m is string => typeof m === 'string')
        : [],
      autopay: Boolean(r.autopay),
    });
  }

  const baseSettings = createSeedSettings();
  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : {};

  const currency: CurrencyCode = VALID_CURRENCIES.includes(rawSettings.currency as CurrencyCode)
    ? (rawSettings.currency as CurrencyCode)
    : baseSettings.currency;

  const monthlyLimit =
    typeof rawSettings.monthlyLimit === 'number' &&
    Number.isFinite(rawSettings.monthlyLimit) &&
    rawSettings.monthlyLimit >= 0
      ? rawSettings.monthlyLimit
      : baseSettings.monthlyLimit;

  const categoryLimits: Record<string, number> = { ...baseSettings.categoryLimits };
  if (rawSettings.categoryLimits && typeof rawSettings.categoryLimits === 'object') {
    for (const [k, v] of Object.entries(rawSettings.categoryLimits as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) categoryLimits[k] = n;
    }
  }

  const settings: BudgetSettings = {
    currency,
    monthlyLimit,
    categoryLimits,
    hideBalance: Boolean(rawSettings.hideBalance),
  };

  return {
    ok: true,
    data: { transactions, goals, recurring, settings },
  };
}
