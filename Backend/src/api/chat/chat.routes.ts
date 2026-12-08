/**
 * Chat routes.
 * POST /api/chat - Public route (No authentication required).
 * Accepts: { userId, message, date? }
 * Returns: { reply, ... }
 */

import { Router } from "express";
import { chatHandler, profileHandler } from "./chat.controller";

const router = Router();

// Entry point for all conversational operations
router.post("/", chatHandler);
router.post("/profile", profileHandler);

export { router as chatRouter };
