/**
 * Authentication middleware.
 * Protects routes by verifying the JWT sent in the Authorization header:
 *   Authorization: Bearer <access_token>
 * On success, the authenticated user is attached to req.user.
 */

import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../../services/auth.service";
import { UnauthorizedError } from "../../shared/errors";

export interface AuthenticatedRequest extends Request {
  user?: { userId: string; email: string };
}

/**
 * Middleware: require a valid JWT in the Authorization header.
 */
export function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Token d'authentification manquant");
  }

  const token = authHeader.slice("Bearer ".length);

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    throw new UnauthorizedError("Token invalide ou expiré");
  }
}
