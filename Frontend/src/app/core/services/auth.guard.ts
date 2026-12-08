import { Injectable } from "@angular/core";
import {
  CanActivateFn,
  Router,
  UrlTree,
} from "@angular/router";
import { AuthService } from "./auth.service";
import { inject } from "@angular/core";

/**
 * Guard: requires a valid JWT. Redirects to /login when not authenticated.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(["/login"]);
};

/**
 * Guard: requires a completed onboarding (profile status complete).
 * Redirects to /onboarding when the profile is not yet set up.
 */
export const onboardingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(["/login"]);
  }

  if (auth.isOnboarded()) {
    return true;
  }
  return router.createUrlTree(["/onboarding"]);
};
