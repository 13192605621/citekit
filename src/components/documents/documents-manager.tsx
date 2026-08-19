"use client";

import { FileText, LoaderCircle, RefreshCw, Search, Trash2, UploadCloud, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

type DocumentStatus = "pending" | "processing" | "ready" | "failed";

interface DocumentItem {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DocumentPage {
  items: DocumentItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

interface DocumentsManagerProps {
  initialData: DocumentPage;
}

interface DocumentDetail extends DocumentItem {
  preview: string;
  previewTruncated: boolean;
}

interface ApiErrorBody {
  error?: { code?: string; message?: string; requestId?: string };
}

const statusLabels: Record<DocumentStatus, string> = {
  pending: "等待解析",
  processing: "处理中",
  ready: "可检索",
  failed: "处理失败",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function getErrorMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
  return body.error?.message ?? "操作失败，请稍后重试。";
}

export function DocumentsManager({ initialData }: DocumentsManagerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>(initialData.items);
  const [pagination, setPagination] = useState<DocumentPage["pagination"]>(initialData.pagination);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDocuments = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents?page=${page}&pageSize=20`, { cache: "no-store" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as DocumentPage;
      setDocuments(body.items);
      setPagination(body.pagination);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "无法加载文档列表。");
    } finally {
      setLoading(false);
    }
  }, []);

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;

    setUploading(true);
    setError(null);
    setMessage(null);
    let uploaded = 0;
    const failures: string[] = [];

    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.set("file", file);

      try {
        const response = await fetch("/api/documents", { method: "POST", body: formData });
        if (!response.ok) throw new Error(await getErrorMessage(response));
        uploaded += 1;
      } catch (uploadError) {
        const reason = uploadError instanceof Error ? uploadError.message : "上传失败";
        failures.push(`${file.name}：${reason}`);
      }
    }

    if (inputRef.current) inputRef.current.value = "";
    setUploading(false);
    if (uploaded > 0) setMessage(`成功上传 ${uploaded} 个文档，已进入等待解析状态。`);
    if (failures.length > 0) setError(failures.join("\n"));
    await loadDocuments(1);
  }

  async function openDetail(id: string) {
    setDetailLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${id}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as { document: DocumentDetail };
      setDetail(body.document);
    } catch (detailError) {
      setError(detailError instanceof Error ? detailError.message : "无法读取文档详情。");
    } finally {
      setDetailLoading(false);
    }
  }

  async function removeDocument(document: DocumentItem) {
    if (!window.confirm(`确定删除“${document.originalName}”吗？本地文件也会一并删除。`)) return;

    setError(null);
    setMessage(null);
    const response = await fetch(`/api/documents/${document.id}`, { method: "DELETE" });

    if (!response.ok) {
      setError(await getErrorMessage(response));
      return;
    }

    if (detail?.id === document.id) setDetail(null);
    setMessage(`已删除 ${document.originalName}。`);
    await loadDocuments(documents.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page);
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_0.8fr] lg:items-center">
          <div>
            <p className="text-sm font-medium text-blue-700">本地知识库</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">上传你的第一批知识文档</h1>
            <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">
              支持 UTF-8 编码的 Markdown 和 TXT，单文件最大 5 MB。文件保存在本机，内容哈希用于防止重复上传。
            </p>
          </div>

          <label className="group flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 px-6 text-center transition hover:border-blue-400 hover:bg-blue-50">
            {uploading ? <LoaderCircle className="size-9 animate-spin text-blue-600" /> : <UploadCloud className="size-9 text-blue-600" />}
            <span className="mt-3 font-medium">{uploading ? "正在逐个上传…" : "选择或拖入文档"}</span>
            <span className="mt-1 text-sm text-muted-foreground">可一次选择多个 .md / .txt 文件</span>
            <input
              ref={inputRef}
              className="sr-only"
              type="file"
              accept=".md,.txt,text/markdown,text/plain"
              multiple
              disabled={uploading}
              onChange={(event) => void uploadFiles(event.target.files)}
            />
          </label>
        </div>
      </section>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}
      {error && <div className="whitespace-pre-line rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <section className="rounded-3xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold">已上传文档</h2>
            <p className="mt-1 text-sm text-muted-foreground">共 {pagination.total} 个文档</p>
          </div>
          <Button variant="outline" disabled={loading} onClick={() => void loadDocuments(pagination.page)}>
            <RefreshCw className={loading ? "animate-spin" : ""} />刷新
          </Button>
        </div>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 size-5 animate-spin" />加载文档…</div>
        ) : documents.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
            <FileText className="size-10 text-muted-foreground/60" />
            <p className="mt-4 font-medium">知识库还是空的</p>
            <p className="mt-1 text-sm text-muted-foreground">可以上传刚生成的模拟语料，马上开始后续解析流程。</p>
          </div>
        ) : (
          <div className="divide-y">
            {documents.map((document) => (
              <article key={document.id} className="flex flex-col gap-4 px-6 py-5 transition hover:bg-muted/30 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><FileText className="size-5" /></div>
                  <div className="min-w-0">
                    <h3 className="truncate font-medium">{document.originalName}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formatBytes(document.sizeBytes)} · {new Date(document.createdAt).toLocaleString("zh-CN")}
                    </p>
                  </div>
                </div>
                <span className="w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">{statusLabels[document.status]}</span>
                <div className="flex gap-2">
                  <Button variant="outline" disabled={detailLoading} onClick={() => void openDetail(document.id)}><Search />预览</Button>
                  <Button variant="destructive" onClick={() => void removeDocument(document)}><Trash2 />删除</Button>
                </div>
              </article>
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-6 py-4 text-sm">
            <span className="text-muted-foreground">第 {pagination.page} / {pagination.totalPages} 页</span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={pagination.page <= 1} onClick={() => void loadDocuments(pagination.page - 1)}>上一页</Button>
              <Button variant="outline" disabled={pagination.page >= pagination.totalPages} onClick={() => void loadDocuments(pagination.page + 1)}>下一页</Button>
            </div>
          </div>
        )}
      </section>

      {detail && (
        <section className="rounded-3xl border bg-card shadow-sm">
          <div className="flex items-start justify-between gap-4 border-b px-6 py-5">
            <div>
              <p className="text-sm font-medium text-blue-700">内容预览</p>
              <h2 className="mt-1 text-xl font-semibold">{detail.originalName}</h2>
            </div>
            <Button size="icon" variant="ghost" aria-label="关闭预览" onClick={() => setDetail(null)}><X /></Button>
          </div>
          <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words p-6 font-sans text-sm leading-7 text-foreground">{detail.preview}</pre>
          {detail.previewTruncated && <p className="border-t px-6 py-3 text-xs text-muted-foreground">这里只显示前 4,000 个字符。</p>}
        </section>
      )}
    </div>
  );
}
