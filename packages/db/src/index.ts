import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { ensureDatabaseSchema, type VitrinaDb } from "./bootstrap.js";
import { schema } from "./schema.js";

export * from "./schema.js";
export * from "./bootstrap.js";
export {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";

export type DatabaseDriver = "postgres" | "pglite";

export interface DatabaseClient {
  db: VitrinaDb;
  driver: DatabaseDriver;
  target: string;
  close(): Promise<void>;
}

export interface CreateDatabaseOptions {
  /** Override DATABASE_URL environment variable. */
  databaseUrl?: string;
  /** Automatically ensure all 29 tables & indexes exist (default: true). Does NOT seed demo data. */
  autoBootstrap?: boolean;
}

function findMonorepoRoot(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  let cursor = currentDir;
  for (let depth = 0; depth < 6; depth += 1) {
    if (fs.existsSync(path.join(cursor, "pnpm-workspace.yaml"))) {
      return cursor;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) {
      break;
    }
    cursor = parent;
  }
  return process.cwd();
}

function resolvePgliteDataDir(rawUrl?: string): { dataDir?: string; label: string } {
  const trimmed = rawUrl?.trim() ?? "";

  if (trimmed === "memory://" || trimmed === ":memory:" || trimmed === "pglite://memory") {
    return { dataDir: undefined, label: "pglite://memory" };
  }

  let relativeOrAbs = "./data/pgdata";
  if (trimmed.startsWith("pglite://")) {
    relativeOrAbs = trimmed.slice("pglite://".length) || "./data/pgdata";
  } else if (trimmed.length > 0 && !trimmed.startsWith("postgres")) {
    relativeOrAbs = trimmed;
  }

  const resolved = path.isAbsolute(relativeOrAbs)
    ? relativeOrAbs
    : path.resolve(findMonorepoRoot(), relativeOrAbs);

  fs.mkdirSync(resolved, { recursive: true });
  return { dataDir: resolved, label: `pglite://${resolved}` };
}

/**
 * Creates a Drizzle PostgreSQL database client backed by either real PostgreSQL (`pg`)
 * when DATABASE_URL starts with postgres:// or postgresql://, or embedded PGlite otherwise.
 * Runs `ensureDatabaseSchema` cleanly without auto-seeding demo stores.
 */
export async function createDatabase(
  options: CreateDatabaseOptions = {},
): Promise<DatabaseClient> {
  const url = (options.databaseUrl ?? process.env["DATABASE_URL"] ?? "").trim();
  const autoBootstrap = options.autoBootstrap ?? true;

  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    const pool = new Pool({
      connectionString: url,
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });

    const db = drizzleNodePg(pool, { schema }) as unknown as VitrinaDb;

    if (autoBootstrap) {
      await ensureDatabaseSchema(db);
    }

    return {
      db,
      driver: "postgres",
      target: url.replace(/\/\/([^:]+):([^@]+)@/, "//$1:***@"),
      async close() {
        await pool.end();
      },
    };
  }

  const { dataDir, label } = resolvePgliteDataDir(url);
  const pglite = dataDir ? new PGlite(dataDir) : new PGlite();
  await pglite.waitReady;

  const db = drizzlePglite(pglite, { schema }) as unknown as VitrinaDb;

  if (autoBootstrap) {
    await ensureDatabaseSchema(db);
  }

  return {
    db,
    driver: "pglite",
    target: label,
    async close() {
      await pglite.close();
    },
  };
}

let singletonPromise: Promise<DatabaseClient> | null = null;

/**
 * Returns the lazily initialized process-wide DatabaseClient singleton.
 */
export function getDatabaseClient(): Promise<DatabaseClient> {
  if (!singletonPromise) {
    singletonPromise = createDatabase();
  }
  return singletonPromise;
}

/**
 * Convenience helper returning the Drizzle database instance.
 */
export async function getDb(): Promise<VitrinaDb> {
  const client = await getDatabaseClient();
  return client.db;
}

/**
 * Closes and resets the process-wide DatabaseClient singleton (graceful shutdown / tests).
 */
export async function closeDatabase(): Promise<void> {
  if (!singletonPromise) {
    return;
  }
  const current = singletonPromise;
  singletonPromise = null;
  const client = await current;
  await client.close();
}
