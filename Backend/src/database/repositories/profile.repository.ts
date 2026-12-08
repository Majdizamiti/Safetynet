/**
 * Profile repository.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { Profile, ProfileType } from "../../shared/types";

function toProfile(row: any): Profile {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as ProfileType,
    dependents: row.dependents || 0,
    country: row.country || "Tunisia",
    currency: row.currency || "TND",
    householdSize: row.household_size || 1,
    horizonDays: row.horizon_days || 90,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ProfileRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  create(profile: Omit<Profile, "id" | "createdAt" | "updatedAt">): Profile {
    const id = this.generateId();
    const now = this.now();
    const stmt = this.db.prepare(
      `INSERT INTO profiles (id, user_id, type, dependents, country, currency, household_size, horizon_days, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      profile.userId,
      profile.type,
      profile.dependents || 0,
      profile.country || "Tunisia",
      profile.currency || "TND",
      profile.householdSize || 1,
      profile.horizonDays || 90,
      now,
      now
    );
    return { ...profile, id, createdAt: now, updatedAt: now };
  }

  findByUserId(userId: string): Profile | null {
    const row = this.db
      .prepare(`SELECT * FROM profiles WHERE user_id = ?`)
      .get(userId) as any;
    if (!row) return null;
    return toProfile(row);
  }

  findById(id: string): Profile | null {
    const row = this.db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as any;
    if (!row) return null;
    return toProfile(row);
  }

  update(id: string, partial: Partial<Profile>): void {
    const now = this.now();
    const updates: string[] = ["updated_at = ?"];
    const values: any[] = [now];

    if (partial.type !== undefined) {
      updates.push("type = ?");
      values.push(partial.type);
    }
    if (partial.dependents !== undefined) {
      updates.push("dependents = ?");
      values.push(partial.dependents);
    }
    if (partial.currency !== undefined) {
      updates.push("currency = ?");
      values.push(partial.currency);
    }
    if (partial.horizonDays !== undefined) {
      updates.push("horizon_days = ?");
      values.push(partial.horizonDays);
    }

    values.push(id);
    this.db
      .prepare(`UPDATE profiles SET ${updates.join(", ")} WHERE id = ?`)
      .run(...values);
  }

  delete(id: string): void {
    this.db.prepare(`DELETE FROM profiles WHERE id = ?`).run(id);
  }
}
