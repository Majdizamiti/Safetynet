/**
 * Expense repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Expense } from "../../shared/types";

function toExpense(row: any): Expense {
  return {
    id: row.id,
    profileId: row.profile_id,
    label: row.label,
    amount: row.amount,
    dayOfMonth: row.day_of_month,
    isRecurring: row.is_recurring === 1,
    category: row.category,
    expenseGroup: row.expense_group || "fixed",
    confidence: row.confidence,
    estimatedMin: row.estimated_min,
    estimatedMax: row.estimated_max,
    isEssential: Boolean(row.is_essential ?? (row.category === "essential")),
    paymentFrequency: row.payment_frequency || "monthly",
    nextPaymentDate: row.next_payment_date,
    startDate: row.start_date,
    endDate: row.end_date,
  };
}

export class ExpenseRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(expense: Omit<Expense, "id">): Expense {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO expenses (id, profile_id, label, amount, day_of_month, is_recurring, category, expense_group, confidence, estimated_min, estimated_max, is_essential, payment_frequency, next_payment_date, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      expense.profileId,
      expense.label,
      expense.amount,
      expense.dayOfMonth,
      expense.isRecurring ? 1 : 0,
      expense.category,
      expense.expenseGroup || "fixed",
      expense.confidence,
      expense.estimatedMin ?? null,
      expense.estimatedMax ?? null,
      (expense.isEssential ?? expense.category === "essential") ? 1 : 0,
      expense.paymentFrequency || "monthly",
      expense.nextPaymentDate ?? null,
      expense.startDate,
      expense.endDate ?? null
    );
    return { ...expense, id };
  }

  findByProfileId(profileId: string): Expense[] {
    const rows = this.db
      .prepare(`SELECT * FROM expenses WHERE profile_id = ?`)
      .all(profileId) as any[];
    return rows.map(toExpense);
  }

  deleteByProfileId(profileId: string): void {
    this.db.prepare(`DELETE FROM expenses WHERE profile_id = ?`).run(profileId);
  }
}
