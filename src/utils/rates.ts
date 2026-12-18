import { CURRENCIES } from '../data/categories';
import type { CurrencyCode } from '../types/finance';

const RATES_STORAGE_KEY = 'finflow_fx_rates_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const LIVE_RATES_URL = 'https://open.er-api.com/v6/latest/RUB';

export interface RatesState {
  rates: Record<CurrencyCode, number>;
  source: 'live' | 'fallback';
  updatedAt: string | null;
}

const FALLBACK_RATES: Record<CurrencyCode, number> = {
  RUB: CURRENCIES.RUB.rateFromRub,
  USD: CURRENCIES.USD.rateFromRub,
  EUR: CURRENCIES.EUR.rateFromRub,
  KZT: CURRENCIES.KZT.rateFromRub,
};

function isValidRates(obj: unknown): obj is Record<CurrencyCode, number> {
  if (!obj || typeof obj !== 'object') return false;
  const rec = obj as Record<string, unknown>;
  return (['RUB', 'USD', 'EUR', 'KZT'] as const).every(
    (code) => typeof rec[code] === 'number' && Number.isFinite(rec[code]) && (rec[code] as number) > 0
  );
}

export function loadCachedRatesState(): RatesState {
  try {
    const raw = localStorage.getItem(RATES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RatesState>;
      if (isValidRates(parsed.rates) && parsed.updatedAt) {
        return {
          rates: { ...parsed.rates, RUB: 1 },
          source: parsed.source === 'live' ? 'live' : 'fallback',
          updatedAt: parsed.updatedAt,
        };
      }
    }
  } catch {
    // ignore corrupted cache
  }
  return {
    rates: { ...FALLBACK_RATES },
    source: 'fallback',
    updatedAt: null,
  };
}

let activeRates: Record<CurrencyCode, number> = loadCachedRatesState().rates;

export function getRateFromRub(currency: CurrencyCode): number {
  return activeRates[currency] ?? FALLBACK_RATES[currency];
}

export function setActiveRates(rates: Record<CurrencyCode, number>): void {
  activeRates = { ...rates, RUB: 1 };
}

export function isRatesCacheStale(state: RatesState): boolean {
  if (state.source !== 'live' || !state.updatedAt) return true;
  const age = Date.now() - Date.parse(state.updatedAt);
  return Number.isNaN(age) || age > CACHE_TTL_MS;
}

export async function fetchLiveRates(): Promise<RatesState> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(LIVE_RATES_URL, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (data.result !== 'success' || !data.rates) {
      throw new Error('Invalid rates payload');
    }

    const nextRates: Record<CurrencyCode, number> = {
      RUB: 1,
      USD: Number(data.rates.USD),
      EUR: Number(data.rates.EUR),
      KZT: Number(data.rates.KZT),
    };

    if (!isValidRates(nextRates)) {
      throw new Error('Missing currency codes');
    }

    const nextState: RatesState = {
      rates: nextRates,
      source: 'live',
      updatedAt: new Date().toISOString(),
    };

    setActiveRates(nextRates);
    try {
      localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore storage errors
    }
    return nextState;
  } finally {
    window.clearTimeout(timeout);
  }
}
