/**
 * Conversation Orchestrator.
 * Coordinates the workflow between the user, Financial Assistant Agent,
 * Financial Engine, and Financial Evaluation Agent.
 */

import { ChatRequest, ChatResponse } from "../shared/types";
import { FinancialAssistantAgent } from "../agents/financial-assistant.agent";
import { MemoryService } from "../services/memory.service";

export class ChatOrchestrator {
  private assistant: FinancialAssistantAgent;

  constructor(memory: MemoryService) {
    this.assistant = new FinancialAssistantAgent(memory);
  }

  /**
   * Process an incoming chat request through the full pipeline.
   */
  async handle(request: ChatRequest): Promise<ChatResponse> {
    // Step 1: The assistant agent handles intent detection and routing
    const response = await this.assistant.process(request);

    // Step 2: Ensure disclaimer is present
    if (!response.disclaimer) {
      response.disclaimer =
        "Rassa est un outil d'assistance budgétaire, pas un conseil financier professionnel.";
    }

    return response;
  }
}