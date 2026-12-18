import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Globe,
  Moon,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { ConfirmDialog } from '../components/Modal';
import { CATEGORIES, CURRENCIES } from '../data/categories';
import { useFinance } from '../context/FinanceContext';
import type { ColorPalette, CurrencyCode } from '../types/finance';
import { exportFullJson, exportTransactionsCsv, parseBackupJson } from '../utils/export';
import { convertFromRub, convertToRub } from '../utils/format';

export const SettingsPage: React.FC = () => {
  const {
    transactions,
    goals,
    recurring,
    settings,
    theme,
    setTheme,
    palette,
    setPalette,
    setCurrency,
    updateMonthlyLimit,
    updateCategoryLimit,
    resetDemoData,
    clearAllData,
    importBackup,
    pushToast,
    ratesInfo,
    refreshRates,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  // Always keep form fields synced with persisted currency, limits & live rates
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
  }, [settings.currency, settings.monthlyLimit, settings.categoryLimits, expenseCategories, ratesInfo.rates]);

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

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        pushToast(result.error, 'warning');
        return;
      }
      importBackup(result.data);
    } catch {
      pushToast('Не удалось прочитать выбранный файл', 'warning');
    }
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
              Все суммы на дашборде, в графиках и целях автоматически пересчитываются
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

            <div className="rates-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                <span className={`badge ${ratesInfo.source === 'live' ? 'badge-income' : 'badge-muted'}`}>
                  <Globe size={12} />
                  {ratesInfo.source === 'live' ? 'Живые курсы' : 'Локальные курсы'}
                </span>
                <span className="card-muted tabular-nums" style={{ fontSize: 'var(--step-xs)' }}>
                  1 ₽ ≈ {ratesInfo.rates.KZT.toFixed(2)} ₸ • 1 $ ≈ {(1 / ratesInfo.rates.USD).toFixed(1)} ₽
                </span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={ratesInfo.loading}
                onClick={() => void refreshRates(true)}
              >
                <RefreshCw size={13} className={ratesInfo.loading ? 'spin-icon' : ''} />
                {ratesInfo.loading ? 'Обновление...' : 'Обновить'}
              </button>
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

            <div style={{ marginTop: 14 }}>
              <div className="field-label" style={{ marginBottom: 8 }}>
                Цветовая палитра
              </div>
              <div className="grid-2" style={{ gap: 8 }}>
                {(
                  [
                    { id: 'emerald', label: 'Изумруд', swatch: '#14b8a6', sub: 'Swiss Fintech' },
                    { id: 'cobalt', label: 'Сапфир', swatch: '#38bdf8', sub: 'Nordic Blue' },
                    { id: 'amber', label: 'Золото', swatch: '#f59e0b', sub: 'Private Wealth' },
                    { id: 'violet', label: 'Аметист', swatch: '#a78bfa', sub: 'Modern Violet' },
                  ] as Array<{ id: ColorPalette; label: string; swatch: string; sub: string }>
                ).map((p) => {
                  const active = palette === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`category-chip ${active ? 'selected' : ''}`}
                      style={{ flexDirection: 'row', justifyContent: 'flex-start', padding: '10px 12px', gap: 10 }}
                      onClick={() => setPalette(p.id)}
                      aria-pressed={active}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: p.swatch,
                          flexShrink: 0,
                          boxShadow: active ? `0 0 0 3px var(--bg-surface), 0 0 0 5px ${p.swatch}` : 'none',
                        }}
                      />
                      <div style={{ textAlign: 'left', minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 'var(--step-xs)' }}>{p.label}</div>
                        <div style={{ fontSize: 11, opacity: 0.72 }}>{p.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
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
              Выгрузите операции для Excel, резервного копирования или печати в PDF
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary export-btn"
                onClick={handleExportCsv}
              >
                <span className="export-btn-main">
                  <FileSpreadsheet size={17} style={{ flexShrink: 0 }} />
                  <span>Скачать отчёт CSV (для Excel)</span>
                </span>
                <span className="export-btn-meta tabular-nums">
                  {transactions.length} зап.
                </span>
              </button>

              <button
                type="button"
                className="btn btn-secondary export-btn"
                onClick={handleExportJson}
              >
                <span className="export-btn-main">
                  <FileJson size={17} style={{ flexShrink: 0 }} />
                  <span>Скачать полный бэкап JSON</span>
                </span>
                <span className="export-btn-meta">Все данные</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => void handleImportFile(e)}
                aria-label="Выбрать JSON-файл резервной копии"
              />
              <button
                type="button"
                className="btn btn-secondary export-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <span className="export-btn-main">
                  <Upload size={17} style={{ flexShrink: 0 }} />
                  <span>Импортировать бэкап JSON</span>
                </span>
                <span className="export-btn-meta">Восстановить</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary export-btn"
                onClick={() => window.print()}
              >
                <span className="export-btn-main">
                  <Printer size={17} style={{ flexShrink: 0 }} />
                  <span>Распечатать / Сохранить в PDF</span>
                </span>
                <span className="export-btn-meta">Печать</span>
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
            ? `Будут безвозвратно удалены все операции (${transactions.length}), цели (${goals.length}) и регулярные платежи (${recurring.length}), рекомендуем предварительно скачать JSON-бэкап`
            : 'Текущие операции, цели, регулярные платежи, валюта и лимиты бюджета будут заменены исходным демонстрационным набором'
        }
        confirmLabel={confirmAction === 'clear' ? 'Да, очистить всё' : 'Сбросить данные'}
        danger={confirmAction === 'clear'}
        onConfirm={handleConfirmedDataAction}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  );
};
