import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const stages = [
  { title: "文档管理", description: "上传、解析并追踪本地知识文件。", href: "/documents", status: "待实现" },
  { title: "知识问答", description: "基于检索证据生成带引用的回答。", href: "/chat", status: "待实现" },
  { title: "检索调试", description: "检查召回片段、分数与检索耗时。", href: "/debug", status: "待实现" },
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="max-w-3xl space-y-5">
        <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
          本地 RAG 学习项目
        </span>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">让每个答案都能回到原始证据</h1>
        <p className="text-lg leading-8 text-muted-foreground">
          CiteKit 使用 Next.js、PostgreSQL 和云端模型 API，逐步完成文档解析、向量检索与可追溯问答。
        </p>
        <div className="flex flex-wrap gap-3">
          <Link className={cn(buttonVariants({ size: "lg" }), "px-5")} href="/documents">
            开始管理文档
          </Link>
          <Link className={cn(buttonVariants({ variant: "outline", size: "lg" }), "px-5")} href="/api/health">
            查看健康状态
          </Link>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {stages.map((stage) => (
          <Link className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition hover:-translate-y-0.5 hover:shadow-sm" href={stage.href} key={stage.href}>
            <div className="mb-8 flex items-center justify-between">
              <span className="text-sm font-medium text-blue-700">{stage.status}</span>
              <span aria-hidden className="text-muted-foreground">→</span>
            </div>
            <h2 className="mb-2 text-xl font-semibold">{stage.title}</h2>
            <p className="leading-7 text-muted-foreground">{stage.description}</p>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="mb-4 text-lg font-semibold">当前环境</h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div><dt className="text-muted-foreground">应用</dt><dd className="mt-1 font-medium">Next.js 16</dd></div>
          <div><dt className="text-muted-foreground">数据库</dt><dd className="mt-1 font-medium">PostgreSQL 17</dd></div>
          <div><dt className="text-muted-foreground">向量策略</dt><dd className="mt-1 font-medium">real[]，后续迁移 pgvector</dd></div>
        </dl>
      </section>
    </div>
  );
}
