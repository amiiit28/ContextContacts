jest.mock("../src/config", () => ({ config: { geminiApiKey: "test-key" } }));

import { generateGeminiText } from "../src/services/gemini";

describe("Gemini API integration", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends model input with the server-side API key and returns text output", async () => {
    const fetch = jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({
      outputs: [{ type: "text", text: "Transcribed words" }]
    }), { status: 200 }));

    await expect(generateGeminiText("gemini-transcribe-1", [
      { type: "audio", data: "YXVkaW8=", mime_type: "audio/webm" }
    ])).resolves.toBe("Transcribed words");

    expect(fetch).toHaveBeenCalledWith(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "x-goog-api-key": "test-key" }),
        body: JSON.stringify({
          model: "gemini-transcribe-1",
          input: [{ type: "audio", data: "YXVkaW8=", mime_type: "audio/webm" }]
        })
      })
    );
  });

  it("surfaces provider errors instead of hiding them", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({
      error: { message: "Invalid API key" }
    }), { status: 403 }));

    await expect(generateGeminiText("gemini-transcribe-1", [
      { type: "audio", data: "YXVkaW8=", mime_type: "audio/webm" }
    ])).rejects.toThrow("Gemini API request failed (403): Invalid API key");
  });
});
