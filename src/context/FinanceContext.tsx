import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createSeedGoals,
  createSeedRecurring,
  createSeedSettings,
  createSeedTransactions,
  getMonthKey,
} from '../data/seedData';
import type {
  BudgetSettings,
  CurrencyCode,
  RecurringPayment,
  SavingsGoal,
  ToastItem,
  Transaction,
} from '../types/finance';
import { todayIso } from '../utils/format';

const STORAGE_KEY = 'finflow_state_v1';
const THEME_KEY = 'finflow_theme';

interface PersistedState {
  transactions: Transaction[];
  goals: SavingsGoal[];
  recurring: RecurringPayment[];
  settings: BudgetSettings;
}

interface FinanceContextValue extends PersistedState {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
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
  toasts: ToastItem[];
  pushToast: (message: string, kind?: ToastItem['kind']) => void;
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

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [theme, setThemeState] = useState<'light' | 'dark'>(getInitialTheme);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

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

  const pushToast = useCallback((message: string, kind: ToastItem['kind'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const setTheme = useCallback((next: 'light' | 'dark') => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    []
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

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      pushToast('Операция удалена', 'info');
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
      let goalTitle = '';
      setState((prev) => {
        const goals = prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          goalTitle = g.title;
          return { ...g, currentAmount: g.currentAmount + amountRub };
        });
        const transactions = logAsTransaction
          ? [
              {
                id: `tx-goal-${Date.now()}`,
                type: 'expense' as const,
                amount: amountRub,
                categoryId: 'savings_transfer',
                title: `Пополнение цели: ${goalTitle || 'Копилка'}`,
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
      setState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== goalId),
      }));
      pushToast('Цель удалена', 'info');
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
      let markedPaid = false;
      setState((prev) => {
        let targetItem: RecurringPayment | undefined;
        const recurring = prev.recurring.map((r) => {
          if (r.id !== id) return r;
          targetItem = r;
          const isPaid = r.paidMonths.includes(monthKey);
          markedPaid = !isPaid;
          return {
            ...r,
            paidMonths: isPaid
              ? r.paidMonths.filter((m) => m !== monthKey)
              : [...r.paidMonths, monthKey],
          };
        });

        let transactions = prev.transactions;
        if (markedPaid && targetItem) {
          transactions = [
            {
              id: `tx-rec-${Date.now()}`,
              type: 'expense',
              amount: targetItem.amount,
              categoryId: targetItem.categoryId,
              title: `${targetItem.title} (регулярный платёж)`,
              date: todayIso(),
              paymentMethod: 'card',
            },
            ...prev.transactions,
          ];
        }
        return { ...prev, recurring, transactions };
      });
      pushToast(
        markedPaid ? 'Платёж отмечен оплаченным и добавлен в расходы' : 'Отметка оплаты снята',
        markedPaid ? 'success' : 'info'
      );
    },
    [pushToast]
  );

  const deleteRecurring = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        recurring: prev.recurring.filter((r) => r.id !== id),
      }));
      pushToast('Регулярный платёж удалён', 'info');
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

  const updateMonthlyLimit = useCallback(
    (monthlyLimit: number) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, monthlyLimit: Math.max(0, monthlyLimit) },
      }));
    },
    []
  );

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

  const value = useMemo<FinanceContextValue>(
    () => ({
      ...state,
      theme,
      toggleTheme,
      setTheme,
      addTransaction,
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
      toasts,
      pushToast,
    }),
    [
      state,
      theme,
      toggleTheme,
      setTheme,
      addTransaction,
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
      toasts,
      pushToast,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
