import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieIcon, TrendingDown, TrendingUp } from 'lucide-react';
import { CATEGORY_MAP } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import { useFinance } from '../context/FinanceContext';
import { convertFromRub, formatMoney, formatMonthRu } from '../utils/format';

type PeriodFilter = 'month' | '3m' | '6m' | 'all';

function isWithinMonths(isoDate: string, monthsBack: number): boolean {
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d) >= cutoff;
}

export const AnalyticsPage: React.FC = () => {
  const { transactions, settings } = useFinance();
  const [period, setPeriod] = useState<PeriodFilter>('all');

  const currentMonth = getMonthKey();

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
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const net = income - expense;
    const daysCount = period === 'month' ? Math.max(1, new Date().getDate()) : period === '3m' ? 90 : period === '6m' ? 180 : 120;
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
      if (tx.type === 'income') entry.income += convertFromRub(tx.amount, settings.currency);
      else entry.expense += convertFromRub(tx.amount, settings.currency);
    }
    return [...map.values()]
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((item) => ({
        ...item,
        income: Math.round(item.income),
        expense: Math.round(item.expense),
      }));
  }, [filtered, settings.currency]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    let totalExp = 0;
    for (const tx of filtered) {
      if (tx.type !== 'expense') continue;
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
          value: Math.round(convertFromRub(amountRub, settings.currency)),
          share: totalExp > 0 ? Math.round((amountRub / totalExp) * 100) : 0,
          limitRub,
          limitPercent: limitRub > 0 ? Math.round((amountRub / limitRub) * 100) : null,
        };
      })
      .sort((a, b) => b.amountRub - a.amountRub);
  }, [filtered, settings.currency, settings.categoryLimits]);

  const topCategory = categoryBreakdown[0];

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
        <div className="card">
          <div className="card-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={15} color="var(--status-income)" />
            Чистый поток (Net)
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: '1.5rem',
              fontWeight: 800,
              marginTop: 6,
              color: kpis.net >= 0 ? 'var(--status-income)' : 'var(--status-expense)',
            }}
          >
            {formatMoney(kpis.net, settings.currency, { signed: true })}
          </div>
          <div className="card-muted" style={{ fontSize: 'var(--step-xs)', marginTop: 4 }}>
            Доходы: {formatMoney(kpis.income, settings.currency)}
          </div>
        </div>

        <div className="card">
          <div className="card-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingDown size={15} color="var(--status-expense)" />
            Средний расход в день
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 6 }}>
            {formatMoney(kpis.avgDailyExpense, settings.currency)}
          </div>
          <div className="card-muted" style={{ fontSize: 'var(--step-xs)', marginTop: 4 }}>
            Всего трат: {formatMoney(kpis.expense, settings.currency)}
          </div>
        </div>

        <div className="card">
          <div className="card-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <PieIcon size={15} color="var(--accent-primary)" />
            Главная категория трат
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: 8 }}>
            {topCategory ? `${topCategory.emoji} ${topCategory.name}` : 'Нет данных'}
          </div>
          <div className="card-muted tabular-nums" style={{ fontSize: 'var(--step-xs)', marginTop: 4 }}>
            {topCategory
              ? `${formatMoney(topCategory.amountRub, settings.currency)} (${topCategory.share}% от расходов)`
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
            <span className="badge badge-muted">{settings.currency}</span>
          </div>

          {monthlyData.length === 0 ? (
            <div className="empty-state">
              <p>За выбранный период нет операций для построения графика.</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 12,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Bar dataKey="income" name="Доходы" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expense" name="Расходы" fill="#e11d48" radius={[6, 6, 0, 0]} maxBarSize={36} />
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
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={105}
                    paddingAngle={3}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 12,
                      color: 'var(--text-primary)',
                    }}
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
          <span className="card-muted">Сравнение с заданными лимитами из Настроек</span>
        </div>

        {categoryBreakdown.length === 0 ? (
          <p className="card-muted" style={{ margin: 0 }}>
            Расходы за выбранный период отсутствуют.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {categoryBreakdown.map((cat) => (
              <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: cat.color,
                        display: 'inline-block',
                      }}
                    />
                    <span>
                      {cat.emoji} {cat.name}
                    </span>
                    <span className="badge badge-muted tabular-nums">{cat.share}%</span>
                  </div>
                  <div className="tabular-nums" style={{ fontWeight: 800 }}>
                    {formatMoney(cat.amountRub, settings.currency)}
                    {period === 'month' && cat.limitRub > 0 && (
                      <span className="card-muted" style={{ fontWeight: 500, marginLeft: 8, fontSize: 'var(--step-xs)' }}>
                        / лимит {formatMoney(cat.limitRub, settings.currency)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="progress-track" style={{ height: 8 }}>
                  <div
                    className={`progress-fill ${
                      period === 'month' && cat.limitPercent !== null && cat.limitPercent >= 100
                        ? 'danger'
                        : period === 'month' && cat.limitPercent !== null && cat.limitPercent >= 80
                          ? 'warning'
                          : ''
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        period === 'month' && cat.limitPercent !== null ? cat.limitPercent : cat.share
                      )}%`,
                      background:
                        period === 'month' && cat.limitPercent !== null && cat.limitPercent >= 80
                          ? undefined
                          : cat.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
