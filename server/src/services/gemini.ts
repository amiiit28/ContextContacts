import { config } from "../config";

type GeminiInputPart =
  | { type: "text"; text: string }
  | { type: "audio"; data: string; mime_type: string };

interface GeminiResponse {
  outputs?: Array<{ type?: string; text?: string }>;
  error?: { message?: string };
}

export async function generateGeminiText(
  model: string,
  input: GeminiInputPart[],
  responseFormat?: Record<string, unknown>
): Promise<string> {
  if (!config.geminiApiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": config.geminiApiKey,
      "Api-Revision": "2026-05-20"
    },
    body: JSON.stringify({
      model,
      input,
      ...(responseFormat ? { response_format: responseFormat } : {})
    })
  });
  const body = await response.json() as GeminiResponse;
  if (!response.ok) {
    throw new Error(`Gemini API request failed (${response.status}): ${body.error?.message ?? "Unknown provider error"}`);
  }

  const text = body.outputs?.filter((output) => output.type === "text")
    .map((output) => output.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new Error("Gemini returned an empty text response");
  }
  return text;
}
