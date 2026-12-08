/**
 * Financial Evaluation Agent.
 * Evaluates financial results deterministically - no LLM decision-making on risk.
 */

import { FinancialPlan, FinancialEvaluation } from "../shared/types";
import { EvaluationService } from "../services/evaluation.service";

export class FinancialEvaluatorAgent {
  private evaluation: EvaluationService;

  constructor() {
    this.evaluation = new EvaluationService();
  }

  /**
   * Evaluate a financial plan deterministically.
   * The LLM may explain the result, but the risk levels are computed by code.
   */
  evaluate(plan: FinancialPlan): FinancialEvaluation {
    return this.evaluation.evaluate(plan);
  }
}