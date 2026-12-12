import { clsx, type ClassValue } from "clsx"
import { Account, Transaction } from "./data"
import { parseISO, addMonths, format } from "date-fns"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}


export function getEffectiveMonth(txDate: string, accountId: string | undefined, accounts: Account[]): string {
  if (!txDate || typeof txDate !== 'string') return '';
  if (!accountId) return txDate.substring(0, 7);
  
  const account = accounts.find(a => a.id === accountId);
  if (!account || account.type !== 'credit-card' || !account.statementDate) {
    return txDate.substring(0, 7);
  }

  const txDay = parseInt(txDate.substring(8, 10), 10);
  if (txDay > account.statementDate) {
    try {
      const parsed = parseISO(txDate);
      if (!isNaN(parsed.getTime())) {
        const nextMonth = addMonths(parsed, 1);
        return format(nextMonth, 'yyyy-MM');
      }
    } catch {}
  }
  
  return txDate.substring(0, 7);
}

export function getTransactionsForMonth(
  transactions: Transaction[],
  monthStr: string,
  accounts: Account[]
): Transaction[] {
  const result: Transaction[] = [];

  // 1. Direct transactions in this effective month
  for (const tx of transactions) {
    if (!tx.date || typeof tx.date !== 'string') continue;
    const effMonth = getEffectiveMonth(tx.date, tx.accountId, accounts);
    if (effMonth === monthStr) {
      result.push(tx);
    }
  }

  // 2. Recurring transactions from previous months
  for (const tx of transactions) {
    if (!tx.isRecurring || !tx.date || typeof tx.date !== 'string') continue;
    if (tx.skippedMonths && Array.isArray(tx.skippedMonths) && tx.skippedMonths.includes(monthStr)) {
      continue;
    }
    const startEffMonth = getEffectiveMonth(tx.date, tx.accountId, accounts);
    if (startEffMonth && startEffMonth < monthStr) {
      const virtualId = `${tx.id}_rec_${monthStr}`;
      const alreadyHasDirect = transactions.some(
        other => other.id === virtualId || (other.installmentDetails?.originalTransactionId === tx.id && getEffectiveMonth(other.date, other.accountId, accounts) === monthStr)
      );

      if (!alreadyHasDirect) {
        const originalDay = parseInt(tx.date.substring(8, 10), 10) || 1;
        const [y, m] = monthStr.split('-').map(Number);
        const daysInMonth = new Date(y, m, 0).getDate();
        const clampedDay = Math.min(originalDay, daysInMonth);
        const dayStr = String(clampedDay).padStart(2, '0');
        const projectedDate = `${monthStr}-${dayStr}`;

        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const projectedTx: Transaction = {
          ...tx,
          id: virtualId,
          date: projectedDate,
          isApplied: projectedDate <= todayStr,
          isRecurring: true,
        };
        result.push(projectedTx);
      }
    }
  }

  return result;
}
