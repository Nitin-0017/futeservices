import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { disconnectPrisma, prisma } from "./config/prisma.js";
import { logger } from "./utils/logger.js";

async function startServer() {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  logger.info("database_connected", {
    storageDriver: env.STORAGE_DRIVER,
    groqConfigured: Boolean(env.GROQ_API_KEY),
    groqModel: env.GROQ_MODEL,
  });

  const app = createApp();
  const server = app.listen(env.PORT, env.host, () => {
    logger.info("server_started", {
      host: env.host,
      port: env.PORT,
      environment: env.NODE_ENV,
      cookieSecure: env.cookieSecure,
      trustProxy: env.trustProxy,
    });
  });

  const shutdown = (signal: string) => {
    logger.info("shutdown_initiated", { signal });
    server.close(async () => {
      try {
        await disconnectPrisma();
        logger.info("shutdown_complete");
        process.exit(0);
      } catch (err) {
        logger.error("shutdown_error", {
          errorMessage: err instanceof Error ? err.message : String(err),
        });
        process.exit(1);
      }
    });

    // Force exit if connections hang past 10 seconds
    setTimeout(() => {
      logger.error("shutdown_timeout");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch(async (err) => {
  logger.error("server_start_failed", {
    errorMessage: err instanceof Error ? err.message : String(err),
  });
  await disconnectPrisma().catch(() => {});
  process.exit(1);
});
