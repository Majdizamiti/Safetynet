/**
 * Safety Cushion calculation.
 * Answers: "If your income stopped today, how many weeks could you survive?"
 */

import { Millimes, Savings, Expense, SafetyCushionResult } from "../../shared/types";
import {
  SAFETY_CUSHION_MONTHS_TARGET,
  WEEKS_PER_YEAR,
  MONTHS_PER_YEAR,
} from "../../shared/constants";

export function calculateSafetyCushion({
  savings,
  expenses,
}: {
  savings: Savings;
  expenses: Expense[];
}): SafetyCushionResult {
  const availableSavings = savings.available;
  const reservedForFuture = savings.reservedForFuture;

  // Essential monthly expenses (recurring essentials)
  const essentialExpensesMonthly = expenses
    .filter(
      (e) => e.category === "essential" && e.isRecurring
    )
    .reduce((sum, e) => sum + e.amount, 0);

  // Weekly essential expenses
  const essentialExpensesWeekly = Math.round(
    (essentialExpensesMonthly * MONTHS_PER_YEAR) / WEEKS_PER_YEAR
  );

  // Weeks of survival
  const weeksOfSurvival =
    essentialExpensesWeekly > 0
      ? Math.floor(availableSavings / essentialExpensesWeekly)
      : 0;

  // Emergency fund target: 3 months of essential expenses
  const emergencyFundTarget = essentialExpensesMonthly * SAFETY_CUSHION_MONTHS_TARGET;

  // Amount still to save
  const amountToSave = Math.max(0, emergencyFundTarget - availableSavings);

  return {
    target: emergencyFundTarget,
    current: availableSavings,
    status: weeksOfSurvival >= 12 ? "STABLE" : weeksOfSurvival >= 4 ? "WARNING" : "CRITICAL",
    availableSavings,
    essentialExpensesMonthly,
    essentialExpensesWeekly,
    weeksOfSurvival,
    emergencyFundTarget,
    amountToSave,
  };
}