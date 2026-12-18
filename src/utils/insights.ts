import { CATEGORY_MAP } from '../data/categories';
import { getMonthKey } from '../data/seedData';
import type { BudgetSettings, RecurringPayment, SavingsGoal, Transaction } from '../types/finance';
import { formatMoney } from './format';

export interface SmartInsight {
  id: string;
  tone: 'positive' | 'warning' | 'info';
  text: string;
}

export interface FinancialHealthReport {
  score: number;
  label: string;
  tone: 'income' | 'info' | 'warning' | 'expense';
  insights: SmartInsight[];
}

export function computeFinancialHealth(
  transactions: Transaction[],
  goals: SavingsGoal[],
  recurring: RecurringPayment[],
  settings: BudgetSettings
): FinancialHealthReport {
  const currentMonth = getMonthKey();
  const todayDay = new Date().getDate();

  let monthIncome = 0;
  let monthSpending = 0;
  const monthByCat = new Map<string, number>();

  for (const tx of transactions) {
    if (!tx.date.startsWith(currentMonth)) continue;
    if (tx.type === 'income') {
      monthIncome += tx.amount;
    } else if (tx.categoryId !== 'savings_transfer') {
      monthSpending += tx.amount;
      monthByCat.set(tx.categoryId, (monthByCat.get(tx.categoryId) ?? 0) + tx.amount);
    }
  }

  // 1. Savings rate score (0..35)
  const savingsRate =
    monthIncome > 0 ? Math.round(((monthIncome - monthSpending) / monthIncome) * 100) : 0;
  let savingsPoints = 8;
  if (monthIncome === 0 && monthSpending === 0) savingsPoints = 20;
  else if (savingsRate >= 25) savingsPoints = 35;
  else if (savingsRate >= 15) savingsPoints = 28;
  else if (savingsRate >= 5) savingsPoints = 18;
  else if (savingsRate < 0) savingsPoints = 4;

  // 2. Budget adherence score (0..30)
  const budgetPct =
    settings.monthlyLimit > 0 ? Math.round((monthSpending / settings.monthlyLimit) * 100) : 0;
  let budgetPoints = 24;
  if (settings.monthlyLimit > 0) {
    if (budgetPct <= 75) budgetPoints = 30;
    else if (budgetPct <= 90) budgetPoints = 22;
    else if (budgetPct <= 100) budgetPoints = 14;
    else budgetPoints = 5;
  }

  // 3. Payment discipline score (0..20)
  const overdueBills = recurring.filter(
    (r) => !r.paidMonths.includes(currentMonth) && r.dayOfMonth < todayDay
  );
  const paymentPoints = Math.max(0, 20 - overdueBills.length * 8);

  // 4. Goals progress score (0..15)
  const totalSaved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
  const totalTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);
  const goalsPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 50;
  const goalsPoints = Math.round((goalsPct / 100) * 15);

  const score = Math.max(0, Math.min(100, savingsPoints + budgetPoints + paymentPoints + goalsPoints));

  let label = 'Зона риска';
  let tone: FinancialHealthReport['tone'] = 'expense';
  if (score >= 80) {
    label = 'Отлично';
    tone = 'income';
  } else if (score >= 62) {
    label = 'Хорошо';
    tone = 'info';
  } else if (score >= 42) {
    label = 'Внимание';
    tone = 'warning';
  }

  // Generate 3 live insights
  const insights: SmartInsight[] = [];

  if (monthIncome > 0) {
    if (savingsRate >= 20) {
      insights.push({
        id: 'savings',
        tone: 'positive',
        text: `Вы сохраняете ${savingsRate}% доходов этого месяца — выше здорового ориентира в 20%.`,
      });
    } else if (savingsRate >= 0) {
      insights.push({
        id: 'savings',
        tone: 'info',
        text: `Норма сбережений ${savingsRate}%. Попробуйте откладывать хотя бы 15–20% от дохода.`,
      });
    } else {
      insights.push({
        id: 'savings',
        tone: 'warning',
        text: `Расходы превышают доходы этого месяца на ${formatMoney(monthSpending - monthIncome, settings.currency)}.`,
      });
    }
  }

  // Top spending category this month
  const topEntry = [...monthByCat.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topEntry && monthSpending > 0) {
    const [catId, amount] = topEntry;
    const share = Math.round((amount / monthSpending) * 100);
    const catName = CATEGORY_MAP[catId]?.label ?? 'Прочее';
    insights.push({
      id: 'top-cat',
      tone: share >= 55 ? 'warning' : 'info',
      text: `Крупнейшая статья месяца — «${catName}» (${share}% трат).`,
    });
  }

  if (overdueBills.length > 0) {
    insights.push({
      id: 'overdue',
      tone: 'warning',
      text: `Есть просроченные счета (${overdueBills.length} шт.) — проверьте Календарь платежей.`,
    });
  } else if (goals.length > 0) {
    const closest = [...goals]
      .filter((g) => g.currentAmount < g.targetAmount)
      .sort((a, b) => b.currentAmount / b.targetAmount - a.currentAmount / a.targetAmount)[0];
    if (closest) {
      const left = closest.targetAmount - closest.currentAmount;
      insights.push({
        id: 'goal',
        tone: 'positive',
        text: `До цели «${closest.title}» осталось ${formatMoney(left, settings.currency)}.`,
      });
    } else {
      insights.push({
        id: 'goal',
        tone: 'positive',
        text: 'Все активные финансовые цели уже достигнуты!',
      });
    }
  }

  return { score, label, tone, insights: insights.slice(0, 3) };
}
