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
  selector: "app-login",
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
            <mat-icon>auto_awesome</mat-icon>
          </div>
          <h2>Connexion à RASSA</h2>
          <p>Accédez à votre assistant financier intelligent</p>
        </div>

        <mat-card-content>
          <form [formGroup]="form" (ngSubmit)="login()">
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
                [type]="hidePassword ? 'password' : 'text'"
                formControlName="password"
                placeholder="••••••••"
              />
              <button
                mat-icon-button
                matSuffix
                type="button"
                (click)="hidePassword = !hidePassword"
              >
                <mat-icon>{{ hidePassword ? "visibility_off" : "visibility" }}</mat-icon>
              </button>
              <mat-error *ngIf="form.get('password')?.hasError('required')">Le mot de passe est requis</mat-error>
            </mat-form-field>

            <div *ngIf="error" class="error-box">
              <mat-icon>error</mat-icon> {{ error }}
            </div>

            <div class="auth-actions">
              <button
                type="submit"
                mat-raised-button
                color="primary"
                [disabled]="form.invalid || loading"
                class="login-btn"
              >
                {{ loading ? "Connexion en cours..." : "Se connecter" }}
              </button>
            </div>

            <div class="switch-link">
              Pas encore de compte ? <a routerLink="/register">Créer un compte</a>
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
        margin-bottom: 28px;
      }

      .brand-icon {
        width: 52px;
        height: 52px;
        border-radius: 16px;
        background: linear-gradient(135deg, #6366f1, #3b82f6);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 14px;
        box-shadow: 0 0 20px rgba(99, 102, 241, 0.4);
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

      .login-btn {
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
export class LoginComponent {
  form: FormGroup;
  loading = false;
  error = "";
  hidePassword = true;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router
  ) {
    this.form = this.fb.group({
      email: ["", [Validators.required, Validators.email]],
      password: ["", Validators.required],
    });

    if (this.auth.isAuthenticated()) {
      this.router.navigateByUrl(this.auth.isOnboarded() ? "/chat" : "/onboarding");
    }
  }

  async login(): Promise<void> {
    if (this.form.invalid) return;
    this.loading = true;
    this.error = "";

    const credentials: AuthCredentials = {
      email: this.form.value.email,
      password: this.form.value.password,
    };

    this.auth.login(credentials).subscribe({
      next: () => {
        this.router.navigateByUrl("/onboarding");
      },
      error: (err: any) => {
        this.loading = false;
        this.error =
          err?.error?.message || "Email ou mot de passe invalide";
      },
    });
  }
}
