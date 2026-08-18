import type { Metadata } from "next";
import Link from "next/link";

import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "CiteKit",
  description: "可追溯的本地 RAG 学习项目",
};

const navigation = [
  { href: "/", label: "概览" },
  { href: "/documents", label: "文档" },
  { href: "/chat", label: "问答" },
  { href: "/debug", label: "检索调试" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" className={cn("font-sans", geist.variable)}>
      <body>
        <header className="border-b border-[var(--border)] bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link className="text-lg font-semibold tracking-tight" href="/">
              CiteKit
            </Link>
            <nav className="flex gap-5 text-sm text-muted-foreground">
              {navigation.map((item) => (
                <Link className="transition-colors hover:text-[var(--foreground)]" href={item.href} key={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto min-h-[calc(100vh-69px)] max-w-6xl px-6 py-12">{children}</main>
      </body>
    </html>
  );
}
