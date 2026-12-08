import { Component, OnInit, signal, ViewChild, ElementRef, AfterViewChecked } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatCardModule } from "@angular/material/card";
import { ChatService, ChatRequest, ChatResponse, Message } from "../../core/services/chat";

export interface SavedDataRow {
  label: string;
  value: string;
  highlight?: boolean;
  negative?: boolean;
}

@Component({
  selector: "app-chat",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
  ],
  template: `
    <div class="chat-page">
      <div class="chat-header-bar">
        <div class="header-info">
          <div class="avatar-glow">
            <mat-icon>auto_awesome</mat-icon>
          </div>
          <div>
            <h2>RASSA Assistant</h2>
            <div class="status-online">
              <span class="dot"></span> Agent IA de Santé Financière (TND)
            </div>
          </div>
        </div>
        <a mat-button routerLink="/dashboard" class="dash-link">
          <mat-icon>dashboard</mat-icon> Tableau de bord
        </a>
      </div>

      <div class="chat-messages" #messageContainer>
        <div *ngFor="let msg of messages()" class="message-wrapper" [class.user]="msg.role === 'user'">
          <div class="msg-avatar" *ngIf="msg.role === 'assistant'">
            <mat-icon>smart_toy</mat-icon>
          </div>

          <div class="message-bubble" [class.user]="msg.role === 'user'">
            <div class="message-content">{{ msg.content }}</div>

            <!-- Structured Result Card -->
            <div class="result-card" *ngIf="msg.role === 'assistant' && decision(msg)">
              <div class="decision-badge" [class]="decision(msg)!.toLowerCase().replace('_', '-')">
                <mat-icon class="dec-icon">{{ getDecisionIcon(decision(msg)!) }}</mat-icon>
                <span>{{ decision(msg) }}</span>
              </div>

              <div class="detail-row" *ngIf="msg.data?.condition">
                <span class="lbl">Condition :</span>
                <span class="val">{{ msg.data.condition }}</span>
              </div>
              <div class="detail-row" *ngIf="msg.data?.purchaseAmount">
                <span class="lbl">Montant :</span>
                <span class="val highlight">{{ money(msg.data.purchaseAmount) }} TND</span>
              </div>
              <div class="detail-row" *ngIf="msg.data?.earliestDate">
                <span class="lbl">Date conseillée :</span>
                <span class="val">{{ msg.data.earliestDate }}</span>
              </div>
              <div class="detail-row" *ngIf="msg.data?.newLowestBalance !== undefined">
                <span class="lbl">Nouveau point bas :</span>
                <span class="val" [class.negative]="msg.data.newLowestBalance < 0">{{ money(msg.data.newLowestBalance) }} TND</span>
              </div>
            </div>

            <!-- Saved / collected financial data -->
            <div class="result-card" *ngIf="showSavedData(msg)">
              <div class="detail-row" *ngFor="let row of savedRows(msg)">
                <span class="lbl">{{ row.label }}</span>
                <span class="val" [class.negative]="row.negative">{{ row.value }}</span>
              </div>
            </div>

            <!-- Financial Evaluation Badge -->
            <div class="eval-badge-box" *ngIf="msg.role === 'assistant' && msg.evaluation">
              <span class="risk-badge" [class]="msg.evaluation.riskLevel.toLowerCase()">
                Risque : {{ msg.evaluation.riskLevel }}
              </span>
              <span class="health-badge">
                Santé : {{ msg.evaluation.financialHealth }}
              </span>
            </div>

            <div class="disclaimer" *ngIf="msg.role === 'assistant' && disclaimer(msg)">
              {{ disclaimer(msg) }}
            </div>

            <div class="message-time">{{ msg.timestamp | date: "HH:mm" }}</div>
          </div>
        </div>

        <div class="typing-indicator" *ngIf="loading">
          <div class="msg-avatar"><mat-icon>smart_toy</mat-icon></div>
          <div class="typing-bubble">
            <span class="dot-bounce"></span>
            <span class="dot-bounce"></span>
            <span class="dot-bounce"></span>
          </div>
        </div>
      </div>

      <div class="chat-input-wrapper">
        <div class="input-card">
          <input
            type="text"
            [(ngModel)]="newMessage"
            (keydown.enter)="sendMessage()"
            placeholder="Posez une question... ex: Puis-je me permettre un achat de 1200 TND ?"
            [disabled]="loading"
          />
          <button
            mat-icon-button
            class="send-btn"
            (click)="sendMessage()"
            [disabled]="!newMessage.trim() || loading"
          >
            <mat-icon>send</mat-icon>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .chat-page {
        display: flex;
        flex-direction: column;
        height: calc(100vh - 64px);
        max-width: 960px;
        margin: 0 auto;
        padding: 16px 24px;
      }

      .chat-header-bar {
        padding: 16px 20px;
        background: rgba(17, 24, 39, 0.7);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 16px;
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .dash-link {
        color: #a5b4fc !important;
        white-space: nowrap;
      }

      .header-info {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .avatar-glow {
        width: 42px;
        height: 42px;
        border-radius: 12px;
        background: linear-gradient(135deg, #6366f1, #3b82f6);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 0 16px rgba(99, 102, 241, 0.4);
      }

      .avatar-glow mat-icon {
        color: white;
        font-size: 24px;
      }

      .header-info h2 {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 700;
        color: #f8fafc;
      }

      .status-online {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.8rem;
        color: #94a3b8;
        margin-top: 2px;
      }

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #10b981;
        box-shadow: 0 0 8px #10b981;
      }

      .chat-messages {
        flex: 1;
        overflow-y: auto;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .message-wrapper {
        display: flex;
        gap: 12px;
        max-width: 82%;
        animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .message-wrapper.user {
        align-self: flex-end;
        flex-direction: row-reverse;
      }

      .msg-avatar {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: rgba(99, 102, 241, 0.2);
        border: 1px solid rgba(99, 102, 241, 0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #818cf8;
        flex-shrink: 0;
      }

      .message-bubble {
        padding: 14px 18px;
        border-radius: 16px;
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #f1f5f9;
        box-shadow: 0 4px 12px rgba(0,0,0,0.25);
      }

      .message-bubble.user {
        background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
        border: none;
        color: #ffffff;
        box-shadow: 0 4px 16px rgba(79, 70, 229, 0.35);
      }

      .message-content {
        font-size: 0.95rem;
        line-height: 1.55;
        white-space: pre-wrap;
      }

      .result-card {
        margin-top: 12px;
        padding: 12px 14px;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.7);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .decision-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-weight: 700;
        font-size: 0.9rem;
        padding: 4px 12px;
        border-radius: 20px;
        margin-bottom: 8px;
      }

      .decision-badge.yes { background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); }
      .decision-badge.no { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
      .decision-badge.yes-if { background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); }

      .dec-icon { font-size: 18px; width: 18px; height: 18px; }

      .detail-row {
        display: flex;
        gap: 8px;
        font-size: 0.85rem;
        margin-top: 4px;
      }

      .detail-row .lbl { color: #94a3b8; }
      .detail-row .val { color: #f8fafc; font-weight: 500; }
      .detail-row .val.highlight { color: #38bdf8; font-weight: 700; }

      .eval-badge-box {
        display: flex;
        gap: 8px;
        margin-top: 10px;
      }

      .risk-badge, .health-badge {
        font-size: 0.75rem;
        font-weight: 600;
        padding: 3px 10px;
        border-radius: 12px;
      }

      .risk-badge.low { background: rgba(16, 185, 129, 0.15); color: #34d399; }
      .risk-badge.moderate { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
      .risk-badge.high { background: rgba(239, 68, 68, 0.15); color: #f87171; }
      .health-badge { background: rgba(168, 85, 247, 0.15); color: #c084fc; }

      .disclaimer {
        margin-top: 8px;
        font-size: 0.725rem;
        color: #64748b;
        font-style: italic;
      }

      .message-time {
        font-size: 0.7rem;
        opacity: 0.6;
        margin-top: 6px;
        text-align: right;
      }

      .typing-indicator {
        display: flex;
        gap: 12px;
        align-items: center;
      }

      .typing-bubble {
        display: flex;
        gap: 5px;
        padding: 12px 18px;
        border-radius: 16px;
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .dot-bounce {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #818cf8;
        animation: bounce 1.4s infinite ease-in-out both;
      }

      .dot-bounce:nth-child(1) { animation-delay: -0.32s; }
      .dot-bounce:nth-child(2) { animation-delay: -0.16s; }

      @keyframes bounce {
        0%, 80%, 100% { transform: scale(0); }
        40% { transform: scale(1.0); }
      }

      .chat-input-wrapper {
        padding: 16px 0 8px;
      }

      .input-card {
        display: flex;
        align-items: center;
        background: rgba(17, 24, 39, 0.85);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 24px;
        padding: 6px 8px 6px 20px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
        transition: border-color 0.2s, box-shadow 0.2s;
      }

      .input-card:focus-within {
        border-color: #6366f1;
        box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25);
      }

      .input-card input {
        flex: 1;
        background: transparent;
        border: none;
        outline: none;
        color: #f8fafc;
        font-family: 'Inter', sans-serif;
        font-size: 0.95rem;
      }

      .input-card input::placeholder {
        color: #64748b;
      }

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
export class ChatComponent implements OnInit, AfterViewChecked {
  @ViewChild("messageContainer") private messageContainer!: ElementRef;

  messages = signal<Message[]>([]);
  newMessage = "";
  loading = false;

  constructor(private chatService: ChatService) {}

  ngOnInit(): void {
    const saved = this.chatService.getHistory();
    if (saved.length) {
      this.messages.set(saved);
    } else {
      this.messages.set([
        {
          id: "welcome",
          role: "assistant",
          content: "Bonjour ! Je suis RASSA, votre assistant financier intelligent. Posez-moi une question sur votre budget, une dépense ou un achat à venir !",
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    try {
      this.messageContainer.nativeElement.scrollTop =
        this.messageContainer.nativeElement.scrollHeight;
    } catch (err) {}
  }

  sendMessage(): void {
    if (!this.newMessage.trim() || this.loading) return;

    const text = this.newMessage;
    this.messages.update((msgs) => [...msgs, this.makeMessage("user", text)]);
    this.newMessage = "";
    this.loading = true;

    const request: ChatRequest = { message: text, locale: "fr" };

    this.chatService.sendMessage(request).subscribe({
      next: (res: ChatResponse) => {
        this.messages.update((msgs) => [
          ...msgs,
          {
            id: `${Date.now()}-assistant`,
            role: "assistant",
            content: res.reply || res.response,
            timestamp: res.timestamp,
            responseType: res.responseType,
            intent: res.intent,
            data: res.data,
            evaluation: res.evaluation,
          } as Message,
        ]);
        this.loading = false;
        this.chatService.setHistory(this.messages());
      },
      error: (err: any) => {
        this.loading = false;
        this.messages.update((msgs) => [
          ...msgs,
          {
            id: `${Date.now()}-error`,
            role: "assistant",
            content: err?.error?.message || "Désolé, une erreur est survenue. Veuillez réessayer.",
            timestamp: new Date().toISOString(),
          } as Message,
        ]);
      },
    });
  }

  decision(msg: Message): string | null {
    return msg.data?.decision ?? null;
  }

  getDecisionIcon(dec: string): string {
    if (dec.includes("YES") && !dec.includes("IF")) return "check_circle";
    if (dec.includes("NO")) return "cancel";
    return "warning";
  }

  disclaimer(msg: Message): string {
    return msg.responseType === "evaluation" || msg.intent === "AFFORDABILITY"
      ? "Rassa est un outil d'assistance budgétaire, pas un conseil financier professionnel."
      : "";
  }

  money(value: number): string {
    return (value / 1000).toFixed(3);
  }

  /** Structured financial data returned by the backend for this chat response. */
  savedData(msg: Message): any {
    return msg.data ?? null;
  }

  /** True when the assistant response carries saved / collected financial data to display. */
  showSavedData(msg: Message): boolean {
    return (
      msg.role === "assistant" &&
      !this.decision(msg) &&
      !!this.savedData(msg) &&
      this.savedRows(msg).length > 0
    );
  }

  /** Build readable saved-data rows out of the structured payload returned by the backend. */
  savedRows(msg: Message): SavedDataRow[] {
    const data: any = this.savedData(msg);
    if (!data) return [];

    // Decision payloads are already rendered through the decision card.
    if (data.decision) return [];

    const rows: SavedDataRow[] = [];

    if (data.expense) {
      rows.push({ label: "Dépense enregistrée", value: `${this.money(data.expense.amount)} TND`, highlight: true });
      if (data.expense.category) rows.push({ label: "Catégorie", value: String(data.expense.category) });
      if (data.expense.isEssential) rows.push({ label: "Dépense essentielle", value: "Oui" });
      if (data.dashboard) this.pushDashboardRows(rows, data.dashboard);
      return rows;
    }

    if (data.income) {
      rows.push({ label: "Revenu enregistré", value: `${this.money(data.income.amount)} TND`, highlight: true });
      if (data.income.label) rows.push({ label: "Libellé", value: String(data.income.label) });
      if (data.dashboard) this.pushDashboardRows(rows, data.dashboard);
      return rows;
    }

    if (data.currentBalance !== undefined) {
      this.pushDashboardRows(rows, data);
      return rows;
    }

    if (data.availableSavings !== undefined || data.weeksOfSurvival !== undefined) {
      rows.push({ label: "Épargne disponible", value: `${this.money(data.availableSavings ?? 0)} TND` });
      rows.push({ label: "Dépenses essentielles / mois", value: `${this.money(data.essentialExpensesMonthly ?? 0)} TND` });
      rows.push({ label: "Semaines de survie", value: String(data.weeksOfSurvival ?? "—") });
      rows.push({ label: "Fonds d'urgence cible", value: `${this.money(data.emergencyFundTarget ?? 0)} TND` });
      rows.push({ label: "À économiser", value: `${this.money(data.amountToSave ?? 0)} TND` });
      return rows;
    }

    if (data.planAfter || data.impactOnLowestBalance !== undefined) {
      const lowestAfter = data.planAfter?.lowestBalance ?? 0;
      rows.push({ label: "Solde le plus bas après le stress", value: `${this.money(lowestAfter)} TND`, negative: lowestAfter < 0 });
      rows.push({ label: "Impact sur le point bas", value: `${this.money(data.impactOnLowestBalance ?? 0)} TND`, negative: Number(data.impactOnLowestBalance ?? 0) < 0 });
      return rows;
    }

    if (data.nextField) {
      rows.push({ label: "Étape onboarding", value: `${data.onboardingStep ?? 0} / ${data.onboardingTotal ?? 0}` });
      rows.push({ label: "Question suivante", value: String(data.nextField) });
      if (Array.isArray(data.missingFields) && data.missingFields.length) {
        rows.push({ label: "Champs manquants", value: String(data.missingFields.join(", ")) });
      }
      return rows;
    }

    return [];
  }

  private pushDashboardRows(rows: SavedDataRow[], dashboard: any): void {
    if (dashboard?.currentBalance !== undefined) {
      rows.push({ label: "Solde actuel", value: `${this.money(dashboard.currentBalance)} TND`, highlight: true });
    }
    if (dashboard?.monthlyIncome) {
      rows.push({ label: "Revenu mensuel", value: `${this.money(dashboard.monthlyIncome)} TND` });
    }
    if (dashboard?.lowestBalance !== undefined) {
      rows.push({ label: "Point bas projeté", value: `${this.money(dashboard.lowestBalance)} TND`, negative: Number(dashboard.lowestBalance) < 0 });
    }
    if (dashboard?.lowestBalanceDate) rows.push({ label: "Date du point bas", value: String(dashboard.lowestBalanceDate) });
    if (dashboard?.redDay) rows.push({ label: "Premier jour rouge", value: String(dashboard.redDay) });
    if (dashboard?.survivalWeeks) rows.push({ label: "Semaines de survie", value: String(dashboard.survivalWeeks) });
    if (dashboard?.emergencyFundTarget) rows.push({ label: "Cible fonds d'urgence", value: `${this.money(dashboard.emergencyFundTarget)} TND` });
    if (Array.isArray(dashboard?.alerts)) {
      for (const alert of dashboard.alerts) rows.push({ label: "Alerte", value: String(alert) });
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
