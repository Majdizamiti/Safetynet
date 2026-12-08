/**
 * Financial plan repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { FinancialPlan, PlanDay } from "../../shared/types";

function toPlanDay(row: any): PlanDay {
  return {
    date: row.date,
    openingBalance: row.opening_balance,
    income: row.income,
    expenses: row.expenses,
    events: JSON.parse(row.events || "[]"),
    closingBalance: row.closing_balance,
    status: row.status,
  };
}

function toFinancialPlan(row: any): FinancialPlan {
  return {
    id: row.id,
    profileId: row.profile_id,
    version: row.version,
    horizonStart: row.horizon_start,
    horizonEnd: row.horizon_end,
    horizonDays: row.horizon_days ?? 90,
    rulesVersion: row.rules_version,
    engineVersion: row.engine_version,
    inputHash: row.input_hash,
    days: [],
    startingBalance: row.starting_balance ?? 0,
    lowestBalance: row.lowest_balance ?? 0,
    lowestBalanceDate: row.lowest_balance_date ?? undefined,
    redDay: row.red_day ?? undefined,
    projectedBalanceEndOfMonth: row.projected_balance_end_of_month ?? 0,
    essentialExpensesRemaining: row.essential_expenses_remaining ?? 0,
    nextIncomeDate: row.next_income_date ?? undefined,
    nextIncomeAmount: row.next_income_amount ?? 0,
    monthlyIncome: row.monthly_income ?? 0,
    essentialExpensesMonthly: row.essential_expenses_monthly ?? 0,
    variableExpensesMonthly: row.variable_expenses_monthly ?? 0,
    debtPaymentsMonthly: row.debt_payments_monthly ?? 0,
    netCashflowMonthly: row.net_cashflow_monthly ?? 0,
    createdAt: row.created_at,
  };
}

export class PlanRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(plan: Omit<FinancialPlan, "id" | "days">): FinancialPlan {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO financial_plans (
        id, profile_id, version, horizon_start, horizon_end, horizon_days,
        rules_version, engine_version, input_hash, starting_balance,
        lowest_balance, lowest_balance_date, red_day,
        projected_balance_end_of_month, essential_expenses_remaining,
        next_income_date, next_income_amount, monthly_income,
        essential_expenses_monthly, variable_expenses_monthly,
        debt_payments_monthly, net_cashflow_monthly, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      plan.profileId,
      plan.version,
      plan.horizonStart,
      plan.horizonEnd,
      plan.horizonDays ?? 90,
      plan.rulesVersion,
      plan.engineVersion,
      plan.inputHash,
      plan.startingBalance ?? 0,
      plan.lowestBalance ?? 0,
      plan.lowestBalanceDate ?? null,
      plan.redDay ?? null,
      plan.projectedBalanceEndOfMonth ?? 0,
      plan.essentialExpensesRemaining ?? 0,
      plan.nextIncomeDate ?? null,
      plan.nextIncomeAmount ?? 0,
      plan.monthlyIncome ?? 0,
      plan.essentialExpensesMonthly ?? 0,
      plan.variableExpensesMonthly ?? 0,
      plan.debtPaymentsMonthly ?? 0,
      plan.netCashflowMonthly ?? 0,
      plan.createdAt
    );
    return { ...plan, id, days: [] };
  }

  findByProfileId(profileId: string): FinancialPlan[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM financial_plans WHERE profile_id = ? ORDER BY created_at DESC`
      )
      .all(profileId) as any[];
    return rows.map(toFinancialPlan);
  }

  findLatestByProfileId(profileId: string): FinancialPlan | null {
    const row = this.db
      .prepare(
        `SELECT * FROM financial_plans WHERE profile_id = ? ORDER BY created_at DESC LIMIT 1`
      )
      .get(profileId) as any;
    if (!row) return null;
    const plan = toFinancialPlan(row);
    plan.days = this.findDays(row.id);
    return plan;
  }

  findDays(planId: string): PlanDay[] {
    const rows = this.db
      .prepare(`SELECT * FROM plan_days WHERE plan_id = ? ORDER BY date ASC`)
      .all(planId) as any[];
    return rows.map(toPlanDay);
  }

  saveDays(planId: string, days: PlanDay[]): void {
    const stmt = this.db.prepare(
      `INSERT INTO plan_days (id, plan_id, date, opening_balance, income, expenses, events, closing_balance, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const tx = this.db.transaction(() => {
      for (const day of days) {
        stmt.run(
          this.generateId(),
          planId,
          day.date,
          day.openingBalance,
          day.income,
          day.expenses,
          JSON.stringify(day.events),
          day.closingBalance,
          day.status,
          this.now()
        );
      }
    });
    tx();
  }
}