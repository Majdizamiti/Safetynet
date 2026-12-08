/**
 * Chat Controller - HTTP layer for POST /api/chat and POST /api/chat/profile.
 * Public endpoint (No JWT auth required).
 * Payload: { userId: string, message: string, date?: string }
 * Response 200 OK: { reply: string, ... }
 */

import { Request, Response, NextFunction } from "express";
import { ChatOrchestrator } from "../../orchestrator/chat.orchestrator";
import { MemoryService } from "../../services/memory.service";
import { AppError } from "../../shared/errors";
import { getDatabase } from "../../database";
import { ProfileType } from "../../shared/types";
import {
  SessionRepository,
  UserRepository,
  ProfileRepository,
  IncomeRepository,
  ExpenseRepository,
  SavingsRepository,
} from "../../database/repositories";

let orchestrator: ChatOrchestrator | null = null;

export function getOrchestrator(): ChatOrchestrator {
  if (!orchestrator) {
    const memory = new MemoryService();
    orchestrator = new ChatOrchestrator(memory);
  }
  return orchestrator;
}

const db = getDatabase();
const sessionRepo = new SessionRepository(db);
const userRepo = new UserRepository(db);
const profileRepo = new ProfileRepository(db);
const incomeRepo = new IncomeRepository(db);
const expenseRepo = new ExpenseRepository(db);
const savingsRepo = new SavingsRepository(db);

/**
 * Ensure user exists in database for the given userId.
 * Creates user and default profile if first time.
 */
function ensureUserExists(userId: string): void {
  const existingUser = userRepo.findById(userId);
  if (!existingUser) {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`
    ).run(userId, `${userId}@rassa.local`, "no_password", now, now);

    profileRepo.create({
      userId,
      type: ProfileType.YOUNG_SINGLE_EMPLOYEE,
      currency: "TND",
      horizonDays: 90,
      dependents: 0,
      country: "Tunisia",
      householdSize: 1,
    });
  }
}

/**
 * Resolve active session for the userId.
 */
function resolveSessionId(userId: string): string {
  const rows = db
    .prepare(`SELECT * FROM sessions WHERE user_id = ?`)
    .all(userId) as any[];
  if (rows.length > 0) {
    return rows[0].id;
  }
  const session = sessionRepo.create({ userId });
  return session.id;
}

export function profileHandler(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    const {
      userId: rawUserId,
      profileType,
      dependents,
      bankBalance,
      savings,
      salary,
      salaryPaymentDay,
      rent,
      otherFixedExpenses,
    } = req.body || {};

    const userId =
      rawUserId && typeof rawUserId === "string" && rawUserId.trim()
        ? rawUserId.trim()
        : "user_" + Math.random().toString(36).substring(2, 9);

    ensureUserExists(userId);

    let profile = profileRepo.findByUserId(userId);
    const pType = (profileType || ProfileType.YOUNG_SINGLE_EMPLOYEE) as ProfileType;
    const dep =
      dependents !== undefined
        ? Number(dependents)
        : pType === ProfileType.COUPLE_WITH_KIDS
        ? 2
        : 0;

    if (!profile) {
      profile = profileRepo.create({
        userId,
        type: pType,
        currency: "TND",
        horizonDays: 90,
        dependents: dep,
        country: "Tunisia",
        householdSize: dep > 0 ? dep + 1 : 1,
      });
    } else {
      profileRepo.update(profile.id, { type: pType, dependents: dep });
    }

    // Incomes
    incomeRepo.deleteByProfileId(profile.id);
    if (salary !== undefined && Number(salary) > 0) {
      incomeRepo.create({
        profileId: profile.id,
        label: "Salaire mensuel net",
        amount: Number(salary) * 1000,
        dayOfMonth: Number(salaryPaymentDay || 28),
        isRecurring: true,
        incomeType: "salary",
        reliability: "stable",
        paymentFrequency: "monthly",
        startDate: new Date().toISOString().split("T")[0],
      });
    }

    // Expenses (Rent & Other fixed expenses)
    expenseRepo.deleteByProfileId(profile.id);
    if (rent !== undefined && Number(rent) > 0) {
      expenseRepo.create({
        profileId: profile.id,
        label: "Loyer mensuel",
        amount: Number(rent) * 1000,
        dayOfMonth: 1,
        isRecurring: true,
        category: "essential",
        expenseGroup: "fixed",
        confidence: "known",
        isEssential: true,
        paymentFrequency: "monthly",
        startDate: new Date().toISOString().split("T")[0],
      });
    }

    if (otherFixedExpenses !== undefined && Number(otherFixedExpenses) > 0) {
      expenseRepo.create({
        profileId: profile.id,
        label: "Autres dépenses fixes",
        amount: Number(otherFixedExpenses) * 1000,
        dayOfMonth: 5,
        isRecurring: true,
        category: "essential",
        expenseGroup: "fixed",
        confidence: "known",
        isEssential: true,
        paymentFrequency: "monthly",
        startDate: new Date().toISOString().split("T")[0],
      });
    }

    // Savings & Current Balance
    const existingSavings = savingsRepo.findByProfileId(profile.id);
    const currentBankBalance = Number(bankBalance ?? 1000) * 1000;
    const availableSavingsAmount = Number(savings ?? 3000) * 1000;
    const totalAvailable = currentBankBalance + availableSavingsAmount;
    const now = new Date().toISOString();

    if (!existingSavings) {
      savingsRepo.create({
        profileId: profile.id,
        amount: totalAvailable,
        bankBalance: currentBankBalance,
        cashAvailable: 0,
        savingsAccount: availableSavingsAmount,
        emergencySavings: availableSavingsAmount,
        otherAvailableFunds: 0,
        reservedForFuture: 0,
        available: totalAvailable,
        lastBalanceUpdate: now,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      savingsRepo.update(profile.id, {
        amount: totalAvailable,
        available: totalAvailable,
      });
    }

    res.status(200).json({ success: true, message: "Profil enregistré", userId });
  } catch (error) {
    next(error);
  }
}

export async function chatHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      userId: rawUserId,
      message,
      date,
      intent,
      sessionId: rawSessionId,
      locale,
      contextSnapshot,
    } = req.body || {};

    const messageText = typeof message === "string" ? message.trim() : "";

    // Message is required unless an explicit intent is provided (e.g. GET_DASHBOARD / plan refresh).
    if (!messageText && !intent) {
      res.status(400).json({
        success: false,
        error: "INVALID_REQUEST",
        message: "Le champ 'message' est obligatoire.",
      });
      return;
    }

    const userId =
      rawUserId && typeof rawUserId === "string" && rawUserId.trim()
        ? rawUserId.trim()
        : "user_default";

    // Ensure household record exists in BDD
    ensureUserExists(userId);

    const sessionId =
      rawSessionId && typeof rawSessionId === "string" && rawSessionId.trim()
        ? rawSessionId.trim()
        : resolveSessionId(userId);

    const request: Parameters<ChatOrchestrator["handle"]>[0] = {
      userId,
      sessionId,
      message: messageText,
      intent: typeof intent === "string" ? (intent as any) : undefined,
      locale: typeof locale === "string" ? (locale as any) : "fr",
      date: date && typeof date === "string" ? date.trim() : undefined,
      contextSnapshot,
    };

    const orch = getOrchestrator();
    const response = await orch.handle(request);

    // Return exact requested format: { reply: "..." }
    res.status(200).json({
      reply: response.response,
      success: response.success,
      sessionId,
      intent: response.intent,
      responseType: response.responseType,
      profileStatus: response.profileStatus,
      data: response.data,
      evaluation: response.evaluation,
      timestamp: response.timestamp,
    });
  } catch (error) {
    next(error);
  }
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("Error:", err.message);

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.code,
      message: err.message,
    });
    return;
  }

  res.status(500).json({
    success: false,
    error: "INTERNAL_ERROR",
    message: "Erreur interne du serveur",
  });
}
