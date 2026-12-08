import { Component, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { ChatService, ChatRequest } from "../../core/services/chat";

@Component({
  selector: "app-affordability",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <div class="afford-page animate-slide-up">
      <div class="page-header">
        <div>
          <h1>Simulateur d'Achat (Affordability)</h1>
          <p class="subtitle">Testez la faisabilité financière d'un achat avant de vous engager</p>
        </div>
      </div>

      <mat-card class="form-card">
        <mat-card-header>
          <mat-card-title>Quel achat envisagez-vous ?</mat-card-title>
        </mat-card-header>

        <mat-card-content class="form-content">
          <mat-form-field appearance="fill">
            <mat-label>Montant de l'achat (en TND)</mat-label>
            <input matInput type="number" [(ngModel)]="amount" placeholder="Ex: 1500" />
            <mat-icon matSuffix>payments</mat-icon>
          </mat-form-field>

          <button mat-raised-button color="primary" class="check-btn" (click)="checkAffordability()" [disabled]="!amount">
            <mat-icon>calculate</mat-icon> Tester la faisabilité
          </button>
        </mat-card-content>
      </mat-card>

      <!-- Decision Result Glass Card -->
      <mat-card *ngIf="result()" class="result-card" [class]="result()!.decision?.toLowerCase().replace('_', '-')">
        <div class="decision-header">
          <div class="decision-badge" [class]="result()!.decision?.toLowerCase().replace('_', '-')">
            <mat-icon>{{ getDecisionIcon(result()!.decision) }}</mat-icon>
            <span>DÉCISION : {{ result()!.decision }}</span>
          </div>
        </div>

        <div class="result-details">
          <div class="detail-item" *ngIf="result()!.condition">
            <span class="label">Condition :</span>
            <span class="value">{{ result()!.condition }}</span>
          </div>

          <div class="detail-item" *ngIf="result()!.requiredAmount">
            <span class="label">Montant Nécessaire :</span>
            <span class="value highlight">{{ result()!.requiredAmount / 1000 | number:"1.0-3" }} TND</span>
          </div>

          <div class="detail-item" *ngIf="result()!.earliestDate">
            <span class="label">Date Possible Recommandée :</span>
            <span class="value">{{ result()!.earliestDate }}</span>
          </div>

          <div class="detail-item" *ngIf="result()!.newLowestBalance !== undefined">
            <span class="label">Nouveau Point Bas de Solde :</span>
            <span class="value" [class.negative]="result()!.newLowestBalance < 0">
              {{ result()!.newLowestBalance / 1000 | number:"1.0-3" }} TND
            </span>
          </div>
        </div>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .afford-page {
        max-width: 720px;
        margin: 0 auto;
        padding: 32px 24px;
      }

      .page-header {
        margin-bottom: 28px;
      }

      .page-header h1 {
        margin: 0;
        font-size: 1.75rem;
        font-weight: 800;
        color: #f8fafc;
      }

      .subtitle {
        margin: 6px 0 0;
        color: #94a3b8;
        font-size: 0.925rem;
      }

      .form-card {
        padding: 24px !important;
        margin-bottom: 24px;
      }

      .form-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        margin-top: 16px;
      }

      .check-btn {
        padding: 10px !important;
        font-size: 1rem !important;
      }

      .result-card {
        padding: 28px !important;
        background: rgba(17, 24, 39, 0.85) !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
      }

      .decision-header {
        margin-bottom: 20px;
      }

      .decision-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 800;
        font-size: 1.1rem;
        padding: 8px 18px;
        border-radius: 24px;
      }

      .decision-badge.yes { background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); }
      .decision-badge.no { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
      .decision-badge.yes-if { background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); }

      .result-details {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .detail-item {
        display: flex;
        justify-content: space-between;
        padding: 10px 14px;
        background: rgba(255, 255, 255, 0.03);
        border-radius: 10px;
        font-size: 0.925rem;
      }

      .detail-item .label { color: #94a3b8; }
      .detail-item .value { color: #f8fafc; font-weight: 600; }
      .detail-item .value.highlight { color: #38bdf8; font-weight: 700; }
      .detail-item .value.negative { color: #ef4444; }
    `,
  ],
})
export class AffordabilityComponent {
  amount = 0;
  result = signal<any | null>(null);

  constructor(private chatService: ChatService) {}

  checkAffordability(): void {
    if (!this.amount) return;

    const request: ChatRequest = {
      message: `Puis-je acheter quelque chose pour ${this.amount} TND ?`,
      intent: "AFFORDABILITY",
      locale: "fr",
    };

    this.chatService.sendMessage(request).subscribe({
      next: (res: any) => {
        this.result.set(res.data);
      },
      error: (err) => {
        console.error(err);
      },
    });
  }

  getDecisionIcon(dec: string): string {
    if (!dec) return "help";
    if (dec.includes("YES") && !dec.includes("IF")) return "check_circle";
    if (dec.includes("NO")) return "cancel";
    return "warning";
  }
}
