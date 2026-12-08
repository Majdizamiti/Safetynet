/**
 * Tool: log_expense
 * Records an expense.
 */

import { z } from "zod";

export const logExpenseSchema = z.object({
  label: z.string().min(1),
  amount: z.number().nonnegative(),
  dayOfMonth: z.number().min(1).max(31),
  category: z.enum(["essential", "discretionary"]),
  isRecurring: z.boolean().default(true),
  startDate: z.string(),
});

export type LogExpenseInput = z.infer<typeof logExpenseSchema>;

export function logExpenseTool(input: LogExpenseInput) {
  return {
    success: true,
    expense: input,
    message: "Dépense enregistrée",
  };
}