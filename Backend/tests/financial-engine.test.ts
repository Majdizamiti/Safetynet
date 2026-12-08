/**
 * Regression tests for the financial planning engine:
 * - Daily ledger, recurring income/expenses, one-time events, monthly clamping.
 * - No duplicate events; opening/closing continuity; correct current date.
 * - Point Bas, Jour Rouge (incl. insufficient-for-essentials case), no red day.
 * - Survival Weeks, Emergency Fund, Monthly Balance, Monthly deficit.
 * - Deterministic risk evaluation from forecast + balance.
 * - Affordability YES / NO / YES_IF.
 * - Stress testing and forecast recalculation.
 * - Incomplete data / estimated assumptions.
 * - Millimes <-> TND conversions.
 */

import { FinancialEngine } from "../src/financial-engine";
import { calculateSafetyCushion } from "../src/financial-engine/calculations/safety-cushion";
import { evaluateAffordability } from "../src/financial-engine/calculations/affordability";
import { runStressTest } from "../src/financial-engine/calculations/stress-test";
import { getTodayLocalDate } from "../src/financial-engine/calculations/cashflow";
import {
  Profile,
  Income,
  Expense,
  Debt,
  Savings,
  ProfileType,
  RiskLevel,
  FinancialHealth,
  FinancialStatus,
  toMillimes,
  toTnd,
} from "../src/shared/types";

const START = "2026-12-06";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "profile_1",
    userId: "user_1",
    type: ProfileType.YOUNG_SINGLE_EMPLOYEE,
    currency: "TND",
    horizonDays: 90,
    dependents: 0,
    country: "Tunisia",
    householdSize: 1,
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

function makeIncome(overrides: Partial<Income> = {}): Income {
  return {
    id: "income_1",
    profileId: "profile_1",
    label: "Salaire mensuel garanti",
    amount: 250000, // 250 TND in millimes
    dayOfMonth: 30,
    isRecurring: true,
    incomeType: "salary",
    reliability: "stable",
    paymentFrequency: "monthly",
    startDate: START,
    ...overrides,
  };
}

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: "expense_1",
    profileId: "profile_1",
    label: "Loyer & Charges fixes",
    amount: 150000,
    dayOfMonth: 1,
    isRecurring: true,
    category: "essential",
    isEssential: true,
    confidence: "known",
    startDate: START,
    ...overrides,
  };
}

function makeSavings(overrides: Partial<Savings> = {}): Savings {
  return {
    id: "savings_1",
    profileId: "profile_1",
    amount: 250000, // 250 TND available
    bankBalance: 250000,
    cashAvailable: 0,
    savingsAccount: 250000,
    emergencySavings: 250000,
    otherAvailableFunds: 0,
    reservedForFuture: 0,
    available: 250000,
    lastBalanceUpdate: `${START}T00:00:00.000Z`,
    createdAt: `${START}T00:00:00.000Z`,
    updatedAt: `${START}T00:00:00.000Z`,
    ...overrides,
  };
}

/** Canonical scenario from the task: income 250, savings 250, essential 150, variable 150, no debt. */
function deficitScenario() {
  const profile = makeProfile();
  const incomes = [makeIncome()];
  const expenses = [
    makeExpense(), // essential 150 TND on day 1
    makeExpense({
      id: "expense_2",
      label: "Dépenses courantes",
      amount: 150000, // 150 TND
      dayOfMonth: 15,
      category: "discretionary",
      isEssential: false,
      confidence: "estimated",
      startDate: "2026-12-15",
    }),
  ];
  const debts: Debt[] = [];
  const savings = makeSavings();
  return { profile, incomes, expenses, debts, savings };
}

/** Healthy scenario: income covers expenses; safe for affordability tests. */
function healthyScenario() {
  const profile = makeProfile({ id: "profile_2" });
  const incomes = [makeIncome({ profileId: "profile_2", amount: 250000, startDate: START })];
  const expenses = [
    makeExpense({ profileId: "profile_2", amount: 100000, dayOfMonth: 1, startDate: "2026-12-01" }), // 100 TND essential
    makeExpense({
      id: "expense_2",
      profileId: "profile_2",
      label: "Variable",
      amount: 50000,
      dayOfMonth: 15,
      category: "discretionary",
      isEssential: false,
      confidence: "known",
      startDate: "2026-12-15",
    }), // 50 TND variable
  ];
  const debts: Debt[] = [];
  const savings = makeSavings({ profileId: "profile_2", available: 250000, amount: 250000, bankBalance: 250000, savingsAccount: 250000, emergencySavings: 250000 });
  return { profile, incomes, expenses, debts, savings };
}

describe("Daily financial ledger (90-day forecast)", () => {
  const ctx = deficitScenario();

  it("starts on the correct current local date and keeps the 90-day horizon", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: START, horizonDays: 90 });

    expect(plan.horizonStart).toBe(START);
    expect(plan.days).toHaveLength(90);
    expect(plan.days[0].date).toBe(START);
    expect(plan.horizonEnd).toBe(plan.days[89].date);

    // Default (no explicit startDate) uses local today
    const planToday = FinancialEngine.buildPlan(ctx);
    expect(planToday.horizonStart).toBe(getTodayLocalDate());
  });

  it("starts from the user's actual current available balance", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: START });
    expect(plan.days[0].openingBalance).toBe(ctx.savings.available); // 250 TND -> 250000 millimes
    expect(plan.startingBalance).toBe(250000);
  });

  it("daily ledger math: Closing = Opening + Income - Expenses; next opening = previous closing", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: START, horizonDays: 90 });

    for (let i = 0; i < plan.days.length; i++) {
      const d = plan.days[i];
      expect(d.closingBalance).toBe(d.openingBalance + d.income - d.expenses);
      if (i > 0) {
        expect(d.openingBalance).toBe(plan.days[i - 1].closingBalance);
      }
    }
  });

  it("handles monthly recurring income on its payment day", () => {
    const plan = FinancialEngine.buildPlan({
      ...ctx,
      incomes: [makeIncome({ dayOfMonth: 30, startDate: "2026-01-01" })],
      expenses: [],
      startDate: "2026-01-01",
      horizonDays: 90,
    });

    expect(plan.days.find((d) => d.date === "2026-01-30")?.income).toBe(250000);
    // Salary on day 30 in a shorter month -> clamped to last day (Feb 28, 2026)
    expect(plan.days.find((d) => d.date === "2026-02-28")?.income).toBe(250000);
    expect(plan.days.find((d) => d.date === "2026-03-30")?.income).toBe(250000);
  });

  it("handles monthly recurring expenses on their due day", () => {
    const plan = FinancialEngine.buildPlan({
      ...ctx,
      incomes: [],
      expenses: [
        makeExpense({ dayOfMonth: 1, amount: 150000, startDate: "2026-01-01" }), // 150 TND essential
        makeExpense({ id: "e2", label: "Var", amount: 150000, dayOfMonth: 15, category: "discretionary", isEssential: false, confidence: "known", startDate: "2026-01-15" }),
      ],
      startDate: "2026-01-01",
      horizonDays: 90,
    });

    expect(plan.days.find((d) => d.date === "2026-01-01")?.expenses).toBe(150000);
    expect(plan.days.find((d) => d.date === "2026-01-15")?.expenses).toBe(150000);
    expect(plan.days.find((d) => d.date === "2026-02-01")?.expenses).toBe(150000);
  });

  it("clamps monthly payment days for months with fewer days (e.g. day 31 -> Feb 28/29, day 31 -> Apr 30)", () => {
    const plan = FinancialEngine.buildPlan({
      ...ctx,
      incomes: [makeIncome({ dayOfMonth: 31, startDate: "2026-04-01" })],
      expenses: [],
      startDate: "2026-04-01",
      horizonDays: 90,
    });

    expect(plan.days.find((d) => d.date === "2026-04-30")?.income).toBe(250000); // April has 30 days
    expect(plan.days.find((d) => d.date === "2026-05-31")?.income).toBe(250000); // May has 31 days
    expect(plan.days.find((d) => d.date === "2026-04-31")).toBeUndefined();
  });

  it("includes one-time financial events on their actual dates", () => {
    const plan = FinancialEngine.buildPlan({
      ...ctx,
      expenses: [
        ...ctx.expenses,
        makeExpense({ id: "e3", label: "Assurance", amount: 30000, dayOfMonth: 20, isRecurring: false, category: "essential", isEssential: true, confidence: "known", startDate: "2026-12-20" }),
      ],
      startDate: "2026-12-06",
      horizonDays: 90,
    });

    const eventDay = plan.days.find((d) => d.date === "2026-12-20");
    expect(eventDay).toBeDefined();
    // 30 TND one-time + nothing recurring on day 20 that day
    expect(eventDay!.expenses).toBe(30000);
    // Not repeated in following days
    expect(plan.days.find((d) => d.date === "2026-12-21")?.expenses ?? 0).toBe(0);
  });

  it("never generates duplicate financial events; totals reconcile", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });

    // Recurring salary day-30 should appear exactly once per month
    const salaryDays = plan.days.filter((d) => d.income > 0);
    const salaryAmounts = salaryDays.map((d) => d.income);
    expect(salaryAmounts.every((a) => a === 250000)).toBe(true);
    // no day has income counted twice (single occurrence)
    expect(new Set(salaryDays.map((d) => d.date)).size).toBe(salaryDays.length);

    // Reconciliation: sum of daily movements == end - start
    const totalIncome = plan.days.reduce((s, d) => s + d.income, 0);
    const totalExpenses = plan.days.reduce((s, d) => s + d.expenses, 0);
    const startBal = plan.days[0].openingBalance;
    const endBal = plan.days[plan.days.length - 1].closingBalance;
    expect(endBal - startBal).toBe(totalIncome - totalExpenses);
  });

  it("distinguishes confirmed from estimated information and exposes assumptions", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });

    // The estimated variable expense must surface in plan assumptions; nothing invented
    expect(Array.isArray(plan.assumptions)).toBe(true);
    const estimated = plan.assumptions!.find((a) => a.description.includes("Dépenses courantes"));
    expect(estimated).toBeDefined();
    expect(estimated!.estimatedValue).toBe(150000);
  });
});

describe("Core financial indicators", () => {
  const ctx = deficitScenario();

  it("Point Bas (lowest projected balance) + its date", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });

    const min = Math.min(...plan.days.map((d) => d.closingBalance));
    expect(plan.lowestBalance).toBe(min);
    const minDay = plan.days.find((d) => d.closingBalance === min)!;
    expect(plan.lowestBalanceDate).toBe(minDay.date);
  });

  it("Jour Rouge: first danger date is not simply 'balance becomes negative'", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });

    // Deficit scenario has a red day; it's a first-danger-date indicator
    expect(plan.redDay).toBeDefined();
    const redIdx = plan.days.findIndex((d) => d.date === plan.redDay);
    // No earlier day was already dangerous
    expect(plan.days.slice(0, redIdx).every((d) => d.status !== "RED" && d.status !== "NEGATIVE")).toBe(true);
  });

  it("Jour Rouge when balance is positive but insufficient for essential obligations", () => {
    // Savings stay positive but drop below essential expenses needed before next income
    const profile = makeProfile({ id: "profile_3" });
    const incomes: Income[] = []; // no confirmed income in horizon
    const expenses = [makeExpense({ profileId: "profile_3", amount: 150000, dayOfMonth: 15, startDate: "2026-12-15" })]; // 150 TND essential
    const savings = makeSavings({ profileId: "profile_3", available: 200000, amount: 200000, bankBalance: 200000, savingsAccount: 200000, emergencySavings: 200000 }); // 200 TND
    const plan = FinancialEngine.buildPlan({ profile, incomes, expenses, savings, debts: [], startDate: "2026-12-06", horizonDays: 90 });

    const redDay = plan.days.find((d) => d.date === plan.redDay);
    expect(plan.redDay).toBeDefined();
    // Balance can remain positive on the red day yet still be insufficient
    expect(redDay!.closingBalance).toBeGreaterThanOrEqual(0);
  });

  it("no Jour Rouge when no danger is detected", () => {
    const h = healthyScenario();
    const plan = FinancialEngine.buildPlan({ ...h, startDate: "2026-12-06", horizonDays: 90 });
    expect(plan.redDay).toBeUndefined();
  });

  it("Semaines de Survie (Survival Weeks) = available savings / essential weekly expenses", () => {
    const cushion = calculateSafetyCushion({
      savings: makeSavings({ available: 250000 }),
      expenses: [makeExpense({ amount: 150000, dayOfMonth: 1 })], // 150 TND essential monthly
    });

    // essential weekly = 150000 * 12 / 52 = 34615.4 -> 34615; 250000 / 34615 = 7.22 -> floor 7
    expect(cushion.essentialExpensesWeekly).toBe(Math.round((150000 * 12) / 52));
    expect(cushion.weeksOfSurvival).toBe(Math.floor(250000 / Math.round((150000 * 12) / 52)));
  });

  it("handles zero/missing essential expenses safely for Survival Weeks", () => {
    const cushion = calculateSafetyCushion({ savings: makeSavings({ available: 250000 }), expenses: [] });
    expect(cushion.essentialExpensesMonthly).toBe(0);
    expect(cushion.essentialExpensesWeekly).toBe(0);
    expect(Number.isFinite(cushion.weeksOfSurvival)).toBe(true);
  });

  it("Emergency Fund target = essential monthly expenses × 3 (no double counting)", () => {
    const cushion = calculateSafetyCushion({
      savings: makeSavings({ available: 250000, amount: 250000, bankBalance: 250000, savingsAccount: 250000, emergencySavings: 250000 }),
      expenses: [makeExpense({ amount: 150000, dayOfMonth: 1 })], // 150 TND essential
    });

    expect(cushion.essentialExpensesMonthly).toBe(150000);
    expect(cushion.emergencyFundTarget).toBe(450000); // 3 × 150000
    expect(cushion.amountToSave).toBe(200000); // 450 - 250
    expect(cushion.current).toBe(250000); // savings counted once
  });

  it("Monthly Financial Balance: income, essentials, non-essentials, debt, surplus/deficit", () => {
    const ctx = deficitScenario();
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });

    expect(plan.monthlyIncome).toBe(250000); // 250 TND
    expect(plan.essentialExpensesMonthly).toBe(150000); // 150 TND
    expect(plan.variableExpensesMonthly).toBe(150000); // 150 TND
    expect(plan.debtPaymentsMonthly).toBe(0);
    // 250 - 150 - 150 - 0 = -50 TND deficit
    expect(plan.netCashflowMonthly).toBe(-50000);
  });

  it("one-time expenses stay in the daily ledger without distorting monthly aggregates", () => {
    const ctx = healthyScenario();
    const oneTime = makeExpense({
      id: "one_off_expense",
      profileId: "profile_2",
      label: "Transport",
      amount: 20000,
      dayOfMonth: 6,
      isRecurring: false,
      isEssential: false,
      confidence: "known",
      startDate: "2026-12-06",
    });

    const baseline = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });
    const plan = FinancialEngine.buildPlan({
      ...ctx,
      expenses: [...ctx.expenses, oneTime],
      startDate: "2026-12-06",
      horizonDays: 90,
    });

    // Monthly budget metrics only reflect recurring flows...
    expect(plan.variableExpensesMonthly).toBe(baseline.variableExpensesMonthly);
    expect(plan.netCashflowMonthly).toBe(baseline.netCashflowMonthly);
    // ...while the one-off purchase is still applied on its actual day.
    expect(plan.days.find((d) => d.date === "2026-12-06")!.expenses).toBeGreaterThanOrEqual(20000);
  });
});

describe("Deterministic risk evaluation", () => {
  const ctx = deficitScenario();

  it("evaluates risk from the forecast and current balance, not a hardcoded default", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });
    const evaluation = FinancialEngine.evaluateStatus({ ...ctx, plan });

    expect(evaluation.riskLevel).not.toBe(RiskLevel.LOW);
    expect(evaluation.financialHealth).not.toBe(FinancialHealth.STABLE);
    expect(evaluation.financialStatus).not.toBe(FinancialStatus.STABLE);
    expect(evaluation.riskLevel).toBe(RiskLevel.HIGH);
    expect(evaluation.financialHealth).toBe(FinancialHealth.AT_RISK);
    expect(evaluation.recommendations?.length).toBeGreaterThan(0);
  });

  it("monthly deficit when expenses exceed income is not reported LOW/STABLE", () => {
    const plan = FinancialEngine.buildPlan({ ...ctx, startDate: "2026-12-06", horizonDays: 90 });
    expect(plan.netCashflowMonthly).toBe(-50000); // -50 TND
    const evaluation = FinancialEngine.evaluateStatus({ ...ctx, plan });
    expect(evaluation.riskLevel).toBe(RiskLevel.HIGH);
  });
});

describe("Affordability engine (full 90-day forecast)", () => {
  const ctx = healthyScenario();

  it("YES when the purchase is affordable without violating safety constraints", () => {
    const result = evaluateAffordability({ ...ctx, purchaseAmount: 100000, purchaseDate: "2026-12-10", startDate: "2026-12-06" });
    expect(result.decision).toBe("YES");
    expect(result.scenarioAfter).toBeDefined();
  });

  it("NO when the purchase creates unacceptable financial risk", () => {
    // Canonical deficit scenario: income 250, essentials 150 + variable 150, savings 250 -> already fragile.
    const deficit = deficitScenario();
    const result = evaluateAffordability({ ...deficit, purchaseAmount: 10000000, purchaseDate: "2026-12-10", startDate: "2026-12-06" });
    expect(result.decision).toBe("NO");
    expect(result.scenarioAfter).toBeNull();
  });

  it("YES_IF with a concrete condition when a modified purchase makes it affordable", () => {
    const result = evaluateAffordability({ ...ctx, purchaseAmount: 300000, purchaseDate: "2026-12-10", startDate: "2026-12-06" });
    expect(result.decision).toBe("YES_IF");
    expect(result.condition).toBeDefined(); // e.g. REDUIRE / REPORTER / EPARGNER_DABORD / FRACTIONNER
    expect(result.requiredAmount).toBeGreaterThan(0);
  });

  it("a one-time purchase does not create a phantom recurring deficit", () => {
    const result = evaluateAffordability({ ...ctx, purchaseAmount: 100000, purchaseDate: "2026-12-10", startDate: "2026-12-06" });
    expect(result.scenarioAfter).not.toBeNull();
    expect(result.scenarioAfter!.netCashflowMonthly).toBe(result.scenarioBefore.netCashflowMonthly);
    expect(result.scenarioAfter!.netCashflowMonthly).toBeGreaterThan(0);
  });
});

describe("Stress testing", () => {
  const ctx = deficitScenario();

  it("recalculates the ledger under a scenario and compares Jour Rouge / Point Bas", () => {
    const result = runStressTest({
      ...ctx,
      scenario: { id: "income_loss_50", type: "income_loss", amount: 125000 }, // 50% of income
      startDate: "2026-12-06",
    });

    expect(result.planBefore).toBeDefined();
    expect(result.planAfter).toBeDefined();
    expect(result.planBefore!.days.length).toBe(result.planAfter!.days.length);
    // Reduced income -> impact on lowest balance
    expect(result.impactOnLowestBalance).toBeLessThanOrEqual(0);
    // Horizon start preserved; still 90-day recalculation
    expect(result.planAfter!.horizonStart).toBe("2026-12-06");
  });

  it("unexpected emergency expense scenario recalculates closing balances", () => {
    const result = runStressTest({
      ...ctx,
      scenario: { id: "emergency", type: "expense_spike", amount: 100000, startDate: "2026-12-10" }, // 100 TND shock
      startDate: "2026-12-06",
    });

    expect(result.planAfter!.lowestBalance).toBeLessThan(result.planBefore!.lowestBalance);
  });
});

describe("Millimes <-> TND conversion", () => {
  it("converts TND to millimes and back without losing precision", () => {
    expect(toMillimes(250)).toBe(250000);
    expect(toTnd(250000)).toBe(250);
    expect(toMillimes(150)).toBe(150000);
    expect(toTnd(150000)).toBe(150);
    expect(toMillimes(0.001)).toBe(1);
  });
});
