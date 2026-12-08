import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { FinancialGoal } from "../../shared/types";

function toFinancialGoal(row: any): FinancialGoal {
  return {
    id: row.id,
    profileId: row.profile_id,
    title: row.title,
    targetAmount: row.target_amount,
    currentSavedAmount: row.current_saved_amount || 0,
    targetDate: row.target_date,
    monthlySavingsTarget: row.monthly_savings_target || 0,
    priority: row.priority || "medium",
    createdAt: row.created_at,
  };
}

export class FinancialGoalRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(goal: Omit<FinancialGoal, "id">): FinancialGoal {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO financial_goals (id, profile_id, title, target_amount, current_saved_amount, target_date, monthly_savings_target, priority)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      goal.profileId,
      goal.title,
      goal.targetAmount,
      goal.currentSavedAmount || 0,
      goal.targetDate,
      goal.monthlySavingsTarget || 0,
      goal.priority || "medium"
    );
    return { ...goal, id };
  }

  findByProfileId(profileId: string): FinancialGoal[] {
    const rows = this.db
      .prepare(
        "SELECT * FROM financial_goals WHERE profile_id = ? ORDER BY priority DESC"
      )
      .all(profileId) as any[];

    return rows.map(toFinancialGoal);
  }
}
