/**
 * Assumption repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Assumption } from "../../shared/types";

function toAssumption(row: any): Assumption {
  return {
    id: row.id,
    field: row.field,
    estimatedValue: row.estimated_value,
    unit: row.unit,
    status: row.status,
    confidence: "medium",
  };
}

export class AssumptionRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(assumption: Omit<Assumption, "id"> & { planId: string }): string {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO assumptions (id, plan_id, field, estimated_value, unit, status, source_message_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      assumption.planId,
      assumption.field,
      assumption.estimatedValue,
      assumption.unit,
      assumption.status,
      null,
      this.now()
    );
    return id;
  }

  findByPlanId(planId: string): Assumption[] {
    const rows = this.db
      .prepare(`SELECT * FROM assumptions WHERE plan_id = ?`)
      .all(planId) as any[];
    return rows.map(toAssumption);
  }
}