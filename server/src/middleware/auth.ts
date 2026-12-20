import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { User } from "../models/User";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "AUTH_REQUIRED", message: "Authentication required" } });
  }
  try {
    const payload = jwt.verify(authorization.slice(7), config.jwtSecret) as jwt.JwtPayload;
    if (typeof payload.sub !== "string") throw new Error("Invalid token");
    const user = await User.findById(payload.sub).select("_id");
    if (!user) return res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid authentication token" } });
    req.userId = user.id;
    next();
  } catch {
    return res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid authentication token" } });
  }
}
