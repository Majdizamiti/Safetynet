/**
 * Auth routes.
 * POST /api/auth/register  - create account
 * POST /api/auth/login     - authenticate and get a JWT
 */

import { Router } from "express";
import { registerHandler, loginHandler } from "./auth.controller";

const router = Router();

router.post("/register", registerHandler);
router.post("/login", loginHandler);

export { router as authRouter };
