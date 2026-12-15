import React, { useMemo, useState } from 'react';
import {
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
import { BarChart3, PieChart as PieIcon, TrendingDown, TrendingUp } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORY_MAP } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import { useFinance } from '../context/FinanceContext';
import {
  convertFromRub,
  formatAxisNumber,
  formatConvertedMoney,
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
  const { transactions, settings, theme } = useFinance();
  const [period, setPeriod] = useState<PeriodFilter>('all');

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
  const incomeBarColor = theme === 'dark' ? '#34d399' : '#047857';
  const expenseBarColor = theme === 'dark' ? '#fb7185' : '#be123c';
  const barCursorFill = theme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(17, 24, 21, 0.06)';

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
              <p>За выбранный период нет операций для построения графика.</p>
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
                    cursor={{ fill: barCursorFill }}
                    formatter={(value) =>
                      mask(formatConvertedMoney(Number(value), settings.currency))
                    }
                    contentStyle={tooltipStyles.contentStyle}
                    labelStyle={tooltipStyles.labelStyle}
                    itemStyle={tooltipStyles.itemStyle}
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
                  />
                  <Bar
                    dataKey="expense"
                    name="Расходы"
                    fill={expenseBarColor}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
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
              <p>Нет расходов за выбранный период.</p>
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
            Расходы за выбранный период отсутствуют.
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
