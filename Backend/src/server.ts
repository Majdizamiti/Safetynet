/**
 * Server entry point.
 */

import "dotenv/config";
import { app } from "./app";
import { getDatabase, closeDatabase } from "./database";

const PORT = process.env.PORT || 3000;

// Initialize database
getDatabase();

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 RASSA Backend running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`💬 Chat endpoint: POST http://localhost:${PORT}/api/chat`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully...");
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  console.log("SIGINT received, shutting down...");
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  closeDatabase();
  process.exit(1);
});
