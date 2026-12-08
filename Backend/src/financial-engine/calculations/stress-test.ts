/**
 * Stress Test calculation.
 * Simulates adverse scenarios and compares with baseline.
 */

import {
  Millimes,
  FinancialPlan,
  Income,
  Expense,
  Savings,
  Profile,
  Debt,
  StressTestResult,
} from "../../shared/types";
import { buildCashFlowLedger, getTodayLocalDate } from "./cashflow";

export function runStressTest({
  profile,
  incomes,
  expenses,
  savings,
  debts,
  scenario,
  horizonDays = 90,
  startDate = getTodayLocalDate(),
}: {
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  savings: Savings;
  debts: Debt[];
  scenario: {
    id: string;
    type: "income_loss" | "expense_spike";
    amount: Millimes;
    startDate?: string;
    endDate?: string;
  };
  horizonDays?: number;
  startDate?: string;
}): StressTestResult {
  // Baseline plan
  const planBefore = buildCashFlowLedger({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    horizonDays,
    startDate,
  });

  // Apply scenario modifications
  let modifiedIncomes = [...incomes];
  let modifiedExpenses = [...expenses];

  if (scenario.type === "income_loss") {
    // Reduce or eliminate income during the stress period
    const stressStart = scenario.startDate || startDate;
    const stressEnd = scenario.endDate || horizonEnd(horizonDays, startDate);

    modifiedIncomes = incomes.map((inc) => {
      // If income falls within stress period, reduce it
      return {
        ...inc,
        amount: Math.max(0, inc.amount - scenario.amount), // could go negative, clamped later
      };
    });
  } else if (scenario.type === "expense_spike") {
    // Add a one-time expense
    modifiedExpenses.push({
      id: "stress_expense",
      profileId: profile.id,
      label: "Choc financier: " + scenario.id,
      amount: scenario.amount,
      dayOfMonth: Math.max(1, Number((scenario.startDate || startDate).split("-")[2]) || 1),
      isRecurring: false,
      category: "discretionary",
      confidence: "known",
      isEssential: false,
      startDate: scenario.startDate || startDate,
      endDate: scenario.startDate || startDate,
    });
  }

  const planAfter = buildCashFlowLedger({
    profile,
    incomes: modifiedIncomes,
    expenses: modifiedExpenses,
    savings,
    debts,
    horizonDays,
    startDate,
  });

  const impactOnLowestBalance =
    planAfter.lowestBalance - planBefore.lowestBalance;

  let newRedDay: string | undefined;
  if (!planBefore.redDay && planAfter.redDay) {
    newRedDay = planAfter.redDay;
  }

  return {
    scenarioId: scenario.id,
    planBefore,
    planAfter,
    impactOnLowestBalance,
    newRedDay,
  };
}

function horizonEnd(days: number, start: string): string {
  const d = new Date(start + "T00:00:00");
  d.setDate(d.getDate() + days - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}