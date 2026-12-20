import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth";
import contactRoutes from "./routes/contacts";
import voiceRoutes from "./routes/voice";
import followupRoutes from "./routes/followups";
import pushRoutes from "./routes/push";
import { errorHandler } from "./middleware/errors";
import { config } from "./config";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: "100kb" }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/contacts", voiceRoutes);
app.use("/api/followups", followupRoutes);
app.use("/api/push", pushRoutes);
app.use((_req, res) => res.status(404).json({ message: "Not found" }));
app.use(errorHandler);

export default app;
