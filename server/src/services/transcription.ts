import { config } from "../config";
import { generateGeminiText } from "./gemini";

export interface TranscriptionResult {
  transcript: string;
  provider: "gemini" | "fallback";
}

export const transcriptionService = {
  async transcribe(audio: Buffer, mimeType: string): Promise<TranscriptionResult> {
    if (!config.geminiApiKey) return { transcript: "", provider: "fallback" };

    const transcript = await generateGeminiText(config.geminiTranscriptionModel, [
      {
        type: "audio",
        data: audio.toString("base64"),
        mime_type: mimeType.split(";")[0]
      }
    ]);
    return { transcript, provider: "gemini" };
  }
};
