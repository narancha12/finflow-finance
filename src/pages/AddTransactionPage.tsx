import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Check, StickyNote, Trash2 } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORIES, CATEGORY_MAP, CURRENCIES, PAYMENT_METHOD_LABELS } from '../data/categories';
import { useFinance } from '../context/FinanceContext';
import type { CurrencyCode, PaymentMethod, TransactionType } from '../types/finance';
import {
  convertToRub,
  formatConvertedMoney,
  formatDateRu,
  formatMoney,
  todayIso,
} from '../utils/format';

const QUICK_AMOUNTS_BY_CURRENCY: Record<CurrencyCode, number[]> = {
  RUB: [500, 1500, 5000, 15000],
  USD: [5, 20, 50, 150],
  EUR: [5, 20, 50, 150],
  KZT: [2000, 5000, 20000, 50000],
};

export const AddTransactionPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramType: TransactionType =
    searchParams.get('type') === 'income' ? 'income' : 'expense';

  const { addTransaction, deleteTransaction, transactions, settings } = useFinance();

  const [type, setType] = useState<TransactionType>(paramType);
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState(
    paramType === 'income' ? 'salary' : 'groceries'
  );
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; title?: string }>({});

  useEffect(() => {
    const queryType = searchParams.get('type');
    if (queryType === 'income' || queryType === 'expense') {
      if (queryType !== type) {
        setType(queryType);
        const first = CATEGORIES.find((c) => c.type === queryType && c.id !== 'savings_transfer');
        if (first) setCategoryId(first.id);
      }
    }
  }, [searchParams, type]);

  const availableCategories = useMemo(
    () => CATEGORIES.filter((c) => c.type === type && c.id !== 'savings_transfer'),
    [type]
  );

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setSearchParams({ type: nextType }, { replace: true });
    const first = CATEGORIES.find((c) => c.type === nextType && c.id !== 'savings_transfer');
    if (first) setCategoryId(first.id);
    setErrors({});
  };

  const currencyMeta = CURRENCIES[settings.currency];
  const quickPresets = QUICK_AMOUNTS_BY_CURRENCY[settings.currency];

  const handleQuickAdd = (presetInCurrency: number) => {
    const current = Number(amountInput.replace(',', '.')) || 0;
    setAmountInput(String(current + presetInCurrency));
    setErrors((prev) => ({ ...prev, amount: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput.replace(',', '.'));
    const nextErrors: { amount?: string; title?: string } = {};

    if (!numeric || numeric <= 0 || Number.isNaN(numeric)) {
      nextErrors.amount = 'Введите корректную сумму больше нуля';
    }
    const cleanTitle = title.trim() || CATEGORY_MAP[categoryId]?.label || 'Операция';
    if (cleanTitle.length > 80) {
      nextErrors.title = 'Название не должно превышать 80 символов';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const amountRub = convertToRub(numeric, settings.currency);

    addTransaction({
      type,
      amount: Math.round(amountRub * 100) / 100,
      categoryId,
      title: cleanTitle,
      date: date || todayIso(),
      paymentMethod,
      note: note.trim() || undefined,
    });

    setAmountInput('');
    setTitle('');
    setNote('');
    setErrors({});
  };

  const recentAdded = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  );

  const mask = (text: string) => (settings.hideBalance ? '••••••' : text);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Добавить операцию</h1>
          <p className="page-subtitle">
            Фиксируйте доходы и расходы — баланс, лимиты и графики обновятся мгновенно
          </p>
        </div>
      </div>

      <div className="grid-asymmetric align-start">
        {/* Form Card */}
        <form className="card" onSubmit={handleSubmit} noValidate>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
            {/* Type Switcher */}
            <div className="segmented" style={{ width: '100%' }}>
              <button
                type="button"
                className={`segmented-btn ${type === 'expense' ? 'active expense' : ''}`}
                onClick={() => handleTypeChange('expense')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ArrowUpRight size={16} />
                  Расход
                </span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${type === 'income' ? 'active income' : ''}`}
                onClick={() => handleTypeChange('income')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ArrowDownRight size={16} />
                  Доход
                </span>
              </button>
            </div>

            {/* Amount */}
            <div className="field">
              <label htmlFor="tx-amount" className="field-label">
                Сумма ({currencyMeta.symbol})
              </label>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className={`input amount-input-hero tabular-nums ${errors.amount ? 'input-error' : ''}`}
                placeholder={settings.currency === 'USD' ? '$0' : `0 ${currencyMeta.symbol}`}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (errors.amount) setErrors((p) => ({ ...p, amount: undefined }));
                }}
              />
              {errors.amount && <span className="field-error">{errors.amount}</span>}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                {quickPresets.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className="btn btn-secondary btn-sm tabular-nums"
                    onClick={() => handleQuickAdd(val)}
                  >
                    {formatConvertedMoney(val, settings.currency, { signed: true, whole: true })}
                  </button>
                ))}
              </div>
            </div>

            {/* Categories */}
            <div className="field">
              <span className="field-label">Категория</span>
              <div className="category-grid" role="radiogroup" aria-label="Выбор категории">
                {availableCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={categoryId === cat.id}
                    className={`category-chip ${categoryId === cat.id ? 'selected' : ''}`}
                    onClick={() => setCategoryId(cat.id)}
                  >
                    <span
                      className="category-chip-icon"
                      style={{
                        background: categoryId === cat.id ? 'var(--accent-primary)' : `${cat.color}16`,
                        color: categoryId === cat.id ? 'var(--text-inverse)' : cat.color,
                      }}
                      aria-hidden="true"
                    >
                      <CategoryIcon categoryId={cat.id} size={17} />
                    </span>
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Title & Date */}
            <div className="grid-2">
              <div className="field">
                <label htmlFor="tx-title" className="field-label">
                  Описание (опционально)
                </label>
                <input
                  id="tx-title"
                  type="text"
                  className={`input ${errors.title ? 'input-error' : ''}`}
                  placeholder={CATEGORY_MAP[categoryId]?.label ?? 'Например, Супермаркет'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                {errors.title && <span className="field-error">{errors.title}</span>}
              </div>

              <div className="field">
                <label htmlFor="tx-date" className="field-label">
                  Дата
                </label>
                <input
                  id="tx-date"
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>

            {/* Payment method & Note */}
            <div className="grid-2">
              <div className="field">
                <label htmlFor="tx-method" className="field-label">
                  Способ оплаты / счёт
                </label>
                <select
                  id="tx-method"
                  className="select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => (
                    <option key={method} value={method}>
                      {PAYMENT_METHOD_LABELS[method]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="tx-note" className="field-label">
                  Заметка
                </label>
                <input
                  id="tx-note"
                  type="text"
                  className="input"
                  placeholder="Комментарий к операции"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ minHeight: 48, fontSize: '1rem' }}>
              <Check size={18} />
              {type === 'income' ? 'Сохранить доход' : 'Сохранить расход'}
            </button>
          </div>
        </form>

        {/* Recent entries sidebar */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Недавние операции</h2>
            <span className="badge badge-muted">{recentAdded.length}</span>
          </div>

          {recentAdded.length === 0 ? (
            <p className="card-muted">Добавленные операции появятся здесь сразу после сохранения.</p>
          ) : (
            <div className="tx-list">
              {recentAdded.map((tx) => {
                const cat = CATEGORY_MAP[tx.categoryId];
                return (
                  <div key={tx.id} className="tx-row" style={{ gap: 12 }}>
                    <div
                      className="tx-icon"
                      style={{
                        background: `${cat?.color ?? '#0f5c52'}16`,
                        color: cat?.color ?? 'var(--accent-primary)',
                        width: 36,
                        height: 36,
                      }}
                      aria-hidden="true"
                    >
                      <CategoryIcon categoryId={tx.categoryId} size={16} />
                    </div>
                    <div className="tx-info">
                      <div className="tx-header-line">
                        <div className="tx-title" style={{ fontSize: 'var(--step-sm)' }} title={tx.title}>
                          {tx.title}
                        </div>
                        <div className={`tx-amount tabular-nums ${tx.type}`} style={{ fontSize: 'var(--step-sm)' }}>
                          {mask(
                            formatMoney(tx.type === 'income' ? tx.amount : -tx.amount, settings.currency, {
                              signed: true,
                            })
                          )}
                        </div>
                      </div>
                      <div className="tx-meta">{formatDateRu(tx.date)}</div>
                      {tx.note && (
                        <div className="tx-note" title={tx.note}>
                          <StickyNote size={12} aria-hidden="true" />
                          <span>{tx.note}</span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon tx-delete-btn"
                      onClick={() => deleteTransaction(tx.id)}
                      aria-label={`Удалить ${tx.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
};
