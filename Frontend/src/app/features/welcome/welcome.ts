import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { HttpClient, HttpClientModule } from "@angular/common/http";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";

@Component({
  selector: "app-welcome",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    HttpClientModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <div class="welcome-page animate-slide-up">
      <div class="hero">
        <div class="brand-pill">
          <mat-icon class="brand-icon">auto_awesome</mat-icon>
          <span>RASSA FINANCIAL AI</span>
        </div>
        <h1>Your financial health, clearly understood.</h1>
        <p class="lead">
          Start your personalized AI-powered financial assessment and chat assistant.
        </p>
      </div>

      <div class="actions-group">
        <button
          mat-raised-button
          color="primary"
          class="cta-btn"
          (click)="startChat()"
        >
          Start with Rassa
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .welcome-page {
        min-height: 100vh;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 48px 24px;
        background: radial-gradient(circle at 50% 20%, rgba(99, 102, 241, 0.15) 0%, rgba(11, 15, 25, 0.95) 70%);
      }

      .hero {
        text-align: center;
        max-width: 720px;
        margin-bottom: 32px;
      }

      .brand-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 6px 16px;
        border-radius: 20px;
        background: rgba(99, 102, 241, 0.12);
        border: 1px solid rgba(99, 102, 241, 0.3);
        color: #a5b4fc;
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        margin-bottom: 16px;
      }

      .brand-icon { font-size: 18px; width: 18px; height: 18px; }

      .hero h1 {
        margin: 0 0 12px;
        font-size: 2.5rem;
        font-weight: 800;
        color: #f8fafc;
        line-height: 1.25;
        letter-spacing: -0.02em;
      }

      .lead {
        margin: 0;
        font-size: 1.05rem;
        color: #94a3b8;
        line-height: 1.5;
      }

      .actions-group {
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-top: 24px;
      }

      .cta-btn {
        min-width: 280px;
        padding: 14px 32px !important;
        font-size: 1.05rem !important;
        background: linear-gradient(135deg, #6366f1, #3b82f6) !important;
        color: white !important;
        border-radius: 28px !important;
        box-shadow: 0 8px 24px rgba(99, 102, 241, 0.35);
      }
    `,
  ],
})
export class WelcomeComponent implements OnInit {
  userId = "foyer_" + Math.random().toString(36).substring(2, 8);

  constructor(private router: Router, private http: HttpClient) {}

  ngOnInit(): void {}

  startChat(): void {
    // Fetch the first onboarding question without consuming it as an answer.
    // Sending "Bonjour" here would be parsed as the answer to question #1 and
    // silently skip profile type + salary, so use an explicit empty-message intent.
    const chatPayload = {
      userId: this.userId,
      message: "",
      intent: "ONBOARDING",
      locale: "fr",
    };

    this.http.post<any>("/api/chat", chatPayload).subscribe({
      next: (res: any) => {
        localStorage.setItem("rassa_userId", this.userId);
        // Seed chat history with the question so the chat page opens on it.
        const history = [
          {
            id: "onboarding-start",
            role: "assistant",
            content: res.reply || res.response || "Commençons votre profil financier.",
            timestamp: res.timestamp || new Date().toISOString(),
            responseType: res.responseType,
            intent: res.intent,
            data: res.data,
            evaluation: res.evaluation,
          },
        ];
        localStorage.setItem(
          `rassa_${this.userId}_messages`,
          JSON.stringify(history)
        );
        this.router.navigateByUrl("/chat");
      },
      error: () => {
        localStorage.setItem("rassa_userId", this.userId);
        this.router.navigateByUrl("/chat");
      },
    });
  }
}
