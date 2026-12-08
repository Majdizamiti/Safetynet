/**
 * Plan Service - builds deterministic financial plans and persists them.
 * Every profile/financial change rebuilds the 90-day cash-flow plan so the
 * dashboard always reflects the latest data.
 */

import { getDatabase } from "../database";
import { PlanRepository } from "../database/repositories";
import { FinancialEngine } from "../financial-engine";
import { getTodayLocalDate } from "../financial-engine/calculations/cashflow";
import { DEFAULT_HORIZON_DAYS } from "../shared/constants";
import { FinancialPlan, Profile, Income, Expense, Debt, Savings } from "../shared/types";

export interface PlanInputs {
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  savings: Savings;
  debts: Debt[];
}

export class PlanService {
  private planRepo = new PlanRepository(getDatabase());

  /** Build a fresh plan, persist it with its daily ledger, and return it. */
  rebuild(inputs: PlanInputs): FinancialPlan {
    const plan = FinancialEngine.buildPlan({
      ...inputs,
      horizonDays: inputs.profile?.horizonDays ?? DEFAULT_HORIZON_DAYS,
      startDate: getTodayLocalDate(),
    });

    const saved = this.planRepo.create({
      profileId: plan.profileId,
      version: plan.version,
      horizonStart: plan.horizonStart,
      horizonEnd: plan.horizonEnd,
      horizonDays: plan.horizonDays ?? inputs.profile?.horizonDays ?? DEFAULT_HORIZON_DAYS,
      rulesVersion: plan.rulesVersion,
      engineVersion: plan.engineVersion,
      inputHash: plan.inputHash,
      startingBalance: plan.startingBalance,
      lowestBalance: plan.lowestBalance,
      lowestBalanceDate: plan.lowestBalanceDate,
      redDay: plan.redDay,
      projectedBalanceEndOfMonth: plan.projectedBalanceEndOfMonth,
      essentialExpensesRemaining: plan.essentialExpensesRemaining,
      nextIncomeDate: plan.nextIncomeDate,
      nextIncomeAmount: plan.nextIncomeAmount,
      monthlyIncome: plan.monthlyIncome,
      essentialExpensesMonthly: plan.essentialExpensesMonthly,
      variableExpensesMonthly: plan.variableExpensesMonthly,
      debtPaymentsMonthly: plan.debtPaymentsMonthly,
      netCashflowMonthly: plan.netCashflowMonthly,
      createdAt: plan.createdAt,
    });

    this.planRepo.saveDays(saved.id!, plan.days);

    // Return the full deterministic plan (computed indicators included), persisted id attached
    return { ...plan, id: saved.id, days: plan.days };
  }
}
