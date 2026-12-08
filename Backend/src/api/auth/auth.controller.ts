/**
 * Auth Controller - HTTP layer for POST /api/auth/register and POST /api/auth/login.
 */

import { Request, Response, NextFunction } from "express";
import { getDatabase } from "../../database";
import { UserRepository } from "../../database/repositories";
import {
  validateRegisterRequest,
  validateLoginRequest,
} from "./auth.validator";
import { hashPassword, comparePassword, signToken } from "../../services/auth.service";
import { AppError } from "../../shared/errors";

const db = getDatabase();
const userRepo = new UserRepository(db);

/**
 * POST /api/auth/register
 * Creates a new user account and returns a JWT access token.
 */
export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = validateRegisterRequest(req.body);

    if (userRepo.findByEmail(body.email)) {
      throw new AppError("Cet email est déjà utilisé", 409, "EMAIL_ALREADY_EXISTS");
    }

    const passwordHash = await hashPassword(body.password);
    const user = userRepo.create({ email: body.email, passwordHash });
    const token = signToken({ userId: user.id, email: user.email });

    res.status(201).json({
      success: true,
      message: "Compte créé avec succès",
      user: { id: user.id, email: user.email },
      accessToken: token,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 * Verifies credentials and returns a JWT access token.
 */
export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = validateLoginRequest(req.body);

    const user = userRepo.findByEmail(body.email);
    if (!user) {
      throw new AppError("Email ou mot de passe invalide", 401, "INVALID_CREDENTIALS");
    }

    const isValid = await comparePassword(body.password, user.passwordHash);
    if (!isValid) {
      throw new AppError("Email ou mot de passe invalide", 401, "INVALID_CREDENTIALS");
    }

    const token = signToken({ userId: user.id, email: user.email });

    res.json({
      success: true,
      message: "Connexion réussie",
      user: { id: user.id, email: user.email },
      accessToken: token,
    });
  } catch (error) {
    next(error);
  }
}
