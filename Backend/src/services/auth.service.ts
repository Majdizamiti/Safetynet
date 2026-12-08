/**
 * Authentication service.
 * Password hashing with bcrypt and JWT signing/verification using the JWT_SECRET.
 */

import bcrypt from "bcryptjs";
import jwt, { SignOptions, JwtPayload } from "jsonwebtoken";

const JWT_SECRET: string = process.env.JWT_SECRET!;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is not defined");
}

const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"];
const JWT_ISSUER = "rassa-backend";
const JWT_AUDIENCE = "rassa-frontend";
const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 10);

export interface TokenPayload {
  userId: string;
  email: string;
}

export interface AuthTokens {
  accessToken: string;
  expiresIn: string;
}

/**
 * Hash a plain password before storing it.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare a plain password against a stored hash.
 */
export async function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Sign a JWT access token containing the user id and email.
 */
export function signToken(payload: TokenPayload): string {
  return jwt.sign(
    { userId: payload.userId, email: payload.email },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      subject: payload.userId,
    }
  );
}

/**
 * Verify a JWT access token and return its payload.
 * Throws if the token is invalid or expired.
 */
export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, JWT_SECRET, {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  }) as string | JwtPayload;

  if (typeof decoded === "string" || !decoded.userId) {
    throw new Error("Invalid token payload");
  }

  return { userId: decoded.userId, email: decoded.email };
}
