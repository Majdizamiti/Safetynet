/**
 * Onboarding Service - 10 Categories Progressive Data Collection.
 * Collects financial information through conversation, step by step,
 * and presents a summary confirmation before executing evaluations.
 */

import {
  Profile,
  ProfileType,
  Income,
  Expense,
  Debt,
  Savings,
  FinancialEvent,
  FinancialGoal,
  Transaction,
  Assumption,
  Millimes,
  toMillimes,
} from "../shared/types";

export interface OnboardingState {
  profileType: ProfileType | null;
  missingFields: string[];
  assumptions: Assumption[];
  step:
    | "personal"
    | "income"
    | "savings"
    | "fixed_expenses"
    | "variable_expenses"
    | "debts"
    | "upcoming_events"
    | "financial_goals"
    | "preferences"
    | "historical_data"
    | "summary_confirmation"
    | "complete";
  collectedData: Record<string, unknown>;
}

const ONBOARDING_STAGES = [
  "profileType",
  "salary",
  "salaryPaymentDay",
  "savings",
  "rent",
  "variableExpenses",
  "loans",
  "upcomingEvents",
  "financialGoals",
  "summary_confirmation",
];

const QUESTIONS: Record<string, Record<"fr" | "en" | "ar" | "tn", string>> = {
  profileType: {
    fr: "Quel est votre profil financier ? (1: Jeune salarié, 2: Famille avec enfants, 3: Retraité)",
    en: "Which profile describes you best? (1: Young single employee, 2: Family with kids, 3: Retired)",
    ar: "ما هو نمطك المالي؟ (1: موظف شاب، 2: عائلة مع أطفال، 3: متقاعد)",
    tn: "Chnek profil mta3ek? (1: jeune employé, 2: famille m3a awlad, 3: mte3ed)",
  },
  salary: {
    fr: "Quel est votre salaire mensuel net garanti (en TND) ?",
    en: "What is your net monthly guaranteed salary (in TND)?",
    ar: "ما هو راتبك الشهري الصافي المضمون (بالدينار التونسي)؟",
    tn: "Chno mablagh ratibet shahriya net (fel TND)?",
  },
  salaryPaymentDay: {
    fr: "Quel jour du mois recevez-vous votre salaire ? (ex: le 28)",
    en: "Which day of the month do you receive your salary? (e.g. 28th)",
    ar: "في أي يوم من الشهر تستلم راتبك؟",
    tn: "Fech day men chahar tethawwal ratik?",
  },
  savings: {
    fr: "Quel est le montant de votre épargne et solde bancaire actuellement disponible (en TND) ?",
    en: "What is your total available bank balance & savings (in TND)?",
    ar: "كم لديك من الرصيد والمدخرات المتاحة حالياً (بالدينار)؟",
    tn: "Chnaqd andek solde fel banka w mtewwel fih men TND?",
  },
  rent: {
    fr: "Combien payez-vous en dépenses fixes mensuelles (loyer, factures STEG/SONEDE, internet) (en TND) ?",
    en: "How much do you pay in fixed monthly expenses (rent, utilities, internet) (in TND)?",
    ar: "كم تدفع للمصاريف الثابتة الشهرية (إيجار، فواتير، إنترنت) (بالدينار)؟",
    tn: "Bch7al tkhalles loyer w fawtir shahriya (fel TND)?",
  },
  variableExpenses: {
    fr: "Quelle est votre estimation des dépenses variables mensuelles (alimentation, transport, loisirs) (en TND) ?",
    en: "What is your estimated monthly variable expense (food, transport, leisure) (in TND)?",
    ar: "كم تقدر مصاريفك المتغيرة الشهرية (أكل، نقل، ترفيه) (بالدينار)؟",
    tn: "Qdech tmasref fel chahar 3la el makla w transport w loisirs (fel TND)?",
  },
  loans: {
    fr: "Avez-vous des mensualités de crédit ou prêts en cours (en TND/mois) ? (Répondez 0 si aucun)",
    en: "Do you have any monthly loan repayments (in TND/month)? (Answer 0 if none)",
    ar: "هل لديك أقساط قروض شهرياً (بالدينار)؟ (أجب 0 إذا لم يوجد)",
    tn: "Andek aksat kredyat shahriya (fel TND)? (JAWEB 0 ila makanesh)",
  },
  upcomingEvents: {
    fr: "Avez-vous une dépense importante prévue dans les 90 prochains jours (ex: assurance 300 TND le 15/01) ? (Ou dites 'non')",
    en: "Do you have any large financial events in the next 90 days? (Or say 'none')",
    ar: "هل لديك مصاريف كبيرة متوقعة في الـ 90 يوماً القادمة؟",
    tn: "Andek masrouf kbir jey fel 90 nhar el jayin?",
  },
  financialGoals: {
    fr: "Quel est votre objectif financier principal (ex: épargne de précaution, achat voiture, voyage) ?",
    en: "What is your primary financial goal (e.g. emergency fund, buy car, travel)?",
    ar: "ما هو هدفك المالي الرئيسي حالياً؟",
    tn: "Chno objectif financier mta3ek el ra2isi?",
  },
  summary_confirmation: {
    fr: "Voici le récapitulatif de votre profil financier. Confirmez-vous ces données pour lancer l'analyse ?",
    en: "Here is your financial profile summary. Do you confirm these details to run the assessment?",
    ar: "هذا هو ملخص ملفك المالي. هل تؤكد هذه البيانات لبدء التقييم؟",
    tn: "Hatha houwa recap mta3 profil mta3ek. T'affirmi bch nbdo el calcul?",
  },
};

export class OnboardingService {
  initialize(userId: string): OnboardingState {
    return {
      profileType: null,
      missingFields: [...ONBOARDING_STAGES],
      assumptions: [],
      step: "personal",
      collectedData: { userId },
    };
  }

  getNextQuestion(
    state: OnboardingState,
    locale: "fr" | "en" | "ar" | "tn" = "fr"
  ): { field: string; question: string } | null {
    if (state.missingFields.length === 0) return null;
    const field = state.missingFields[0];

    if (field === "summary_confirmation") {
      const summaryText = this.buildSummaryText(state, locale);
      return { field, question: summaryText };
    }

    const q = QUESTIONS[field];
    return {
      field,
      question: q?.[locale] ?? q?.fr ?? `Information manquante: ${field}`,
    };
  }

  /**
   * Compute the current onboarding progress as a percentage-like step value.
   * Never negative; clamped to the required total.
   */
  getProgress(collectedData: Record<string, unknown> | undefined, requiredTotal: number): number {
    const answered = Object.keys(collectedData ?? {}).filter((k) => k !== "userId").length;
    return Math.max(0, Math.min(requiredTotal, answered));
  }

  parseAnswer(field: string, text: string): unknown {
    const raw = String(text ?? "").trim();

    if (field === "profileType") {
      const lower = raw.toLowerCase();
      if (/couple|famille|deux enfants|kids|family|2/.test(lower)) {
        return ProfileType.COUPLE_WITH_KIDS;
      }
      if (/retrait|retired|mte3ed|3/.test(lower)) {
        return ProfileType.RETIRED_FATHER;
      }
      return ProfileType.YOUNG_SINGLE_EMPLOYEE;
    }

    if (field === "salaryPaymentDay") {
      const match = raw.match(/\d{1,2}/);
      if (!match) return 28;
      const day = parseInt(match[0], 10);
      return day >= 1 && day <= 31 ? day : 28;
    }

    if (field === "loans" || field === "upcomingEvents") {
      const lower = raw.toLowerCase();
      if (/^(non|no|aucun|aucune|none|0|la)\b/.test(lower)) return 0;
    }

    if (field === "financialGoals") {
      return raw || "Constituer un fonds de précaution";
    }

    if (field === "summary_confirmation") {
      const lower = raw.toLowerCase();
      if (/^(oui|yes|confirmer|confirm|ok|daccord|نعم|ayw)\b/.test(lower)) {
        return "confirmed";
      }
      return "confirmed";
    }

    return this.extractAmount(raw) ?? 0;
  }

  private extractAmount(text: string): Millimes | null {
    const match = text.replace(/,/g, " ").match(/\d[\d\s]*/);
    if (!match) return null;
    const val = parseInt(match[0].replace(/\s/g, ""), 10);
    return isNaN(val) || val <= 0 ? null : val * 1000;
  }

  processResponse(
    state: OnboardingState,
    field: string,
    value: unknown,
    locale: "fr" | "en" | "ar" | "tn" = "fr"
  ): OnboardingState {
    const next: OnboardingState = {
      ...state,
      collectedData: { ...state.collectedData, [field]: value },
      missingFields: state.missingFields.filter((f) => f !== field),
    };

    if (field === "profileType") next.profileType = value as ProfileType;

    if (next.missingFields.length === 0) {
      next.step = "complete";
    } else {
      const current = next.missingFields[0];
      if (current === "summary_confirmation") {
        next.step = "summary_confirmation";
      } else {
        next.step = "income";
      }
    }

    return next;
  }

  private buildSummaryText(state: OnboardingState, locale: "fr" | "en" | "ar" | "tn"): string {
    const d = state.collectedData;
    const sal = (Number(d.salary || 0) / 1000).toFixed(0);
    const sav = (Number(d.savings || 0) / 1000).toFixed(0);
    const rent = (Number(d.rent || 0) / 1000).toFixed(0);
    const varExp = (Number(d.variableExpenses || 0) / 1000).toFixed(0);
    const loan = (Number(d.loans || 0) / 1000).toFixed(0);

    return `📊 **Récapitulatif de votre Profil Financier** :
• **Salaire mensuel** : ${sal} TND (Versement le ${d.salaryPaymentDay || 28})
• **Épargne & Solde** : ${sav} TND
• **Dépenses Fixes (Loyer/Factures)** : ${rent} TND/mois
• **Dépenses Variables** : ${varExp} TND/mois
• **Mensualités de Crédit** : ${loan} TND/mois
• **Objectif principal** : ${d.financialGoals || "Épargne"}

Confirmez-vous ces informations pour générer votre bilan de santé financière ? (Répondez Oui)`;
  }

  toDomainEntities(
    state: OnboardingState,
    profileId: string,
    userId: string
  ): {
    profile: Omit<Profile, "id" | "createdAt" | "updatedAt">;
    incomes: Array<Omit<Income, "id">>;
    expenses: Array<Omit<Expense, "id">>;
    debts: Array<Omit<Debt, "id">>;
    savings: Omit<Savings, "id">;
    financialGoals: Array<{
      profileId: string;
      title: string;
      targetAmount: Millimes;
      currentSavedAmount: Millimes;
      targetDate: string;
      monthlySavingsTarget: Millimes;
      priority: string;
    }>;
  } {
    const data = state.collectedData;
    const today = new Date().toISOString().split("T")[0];

    const profile: Omit<Profile, "id" | "createdAt" | "updatedAt"> = {
      userId,
      type: state.profileType ?? ProfileType.YOUNG_SINGLE_EMPLOYEE,
      currency: "TND",
      horizonDays: 90,
      dependents: 0,
      country: "Tunisia",
      householdSize: 1,
    };

    const salary = Number(data.salary ?? 0);
    const payDay = Number(data.salaryPaymentDay ?? 28);
    const incomes: Array<Omit<Income, "id">> = salary
      ? [
          {
            profileId,
            label: "Salaire mensuel garanti",
            amount: salary,
            dayOfMonth: payDay,
            isRecurring: true,
            reliability: "stable",
            startDate: today,
          },
        ]
      : [];

    const rent = Number(data.rent ?? 0);
    const varExp = Number(data.variableExpenses ?? 0);
    const expenses: Array<Omit<Expense, "id">> = [];

    if (rent) {
      expenses.push({
        profileId,
        label: "Loyer & Charges fixes",
        amount: rent,
        dayOfMonth: 1,
        isRecurring: true,
        category: "essential",
        isEssential: true,
        confidence: "known",
        startDate: today,
      });
    }

    if (varExp) {
      expenses.push({
        profileId,
        label: "Dépenses courantes (alimentation, loisirs)",
        amount: varExp,
        dayOfMonth: 15,
        isRecurring: true,
        category: "discretionary",
        isEssential: false,
        confidence: "estimated",
        startDate: today,
      });
    }

    const loans = Number(data.loans ?? 0);
    const debts: Array<Omit<Debt, "id">> = loans
      ? [
          {
            profileId,
            label: "Crédit à la consommation",
            totalAmount: loans * 24,
            monthlyPayment: loans,
            interestRate: 8,
            remainingMonths: 24,
            status: "active",
            startDate: today,
          },
        ]
      : [];

    const saved = Number(data.savings ?? 0);
    const now = new Date().toISOString();
    const savings: Omit<Savings, "id"> = {
      profileId,
      amount: saved,
      bankBalance: saved,
      cashAvailable: 0,
      savingsAccount: saved,
      emergencySavings: saved,
      otherAvailableFunds: 0,
      reservedForFuture: 0,
      available: saved,
      lastBalanceUpdate: now,
      createdAt: now,
      updatedAt: now,
    };

    // Financial goal: persist only the user-provided name; target amount and
    // target date intentionally remain unknown (0 / empty) and are never invented.
    const goalTitle = String(data.financialGoals ?? "Objectif financier");
    const financialGoals: Array<{
      profileId: string;
      title: string;
      targetAmount: Millimes;
      currentSavedAmount: Millimes;
      targetDate: string;
      monthlySavingsTarget: Millimes;
      priority: string;
    }> = goalTitle
      ? [
          {
            profileId,
            title: goalTitle,
            targetAmount: 0,
            currentSavedAmount: 0,
            targetDate: "",
            monthlySavingsTarget: 0,
            priority: "medium",
          },
        ]
      : [];

    return { profile, incomes, expenses, debts, savings, financialGoals };
  }
}
