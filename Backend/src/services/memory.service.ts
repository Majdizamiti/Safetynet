/**
 * Memory Service - retrieves and manages user financial context.
 * Loads profile, incomes, expenses, debts, savings, latest plan, and evaluations.
 */

import { getDatabase } from "../database";
import {
  UserRepository,
  ProfileRepository,
  SessionRepository,
  MessageRepository,
  IncomeRepository,
  ExpenseRepository,
  DebtRepository,
  SavingsRepository,
  PlanRepository,
  EvaluationRepository,
  AssumptionRepository,
  FinancialGoalRepository,
} from "../database/repositories";
import {
  Profile,
  Income,
  Expense,
  Debt,
  Savings,
  Message,
  FinancialPlan,
  FinancialGoal,
} from "../shared/types";

export interface UserFinancialContext {
  userId: string;
  profile: Profile | null;
  incomes: Income[];
  expenses: Expense[];
  debts: Debt[];
  savings: Savings | null;
  latestPlan: FinancialPlan | null;
  goals: FinancialGoal[];
  recentMessages: Message[];
  missingFields: string[];
  assumptions: Array<{
    field: string;
    estimatedValue: number;
    unit: string;
    status: string;
    confidence: string;
  }>;
}

export class MemoryService {
  private userRepo: UserRepository;
  private profileRepo: ProfileRepository;
  private sessionRepo: SessionRepository;
  private messageRepo: MessageRepository;
  private incomeRepo: IncomeRepository;
  private expenseRepo: ExpenseRepository;
  private debtRepo: DebtRepository;
  private savingsRepo: SavingsRepository;
  private planRepo: PlanRepository;
  private evaluationRepo: EvaluationRepository;
  private assumptionRepo: AssumptionRepository;
  private financialGoalRepo: FinancialGoalRepository;

  constructor() {
    const db = getDatabase();
    this.userRepo = new UserRepository(db);
    this.profileRepo = new ProfileRepository(db);
    this.sessionRepo = new SessionRepository(db);
    this.messageRepo = new MessageRepository(db);
    this.incomeRepo = new IncomeRepository(db);
    this.expenseRepo = new ExpenseRepository(db);
    this.debtRepo = new DebtRepository(db);
    this.savingsRepo = new SavingsRepository(db);
    this.planRepo = new PlanRepository(db);
    this.evaluationRepo = new EvaluationRepository(db);
    this.assumptionRepo = new AssumptionRepository(db);
    this.financialGoalRepo = new FinancialGoalRepository(db);
  }

  /**
   * Load full financial context for a user session.
   */
  async loadContext(userId: string, sessionId: string): Promise<UserFinancialContext> {
    const profile = this.profileRepo.findByUserId(userId);
    const incomes = profile ? this.incomeRepo.findByProfileId(profile.id) : [];
    const expenses = profile ? this.expenseRepo.findByProfileId(profile.id) : [];
    const debts = profile ? this.debtRepo.findByProfileId(profile.id) : [];
    const savings = profile ? this.savingsRepo.findByProfileId(profile.id) : null;
    const latestPlan = profile ? this.planRepo.findLatestByProfileId(profile.id) : null;
    const goals = profile ? this.financialGoalRepo.findByProfileId(profile.id) : [];
    const recentMessages = this.messageRepo.findBySessionId(sessionId, 20);

    // Determine missing fields
    const missingFields = this.computeMissingFields(profile, incomes, expenses, savings);

    // Get assumptions from latest plan
    let assumptions: UserFinancialContext["assumptions"] = [];
    if (latestPlan) {
      const planAssumptions = this.assumptionRepo.findByPlanId(latestPlan.id!);
      assumptions = planAssumptions.map((a) => ({
        field: a.field ?? "",
        estimatedValue: a.estimatedValue,
        unit: a.unit ?? "",
        status: a.status ?? "",
        confidence: "medium",
      }));
    }

    return {
      userId,
      profile,
      incomes,
      expenses,
      debts,
      savings,
      latestPlan,
      goals,
      recentMessages,
      missingFields,
      assumptions,
    };
  }

  private computeMissingFields(
    profile: Profile | null,
    incomes: Income[],
    expenses: Expense[],
    savings: Savings | null
  ): string[] {
    const missing: string[] = [];

    if (!profile) {
      missing.push("profileType");
      return missing;
    }

    if (incomes.length === 0) {
      missing.push("salary");
    } else {
      // Check if we have a salary with known payment day
      const hasSalaryDay = incomes.some((i) => i.dayOfMonth > 0);
      if (!hasSalaryDay) missing.push("salaryPaymentDay");
    }

    const essentialExpenses = expenses.filter(
      (e) => e.category === "essential"
    );
    if (essentialExpenses.length === 0) {
      missing.push("essentialExpenses");
    }

    if (!savings || (savings as any).available === 0) {
      missing.push("savings");
    }

    return missing;
  }

  /**
   * Save a user message.
   */
  saveMessage(sessionId: string, role: "user" | "assistant", content: string, intent?: string, structuredData?: Record<string, unknown>): Message {
    const db = getDatabase();
    const msgRepo = new MessageRepository(db);
    return msgRepo.create({
      sessionId,
      role,
      content,
      intent: intent as any,
      structuredData,
    });
  }

  /**
   * Update session activity.
   */
  touchSession(sessionId: string): void {
    this.sessionRepo.updateActivity(sessionId);
  }
}