import { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const send = (status: number, code: string, message: string, details?: unknown) =>
    res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
  if (error instanceof ZodError) {
    send(400, "VALIDATION_ERROR", "Invalid request", error.flatten().fieldErrors);
    return;
  }
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    send(400, "VALIDATION_ERROR", "Invalid data");
    return;
  }
  if (error?.code === 11000) {
    send(409, "CONFLICT", "An account with this email already exists");
    return;
  }
  console.error(error);
  send(500, "INTERNAL_ERROR", "Internal server error");
};
