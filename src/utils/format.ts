import { CURRENCIES } from '../data/categories';
import type { CurrencyCode } from '../types/finance';

export function convertFromRub(amountRub: number, currency: CurrencyCode): number {
  const rate = CURRENCIES[currency].rateFromRub;
  return amountRub * rate;
}

export function convertToRub(amountInCurrency: number, currency: CurrencyCode): number {
  const rate = CURRENCIES[currency].rateFromRub;
  return rate > 0 ? amountInCurrency / rate : amountInCurrency;
}

export function formatMoney(
  amountRub: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; compact?: boolean }
): string {
  const meta = CURRENCIES[currency];
  const converted = convertFromRub(amountRub, currency);
  const abs = Math.abs(converted);

  const maximumFractionDigits = currency === 'RUB' || currency === 'KZT' ? 0 : 2;
  const formattedNumber = new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits,
    minimumFractionDigits: 0,
    notation: options?.compact && abs >= 100000 ? 'compact' : 'standard',
  }).format(abs);

  const sign = options?.signed ? (converted > 0 ? '+' : converted < 0 ? '−' : '') : converted < 0 ? '−' : '';

  if (currency === 'USD') {
    return `${sign}$${formattedNumber}`;
  }
  return `${sign}${formattedNumber} ${meta.symbol}`;
}

export function formatDateRu(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  }).format(date);
}

export function formatMonthRu(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  const str = new Intl.DateTimeFormat('ru-RU', { month: 'short', year: '2-digit' }).format(date);
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
