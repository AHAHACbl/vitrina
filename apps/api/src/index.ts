import { closeDatabase, getDatabaseClient } from "@vitrina/db";
import { buildApp } from "./app.js";
import { getEnv } from "./lib/env.js";
import { startBackgroundScheduler } from "./worker.js";

async function start(): Promise<void> {
  const config = getEnv();
  const dbClient = await getDatabaseClient();
  const app = await buildApp();
  const scheduler = startBackgroundScheduler();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    app.log.info(`Получен сигнал ${signal}, выполняется корректная остановка API...`);
    scheduler.stop();
    try {
      await app.close();
    } catch (err) {
      app.log.error(err, "Ошибка при закрытии HTTP-сервера");
    }
    try {
      await closeDatabase();
    } catch (err) {
      app.log.error(err, "Ошибка при закрытии соединения с БД");
    }
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  await app.listen({
    host: config.apiHost,
    port: config.apiPort,
  });

  app.log.info(
    `Витрина API запущен на http://${config.apiHost}:${config.apiPort} (БД: ${dbClient.driver} -> ${dbClient.target}, Swagger: /api/docs)`,
  );
}

if (process.env["VITRINA_SKIP_LISTEN"] !== "1") {
  start().catch((err: unknown) => {
    console.error("Критическая ошибка запуска Витрина API:", err);
    process.exitCode = 1;
  });
}

export { buildApp };
