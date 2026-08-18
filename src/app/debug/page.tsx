export default function DebugPage() {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-white p-8">
      <p className="mb-2 text-sm font-medium text-blue-700">功能骨架</p>
      <h1 className="text-3xl font-semibold tracking-tight">检索调试</h1>
      <p className="mt-4 leading-7 text-muted-foreground">向量接入后，这里将展示召回片段、相似度、来源与检索耗时。</p>
    </section>
  );
}
