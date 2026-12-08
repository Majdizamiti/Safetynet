import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Transaction } from "../../shared/types";

function toTransaction(row: any): Transaction {
  return {
    id: row.id,
    profileId: row.profile_id,
    year: row.year,
    month: row.month,
    incomeTotal: row.income_total || 0,
    fixedExpensesTotal: row.fixed_expenses_total || 0,
    variableExpensesTotal: row.variable_expenses_total || 0,
    unexpectedExpensesTotal: row.unexpected_expenses_total || 0,
  };
}

export class TransactionRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(transaction: Omit<Transaction, "id">): Transaction {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO transactions (id, profile_id, year, month, income_total, fixed_expenses_total, variable_expenses_total, unexpected_expenses_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      transaction.profileId,
      transaction.year,
      transaction.month,
      transaction.incomeTotal || 0,
      transaction.fixedExpensesTotal || 0,
      transaction.variableExpensesTotal || 0,
      transaction.unexpectedExpensesTotal || 0
    );
    return { ...transaction, id };
  }

  findByProfileId(profileId: string): Transaction[] {
    const rows = this.db
      .prepare(
        "SELECT * FROM transactions WHERE profile_id = ? ORDER BY year DESC, month DESC"
      )
      .all(profileId) as any[];

    return rows.map(toTransaction);
  }
}
