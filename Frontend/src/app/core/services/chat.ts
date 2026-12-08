import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";

export interface ChatRequest {
  userId?: string;
  sessionId?: string;
  message: string;
  intent?: string;
  locale?: "fr" | "ar" | "tn" | "en";
  date?: string;
  contextSnapshot?: {
    includePlan?: boolean;
    includeEvaluation?: boolean;
  };
}

export interface ChatResponse {
  reply: string;
  success: boolean;
  sessionId: string;
  response: string;
  responseType: string;
  intent: string;
  profileStatus: string;
  missingFields: string[];
  assumptions: any[];
  data: any;
  evaluation: any;
  disclaimer: string;
  timestamp: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  responseType?: string;
  intent?: string;
  data?: any;
  evaluation?: any;
}

const API_URL = "/api/chat";

@Injectable({ providedIn: "root" })
export class ChatService {
  private http = inject(HttpClient);

  private get userId(): string {
    return localStorage.getItem("rassa_userId") || "user_default";
  }

  /** Send a message. Identity and session always come from localStorage. */
  sendMessage(request: ChatRequest): Observable<ChatResponse> {
    const body: ChatRequest = {
      ...request,
      userId: this.userId,
      locale: request.locale ?? "fr",
    };

    return this.http.post<ChatResponse>(API_URL, body);
  }

  /** Persisted chat history for the current user. */
  getHistory(): Message[] {
    const raw = localStorage.getItem(`rassa_${this.userId}_messages`);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  setHistory(messages: Message[]): void {
    localStorage.setItem(`rassa_${this.userId}_messages`, JSON.stringify(messages));
  }
}
