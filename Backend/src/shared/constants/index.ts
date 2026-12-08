/**
 * Application constants.
 */

export const APP_NAME = "RASSA";
export const APP_VERSION = "1.0.0-mvp";

export const CURRENCY = "TND";
export const BASE_UNIT = "millimes";

export const DEFAULT_HORIZON_DAYS = 90;
export const MIN_HORIZON_DAYS = 30;
export const MAX_HORIZON_DAYS = 365;

export const SAFETY_CUSHION_MONTHS_TARGET = 3;
export const WEEKS_PER_YEAR = 52;
export const MONTHS_PER_YEAR = 12;

export const RULES_VERSION = "1.0.0-mvp";
export const ENGINE_VERSION = "1.0.0-mvp";

export const DISCLAIMER_FR =
  "Avertissement important\n\n" +
  "Rassa est un outil d'assistance à la gestion budgétaire et de simulation financière. " +
  "Les analyses et recommandations sont générées à partir des informations que vous fournissez " +
  "et ne constituent pas un conseil financier, juridique ou bancaire professionnel.\n\n" +
  "Les prévisions sont indicatives et peuvent varier en fonction des dépenses imprévues, " +
  "des changements de revenus et des informations manquantes.\n\n" +
  "Vous restez responsable de vos décisions financières. " +
  "Vérifiez les informations importantes avant de prendre un engagement financier.";

export const DISCLAIMER_AR = "";
export const DISCLAIMER_TN = "";

export function getDisclaimer(locale: "fr" | "ar" | "tn"): string {
  switch (locale) {
    case "ar":
      return DISCLAIMER_AR;
    case "tn":
      return DISCLAIMER_TN;
    default:
      return DISCLAIMER_FR;
  }
}

export const DATABASE_PATH = "./data/rassa.sqlite";

export const ERROR_MESSAGES = {
  USER_NOT_FOUND: "Utilisateur introuvable",
  PROFILE_NOT_FOUND: "Profil financier introuvable",
  SESSION_NOT_FOUND: "Session introuvable",
  INVALID_REQUEST: "Requête invalide",
  LLM_ERROR: "Erreur du service d'IA",
  ENGINE_ERROR: "Erreur du moteur financier",
  DATABASE_ERROR: "Erreur de base de données",
  UNAUTHORIZED: "Non autorisé",
  FORBIDDEN: "Accès interdit",
} as const;