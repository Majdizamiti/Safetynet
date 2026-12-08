import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { MatCardModule } from "@angular/material/card";
import { MatInputModule } from "@angular/material/input";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { AuthService } from "../../core/services/auth.service";
import { ChatService, ChatRequest, ChatResponse, Message } from "../../core/services/chat";

const PROFILE_MESSAGES: Record<string, string> = {
  young_single_employee: "Jeune Salarié Célibataire",
  couple_with_kids: "Famille avec Enfants",
  retired_father: "Retraité",
};

@Component({
  selector: "app-onboarding",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatInputModule,
    MatFormFieldModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="onboarding-page animate-slide-up">
      <mat-card class="onboarding-card">
        <div class="card-header">
          <div class="header-title-box">
            <div class="step-icon"><mat-icon>psychology</mat-icon></div>
            <div>
              <h2>Configuration de votre Profil Financier</h2>
              <p>Rassa vous pose quelques questions progressives pour ajuster votre plan</p>
            </div>
          </div>
          <button mat-button class="skip-btn" (click)="skip()">Ignorer pour l'instant</button>
        </div>

        <mat-progress-bar mode="determinate" [value]="progress" class="step-progress"></mat-progress-bar>

        <mat-card-content class="chat-content">
          <div class="messages-list">
            <div *ngFor="let msg of messages" class="msg-item" [class.user]="msg.role === 'user'">
              <div class="msg-avatar" *ngIf="msg.role === 'assistant'">
                <mat-icon>smart_toy</mat-icon>
              </div>
              <div class="msg-bubble" [class.user]="msg.role === 'user'">
                {{ msg.content }}
                <span class="msg-time">{{ msg.timestamp | date: "HH:mm" }}</span>
              </div>
            </div>

            <div *ngIf="loading" class="typing-box">
              <mat-icon class="pulse-icon">auto_awesome</mat-icon> Rassa prépare la question...
            </div>
          </div>
        </mat-card-content>

        <div class="card-footer">
          <div class="input-row">
            <input
              type="text"
              [(ngModel)]="answer"
              (keydown.enter)="send()"
              [disabled]="loading"
              placeholder="Saisissez votre réponse... ex: 1800 TND"
            />
            <button
              mat-icon-button
              class="send-btn"
              (click)="send()"
              [disabled]="!answer.trim() || loading"
            >
              <mat-icon>send</mat-icon>
            </button>
          </div>
        </div>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .onboarding-page {
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 32px 24px;
        min-height: calc(100vh - 64px);
      }

      .onboarding-card {
        width: 100%;
        max-width: 860px;
        display: flex;
        flex-direction: column;
        border: 1px solid rgba(255, 255, 255, 0.1) !important;
        background: rgba(17, 24, 39, 0.8) !important;
        backdrop-filter: blur(20px);
        padding: 0 !important;
        overflow: hidden;
      }

      .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 20px 24px;
        background: rgba(255, 255, 255, 0.02);
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      }

      .header-title-box {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .step-icon {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: linear-gradient(135deg, #6366f1, #3b82f6);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .step-icon mat-icon { font-size: 24px; width: 24px; height: 24px; }

      .header-title-box h2 {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 700;
        color: #f8fafc;
      }

      .header-title-box p {
        margin: 2px 0 0;
        font-size: 0.85rem;
        color: #94a3b8;
      }

      .skip-btn {
        color: #94a3b8 !important;
      }

      .step-progress {
        height: 4px !important;
        background-color: rgba(255, 255, 255, 0.05) !important;
      }

      .chat-content {
        flex: 1;
        overflow-y: auto;
        min-height: 380px;
        max-height: 52vh;
        padding: 24px !important;
      }

      .messages-list {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .msg-item {
        display: flex;
        gap: 12px;
        max-width: 80%;
      }

      .msg-item.user {
        align-self: flex-end;
        flex-direction: row-reverse;
      }

      .msg-avatar {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: rgba(99, 102, 241, 0.2);
        color: #818cf8;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .msg-bubble {
        padding: 14px 18px;
        border-radius: 16px;
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #f1f5f9;
        line-height: 1.5;
        white-space: pre-wrap;
        font-size: 0.95rem;
        position: relative;
      }

      .msg-item.user .msg-bubble {
        background: linear-gradient(135deg, #4f46e5, #3b82f6);
        border: none;
        color: white;
      }

      .msg-time {
        display: block;
        font-size: 0.7rem;
        opacity: 0.6;
        margin-top: 6px;
        text-align: right;
      }

      .typing-box {
        display: flex;
        align-items: center;
        gap: 8px;
        color: #818cf8;
        font-size: 0.875rem;
        padding: 8px 12px;
      }

      .pulse-icon { animation: pulseGlow 1.5s infinite ease-in-out; }

      .card-footer {
        padding: 16px 24px 24px;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        background: rgba(15, 23, 42, 0.5);
      }

      .input-row {
        display: flex;
        align-items: center;
        background: rgba(17, 24, 39, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 24px;
        padding: 6px 8px 6px 20px;
      }

      .input-row input {
        flex: 1;
        background: transparent;
        border: none;
        outline: none;
        color: #f8fafc;
        font-family: 'Inter', sans-serif;
        font-size: 0.95rem;
      }

      .input-row input::placeholder { color: #64748b; }

      .send-btn {
        background: linear-gradient(135deg, #6366f1, #3b82f6) !important;
        color: white !important;
        border-radius: 50% !important;
      }

      .send-btn:disabled {
        background: rgba(255, 255, 255, 0.05) !important;
        color: #64748b !important;
      }
    `,
  ],
})
export class OnboardingComponent implements OnInit {
  messages: Message[] = [];
  answer = "";
  loading = false;
  progress = 0;

  constructor(
    private chat: ChatService,
    private auth: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const selected = this.auth.getSelectedProfile();
    const firstMessage = selected ? PROFILE_MESSAGES[selected] ?? selected : "";
    if (firstMessage) {
      this.messages.push(this.makeMessage("user", firstMessage));
    }
    this.ask(firstMessage, true);
  }

  send(): void {
    const text = this.answer.trim();
    if (!text || this.loading) return;
    this.messages.push(this.makeMessage("user", text));
    this.answer = "";
    this.ask(text, false);
  }

  skip(): void {
    this.auth.setOnboarded(true);
    this.router.navigateByUrl("/chat");
  }

  private ask(message: string, isFirst: boolean): void {
    this.loading = true;
    const request: ChatRequest = {
      message: message,
      intent: "ONBOARDING",
      locale: "fr",
    };

    this.chat.sendMessage(request).subscribe({
      next: (res: ChatResponse) => this.handleResponse(res, isFirst),
      error: (err: any) => {
        this.loading = false;
        const text =
          err?.error?.message || "Désolé, une erreur est survenue. Veuillez réessayer.";
        this.messages.push(this.makeMessage("assistant", text));
      },
    });
  }

  private handleResponse(res: ChatResponse, isFirst: boolean): void {
    this.loading = false;
    this.messages.push(this.makeMessage("assistant", res.response));

    const step = Number(res.data?.onboardingStep ?? 0);
    const total = Number(res.data?.onboardingTotal ?? 6);
    this.progress = total ? Math.round((step / total) * 100) : 0;

    if (res.profileStatus === "COMPLETE") {
      this.auth.setOnboarded(true);
      this.auth.setState("profile", {
        type: res.data?.profileType ?? this.auth.getSelectedProfile(),
        label: this.auth.getSelectedProfile(),
      });
    }
  }

  private makeMessage(role: "user" | "assistant", content: string): Message {
    return {
      id: `${Date.now()}-${Math.random()}`,
      role,
      content,
      timestamp: new Date().toISOString(),
    };
  }
}
