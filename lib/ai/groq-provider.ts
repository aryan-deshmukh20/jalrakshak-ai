import "server-only";
import type { AIProvider } from "./ai-provider";
import { chatJSON } from "./openai-compatible";

export class GroqProvider implements AIProvider {
  readonly name = "groq";
  readonly model = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";
  isConfigured() {
    return Boolean(process.env.GROQ_API_KEY);
  }
  generateJSON(system: string, prompt: string) {
    return chatJSON({
      url: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: process.env.GROQ_API_KEY!,
      model: this.model,
      system,
      prompt,
      label: "Groq",
    });
  }
}
