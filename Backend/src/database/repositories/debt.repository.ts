/**
 * Debt repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Debt } from "../../shared/types";

function toDebt(row: any): Debt {
  return {
    id: row.id,
    profileId: row.profile_id,
    label: row.label,
    debtType: row.debt_type || "personal_loan",
    totalAmount: row.total_amount,
    monthlyPayment: row.monthly_payment,
    interestRate: row.interest_rate,
    remainingMonths: row.remaining_months,
    nextPaymentDate: row.next_payment_date,
    status: row.status || "active",
    startDate: row.start_date,
  };
}

export class DebtRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(debt: Omit<Debt, "id">): Debt {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO debts (id, profile_id, label, debt_type, total_amount, monthly_payment, interest_rate, remaining_months, next_payment_date, status, start_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      debt.profileId,
      debt.label,
      debt.debtType || "personal_loan",
      debt.totalAmount,
      debt.monthlyPayment,
      debt.interestRate,
      debt.remainingMonths,
      debt.nextPaymentDate ?? null,
      debt.status || "active",
      debt.startDate
    );
    return { ...debt, id };
  }

  findByProfileId(profileId: string): Debt[] {
    const rows = this.db
      .prepare(`SELECT * FROM debts WHERE profile_id = ?`)
      .all(profileId) as any[];
    return rows.map(toDebt);
  }
}
