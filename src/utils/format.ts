import { CURRENCIES } from '../data/categories';
import type { CurrencyCode } from '../types/finance';
import { getRateFromRub } from './rates';

export function convertFromRub(amountRub: number, currency: CurrencyCode): number {
  const rate = getRateFromRub(currency);
  return amountRub * rate;
}

export function convertToRub(amountInCurrency: number, currency: CurrencyCode): number {
  const rate = getRateFromRub(currency);
  return rate > 0 ? amountInCurrency / rate : amountInCurrency;
}

export function formatConvertedMoney(
  amountInCurrency: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; compact?: boolean; whole?: boolean }
): string {
  const meta = CURRENCIES[currency];
  const abs = Math.abs(amountInCurrency);
  const useCents = !options?.whole && currency !== 'RUB' && currency !== 'KZT';
  const useCompact = Boolean(options?.compact && abs >= 100000);

  const formattedNumber = new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: useCompact ? 1 : useCents ? 2 : 0,
    minimumFractionDigits: useCompact ? 0 : useCents ? 2 : 0,
    notation: useCompact ? 'compact' : 'standard',
  }).format(abs);

  const sign = options?.signed
    ? amountInCurrency > 0
      ? '+'
      : amountInCurrency < 0
        ? '−'
        : ''
    : amountInCurrency < 0
      ? '−'
      : '';

  if (currency === 'USD') {
    return `${sign}$${formattedNumber}`;
  }
  return `${sign}${formattedNumber} ${meta.symbol}`;
}

export function formatMoney(
  amountRub: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; compact?: boolean; whole?: boolean }
): string {
  const converted = convertFromRub(amountRub, currency);
  return formatConvertedMoney(converted, currency, options);
}

export function formatAxisNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 0,
  }).format(value);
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
