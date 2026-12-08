/**
 * Onboarding state repository.
 * Persists the progressive conversational onboarding per user so the flow
 * resumes across requests and browser sessions.
 */

import Database from "better-sqlite3";
import { BaseRepository } from "./base.repository";
import { OnboardingState } from "../../services/onboarding.service";

export class OnboardingStateRepository extends BaseRepository {
  constructor(db: Database.Database) {
    super(db);
  }

  get(userId: string): OnboardingState | null {
    const row = this.db
      .prepare(`SELECT state_json FROM onboarding_states WHERE user_id = ?`)
      .get(userId) as { state_json: string } | undefined;
    if (!row) return null;
    try {
      return JSON.parse(row.state_json) as OnboardingState;
    } catch {
      return null;
    }
  }

  save(userId: string, state: OnboardingState): void {
    this.db
      .prepare(
        `INSERT INTO onboarding_states (user_id, state_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json,
         updated_at = excluded.updated_at`
      )
      .run(userId, JSON.stringify(state), this.now());
  }

  delete(userId: string): void {
    this.db.prepare(`DELETE FROM onboarding_states WHERE user_id = ?`).run(userId);
  }
}
