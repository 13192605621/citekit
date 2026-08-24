import { config } from "dotenv";

async function main() {
  config({ path: ".env.local", quiet: true });
  const [{ enqueueIndexJobs }, { processNextIndexJob }] = await Promise.all([
    import("../src/server/indexing/queue"),
    import("../src/server/indexing/worker"),
  ]);
  const jobs = await enqueueIndexJobs();
  console.log(`已入队 ${jobs.length} 个文档，开始使用当前配置重新索引。`);

  let processed = 0;
  while (await processNextIndexJob(`reindex:${process.pid}`)) {
    processed += 1;
    console.log(`索引进度：${processed}/${jobs.length}`);
  }
  console.log(`索引完成：共处理 ${processed} 个任务。`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
