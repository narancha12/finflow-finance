import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Moon,
  Printer,
  RotateCcw,
  Save,
  Sun,
  Trash2,
} from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { ConfirmDialog } from '../components/Modal';
import { CATEGORIES, CURRENCIES } from '../data/categories';
import { useFinance } from '../context/FinanceContext';
import type { CurrencyCode } from '../types/finance';
import { exportFullJson, exportTransactionsCsv } from '../utils/export';
import { convertFromRub, convertToRub } from '../utils/format';

export const SettingsPage: React.FC = () => {
  const {
    transactions,
    goals,
    recurring,
    settings,
    theme,
    setTheme,
    setCurrency,
    updateMonthlyLimit,
    updateCategoryLimit,
    resetDemoData,
    clearAllData,
    pushToast,
  } = useFinance();

  const currencyMeta = CURRENCIES[settings.currency];

  const expenseCategories = useMemo(
    () => CATEGORIES.filter((c) => c.type === 'expense' && c.id !== 'savings_transfer'),
    []
  );

  const [monthlyInput, setMonthlyInput] = useState(() =>
    String(Math.round(convertFromRub(settings.monthlyLimit, settings.currency)))
  );

  const [catInputs, setCatInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      expenseCategories.map((c) => [
        c.id,
        String(Math.round(convertFromRub(settings.categoryLimits[c.id] ?? 0, settings.currency))),
      ])
    )
  );

  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);

  // Always keep form fields synced with persisted currency & limits (including after Reset Demo Data)
  useEffect(() => {
    setMonthlyInput(String(Math.round(convertFromRub(settings.monthlyLimit, settings.currency))));
    setCatInputs(
      Object.fromEntries(
        expenseCategories.map((c) => [
          c.id,
          String(Math.round(convertFromRub(settings.categoryLimits[c.id] ?? 0, settings.currency))),
        ])
      )
    );
  }, [settings.currency, settings.monthlyLimit, settings.categoryLimits, expenseCategories]);

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
  };

  const handleSaveLimits = (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyVal = Number(monthlyInput) || 0;
    updateMonthlyLimit(Math.round(convertToRub(monthlyVal, settings.currency)));
    for (const c of expenseCategories) {
      const val = Number(catInputs[c.id]) || 0;
      updateCategoryLimit(c.id, Math.round(convertToRub(val, settings.currency)));
    }
    pushToast('Лимиты бюджета сохранены');
  };

  const handleExportCsv = () => {
    exportTransactionsCsv(transactions, settings.currency);
    pushToast('CSV-отчёт сформирован и скачан');
  };

  const handleExportJson = () => {
    exportFullJson({ transactions, goals, recurring, settings });
    pushToast('JSON-бэкап сформирован и скачан');
  };

  const handleConfirmedDataAction = () => {
    if (confirmAction === 'reset') {
      resetDemoData();
    } else if (confirmAction === 'clear') {
      clearAllData();
    }
    setConfirmAction(null);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Настройки</h1>
          <p className="page-subtitle">
            Выбор валюты, настройка лимитов бюджета, тема оформления и экспорт финансовых отчётов
          </p>
        </div>
      </div>

      <div className="grid-2">
        {/* Currency & Theme */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <h2 className="card-title" style={{ marginBottom: 4 }}>
              Валюта отображения
            </h2>
            <p className="card-muted" style={{ margin: '0 0 12px' }}>
              Все суммы на дашборде, в графиках и целях автоматически пересчитываются.
            </p>
            <div className="grid-2" style={{ gap: 10 }}>
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
                const item = CURRENCIES[code];
                const active = settings.currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    className={`category-chip ${active ? 'selected' : ''}`}
                    style={{ flexDirection: 'row', justifyContent: 'flex-start', padding: '12px 14px' }}
                    onClick={() => handleCurrencyChange(code)}
                    aria-pressed={active}
                  >
                    <span
                      className="mono-code"
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: active ? 'var(--accent-primary)' : 'var(--bg-muted)',
                        color: active ? 'var(--text-inverse)' : 'var(--text-primary)',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 600,
                      }}
                    >
                      {item.symbol}
                    </span>
                    <div style={{ textAlign: 'left' }}>
                      <div className="mono-code" style={{ fontWeight: 600 }}>{item.code}</div>
                      <div style={{ fontSize: 11, opacity: 0.8 }}>{item.name.split(' (')[0]}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
            <h2 className="card-title" style={{ marginBottom: 10 }}>
              Оформление интерфейса
            </h2>
            <div className="segmented" style={{ width: '100%' }}>
              <button
                type="button"
                className={`segmented-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => setTheme('light')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Sun size={16} /> Светлая
                </span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Moon size={16} /> Тёмная
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Export Reports & Data Management */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h2 className="card-title" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Download size={18} color="var(--accent-primary)" />
              Экспорт отчёта
            </h2>
            <p className="card-muted" style={{ margin: '0 0 14px' }}>
              Выгрузите операции для Excel, резервного копирования или печати в PDF.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ justifyContent: 'space-between' }}
                onClick={handleExportCsv}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <FileSpreadsheet size={17} />
                  Скачать отчёт CSV (для Excel)
                </span>
                <span className="tabular-nums" style={{ opacity: 0.85, fontSize: 'var(--step-xs)' }}>
                  {transactions.length} зап.
                </span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between' }}
                onClick={handleExportJson}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <FileJson size={17} />
                  Скачать полный бэкап JSON
                </span>
                <span style={{ opacity: 0.7, fontSize: 'var(--step-xs)' }}>Все данные</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between' }}
                onClick={() => window.print()}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Printer size={17} />
                  Распечатать / Сохранить в PDF
                </span>
                <span style={{ opacity: 0.7, fontSize: 'var(--step-xs)' }}>Печать</span>
              </button>
            </div>
          </div>

          <div style={{ paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
            <h3 className="card-title" style={{ fontSize: 'var(--step-sm)', marginBottom: 10 }}>
              Управление локальными данными
            </h3>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmAction('reset')}
              >
                <RotateCcw size={14} />
                Сбросить на демо-данные
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmAction('clear')}
              >
                <Trash2 size={14} />
                Очистить все записи
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Budget Limits Form */}
      <form className="card" onSubmit={handleSaveLimits}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Лимиты бюджета ({currencyMeta.symbol})</h2>
            <span className="card-muted">
              При достижении 80% и 100% лимита дашборд и аналитика покажут предупреждение
            </span>
          </div>
          <button type="submit" className="btn btn-primary">
            <Save size={16} />
            Сохранить лимиты
          </button>
        </div>

        <div className="field" style={{ maxWidth: 340, marginBottom: 20 }}>
          <label htmlFor="monthly-limit" className="field-label">
            Общий месячный лимит расходов ({currencyMeta.symbol})
          </label>
          <input
            id="monthly-limit"
            type="number"
            min="0"
            className="input tabular-nums"
            style={{ fontWeight: 700 }}
            value={monthlyInput}
            onChange={(e) => setMonthlyInput(e.target.value)}
          />
        </div>

        <div className="grid-3">
          {expenseCategories.map((cat) => (
            <div key={cat.id} className="field">
              <label
                htmlFor={`limit-${cat.id}`}
                className="field-label"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}
              >
                <span style={{ color: cat.color, display: 'inline-flex' }} aria-hidden="true">
                  <CategoryIcon categoryId={cat.id} size={15} />
                </span>
                <span>{cat.label}</span>
              </label>
              <input
                id={`limit-${cat.id}`}
                type="number"
                min="0"
                className="input tabular-nums"
                value={catInputs[cat.id] ?? '0'}
                onChange={(e) =>
                  setCatInputs((prev) => ({
                    ...prev,
                    [cat.id]: e.target.value,
                  }))
                }
              />
            </div>
          ))}
        </div>
      </form>

      {/* Destructive Action Confirmation Dialog */}
      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'clear'
            ? 'Очистить все записи?'
            : 'Сбросить на демо-данные?'
        }
        description={
          confirmAction === 'clear'
            ? `Будут безвозвратно удалены все операции (${transactions.length}), цели (${goals.length}) и регулярные платежи (${recurring.length}). Рекомендуем предварительно скачать JSON-бэкап.`
            : 'Текущие операции, цели, регулярные платежи, валюта и лимиты бюджета будут заменены исходным демонстрационным набором.'
        }
        confirmLabel={confirmAction === 'clear' ? 'Да, очистить всё' : 'Сбросить данные'}
        danger={confirmAction === 'clear'}
        onConfirm={handleConfirmedDataAction}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  );
};
