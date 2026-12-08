/**
 * Financial Assistant Agent.
 * Detects intent, runs the conversational onboarding state machine, calls the
 * deterministic Financial Engine, evaluates results, and generates responses.
 * Uses OpenRouter (Qwen) for free-form conversational answers only.
 */

import { v4 as uuidv4 } from "uuid";
import {
  ChatRequest,
  ChatResponse,
  Intent,
  ResponseType,
  ProfileStatus,
  Assumption,
  FinancialEvaluation,
  Profile,
  Savings,
} from "../shared/types";
import { MemoryService } from "../services/memory.service";
import { OnboardingService, OnboardingState } from "../services/onboarding.service";
import { EvaluationService } from "../services/evaluation.service";
import { PlanService } from "../services/plan.service";
import { FinancialEngine } from "../financial-engine";
import { getDatabase } from "../database";
import {
  OnboardingStateRepository,
  ProfileRepository,
  IncomeRepository,
  ExpenseRepository,
  DebtRepository,
  SavingsRepository,
  FinancialGoalRepository,
} from "../database/repositories";
import { getDisclaimer } from "../shared/constants";
import { LLMError } from "../shared/errors";

type Locale = "fr" | "en" | "ar" | "tn";

export class FinancialAssistantAgent {
  private memory: MemoryService;
  private onboarding: OnboardingService;
  private evaluation: EvaluationService;
  private planService: PlanService;

  private stateRepo = new OnboardingStateRepository(getDatabase());
  private profileRepo = new ProfileRepository(getDatabase());
  private incomeRepo = new IncomeRepository(getDatabase());
  private expenseRepo = new ExpenseRepository(getDatabase());
  private debtRepo = new DebtRepository(getDatabase());
  private savingsRepo = new SavingsRepository(getDatabase());
  private financialGoalRepo = new FinancialGoalRepository(getDatabase());

  constructor(memory: MemoryService) {
    this.memory = memory;
    this.onboarding = new OnboardingService();
    this.evaluation = new EvaluationService();
    this.planService = new PlanService();
  }

  /** Main entry point: process a chat request through the full pipeline. */
  async process(request: ChatRequest): Promise<ChatResponse> {
    const { userId, sessionId, message, locale = "fr" } = request;

    const context = await this.memory.loadContext(userId, sessionId);
    this.memory.touchSession(sessionId);
    this.memory.saveMessage(sessionId, "user", message, request.intent);

    // Step 1: intent detection (explicit intent wins, otherwise infer from text)
    const intent =
      request.intent && request.intent !== Intent.CHAT
        ? request.intent
        : this.detectIntent(message) ?? Intent.CHAT;

    // Step 2: while onboarding is in progress, every answer feeds the state machine
    const state = this.stateRepo.get(userId);
    const onboardingActive =
      !!state || !context.profile || context.missingFields.length > 0;

    let response: ChatResponse;
    if (
      onboardingActive &&
      intent !== Intent.GET_DASHBOARD &&
      intent !== Intent.SAFETY_CUSHION
    ) {
      response = await this.handleOnboarding(
        userId,
        sessionId,
        message,
        context,
        locale
      );
    } else {
      switch (intent) {
        case Intent.GET_DASHBOARD:
          response = await this.handleDashboard(sessionId, context, locale);
          break;
        case Intent.AFFORDABILITY:
        case Intent.AFFORDABILITY_CHECK:
          response = await this.handleAffordability(
            sessionId,
            request,
            context,
            locale
          );
          break;
        case Intent.SAFETY_CUSHION:
          response = await this.handleSafetyCushion(sessionId, context, locale);
          break;
        case Intent.LOG_EXPENSE:
          response = await this.handleLogExpense(
            sessionId,
            request,
            context,
            locale
          );
          break;
        case Intent.LOG_INCOME:
          response = await this.handleLogIncome(
            sessionId,
            request,
            context,
            locale
          );
          break;
        case Intent.STRESS_TEST:
          response = await this.handleStressTest(sessionId, context, locale);
          break;
        case Intent.ONBOARDING:
        case Intent.CHAT:
        default:
          response = await this.handleChat(sessionId, request, context, locale);
          break;
      }
    }

    this.memory.saveMessage(
      sessionId,
      "assistant",
      response.response,
      response.intent,
      response.data ? { ...response.data } : undefined
    );

    return response;
  }

  /* ----------------------------------------------------------------------- */
  /*  Intent detection                                                       */
  /* ----------------------------------------------------------------------- */

  private detectIntent(message: string): Intent | null {
    const m = (message || "").toLowerCase();
    const hasAmount = /\d/.test(m);

    // Expense logs must be report-style messages with an explicit amount.
    // Questions like "combien puis-je dépenser cette semaine ?" are not logs.
    if (
      hasAmount &&
      (/\b(j'ai|jai|ai)\s+(d[ée]pens|depens|pay[ée]|paye|achet[ée]|achete)/.test(m) ||
        /\b(d[ée]pens[ée]|depense)\s+(de\s+)?\d/.test(m) ||
        /\b(spent|paid)\b/.test(m))
    ) {
      return Intent.LOG_EXPENSE;
    }
    if (
      /achat|acheter|can i buy|peux[- ]je acheter|afford|prix|coûte|phone|téléphone/.test(
        m
      ) &&
      /\d/.test(m)
    ) {
      return Intent.AFFORDABILITY;
    }
    // Income logs likewise require a reported amount.
    if (
      hasAmount &&
      (/\b(j'ai|jai|ai)\s+(re[çc]u|recu|touch[ée]|touche|gagn[ée]|gagne)/.test(m) ||
        /\b(received|earned)\b/.test(m) ||
        /\b(prime|bonus)\s+(de\s+)?\d/.test(m))
    ) {
      return Intent.LOG_INCOME;
    }
    if (/tableau de bord|dashboard|bilan|ma situation|mon solde|mon revenu|revenu mensuel/.test(m)) {
      return Intent.GET_DASHBOARD;
    }
    if (/coussin|sécurité|securite|survie|emergency fund|épargne de précaution/.test(m)) {
      return Intent.SAFETY_CUSHION;
    }
    if (/stress test|test de stress|stress/.test(m)) {
      return Intent.STRESS_TEST;
    }
    return null;
  }

  /* ----------------------------------------------------------------------- */
  /*  Conversational onboarding                                              */
  /* ----------------------------------------------------------------------- */

  private async handleOnboarding(
    userId: string,
    sessionId: string,
    message: string,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    let state =
      this.stateRepo.get(userId) ?? this.onboarding.initialize(userId);

    const current = this.onboarding.getNextQuestion(state, locale);
    if (!current) {
      return this.finalizeOnboarding(userId, sessionId, state, context, locale);
    }

    // The answer to the current question arrives as the next message.
    if (message && message.trim()) {
      const value = this.onboarding.parseAnswer(current.field, message);
      state = this.onboarding.processResponse(state, current.field, value, locale);
      this.stateRepo.save(userId, state);
    }

    const next = this.onboarding.getNextQuestion(state, locale);
    if (!next) {
      return this.finalizeOnboarding(userId, sessionId, state, context, locale);
    }

    const answered = this.onboarding.getProgress(state.collectedData, REQUIRED_FIELDS_TOTAL);

    return this.buildResponse(
      sessionId,
      next.question,
      ResponseType.ONBOARDING_QUESTION,
      Intent.ONBOARDING,
      ProfileStatus.INCOMPLETE,
      state.missingFields,
      state.assumptions,
      {
        nextField: next.field,
        onboardingStep: answered,
        onboardingTotal: REQUIRED_FIELDS_TOTAL,
      },
      null,
      locale
    );
  }

  private finalizeOnboarding(
    userId: string,
    sessionId: string,
    state: OnboardingState,
    _context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    const draftId = uuidv4();
    const entities = this.onboarding.toDomainEntities(state, draftId, userId);

    // A profile may already exist because the HTTP layer creates a default one
    // on first contact. Reuse it instead of creating a second, empty profile
    // that would hide the real data from the dashboard.
    let profile = this.profileRepo.findByUserId(userId);
    if (profile) {
      this.profileRepo.update(profile.id, {
        type: entities.profile.type,
        dependents: entities.profile.dependents,
        householdSize: entities.profile.householdSize,
        currency: entities.profile.currency,
        horizonDays: entities.profile.horizonDays,
      });
      this.incomeRepo.deleteByProfileId(profile.id);
      this.expenseRepo.deleteByProfileId(profile.id);
    } else {
      profile = this.profileRepo.create(entities.profile);
    }
    const profileId = profile.id;
    for (const income of entities.incomes) {
      this.incomeRepo.create({ ...income, profileId });
    }
    for (const expense of entities.expenses) {
      this.expenseRepo.create({ ...expense, profileId });
    }
    for (const debt of entities.debts) {
      this.debtRepo.create({ ...debt, profileId });
    }

    const existingSavings = this.savingsRepo.findByProfileId(profileId);
    if (existingSavings) {
      this.savingsRepo.update(profileId, {
        amount: entities.savings.amount,
        available: entities.savings.available,
      });
    } else {
      this.savingsRepo.create({ ...entities.savings, profileId });
    }

    for (const goal of entities.financialGoals) {
      this.financialGoalRepo.create({
        ...goal,
        profileId,
      });
    }

    this.stateRepo.delete(userId);

    const fresh = this.memory.loadContext(userId, sessionId);
    return fresh.then((ctx) => {
      const plan = this.rebuildPlan(ctx);
      return this.buildResponse(
        sessionId,
        locale === "fr"
          ? "✅ Votre profil financier est configuré. Je connais maintenant votre salaire, la date de paie, votre loyer, vos crédits et votre épargne. Consultez votre tableau de bord ou posez-moi une question !"
          : "✅ Your financial profile is ready. You can now open the dashboard or ask me anything.",
        ResponseType.DASHBOARD,
        Intent.ONBOARDING,
        ProfileStatus.COMPLETE,
        [],
        [],
        this.dashboardData(plan, ctx),
        plan
          ? this.evaluation.evaluateFullStatus({
              profile: ctx.profile as Profile,
              incomes: ctx.incomes ?? [],
              expenses: ctx.expenses ?? [],
              savings: ctx.savings ?? ({} as Savings),
              debts: ctx.debts ?? [],
              plan,
            })
          : null,
        locale
      );
    });
  }

  /* ----------------------------------------------------------------------- */
  /*  Dashboard                                                              */
  /* ----------------------------------------------------------------------- */

  private async handleDashboard(
    sessionId: string,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    if (!context.profile) {
      return this.buildResponse(
        sessionId,
        "Commençons par l'onboarding pour connaître votre situation financière.",
        ResponseType.ONBOARDING_QUESTION,
        Intent.GET_DASHBOARD,
        ProfileStatus.INCOMPLETE,
        context.missingFields,
        context.assumptions,
        null,
        null,
        locale
      );
    }

    const plan = this.rebuildPlan(context);
    const evaluation = plan
      ? this.evaluation.evaluateFullStatus({
          profile: context.profile,
          incomes: context.incomes ?? [],
          expenses: context.expenses ?? [],
          savings: context.savings ?? ({} as Savings),
          debts: context.debts ?? [],
          plan,
        })
      : null;
    const dashboard = this.dashboardData(plan, context);

    return this.buildResponse(
      sessionId,
      this.formatDashboardResponse(plan, evaluation, locale, dashboard),
      ResponseType.DASHBOARD,
      Intent.GET_DASHBOARD,
      ProfileStatus.COMPLETE,
      [],
      context.assumptions,
      dashboard,
      evaluation,
      locale
    );
  }

  private rebuildPlan(context: any) {
    if (!context.profile) return null;
    const savings: Savings = context.savings ?? {
      id: "",
      profileId: context.profile.id,
      amount: 0,
      reservedForFuture: 0,
      available: 0,
      createdAt: "",
      updatedAt: "",
    };
    return this.planService.rebuild({
      profile: context.profile,
      incomes: context.incomes ?? [],
      expenses: context.expenses ?? [],
      savings,
      debts: context.debts ?? [],
    });
  }

  private dashboardData(plan: any, context: any): Record<string, unknown> {
    const savings: Savings = context.savings ?? {
      id: "",
      profileId: context.profile?.id ?? "",
      amount: 0,
      reservedForFuture: 0,
      available: 0,
      createdAt: "",
      updatedAt: "",
    };
    const cushion = FinancialEngine.safetyCushion({
      savings,
      expenses: context.expenses ?? [],
    });
    const evaluation = plan ? this.evaluation.evaluateFullStatus({
      profile: context.profile,
      incomes: context.incomes ?? [],
      expenses: context.expenses ?? [],
      savings,
      debts: context.debts ?? [],
      plan,
    }) : null;
    const alerts: string[] = [];
    if (plan?.redDay) alerts.push(`Jour rouge détecté : ${plan.redDay}`);
    if (plan?.lowestBalance < 0) alerts.push("Solde projeté négatif");
    for (const factor of evaluation?.riskFactors ?? []) alerts.push(factor);

    return {
      currentBalance: savings?.available ?? plan?.days?.[0]?.openingBalance ?? 0,
      startingBalance: plan?.startingBalance ?? savings?.available ?? 0,
      horizonStart: plan?.horizonStart ?? null,
      horizonEnd: plan?.horizonEnd ?? null,
      horizonDays: plan?.horizonDays ?? plan?.days?.length ?? 90,
      assumptions: plan?.assumptions ?? [],
      monthlyIncome: (context.incomes ?? [])
        .filter((i: any) => i.isRecurring)
        .reduce((sum: number, i: any) => sum + i.amount, 0),
      netCashflowMonthly: plan?.netCashflowMonthly ?? 0,
      essentialExpensesMonthly: plan?.essentialExpensesMonthly ?? 0,
      variableExpensesMonthly: plan?.variableExpensesMonthly ?? 0,
      debtPaymentsMonthly: plan?.debtPaymentsMonthly ?? 0,
      projectedBalanceEndOfMonth: plan?.projectedBalanceEndOfMonth ?? 0,
      lowestBalance: plan?.lowestBalance ?? 0,
      lowestBalanceDate: plan?.lowestBalanceDate ?? "",
      redDay: plan?.redDay ?? null,
      essentialExpensesRemaining: plan?.essentialExpensesRemaining ?? 0,
      nextIncomeDate: plan?.nextIncomeDate ?? "",
      nextIncomeAmount: plan?.nextIncomeAmount ?? 0,
      survivalWeeks: cushion.weeksOfSurvival,
      emergencyFundTarget: cushion.emergencyFundTarget,
      // Emergency fund progress (current savings vs 3× essential monthly; not double-counted)
      emergencyFundCurrent: cushion.availableSavings ?? cushion.current ?? savings?.available ?? 0,
      emergencyFundRemaining: cushion.amountToSave ?? 0,
      emergencyFundProgressPct:
        (cushion.emergencyFundTarget ?? 0) > 0
          ? Math.max(0, Math.min(100, Math.round(((cushion.availableSavings ?? cushion.current ?? 0) / (cushion.emergencyFundTarget ?? 1)) * 100)))
          : null,
      redDayInfo: plan?.redDayInfo ?? null,
      lowestBalanceEvents: plan?.lowestBalanceEvents ?? [],
      monthlyExpenses:
        (plan?.essentialExpensesMonthly ?? 0) +
        (plan?.variableExpensesMonthly ?? 0) +
        (plan?.debtPaymentsMonthly ?? 0),
      monthlyBudget: {
        income: plan?.monthlyIncome ?? 0,
        fixed: plan?.essentialExpensesMonthly ?? 0,
        variable: plan?.variableExpensesMonthly ?? 0,
        debt: plan?.debtPaymentsMonthly ?? 0,
        remaining: plan?.netCashflowMonthly ?? 0,
      },
      goals: (context.goals ?? []).map((g: any) => this.goalView(g)),
      days: plan?.days ?? [],
      alerts,
      profileType: context.profile?.type ?? null,
    };
  }

  /** Deterministic goal view — never invents target amount / date. */
  private goalView(g: any): Record<string, unknown> {
    const targetAmount = Number(g.targetAmount ?? 0);
    const currentSavedAmount = Number(g.currentSavedAmount ?? 0);
    const targetDate = g.targetDate ? String(g.targetDate) : "";
    const hasTarget = targetAmount > 0;
    const hasDate = !!targetDate;

    const progressPct = hasTarget
      ? Math.max(0, Math.min(100, Math.round((currentSavedAmount / targetAmount) * 100)))
      : null;

    let suggestedMonthlySavings: number | null = null;
    if (hasTarget && hasDate) {
      const today = new Date();
      const target = new Date(targetDate + "T00:00:00");
      const monthsLeft = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24 * 30));
      const remaining = Math.max(0, targetAmount - currentSavedAmount);
      suggestedMonthlySavings = monthsLeft > 0 ? Math.ceil(remaining / monthsLeft) : remaining;
    }

    const missing: string[] = [];
    if (!hasTarget) missing.push("targetAmount");
    if (!hasDate) missing.push("targetDate");

    return {
      id: g.id ?? null,
      title: g.title ?? "Objectif",
      targetAmount: hasTarget ? targetAmount : null,
      currentSavedAmount,
      targetDate: hasDate ? targetDate : null,
      progressPct,
      suggestedMonthlySavings,
      priority: g.priority ?? "medium",
      complete: missing.length === 0,
      missing,
    };
  }

  /* ----------------------------------------------------------------------- */
  /*  Affordability                                                          */
  /* ----------------------------------------------------------------------- */

  private async handleAffordability(
    sessionId: string,
    request: ChatRequest,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    const purchaseAmount = this.extractAmount(request.message ?? "");
    const purchaseDate = request.date || new Date().toLocaleDateString("en-CA");

    if (!purchaseAmount || !context.profile) {
      return this.buildResponse(
        sessionId,
        "Je n'ai pas assez d'informations pour évaluer cet achat. Pouvez-vous préciser le montant ?",
        ResponseType.TEXT,
        Intent.AFFORDABILITY,
        context.profile ? ProfileStatus.COMPLETE : ProfileStatus.INCOMPLETE,
        context.missingFields,
        context.assumptions,
        null,
        null,
        locale
      );
    }

    const savings: Savings = context.savings ?? {
      id: "",
      profileId: context.profile.id,
      amount: 0,
      reservedForFuture: 0,
      available: 0,
      createdAt: "",
      updatedAt: "",
    };

    const result = FinancialEngine.affordability({
      profile: context.profile,
      incomes: context.incomes,
      expenses: context.expenses,
      savings,
      debts: context.debts,
      purchaseAmount,
      purchaseDate,
    });

    const evaluation = this.evaluation.evaluateFullStatus({
      profile: context.profile,
      incomes: context.incomes,
      expenses: context.expenses,
      savings: context.savings ?? ({} as Savings),
      debts: context.debts ?? [],
      plan: result.scenarioAfter ?? result.scenarioBefore,
    });

    return this.buildResponse(
      sessionId,
      this.formatAffordabilityResponse(result, evaluation, locale),
      ResponseType.EVALUATION,
      request.intent === Intent.AFFORDABILITY_CHECK
        ? Intent.AFFORDABILITY_CHECK
        : Intent.AFFORDABILITY,
      ProfileStatus.COMPLETE,
      [],
      context.assumptions,
      {
        decision: result.decision,
        condition: result.condition,
        requiredAmount: result.requiredAmount,
        earliestDate: result.earliestDate,
        newLowestBalance: result.newLowestBalance,
        riskLevelAfterCondition: result.riskLevelAfterCondition,
        purchaseAmount,
        scenarioDaysBefore: result.scenarioBefore?.days ?? [],
        scenarioDaysAfter: result.scenarioAfter?.days ?? [],
      },
      evaluation,
      locale
    );
  }

  /* ----------------------------------------------------------------------- */
  /*  Log expense / income                                                   */
  /* ----------------------------------------------------------------------- */

  private async handleLogExpense(
    sessionId: string,
    request: ChatRequest,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    const message = request.message;
    const amount = this.extractAmount(message);
    if (!amount || !context.profile) {
      return this.buildResponse(
        sessionId,
        "Je n'ai pas compris le montant de la dépense. Essayez : 'J'ai dépensé 80 TND en courses'.",
        ResponseType.TEXT,
        Intent.LOG_EXPENSE,
        ProfileStatus.INCOMPLETE,
        context.missingFields,
        context.assumptions,
        null,
        null,
        locale
      );
    }

    const today = request.date || new Date().toISOString().split("T")[0];
    const essential = /loyer|rent|essential|facture|alimentation|course|grocer|manger/.test(
      message.toLowerCase()
    );
    const expense = this.expenseRepo.create({
      profileId: context.profile.id,
      label: this.extractLabel(message, "Dépense"),
      amount,
      dayOfMonth: Number(today.split("-")[2]),
      isRecurring: false,
      category: essential ? "essential" : "discretionary",
      isEssential: essential,
      confidence: "known",
      startDate: today,
    });

    // Reload persisted context so the rebuilt plan and response include the new expense.
    context = await this.memory.loadContext(context.userId, sessionId);

    const plan = this.rebuildPlan(context);
    return this.buildResponse(
      sessionId,
      `✅ Dépense de ${amount / 1000} TND enregistrée. Votre plan financier a été recalculé.`,
      ResponseType.TEXT,
      Intent.LOG_EXPENSE,
      ProfileStatus.COMPLETE,
      [],
      context.assumptions,
      { expense, dashboard: this.dashboardData(plan, context) },
      plan
        ? this.evaluation.evaluateFullStatus({
            profile: context.profile,
            incomes: context.incomes ?? [],
            expenses: context.expenses ?? [],
            savings: context.savings ?? ({} as Savings),
            debts: context.debts ?? [],
            plan,
          })
        : null,
      locale
    );
  }

  private async handleLogIncome(
    sessionId: string,
    request: ChatRequest,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    const message = request.message;
    const amount = this.extractAmount(message);
    if (!amount || !context.profile) {
      return this.buildResponse(
        sessionId,
        "Je n'ai pas compris le montant du revenu. Essayez : 'J'ai reçu 300 TND de prime'.",
        ResponseType.TEXT,
        Intent.LOG_INCOME,
        ProfileStatus.INCOMPLETE,
        context.missingFields,
        context.assumptions,
        null,
        null,
        locale
      );
    }

    const today = request.date || new Date().toISOString().split("T")[0];
    const income = this.incomeRepo.create({
      profileId: context.profile.id,
      label: this.extractLabel(message, "Revenu"),
      amount,
      dayOfMonth: Number(today.split("-")[2]),
      isRecurring: false,
      reliability: "stable",
      startDate: today,
    });

    // Reload persisted context so the rebuilt plan and response include the new income.
    context = await this.memory.loadContext(context.userId, sessionId);

    const plan = this.rebuildPlan(context);
    return this.buildResponse(
      sessionId,
      `✅ Revenu de ${amount / 1000} TND enregistré. Votre prévision a été mise à jour.`,
      ResponseType.TEXT,
      Intent.LOG_INCOME,
      ProfileStatus.COMPLETE,
      [],
      context.assumptions,
      { income, dashboard: this.dashboardData(plan, context) },
      plan
        ? this.evaluation.evaluateFullStatus({
            profile: context.profile,
            incomes: context.incomes ?? [],
            expenses: context.expenses ?? [],
            savings: context.savings ?? ({} as Savings),
            debts: context.debts ?? [],
            plan,
          })
        : null,
      locale
    );
  }

  /* ----------------------------------------------------------------------- */
  /*  Safety cushion / stress test / chat                                    */
  /* ----------------------------------------------------------------------- */

  private async handleSafetyCushion(
    sessionId: string,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    if (!context.profile) {
      return this.buildResponse(
        sessionId,
        "J'ai besoin de votre profil financier pour calculer le coussin de sécurité.",
        ResponseType.TEXT,
        Intent.SAFETY_CUSHION,
        ProfileStatus.INCOMPLETE,
        context.missingFields,
        context.assumptions,
        null,
        null,
        locale
      );
    }

    const savings: Savings = context.savings ?? {
      id: "",
      profileId: context.profile.id,
      amount: 0,
      reservedForFuture: 0,
      available: 0,
      createdAt: "",
      updatedAt: "",
    };
    const result = FinancialEngine.safetyCushion({
      savings,
      expenses: context.expenses ?? [],
    });

    return this.buildResponse(
      sessionId,
      this.formatSafetyCushionResponse(result, locale),
      ResponseType.TEXT,
      Intent.SAFETY_CUSHION,
      ProfileStatus.COMPLETE,
      [],
      context.assumptions,
      result as unknown as Record<string, unknown>,
      null,
      locale
    );
  }

  private async handleStressTest(
    sessionId: string,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    if (!context.profile) {
      return this.buildResponse(
        sessionId,
        "Configurez d'abord votre profil financier.",
        ResponseType.TEXT,
        Intent.STRESS_TEST,
        ProfileStatus.INCOMPLETE,
        context.missingFields,
        context.assumptions,
        null,
        null,
        locale
      );
    }

    const savings: Savings = context.savings ?? {
      id: "",
      profileId: context.profile.id,
      amount: 0,
      reservedForFuture: 0,
      available: 0,
      createdAt: "",
      updatedAt: "",
    };
    const inputs = {
      profile: context.profile,
      incomes: context.incomes ?? [],
      expenses: context.expenses ?? [],
      savings,
      debts: context.debts ?? [],
    };
    const result = FinancialEngine.stressTest({
      ...inputs,
      scenario: {
        id: "income_loss_50",
        type: "income_loss" as const,
        amount: Math.round(
          (context.incomes ?? []).reduce((s: number, i: any) => s + i.amount, 0) / 2
        ),
      },
    });

    return this.buildResponse(
      sessionId,
      `📉 Test de stress : le solde le plus bas passe à ${(result.planAfter?.lowestBalance ?? 0) / 1000} TND (impact : ${(result.impactOnLowestBalance ?? 0) / 1000} TND).`,
      ResponseType.PLAN,
      Intent.STRESS_TEST,
      ProfileStatus.COMPLETE,
      [],
      context.assumptions,
      result as unknown as Record<string, unknown>,
      result.planAfter
      ? this.evaluation.evaluateFullStatus({
          profile: context.profile,
          incomes: context.incomes ?? [],
          expenses: context.expenses ?? [],
          savings: context.savings ?? ({} as Savings),
          debts: context.debts ?? [],
          plan: result.planAfter,
        })
      : null,
      locale
    );
  }

  private async handleChat(
    sessionId: string,
    request: ChatRequest,
    context: any,
    locale: Locale
  ): Promise<ChatResponse> {
    const llmResponse = await this.callLLM(request.message ?? "", context, locale);
    return this.buildResponse(
      sessionId,
      llmResponse,
      ResponseType.TEXT,
      Intent.CHAT,
      context.profile ? ProfileStatus.COMPLETE : ProfileStatus.INCOMPLETE,
      context.missingFields,
      context.assumptions,
      null,
      null,
      locale
    );
  }

  /* ----------------------------------------------------------------------- */
  /*  LLM call (OpenRouter)                                                  */
  /* ----------------------------------------------------------------------- */

  private async callLLM(message: string, context: any, locale: Locale): Promise<string> {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const baseUrl =
      process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
    const model =
      process.env.LLM_MODEL || process.env.OPENROUTER_MODEL || "qwen/qwen4-35b-a3b";

    if (!apiKey) {
      throw new LLMError("OPENROUTER_API_KEY not configured");
    }

    const payload = {
      model,
      messages: [
        { role: "system", content: this.getSystemPrompt(locale, context) },
        { role: "user", content: message },
      ],
      temperature: 0.3,
      max_tokens: 1000,
    };

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new LLMError(`OpenRouter error: ${response.status} ${await response.text()}`);
      }
      const data: any = await response.json();
      return data.choices?.[0]?.message?.content || "Je n'ai pas pu générer une réponse.";
    } catch (error) {
      if (error instanceof LLMError) throw error;
      throw new LLMError(`LLM call failed: ${(error as Error).message}`);
    }
  }

  private getSystemPrompt(locale: Locale, context: any): string {
    const profileType = context.profile?.type ?? "non identifié";
    const profileLabel = this.getProfileLabel(profileType, locale);
    const incomes = context.incomes?.map((i: any) => `- ${i.label}: ${i.amount / 1000} TND le jour ${i.dayOfMonth}`).join("\n") || "Aucun";
    const expenses = context.expenses?.map((e: any) => `- ${e.label}: ${e.amount / 1000} TND le jour ${e.dayOfMonth} (${e.category})`).join("\n") || "Aucune";
    const debts = context.debts?.map((d: any) => `- ${d.label}: ${d.monthlyPayment / 1000} TND/mois`).join("\n") || "Aucune";
    const savings = context.savings ? `${context.savings.available / 1000} TND disponibles` : "Aucune épargne";
    const plan = context.latestPlan;
    const forecast = plan
      ? `\nForecast (deterministic Financial Engine, already computed — do not recompute):\n` +
        `- Starting balance: ${(plan.startingBalance ?? plan.days?.[0]?.openingBalance ?? 0) / 1000} TND\n` +
        `- Lowest projected balance: ${(plan.lowestBalance ?? 0) / 1000} TND on ${plan.lowestBalanceDate ?? "-"}\n` +
        `- Red day: ${plan.redDay ?? "none"}\n` +
        `- Monthly net cash-flow: ${(plan.netCashflowMonthly ?? 0) / 1000} TND\n` +
        `- Horizon: ${plan.horizonStart ?? "-"} to ${plan.horizonEnd ?? "-"}`
      : "";

    return `You are the Financial Assistant Agent for RASSA.
Locale: ${locale}. Profile: ${profileType} (${profileLabel}).
Incomes:\n${incomes}\nExpenses:\n${expenses}\nDebts:\n${debts}\nSavings: ${savings}${forecast}
RULES:
- Never perform financial calculations yourself; the Financial Engine does that.
- Never invent financial figures. Use only the data above.
- If a figure is not provided above, say that the information is insufficient instead of estimating it.
- Be concise, clear and supportive.
- Always include a financial disclaimer conceptually (the API appends one).`;
  }

  private getProfileLabel(profileType: string, locale: Locale): string {
    const labels: Record<string, Record<string, string>> = {
      young_single_employee: { fr: "Jeune salarié", en: "Young Single Employee", ar: "موظف شاب", tn: "Jeune employé" },
      couple_with_kids: { fr: "Couple avec deux enfants", en: "Couple with Two Kids", ar: "زوج مع طفلين", tn: "Couple m3a awlad" },
      retired_father: { fr: "Père retraité", en: "Retired Father", ar: "أب متقاعد", tn: "Mte3ed" },
    };
    return labels[profileType]?.[locale] ?? labels[profileType]?.fr ?? profileType;
  }

  /* ----------------------------------------------------------------------- */
  /*  Formatters & helpers                                                   */
  /* ----------------------------------------------------------------------- */

  private formatDashboardResponse(
    plan: any,
    evaluation: any,
    locale: Locale,
    dashboard?: Record<string, any>
  ): string {
    const tnd = (v: number) => (v / 1000).toFixed(3);
    // Current available balance = starting balance of the forecast (not end-of-horizon)
    const currentBalance = plan?.startingBalance ?? plan?.days?.[0]?.openingBalance ?? 0;
    const survivalWeeks = dashboard?.survivalWeeks ?? evaluation?.survivalWeeks ?? "-";
    const emergencyFundTarget =
      dashboard?.emergencyFundTarget ?? evaluation?.emergencyFundTarget ?? 0;
    const lines = [
      "📊 Votre tableau de bord financier :",
      `- Solde actuel : ${tnd(currentBalance)} TND`,
      `- Revenu mensuel : ${tnd(plan?.monthlyIncome ?? plan?.nextIncomeAmount ?? 0)} TND`,
      `- Solde net mensuel : ${tnd(plan?.netCashflowMonthly ?? 0)} TND`,
      `- Point bas : ${tnd(plan?.lowestBalance ?? 0)} TND le ${plan?.lowestBalanceDate ?? "-"}`,
      plan?.redDay ? `- 🚨 Jour rouge : ${plan.redDay}` : "- ✅ Aucun jour rouge",
      `- Semaines de survie : ${survivalWeeks}`,
      `- Fonds d'urgence cible : ${tnd(emergencyFundTarget)} TND`,
    ];
    if (evaluation) {
      lines.push(`- Santé financière : ${evaluation.financialHealth}`);
      lines.push(`- Niveau de risque : ${evaluation.riskLevel}`);
    }
    return lines.join("\n");
  }

  private formatAffordabilityResponse(result: any, evaluation: any, locale: Locale): string {
    const tnd = (v: number) => (v / 1000).toFixed(3);
    const condition = {
      REPORTER: "attendre le prochain salaire",
      REDUIRE: "réduire le montant de l'achat",
      EPARGNER_DABORD: "épargner d'abord",
      FRACTIONNER: "fractionner le paiement",
    } as Record<string, string>;

    switch (result.decision) {
      case "YES":
        return `✅ OUI — Vous pouvez acheter cet article. Votre point bas reste au-dessus du seuil de sécurité. Risque : ${evaluation?.riskLevel ?? "faible"}.`;
      case "NO":
        return `❌ NON — Cet achat n'est pas recommandé : il ferait descendre votre solde sous le seuil des dépenses essentielles.`;
      case "YES_IF":
        return `⚠️ YES IF — Oui, à condition de ${condition[result.condition] ?? result.condition}. ${
          result.condition === "REDUIRE"
            ? "Montant maximum possible"
            : result.condition === "EPARGNER_DABORD"
            ? "Épargne à constituer"
            : "Montant nécessaire"
        } : ${tnd(result.requiredAmount ?? 0)} TND. À partir du ${result.earliestDate}. Nouveau point bas : ${tnd(result.newLowestBalance ?? 0)} TND.`;
      default:
        return "Je n'ai pas pu évaluer cet achat.";
    }
  }

  private formatSafetyCushionResponse(result: any, locale: Locale): string {
    const tnd = (v: number) => (v / 1000).toFixed(3);
    return `🛡️ Coussin de sécurité :
- Épargne disponible : ${tnd(result.availableSavings)} TND
- Dépenses essentielles : ${tnd(result.essentialExpensesMonthly)} TND/mois
- Semaines de survie : ${result.weeksOfSurvival}
- Fonds d'urgence cible : ${tnd(result.emergencyFundTarget)} TND
- À économiser : ${tnd(result.amountToSave)} TND`;
  }

  private extractLabel(message: string, fallback: string): string {
    const cleaned = message
      .replace(/\d[\d\s]*/g, "")
      .replace(/\b(TND|DT|dinars?|francs?)\b/gi, "")
      .replace(/^(j'ai|jai|je|ai|j|i)\s+(dépensé|depense|payé|paye|reçu|recu|spent|received|paid|got)\s+/gi, "")
      .replace(/^(spent|received|paid)\s+/gi, "")
      .trim();
    return cleaned.slice(0, 60) || fallback;
  }

  private extractAmount(message: string): number | null {
    const match = message.replace(/,/g, " ").match(/\d[\d\s]*/);
    if (!match) return null;
    const val = parseInt(match[0].replace(/\s/g, ""), 10);
    return isNaN(val) || val <= 0 ? null : val * 1000;
  }

  private buildResponse(
    sessionId: string,
    response: string,
    responseType: ResponseType,
    intent: Intent,
    profileStatus: ProfileStatus,
    missingFields: string[],
    assumptions: Assumption[],
    data: Record<string, unknown> | null,
    evaluation: FinancialEvaluation | null,
    locale: Locale
  ): ChatResponse {
    return {
      success: true,
      sessionId,
      response,
      responseType,
      intent,
      profileStatus,
      missingFields,
      assumptions,
      data,
      evaluation,
      disclaimer: getDisclaimer(locale === "en" ? "fr" : locale),
      timestamp: new Date().toISOString(),
    };
  }
}

const REQUIRED_FIELDS_TOTAL = 6;