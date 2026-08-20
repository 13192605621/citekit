import { and, eq, isNotNull } from "drizzle-orm";

import { SearchDebug } from "@/components/debug/search-debug";
import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";

export const metadata = {
  title: "检索调试 | CiteKit",
  description: "独立验证知识库向量检索结果",
};

export const dynamic = "force-dynamic";

export default async function DebugPage() {
  const rows = await db
    .selectDistinct({ id: documents.id, originalName: documents.originalName, embeddingModel: documents.embeddingModel })
    .from(documents)
    .innerJoin(documentChunks, eq(documentChunks.documentId, documents.id))
    .where(and(eq(documents.status, "ready"), isNotNull(documents.embeddingModel), isNotNull(documentChunks.embedding)));

  return <SearchDebug documents={rows} />;
}
