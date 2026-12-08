/**
 * Shared types and DTOs for Rassa Backend.
 * All monetary values are stored in millimes (integers) to avoid floating-point errors.
 */
export type Millimes = number;
export function toMillimes(tnd: number): Millimes {
  return Math.round(tnd * 1000);
}
export function toTnd(millimes: Millimes): number {
  return millimes / 1000;
}
export interface ChatRequest {
    userId: string;
    sessionId: string;
    message: string;
    intent?: Intent;
    locale?: "fr" | "en" | "ar" | "tn";
    date?: string;
    contextSnapshot?: {
        includePlan?: boolean;
        includeEvaluation?: boolean;
    };
}
export interface ChatResponse {
    success: boolean;
    sessionId: string;
    response: string;
    responseType: ResponseType;
    intent: Intent;
    profileStatus: ProfileStatus;
    missingFields: string[];
    assumptions: Assumption[];
    data: Record<string, unknown> | null;
    evaluation: FinancialEvaluation | null;
    disclaimer: string;
    timestamp: string;
}
export interface Assumption {
    id: string;
    category?: string;
    description?: string;
    field?: string;
    unit?: string;
    status?: string;
    estimatedValue: Millimes;
    confidence?: string;
    source?: string;
}
export enum Intent {
    CHAT = "CHAT",
    ONBOARDING = "ONBOARDING",
    GET_DASHBOARD = "GET_DASHBOARD",
    AFFORDABILITY = "AFFORDABILITY",
    AFFORDABILITY_CHECK = "AFFORDABILITY_CHECK",
    SAFETY_CUSHION = "SAFETY_CUSHION",
    STRESS_TEST = "STRESS_TEST",
    LOG_EXPENSE = "LOG_EXPENSE",
    LOG_INCOME = "LOG_INCOME"
}
export enum ResponseType {
    TEXT = "TEXT",
    DECISION = "DECISION",
    DASHBOARD = "DASHBOARD",
    EVALUATION = "EVALUATION",
    QUESTION = "QUESTION",
    ONBOARDING_QUESTION = "ONBOARDING_QUESTION",
    PLAN = "PLAN"
}
export enum ProfileStatus {
    INCOMPLETE = "INCOMPLETE",
    COMPLETE = "COMPLETE"
}
export enum RiskLevel {
    LOW = "LOW",
    MODERATE = "MODERATE",
    HIGH = "HIGH",
    CRITICAL = "CRITICAL"
}
export enum FinancialStatus {
    STABLE = "STABLE",
    WARNING = "WARNING",
    CRITICAL = "CRITICAL",
    HIGH_RISK = "HIGH_RISK",
    MODERATE_RISK = "MODERATE_RISK"
}
export enum FinancialHealth {
    STABLE = "STABLE",
    FRAGILE = "FRAGILE",
    AT_RISK = "AT_RISK"
}
export enum AffordabilityDecision {
    YES = "YES",
    NO = "NO",
    YES_IF = "YES_IF"
}
export enum YesIfCondition {
    REPORTER = "REPORTER",
    REDUIRE = "REDUIRE",
    EPARGNER_DABORD = "EPARGNER_DABORD",
    FRACTIONNER = "FRACTIONNER"
}
export enum DayStatus {
    GREEN = "GREEN",
    RED = "RED",
    YELLOW = "YELLOW",
    NEGATIVE = "NEGATIVE"
}
export interface SafetyCushionResult {
    target: Millimes;
    current: Millimes;
    status: string;
    weeksOfSurvival?: number;
    emergencyFundTarget?: Millimes;
    amountToSave?: Millimes;
    availableSavings?: Millimes;
    essentialExpensesMonthly?: Millimes;
    essentialExpensesWeekly?: Millimes;
}
export interface StressTestResult {
    passed?: boolean;
    message?: string;
    planBefore?: FinancialPlan;
    planAfter?: FinancialPlan;
    impactOnLowestBalance?: Millimes;
    scenarioId?: string;
    newRedDay?: string | null;
}
export interface User {
    id: string;
    email: string;
    passwordHash: string;
    createdAt: string;
    updatedAt: string;
}
export enum ProfileType {
    YOUNG_SINGLE_EMPLOYEE = "young_single_employee",
    COUPLE_WITH_KIDS = "couple_with_kids",
    RETIRED_FATHER = "retired_father"
}
export interface Profile {
    id: string;
    userId: string;
    fullName?: string;
    age?: number;
    type: ProfileType;
    maritalStatus?: string;
    dependents: number;
    country: string;
    currency: string;
    householdSize: number;
    employmentStatus?: string;
    horizonDays: number;
    preferences?: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
}
export interface Session {
    id: string;
    userId: string;
    createdAt: string;
    lastActivityAt: string;
}
export interface Message {
    id: string;
    sessionId: string;
    role: "user" | "assistant";
    content: string;
    intent?: Intent;
    metadata?: Record<string, unknown>;
    structuredData?: any;
    timestamp: string;
}
export interface Income {
    id: string;
    profileId: string;
    label: string;
    amount: Millimes;
    dayOfMonth: number;
    isRecurring: boolean;
    incomeType?: string;
    reliability?: string;
    paymentFrequency?: string;
    nextPaymentDate?: string;
    startDate: string;
    endDate?: string;
}
export interface Expense {
    id: string;
    profileId: string;
    label: string;
    amount: Millimes;
    dayOfMonth: number;
    isRecurring: boolean;
    category: string;
    expenseGroup?: string;
    confidence?: string;
    estimatedMin?: Millimes;
    estimatedMax?: Millimes;
    isEssential: boolean;
    paymentFrequency?: string;
    nextPaymentDate?: string;
    startDate: string;
    endDate?: string;
}
export interface Debt {
    id: string;
    profileId: string;
    label: string;
    debtType?: string;
    totalAmount: Millimes;
    monthlyPayment: Millimes;
    interestRate?: number;
    remainingMonths?: number;
    status?: string;
    nextPaymentDate?: string;
    startDate: string;
}
export interface Savings {
    id: string;
    profileId: string;
    amount: Millimes;
    bankBalance?: Millimes;
    cashAvailable?: Millimes;
    savingsAccount?: Millimes;
    emergencySavings?: Millimes;
    otherAvailableFunds?: Millimes;
    reservedForFuture: Millimes;
    available: Millimes;
    lastBalanceUpdate: string;
    createdAt: string;
    updatedAt: string;
}
export interface FinancialEvent {
    id: string;
    profileId: string;
    name: string;
    amount: Millimes;
    expectedDate: string;
    eventType: string;
    isEssential: boolean;
    confidence?: string;
    isRecurring?: boolean;
    createdAt?: string;
}
export interface FinancialGoal {
    id: string;
    profileId: string;
    title: string;
    targetAmount: Millimes;
    currentSavedAmount?: Millimes;
    targetDate: string;
    priority?: string;
    monthlySavingsTarget?: Millimes;
    createdAt?: string;
}
export interface FinancialSummary {
    incomeTotal: Millimes;
    fixedExpensesTotal: Millimes;
    variableExpensesTotal: Millimes;
    unexpectedExpensesTotal: Millimes;
    netMonthlyCashflow: Millimes;
    availableSavings: Millimes;
}
export interface PlanDay {
    id?: string;
    planId?: string;
    date: string;
    openingBalance: Millimes;
    income: Millimes;
    expenses: Millimes;
    events: Millimes | any[];
    closingBalance: Millimes;
    isNegative?: boolean;
    status?: string;
    notes?: string;
}
export interface FinancialPlan {
    id?: string;
    profileId?: string;
    horizonStart: string;
    horizonEnd: string;
    horizonDays?: number;
    startingBalance?: Millimes;
    lowestBalance: Millimes;
    lowestBalanceDate: string;
    redDaysCount?: number;
    firstRedDay?: string | null;
    redDay?: string | null;
    version?: number;
    rulesVersion?: number | string;
    engineVersion?: number | string;
    inputHash?: string;
    projectedBalanceEndOfMonth: Millimes;
    essentialExpensesRemaining: Millimes;
    monthlyIncome?: Millimes;
    essentialExpensesMonthly?: Millimes;
    variableExpensesMonthly?: Millimes;
    debtPaymentsMonthly?: Millimes;
    netCashflowMonthly?: Millimes;
    nextIncomeDate: string | null;
    nextIncomeAmount: Millimes;
    days: PlanDay[];
    assumptions?: Array<{ description: string; estimatedValue?: Millimes; confidence?: string }>;
    redDayInfo?: { date: string; projectedBalance: Millimes; essentialExpensesRemaining: Millimes; nextIncomeDate: string | null; reason: string } | null;
    lowestBalanceEvents?: string[];
    createdAt?: string;
}
export interface FinancialEvaluation {
    riskLevel?: RiskLevel | string;
    financialHealth?: string;
    survivalWeeks?: number;
    weeksOfSurvival?: number;
    emergencyFundTarget?: Millimes;
    amountToSave?: Millimes;
    redFlags?: string[];
    riskFactors?: string[];
    financialStatus?: string;
    debtToIncomeRatio?: number;
    recommendations?: string[] | any[];
}
export interface Transaction {
    id: string;
    profileId: string;
    type?: string;
    amount?: Millimes;
    label?: string;
    date?: string;
    category?: string;
    year?: number;
    month?: number;
    incomeTotal?: Millimes;
    fixedExpensesTotal?: Millimes;
    variableExpensesTotal?: Millimes;
    unexpectedExpensesTotal?: Millimes;
}
