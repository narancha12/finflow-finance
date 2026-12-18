import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Compass, PieChart as PieIcon, TrendingDown, TrendingUp } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORY_MAP } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import { useFinance } from '../context/FinanceContext';
import {
  convertFromRub,
  formatAxisNumber,
  formatConvertedMoney,
  formatDateRu,
  formatMoney,
  formatMonthRu,
} from '../utils/format';

type PeriodFilter = 'month' | '3m' | '6m' | 'all';

function isWithinMonths(isoDate: string, monthsBack: number): boolean {
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d) >= cutoff;
}

export const AnalyticsPage: React.FC = () => {
  const { transactions, recurring, settings, theme } = useFinance();
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [hoveredBarSeries, setHoveredBarSeries] = useState<'income' | 'expense' | null>(null);

  const currentMonth = getMonthKey();
  const mask = (text: string) => (settings.hideBalance ? '••••••' : text);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (period === 'month') return tx.date.startsWith(currentMonth);
      if (period === '3m') return isWithinMonths(tx.date, 3);
      if (period === '6m') return isWithinMonths(tx.date, 6);
      return true;
    });
  }, [transactions, period, currentMonth]);

  const kpis = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') {
        income += tx.amount;
      } else if (tx.categoryId !== 'savings_transfer') {
        expense += tx.amount;
      }
    }
    const net = income - expense;
    const daysCount =
      period === 'month' ? Math.max(1, new Date().getDate()) : period === '3m' ? 90 : period === '6m' ? 180 : 120;
    const avgDailyExpense = expense / daysCount;
    return { income, expense, net, avgDailyExpense };
  }, [filtered, period]);

  const monthlyData = useMemo(() => {
    const map = new Map<string, { monthKey: string; label: string; income: number; expense: number }>();
    for (const tx of filtered) {
      const key = tx.date.slice(0, 7);
      if (!map.has(key)) {
        map.set(key, { monthKey: key, label: formatMonthRu(key), income: 0, expense: 0 });
      }
      const entry = map.get(key)!;
      if (tx.type === 'income') {
        entry.income += convertFromRub(tx.amount, settings.currency);
      } else if (tx.categoryId !== 'savings_transfer') {
        entry.expense += convertFromRub(tx.amount, settings.currency);
      }
    }
    return [...map.values()]
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((item) => ({
        ...item,
        income: Math.round(item.income * 100) / 100,
        expense: Math.round(item.expense * 100) / 100,
      }));
  }, [filtered, settings.currency]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    let totalExp = 0;
    for (const tx of filtered) {
      if (tx.type !== 'expense' || tx.categoryId === 'savings_transfer') continue;
      totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
      totalExp += tx.amount;
    }

    return [...totals.entries()]
      .map(([catId, amountRub]) => {
        const meta = CATEGORY_MAP[catId];
        const limitRub = settings.categoryLimits[catId] ?? 0;
        return {
          id: catId,
          name: meta?.label ?? 'Прочее',
          emoji: meta?.emoji ?? '💳',
          color: meta?.color ?? '#0f766e',
          amountRub,
          value: Math.round(convertFromRub(amountRub, settings.currency) * 100) / 100,
          share: totalExp > 0 ? Math.round((amountRub / totalExp) * 100) : 0,
          limitRub,
          limitPercent: limitRub > 0 ? Math.round((amountRub / limitRub) * 100) : null,
        };
      })
      .sort((a, b) => b.amountRub - a.amountRub);
  }, [filtered, settings.currency, settings.categoryLimits]);

  const topCategory = categoryBreakdown[0];

  const netWorthSeries = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const tx of transactions) {
      const delta = tx.type === 'income' ? tx.amount : -tx.amount;
      byDate.set(tx.date, (byDate.get(tx.date) ?? 0) + delta);
    }
    const sorted = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    let cumulative = 0;
    return sorted.map(([isoDate, delta]) => {
      cumulative += delta;
      return {
        isoDate,
        label: formatDateRu(isoDate),
        delta: Math.round(convertFromRub(delta, settings.currency) * 100) / 100,
        capital: Math.round(convertFromRub(cumulative, settings.currency) * 100) / 100,
      };
    });
  }, [transactions, settings.currency]);

  const monthForecast = useMemo(() => {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysPassed = Math.max(1, now.getDate());
    const daysLeft = Math.max(0, daysInMonth - daysPassed);

    let totalBalance = 0;
    let monthExpense = 0;
    let variableMonthExpense = 0;

    for (const tx of transactions) {
      totalBalance += tx.type === 'income' ? tx.amount : -tx.amount;
      if (tx.date.startsWith(currentMonth) && tx.type === 'expense' && tx.categoryId !== 'savings_transfer') {
        monthExpense += tx.amount;
        if (tx.categoryId !== 'housing') {
          variableMonthExpense += tx.amount;
        }
      }
    }

    const unpaidBills = recurring.filter((r) => !r.paidMonths.includes(currentMonth));
    const unpaidBillsRub = unpaidBills.reduce((acc, r) => acc + r.amount, 0);
    const variableDailyRate = variableMonthExpense / daysPassed;
    const expectedRemainingSpend = Math.round(variableDailyRate * daysLeft + unpaidBillsRub);
    const projectedMonthExpense = monthExpense + expectedRemainingSpend;
    const projectedEndBalance = totalBalance - expectedRemainingSpend;
    const withinBudget = settings.monthlyLimit <= 0 || projectedMonthExpense <= settings.monthlyLimit;

    return {
      daysLeft,
      unpaidCount: unpaidBills.length,
      unpaidBillsRub,
      expectedRemainingSpend,
      projectedMonthExpense,
      projectedEndBalance,
      withinBudget,
    };
  }, [transactions, recurring, currentMonth, settings.monthlyLimit]);

  const incomeBarColor = theme === 'dark' ? '#34d399' : '#047857';
  const expenseBarColor = theme === 'dark' ? '#fb7185' : '#be123c';

  const tooltipStyles = {
    contentStyle: {
      backgroundColor: 'var(--bg-surface)',
      border: '1px solid var(--border-strong)',
      borderRadius: 12,
      color: 'var(--text-primary)',
      boxShadow: 'var(--shadow-md)',
    },
    labelStyle: {
      color: 'var(--text-primary)',
      fontWeight: 700,
      marginBottom: 4,
    },
    itemStyle: {
      color: 'var(--text-primary)',
      fontWeight: 600,
    },
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Аналитика</h1>
          <p className="page-subtitle">Динамика доходов и расходов по месяцам и структура трат по категориям</p>
        </div>

        <div className="segmented" role="tablist" aria-label="Период аналитики">
          {(
            [
              ['month', 'Месяц'],
              ['3m', '3 мес.'],
              ['6m', '6 мес.'],
              ['all', 'Всё время'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={period === key}
              className={`segmented-btn ${period === key ? 'active' : ''}`}
              onClick={() => setPeriod(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid-3">
        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="card-muted">Чистый поток (Net)</span>
            <span
              className="kpi-icon-badge"
              style={{
                background: kpis.net >= 0 ? 'var(--status-income-soft)' : 'var(--status-expense-soft)',
                color: kpis.net >= 0 ? 'var(--status-income)' : 'var(--status-expense)',
              }}
              aria-hidden="true"
            >
              <TrendingUp size={16} />
            </span>
          </div>
          <div
            className="kpi-value tabular-nums"
            style={{
              color: kpis.net >= 0 ? 'var(--status-income)' : 'var(--status-expense)',
            }}
          >
            {mask(formatMoney(kpis.net, settings.currency, { signed: true }))}
          </div>
          <div className="card-muted tabular-nums" style={{ fontSize: 'var(--step-xs)' }}>
            Доходы: {mask(formatMoney(kpis.income, settings.currency))}
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="card-muted">Средний расход в день</span>
            <span
              className="kpi-icon-badge"
              style={{ background: 'var(--status-expense-soft)', color: 'var(--status-expense)' }}
              aria-hidden="true"
            >
              <TrendingDown size={16} />
            </span>
          </div>
          <div className="kpi-value tabular-nums">
            {mask(formatMoney(kpis.avgDailyExpense, settings.currency))}
          </div>
          <div className="card-muted tabular-nums" style={{ fontSize: 'var(--step-xs)' }}>
            Всего трат: {mask(formatMoney(kpis.expense, settings.currency))}
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="card-muted">Главная категория трат</span>
            <span
              className="kpi-icon-badge"
              style={{
                background: topCategory ? `${topCategory.color}18` : 'var(--accent-primary-soft)',
                color: topCategory ? topCategory.color : 'var(--accent-primary)',
              }}
              aria-hidden="true"
            >
              {topCategory ? <CategoryIcon categoryId={topCategory.id} size={16} /> : <PieIcon size={16} />}
            </span>
          </div>
          <div className="kpi-value" style={{ fontSize: '1.25rem' }}>
            {topCategory ? topCategory.name : 'Нет данных'}
          </div>
          <div className="card-muted tabular-nums" style={{ fontSize: 'var(--step-xs)' }}>
            {topCategory
              ? `${mask(formatMoney(topCategory.amountRub, settings.currency))} (${topCategory.share}% от расходов)`
              : 'Добавьте расходы для анализа'}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid-asymmetric">
        {/* Monthly Bar Chart */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={18} color="var(--accent-primary)" />
              Доходы и расходы по месяцам
            </h2>
            <span className="badge badge-muted mono-code">{settings.currency}</span>
          </div>

          {monthlyData.length === 0 ? (
            <div className="empty-state">
              <p>За выбранный период нет операций для построения графика</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 310 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    width={66}
                    tickFormatter={(v) => formatAxisNumber(Number(v))}
                  />
                  <Tooltip
                    cursor={false}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length || !hoveredBarSeries) return null;
                      const item = payload.find((p) => p.dataKey === hoveredBarSeries);
                      if (!item) return null;
                      const isIncome = hoveredBarSeries === 'income';
                      return (
                        <div
                          style={{
                            ...tooltipStyles.contentStyle,
                            padding: '10px 14px',
                            fontSize: '0.85rem',
                          }}
                        >
                          <div style={{ ...tooltipStyles.labelStyle, fontSize: '0.8rem', opacity: 0.8 }}>
                            {label}
                          </div>
                          <div
                            className="tabular-nums"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              fontWeight: 700,
                              color: isIncome ? incomeBarColor : expenseBarColor,
                            }}
                          >
                            <span>{isIncome ? 'Доходы:' : 'Расходы:'}</span>
                            <span>{mask(formatConvertedMoney(Number(item.value), settings.currency))}</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: 8 }}
                    formatter={(value) => <span style={{ color: 'var(--text-secondary)' }}>{value}</span>}
                  />
                  <Bar
                    dataKey="income"
                    name="Доходы"
                    fill={incomeBarColor}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    onMouseEnter={() => setHoveredBarSeries('income')}
                    onMouseLeave={() => setHoveredBarSeries(null)}
                  />
                  <Bar
                    dataKey="expense"
                    name="Расходы"
                    fill={expenseBarColor}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    onMouseEnter={() => setHoveredBarSeries('expense')}
                    onMouseLeave={() => setHoveredBarSeries(null)}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Donut Pie Chart */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Расходы по категориям</h2>
            <span className="card-muted">{categoryBreakdown.length} кат.</span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="empty-state">
              <p>Нет расходов за выбранный период</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 310 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={94}
                    paddingAngle={3}
                    stroke="var(--bg-surface)"
                    strokeWidth={2}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) =>
                      mask(formatConvertedMoney(Number(value), settings.currency))
                    }
                    contentStyle={tooltipStyles.contentStyle}
                    labelStyle={tooltipStyles.labelStyle}
                    itemStyle={tooltipStyles.itemStyle}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '11px', paddingTop: 4 }}
                    formatter={(value) => <span style={{ color: 'var(--text-secondary)' }}>{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Net Worth Area Chart & End-of-Month Forecast */}
      <div className="grid-asymmetric">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={18} color="var(--accent-primary)" />
              Динамика чистого капитала
            </h2>
            <span className="badge badge-muted mono-code">{settings.currency}</span>
          </div>

          {netWorthSeries.length === 0 ? (
            <div className="empty-state">
              <p>Добавьте операции, чтобы построить кривую роста капитала</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <AreaChart data={netWorthSeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="finflowCapitalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={incomeBarColor} stopOpacity={0.34} />
                      <stop offset="95%" stopColor={incomeBarColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="var(--text-muted)"
                    fontSize={11}
                    tickLine={false}
                    minTickGap={28}
                  />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    width={66}
                    tickFormatter={(v) => formatAxisNumber(Number(v))}
                  />
                  <Tooltip
                    cursor={{
                      stroke: incomeBarColor,
                      strokeWidth: 1,
                      strokeDasharray: '4 4',
                      strokeOpacity: 0.45,
                    }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0]?.payload as
                        | { label: string; capital: number; delta: number }
                        | undefined;
                      if (!pt) return null;
                      return (
                        <div
                          style={{
                            ...tooltipStyles.contentStyle,
                            padding: '10px 14px',
                            fontSize: '0.85rem',
                          }}
                        >
                          <div style={{ ...tooltipStyles.labelStyle, fontSize: '0.8rem', opacity: 0.8 }}>
                            {pt.label}
                          </div>
                          <div className="tabular-nums" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                            {mask(formatConvertedMoney(pt.capital, settings.currency))}
                          </div>
                          <div
                            className="tabular-nums"
                            style={{
                              fontSize: '0.75rem',
                              marginTop: 2,
                              fontWeight: 600,
                              color: pt.delta >= 0 ? incomeBarColor : expenseBarColor,
                            }}
                          >
                            За день: {mask(formatConvertedMoney(pt.delta, settings.currency, { signed: true }))}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="capital"
                    name="Чистый капитал"
                    stroke={incomeBarColor}
                    strokeWidth={2.5}
                    fill="url(#finflowCapitalGrad)"
                    activeDot={{ r: 5, fill: incomeBarColor, stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Compass size={18} color="var(--accent-primary)" />
              Прогноз на конец месяца
            </h2>
            <span className={`badge ${monthForecast.withinBudget ? 'badge-income' : 'badge-warning'}`}>
              {monthForecast.withinBudget ? 'В рамках лимита' : 'Риск превышения'}
            </span>
          </div>

          <div>
            <div className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
              Ожидаемый остаток баланса через {monthForecast.daysLeft} дн.
            </div>
            <div
              className="tabular-nums"
              style={{
                fontSize: '1.7rem',
                fontWeight: 800,
                marginTop: 4,
                color: monthForecast.projectedEndBalance >= 0 ? 'var(--text-primary)' : 'var(--status-expense)',
              }}
            >
              {mask(formatMoney(monthForecast.projectedEndBalance, settings.currency))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="widget-list-row">
              <span className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
                Ожидаемые траты до конца мес.
              </span>
              <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 'var(--step-sm)' }}>
                {mask(formatMoney(monthForecast.expectedRemainingSpend, settings.currency))}
              </span>
            </div>
            <div className="widget-list-row">
              <span className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
                Из них неоплаченные счета ({monthForecast.unpaidCount})
              </span>
              <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 'var(--step-sm)' }}>
                {mask(formatMoney(monthForecast.unpaidBillsRub, settings.currency))}
              </span>
            </div>
            <div className="widget-list-row">
              <span className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
                Прогноз расходов за весь месяц
              </span>
              <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 'var(--step-sm)' }}>
                {mask(formatMoney(monthForecast.projectedMonthExpense, settings.currency))}
              </span>
            </div>
          </div>

          <p className="card-muted" style={{ margin: 'auto 0 0', fontSize: 'var(--step-xs)' }}>
            Расчёт: темп повседневных трат × оставшиеся дни + неоплаченные счета из Календаря
          </p>
        </section>
      </div>

      {/* Category Table with Limits */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Детализация по категориям и лимитам</h2>
          <span className="card-muted">
            {period === 'month'
              ? 'Сравнение с месячными лимитами из Настроек'
              : 'Доля категорий в расходах (лимиты отображаются для периода «Месяц»)'}
          </span>
        </div>

        {categoryBreakdown.length === 0 ? (
          <p className="card-muted" style={{ margin: 0 }}>
            Расходы за выбранный период отсутствуют
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {categoryBreakdown.map((cat) => {
              const showLimit = period === 'month' && cat.limitPercent !== null;
              const limitBadgeClass =
                showLimit && cat.limitPercent! >= 100
                  ? 'badge-expense'
                  : showLimit && cat.limitPercent! >= 80
                    ? 'badge-warning'
                    : 'badge-income';

              return (
                <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 600, flexWrap: 'wrap' }}>
                      <span
                        className="tx-icon"
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 9,
                          background: `${cat.color}16`,
                          color: cat.color,
                        }}
                        aria-hidden="true"
                      >
                        <CategoryIcon categoryId={cat.id} size={15} />
                      </span>
                      <span>{cat.name}</span>
                      <span className="badge badge-muted tabular-nums">{cat.share}% от трат</span>
                      {showLimit && (
                        <span className={`badge ${limitBadgeClass} tabular-nums`}>
                          {cat.limitPercent}% лимита
                        </span>
                      )}
                    </div>
                    <div className="tabular-nums" style={{ fontWeight: 800 }}>
                      {mask(formatMoney(cat.amountRub, settings.currency))}
                      {showLimit && (
                        <span className="card-muted" style={{ fontWeight: 500, marginLeft: 8, fontSize: 'var(--step-xs)' }}>
                          / лимит {mask(formatMoney(cat.limitRub, settings.currency))}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="progress-track" style={{ height: 8 }}>
                    <div
                      className={`progress-fill ${
                        showLimit && cat.limitPercent! >= 100
                          ? 'danger'
                          : showLimit && cat.limitPercent! >= 80
                            ? 'warning'
                            : ''
                      }`}
                      style={{
                        width: `${Math.min(100, showLimit ? cat.limitPercent! : cat.share)}%`,
                        background: showLimit && cat.limitPercent! >= 80 ? undefined : cat.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
};
