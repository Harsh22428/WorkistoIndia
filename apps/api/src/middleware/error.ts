import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public meta?: any) {
    super(message);
  }
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: "validation_error", issues: err.issues });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, meta: err.meta });
  }
  if (process.env.NODE_ENV === "production") {
    console.error("api_unexpected_error", { method: _req.method, base: _req.baseUrl, route: _req.route?.path, code: err?.code });
    return res.status(500).json({ error: "internal_error" });
  }
  console.error(err);
  res.status(500).json({ error: "internal_error", message: err?.message });
}
