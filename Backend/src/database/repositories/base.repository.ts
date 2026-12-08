/**
 * Base repository class for SQLite database access.
 */

import Database from "better-sqlite3";
import { v4 as uuidv4 } from "uuid";

export class BaseRepository {
  protected db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  protected generateId(): string {
    return uuidv4();
  }

  protected now(): string {
    return new Date().toISOString();
  }

  /**
   * Execute a function inside a transaction.
   */
  transaction<T>(fn: () => T): T {
    return this.db.transaction(fn)();
  }
}