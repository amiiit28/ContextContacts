import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config";
import { requireAuth } from "../middleware/auth";
import { User } from "../models/User";

const router = Router();
const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128)
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

function tokenFor(id: string) {
  return jwt.sign({}, config.jwtSecret, { subject: id, expiresIn: "7d" });
}

router.post("/register", async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const user = await User.create({ name: data.name, passwordHash: data.password, email: data.email.toLowerCase() });
    res.status(201).json({
      token: tokenFor(user.id),
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await user.comparePassword(data.password))) {
      res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" } });
      return;
    }
    res.json({
      token: tokenFor(user.id),
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select("name email");
    if (!user) {
      res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid authentication token" } });
      return;
    }
    res.json({ id: user.id, name: user.name, email: user.email });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (_req, res) => res.json({ ok: true }));

export default router;
