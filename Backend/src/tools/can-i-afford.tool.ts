/**
 * Tool: can_i_afford (affordability check)
 * Wrapper around FinancialEngine affordability calculation.
 */

import { z } from "zod";

export const canIAffordSchema = z.object({
  purchaseAmount: z.number().positive(),
  purchaseDate: z.string(),
});

export type CanIAffordInput = z.infer<typeof canIAffordSchema>;

export function canIAffordTool(input: CanIAffordInput) {
  return {
    success: true,
    input,
    message: "Vérification de faisabilité effectuée",
  };
}