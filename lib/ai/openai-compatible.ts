import "server-only";

/** Shared call for OpenAI-compatible chat completion APIs (OpenAI, Groq). */
export async function chatJSON(opts: {
  url: string;
  apiKey: string;
  model: string;
  system: string;
  prompt: string;
  label: string;
}) {
  const res = await fetch(opts.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${opts.label} API error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${opts.label} returned an empty response`);
  return text as string;
}
