/**
 * Savings repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Savings } from "../../shared/types";

function toSavings(row: any): Savings {
  return {
    id: row.id,
    profileId: row.profile_id,
    amount: row.amount || row.available || 0,
    bankBalance: row.bank_balance || row.amount || 0,
    cashAvailable: row.cash_available || 0,
    savingsAccount: row.savings_account || row.amount || 0,
    emergencySavings: row.emergency_savings || 0,
    otherAvailableFunds: row.other_funds || 0,
    reservedForFuture: row.reserved_for_future || 0,
    available: row.available || row.amount || 0,
    lastBalanceUpdate: row.last_balance_update || row.updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SavingsRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(savings: Omit<Savings, "id">): Savings {
    const id = this.generateId();
    const now = this.now();
    const stmt = this.db.prepare(
      `INSERT INTO savings (id, profile_id, amount, bank_balance, cash_available, savings_account, emergency_savings, other_funds, reserved_for_future, available, last_balance_update, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      savings.profileId,
      savings.amount,
      savings.bankBalance || savings.amount,
      savings.cashAvailable || 0,
      savings.savingsAccount || savings.amount,
      savings.emergencySavings || 0,
      savings.otherAvailableFunds || 0,
      savings.reservedForFuture || 0,
      savings.available,
      savings.lastBalanceUpdate || now,
      now,
      now
    );
    return {
      ...savings,
      id,
      createdAt: now,
      updatedAt: now,
    } as Savings;
  }

  findByProfileId(profileId: string): Savings | null {
    const row = this.db
      .prepare(`SELECT * FROM savings WHERE profile_id = ?`)
      .get(profileId) as any;
    if (!row) return null;
    return toSavings(row);
  }

  update(profileId: string, updates: Partial<Savings>): Savings | null {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (updates.amount !== undefined) {
      fields.push("amount = ?");
      values.push(updates.amount);
    }
    if (updates.available !== undefined) {
      fields.push("available = ?");
      values.push(updates.available);
    }
    if (updates.reservedForFuture !== undefined) {
      fields.push("reserved_for_future = ?");
      values.push(updates.reservedForFuture);
    }

    fields.push("updated_at = ?");
    values.push(this.now());
    values.push(profileId);

    const stmt = this.db.prepare(
      `UPDATE savings SET ${fields.join(", ")} WHERE profile_id = ?`
    );
    stmt.run(...values);

    return this.findByProfileId(profileId);
  }
}
