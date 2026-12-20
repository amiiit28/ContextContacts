# ContextContacts

ContextContacts is a mobile-first MERN personal CRM for remembering how you met people, what you promised, and follow-ups.

## Prerequisites

- Node.js 20+
- MongoDB local or MongoDB Atlas

## Setup

```powershell
npm install
Copy-Item server/.env.example server/.env
```

Set `MONGODB_URI` and `JWT_SECRET`. Start MongoDB, then:

```powershell
npm run seed
npm run dev
```

Client: `http://localhost:5173`  
Server: `http://localhost:4000`

Demo login: `demo@contextcontacts.local` / `password123`.

## Environment

- `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`
- `GEMINI_API_KEY` for speech transcription and context extraction
- `GEMINI_TRANSCRIPTION_MODEL` (default `gemini-transcribe-1`)
- `GEMINI_EXTRACTION_MODEL` (default `gemini-3.5-flash-lite`)
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` for Web Push
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` for email

Without `GEMINI_API_KEY`, the app uses browser voice recognition when available and deterministic keyword extraction. Gemini's free-tier availability and usage limits are subject to Google's terms; free-tier audio may be used to improve Google products.

Free provider options:
- Gemini: create an API key at https://aistudio.google.com/apikey
- MongoDB: create a free Atlas cluster at https://www.mongodb.com/atlas
- SMTP: use a local SMTP or provider such as Brevo/Mailjet
- VAPID: generate keys with `npx web-push generate-vapid-keys`

## Commands

```powershell
npm test --workspaces
npm run build --workspaces
npm run dev
npm run seed
```

The nudge scheduler runs in the server process every five minutes and nudges each follow-up only once.

## Assumptions

- Authentication uses a bearer JWT stored in browser local storage.
- Voice recordings are not stored server-side unless a later storage adapter is configured.
- Browser speech recognition is the fallback; Gemini Transcribe is used when `GEMINI_API_KEY` is configured.
- Push/email delivery activates only when its respective provider settings are configured.