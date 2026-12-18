import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSeedGoals,
  createSeedRecurring,
  createSeedSettings,
  createSeedTransactions,
  getMonthKey,
} from '../data/seedData';
import type {
  BudgetSettings,
  ColorPalette,
  CurrencyCode,
  RecurringPayment,
  SavingsGoal,
  ToastItem,
  Transaction,
} from '../types/finance';
import { todayIso } from '../utils/format';
import {
  fetchLiveRates,
  isRatesCacheStale,
  loadCachedRatesState,
  setActiveRates,
  type RatesState,
} from '../utils/rates';

const STORAGE_KEY = 'finflow_state_v1';
const THEME_KEY = 'finflow_theme';
const PALETTE_KEY = 'finflow_palette';

interface PersistedState {
  transactions: Transaction[];
  goals: SavingsGoal[];
  recurring: RecurringPayment[];
  settings: BudgetSettings;
}

interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface FinanceContextValue extends PersistedState {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  palette: ColorPalette;
  setPalette: (palette: ColorPalette) => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, updates: Omit<Transaction, 'id'>) => void;
  deleteTransaction: (id: string) => void;
  addGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  contributeGoal: (goalId: string, amountRub: number, logAsTransaction?: boolean) => void;
  deleteGoal: (goalId: string) => void;
  addRecurring: (item: Omit<RecurringPayment, 'id' | 'paidMonths'>) => void;
  toggleRecurringPaid: (id: string, monthKey?: string) => void;
  deleteRecurring: (id: string) => void;
  setCurrency: (currency: CurrencyCode) => void;
  updateMonthlyLimit: (limitRub: number) => void;
  updateCategoryLimit: (categoryId: string, limitRub: number) => void;
  toggleHideBalance: () => void;
  resetDemoData: () => void;
  clearAllData: () => void;
  importBackup: (payload: PersistedState) => void;
  toasts: ToastItem[];
  pushToast: (message: string, kind?: ToastItem['kind'], options?: ToastOptions) => void;
  dismissToast: (id: string) => void;
  ratesInfo: RatesState & { loading: boolean };
  refreshRates: (manual?: boolean) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.transactions) &&
        Array.isArray(parsed.goals) &&
        Array.isArray(parsed.recurring) &&
        parsed.settings
      ) {
        return {
          transactions: parsed.transactions,
          goals: parsed.goals,
          recurring: parsed.recurring,
          settings: {
            ...createSeedSettings(),
            ...parsed.settings,
            categoryLimits: {
              ...createSeedSettings().categoryLimits,
              ...(parsed.settings.categoryLimits ?? {}),
            },
          },
        };
      }
    }
  } catch {
    // Fallback to seed data
  }
  return {
    transactions: createSeedTransactions(),
    goals: createSeedGoals(),
    recurring: createSeedRecurring(),
    settings: createSeedSettings(),
  };
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore
  }
  return 'light';
}

function buildRecurringTxDate(monthKey: string, dayOfMonth: number): string {
  if (monthKey === getMonthKey()) {
    return todayIso();
  }
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return todayIso();
  const daysInMonth = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, dayOfMonth), daysInMonth);
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

function getInitialPalette(): ColorPalette {
  try {
    const saved = localStorage.getItem(PALETTE_KEY);
    if (saved === 'emerald' || saved === 'cobalt' || saved === 'amber' || saved === 'violet') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'emerald';
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [theme, setThemeState] = useState<'light' | 'dark'>(getInitialTheme);
  const [palette, setPaletteState] = useState<ColorPalette>(getInitialPalette);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [ratesState, setRatesState] = useState<RatesState>(() => {
    const cached = loadCachedRatesState();
    setActiveRates(cached.rates);
    return cached;
  });
  const [ratesLoading, setRatesLoading] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    try {
      localStorage.setItem(PALETTE_KEY, palette);
    } catch {
      // ignore
    }
  }, [palette]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, kind: ToastItem['kind'] = 'success', options?: ToastOptions) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: ToastItem = {
        id,
        message,
        kind,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction
          ? () => {
              options.onAction?.();
              setToasts((prev) => prev.filter((t) => t.id !== id));
            }
          : undefined,
      };
      setToasts((prev) => [...prev, item]);
      const timeout = options?.durationMs ?? (options?.onAction ? 5200 : 3200);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, timeout);
    },
    []
  );

  const setTheme = useCallback((next: 'light' | 'dark') => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    []
  );
  const setPalette = useCallback(
    (next: ColorPalette) => {
      setPaletteState(next);
      const names: Record<ColorPalette, string> = {
        emerald: 'Изумруд',
        cobalt: 'Сапфир',
        amber: 'Золото',
        violet: 'Аметист',
      };
      pushToast(`Палитра изменена на «${names[next]}»`);
    },
    [pushToast]
  );

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id'>) => {
      const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setState((prev) => ({
        ...prev,
        transactions: [{ ...tx, id }, ...prev.transactions],
      }));
      pushToast(tx.type === 'income' ? 'Доход успешно добавлен' : 'Расход записан в историю');
    },
    [pushToast]
  );

  const updateTransaction = useCallback(
    (id: string, updates: Omit<Transaction, 'id'>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? { ...updates, id: t.id, recurringKey: t.recurringKey } : t
        ),
      }));
      pushToast('Операция обновлена');
    },
    [pushToast]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const current = stateRef.current.transactions;
      const idx = current.findIndex((t) => t.id === id);
      if (idx === -1) return;
      const removed = current[idx];

      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));

      pushToast(`Операция «${removed.title}» удалена`, 'info', {
        actionLabel: 'Отменить',
        onAction: () => {
          setState((prev) => {
            if (prev.transactions.some((t) => t.id === removed.id)) return prev;
            const next = [...prev.transactions];
            next.splice(Math.min(idx, next.length), 0, removed);
            return { ...prev, transactions: next };
          });
        },
      });
    },
    [pushToast]
  );

  const addGoal = useCallback(
    (goal: Omit<SavingsGoal, 'id'>) => {
      const id = `goal-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        goals: [...prev.goals, { ...goal, id }],
      }));
      pushToast(`Цель «${goal.title}» создана`);
    },
    [pushToast]
  );

  const contributeGoal = useCallback(
    (goalId: string, amountRub: number, logAsTransaction = true) => {
      if (amountRub <= 0) return;
      const targetGoal = stateRef.current.goals.find((g) => g.id === goalId);
      const goalTitle = targetGoal?.title ?? 'Копилка';
      setState((prev) => {
        const goals = prev.goals.map((g) =>
          g.id === goalId ? { ...g, currentAmount: g.currentAmount + amountRub } : g
        );
        const transactions = logAsTransaction
          ? [
              {
                id: `tx-goal-${Date.now()}`,
                type: 'expense' as const,
                amount: amountRub,
                categoryId: 'savings_transfer',
                title: `Пополнение цели: ${goalTitle}`,
                date: todayIso(),
                paymentMethod: 'savings' as const,
              },
              ...prev.transactions,
            ]
          : prev.transactions;
        return { ...prev, goals, transactions };
      });
      pushToast('Копилка пополнена!');
    },
    [pushToast]
  );

  const deleteGoal = useCallback(
    (goalId: string) => {
      const current = stateRef.current.goals;
      const idx = current.findIndex((g) => g.id === goalId);
      if (idx === -1) return;
      const removed = current[idx];

      setState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== goalId),
      }));

      pushToast(`Цель «${removed.title}» удалена`, 'info', {
        actionLabel: 'Отменить',
        onAction: () => {
          setState((prev) => {
            if (prev.goals.some((g) => g.id === removed.id)) return prev;
            const next = [...prev.goals];
            next.splice(Math.min(idx, next.length), 0, removed);
            return { ...prev, goals: next };
          });
        },
      });
    },
    [pushToast]
  );

  const addRecurring = useCallback(
    (item: Omit<RecurringPayment, 'id' | 'paidMonths'>) => {
      const id = `rec-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        recurring: [...prev.recurring, { ...item, id, paidMonths: [] }],
      }));
      pushToast(`Платёж «${item.title}» добавлен в календарь`);
    },
    [pushToast]
  );

  const toggleRecurringPaid = useCallback(
    (id: string, monthKey: string = getMonthKey()) => {
      const targetItem = stateRef.current.recurring.find((r) => r.id === id);
      if (!targetItem) return;

      const wasPaid = targetItem.paidMonths.includes(monthKey);
      const markedPaid = !wasPaid;
      const recurringKey = `${id}_${monthKey}`;
      const legacyTitle = `${targetItem.title} (регулярный платёж)`;

      setState((prev) => {
        const recurring = prev.recurring.map((r) => {
          if (r.id !== id) return r;
          const isPaid = r.paidMonths.includes(monthKey);
          return {
            ...r,
            paidMonths: isPaid
              ? r.paidMonths.filter((m) => m !== monthKey)
              : [...r.paidMonths, monthKey],
          };
        });

        let transactions = prev.transactions;
        if (markedPaid) {
          const alreadyExists = prev.transactions.some(
            (tx) =>
              tx.recurringKey === recurringKey ||
              (tx.title === legacyTitle &&
                tx.date.startsWith(monthKey) &&
                tx.amount === targetItem.amount)
          );
          if (!alreadyExists) {
            transactions = [
              {
                id: `tx-rec-${Date.now()}`,
                type: 'expense',
                amount: targetItem.amount,
                categoryId: targetItem.categoryId,
                title: legacyTitle,
                date: buildRecurringTxDate(monthKey, targetItem.dayOfMonth),
                paymentMethod: 'card',
                recurringKey,
              },
              ...prev.transactions,
            ];
          }
        } else {
          let removedOneLegacy = false;
          transactions = prev.transactions.filter((tx) => {
            if (tx.recurringKey === recurringKey) return false;
            if (
              !tx.recurringKey &&
              !removedOneLegacy &&
              tx.title === legacyTitle &&
              tx.date.startsWith(monthKey) &&
              tx.amount === targetItem.amount
            ) {
              removedOneLegacy = true;
              return false;
            }
            return true;
          });
        }
        return { ...prev, recurring, transactions };
      });

      pushToast(
        markedPaid
          ? 'Платёж отмечен оплаченным и добавлен в расходы'
          : 'Отметка оплаты снята, связанный расход удалён',
        markedPaid ? 'success' : 'info'
      );
    },
    [pushToast]
  );

  const deleteRecurring = useCallback(
    (id: string) => {
      const current = stateRef.current.recurring;
      const idx = current.findIndex((r) => r.id === id);
      if (idx === -1) return;
      const removed = current[idx];

      setState((prev) => ({
        ...prev,
        recurring: prev.recurring.filter((r) => r.id !== id),
      }));

      pushToast(`Платёж «${removed.title}» удалён`, 'info', {
        actionLabel: 'Отменить',
        onAction: () => {
          setState((prev) => {
            if (prev.recurring.some((r) => r.id === removed.id)) return prev;
            const next = [...prev.recurring];
            next.splice(Math.min(idx, next.length), 0, removed);
            return { ...prev, recurring: next };
          });
        },
      });
    },
    [pushToast]
  );

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, currency } }));
      pushToast(`Валюта изменена на ${currency}`);
    },
    [pushToast]
  );

  const updateMonthlyLimit = useCallback((monthlyLimit: number) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, monthlyLimit: Math.max(0, monthlyLimit) },
    }));
  }, []);

  const updateCategoryLimit = useCallback((categoryId: string, limitRub: number) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        categoryLimits: {
          ...prev.settings.categoryLimits,
          [categoryId]: Math.max(0, limitRub),
        },
      },
    }));
  }, []);

  const toggleHideBalance = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, hideBalance: !prev.settings.hideBalance },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setState({
      transactions: createSeedTransactions(),
      goals: createSeedGoals(),
      recurring: createSeedRecurring(),
      settings: createSeedSettings(),
    });
    pushToast('Демо-данные восстановлены');
  }, [pushToast]);

  const clearAllData = useCallback(() => {
    setState((prev) => ({
      transactions: [],
      goals: [],
      recurring: [],
      settings: prev.settings,
    }));
    pushToast('Все операции, цели и платежи очищены', 'warning');
  }, [pushToast]);

  const importBackup = useCallback(
    (payload: PersistedState) => {
      const previous = stateRef.current;
      setState(payload);
      pushToast(
        `Бэкап загружен: ${payload.transactions.length} опер., ${payload.goals.length} цел., ${payload.recurring.length} плат.`,
        'success',
        {
          actionLabel: 'Отменить',
          onAction: () => {
            setState(previous);
          },
        }
      );
    },
    [pushToast]
  );

  const refreshRates = useCallback(
    async (manual = false) => {
      setRatesLoading(true);
      try {
        const fresh = await fetchLiveRates();
        setRatesState(fresh);
        if (manual) {
          pushToast('Курсы валют обновлены по актуальным данным');
        }
      } catch {
        if (manual) {
          pushToast('Не удалось загрузить курсы, используются локальные', 'warning');
        }
      } finally {
        setRatesLoading(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    if (isRatesCacheStale(ratesState)) {
      void refreshRates(false);
    }
    // Run once on mount to refresh stale/missing live rates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ratesInfo = useMemo(
    () => ({ ...ratesState, loading: ratesLoading }),
    [ratesState, ratesLoading]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      ...state,
      theme,
      toggleTheme,
      setTheme,
      palette,
      setPalette,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addGoal,
      contributeGoal,
      deleteGoal,
      addRecurring,
      toggleRecurringPaid,
      deleteRecurring,
      setCurrency,
      updateMonthlyLimit,
      updateCategoryLimit,
      toggleHideBalance,
      resetDemoData,
      clearAllData,
      importBackup,
      toasts,
      pushToast,
      dismissToast,
      ratesInfo,
      refreshRates,
    }),
    [
      state,
      theme,
      toggleTheme,
      setTheme,
      palette,
      setPalette,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addGoal,
      contributeGoal,
      deleteGoal,
      addRecurring,
      toggleRecurringPaid,
      deleteRecurring,
      setCurrency,
      updateMonthlyLimit,
      updateCategoryLimit,
      toggleHideBalance,
      resetDemoData,
      clearAllData,
      importBackup,
      toasts,
      pushToast,
      dismissToast,
      ratesInfo,
      refreshRates,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
