export default function DocumentsPage() {
  return <Placeholder title="文档管理" description="下一阶段将在这里完成上传、解析、分块和处理状态管理。" />;
}

function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-white p-8">
      <p className="mb-2 text-sm font-medium text-blue-700">功能骨架</p>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 leading-7 text-muted-foreground">{description}</p>
    </section>
  );
}
