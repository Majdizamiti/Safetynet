import { Routes } from "@angular/router";
import { WelcomeComponent } from "./features/welcome/welcome";
import { ChatComponent } from "./features/chat/chat";
import { DashboardComponent } from "./features/dashboard/dashboard";
import { FinancialPlanComponent } from "./features/financial-plan/financial-plan";

export const routes: Routes = [
  { path: "", redirectTo: "/welcome", pathMatch: "full" },
  { path: "welcome", component: WelcomeComponent },
  { path: "chat", component: ChatComponent },
  { path: "dashboard", component: DashboardComponent },
  { path: "financial-plan", component: FinancialPlanComponent },
  { path: "**", redirectTo: "/welcome" },
];
