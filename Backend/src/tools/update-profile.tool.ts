/**
 * Tool: update_profile
 * Updates user financial profile fields.
 */

import { z } from "zod";

export const updateProfileSchema = z.object({
  profileType: z.enum([
    "young_single_employee",
    "couple_with_kids",
    "retired_father",
  ]),
  salary: z.number().positive(),
  salaryPaymentDay: z.number().min(1).max(31),
  essentialExpenses: z.number().nonnegative(),
  savings: z.number().nonnegative(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export function updateProfileTool(input: UpdateProfileInput) {
  return {
    success: true,
    updatedFields: Object.keys(input),
    message: "Profil mis à jour avec succès",
  };
}