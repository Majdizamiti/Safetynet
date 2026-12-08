import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { AuthService, AuthCredentials } from "../../../core/services/auth.service";

@Component({
  selector: "app-register",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <div class="auth-page animate-slide-up">
      <mat-card class="auth-card">
        <div class="brand-box">
          <div class="brand-icon">
            <mat-icon>person_add</mat-icon>
          </div>
          <h2>Créer un compte RASSA</h2>
          <p>Rejoignez la plateforme de gestion financière intelligente</p>
        </div>

        <mat-card-content>
          <form [formGroup]="form" (ngSubmit)="register()">
            <mat-form-field appearance="fill">
              <mat-label>Adresse email</mat-label>
              <input matInput type="email" formControlName="email" placeholder="vous@exemple.tn" />
              <mat-error *ngIf="form.get('email')?.hasError('required')">L'email est requis</mat-error>
              <mat-error *ngIf="form.get('email')?.hasError('email')">Format d'email invalide</mat-error>
            </mat-form-field>

            <mat-form-field appearance="fill">
              <mat-label>Mot de passe</mat-label>
              <input
                matInput
                type="password"
                formControlName="password"
                placeholder="••••••••"
              />
              <mat-error *ngIf="form.get('password')?.hasError('required')">Le mot de passe est requis</mat-error>
              <mat-error *ngIf="form.get('password')?.hasError('minlength')">Au moins 8 caractères</mat-error>
            </mat-form-field>

            <mat-form-field appearance="fill">
              <mat-label>Confirmer le mot de passe</mat-label>
              <input matInput type="password" formControlName="confirmPassword" placeholder="••••••••" />
              <mat-error *ngIf="form.hasError('mismatch')">Les mots de passe ne correspondent pas</mat-error>
            </mat-form-field>

            <div *ngIf="error" class="error-box">
              <mat-icon>error</mat-icon> {{ error }}
            </div>

            <div *ngIf="success" class="success-box">
              <mat-icon>check_circle</mat-icon> {{ success }}
            </div>

            <div class="auth-actions">
              <button
                type="submit"
                mat-raised-button
                color="primary"
                [disabled]="form.invalid || loading"
                class="register-btn"
              >
                {{ loading ? "Création en cours..." : "Créer mon compte" }}
              </button>
            </div>

            <div class="switch-link">
              Déjà un compte ? <a routerLink="/login">Se connecter</a>
            </div>
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .auth-page {
        min-height: 100vh;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: radial-gradient(circle at 50% 30%, rgba(99, 102, 241, 0.15) 0%, rgba(11, 15, 25, 0.98) 70%);
      }

      .auth-card {
        width: 100%;
        max-width: 440px;
        padding: 32px 28px !important;
        border: 1px solid rgba(255, 255, 255, 0.1) !important;
        background: rgba(17, 24, 39, 0.8) !important;
        backdrop-filter: blur(20px);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5) !important;
      }

      .brand-box {
        text-align: center;
        margin-bottom: 24px;
      }

      .brand-icon {
        width: 52px;
        height: 52px;
        border-radius: 16px;
        background: linear-gradient(135deg, #10b981, #06b6d4);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 14px;
        box-shadow: 0 0 20px rgba(16, 185, 129, 0.4);
      }

      .brand-icon mat-icon { font-size: 28px; width: 28px; height: 28px; }

      .brand-box h2 {
        margin: 0 0 6px;
        font-size: 1.5rem;
        font-weight: 800;
        color: #f8fafc;
      }

      .brand-box p {
        margin: 0;
        font-size: 0.875rem;
        color: #94a3b8;
      }

      form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .auth-actions {
        margin-top: 12px;
      }

      .register-btn {
        width: 100%;
        padding: 10px !important;
        font-size: 1rem !important;
      }

      .error-box {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 10px;
        background: rgba(239, 68, 68, 0.15);
        border: 1px solid rgba(239, 68, 68, 0.3);
        color: #f87171;
        font-size: 0.85rem;
      }

      .success-box {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 10px;
        background: rgba(16, 185, 129, 0.15);
        border: 1px solid rgba(16, 185, 129, 0.3);
        color: #34d399;
        font-size: 0.85rem;
      }

      .switch-link {
        text-align: center;
        font-size: 0.875rem;
        color: #94a3b8;
        margin-top: 16px;
      }

      .switch-link a {
        color: #818cf8;
        text-decoration: none;
        font-weight: 600;
      }

      .switch-link a:hover {
        text-decoration: underline;
      }
    `,
  ],
})
export class RegisterComponent {
  form: FormGroup;
  loading = false;
  error = "";
  success = "";

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router
  ) {
    this.form = this.fb.group(
      {
        email: ["", [Validators.required, Validators.email]],
        password: ["", [Validators.required, Validators.minLength(8)]],
        confirmPassword: ["", Validators.required],
      },
      { validators: this.passwordsMatch }
    );

    if (this.auth.isAuthenticated()) {
      this.router.navigateByUrl(this.auth.isOnboarded() ? "/chat" : "/onboarding");
    }
  }

  private passwordsMatch(group: FormGroup) {
    const p = group.get("password")?.value;
    const cp = group.get("confirmPassword")?.value;
    return p === cp ? null : { mismatch: true };
  }

  register(): void {
    if (this.form.invalid) return;
    this.loading = true;
    this.error = "";
    this.success = "";

    const credentials: AuthCredentials = {
      email: this.form.value.email,
      password: this.form.value.password,
    };

    this.auth.register(credentials).subscribe({
      next: () => {
        this.loading = false;
        this.success = "Compte créé avec succès ! Vous pouvez maintenant vous connecter.";
        this.form.reset();
      },
      error: (err: any) => {
        this.loading = false;
        this.error = err?.error?.message || "Échec de la création du compte";
      },
    });
  }
}
