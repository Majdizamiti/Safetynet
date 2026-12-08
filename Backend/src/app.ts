/**
 * Express application setup.
 */

import "dotenv/config";
import express from "express";
import cors from "cors";
import { chatRouter } from "./api/chat/chat.routes";
import { errorHandler } from "./api/chat/chat.controller";

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "rassa-backend", version: "1.0.0-mvp" });
});

// API routes
app.use("/api/chat", chatRouter);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, error: "NOT_FOUND", message: "Route non trouvée" });
});

// Error handler (must be last)
app.use(errorHandler);

export { app };
