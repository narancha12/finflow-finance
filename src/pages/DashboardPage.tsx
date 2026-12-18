import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { CategoryIcon, GoalIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';
import { CATEGORIES, CATEGORY_MAP, CURRENCIES, PAYMENT_METHOD_LABELS } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import { useFinance } from '../context/FinanceContext';
import type { PaymentMethod, Transaction, TransactionType } from '../types/finance';
import { convertFromRub, convertToRub, formatDateRu, formatMoney } from '../utils/format';
import { computeFinancialHealth } from '../utils/insights';

const INITIAL_VISIBLE_COUNT = 12;

export const DashboardPage: React.FC = () => {
  const {
    transactions,
    goals,
    recurring,
    settings,
    toggleHideBalance,
    updateTransaction,
    deleteTransaction,
  } = useFinance();

  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');
  const [showAllTransactions, setShowAllTransactions] = useState(false);

  // Edit transaction modal state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editAmount, setEditAmount] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('groceries');
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('card');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState('');

  const openEditModal = (tx: Transaction) => {
    const converted = convertFromRub(tx.amount, settings.currency);
    const formatted =
      settings.currency === 'RUB' || settings.currency === 'KZT'
        ? String(Math.round(converted))
        : String(Math.round(converted * 100) / 100);
    setEditingTx(tx);
    setEditType(tx.type);
    setEditAmount(formatted);
    setEditCategoryId(tx.categoryId);
    setEditTitle(tx.title);
    setEditDate(tx.date);
    setEditMethod(tx.paymentMethod);
    setEditNote(tx.note ?? '');
    setEditError('');
  };

  const handleEditTypeChange = (next: TransactionType) => {
    setEditType(next);
    const matching = CATEGORIES.filter((c) => c.type === next);
    if (!matching.some((c) => c.id === editCategoryId) && matching[0]) {
      setEditCategoryId(matching[0].id);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const numeric = Number(editAmount.replace(',', '.'));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setEditError('Введите корректную сумму больше нуля');
      return;
    }
    const cleanTitle = editTitle.trim() || CATEGORY_MAP[editCategoryId]?.label || 'Операция';
    updateTransaction(editingTx.id, {
      type: editType,
      amount: Math.round(convertToRub(numeric, settings.currency) * 100) / 100,
      categoryId: editCategoryId,
      title: cleanTitle,
      date: editDate || editingTx.date,
      paymentMethod: editMethod,
      note: editNote.trim() || undefined,
    });
    setEditingTx(null);
  };

  const editCategories = useMemo(
    () => CATEGORIES.filter((c) => c.type === editType),
    [editType]
  );

  const currencyMeta = CURRENCIES[settings.currency];

  const currentMonth = getMonthKey();

  useEffect(() => {
    setShowAllTransactions(false);
  }, [filterType, search]);

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalOutflow = 0;
    let monthIncome = 0;
    let monthSpending = 0;

    for (const tx of transactions) {
      const inCurrentMonth = tx.date.startsWith(currentMonth);
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        if (inCurrentMonth) monthIncome += tx.amount;
      } else {
        totalOutflow += tx.amount;
        // Transfers to own savings goals are not consumer spending
        if (inCurrentMonth && tx.categoryId !== 'savings_transfer') {
          monthSpending += tx.amount;
        }
      }
    }

    const balance = totalIncome - totalOutflow;
    const savingsRate =
      monthIncome > 0
        ? Math.max(0, Math.round(((monthIncome - monthSpending) / monthIncome) * 100))
        : 0;

    return { balance, monthIncome, monthExpense: monthSpending, savingsRate };
  }, [transactions, currentMonth]);

  const budgetPercent =
    settings.monthlyLimit > 0
      ? Math.round((summary.monthExpense / settings.monthlyLimit) * 100)
      : 0;

  const upcomingPayments = useMemo(() => {
    return [...recurring]
      .filter((r) => !r.paidMonths.includes(currentMonth))
      .sort((a, b) => a.dayOfMonth - b.dayOfMonth)
      .slice(0, 3);
  }, [recurring, currentMonth]);

  const allFilteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((tx) => {
        if (filterType !== 'all' && tx.type !== filterType) return false;
        if (!q) return true;
        const cat = CATEGORY_MAP[tx.categoryId]?.label.toLowerCase() ?? '';
        const note = tx.note?.toLowerCase() ?? '';
        return tx.title.toLowerCase().includes(q) || cat.includes(q) || note.includes(q);
      });
  }, [transactions, filterType, search]);

  const visibleTransactions = useMemo(
    () =>
      showAllTransactions
        ? allFilteredTransactions
        : allFilteredTransactions.slice(0, INITIAL_VISIBLE_COUNT),
    [allFilteredTransactions, showAllTransactions]
  );

  const hasActiveFilter = filterType !== 'all' || search.trim().length > 0;
  const hiddenCount = Math.max(0, allFilteredTransactions.length - visibleTransactions.length);

  const topGoal = goals[0];

  const health = useMemo(
    () => computeFinancialHealth(transactions, goals, recurring, settings),
    [transactions, goals, recurring, settings]
  );

  const ringRadius = 28;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - health.score / 100);
  const ringColor =
    health.tone === 'income'
      ? 'var(--status-income)'
      : health.tone === 'info'
        ? 'var(--status-info)'
        : health.tone === 'warning'
          ? 'var(--status-warning)'
          : 'var(--status-expense)';

  const mask = (text: string) => (settings.hideBalance ? '••••••' : text);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Обзорный дашборд</h1>
          <p className="page-subtitle">Текущий баланс, контроль бюджета и последние операции</p>
        </div>
        <Link to="/add" className="btn btn-primary">
          <Plus size={18} />
          Новая операция
        </Link>
      </div>

      {/* Hero Balance Card */}
      <section className="hero-card" aria-label="Сводка баланса">
        <div className="hero-top">
          <div>
            <div className="hero-label">
              <span>Общий баланс</span>
              <button
                type="button"
                className="btn btn-hero btn-icon"
                style={{ width: 30, height: 30, minHeight: 30 }}
                onClick={toggleHideBalance}
                aria-label={settings.hideBalance ? 'Показать суммы' : 'Скрыть суммы'}
                title={settings.hideBalance ? 'Показать суммы' : 'Скрыть суммы'}
                aria-pressed={settings.hideBalance}
              >
                {settings.hideBalance ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <div className="hero-balance tabular-nums">
              {mask(formatMoney(summary.balance, settings.currency))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/add?type=income" className="btn btn-hero">
              <ArrowDownRight size={17} />
              Доход
            </Link>
            <Link to="/add?type=expense" className="btn btn-hero">
              <ArrowUpRight size={17} />
              Расход
            </Link>
          </div>
        </div>

        <div className="hero-stats">
          <div className="hero-stat-item">
            <div className="hero-stat-label">Доходы за месяц</div>
            <div className="hero-stat-value tabular-nums">
              {mask(formatMoney(summary.monthIncome, settings.currency, { signed: true }))}
            </div>
          </div>
          <div className="hero-stat-item">
            <div className="hero-stat-label">Расходы за месяц</div>
            <div className="hero-stat-value tabular-nums">
              {mask(formatMoney(-summary.monthExpense, settings.currency, { signed: true }))}
            </div>
          </div>
          <div className="hero-stat-item">
            <div className="hero-stat-label">Норма сбережений</div>
            <div className="hero-stat-value tabular-nums" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <TrendingUp size={17} />
              {summary.savingsRate}%
            </div>
          </div>
        </div>
      </section>

      {/* Budget & Quick Widgets */}
      <div className="grid-asymmetric align-start">
        {/* Recent Transactions */}
        <section className="card" aria-label="Последние операции">
          <div className="card-header">
            <div>
              <h2 className="card-title">Последние операции</h2>
              <span className="card-muted">
                {hasActiveFilter
                  ? `Найдено: ${allFilteredTransactions.length} из ${transactions.length}`
                  : visibleTransactions.length < allFilteredTransactions.length
                    ? `Показано ${visibleTransactions.length} из ${transactions.length}`
                    : `Всего записей: ${transactions.length}`}
              </span>
            </div>
            <div className="segmented" role="tablist" aria-label="Фильтр операций">
              {(
                [
                  ['all', 'Все'],
                  ['expense', 'Расходы'],
                  ['income', 'Доходы'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filterType === key}
                  className={`segmented-btn ${filterType === key ? `active ${key}` : ''}`}
                  onClick={() => setFilterType(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ position: 'relative', marginBottom: 14 }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
              aria-hidden="true"
            />
            <input
              id="tx-search"
              name="tx-search"
              type="search"
              className="input"
              style={{ paddingLeft: 40 }}
              placeholder="Поиск по названию или категории"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Поиск операций"
            />
          </div>

          {visibleTransactions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Search size={22} />
              </div>
              <div>
                <strong>Операции не найдены</strong>
                <p style={{ margin: '4px 0 0', fontSize: 'var(--step-sm)' }}>
                  Попробуйте сбросить фильтр или добавьте новую запись.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                {hasActiveFilter && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setFilterType('all');
                      setSearch('');
                    }}
                  >
                    <RotateCcw size={14} />
                    Сбросить фильтры
                  </button>
                )}
                <Link to="/add" className="btn btn-primary btn-sm">
                  Добавить операцию
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="tx-list">
                {visibleTransactions.map((tx) => {
                  const cat = CATEGORY_MAP[tx.categoryId];
                  return (
                    <div key={tx.id} className="tx-row">
                      <div
                        className="tx-icon"
                        style={{
                          background: `${cat?.color ?? '#0f5c52'}16`,
                          color: cat?.color ?? 'var(--accent-primary)',
                        }}
                        aria-hidden="true"
                      >
                        <CategoryIcon categoryId={tx.categoryId} size={18} />
                      </div>
                      <div className="tx-info">
                        <div className="tx-header-line">
                          <div className="tx-title" title={tx.title}>
                            {tx.title}
                          </div>
                          <div className={`tx-amount tabular-nums ${tx.type}`}>
                            {mask(
                              formatMoney(tx.type === 'income' ? tx.amount : -tx.amount, settings.currency, {
                                signed: true,
                              })
                            )}
                          </div>
                        </div>
                        <div className="tx-meta">
                          <span>{cat?.label ?? 'Прочее'}</span>
                          <span className="tx-meta-sep" aria-hidden="true">•</span>
                          <span>{formatDateRu(tx.date)}</span>
                          <span className="tx-meta-sep tx-meta-sep-method" aria-hidden="true">•</span>
                          <span className="tx-meta-method">{PAYMENT_METHOD_LABELS[tx.paymentMethod]}</span>
                        </div>
                        {tx.note && (
                          <div className="tx-note" title={tx.note}>
                            <StickyNote size={12} aria-hidden="true" />
                            <span>{tx.note}</span>
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => openEditModal(tx)}
                          aria-label={`Редактировать операцию ${tx.title}`}
                          title="Редактировать"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon tx-delete-btn"
                          onClick={() => deleteTransaction(tx.id)}
                          aria-label={`Удалить операцию ${tx.title}`}
                          title="Удалить"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {allFilteredTransactions.length > INITIAL_VISIBLE_COUNT && (
                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowAllTransactions((prev) => !prev)}
                  >
                    {showAllTransactions ? (
                      <>
                        <ChevronUp size={15} />
                        Свернуть список
                      </>
                    ) : (
                      <>
                        <ChevronDown size={15} />
                        Показать все (ещё {hiddenCount})
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Side Column: Financial Health, Budget, Upcoming Bills, Featured Goal */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {/* Financial Health Score + Smart Insights */}
          <section className="card" aria-label="Индекс финансового здоровья">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} color="var(--accent-primary)" />
                Финансовое здоровье
              </h2>
              <span className={`badge badge-${health.tone}`}>{health.label}</span>
            </div>

            <div className="health-header">
              <div className="health-ring-wrap" aria-hidden="true">
                <svg width="70" height="70" viewBox="0 0 70 70">
                  <circle
                    cx="35"
                    cy="35"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--bg-muted)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="35"
                    cy="35"
                    r={ringRadius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 35 35)"
                    style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                </svg>
                <span className="health-ring-value tabular-nums">{health.score}</span>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 'var(--step-sm)' }}>
                  Индекс устойчивости: <span className="tabular-nums">{health.score} / 100</span>
                </div>
                <p className="card-muted" style={{ margin: '3px 0 0', fontSize: 'var(--step-xs)' }}>
                  Учитывает сбережения, бюджет, цели и платёжную дисциплину.
                </p>
              </div>
            </div>

            {health.insights.length > 0 && (
              <ul className="insights-list">
                {health.insights.map((ins) => (
                  <li key={ins.id} className={`insight-item insight-${ins.tone}`}>
                    <Sparkles size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <span>{ins.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Monthly Budget Limit */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Месячный лимит бюджета</h2>
              <Link to="/settings" className="btn btn-ghost btn-sm">
                Изменить
              </Link>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
              <span className="tabular-nums" style={{ fontWeight: 800, fontSize: '1.15rem' }}>
                {mask(formatMoney(summary.monthExpense, settings.currency))}
              </span>
              <span className="card-muted tabular-nums">
                из {mask(formatMoney(settings.monthlyLimit, settings.currency))}
              </span>
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={budgetPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`progress-fill ${
                  budgetPercent >= 100 ? 'danger' : budgetPercent >= 80 ? 'warning' : ''
                }`}
                style={{ width: `${Math.min(100, budgetPercent)}%` }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 10,
                fontSize: 'var(--step-xs)',
              }}
            >
              <span className="card-muted">Израсходовано {budgetPercent}%</span>
              {budgetPercent >= 80 ? (
                <span className={`badge ${budgetPercent >= 100 ? 'badge-expense' : 'badge-warning'}`}>
                  <AlertTriangle size={12} />
                  {budgetPercent >= 100 ? 'Лимит превышен' : 'Близко к лимиту'}
                </span>
              ) : (
                <span className="badge badge-income">В рамках плана</span>
              )}
            </div>
          </section>

          {/* Upcoming Recurring Payments */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CalendarClock size={18} color="var(--accent-primary)" />
                Ближайшие платежи
              </h2>
              <Link to="/calendar" className="btn btn-ghost btn-sm">
                Календарь
              </Link>
            </div>

            {upcomingPayments.length === 0 ? (
              <p className="card-muted" style={{ margin: 0 }}>
                Все обязательные платежи этого месяца уже оплачены.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {upcomingPayments.map((item) => (
                  <div key={item.id} className="widget-list-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 'var(--step-sm)' }}>{item.title}</div>
                      <div className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
                        {item.dayOfMonth}-е число {item.autopay ? '• Автосписание' : ''}
                      </div>
                    </div>
                    <div className="tabular-nums" style={{ fontWeight: 700, fontSize: 'var(--step-sm)', whiteSpace: 'nowrap' }}>
                      {mask(formatMoney(item.amount, settings.currency))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Featured Savings Goal */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <PiggyBank size={18} color="var(--accent-primary)" />
                Главная цель
              </h2>
              <Link to="/goals" className="btn btn-ghost btn-sm">
                Все цели ({goals.length})
              </Link>
            </div>

            {topGoal ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, minWidth: 0 }}>
                    <span
                      className="tx-icon"
                      style={{
                        width: 34,
                        height: 34,
                        background: `${topGoal.color}18`,
                        color: topGoal.color,
                      }}
                    >
                      <GoalIcon emoji={topGoal.emoji} size={17} />
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {topGoal.title}
                    </span>
                  </div>
                  <span className="badge badge-income tabular-nums">
                    {Math.min(100, Math.round((topGoal.currentAmount / topGoal.targetAmount) * 100))}%
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(100, (topGoal.currentAmount / topGoal.targetAmount) * 100)}%`,
                      background: topGoal.color,
                    }}
                  />
                </div>
                <div
                  className="card-muted tabular-nums"
                  style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 'var(--step-xs)', gap: 8 }}
                >
                  <span>Накоплено: {mask(formatMoney(topGoal.currentAmount, settings.currency))}</span>
                  <span>Цель: {mask(formatMoney(topGoal.targetAmount, settings.currency))}</span>
                </div>
              </div>
            ) : (
              <p className="card-muted" style={{ margin: 0 }}>
                Пока нет активных целей. Создайте первую копилку в разделе «Цели».
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Edit Transaction Modal */}
      <Modal
        open={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        labelledBy="edit-tx-title"
      >
        <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 id="edit-tx-title" className="card-title">
              Редактировать операцию
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setEditingTx(null)}
              aria-label="Закрыть"
            >
              <X size={18} />
            </button>
          </div>

          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={`segmented-btn ${editType === 'expense' ? 'active expense' : ''}`}
              onClick={() => handleEditTypeChange('expense')}
            >
              Расход
            </button>
            <button
              type="button"
              className={`segmented-btn ${editType === 'income' ? 'active income' : ''}`}
              onClick={() => handleEditTypeChange('income')}
            >
              Доход
            </button>
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="edit-tx-amount" className="field-label">
                Сумма ({currencyMeta.symbol})
              </label>
              <input
                id="edit-tx-amount"
                type="number"
                step="any"
                min="0"
                className={`input tabular-nums ${editError ? 'input-error' : ''}`}
                value={editAmount}
                onChange={(e) => {
                  setEditAmount(e.target.value);
                  if (editError) setEditError('');
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="edit-tx-date" className="field-label">
                Дата
              </label>
              <input
                id="edit-tx-date"
                type="date"
                className="input"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="edit-tx-name" className="field-label">
              Название
            </label>
            <input
              id="edit-tx-name"
              type="text"
              className="input"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="edit-tx-cat" className="field-label">
                Категория
              </label>
              <select
                id="edit-tx-cat"
                className="select"
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(e.target.value)}
              >
                {editCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="edit-tx-method" className="field-label">
                Способ оплаты
              </label>
              <select
                id="edit-tx-method"
                className="select"
                value={editMethod}
                onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="edit-tx-note" className="field-label">
              Заметка
            </label>
            <input
              id="edit-tx-note"
              type="text"
              className="input"
              placeholder="Комментарий к операции"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
          </div>

          {editError && <span className="field-error">{editError}</span>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setEditingTx(null)}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Сохранить
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
