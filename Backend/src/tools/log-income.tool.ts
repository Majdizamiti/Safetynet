/**
 * Tool: log_income
 * Records a source of income.
 */

import { z } from "zod";

export const logIncomeSchema = z.object({
  label: z.string().min(1),
  amount: z.number().positive(),
  dayOfMonth: z.number().min(1).max(31),
  isRecurring: z.boolean().default(true),
  startDate: z.string(),
});

export type LogIncomeInput = z.infer<typeof logIncomeSchema>;

export function logIncomeTool(input: LogIncomeInput) {
  return {
    success: true,
    income: input,
    message: "Revenu enregistré",
  };
}