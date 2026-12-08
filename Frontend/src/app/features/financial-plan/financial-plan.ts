import { Component, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { ChatService, ChatRequest } from "../../core/services/chat";

export interface PlanDay {
  date: string;
  openingBalance: number;
  income: number;
  expenses: number;
  events: string[] | number;
  closingBalance: number;
  status?: string;
}

@Component({
  selector: "app-financial-plan",
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="plan-page animate-slide-up">
      <div class="page-header">
        <div>
          <h1>Plan Financier - Grand Livre Quotidien</h1>
          <p class="subtitle">Simulation déterministe jour par jour de votre solde et transactions sur 90 jours</p>
        </div>
        <button mat-raised-button color="primary" class="generate-btn" (click)="loadPlan()">
          <mat-icon>assessment</mat-icon> Générer le plan
        </button>
      </div>

      <!-- Core planning indicators (all from the backend forecast) -->
      <div class="stats-grid" *ngIf="planDays().length > 0">
        <mat-card class="stat-card">
          <span class="card-label">Solde actuel</span>
          <div class="big-number">{{ money(plan()?.currentBalance) }} <span class="unit">TND</span></div>
        </mat-card>
        <mat-card class="stat-card danger">
          <span class="card-label">Jour Rouge</span>
          <div class="big-number">{{ plan()?.redDay || 'Aucun' }}</div>
        </mat-card>
        <mat-card class="stat-card warning">
          <span class="card-label">Point Bas</span>
          <div class="big-number">{{ money(plan()?.lowestBalance) }} <span class="unit">TND</span></div>
          <div class="hint">{{ plan()?.lowestBalanceDate || '' }}</div>
        </mat-card>
        <mat-card class="stat-card info">
          <span class="card-label">Semaines de Survie</span>
          <div class="big-number">{{ plan()?.survivalWeeks ?? '—' }} <span class="unit">sem.</span></div>
        </mat-card>
        <mat-card class="stat-card purple">
          <span class="card-label">Fonds d'Urgence</span>
          <div class="big-number">{{ money(plan()?.emergencyFundTarget) }} <span class="unit">TND</span></div>
        </mat-card>
        <mat-card class="stat-card">
          <span class="card-label">Solde Net Mensuel</span>
          <div class="big-number" [class.negative]="(plan()?.netCashflowMonthly ?? 0) < 0">
            {{ money(plan()?.netCashflowMonthly) }} <span class="unit">TND</span>
          </div>
        </mat-card>
      </div>

      <div class="legend" *ngIf="planDays().length > 0">
        <span class="dot income"></span> Revenu
        <span class="dot essential"></span> Essentiel
        <span class="dot discretionary"></span> Non essentiel
        <span class="dot debt"></span> Crédit
        <span class="dot estimated"></span> Estimé
        <span class="dot danger"></span> Danger
      </div>

      <mat-card class="table-card" *ngIf="planDays().length > 0; else emptyState">
        <div class="day-list">
          <div
            class="day-row"
            *ngFor="let row of planDays()"
            [class.selected]="selectedDay()?.date === row.date"
            [class.danger]="row.status === 'RED' || row.status === 'NEGATIVE'"
            [class.lowest]="row.date === plan()?.lowestBalanceDate"
            [class.redday]="row.date === plan()?.redDay"
            (click)="selectDay(row)"
          >
            <span class="date-cell">{{ row.date }}</span>
            <span class="income-cell">{{ row.income > 0 ? '+' + money(row.income) : '—' }}</span>
            <span class="expense-cell">{{ row.expenses > 0 ? '-' + money(row.expenses) : '—' }}</span>
            <span class="balance-cell" [class.negative]="row.closingBalance < 0">{{ money(row.closingBalance) }} TND</span>
            <span class="status-pill" [class]="row.status?.toLowerCase()">{{ row.status }}</span>
            <span class="event-text" *ngIf="events(row).length">{{ events(row).join(', ') }}</span>
          </div>
        </div>
      </mat-card>

      <!-- Selected day inspection -->
      <mat-card class="day-detail" *ngIf="selectedDay() as d">
        <h3>Détail du {{ d.date }}</h3>
        <div class="detail-row"><span>Solde d'ouverture</span><strong>{{ money(d.openingBalance) }} TND</strong></div>
        <div class="detail-row"><span>Revenus</span><strong class="income-cell">+{{ money(d.income) }} TND</strong></div>
        <div class="detail-row"><span>Dépenses</span><strong class="expense-cell">-{{ money(d.expenses) }} TND</strong></div>
        <div class="detail-row"><span>Solde de clôture</span><strong [class.negative]="d.closingBalance < 0">{{ money(d.closingBalance) }} TND</strong></div>
        <div class="detail-row"><span>Statut</span><strong>{{ d.status }}</strong></div>
        <div class="events-box" *ngIf="events(d).length">
          <span class="event-text" *ngFor="let e of events(d)">{{ e }}</span>
        </div>
      </mat-card>

      <ng-template #emptyState>
        <div class="empty-card">
          <mat-icon>receipt_long</mat-icon>
          <h3>Aucun plan généré</h3>
          <p>Cliquez sur "Générer le plan" pour calculer la simulation détaillée de votre cashflow sur 90 jours.</p>
        </div>
      </ng-template>
    </div>
  `,
  styles: [
    `
      .plan-page { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }
      .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 28px; }
      .page-header h1 { margin: 0; font-size: 1.75rem; font-weight: 800; color: #f8fafc; }
      .subtitle { margin: 6px 0 0; color: #94a3b8; font-size: 0.925rem; }
      .table-card { padding: 0 !important; overflow: hidden; }
      .day-list { display: flex; flex-direction: column; max-height: 560px; overflow-y: auto; }
      .day-row { display: grid; grid-template-columns: 110px 100px 100px 120px 90px 1fr; gap: 8px; align-items: center; padding: 8px 14px; border-bottom: 1px solid rgba(255,255,255,0.06); cursor: pointer; font-size: 0.875rem; }
      .day-row:hover { background: rgba(99,102,241,0.08); }
      .day-row.selected { background: rgba(99,102,241,0.16); }
      .day-row.danger { background: rgba(239,68,68,0.10); }
      .day-row.lowest { border-left: 3px solid #fbbf24; }
      .day-row.redday { border-left: 3px solid #ef4444; }
      .date-cell { font-weight: 600; color: #cbd5e1; }
      .income-cell { color: #34d399; font-weight: 600; }
      .expense-cell { color: #f87171; font-weight: 600; }
      .balance-cell { font-weight: 700; color: #38bdf8; }
      .negative { color: #ef4444; }
      .event-text { font-size: 0.8rem; color: #94a3b8; }
      .events-box { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
      .status-pill { font-size: 0.7rem; font-weight: 700; padding: 3px 8px; border-radius: 12px; text-transform: uppercase; }
      .status-pill.green { background: rgba(16,185,129,0.15); color: #34d399; }
      .status-pill.yellow { background: rgba(245,158,11,0.15); color: #fbbf24; }
      .status-pill.red { background: rgba(239,68,68,0.15); color: #f87171; }
      .status-pill.negative { background: rgba(239,68,68,0.25); color: #f87171; }
      .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 16px; }
      .stat-card { padding: 14px !important; }
      .card-label { font-size: 0.75rem; font-weight: 600; color: #94a3b8; text-transform: uppercase; }
      .big-number { font-size: 1.25rem; font-weight: 800; color: #f8fafc; margin-top: 4px; }
      .big-number .unit { font-size: 0.8rem; color: #94a3b8; }
      .hint { font-size: 0.75rem; color: #64748b; margin-top: 2px; }
      .stat-card.danger .big-number { color: #f87171; }
      .stat-card.warning .big-number { color: #fbbf24; }
      .stat-card.info .big-number { color: #60a5fa; }
      .stat-card.purple .big-number { color: #c084fc; }
      .legend { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; color: #94a3b8; font-size: 0.8rem; margin: 8px 0 14px; }
      .legend .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; margin-right: 4px; }
      .dot.income { background: #34d399; }
      .dot.essential { background: #f87171; }
      .dot.discretionary { background: #fbbf24; }
      .dot.debt { background: #a855f7; }
      .dot.estimated { background: #64748b; }
      .dot.danger { background: #ef4444; }
      .day-detail { margin-top: 18px; padding: 18px !important; }
      .day-detail h3 { margin: 0 0 10px; color: #f8fafc; }
      .detail-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.05); color: #cbd5e1; }
      .empty-card { text-align: center; padding: 64px 24px; background: rgba(17,24,39,0.6); border: 1px dashed rgba(255,255,255,0.12); border-radius: 16px; }
      .empty-card mat-icon { font-size: 48px; width: 48px; height: 48px; color: #6366f1; margin-bottom: 12px; opacity: 0.8; }
      .empty-card h3 { color: #f8fafc; margin: 0 0 8px; font-weight: 700; }
      .empty-card p { color: #94a3b8; margin: 0; max-width: 480px; margin: 0 auto; font-size: 0.925rem; }
      @media (max-width: 720px) { .day-row { grid-template-columns: 90px 80px 80px 100px 80px; } .event-text { grid-column: 1 / -1; } }
    `,
  ],
})
export class FinancialPlanComponent implements OnInit {
  planDays = signal<PlanDay[]>([]);
  plan = signal<any>(null);
  evaluation = signal<any>(null);
  selectedDay = signal<PlanDay | null>(null);

  constructor(private chatService: ChatService) {}

  ngOnInit(): void {
    this.loadPlan();
  }

  loadPlan(): void {
    const request: ChatRequest = {
      message: "",
      intent: "GET_DASHBOARD",
      locale: "fr",
      contextSnapshot: { includePlan: true, includeEvaluation: true },
    };

    this.chatService.sendMessage(request).subscribe({
      next: (res: any) => {
        const data = res.data ?? {};
        if (Array.isArray(data.days)) {
          this.planDays.set(data.days);
          this.selectedDay.set(null);
        }
        this.plan.set(data);
        this.evaluation.set(res.evaluation ?? null);
      },
      error: (err) => console.error(err),
    });
  }

  selectDay(day: PlanDay): void {
    this.selectedDay.set(this.selectedDay()?.date === day.date ? null : day);
  }

  events(row: PlanDay): string[] {
    return Array.isArray(row?.events) ? row.events : [];
  }

  money(value?: number): string {
    return value === undefined || value === null ? "—" : (value / 1000).toFixed(3);
  }
}
