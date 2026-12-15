import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Check, Trash2 } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, CURRENCIES, PAYMENT_METHOD_LABELS } from '../data/categories';
import { useFinance } from '../context/FinanceContext';
import type { PaymentMethod, TransactionType } from '../types/finance';
import { convertToRub, formatDateRu, formatMoney, todayIso } from '../utils/format';

const QUICK_AMOUNTS_RUB = [500, 1500, 5000, 15000];

export const AddTransactionPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialType: TransactionType =
    searchParams.get('type') === 'income' ? 'income' : 'expense';

  const { addTransaction, deleteTransaction, transactions, settings } = useFinance();

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState(
    initialType === 'income' ? 'salary' : 'groceries'
  );
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; title?: string }>({});

  const availableCategories = useMemo(
    () => CATEGORIES.filter((c) => c.type === type && c.id !== 'savings_transfer'),
    [type]
  );

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const first = CATEGORIES.find((c) => c.type === nextType);
    if (first) setCategoryId(first.id);
    setErrors({});
  };

  const currencyMeta = CURRENCIES[settings.currency];

  const handleQuickAdd = (rubPreset: number) => {
    const converted = Math.round(rubPreset * currencyMeta.rateFromRub);
    const current = Number(amountInput) || 0;
    setAmountInput(String(current + Math.max(1, converted)));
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

      <div className="grid-asymmetric">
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
                className={`input tabular-nums ${errors.amount ? 'input-error' : ''}`}
                style={{ fontSize: '1.35rem', fontWeight: 800, minHeight: 54 }}
                placeholder={`0 ${currencyMeta.symbol}`}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (errors.amount) setErrors((p) => ({ ...p, amount: undefined }));
                }}
              />
              {errors.amount && <span className="field-error">{errors.amount}</span>}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                {QUICK_AMOUNTS_RUB.map((rub) => {
                  const val = Math.max(1, Math.round(rub * currencyMeta.rateFromRub));
                  return (
                    <button
                      key={rub}
                      type="button"
                      className="btn btn-secondary btn-sm tabular-nums"
                      onClick={() => handleQuickAdd(rub)}
                    >
                      +{val.toLocaleString('ru-RU')} {currencyMeta.symbol}
                    </button>
                  );
                })}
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
                    <span style={{ fontSize: '1.25rem' }} aria-hidden="true">
                      {cat.emoji}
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
            <h2 className="card-title">Недавние записи</h2>
            <span className="badge badge-muted">{recentAdded.length}</span>
          </div>

          {recentAdded.length === 0 ? (
            <p className="card-muted">Добавленные операции появятся здесь сразу после сохранения.</p>
          ) : (
            <div className="tx-list">
              {recentAdded.map((tx) => {
                const cat = CATEGORY_MAP[tx.categoryId];
                return (
                  <div key={tx.id} className="tx-row">
                    <div
                      className="tx-icon"
                      style={{ background: `${cat?.color ?? '#0f766e'}1a`, width: 36, height: 36 }}
                    >
                      {cat?.emoji ?? '💳'}
                    </div>
                    <div className="tx-info">
                      <div className="tx-title" style={{ fontSize: 'var(--step-sm)' }}>
                        {tx.title}
                      </div>
                      <div className="tx-meta">{formatDateRu(tx.date)}</div>
                    </div>
                    <div className={`tx-amount tabular-nums ${tx.type}`} style={{ fontSize: 'var(--step-sm)' }}>
                      {formatMoney(tx.type === 'income' ? tx.amount : -tx.amount, settings.currency, {
                        signed: true,
                      })}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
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
