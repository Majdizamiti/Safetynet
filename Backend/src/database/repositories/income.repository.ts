/**
 * Income repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Income } from "../../shared/types";

function toIncome(row: any): Income {
  return {
    id: row.id,
    profileId: row.profile_id,
    label: row.label,
    amount: row.amount,
    dayOfMonth: row.day_of_month,
    isRecurring: row.is_recurring === 1,
    incomeType: row.income_type || "salary",
    reliability: row.reliability || "stable",
    paymentFrequency: row.payment_frequency || "monthly",
    nextPaymentDate: row.next_payment_date,
    startDate: row.start_date,
    endDate: row.end_date,
  };
}

export class IncomeRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(income: Omit<Income, "id">): Income {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO incomes (id, profile_id, label, amount, day_of_month, is_recurring, income_type, reliability, payment_frequency, next_payment_date, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      income.profileId,
      income.label,
      income.amount,
      income.dayOfMonth,
      income.isRecurring ? 1 : 0,
      income.incomeType || "salary",
      income.reliability || "stable",
      income.paymentFrequency || "monthly",
      income.nextPaymentDate ?? null,
      income.startDate,
      income.endDate ?? null
    );
    return { ...income, id };
  }

  findByProfileId(profileId: string): Income[] {
    const rows = this.db
      .prepare(`SELECT * FROM incomes WHERE profile_id = ?`)
      .all(profileId) as any[];
    return rows.map(toIncome);
  }

  deleteByProfileId(profileId: string): void {
    this.db.prepare(`DELETE FROM incomes WHERE profile_id = ?`).run(profileId);
  }
}
