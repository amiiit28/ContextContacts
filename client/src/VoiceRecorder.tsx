import { useRef, useState } from "react";
import { api } from "./api";
import { queueVoice } from "./voiceQueue";

export default function VoiceRecorder({ contactId, onResult }: { contactId: string; onResult: (data: any) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recognition = useRef<any>(null);
  const spokenText = useRef("");
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const [speechLanguage, setSpeechLanguage] = useState("system");
  async function start() {
    setError("");
    spokenText.current = "";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      recorder.current = media;
      chunks.current = [];
      media.ondataavailable = (event) => event.data.size && chunks.current.push(event.data);
      media.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        const blob = new Blob(chunks.current, { type: media.mimeType || "audio/webm" });
        const form = new FormData();
        form.append("audio", blob, "voice.webm");
        if (spokenText.current.trim()) form.append("transcript", spokenText.current.trim());
        try {
          const result = await api.voiceNote(contactId, form);
          if (!result.transcript?.trim()) {
            setError("No speech text was captured. Check microphone access and spoken language, or configure GEMINI_API_KEY in server/.env.");
          }
          onResult(result);
        }
        catch (uploadError) {
          const message = uploadError instanceof Error ? uploadError.message : "Upload failed";
          if (!navigator.onLine) {
            void queueVoice(contactId, blob).then(() => setError("Upload queued. It will retry when you reconnect."));
          } else {
            setError(message);
          }
        }
      };
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const speech = new SpeechRecognition();
        speech.continuous = true;
        speech.interimResults = true;
        speech.lang = speechLanguage === "system" ? navigator.language || "en-US" : speechLanguage;
        speech.onresult = (event: any) => {
          const finalParts: string[] = [];
          const interimParts: string[] = [];
          for (let index = 0; index < event.results.length; index++) {
            const result = event.results[index];
            (result.isFinal ? finalParts : interimParts).push(result[0].transcript);
          }
          spokenText.current = finalParts.join(" ").trim() || interimParts.join(" ").trim();
        };
        speech.onerror = (event: any) => {
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            setError("Speech recognition was blocked. Allow microphone access and try again.");
          } else if (event.error === "network") {
            setError("Chrome speech recognition could not connect. Try again or configure server transcription.");
          }
        };
        recognition.current = speech;
        speech.start();
      }
      media.start();
      setRecording(true);
    } catch { setError("Microphone access was unavailable."); }
  }
  async function stop() {
    const activeRecognition = recognition.current;
    if (activeRecognition) {
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 2000);
        activeRecognition.onend = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        try {
          activeRecognition.stop();
        } catch {
          window.clearTimeout(timeout);
          resolve();
        }
      });
      recognition.current = null;
    }
    if (recorder.current?.state === "recording") recorder.current.stop();
    setRecording(false);
  }
  return <section className="card">
    <label className="voice-language">Spoken language
      <select value={speechLanguage} disabled={recording} onChange={(event) => setSpeechLanguage(event.target.value)}>
        <option value="system">Browser default ({navigator.language || "English"})</option>
        <option value="en-IN">English (India)</option>
        <option value="en-US">English (US)</option>
        <option value="hi-IN">Hindi</option>
      </select>
    </label>
    <button className="button primary" onClick={recording ? stop : start}>{recording ? "Stop recording" : "Record context"}</button>
    {error && <p className="error">{error}</p>}
  </section>;
}
