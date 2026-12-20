import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/contextcontacts",
  jwtSecret: process.env.JWT_SECRET ?? "development-only-change-me",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiTranscriptionModel: process.env.GEMINI_TRANSCRIPTION_MODEL ?? "gemini-transcribe-1",
  geminiExtractionModel: process.env.GEMINI_EXTRACTION_MODEL ?? "gemini-3.5-flash-lite",
  vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:admin@localhost",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
  smtpHost: process.env.SMTP_HOST,
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpUser: process.env.SMTP_USER,
  smtpPass: process.env.SMTP_PASS,
  smtpFrom: process.env.SMTP_FROM
};
