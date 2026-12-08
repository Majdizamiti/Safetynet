/**
 * Message repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Message } from "../../shared/types";

function toMessage(row: any): Message {
  return {
    id: row.id,
    sessionId: row.session_id,
    role: row.role,
    content: row.content,
    intent: row.intent,
    timestamp: row.timestamp,
    structuredData: row.structured_data ? JSON.parse(row.structured_data) : undefined,
  };
}

export class MessageRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(message: Omit<Message, "id" | "timestamp">): Message {
    const id = this.generateId();
    const timestamp = this.now();
    const stmt = this.db.prepare(
      `INSERT INTO messages (id, session_id, role, content, intent, timestamp, structured_data)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      message.sessionId,
      message.role,
      message.content,
      message.intent ?? null,
      timestamp,
      message.structuredData ? JSON.stringify(message.structuredData) : null
    );
    return { ...message, id, timestamp };
  }

  findBySessionId(sessionId: string, limit = 50): Message[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp DESC LIMIT ?`
      )
      .all(sessionId, limit) as any[];
    return rows.map(toMessage);
  }
}