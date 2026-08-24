import { config } from "dotenv";
import { hostname } from "node:os";

async function main() {
  config({ path: ".env.local", quiet: true });
  const { runIndexWorker } = await import("../src/server/indexing/worker");
  const workerId = `${hostname()}:${process.pid}`;
  const controller = new AbortController();
  process.once("SIGINT", () => controller.abort());
  process.once("SIGTERM", () => controller.abort());
  console.log(`索引 Worker 已启动：${workerId}`);
  await runIndexWorker({ workerId, signal: controller.signal });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
