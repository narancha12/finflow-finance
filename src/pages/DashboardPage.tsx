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
  PiggyBank,
  Plus,
  RotateCcw,
  Search,
  StickyNote,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { CategoryIcon, GoalIcon } from '../components/CategoryIcon';
import { CATEGORY_MAP, PAYMENT_METHOD_LABELS } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import { useFinance } from '../context/FinanceContext';
import { formatDateRu, formatMoney } from '../utils/format';

const INITIAL_VISIBLE_COUNT = 12;

export const DashboardPage: React.FC = () => {
  const { transactions, goals, recurring, settings, toggleHideBalance, deleteTransaction } =
    useFinance();

  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');
  const [showAllTransactions, setShowAllTransactions] = useState(false);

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

        {/* Side Column: Budget, Upcoming Bills, Featured Goal */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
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
    </>
  );
};
