/**
 * Evaluation Service - deterministic financial health assessment.
 * The LLM explains results but never decides risk levels.
 */

import {
  FinancialPlan,
  FinancialHealth,
  RiskLevel,
  FinancialEvaluation,
  Profile,
  Income,
  Expense,
  Savings,
  Debt,
  FinancialStatus,
} from "../shared/types";
import { FinancialEngine } from "../financial-engine";

export class EvaluationService {
  /**
   * Evaluate full financial status deterministically.
   */
  evaluateFullStatus({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    plan,
  }: {
    profile: Profile;
    incomes: Income[];
    expenses: Expense[];
    savings: Savings;
    debts: Debt[];
    plan: FinancialPlan;
  }): FinancialEvaluation {
    return FinancialEngine.evaluateStatus({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      plan,
    });
  }

  /**
   * Evaluate financial health from a plan.
   * Legacy fallback function.
   */
  evaluate(plan: FinancialPlan): FinancialEvaluation {
    const riskFactors: string[] = [];
    const recommendations: Array<{ priority: number; action: string; reason: string }> = [];

    let financialHealth: FinancialHealth = FinancialHealth.STABLE;
    let riskLevel: RiskLevel = RiskLevel.LOW;
    let financialStatus: FinancialStatus = FinancialStatus.STABLE;

    const lowestBalance = plan.lowestBalance;
    const essentialRemaining = plan.essentialExpensesRemaining;

    if (lowestBalance < 0) {
      riskFactors.push("Solde prévisionnel négatif détecté");
      recommendations.push({
        priority: 1,
        action: "Réduire les dépenses discrétionnaires immédiatement",
        reason: "Le solde devient négatif avant le prochain revenu",
      });
      financialHealth = FinancialHealth.AT_RISK;
      riskLevel = RiskLevel.HIGH;
      financialStatus = FinancialStatus.CRITICAL;
    } else if (lowestBalance < essentialRemaining) {
      riskFactors.push("Solde insuffisant pour couvrir les dépenses essentielles");
      recommendations.push({
        priority: 1,
        action: "Reporter les achats non essentiels",
        reason: "Le solde passe sous le seuil des dépenses essentielles avant le prochain revenu",
      });
      financialHealth = FinancialHealth.FRAGILE;
      riskLevel = RiskLevel.MODERATE;
      financialStatus = FinancialStatus.MODERATE_RISK;
    } else {
      recommendations.push({
        priority: 3,
        action: "Maintenir une bonne gestion budgétaire",
        reason: "La situation financière est stable",
      });
    }

    if (plan.redDay) {
      riskFactors.push(`Jour rouge détecté le ${plan.redDay}`);
      financialStatus = FinancialStatus.HIGH_RISK;
    }

    return {
      financialStatus,
      financialHealth,
      riskLevel,
      debtToIncomeRatio: 0,
      riskFactors,
      recommendations,
    };
  }
}
