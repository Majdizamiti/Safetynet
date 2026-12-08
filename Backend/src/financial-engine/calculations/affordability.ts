/**
 * Affordability calculation.
 * Answers: "Can I afford this purchase?"
 * Returns YES, NO, or YES_IF with concrete conditions.
 * All scenarios are recomputed through the deterministic cash-flow ledger.
 */

import {
  Millimes,
  AffordabilityDecision,
  YesIfCondition,
  RiskLevel,
  FinancialPlan,
  Expense,
  Income,
  Savings,
  Profile,
  Debt,
} from "../../shared/types";
import { buildCashFlowLedger, getTodayLocalDate } from "./cashflow";
import { calculateSafetyCushion } from "./safety-cushion";

function isSafeScenario(plan: FinancialPlan): boolean {
  const noNegative = plan.days.every((d) => d.closingBalance >= 0);
  const noRedDay = !plan.redDay;
  const lowestOk = plan.lowestBalance >= 0;
  return noNegative && noRedDay && lowestOk;
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setMonth(d.getMonth() + months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Build a cash-flow scenario with an additional one-time expense injected.
 */
function buildScenario({
  profile,
  incomes,
  expenses,
  savings,
  debts,
  horizonDays,
  startDate,
  extraExpense,
}: {
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  savings: Savings;
  debts: Debt[];
  horizonDays?: number;
  startDate?: string;
  extraExpense?: { amount: Millimes; date: string; label: string };
}): FinancialPlan {
  const base = {
    profile,
    incomes,
    expenses,
    savings,
    debts,
    horizonDays: horizonDays ?? 90,
    startDate: startDate ?? getTodayLocalDate(),
  };

  const scenarioExpenses = [...(expenses ?? [])];
  if (extraExpense) {
    scenarioExpenses.push({
      id: `purchase_scenario_${extraExpense.date}_${extraExpense.amount}`,
      profileId: profile.id,
      label: extraExpense.label,
      amount: extraExpense.amount,
      dayOfMonth: Math.max(1, Number(extraExpense.date.split("-")[2]) || 1),
      isRecurring: false,
      category: "discretionary",
      isEssential: false,
      confidence: "known",
      startDate: extraExpense.date,
    });
  }

  return buildCashFlowLedger({ ...base, expenses: scenarioExpenses });
}

/**
 * Evaluate affordability of a purchase.
 */
export function evaluateAffordability({
  profile,
  incomes,
  expenses,
  savings,
  debts,
  purchaseAmount,
  purchaseDate,
  horizonDays = 90,
  startDate,
}: {
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  savings: Savings;
  debts: Debt[];
  purchaseAmount: Millimes;
  purchaseDate: string;
  horizonDays?: number;
  startDate?: string;
}): {
  decision: AffordabilityDecision;
  condition?: YesIfCondition;
  requiredAmount?: Millimes;
  earliestDate?: string;
  newLowestBalance?: Millimes;
  riskLevelAfterCondition?: RiskLevel;
  scenarioBefore: FinancialPlan;
  scenarioAfter: FinancialPlan | null;
} {
  const scenarioBefore = buildCashFlowLedger({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    horizonDays,
    startDate,
  });

  const scenarioAfter = buildScenario({
    profile,
    incomes,
    expenses,
    savings,
    debts,
    horizonDays,
    startDate,
    extraExpense: { amount: purchaseAmount, date: purchaseDate, label: "Achat ponctuel" },
  });

  // Decision: YES when the full forecast remains safe after the purchase.
  if (isSafeScenario(scenarioAfter)) {
    return {
      decision: AffordabilityDecision.YES,
      requiredAmount: 0,
      scenarioBefore,
      scenarioAfter,
    };
  }

  // Condition 1: REPORTER — the purchase becomes affordable when moved after the next confirmed income.
  if (scenarioBefore.nextIncomeDate && scenarioBefore.nextIncomeDate > purchaseDate) {
    const afterIncome = buildScenario({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      horizonDays,
      startDate,
      extraExpense: { amount: purchaseAmount, date: scenarioBefore.nextIncomeDate, label: "Achat reporté après salaire" },
    });

    if (isSafeScenario(afterIncome)) {
      return {
        decision: AffordabilityDecision.YES_IF,
        condition: YesIfCondition.REPORTER,
        requiredAmount: purchaseAmount,
        earliestDate: scenarioBefore.nextIncomeDate,
        newLowestBalance: afterIncome.lowestBalance,
        riskLevelAfterCondition: RiskLevel.MODERATE,
        scenarioBefore,
        scenarioAfter: afterIncome,
      };
    }
  }

  // Condition 2: REDUIRE — reduce the purchase amount; find the maximum affordable amount.
  let maxAffordable = 0;
  for (let amt = purchaseAmount; amt > 0; amt -= 50000) {
    // step 50 TND
    const reduced = buildScenario({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      horizonDays,
      startDate,
      extraExpense: { amount: amt, date: purchaseDate, label: "Achat réduit" },
    });
    if (isSafeScenario(reduced)) {
      maxAffordable = amt;
      break;
    }
  }

  if (maxAffordable > 0 && maxAffordable < purchaseAmount) {
    const reducedScenario = buildScenario({
      profile,
      incomes,
      expenses,
      savings,
      debts,
      horizonDays,
      startDate,
      extraExpense: { amount: maxAffordable, date: purchaseDate, label: "Achat réduit" },
    });
    return {
      decision: AffordabilityDecision.YES_IF,
      condition: YesIfCondition.REDUIRE,
      requiredAmount: maxAffordable,
      earliestDate: purchaseDate,
      newLowestBalance: reducedScenario.lowestBalance,
      riskLevelAfterCondition: RiskLevel.MODERATE,
      scenarioBefore,
      scenarioAfter: reducedScenario,
    };
  }

  // Condition 3: EPARGNER_DABORD — save the missing safety cushion before purchasing.
  const safetyCushion = calculateSafetyCushion({ savings, expenses });
  const amountToSave = safetyCushion.amountToSave ?? 0;
  if (amountToSave > 0) {
    const enrichedSavings = {
      ...savings,
      available: savings.available + amountToSave,
      amount: savings.amount + amountToSave,
      bankBalance: (savings.bankBalance ?? savings.amount) + amountToSave,
      savingsAccount: (savings.savingsAccount ?? savings.amount) + amountToSave,
      emergencySavings: (savings.emergencySavings ?? savings.amount) + amountToSave,
    };
    const withPurchaseAfterSaving = buildScenario({
      profile,
      incomes,
      expenses,
      savings: enrichedSavings,
      debts,
      horizonDays,
      startDate,
      extraExpense: { amount: purchaseAmount, date: purchaseDate, label: "Achat avec épargne constituée" },
    });

    if (isSafeScenario(withPurchaseAfterSaving)) {
      return {
        decision: AffordabilityDecision.YES_IF,
        condition: YesIfCondition.EPARGNER_DABORD,
        requiredAmount: amountToSave,
        earliestDate: purchaseDate,
        newLowestBalance: withPurchaseAfterSaving.lowestBalance,
        riskLevelAfterCondition: RiskLevel.HIGH,
        scenarioBefore,
        scenarioAfter: withPurchaseAfterSaving,
      };
    }
  }

  // Condition 4: FRACTIONNER — split the purchase into installments (accumulated).
  const installment = Math.ceil(purchaseAmount / 3);
  const installmentDates = [purchaseDate, addMonths(purchaseDate, 1), addMonths(purchaseDate, 2)];
  const fracExpenses: Expense[] = [...expenses];
  installmentDates.forEach((d, idx) => {
    fracExpenses.push({
      id: `purchase_installment_${idx}`,
      profileId: profile.id,
      label: "Mensualité d'achat",
      amount: installment,
      dayOfMonth: Math.max(1, Number(d.split("-")[2]) || 1),
      isRecurring: false,
      category: "discretionary",
      isEssential: false,
      confidence: "known",
      startDate: d,
    });
  });
  const fractionnedScenario = buildCashFlowLedger({
    profile,
    incomes,
    expenses: fracExpenses,
    savings,
    debts,
    horizonDays: horizonDays ?? 90,
    startDate: startDate ?? getTodayLocalDate(),
  });

  if (isSafeScenario(fractionnedScenario)) {
    return {
      decision: AffordabilityDecision.YES_IF,
      condition: YesIfCondition.FRACTIONNER,
      requiredAmount: installment,
      earliestDate: purchaseDate,
      newLowestBalance: fractionnedScenario.lowestBalance,
      riskLevelAfterCondition: RiskLevel.MODERATE,
      scenarioBefore,
      scenarioAfter: fractionnedScenario,
    };
  }

  // None of the conditions work
  return {
    decision: AffordabilityDecision.NO,
    scenarioBefore,
    scenarioAfter: null,
  };
}
