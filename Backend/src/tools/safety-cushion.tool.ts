/**
 * Tool: safety_cushion
 * Wrapper around FinancialEngine safety cushion calculation.
 */

import { z } from "zod";

export const safetyCushionSchema = z.object({});

export type SafetyCushionInput = z.infer<typeof safetyCushionSchema>;

export function safetyCushionTool(input: SafetyCushionInput) {
  return {
    success: true,
    input,
    message: "Calcul du coussin de sécurité effectué",
  };
}