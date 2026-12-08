import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { MatCardModule } from "@angular/material/card";
import { MatIconModule } from "@angular/material/icon";
import { AuthService } from "../../core/services/auth.service";

const LABELS: Record<string, string> = {
  young_single_employee: "Jeune Salarié Célibataire",
  couple_with_kids: "Famille avec Enfants",
  retired_father: "Retraité",
};

@Component({
  selector: "app-profile",
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule],
  template: `
    <div class="profile-page animate-slide-up">
      <div class="page-header">
        <h1>Mon Profil Financier</h1>
        <p class="subtitle">Paramètres de votre compte et configuration RASSA</p>
      </div>

      <mat-card class="profile-card">
        <div class="avatar-glow">
          <mat-icon>person</mat-icon>
        </div>

        <div class="info-details">
          <h2>{{ user()?.email || 'Utilisateur RASSA' }}</h2>

          <div class="info-grid">
            <div class="info-tile">
              <span class="label">Profil Détecté</span>
              <span class="value highlight">{{ profileLabel() }}</span>
            </div>

            <div class="info-tile">
              <span class="label">Devise de Référence</span>
              <span class="value">TND (Dinar Tunisien)</span>
            </div>

            <div class="info-tile">
              <span class="label">Horizon de Simulation</span>
              <span class="value">90 Jours</span>
            </div>

            <div class="info-tile">
              <span class="label">Authentification</span>
              <span class="value">JWT Bearer Token</span>
            </div>
          </div>
        </div>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .profile-page {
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

      .profile-card {
        padding: 32px !important;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }

      .avatar-glow {
        width: 80px;
        height: 80px;
        border-radius: 50%;
        background: linear-gradient(135deg, #6366f1, #3b82f6);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 20px;
        box-shadow: 0 0 24px rgba(99, 102, 241, 0.4);
      }

      .avatar-glow mat-icon { font-size: 44px; width: 44px; height: 44px; }

      .info-details {
        width: 100%;
      }

      .info-details h2 {
        margin: 0 0 24px;
        font-size: 1.35rem;
        font-weight: 700;
        color: #f8fafc;
      }

      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 14px;
        width: 100%;
      }

      .info-tile {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        padding: 14px 18px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 12px;
      }

      .info-tile .label {
        font-size: 0.775rem;
        font-weight: 600;
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        margin-bottom: 4px;
      }

      .info-tile .value {
        font-size: 0.95rem;
        font-weight: 600;
        color: #f8fafc;
      }

      .info-tile .value.highlight {
        color: #818cf8;
      }
    `,
  ],
})
export class ProfileComponent implements OnInit {
  profile: any = null;
  user: any = null;

  constructor(private auth: AuthService) {}

  ngOnInit(): void {
    this.profile = this.auth.getState<any>("profile");
    this.user = this.auth.getCurrentUser();
  }

  profileLabel(): string {
    const type = this.profile?.type || this.profile?.profileType;
    return LABELS[type] || "Jeune Salarié Célibataire";
  }
}
