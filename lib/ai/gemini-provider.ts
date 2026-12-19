import "server-only";
import type { AIProvider } from "./ai-provider";

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  readonly model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  isConfigured() {
    return Boolean(process.env.GEMINI_API_KEY);
  }
  async generateJSON(system: string, prompt: string) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
        }),
      },
    );
    if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = await res.json();
    const text = json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    if (!text) throw new Error("Gemini returned an empty response");
    return text;
  }
}
