import React, { useMemo, useState } from 'react';
import { Calendar, PiggyBank, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { GOAL_ICON_OPTIONS, GoalIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';
import { CURRENCIES } from '../data/categories';
import { useFinance } from '../context/FinanceContext';
import { convertToRub, formatDateRu, formatMoney } from '../utils/format';

const GOAL_COLORS = ['#0f5c52', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#047857'];

function monthsUntil(isoDate: string): number {
  const now = new Date();
  const [y, m] = isoDate.split('-').map(Number);
  if (!y || !m) return 1;
  const diff = (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1));
  return Math.max(1, diff);
}

export const GoalsPage: React.FC = () => {
  const { goals, settings, addGoal, contributeGoal, deleteGoal } = useFinance();

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [initialInput, setInitialInput] = useState('0');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });
  const [emoji, setEmoji] = useState(GOAL_ICON_OPTIONS[0].value);
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [formError, setFormError] = useState('');

  // Contribute modal state
  const [activeGoalId, setActiveGoalId] = useState<string | null>(null);
  const [depositInput, setDepositInput] = useState('');
  const [logExpense, setLogExpense] = useState(true);

  const currencyMeta = CURRENCIES[settings.currency];
  const mask = (text: string) => (settings.hideBalance ? '••••••' : text);

  const totals = useMemo(() => {
    const saved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
    const target = goals.reduce((acc, g) => acc + g.targetAmount, 0);
    const percent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    return { saved, target, percent };
  }, [goals]);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetVal = Number(targetInput);
    const initVal = Number(initialInput) || 0;
    if (!title.trim()) {
      setFormError('Укажите название цели');
      return;
    }
    if (!targetVal || targetVal <= 0) {
      setFormError('Укажите целевую сумму больше нуля');
      return;
    }

    addGoal({
      title: title.trim(),
      targetAmount: Math.round(convertToRub(targetVal, settings.currency)),
      currentAmount: Math.max(0, Math.round(convertToRub(initVal, settings.currency))),
      deadline,
      emoji,
      color,
    });

    setTitle('');
    setTargetInput('');
    setInitialInput('0');
    setFormError('');
    setShowCreate(false);
  };

  const [celebratingGoalId, setCelebratingGoalId] = useState<string | null>(null);

  const handleContribute = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(depositInput);
    if (!activeGoalId || !val || val <= 0) return;
    const amountRub = Math.round(convertToRub(val, settings.currency));
    const goalBefore = goals.find((g) => g.id === activeGoalId);
    const willReach100 =
      goalBefore &&
      goalBefore.currentAmount < goalBefore.targetAmount &&
      goalBefore.currentAmount + amountRub >= goalBefore.targetAmount;

    contributeGoal(activeGoalId, amountRub, logExpense);

    if (willReach100) {
      setCelebratingGoalId(activeGoalId);
      window.setTimeout(() => setCelebratingGoalId(null), 2600);
    }
    setActiveGoalId(null);
    setDepositInput('');
  };

  const activeGoal = goals.find((g) => g.id === activeGoalId);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Цели и копилки</h1>
          <p className="page-subtitle">Отслеживайте прогресс накоплений и планируйте ежемесячные взносы</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={18} />
          Новая цель
        </button>
      </div>

      {/* Overall Summary */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="card-title">Общий прогресс накоплений</h2>
            <span className="card-muted">Активных целей: {goals.length}</span>
          </div>
          <span className="badge badge-income tabular-nums" style={{ fontSize: '0.85rem', padding: '6px 12px' }}>
            {totals.percent}% выполнено
          </span>
        </div>

        <div className="progress-track" style={{ height: 12 }}>
          <div className="progress-fill" style={{ width: `${totals.percent}%` }} />
        </div>

        <div
          className="tabular-nums"
          style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 'var(--step-sm)', gap: 8, flexWrap: 'wrap' }}
        >
          <span>
            Накоплено: <strong>{mask(formatMoney(totals.saved, settings.currency))}</strong>
          </span>
          <span className="card-muted">
            Общая цель: {mask(formatMoney(totals.target, settings.currency))}
          </span>
        </div>
      </section>

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <PiggyBank size={24} />
            </div>
            <div>
              <strong>Пока нет финансовых целей</strong>
              <p style={{ margin: '4px 0 0', fontSize: 'var(--step-sm)' }}>
                Создайте первую копилку — например, на подушку безопасности, технику или путешествие.
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
              Создать цель
            </button>
          </div>
        </section>
      ) : (
        <div className="grid-2">
          {goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const months = monthsUntil(goal.deadline);
            const monthlyNeeded = remaining / months;
            const completed = remaining === 0;

            const isCelebrating = celebratingGoalId === goal.id;

            return (
              <article
                key={goal.id}
                className={`card card-interactive ${completed ? 'goal-completed' : ''} ${isCelebrating ? 'goal-celebrate' : ''}`}
                style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'relative', overflow: 'hidden' }}
              >
                {isCelebrating && (
                  <div className="confetti-burst" aria-hidden="true">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <span key={i} className={`confetti-piece cp-${i + 1}`} />
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      className="tx-icon"
                      style={{
                        background: `${goal.color}18`,
                        color: goal.color,
                        width: 46,
                        height: 46,
                      }}
                      aria-hidden="true"
                    >
                      <GoalIcon emoji={goal.emoji} size={22} />
                    </div>
                    <div>
                      <h3 className="card-title">{goal.title}</h3>
                      <div className="card-muted" style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 'var(--step-xs)' }}>
                        <Calendar size={12} />
                        Срок: {formatDateRu(goal.deadline)}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => deleteGoal(goal.id)}
                    aria-label={`Удалить цель ${goal.title}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, gap: 8 }}>
                    <span className="tabular-nums" style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                      {mask(formatMoney(goal.currentAmount, settings.currency))}
                    </span>
                    <span className="card-muted tabular-nums">
                      из {mask(formatMoney(goal.targetAmount, settings.currency))} ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%`, background: goal.color }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-subtle)',
                    flexWrap: 'wrap',
                  }}
                >
                  {completed ? (
                    <span className="badge badge-income">
                      <Sparkles size={13} />
                      Цель достигнута!
                    </span>
                  ) : (
                    <div className="card-muted tabular-nums" style={{ fontSize: 'var(--step-xs)' }}>
                      Осталось <strong>{mask(formatMoney(remaining, settings.currency))}</strong> • ~
                      {mask(formatMoney(monthlyNeeded, settings.currency))}/мес
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setActiveGoalId(goal.id);
                      setDepositInput('');
                    }}
                  >
                    <Plus size={15} />
                    Пополнить
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Goal Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} labelledBy="create-goal-title">
        <form onSubmit={handleCreateGoal} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 id="create-goal-title" className="card-title">
              Новая цель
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
            <label htmlFor="goal-name" className="field-label">
              Название цели
            </label>
            <input
              id="goal-name"
              type="text"
              className="input"
              placeholder="Например, Подушка безопасности"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-autofocus
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor="goal-target" className="field-label">
                Целевая сумма ({currencyMeta.symbol})
              </label>
              <input
                id="goal-target"
                type="number"
                min="1"
                className="input tabular-nums"
                placeholder="100000"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="goal-init" className="field-label">
                Уже накоплено ({currencyMeta.symbol})
              </label>
              <input
                id="goal-init"
                type="number"
                min="0"
                className="input tabular-nums"
                value={initialInput}
                onChange={(e) => setInitialInput(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="goal-deadline" className="field-label">
              Целевая дата
            </label>
            <input
              id="goal-deadline"
              type="date"
              className="input"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Иконка и цвет</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {GOAL_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`btn btn-icon ${emoji === opt.value ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setEmoji(opt.value)}
                  aria-label={opt.label}
                  title={opt.label}
                  aria-pressed={emoji === opt.value}
                >
                  <GoalIcon emoji={opt.value} size={18} />
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              {GOAL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Цвет ${c}`}
                  aria-pressed={color === c}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: c,
                    border: color === c ? '3px solid var(--text-primary)' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          {formError && <span className="field-error">{formError}</span>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Создать
            </button>
          </div>
        </form>
      </Modal>

      {/* Contribute Modal */}
      <Modal
        open={Boolean(activeGoal)}
        onClose={() => setActiveGoalId(null)}
        labelledBy="contribute-title"
      >
        {activeGoal && (
          <form onSubmit={handleContribute} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 id="contribute-title" className="card-title">
                Пополнить «{activeGoal.title}»
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setActiveGoalId(null)}
                aria-label="Закрыть"
              >
                <X size={18} />
              </button>
            </div>

            <div className="field">
              <label htmlFor="deposit-amount" className="field-label">
                Сумма пополнения ({currencyMeta.symbol})
              </label>
              <input
                id="deposit-amount"
                type="number"
                min="1"
                step="any"
                className="input tabular-nums"
                placeholder={settings.currency === 'USD' ? '$50' : `5000 ${currencyMeta.symbol}`}
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                data-autofocus
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 'var(--step-sm)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={logExpense}
                onChange={(e) => setLogExpense(e.target.checked)}
              />
              Отразить перевод в истории операций («В копилку», не расходует лимит бюджета)
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveGoalId(null)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary">
                Пополнить
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
};
