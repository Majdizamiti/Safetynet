/**
 * Base repository pattern for SQLite database access.
 * All repositories are isolated per userId for data security.
 */

export { BaseRepository } from "./base.repository";
export { UserRepository } from "./user.repository";
export { OnboardingStateRepository } from "./onboarding-state.repository";
export { ProfileRepository } from "./profile.repository";
export { SessionRepository } from "./session.repository";
export { MessageRepository } from "./message.repository";
export { IncomeRepository } from "./income.repository";
export { ExpenseRepository } from "./expense.repository";
export { DebtRepository } from "./debt.repository";
export { SavingsRepository } from "./savings.repository";
export { PlanRepository } from "./plan.repository";
export { EvaluationRepository } from "./evaluation.repository";
export { AssumptionRepository } from "./assumption.repository";
export { FinancialEventRepository } from "./financial-event.repository";
export { FinancialGoalRepository } from "./financial-goal.repository";
export { TransactionRepository } from "./transaction.repository";
