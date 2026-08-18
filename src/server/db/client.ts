import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { getServerEnvironment } from "@/server/env";

import * as schema from "./schema";

const globalForDatabase = globalThis as typeof globalThis & {
  citekitPostgres?: ReturnType<typeof postgres>;
};

const client =
  globalForDatabase.citekitPostgres ??
  postgres(getServerEnvironment().DATABASE_URL, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDatabase.citekitPostgres = client;
}

export const db = drizzle(client, { schema });
export { client as postgresClient };
