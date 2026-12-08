/**
 * Deterministic Financial Status Evaluator.
 * Evaluates user financial metrics against explicit thresholds.
 * NO LLM involved — 100% deterministic code.
 */

import {
  Profile,
  Income,
  Expense,
  Savings,
  Debt,
  FinancialPlan,
  FinancialEvaluation,
  FinancialStatus,
  FinancialHealth,
  RiskLevel,
  Millimes,
  toTnd,
} from "../../shared/types";

export interface StatusEvaluationParams {
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  savings: Savings;
  debts: Debt[];
  plan: FinancialPlan;
}

export function evaluateFinancialStatus({
  profile,
  incomes,
  expenses,
  savings,
  debts,
  plan,
}: StatusEvaluationParams): FinancialEvaluation {
  // 1. Calculate Monthly Net Income (Stable & Confirmed income only)
  // Only recurring flows describe the monthly situation; one-off logged
  // transactions must not distort ratios, survival weeks or the emergency target.
  const monthlyIncome = incomes
    .filter((i) => i.isRecurring && i.reliability === "stable")
    .reduce((sum, i) => sum + i.amount, 0);

  // 2. Calculate Monthly Debt Installments
  const monthlyDebtInstallments = debts
    .filter((d) => d.status === "active")
    .reduce((sum, d) => sum + d.monthlyPayment, 0);

  // 3. Debt-to-Income Ratio
  const debtToIncomeRatio =
    monthlyIncome > 0
      ? Number(((monthlyDebtInstallments / monthlyIncome) * 100).toFixed(1))
      : 0;

  // 4. Monthly Essential Expenses
  const essentialExpensesMonthly = expenses
    .filter((e) => e.isRecurring)
    .filter((e) => e.isEssential || e.category === "essential")
    .reduce((sum, e) => sum + e.amount, 0);

  // 5. Survival Weeks & Emergency Fund
  const availableSavings = savings.available || savings.amount || 0;
  const essentialWeekly = essentialExpensesMonthly / 4.33;
  const survivalWeeks =
    essentialWeekly > 0 ? Number((availableSavings / essentialWeekly).toFixed(1)) : 0;
  const emergencyFundTarget = essentialExpensesMonthly * 3;

  // 6. Check for Red Days or Negative Balances
  const hasRedDay = Boolean(plan.redDay);
  const lowestBalance = plan.lowestBalance;
  const isLowestNegative = lowestBalance < 0;

  // 7. Monthly net cash-flow deficit (income does not cover recurring expenses)
  const monthlyDeficit = typeof plan.netCashflowMonthly === "number" ? plan.netCashflowMonthly < 0 : false;

  const riskFactors: string[] = [];

  // Determine Deterministic Financial Status
  let financialStatus: FinancialStatus = FinancialStatus.STABLE;
  let riskLevel: RiskLevel = RiskLevel.LOW;
  let financialHealth: FinancialHealth = FinancialHealth.STABLE;

  if (isLowestNegative || hasRedDay || debtToIncomeRatio > 50 || survivalWeeks < 2 || monthlyDeficit) {
    financialStatus = FinancialStatus.CRITICAL;
    riskLevel = RiskLevel.HIGH;
    financialHealth = FinancialHealth.AT_RISK;

    if (hasRedDay) riskFactors.push(`Solde rouge projeté le ${plan.redDay}`);
    if (isLowestNegative) riskFactors.push(`Solde négatif de ${toTnd(lowestBalance)} TND`);
    if (debtToIncomeRatio > 50) riskFactors.push(`Taux d'endettement très élevé (${debtToIncomeRatio}%)`);
    if (survivalWeeks < 2) riskFactors.push(`Coussin de sécurité insuffisant (${survivalWeeks} semaines)`);
    if (monthlyDeficit) riskFactors.push(`Déficit mensuel récurrent de ${toTnd(plan.netCashflowMonthly ?? 0)} TND`);
  } else if (survivalWeeks < 4 || debtToIncomeRatio > 40) {
    financialStatus = FinancialStatus.HIGH_RISK;
    riskLevel = RiskLevel.HIGH;
    financialHealth = FinancialHealth.FRAGILE;

    if (survivalWeeks < 4) riskFactors.push(`Autonomie financière faible (${survivalWeeks} semaines)`);
    if (debtToIncomeRatio > 40) riskFactors.push(`Taux d'endettement élevé (${debtToIncomeRatio}%)`);
  } else if (survivalWeeks < 12 || (monthlyIncome > 0 && lowestBalance < monthlyIncome * 0.2)) {
    financialStatus = FinancialStatus.MODERATE_RISK;
    riskLevel = RiskLevel.MODERATE;
    financialHealth = FinancialHealth.FRAGILE;

    if (survivalWeeks < 12) riskFactors.push(`Coussin d'urgence sous le seuil recommandé de 3 mois (${survivalWeeks} semaines)`);
    if (lowestBalance < monthlyIncome * 0.2) riskFactors.push(`Point bas de solde proche de zéro (${toTnd(lowestBalance)} TND)`);
  } else {
    financialStatus = FinancialStatus.STABLE;
    riskLevel = RiskLevel.LOW;
    financialHealth = FinancialHealth.STABLE;
  }

  // Generate Recommendations based on deterministic rules
  const recommendations: Array<{ priority: number; action: string; reason: string }> = [];

  if (survivalWeeks < 12) {
    recommendations.push({
      priority: 1,
      action: "Constituer un fonds d'urgence de 3 mois",
      reason: `Vos réserves actuelles couvrent ${survivalWeeks} semaines. L'objectif est de ${toTnd(emergencyFundTarget)} TND.`,
    });
  }

  if (debtToIncomeRatio > 33) {
    recommendations.push({
      priority: 2,
      action: "Limiter tout nouvel emprunt",
      reason: `Votre taux d'endettement actuel est de ${debtToIncomeRatio}% (seuil recommandé : 33%).`,
    });
  }

  if (hasRedDay) {
    recommendations.push({
      priority: 1,
      action: "Reporter les dépenses non essentielles avant le jour rouge",
      reason: `Un découvert / solde rouge est identifié pour le ${plan.redDay}.`,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      priority: 3,
      action: "Maintenir votre dynamique d'épargne actuelle",
      reason: "Votre situation financière est stable et équilibrée.",
    });
  }

  return {
    financialStatus,
    financialHealth,
    riskLevel,
    debtToIncomeRatio,
    riskFactors,
    recommendations,
  };
}
