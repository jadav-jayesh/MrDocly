import "./config/load-env.js"; // must run before anything reads process.env
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { logger } from "./utils/logger.js";

async function main() {
  await connectDatabase();

  const server = createApp().listen(env.port, () => {
    logger.info(`MediConect landing API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      logger.error(`Port ${env.port} is already in use. Set PORT to a free port and retry.`);
      process.exit(1);
    }
    throw error;
  });

  // Finish in-flight requests before dropping the Mongo connection, so a
  // deploy or a Ctrl+C never truncates a lead submission mid-write.
  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received — shutting down.`);

    const forceExit = setTimeout(() => {
      logger.error("Graceful shutdown timed out after 10s — forcing exit.");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async () => {
      await disconnectDatabase();
      logger.info("Shutdown complete.");
      process.exit(0);
    });
  };

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => void shutdown(signal));
  }
}

main().catch((error) => {
  logger.error("Fatal startup error:", error);
  process.exit(1);
});
