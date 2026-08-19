import { config } from "dotenv";

config({ path: ".env.test.local", override: true, quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error("Create .env.test.local with a dedicated DATABASE_URL before running tests");
}

const databaseName = new URL(process.env.DATABASE_URL).pathname.slice(1);

if (!databaseName.endsWith("_test")) {
  throw new Error(`Tests require a dedicated database ending in _test; received: ${databaseName}`);
}

process.env.LOG_LEVEL ??= "silent";
process.env.UPLOAD_DIR = "storage/test-uploads";
