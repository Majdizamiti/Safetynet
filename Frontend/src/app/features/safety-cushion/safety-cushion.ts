import { Component, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { ChatService, ChatRequest } from "../../core/services/chat";

@Component({
  selector: "app-safety-cushion",
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="cushion-page animate-slide-up">
      <div class="page-header">
        <div>
          <h1>Coussin de Sécurité</h1>
          <p class="subtitle">Évaluation de votre autonomie financière et réserve d'urgence</p>
        </div>
        <button mat-raised-button color="primary" (click)="loadCushion()">
          <mat-icon>shield</mat-icon> Calculer mon coussin
        </button>
      </div>

      <div *ngIf="cushion()" class="result-grid">
        <mat-card class="hero-card">
          <div class="hero-header">
            <mat-icon class="shield-icon">verified_user</mat-icon>
            <span class="label">AUTONOMIE ESTIMÉE</span>
          </div>
          <div class="hero-number">
            {{ cushion()!.weeksOfSurvival }} <span class="unit">semaines</span>
          </div>
          <p class="hero-desc">Nombre de semaines de survie avec vos dépenses essentielles en cas d'absence totale de revenu.</p>
        </mat-card>

        <div class="metrics-grid">
          <mat-card class="metric-card">
            <span class="m-label">Épargne Disponible</span>
            <div class="m-value success">{{ cushion()!.availableSavings / 1000 | number:"1.0-3" }} TND</div>
          </mat-card>

          <mat-card class="metric-card">
            <span class="m-label">Dépenses Essentielles / Mois</span>
            <div class="m-value warning">{{ cushion()!.essentialExpensesMonthly / 1000 | number:"1.0-3" }} TND</div>
          </mat-card>

          <mat-card class="metric-card">
            <span class="m-label">Fonds d'Urgence Cible</span>
            <div class="m-value info">{{ cushion()!.emergencyFundTarget / 1000 | number:"1.0-3" }} TND</div>
            <div class="m-hint">Correspond à 3 mois de dépenses vitales</div>
          </mat-card>

          <mat-card class="metric-card">
            <span class="m-label">Reste à Économiser</span>
            <div class="m-value purple">{{ cushion()!.amountToSave / 1000 | number:"1.0-3" }} TND</div>
          </mat-card>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .cushion-page {
        max-width: 960px;
        margin: 0 auto;
        padding: 32px 24px;
      }

      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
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

      .result-grid {
        display: flex;
        flex-direction: column;
        gap: 24px;
      }

      .hero-card {
        padding: 32px !important;
        background: linear-gradient(135deg, rgba(99, 102, 241, 0.2) 0%, rgba(17, 24, 39, 0.8) 100%) !important;
        border: 1px solid rgba(99, 102, 241, 0.3) !important;
        text-align: center;
      }

      .hero-header {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: #a5b4fc;
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        margin-bottom: 12px;
      }

      .shield-icon { font-size: 22px; width: 22px; height: 22px; color: #6366f1; }

      .hero-number {
        font-size: 3.5rem;
        font-weight: 900;
        color: #ffffff;
        line-height: 1;
        margin-bottom: 12px;
      }

      .hero-number .unit {
        font-size: 1.5rem;
        color: #818cf8;
        font-weight: 600;
      }

      .hero-desc {
        color: #cbd5e1;
        font-size: 0.95rem;
        max-width: 540px;
        margin: 0 auto;
      }

      .metrics-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 16px;
      }

      .metric-card {
        padding: 20px !important;
      }

      .m-label {
        font-size: 0.775rem;
        font-weight: 600;
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .m-value {
        font-size: 1.4rem;
        font-weight: 800;
        margin-top: 6px;
      }

      .m-value.success { color: #34d399; }
      .m-value.warning { color: #fbbf24; }
      .m-value.info { color: #60a5fa; }
      .m-value.purple { color: #c084fc; }

      .m-hint {
        font-size: 0.75rem;
        color: #64748b;
        margin-top: 4px;
      }
    `,
  ],
})
export class SafetyCushionComponent {
  cushion = signal<any | null>(null);

  constructor(private chatService: ChatService) {}

  loadCushion(): void {
    const request: ChatRequest = {
      message: "",
      intent: "SAFETY_CUSHION",
      locale: "fr",
    };

    this.chatService.sendMessage(request).subscribe({
      next: (res: any) => {
        this.cushion.set(res.data);
      },
      error: (err) => {
        console.error(err);
      },
    });
  }
}
