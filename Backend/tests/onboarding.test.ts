/**
 * Regression tests for the onboarding flow fixes:
 * - Onboarding progress must never be negative and must reach completion.
 * - Current balance (savings) must be persisted in millimes correctly.
 * - Financial goal must keep unknown target amount / date (no invention).
 */

import { OnboardingService } from "../src/services/onboarding.service";
import { toMillimes, toTnd } from "../src/shared/types";

describe("OnboardingService", () => {
  const service = new OnboardingService();

  describe("onboarding progress", () => {
    it("never returns a negative onboarding progress", () => {
      const state = service.initialize("user_1");
      // Before any answer
      expect(service.getProgress(state.collectedData, 6)).toBe(0);

      const afterAnswer = service.processResponse(state, "salary", toMillimes(250), "fr");
      const progress = service.getProgress(afterAnswer.collectedData, 6);
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(6);
      expect(progress).toBe(1);
    });

    it("progress increases monotonically and is clamped to the required total", () => {
      let state = service.initialize("user_1");
      expect(service.getProgress(state.collectedData, 6)).toBe(0);

      state = service.processResponse(state, "salary", toMillimes(250), "fr");
      expect(service.getProgress(state.collectedData, 6)).toBe(1);

      state = service.processResponse(state, "salaryPaymentDay", 30, "fr");
      expect(service.getProgress(state.collectedData, 6)).toBe(2);

      state = service.processResponse(state, "savings", toMillimes(250), "fr");
      expect(service.getProgress(state.collectedData, 6)).toBe(3);

      // Clamp: more answered fields than the required total must not exceed 100%.
      state = service.processResponse(state, "rent", toMillimes(150), "fr");
      state = service.processResponse(state, "variableExpenses", toMillimes(150), "fr");
      state = service.processResponse(state, "loans", 0, "fr");
      state = service.processResponse(state, "upcomingEvents", 0, "fr");
      state = service.processResponse(state, "financialGoals", "voyage", "fr");
      state = service.processResponse(state, "summary_confirmation", "confirmed", "fr");

      expect(service.getProgress(state.collectedData, 6)).toBe(6);
    });

    it("marks onboarding complete when all stages are answered", () => {
      let state = service.initialize("user_1");
      const fields = [
        "profileType",
        "salary",
        "salaryPaymentDay",
        "savings",
        "rent",
        "variableExpenses",
        "loans",
        "upcomingEvents",
        "financialGoals",
        "summary_confirmation",
      ];

      for (const field of fields) {
        const value =
          field === "summary_confirmation"
            ? "confirmed"
            : field === "financialGoals"
              ? "voyage"
              : field === "profileType"
                ? "jeune salarié"
                : 0;
        state = service.processResponse(state, field, value, "fr");
      }

      expect(state.missingFields).toHaveLength(0);
      expect(state.step).toBe("complete");
      expect(service.getNextQuestion(state, "fr")).toBeNull();
      expect(state.profileType).toBeDefined();
    });
  });

  describe("persisted entities (millimes + goal)", () => {
    it("persists the user-provided savings as millimes", () => {
      const state = service.initialize("user_1");
      const withSavings = service.processResponse(state, "savings", toMillimes(250), "fr");
      const entities = service.toDomainEntities(withSavings, "profile_1", "user_1");

      expect(entities.savings.available).toBe(toMillimes(250)); // 250 TND -> 250000 millimes
      expect(entities.savings.amount).toBe(toMillimes(250));
      expect(entities.savings.available).toBe(250000);
    });

    it("keeps the financial goal target amount and date unknown (never invents them)", () => {
      const state = service.initialize("user_1");
      const withGoal = service.processResponse(state, "financialGoals", "voyage", "fr");
      const entities = service.toDomainEntities(withGoal, "profile_1", "user_1");

      expect(entities.financialGoals).toHaveLength(1);
      expect(entities.financialGoals[0].title).toBe("voyage");
      expect(entities.financialGoals[0].targetAmount).toBe(0);
      expect(entities.financialGoals[0].targetDate).toBe("");
      expect(entities.financialGoals[0].currentSavedAmount).toBe(0);
    });
  });
});

describe("Millimes <-> TND conversion", () => {
  it("converts TND to millimes and back without losing precision", () => {
    expect(toMillimes(250)).toBe(250000);
    expect(toTnd(250000)).toBe(250);
    expect(toMillimes(150)).toBe(150000);
    expect(toTnd(150000)).toBe(150);
  });
});
