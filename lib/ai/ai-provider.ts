import "server-only";
import { GeminiProvider } from "./gemini-provider";
import { GroqProvider } from "./groq-provider";
import { OpenAIProvider } from "./openai-provider";

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  /** Returns raw JSON text produced by the model. */
  generateJSON(system: string, prompt: string): Promise<string>;
}

export function getProvider(): AIProvider {
  const name = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();
  switch (name) {
    case "groq":
      return new GroqProvider();
    case "openai":
      return new OpenAIProvider();
    default:
      return new GeminiProvider();
  }
}

export async function withTimeout<T>(p: Promise<T>, ms = 20000): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<T>((_, rej) => {
      t = setTimeout(() => rej(new Error(`AI request timed out after ${ms / 1000}s`)), ms);
    }),
  ]).finally(() => clearTimeout(t));
}
