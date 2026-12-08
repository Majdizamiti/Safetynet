import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { FinancialEvent } from "../../shared/types";

function toFinancialEvent(row: any): FinancialEvent {
  return {
    id: row.id,
    profileId: row.profile_id,
    name: row.name,
    amount: row.amount,
    expectedDate: row.expected_date,
    eventType: row.event_type || "other",
    isEssential: Boolean(row.is_essential),
    confidence: row.confidence || "confirmed",
    isRecurring: Boolean(row.is_recurring),
    createdAt: row.created_at,
  };
}

export class FinancialEventRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(event: Omit<FinancialEvent, "id">): FinancialEvent {
    const id = this.generateId();
    const stmt = this.db.prepare(
      `INSERT INTO financial_events (id, profile_id, name, amount, expected_date, event_type, is_essential, confidence, is_recurring)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      event.profileId,
      event.name,
      event.amount,
      event.expectedDate,
      event.eventType || "other",
      event.isEssential ? 1 : 0,
      event.confidence || "confirmed",
      event.isRecurring ? 1 : 0
    );
    return { ...event, id };
  }

  findByProfileId(profileId: string): FinancialEvent[] {
    const rows = this.db
      .prepare(
        "SELECT * FROM financial_events WHERE profile_id = ? ORDER BY expected_date ASC"
      )
      .all(profileId) as any[];

    return rows.map(toFinancialEvent);
  }
}
