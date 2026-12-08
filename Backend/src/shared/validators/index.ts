/**
 * Request validation using Zod.
 */

import { z } from "zod";
import { Intent } from "../types";

export const chatRequestSchema = z.object({
  userId: z.string().uuid().optional(),
  sessionId: z.string().uuid().optional(),
  // Empty messages are allowed for explicit structural intents (e.g. GET_DASHBOARD)
  message: z.string().default(""),
  intent: z.nativeEnum(Intent).optional(),
  locale: z.enum(["fr", "en", "ar", "tn"]).default("fr"),
  contextSnapshot: z
    .object({
      includePlan: z.boolean().optional(),
      includeEvaluation: z.boolean().optional(),
    })
    .optional(),
});

export function validateChatRequest(body: unknown) {
  return chatRequestSchema.parse(body);
}