import { CATEGORY_MAP, CURRENCIES, PAYMENT_METHOD_LABELS } from '../data/categories';
import type { BudgetSettings, RecurringPayment, SavingsGoal, Transaction } from '../types/finance';
import { convertFromRub } from './format';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  currency: BudgetSettings['currency']
): void {
  const meta = CURRENCIES[currency];
  const headers = ['Дата', 'Тип', 'Категория', 'Название', `Сумма (${meta.code})`, 'Способ оплаты', 'Заметка'];
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => {
      const converted = convertFromRub(tx.amount, currency);
      const signedVal = tx.type === 'income' ? converted : -converted;
      const amountStr =
        currency === 'RUB' || currency === 'KZT' ? String(Math.round(signedVal)) : signedVal.toFixed(2);
      return [
        tx.date,
        tx.type === 'income' ? 'Доход' : 'Расход',
        CATEGORY_MAP[tx.categoryId]?.label ?? tx.categoryId,
        tx.title,
        amountStr,
        PAYMENT_METHOD_LABELS[tx.paymentMethod],
        tx.note ?? '',
      ]
        .map(escapeCsvCell)
        .join(';');
    });

  // UTF-8 BOM so Microsoft Excel opens Russian Cyrillic cleanly
  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(';'), ...rows].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(csv, `finflow-report-${stamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportFullJson(payload: {
  transactions: Transaction[];
  goals: SavingsGoal[];
  recurring: RecurringPayment[];
  settings: BudgetSettings;
}): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const json = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'FinFlow Personal Finance',
      ...payload,
    },
    null,
    2
  );
  downloadBlob(json, `finflow-backup-${stamp}.json`, 'application/json;charset=utf-8;');
}
