/**
 * Daily Cash Flow Ledger calculation.
 * Pure deterministic function: same inputs always produce same outputs.
 * All monetary values in millimes (integers).
 */

import {
  Millimes,
  Income,
  Expense,
  Savings,
  PlanDay,
  DayStatus,
  FinancialPlan,
  Profile,
  Debt,
} from "../../shared/types";
import { RULES_VERSION, ENGINE_VERSION, DEFAULT_HORIZON_DAYS } from "../../shared/constants";

/**
 * Generate a date range from startDate for horizonDays days.
 * Uses local calendar dates to avoid UTC shifts that can put the
 * forecast into the past.
 */
function generateDates(startDate: string, horizonDays: number): string[] {
  const dates: string[] = [];
  const start = new Date(startDate + "T00:00:00");
  for (let i = 0; i < horizonDays; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dates.push(toLocalDateString(d));
  }
  return dates;
}

/**
 * Format a Date as a local YYYY-MM-DD string.
 */
function toLocalDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Current local date as YYYY-MM-DD.
 */
export function getTodayLocalDate(): string {
  return toLocalDateString(new Date());
}

/**
 * Check if a recurring transaction occurs on a given date.
 * For recurring monthly transactions, we match on day-of-month.
 * For one-time transactions, we check startDate <= date <= endDate (or just startDate if no endDate).
 */
function isTransactionActive(
  transaction: { startDate: string; endDate?: string; isRecurring: boolean; dayOfMonth?: number },
  targetDate: string
): boolean {
  const tStart = new Date(transaction.startDate + "T00:00:00");
  const tEnd = transaction.endDate ? new Date(transaction.endDate + "T00:00:00") : null;
  const target = new Date(targetDate + "T00:00:00");

  if (transaction.isRecurring) {
    // Recurring: active every month on dayOfMonth, from startDate onwards
    if (target < tStart) return false;
    if (tEnd && target > tEnd) return false;
    // Clamp day-of-month to the last day of the month (e.g. day 31 -> Feb 28/29)
    const daysInMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const effectiveDay = Math.min(Number(transaction.dayOfMonth ?? 1) || 1, daysInMonth);
    return target.getDate() === effectiveDay;
  } else {
    // One-time: active only on the specific start date (or within range if endDate)
    const targetStr = targetDate;
    const startStr = transaction.startDate;
    if (targetStr === startStr) return true;
    if (tEnd && target >= tStart && target <= tEnd) return true;
    return false;
  }
}

/**
 * Get income amount for a specific date.
 */
function getIncomeForDate(incomes: Income[], date: string): Millimes {
  let total = 0;
  for (const inc of incomes) {
    if (isTransactionActive(inc, date)) {
      total += inc.amount;
    }
  }
  return total;
}

/**
 * Get expenses amount for a specific date.
 */
function getExpensesForDate(expenses: Expense[], date: string): Millimes {
  let total = 0;
  for (const exp of expenses) {
    if (isTransactionActive(exp, date)) {
      total += exp.amount;
    }
  }
  return total;
}

/**
 * Monthly debt payments are treated as essential outflows on the payment day
 * derived from each debt's start date (capped at the 28th).
 */
function getDebtPaymentForDate(debts: Debt[], date: string): Millimes {
  const day = new Date(date + "T00:00:00").getDate();
  let total = 0;
  for (const debt of debts) {
    if (date < debt.startDate) continue;
    const paymentDay = Math.min(Number(debt.startDate.split("-")[2]) || 5, 28);
    if (paymentDay === day) total += debt.monthlyPayment;
  }
  return total;
}

/**
 * Get the labels of events active on a specific date.
 */
function getEventsForDate(
  incomes: Income[],
  expenses: Expense[],
  debts: Debt[],
  date: string
): string[] {
  const events: string[] = [];
  for (const inc of incomes) {
    if (isTransactionActive(inc, date)) {
      events.push(`+ ${inc.label}`);
    }
  }
  for (const exp of expenses) {
    if (isTransactionActive(exp, date)) {
      events.push(`- ${exp.label}`);
    }
  }
  if (getDebtPaymentForDate(debts, date) > 0) {
    events.push("- Remboursement de crédit");
  }
  return events;
}

/**
 * Determine the status of a plan day.
 */
function getDayStatus(
  closingBalance: Millimes,
  essentialExpensesRemaining: Millimes,
  isNegative: boolean
): DayStatus {
  if (isNegative) return DayStatus.NEGATIVE;
  if (closingBalance < essentialExpensesRemaining) return DayStatus.RED;
  if (closingBalance < essentialExpensesRemaining * 1.5) return DayStatus.YELLOW;
  return DayStatus.GREEN;
}

/**
 * Get essential expenses remaining after a given date until next income.
 * Range semantics: (fromDate, toDate] — excludes 'fromDate' itself.
 */
function getEssentialExpensesRemaining(
  expenses: Expense[],
  fromDate: string,
  toDate: string
): Millimes {
  let total = 0;
  const from = new Date(fromDate + "T00:00:00");
  const to = new Date(toDate + "T00:00:00");
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    const dateStr = toLocalDateString(d);
    if (dateStr <= fromDate) continue;
    for (const exp of expenses) {
      if (exp.category !== "essential") continue;
      if (isTransactionActive(exp, dateStr)) {
        // For recurring, count once per occurrence; for simplicity count once
        total += exp.amount;
        break;
      }
    }
  }
  return total;
}

/**
 * Build the daily cash flow ledger.
 */
export function buildCashFlowLedger({
  profile,
  incomes,
  expenses,
  savings,
  debts,
  horizonDays = DEFAULT_HORIZON_DAYS,
  startDate = getTodayLocalDate(),
}: {
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  savings: Savings;
  debts: Debt[];
  horizonDays?: number;
  startDate?: string;
}): FinancialPlan {
  const dates = generateDates(startDate, horizonDays);
  const days: PlanDay[] = [];

  // Initial balance: available savings
  let runningBalance = savings.available;

  // Track total essential expenses for the month
  const essentialExpensesMonthly =
    expenses
      .filter((e) => e.category === "essential" && e.isRecurring)
      .reduce((sum, e) => sum + e.amount, 0) +
    debts.reduce((sum, d) => sum + d.monthlyPayment, 0);

  // Find next income date
  let nextIncomeDate = "";
  let nextIncomeAmount = 0;
  for (const inc of incomes) {
    if (inc.isRecurring) {
      const nextOccurrence = getNextOccurrence(inc.startDate, inc.dayOfMonth, startDate);
      if (nextOccurrence) {
        nextIncomeDate = nextOccurrence;
        nextIncomeAmount = inc.amount;
        break;
      }
    }
  }

  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    const income = getIncomeForDate(incomes, date);
    const expense = getExpensesForDate(expenses, date) + getDebtPaymentForDate(debts, date);
    const events = getEventsForDate(incomes, expenses, debts, date);

    const openingBalance = runningBalance;
    const closingBalance = openingBalance + income - expense;
    runningBalance = closingBalance;

    // Calculate essential expenses remaining until next income
    let essentialRemaining = 0;
    if (nextIncomeDate && date < nextIncomeDate) {
      essentialRemaining = getEssentialExpensesRemaining(expenses, date, nextIncomeDate);
    } else if (i < dates.length - 1) {
      // After next income, look ahead to next income occurrence
      essentialRemaining = essentialExpensesMonthly;
    }

    const isNegative = closingBalance < 0;
    const status = getDayStatus(closingBalance, essentialRemaining, isNegative);

    days.push({
      date,
      openingBalance,
      income,
      expenses: expense,
      events,
      closingBalance,
      status,
    });
  }

  // Find lowest balance
  let lowestBalance = days[0]?.closingBalance ?? 0;
  let lowestBalanceDate = days[0]?.date ?? startDate;
  let redDay: string | undefined;

  for (const day of days) {
    if (day.closingBalance < lowestBalance) {
      lowestBalance = day.closingBalance;
      lowestBalanceDate = day.date;
    }
    // The first financial danger day: projected balance below essentials OR negative
    if (
      !redDay &&
      (day.status === DayStatus.RED || day.status === DayStatus.NEGATIVE)
    ) {
      redDay = day.date;
    }
  }

  // Red day details (date, projected balance, essentials remaining, next income, reason)
  let redDayInfo: FinancialPlan["redDayInfo"] = null;
  if (redDay) {
    const redDayData = days.find((d) => d.date === redDay)!;
    const essentialRemaining =
      nextIncomeDate && redDay < nextIncomeDate
        ? getEssentialExpensesRemaining(expenses, redDay, nextIncomeDate)
        : essentialExpensesMonthly;
    const negative = redDayData.closingBalance < 0;
    const reason = negative
      ? `Solde projeté négatif (${redDayData.closingBalance} millimes)`
      : `Solde projeté (${redDayData.closingBalance} millimes) insuffisant pour couvrir les dépenses essentielles restantes (${essentialRemaining} millimes) avant le prochain revenu${nextIncomeDate ? ` (${nextIncomeDate})` : ""}`;
    redDayInfo = {
      date: redDay,
      projectedBalance: redDayData.closingBalance,
      essentialExpensesRemaining: essentialRemaining,
      nextIncomeDate: nextIncomeDate || null,
      reason,
    };
  }

  // Events responsible for the lowest projected balance
  const lowestBalanceDay = days.find((d) => d.date === lowestBalanceDate);
  const lowestBalanceEvents = Array.isArray(lowestBalanceDay?.events) ? lowestBalanceDay!.events : [];

  // Projected balance end of month (last day)
  const projectedBalanceEndOfMonth = days[days.length - 1]?.closingBalance ?? 0;

  // Collect assumptions from estimated inputs (never invent values)
  const assumptions = expenses
    .filter((e) => e.confidence && e.confidence !== "known")
    .map((e) => ({
      description: `${e.label} (estimation)`,
      estimatedValue: e.estimatedMin ?? e.amount,
      confidence: e.confidence,
    }));

  // Monthly financial balance indicators (deterministic aggregates over the horizon inputs)
  const monthlyIncome = (incomes ?? [])
    .filter((i) => i.isRecurring)
    .reduce((sum, i) => sum + i.amount, 0);
  // Monthly aggregates only include recurring items: one-off events are part of
  // the daily ledger but must not create a phantom recurring surplus/deficit.
  const essentialExpensesMonthlyTotal = expenses
    .filter((e) => e.isRecurring)
    .filter((e) => e.isEssential || e.category === "essential")
    .reduce((sum, e) => sum + e.amount, 0);
  const variableExpensesMonthlyTotal = expenses
    .filter((e) => e.isRecurring)
    .filter((e) => !(e.isEssential || e.category === "essential"))
    .reduce((sum, e) => sum + e.amount, 0);
  const debtPaymentsMonthly = (debts ?? []).reduce((sum, d) => sum + d.monthlyPayment, 0);
  const netCashflowMonthly = monthlyIncome - essentialExpensesMonthlyTotal - variableExpensesMonthlyTotal - debtPaymentsMonthly;

  const inputHash = `${profile.id}:${incomes.length}:${expenses.length}:${debts.length}:${savings.available}:${horizonDays}:${startDate}`;

  return {
    id: "", // set by caller
    profileId: profile.id,
    version: 1,
    horizonStart: startDate,
    horizonEnd: dates[dates.length - 1] ?? startDate,
    rulesVersion: RULES_VERSION,
    engineVersion: ENGINE_VERSION,
    inputHash,
    days,
    lowestBalance,
    lowestBalanceDate,
    redDay,
    projectedBalanceEndOfMonth,
    essentialExpensesRemaining: essentialExpensesMonthly,
    nextIncomeDate,
    nextIncomeAmount,
    monthlyIncome,
    essentialExpensesMonthly: essentialExpensesMonthlyTotal,
    variableExpensesMonthly: variableExpensesMonthlyTotal,
    debtPaymentsMonthly,
    netCashflowMonthly,
    startingBalance: savings.available,
    horizonDays,
    assumptions,
    redDayInfo,
    lowestBalanceEvents,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Get the next occurrence of a recurring monthly transaction.
 */
function getNextOccurrence(
  startDate: string,
  dayOfMonth: number,
  fromDate: string
): string | null {
  const start = new Date(startDate + "T00:00:00");
  const from = new Date(fromDate + "T00:00:00");

  // Try the dayOfMonth in the current month of 'from'
  let candidate = new Date(from.getFullYear(), from.getMonth(), dayOfMonth);
  if (candidate < from) {
    // Move to next month
    candidate = new Date(from.getFullYear(), from.getMonth() + 1, dayOfMonth);
  }

  // Ensure candidate is not before startDate
  if (candidate < start) {
    candidate = new Date(start.getFullYear(), start.getMonth(), dayOfMonth);
    if (candidate < start) {
      candidate = new Date(start.getFullYear(), start.getMonth() + 1, dayOfMonth);
    }
  }

  return toLocalDateString(candidate);
}