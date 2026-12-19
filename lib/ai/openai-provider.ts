import "server-only";
import type { AIProvider } from "./ai-provider";
import { chatJSON } from "./openai-compatible";

export class OpenAIProvider implements AIProvider {
  readonly name = "openai";
  readonly model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  isConfigured() {
    return Boolean(process.env.OPENAI_API_KEY);
  }
  generateJSON(system: string, prompt: string) {
    return chatJSON({
      url: "https://api.openai.com/v1/chat/completions",
      apiKey: process.env.OPENAI_API_KEY!,
      model: this.model,
      system,
      prompt,
      label: "OpenAI",
    });
  }
}
