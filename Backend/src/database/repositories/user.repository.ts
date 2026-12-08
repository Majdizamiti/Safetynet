/**
 * User repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { User } from "../../shared/types";

function toUser(row: any): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class UserRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(user: Omit<User, "id" | "createdAt" | "updatedAt">): User {
    const id = this.generateId();
    const now = this.now();
    const stmt = this.db.prepare(
      `INSERT INTO users (id, email, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    stmt.run(id, user.email, user.passwordHash, now, now);
    return { ...user, id, createdAt: now, updatedAt: now };
  }

  findById(id: string): User | null {
    const row = this.db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as
      | any
      | undefined;
    if (!row) return null;
    return toUser(row);
  }

  findByEmail(email: string): User | null {
    const row = this.db
      .prepare(`SELECT * FROM users WHERE email = ?`)
      .get(email) as any;
    if (!row) return null;
    return toUser(row);
  }
}