import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';
import { CATEGORIES, CURRENCIES } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import { useFinance } from '../context/FinanceContext';
import { convertToRub, formatMoney } from '../utils/format';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const CalendarPage: React.FC = () => {
  const { recurring, settings, addRecurring, toggleRecurringPaid, deleteRecurring } = useFinance();

  const now = new Date();
  const realYear = now.getFullYear();
  const realMonth = now.getMonth();
  const todayDay = now.getDate();

  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('15');
  const [categoryId, setCategoryId] = useState('subscriptions');
  const [autopay, setAutopay] = useState(true);

  const viewDate = useMemo(
    () => new Date(realYear, realMonth + monthOffset, 1),
    [realYear, realMonth, monthOffset]
  );
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const activeMonthKey = getMonthKey(viewDate);
  const isCurrentMonth = monthOffset === 0;
  const isPastMonth = monthOffset < 0;

  const currencyMeta = CURRENCIES[settings.currency];
  const mask = (text: string) => (settings.hideBalance ? '••••••' : text);

  const monthName = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(viewDate);
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  const monthGenitive = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
    .format(new Date(year, month, 1))
    .replace(/^\d+\s+/, '');

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });
    return cells;
  }, [firstWeekday, daysInMonth]);

  const byDay = useMemo(() => {
    const map = new Map<number, typeof recurring>();
    for (const item of recurring) {
      const safeDay = Math.min(item.dayOfMonth, daysInMonth);
      const list = map.get(safeDay) ?? [];
      list.push(item);
      map.set(safeDay, list);
    }
    return map;
  }, [recurring, daysInMonth]);

  const totals = useMemo(() => {
    let total = 0;
    let paid = 0;
    for (const item of recurring) {
      total += item.amount;
      if (item.paidMonths.includes(activeMonthKey)) paid += item.amount;
    }
    return { total, paid, remaining: Math.max(0, total - paid) };
  }, [recurring, activeMonthKey]);

  const visiblePayments = useMemo(() => {
    const list = selectedDay
      ? recurring.filter((r) => Math.min(r.dayOfMonth, daysInMonth) === selectedDay)
      : recurring;
    return [...list].sort((a, b) => a.dayOfMonth - b.dayOfMonth);
  }, [recurring, selectedDay, daysInMonth]);

  const expenseCategories = useMemo(
    () => CATEGORIES.filter((c) => c.type === 'expense' && c.id !== 'savings_transfer'),
    []
  );

  const isDayOverdue = (dayNum: number): boolean => {
    if (isPastMonth) return true;
    if (!isCurrentMonth) return false;
    return dayNum < todayDay;
  };

  const handleChangeMonth = (delta: number) => {
    setMonthOffset((prev) => prev + delta);
    setSelectedDay(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    const dayNum = Math.min(31, Math.max(1, Number(dayOfMonth) || 1));
    if (!title.trim() || !numeric || numeric <= 0) return;

    addRecurring({
      title: title.trim(),
      amount: Math.round(convertToRub(numeric, settings.currency)),
      dayOfMonth: dayNum,
      categoryId,
      autopay,
    });

    setTitle('');
    setAmountInput('');
    setShowCreate(false);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Календарь платежей и подписок</h1>
          <p className="page-subtitle">
            Контролируйте обязательные счета и регулярные списания — {capitalizedMonth}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={18} />
          Добавить платёж
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid-3">
        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="card-muted">Всего в месяц</span>
            <span
              className="kpi-icon-badge"
              style={{ background: 'var(--accent-primary-soft)', color: 'var(--accent-primary)' }}
              aria-hidden="true"
            >
              <CalendarClock size={16} />
            </span>
          </div>
          <div className="kpi-value tabular-nums">
            {mask(formatMoney(totals.total, settings.currency))}
          </div>
          <div className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
            Подписок и счетов: {recurring.length}
          </div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="card-muted">Уже оплачено</span>
            <span
              className="kpi-icon-badge"
              style={{ background: 'var(--status-income-soft)', color: 'var(--status-income)' }}
              aria-hidden="true"
            >
              <CheckCircle2 size={16} />
            </span>
          </div>
          <div className="kpi-value tabular-nums" style={{ color: 'var(--status-income)' }}>
            {mask(formatMoney(totals.paid, settings.currency))}
          </div>
          <div className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
            За {capitalizedMonth.toLowerCase()}
          </div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="card-muted">Осталось оплатить</span>
            <span
              className="kpi-icon-badge"
              style={{ background: 'var(--status-warning-soft)', color: 'var(--status-warning)' }}
              aria-hidden="true"
            >
              <Clock size={16} />
            </span>
          </div>
          <div className="kpi-value tabular-nums" style={{ color: 'var(--status-warning)' }}>
            {mask(formatMoney(totals.remaining, settings.currency))}
          </div>
          <div className="card-muted" style={{ fontSize: 'var(--step-xs)' }}>
            До конца месяца
          </div>
        </div>
      </div>

      <div className="grid-asymmetric align-start">
        {/* Interactive Month Grid */}
        <section className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                style={{ width: 34, height: 34, minHeight: 34 }}
                onClick={() => handleChangeMonth(-1)}
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft size={17} />
              </button>
              <h2 className="card-title" style={{ minWidth: 145, textAlign: 'center' }}>
                {capitalizedMonth}
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                style={{ width: 34, height: 34, minHeight: 34 }}
                onClick={() => handleChangeMonth(1)}
                aria-label="Следующий месяц"
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {!isCurrentMonth && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMonthOffset(0);
                    setSelectedDay(null);
                  }}
                >
                  Текущий месяц
                </button>
              )}
              {selectedDay !== null && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedDay(null)}>
                  Показать весь месяц
                </button>
              )}
            </div>
          </div>

          <div className="calendar-weekdays">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarCells.map((cell, idx) => {
              if (cell.day === null) {
                return <div key={`empty-${idx}`} className="calendar-day empty" />;
              }
              const items = byDay.get(cell.day) ?? [];
              const isToday = isCurrentMonth && cell.day === todayDay;
              const isSelected = selectedDay === cell.day;

              const statusParts = items.map((it) => {
                const isPaid = it.paidMonths.includes(activeMonthKey);
                const status = isPaid ? 'оплачено' : isDayOverdue(cell.day!) ? 'просрочено' : 'ожидается';
                return `${it.title} (${status})`;
              });
              const dayAriaLabel =
                items.length > 0
                  ? `${cell.day} ${monthGenitive} — ${items.length} плат.: ${statusParts.join(', ')}`
                  : `${cell.day} ${monthGenitive} — платежей нет`;

              return (
                <button
                  key={cell.day}
                  type="button"
                  className={`calendar-day ${isSelected ? 'selected' : isToday ? 'today' : ''}`}
                  onClick={() => setSelectedDay(isSelected ? null : cell.day)}
                  aria-label={dayAriaLabel}
                  aria-pressed={isSelected}
                >
                  <span className="tabular-nums" style={{ fontWeight: 700, fontSize: 'var(--step-sm)' }}>
                    {cell.day}
                  </span>
                  <div className="calendar-dots" aria-hidden="true">
                    {items.map((it) => {
                      const isPaid = it.paidMonths.includes(activeMonthKey);
                      return (
                        <span
                          key={it.id}
                          className="calendar-dot"
                          title={it.title}
                          style={{
                            background: isSelected
                              ? 'var(--text-inverse)'
                              : isPaid
                                ? 'var(--status-income)'
                                : isDayOverdue(cell.day!)
                                  ? 'var(--status-expense)'
                                  : 'var(--status-warning)',
                          }}
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="calendar-legend" aria-label="Обозначения статусов">
            <span className="calendar-legend-item">
              <span className="calendar-dot" style={{ background: 'var(--status-income)', width: 8, height: 8 }} />
              Оплачено
            </span>
            <span className="calendar-legend-item">
              <span className="calendar-dot" style={{ background: 'var(--status-warning)', width: 8, height: 8 }} />
              Ожидается
            </span>
            <span className="calendar-legend-item">
              <span className="calendar-dot" style={{ background: 'var(--status-expense)', width: 8, height: 8 }} />
              Просрочено
            </span>
          </div>
        </section>

        {/* Payments List */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              {selectedDay ? `Платежи на ${selectedDay}-е число` : 'Все обязательные платежи'}
            </h2>
            <span className="badge badge-muted">{visiblePayments.length}</span>
          </div>

          {visiblePayments.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <CalendarClock size={22} />
              </div>
              <p style={{ margin: 0 }}>
                {selectedDay ? 'На выбранную дату платежей нет.' : 'Список обязательных платежей пуст.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {visiblePayments.map((item) => {
                const isPaid = item.paidMonths.includes(activeMonthKey);
                const isOverdue = !isPaid && isDayOverdue(Math.min(item.dayOfMonth, daysInMonth));
                const catColor = CATEGORIES.find((c) => c.id === item.categoryId)?.color ?? '#0f5c52';

                return (
                  <div
                    key={item.id}
                    className="widget-list-row"
                    style={{
                      padding: 14,
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                        <span
                          className="tx-icon"
                          style={{
                            width: 38,
                            height: 38,
                            background: `${catColor}16`,
                            color: catColor,
                          }}
                          aria-hidden="true"
                        >
                          <CategoryIcon categoryId={item.categoryId} size={17} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600 }}>{item.title}</div>
                          <div className="card-muted" style={{ fontSize: 'var(--step-xs)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span>Каждое {item.dayOfMonth}-е число</span>
                            {item.autopay && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--accent-gold)' }}>
                                <RefreshCw size={11} /> Авто
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="tabular-nums" style={{ fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {mask(formatMoney(item.amount, settings.currency))}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      {isPaid ? (
                        <span className="badge badge-income">
                          <CheckCircle2 size={12} /> Оплачено
                        </span>
                      ) : isOverdue ? (
                        <span className="badge badge-expense">
                          <Clock size={12} /> Просрочено
                        </span>
                      ) : (
                        <span className="badge badge-warning">
                          <Clock size={12} /> Ожидается
                        </span>
                      )}

                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${isPaid ? 'btn-secondary' : 'btn-primary'}`}
                          onClick={() => toggleRecurringPaid(item.id, activeMonthKey)}
                        >
                          {isPaid ? 'Снять отметку' : 'Оплачено'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          style={{ width: 36, height: 36, minHeight: 36 }}
                          onClick={() => deleteRecurring(item.id)}
                          aria-label={`Удалить платёж ${item.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Add Recurring Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} labelledBy="add-rec-title">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 id="add-rec-title" className="card-title">
              Новый регулярный платёж
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setShowCreate(false)}
              aria-label="Закрыть"
            >
              <X size={18} />
            </button>
          </div>

          <div className="field">
            <label htmlFor="rec-title" className="field-label">
              Название (подписка или счёт)
            </label>
            <input
              id="rec-title"
              type="text"
              className="input"
              placeholder="Например, Яндекс Плюс или Интернет"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              data-autofocus
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="rec-amount" className="field-label">
                Сумма ({currencyMeta.symbol})
              </label>
              <input
                id="rec-amount"
                type="number"
                min="1"
                step="any"
                className="input tabular-nums"
                placeholder="990"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="rec-day" className="field-label">
                День списания (1–31)
              </label>
              <input
                id="rec-day"
                type="number"
                min="1"
                max="31"
                className="input tabular-nums"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="rec-cat" className="field-label">
              Категория
            </label>
            <select
              id="rec-cat"
              className="select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 'var(--step-sm)', cursor: 'pointer' }}>
            <input type="checkbox" checked={autopay} onChange={(e) => setAutopay(e.target.checked)} />
            Автоматическое списание с карты
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Добавить
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
