/**
 * Session repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Session } from "../../shared/types";

function toSession(row: any): Session {
  return {
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
  };
}

export class SessionRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(session: Omit<Session, "id" | "createdAt" | "lastActivityAt">): Session {
    const id = this.generateId();
    const now = this.now();
    const stmt = this.db.prepare(
      `INSERT INTO sessions (id, user_id, created_at, last_activity_at)
       VALUES (?, ?, ?, ?)`
    );
    stmt.run(id, session.userId, now, now);
    return { ...session, id, createdAt: now, lastActivityAt: now };
  }

  findById(id: string): Session | null {
    const row = this.db
      .prepare(`SELECT * FROM sessions WHERE id = ?`)
      .get(id) as any;
    if (!row) return null;
    return toSession(row);
  }

  updateActivity(id: string): void {
    this.db
      .prepare(`UPDATE sessions SET last_activity_at = ? WHERE id = ?`)
      .run(this.now(), id);
  }
}