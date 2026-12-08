import { Component, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { RouterLink } from "@angular/router";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { ChatService, ChatRequest } from "../../core/services/chat";

interface PlanDay {
  date: string;
  closingBalance: number;
  income: number;
  expenses: number;
  status: string;
  events?: string[] | number;
}

interface Goal {
  id: string | null;
  title: string;
  targetAmount: number | null;
  currentSavedAmount: number;
  targetDate: string | null;
  progressPct: number | null;
  suggestedMonthlySavings: number | null;
  priority: string;
  complete: boolean;
  missing: string[];
}

interface MonthlyBudget {
  income: number;
  fixed: number;
  variable: number;
  debt: number;
  remaining: number;
}

interface RedDayInfo {
  date: string;
  projectedBalance: number;
  essentialExpensesRemaining: number;
  nextIncomeDate: string | null;
  reason: string;
}

interface DashboardData {
  currentBalance: number;
  startingBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  projectedBalanceEndOfMonth: number;
  lowestBalance: number;
  lowestBalanceDate: string;
  lowestBalanceEvents: string[];
  redDay: string | null;
  redDayInfo: RedDayInfo | null;
  survivalWeeks: number;
  emergencyFundTarget: number;
  emergencyFundCurrent: number;
  emergencyFundRemaining: number;
  emergencyFundProgressPct: number | null;
  essentialExpensesRemaining: number;
  nextIncomeDate: string;
  nextIncomeAmount: number;
  netCashflowMonthly: number;
  monthlyBudget: MonthlyBudget;
  goals: Goal[];
  days: PlanDay[];
  alerts: string[];
  profileType: string | null;
  horizonStart: string | null;
  horizonEnd: string | null;
}

@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="dashboard-page animate-slide-up">
      <div class="page-header">
        <div>
          <h1>Tableau de Bord Financier</h1>
          <p class="subtitle">Votre centre de commande financier — projection déterministe sur 90 jours</p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button routerLink="/financial-plan"><mat-icon>calendar_month</mat-icon> Calendrier 90 jours</a>
          <a mat-stroked-button routerLink="/chat"><mat-icon>chat</mat-icon> Assistant RASSA</a>
          <button mat-raised-button color="primary" class="refresh-btn" (click)="loadDashboard()">
            <mat-icon>sync</mat-icon> Actualiser
          </button>
        </div>
      </div>

      <!-- Financial Status Banner -->
      <div class="status-banner-card" *ngIf="evaluation() as ev" [class]="(ev.financialStatus || ev.riskLevel || '').toLowerCase()">
        <div class="banner-icon"><mat-icon>{{ getStatusIcon(ev.financialStatus || ev.riskLevel) }}</mat-icon></div>
        <div class="banner-meta">
          <div class="banner-title">STATUT FINANCIER : {{ ev.financialStatus || ev.riskLevel || 'Insufficient data' }}</div>
          <p class="banner-desc">Santé globale : {{ ev.financialHealth || '—' }} · Taux d'endettement : {{ ev.debtToIncomeRatio ?? 0 }}%</p>
        </div>
      </div>

      <!-- Alerts -->
      <div class="alerts" *ngIf="data()?.alerts?.length">
        <div class="alert-card" *ngFor="let alert of data()?.alerts">
          <mat-icon class="alert-icon">warning_amber</mat-icon><span class="alert-text">{{ alert }}</span>
        </div>
      </div>

      <!-- A. Financial Health Overview -->
      <h2 class="section-title">Vue d'ensemble</h2>
      <div class="stats-grid">
        <mat-card class="stat-card primary">
          <div class="card-icon-badge primary"><mat-icon>account_balance</mat-icon></div>
          <div class="card-meta"><span class="card-label">Solde Actuel</span>
            <div class="big-number primary-text">{{ money(data()?.currentBalance) }} <span class="unit">TND</span></div>
            <div class="hint">Épargne liquide disponible</div></div>
        </mat-card>
        <mat-card class="stat-card">
          <div class="card-icon-badge success"><mat-icon>trending_up</mat-icon></div>
          <div class="card-meta"><span class="card-label">Revenu Mensuel</span>
            <div class="big-number success-text">{{ money(data()?.monthlyIncome) }} <span class="unit">TND</span></div>
            <div class="hint">Revenus récurrents garantis</div></div>
        </mat-card>
        <mat-card class="stat-card">
          <div class="card-icon-badge danger"><mat-icon>shopping_cart</mat-icon></div>
          <div class="card-meta"><span class="card-label">Dépenses Mensuelles</span>
            <div class="big-number">{{ money(data()?.monthlyExpenses) }} <span class="unit">TND</span></div>
            <div class="hint">Essentielles + variables + crédits</div></div>
        </mat-card>
        <mat-card class="stat-card">
          <div class="card-icon-badge" [class.success]="(data()?.netCashflowMonthly ?? 0) >= 0" [class.danger]="(data()?.netCashflowMonthly ?? 0) < 0">
            <mat-icon>{{ (data()?.netCashflowMonthly ?? 0) >= 0 ? 'savings' : 'warning' }}</mat-icon></div>
          <div class="card-meta"><span class="card-label">Solde Net Mensuel</span>
            <div class="big-number" [class.success-text]="(data()?.netCashflowMonthly ?? 0) >= 0" [class.danger-text]="(data()?.netCashflowMonthly ?? 0) < 0">
              {{ money(data()?.netCashflowMonthly) }} <span class="unit">TND</span></div>
            <div class="hint">{{ (data()?.netCashflowMonthly ?? 0) >= 0 ? 'Excédent' : 'Déficit récurrent' }}</div></div>
        </mat-card>
        <mat-card class="stat-card">
          <div class="card-icon-badge purple"><mat-icon>verified_user</mat-icon></div>
          <div class="card-meta"><span class="card-label">Santé Financière</span>
            <div class="big-number purple-text">{{ evaluation()?.financialHealth || 'Insufficient data' }}</div>
            <div class="hint">Statut : {{ evaluation()?.financialStatus || '—' }}</div></div>
        </mat-card>
        <mat-card class="stat-card">
          <div class="card-icon-badge info"><mat-icon>shield</mat-icon></div>
          <div class="card-meta"><span class="card-label">Niveau de Risque</span>
            <div class="big-number info-text">{{ evaluation()?.riskLevel || 'Insufficient data' }}</div>
            <div class="hint">Score déterministe du moteur</div></div>
        </mat-card>
      </div>

      <!-- B. Critical Financial Indicators -->
      <h2 class="section-title">Indicateurs Financiers Critiques</h2>
      <div class="critical-grid">
        <mat-card class="critical-card danger">
          <div class="cc-head"><mat-icon>error_outline</mat-icon> Jour Rouge</div>
          <ng-container *ngIf="data()?.redDay; else noRedDay">
            <div class="cc-main danger-text">{{ data()?.redDay }}</div>
            <div class="cc-row"><span>Solde projeté</span><strong [class.danger-text]="(data()?.redDayInfo?.projectedBalance ?? 0) < 0">{{ money(data()?.redDayInfo?.projectedBalance) }} TND</strong></div>
            <div class="cc-row"><span>Dépenses essentielles restantes</span><strong>{{ money(data()?.redDayInfo?.essentialExpensesRemaining) }} TND</strong></div>
            <div class="cc-row" *ngIf="data()?.redDayInfo?.nextIncomeDate"><span>Prochain revenu confirmé</span><strong>{{ data()?.redDayInfo?.nextIncomeDate }}</strong></div>
            <p class="cc-note">{{ data()?.redDayInfo?.reason }}</p>
          </ng-container>
          <ng-template #noRedDay><div class="cc-main success-text">Aucun jour rouge</div><p class="cc-note">Aucune date de danger détectée sur les 90 jours.</p></ng-template>
        </mat-card>

        <mat-card class="critical-card warning">
          <div class="cc-head"><mat-icon>show_chart</mat-icon> Point Bas</div>
          <div class="cc-main warning-text">{{ money(data()?.lowestBalance) }} <span class="unit">TND</span></div>
          <div class="cc-row"><span>Date</span><strong>{{ data()?.lowestBalanceDate || '—' }}</strong></div>
          <div class="cc-row" *ngIf="(data()?.lowestBalance ?? 0) < 0"><span>Statut</span><strong class="danger-text">Négatif</strong></div>
          <p class="cc-note" *ngIf="data()?.lowestBalanceEvents?.length">Événements responsables : {{ data()?.lowestBalanceEvents?.join(', ') }}</p>
          <p class="cc-note" *ngIf="!data()?.lowestBalanceEvents?.length">Aucune transaction particulière ce jour-là.</p>
        </mat-card>

        <mat-card class="critical-card info">
          <div class="cc-head"><mat-icon>shield</mat-icon> Semaines de Survie</div>
          <div class="cc-main info-text">{{ data()?.survivalWeeks ?? '—' }} <span class="unit">semaines</span></div>
          <p class="cc-note">Épargne disponible / dépenses essentielles hebdomadaires. Indicateur distinct du flux à 90 jours.</p>
        </mat-card>

        <mat-card class="critical-card purple">
          <div class="cc-head"><mat-icon>savings</mat-icon> Fonds d'Urgence</div>
          <div class="cc-main purple-text">{{ money(data()?.emergencyFundCurrent) }} <span class="unit">/ {{ money(data()?.emergencyFundTarget) }} TND</span></div>
          <div class="progress-bar"><div class="progress-fill" [style.width.%]="data()?.emergencyFundProgressPct ?? 0"></div></div>
          <div class="cc-row"><span>Progression</span><strong>{{ data()?.emergencyFundProgressPct ?? '—' }}{{ data()?.emergencyFundProgressPct != null ? '%' : '' }}</strong></div>
          <div class="cc-row"><span>Cible (3 mois essentiels)</span><strong>{{ money(data()?.emergencyFundTarget) }} TND</strong></div>
          <div class="cc-row"><span>Reste à épargner</span><strong>{{ money(data()?.emergencyFundRemaining) }} TND</strong></div>
        </mat-card>
      </div>

      <!-- C. Monthly Budget Breakdown -->
      <h2 class="section-title">Répartition du Budget Mensuel</h2>
      <mat-card class="chart-card">
        <div class="budget-grid">
          <div class="budget-item income"><mat-icon>add_circle</mat-icon><span>Revenus</span><strong>+{{ money(data()?.monthlyBudget?.income) }} TND</strong></div>
          <div class="budget-item essential"><mat-icon>home</mat-icon><span>Dépenses fixes essentielles</span><strong>-{{ money(data()?.monthlyBudget?.fixed) }} TND</strong></div>
          <div class="budget-item variable"><mat-icon>shopping_basket</mat-icon><span>Dépenses variables</span><strong>-{{ money(data()?.monthlyBudget?.variable) }} TND</strong></div>
          <div class="budget-item debt"><mat-icon>credit_card</mat-icon><span>Mensualités de crédit</span><strong>-{{ money(data()?.monthlyBudget?.debt) }} TND</strong></div>
          <div class="budget-item remaining" [class.danger]="(data()?.monthlyBudget?.remaining ?? 0) < 0"><mat-icon>account_balance_wallet</mat-icon><span>Reste / Déficit</span><strong>{{ money(data()?.monthlyBudget?.remaining) }} TND</strong></div>
        </div>
        <p class="budget-note" *ngIf="(data()?.monthlyBudget?.remaining ?? 0) < 0">
          ⚠️ Vos dépenses récurrentes dépassent vos revenus récurrents de {{ money(-(data()?.monthlyBudget?.remaining ?? 0)) }} TND/mois.
        </p>
      </mat-card>

      <!-- E. 90-Day Cash Flow Forecast -->
      <h2 class="section-title">Projection Cashflow 90 Jours</h2>
      <mat-card class="chart-card">
        <mat-card-header>
          <mat-card-title>Évolution du solde quotidien projeté (TND)</mat-card-title>
          <mat-card-subtitle>{{ data()?.horizonStart }} → {{ data()?.horizonEnd }} · données backend</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content class="chart-content">
          <div class="chart-wrapper" *ngIf="chartPoints().length > 1; else emptyChart">
            <svg viewBox="0 0 800 240" class="chart-svg" preserveAspectRatio="none">
              <defs><linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6366f1" stop-opacity="0.35"/><stop offset="100%" stop-color="#6366f1" stop-opacity="0.0"/></linearGradient></defs>
              <line x1="0" y1="40" x2="800" y2="40" class="grid-line" /><line x1="0" y1="120" x2="800" y2="120" class="grid-line" /><line x1="0" y1="200" x2="800" y2="200" class="grid-line" />
              <polygon [attr.points]="chartArea()" fill="url(#areaGradient)" />
              <polyline [attr.points]="chartPoints().join(' ')" class="line-path" />
              <circle *ngFor="let p of redPoints()" [attr.cx]="p.x" [attr.cy]="p.y" r="5" class="red-dot" />
              <circle *ngFor="let p of lowestPoint()" [attr.cx]="p.x" [attr.cy]="p.y" r="6" class="lowest-dot" />
            </svg>
          </div>
          <ng-template #emptyChart><div class="empty-state"><mat-icon>info</mat-icon><p>Insufficient data. Complétez votre onboarding.</p></div></ng-template>
          <div class="axis-labels"><span>Jour 1</span><span>Jour 30</span><span>Jour 60</span><span>Jour 90</span></div>
          <div class="chart-legend"><span class="dot red"></span> Danger <span class="dot lowest"></span> Point Bas</div>
          <a mat-stroked-button routerLink="/financial-plan" class="calendar-link"><mat-icon>calendar_month</mat-icon> Voir le calendrier 90 jours détaillé</a>
        </mat-card-content>
      </mat-card>

      <!-- F. Financial Goals -->
      <h2 class="section-title">Objectifs Financiers</h2>
      <ng-container *ngIf="data()?.goals?.length; else noGoals">
        <div class="goals-grid">
          <mat-card class="goal-card" *ngFor="let g of data()?.goals">
            <div class="goal-head"><mat-icon>flag</mat-icon> {{ g.title }}<span class="priority">{{ g.priority }}</span></div>
            <ng-container *ngIf="g.complete || g.targetAmount != null; else incompleteGoal">
              <div class="goal-row"><span>Objectif</span><strong>{{ money(g.targetAmount) }} TND</strong></div>
              <div class="goal-row"><span>Épargné</span><strong>{{ money(g.currentSavedAmount) }} TND</strong></div>
              <div class="goal-row"><span>Échéance</span><strong>{{ g.targetDate || '—' }}</strong></div>
              <div class="progress-bar"><div class="progress-fill goal" [style.width.%]="g.progressPct ?? 0"></div></div>
              <div class="goal-row"><span>Progression</span><strong>{{ g.progressPct ?? '—' }}{{ g.progressPct != null ? '%' : '' }}</strong></div>
              <div class="goal-row" *ngIf="g.suggestedMonthlySavings != null"><span>Épargne mensuelle suggérée</span><strong>{{ money(g.suggestedMonthlySavings) }} TND</strong></div>
            </ng-container>
            <ng-template #incompleteGoal>
              <div class="goal-incomplete"><span class="chip">Objectif incomplet</span>
                <p>Renseignez {{ g.missing.join(', ') || 'le montant cible et la date souhaitée' }} pour calculer la progression et l'épargne mensuelle suggérée. Aucun montant ni échéance n'est inventé.</p></div>
            </ng-template>
          </mat-card>
        </div>
      </ng-container>
      <ng-template #noGoals><div class="empty-card"><mat-icon>flag</mat-icon><p>Aucun objectif enregistré. Ajoutez un objectif pour suivre votre progression.</p></div></ng-template>

      <!-- G. AI Recommendations & Action Plan -->
      <mat-card class="eval-card">
        <mat-card-header><mat-card-title>Diagnostic & Plan d'Action</mat-card-title></mat-card-header>
        <mat-card-content>
          <div class="recs-title">RECOMMANDATIONS DÉTERMINISTES DU MOTEUR :</div>
          <ul class="recs-list" *ngIf="evaluation()?.recommendations?.length; else noRecs">
            <li *ngFor="let rec of evaluation()?.recommendations" class="rec-item">
              <mat-icon class="rec-icon">check_circle_outline</mat-icon>
              <div><strong>{{ rec.action }}</strong> — <span class="rec-reason">{{ rec.reason }}</span></div>
            </li>
          </ul>
          <ng-template #noRecs><p class="rec-reason">Aucune recommandation spécifique. Votre situation est stable.</p></ng-template>
          <ul class="recs-list" *ngIf="evaluation()?.riskFactors?.length">
            <li *ngFor="let rf of evaluation()?.riskFactors" class="rec-item risk"><mat-icon class="rec-icon">warning_amber</mat-icon><span>{{ rf }}</span></li>
          </ul>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .dashboard-page { max-width: 1180px; margin: 0 auto; padding: 32px 24px; }
      .page-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
      .page-header h1 { margin: 0; font-size: 1.75rem; font-weight: 800; color: #f8fafc; }
      .subtitle { margin: 6px 0 0; color: #94a3b8; font-size: 0.925rem; }
      .header-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
      .refresh-btn { display: flex; align-items: center; gap: 6px; }
      .section-title { font-size: 1.1rem; font-weight: 700; color: #e2e8f0; margin: 28px 0 14px; }
      .status-banner-card { display: flex; align-items: center; gap: 16px; padding: 16px 20px; border-radius: 16px; margin-bottom: 24px; border: 1px solid rgba(255,255,255,0.1); }
      .status-banner-card.stable { background: rgba(16,185,129,0.15); border-color: rgba(16,185,129,0.3); color: #34d399; }
      .status-banner-card.moderate_risk, .status-banner-card.moderate { background: rgba(245,158,11,0.15); border-color: rgba(245,158,11,0.3); color: #fbbf24; }
      .status-banner-card.high_risk, .status-banner-card.high { background: rgba(249,115,22,0.15); border-color: rgba(249,115,22,0.3); color: #fb923c; }
      .status-banner-card.critical { background: rgba(239,68,68,0.2); border-color: rgba(239,68,68,0.4); color: #f87171; }
      .banner-icon { width: 44px; height: 44px; border-radius: 12px; background: rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; }
      .banner-title { font-weight: 800; font-size: 1.1rem; }
      .banner-desc { margin: 4px 0 0; font-size: 0.875rem; opacity: 0.9; }
      .alerts { margin-bottom: 24px; }
      .alert-card { display: flex; align-items: center; gap: 12px; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.3); color: #fbbf24; padding: 12px 18px; border-radius: 12px; margin-bottom: 10px; }
      .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 18px; }
      .stat-card { display: flex; flex-direction: row !important; align-items: center; gap: 16px; padding: 18px !important; border-radius: 16px; }
      .card-icon-badge { width: 46px; height: 46px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: rgba(99,102,241,0.15); color: #818cf8; flex-shrink: 0; }
      .card-icon-badge.success { background: rgba(16,185,129,0.15); color: #34d399; }
      .card-icon-badge.danger { background: rgba(239,68,68,0.15); color: #f87171; }
      .card-icon-badge.purple { background: rgba(168,85,247,0.15); color: #c084fc; }
      .card-icon-badge.info { background: rgba(59,130,246,0.15); color: #60a5fa; }
      .card-icon-badge.primary { background: rgba(99,102,241,0.15); color: #818cf8; }
      .card-label { font-size: 0.78rem; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.04em; }
      .big-number { font-size: 1.4rem; font-weight: 800; margin-top: 4px; color: #f8fafc; }
      .big-number .unit { font-size: 0.82rem; font-weight: 600; color: #94a3b8; }
      .primary-text { color: #818cf8; } .success-text { color: #34d399; } .warning-text { color: #fbbf24; } .danger-text { color: #f87171; } .info-text { color: #60a5fa; } .purple-text { color: #c084fc; }
      .hint { font-size: 0.75rem; color: #64748b; margin-top: 4px; }
      .critical-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px; }
      .critical-card { padding: 18px !important; border-radius: 16px; }
      .cc-head { display: flex; align-items: center; gap: 8px; font-weight: 700; color: #cbd5e1; margin-bottom: 10px; }
      .cc-main { font-size: 1.4rem; font-weight: 800; color: #f8fafc; margin-bottom: 8px; }
      .cc-main .unit { font-size: 0.85rem; color: #94a3b8; }
      .cc-row { display: flex; justify-content: space-between; font-size: 0.85rem; color: #94a3b8; padding: 3px 0; }
      .cc-row strong { color: #e2e8f0; }
      .cc-note { font-size: 0.78rem; color: #94a3b8; margin-top: 8px; }
      .progress-bar { height: 8px; border-radius: 6px; background: rgba(255,255,255,0.08); overflow: hidden; margin: 8px 0; }
      .progress-fill { height: 100%; background: #818cf8; border-radius: 6px; }
      .progress-fill.goal { background: #34d399; }
      .chart-card { padding: 22px !important; border-radius: 16px; }
      .chart-content { padding-top: 12px !important; }
      .chart-wrapper { width: 100%; height: 240px; background: rgba(15,23,42,0.6); border-radius: 14px; border: 1px solid rgba(255,255,255,0.05); padding: 12px; }
      .chart-svg { width: 100%; height: 100%; }
      .grid-line { stroke: rgba(255,255,255,0.07); stroke-dasharray: 4,4; }
      .line-path { fill: none; stroke: #6366f1; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
      .red-dot { fill: #ef4444; stroke: #fff; stroke-width: 2; }
      .lowest-dot { fill: #fbbf24; stroke: #fff; stroke-width: 2; }
      .axis-labels { display: flex; justify-content: space-between; color: #64748b; font-size: 0.8rem; margin-top: 8px; }
      .chart-legend { display: flex; gap: 14px; align-items: center; color: #94a3b8; font-size: 0.78rem; margin-top: 8px; }
      .chart-legend .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
      .dot.red { background: #ef4444; } .dot.lowest { background: #fbbf24; }
      .calendar-link { margin-top: 14px; }
      .empty-state { display: flex; flex-direction: column; align-items: center; padding: 48px; color: #64748b; }
      .budget-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; }
      .budget-item { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); font-size: 0.85rem; color: #94a3b8; }
      .budget-item strong { color: #f8fafc; font-size: 1.05rem; }
      .budget-item.income strong { color: #34d399; } .budget-item.essential strong { color: #f87171; } .budget-item.variable strong { color: #fbbf24; } .budget-item.debt strong { color: #c084fc; }
      .budget-item.remaining { border-color: rgba(99,102,241,0.3); } .budget-item.remaining.danger { border-color: rgba(239,68,68,0.4); } .budget-item.remaining.danger strong { color: #f87171; }
      .budget-note { color: #fbbf24; font-size: 0.85rem; margin-top: 14px; }
      .goals-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
      .goal-card { padding: 18px !important; border-radius: 16px; }
      .goal-head { display: flex; align-items: center; gap: 8px; font-weight: 700; color: #f8fafc; margin-bottom: 10px; }
      .goal-head .priority { margin-left: auto; font-size: 0.7rem; color: #94a3b8; text-transform: uppercase; }
      .goal-row { display: flex; justify-content: space-between; font-size: 0.85rem; color: #94a3b8; padding: 3px 0; }
      .goal-row strong { color: #e2e8f0; }
      .goal-incomplete .chip { display: inline-block; background: rgba(245,158,11,0.15); color: #fbbf24; padding: 3px 10px; border-radius: 12px; font-size: 0.75rem; font-weight: 700; }
      .goal-incomplete p { color: #94a3b8; font-size: 0.82rem; margin-top: 8px; }
      .empty-card { text-align: center; padding: 36px 24px; background: rgba(17,24,39,0.6); border: 1px dashed rgba(255,255,255,0.12); border-radius: 16px; color: #94a3b8; }
      .eval-card { padding: 24px !important; border-radius: 16px; margin-top: 28px; }
      .recs-title { font-size: 0.75rem; font-weight: 700; color: #64748b; letter-spacing: 0.06em; margin-bottom: 12px; }
      .recs-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
      .rec-item { display: flex; align-items: flex-start; gap: 10px; padding: 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; font-size: 0.9rem; color: #cbd5e1; }
      .rec-item.risk { border-color: rgba(245,158,11,0.3); }
      .rec-icon { color: #6366f1; } .rec-reason { color: #94a3b8; }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  data = signal<DashboardData | null>(null);
  evaluation = signal<any>(null);
  private days = signal<PlanDay[]>([]);

  constructor(private chat: ChatService) {}

  ngOnInit(): void { this.loadDashboard(); }

  loadDashboard(): void {
    const request: ChatRequest = {
      message: "",
      intent: "GET_DASHBOARD",
      contextSnapshot: { includePlan: true, includeEvaluation: true },
    };
    this.chat.sendMessage(request).subscribe({
      next: (res: any) => {
        this.data.set(res.data as DashboardData);
        this.evaluation.set(res.evaluation);
        this.days.set(res.data?.days ?? []);
      },
      error: (err) => console.error("Dashboard error", err),
    });
  }

  getStatusIcon(status: string): string {
    if (!status) return "help_outline";
    const s = status.toUpperCase();
    if (s === "STABLE" || s === "LOW") return "verified_user";
    if (s.includes("MODERATE")) return "warning";
    if (s.includes("HIGH") || s.includes("CRITICAL")) return "warning_amber";
    return "gpp_bad";
  }

  money(value?: number | null): string {
    return value === undefined || value === null ? "Insufficient data" : (value / 1000).toFixed(3);
  }

  chartPoints(): string[] {
    const days = this.days();
    if (days.length < 2) return [];
    const values = days.map((d) => d.closingBalance);
    const min = Math.min(...values, 0);
    const max = Math.max(...values, 1);
    const range = max - min || 1;
    return days.map((d, i) => {
      const x = (i / (days.length - 1)) * 800;
      const y = 200 - ((d.closingBalance - min) / range) * 160;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
  }

  chartArea(): string {
    const points = this.chartPoints();
    return points.length ? `0,220 ${points.join(" ")} 800,220` : "";
  }

  redPoints(): { x: number; y: number }[] {
    const points = this.chartPoints();
    const days = this.days();
    return points
      .map((p, i) => ({ x: parseFloat(p.split(",")[0]), y: parseFloat(p.split(",")[1]), status: days[i].status }))
      .filter((p) => p.status === "RED" || p.status === "NEGATIVE")
      .map(({ x, y }) => ({ x, y }));
  }

  lowestPoint(): { x: number; y: number }[] {
    const points = this.chartPoints();
    const days = this.days();
    const ld = this.data()?.lowestBalanceDate;
    const idx = days.findIndex((d) => d.date === ld);
    if (idx < 0 || !points[idx]) return [];
    const [x, y] = points[idx].split(",").map(Number);
    return [{ x, y }];
  }
}
