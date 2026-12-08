/**
 * Financial Engine main entry point.
 * Orchestrates all calculation services.
 */

import { buildCashFlowLedger } from "./calculations/cashflow";
import { calculateSafetyCushion } from "./calculations/safety-cushion";
import { evaluateAffordability } from "./calculations/affordability";
import { runStressTest } from "./calculations/stress-test";
import { evaluateFinancialStatus } from "./calculations/status-evaluator";
import {
  Profile,
  Income,
  Expense,
  Savings,
  Debt,
  FinancialPlan,
  SafetyCushionResult,
  StressTestResult,
  FinancialEvaluation,
} from "../shared/types";

export class FinancialEngine {
  /**
   * Build the daily cash flow ledger for a profile.
   */
  static buildPlan({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    horizonDays,
    startDate,
  }: {
    profile: Profile;
    incomes: Income[];
    expenses: Expense[];
    savings: Savings;
    debts: Debt[];
    horizonDays?: number;
    startDate?: string;
  }): FinancialPlan {
    return buildCashFlowLedger({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      horizonDays,
      startDate,
    });
  }

  /**
   * Calculate safety cushion (weeks of survival).
   */
  static safetyCushion({
    savings,
    expenses,
  }: {
    savings: Savings;
    expenses: Expense[];
  }): SafetyCushionResult {
    return calculateSafetyCushion({ savings, expenses });
  }

  /**
   * Evaluate financial status deterministically.
   */
  static evaluateStatus({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    plan,
  }: {
    profile: Profile;
    incomes: Income[];
    expenses: Expense[];
    savings: Savings;
    debts: Debt[];
    plan: FinancialPlan;
  }): FinancialEvaluation {
    return evaluateFinancialStatus({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      plan,
    });
  }

  /**
   * Evaluate affordability of a purchase.
   */
  static affordability({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    purchaseAmount,
    purchaseDate,
    horizonDays,
    startDate,
  }: {
    profile: Profile;
    incomes: Income[];
    expenses: Expense[];
    savings: Savings;
    debts: Debt[];
    purchaseAmount: number;
    purchaseDate: string;
    horizonDays?: number;
    startDate?: string;
  }) {
    return evaluateAffordability({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      purchaseAmount,
      purchaseDate,
      horizonDays,
      startDate,
    });
  }

  /**
   * Run a stress test scenario.
   */
  static stressTest({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    scenario,
    horizonDays,
    startDate,
  }: {
    profile: Profile;
    incomes: Income[];
    expenses: Expense[];
    savings: Savings;
    debts: Debt[];
    scenario: {
      id: string;
      type: "income_loss" | "expense_spike";
      amount: number;
      startDate?: string;
      endDate?: string;
    };
    horizonDays?: number;
    startDate?: string;
  }): StressTestResult {
    return runStressTest({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      scenario,
      horizonDays,
      startDate,
    });
  }
}
