import { createDatabase } from "./index.js";
import { ALL_TABLE_NAMES } from "./bootstrap.js";

async function main(): Promise<void> {
  const client = await createDatabase({ autoBootstrap: true });
  try {
    console.log(
      `[vitrina/db] Схема БД успешно применена (${ALL_TABLE_NAMES.length} таблиц) -> ${client.driver} (${client.target})`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err: unknown) => {
  console.error("[vitrina/db] Ошибка применения схемы БД:", err);
  process.exitCode = 1;
});
