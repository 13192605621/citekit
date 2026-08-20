import { DocumentsManager } from "@/components/documents/documents-manager";
import { listDocuments } from "@/server/documents";

export const metadata = {
  title: "文档管理 | CiteKit",
  description: "上传和管理本地知识库文档",
};

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const initialData = await listDocuments({ page: 1, pageSize: 20 });

  return (
    <div className="mx-auto max-w-6xl">
      <DocumentsManager
        initialData={{
          ...initialData,
          items: initialData.items.map((document) => ({
            ...document,
            embeddingModel: document.embeddingModel,
            createdAt: document.createdAt.toISOString(),
            updatedAt: document.updatedAt.toISOString(),
          })),
        }}
      />
    </div>
  );
}
