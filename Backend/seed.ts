/**
 * Seed script: creates a demo user with pre-filled financial data for the hackathon demo.
 * Run with: npx ts-node seed.ts
 */

import { getDatabase } from "./src/database";
import {
  UserRepository,
  ProfileRepository,
  SessionRepository,
  IncomeRepository,
  ExpenseRepository,
  DebtRepository,
  SavingsRepository,
} from "./src/database/repositories";
import { hashPassword } from "./src/services/auth.service";
import { ProfileType } from "./src/shared/types";

async function main() {
  const db = getDatabase();

  const userRepo = new UserRepository(db);
  const profileRepo = new ProfileRepository(db);
  const sessionRepo = new SessionRepository(db);
  const incomeRepo = new IncomeRepository(db);
  const expenseRepo = new ExpenseRepository(db);
  const debtRepo = new DebtRepository(db);
  const savingsRepo = new SavingsRepository(db);

  // Create demo user with a hashed password
  const passwordHash = await hashPassword("demo1234");
  const user = userRepo.create({
    email: "demo@rassa.tn",
    passwordHash,
  });

  // Create profile: Young Single Employee
  const profile = profileRepo.create({
    userId: user.id,
    type: ProfileType.YOUNG_SINGLE_EMPLOYEE,
    currency: "TND",
    horizonDays: 90,
  });

  // Create session
  const session = sessionRepo.create({
    userId: user.id,
  });

  // Income: Salary 1800 TND on day 20
  incomeRepo.create({
    profileId: profile.id,
    label: "Salaire mensuel",
    amount: 1800000, // 1800 TND in millimes
    dayOfMonth: 20,
    isRecurring: true,
    startDate: new Date().toISOString().split("T")[0],
  });

  // Expenses
  expenseRepo.create({
    profileId: profile.id,
    label: "Loyer",
    amount: 800000, // 800 TND
    dayOfMonth: 1,
    isRecurring: true,
    category: "essential",
    confidence: "known",
    startDate: new Date().toISOString().split("T")[0],
  });

  expenseRepo.create({
    profileId: profile.id,
    label: "Crédit voiture",
    amount: 350000, // 350 TND
    dayOfMonth: 5,
    isRecurring: true,
    category: "essential",
    confidence: "known",
    startDate: new Date().toISOString().split("T")[0],
  });

  expenseRepo.create({
    profileId: profile.id,
    label: "Alimentation",
    amount: 400000, // 400 TND
    dayOfMonth: 10,
    isRecurring: true,
    category: "essential",
    confidence: "estimated",
    estimatedMin: 350000,
    estimatedMax: 450000,
    startDate: new Date().toISOString().split("T")[0],
  });

  expenseRepo.create({
    profileId: profile.id,
    label: "Transport",
    amount: 150000, // 150 TND
    dayOfMonth: 15,
    isRecurring: true,
    category: "essential",
    confidence: "known",
    startDate: new Date().toISOString().split("T")[0],
  });

  expenseRepo.create({
    profileId: profile.id,
    label: "Loisirs",
    amount: 200000, // 200 TND
    dayOfMonth: 25,
    isRecurring: true,
    category: "discretionary",
    confidence: "known",
    startDate: new Date().toISOString().split("T")[0],
  });

  // Savings: 3000 TND available
  savingsRepo.create({
    profileId: profile.id,
    amount: 3000000, // 3000 TND
    reservedForFuture: 0,
    available: 3000000,
  });

  console.log("✅ Seed completed:");
  console.log(`   User ID: ${user.id}`);
  console.log(`   Profile ID: ${profile.id}`);
  console.log(`   Session ID: ${session.id}`);
  console.log("");
  console.log("Demo account credentials:");
  console.log(`   Email:    demo@rassa.tn`);
  console.log(`   Password: demo1234`);
  console.log("");
  console.log("Obtain a JWT with: POST /api/auth/login  { \"email\": \"demo@rassa.tn\", \"password\": \"demo1234\" }");
  console.log("");
  console.log("Use the returned accessToken as: Authorization: Bearer <token>");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
