/**
 * Evaluation repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { FinancialEvaluation, FinancialStatus } from "../../shared/types";

function toEvaluation(row: any): FinancialEvaluation {
  return {
    financialStatus: (row.financial_status as FinancialStatus) || "STABLE",
    financialHealth: row.financial_health,
    riskLevel: row.risk_level,
    debtToIncomeRatio: row.debt_to_income_ratio || 0,
    riskFactors: JSON.parse(row.risk_factors || "[]"),
    recommendations: JSON.parse(row.recommendations || "[]"),
  };
}

export class EvaluationRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(evaluation: Omit<FinancialEvaluation, "id"> & { planId: string }): string {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO evaluations (id, plan_id, financial_status, financial_health, risk_level, debt_to_income_ratio, risk_factors, recommendations, generated_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      evaluation.planId,
      evaluation.financialStatus || "STABLE",
      evaluation.financialHealth,
      evaluation.riskLevel,
      evaluation.debtToIncomeRatio || 0,
      JSON.stringify(evaluation.riskFactors),
      JSON.stringify(evaluation.recommendations),
      "engine",
      this.now()
    );
    return id;
  }

  findByPlanId(planId: string): FinancialEvaluation | null {
    const row = this.db
      .prepare(`SELECT * FROM evaluations WHERE plan_id = ? ORDER BY created_at DESC LIMIT 1`)
      .get(planId) as any;
    if (!row) return null;
    return toEvaluation(row);
  }
}
