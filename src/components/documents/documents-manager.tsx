"use client";

import {
  DeleteOutlined,
  EyeOutlined,
  FileTextOutlined,
  InboxOutlined,
  ReloadOutlined,
  ScissorOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  Collapse,
  Descriptions,
  Empty,
  Flex,
  List,
  Modal,
  Pagination,
  Popconfirm,
  Progress,
  Space,
  Spin,
  Tag,
  Typography,
  Upload,
} from "antd";
import type { UploadProps } from "antd";
import { useCallback, useState } from "react";

const { Dragger } = Upload;
const { Paragraph, Text, Title } = Typography;

type DocumentStatus = "pending" | "processing" | "ready" | "failed";

interface DocumentItem {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  errorMessage: string | null;
  embeddingModel: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DocumentChunk {
  chunkIndex: number;
  content: string;
  section: string | null;
  tokenCount: number;
  embedded: boolean;
  embeddingDimensions: number | null;
}

interface DocumentDetail extends DocumentItem {
  preview: string;
  previewTruncated: boolean;
  chunks: DocumentChunk[];
}

interface DocumentPage {
  items: DocumentItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

interface DocumentsManagerProps {
  initialData: DocumentPage;
}

interface ApiErrorBody {
  error?: { code?: string; message?: string; requestId?: string };
}

const statusConfig: Record<DocumentStatus, { label: string; color: string }> = {
  pending: { label: "等待解析", color: "gold" },
  processing: { label: "处理中", color: "processing" },
  ready: { label: "已完成分块", color: "success" },
  failed: { label: "处理失败", color: "error" },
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

async function waitForIndexJob(jobId: string, onProgress?: (progress: number) => void): Promise<{ status: string; errorMessage: string | null }> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const response = await fetch(`/api/index-jobs/${jobId}`, { cache: "no-store" });
    if (!response.ok) throw new Error(await getErrorMessage(response));
    const body = (await response.json()) as { job: { status: string; progress: number; errorMessage: string | null } };
    onProgress?.(body.job.progress);
    if (["completed", "failed", "cancelled"].includes(body.job.status)) return body.job;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error("索引任务等待超时，请稍后刷新查看状态。");
}

export function DocumentsManager({ initialData }: DocumentsManagerProps) {
  const { message } = App.useApp();
  const [documents, setDocuments] = useState<DocumentItem[]>(initialData.items);
  const [pagination, setPagination] = useState(initialData.pagination);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [embeddingId, setEmbeddingId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<Record<string, number>>({});
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const uploadFile: UploadProps["customRequest"] = async ({ file, onError, onSuccess }) => {
    const upload = file as File;
    const formData = new FormData();
    formData.set("file", upload);

    try {
      const response = await fetch("/api/documents", { method: "POST", body: formData });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as { job: { id: string } };
      onSuccess?.(body);
      message.success(`${upload.name} 上传成功，已进入异步索引队列。`);
      void waitForIndexJob(body.job.id).then(() => loadDocuments(1));
      await loadDocuments(1);
    } catch (uploadError) {
      const reason = uploadError instanceof Error ? uploadError.message : "上传失败";
      onError?.(uploadError instanceof Error ? uploadError : new Error(reason));
      message.error(`${upload.name}：${reason}`);
    }
  };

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

  async function processOne(document: DocumentItem) {
    setProcessingId(document.id);
    setError(null);
    try {
      const response = await fetch(`/api/documents/${document.id}/process`, { method: "POST" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as { job: { id: string } };
      message.info(`${document.originalName} 已加入异步索引队列。`);
      const job = await waitForIndexJob(body.job.id, (progress) => setJobProgress((current) => ({ ...current, [document.id]: progress })));
      if (job.status !== "completed") throw new Error(job.errorMessage ?? "异步索引任务失败。");
      message.success(`${document.originalName} 已完成解析、分块和向量化。`);
      await loadDocuments(pagination.page);
      if (detail?.id === document.id) await openDetail(document.id);
    } catch (processError) {
      setError(processError instanceof Error ? processError.message : "文档解析失败。");
      await loadDocuments(pagination.page);
    } finally {
      setJobProgress((current) => { const next = { ...current }; delete next[document.id]; return next; });
      setProcessingId(null);
    }
  }

  async function embedOne(document: DocumentItem) {
    setEmbeddingId(document.id);
    setError(null);
    try {
      const response = await fetch(`/api/documents/${document.id}/embed`, { method: "POST" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as {
        embedding: { chunkCount: number; dimensions: number; model: string; batchCount: number };
      };
      message.success(
        `${document.originalName} 已使用 ${body.embedding.model} 生成 ${body.embedding.chunkCount} 个 ${body.embedding.dimensions} 维向量。`,
      );
      await loadDocuments(pagination.page);
      if (detail?.id === document.id) await openDetail(document.id);
    } catch (embeddingError) {
      setError(embeddingError instanceof Error ? embeddingError.message : "文档向量化失败。");
      await loadDocuments(pagination.page);
    } finally {
      setEmbeddingId(null);
    }
  }

  async function removeDocument(document: DocumentItem) {
    setError(null);
    const response = await fetch(`/api/documents/${document.id}`, { method: "DELETE" });
    if (!response.ok) {
      setError(await getErrorMessage(response));
      return;
    }
    if (detail?.id === document.id) setDetail(null);
    message.success(`已删除 ${document.originalName}。`);
    await loadDocuments(documents.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page);
  }

  return (
    <Space direction="vertical" size={24} style={{ width: "100%" }}>
      <Card bordered={false}>
        <Flex vertical gap={20}>
          <div>
            <Text type="secondary">本地知识库</Text>
            <Title level={1} style={{ margin: "6px 0 8px" }}>上传和处理知识文档</Title>
            <Paragraph type="secondary" style={{ margin: 0 }}>
              支持 UTF-8 Markdown/TXT、文本型 PDF 和 DOCX，单文件最大 5 MB。PDF 引用保留页码，DOCX 保留标题章节；扫描 PDF 暂不支持 OCR。
            </Paragraph>
          </div>
          <Dragger
            className="document-upload"
            accept=".md,.txt,.pdf,.docx,text/markdown,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            multiple
            customRequest={uploadFile}
            showUploadList={{ showRemoveIcon: false }}
          >
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p className="ant-upload-text">点击或拖拽文档到这里上传</p>
            <p className="ant-upload-hint">可一次选择多个 .md / .txt / .pdf / .docx 文件，重复内容会被自动阻止</p>
          </Dragger>
        </Flex>
      </Card>

      {error && <Alert type="error" showIcon closable message="操作失败" description={error} onClose={() => setError(null)} />}

      <Card
        title="已上传文档"
        extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => void loadDocuments(pagination.page)}>刷新</Button>}
      >
        <Spin spinning={loading}>
          {documents.length === 0 ? (
            <Empty description="知识库还是空的，请先上传文档。" />
          ) : (
            <List
              dataSource={documents}
              renderItem={(document) => {
                const status = statusConfig[document.status];
                return (
                  <List.Item
                    className="document-list-item"
                    actions={[
                      <Button key="process" type="primary" ghost icon={<ScissorOutlined />} loading={processingId === document.id} disabled={processingId !== null || embeddingId !== null || document.status === "processing"} onClick={() => void processOne(document)}>
                        {document.status === "ready" ? "重新解析" : "解析分块"}
                      </Button>,
                      <Button key="embed" icon={<ThunderboltOutlined />} loading={embeddingId === document.id} disabled={processingId !== null || embeddingId !== null || document.status !== "ready"} onClick={() => void embedOne(document)}>
                        {document.embeddingModel ? "重建向量" : "生成向量"}
                      </Button>,
                      <Button key="preview" icon={<EyeOutlined />} loading={detailLoading} onClick={() => void openDetail(document.id)}>详情</Button>,
                      <Popconfirm key="delete" title="删除文档" description="数据库记录、本地文件和分块都会删除，确定继续吗？" okText="删除" cancelText="取消" okButtonProps={{ danger: true }} onConfirm={() => void removeDocument(document)}>
                        <Button danger icon={<DeleteOutlined />}>删除</Button>
                      </Popconfirm>,
                    ]}
                  >
                    <List.Item.Meta
                      avatar={<FileTextOutlined style={{ fontSize: 28, color: "#1677ff" }} />}
                      title={
                        <Space wrap>
                          <Text strong>{document.originalName}</Text>
                          <Tag color={status.color}>{status.label}</Tag>
                          {document.embeddingModel && <Tag color="purple">已向量化 · {document.embeddingModel}</Tag>}
                        </Space>
                      }
                      description={
                        <Space direction="vertical" size={2}>
                          <Text type="secondary">{formatBytes(document.sizeBytes)} · {new Date(document.createdAt).toLocaleString("zh-CN")}</Text>
                          {document.errorMessage && <Text type="danger">{document.errorMessage}</Text>}
                          {jobProgress[document.id] !== undefined && <Progress percent={jobProgress[document.id]} size="small" status="active" />}
                        </Space>
                      }
                    />
                  </List.Item>
                );
              }}
            />
          )}
        </Spin>
        {pagination.totalPages > 1 && (
          <Flex justify="end" style={{ marginTop: 20 }}>
            <Pagination current={pagination.page} pageSize={pagination.pageSize} total={pagination.total} showSizeChanger={false} onChange={(page) => void loadDocuments(page)} />
          </Flex>
        )}
      </Card>

      <Modal title={detail?.originalName ?? "文档详情"} open={Boolean(detail)} onCancel={() => setDetail(null)} footer={null} width={900} destroyOnHidden>
        {detail && (
          <Space direction="vertical" size={20} style={{ width: "100%" }}>
            <Descriptions size="small" bordered column={{ xs: 1, sm: 3 }}>
              <Descriptions.Item label="状态"><Tag color={statusConfig[detail.status].color}>{statusConfig[detail.status].label}</Tag></Descriptions.Item>
              <Descriptions.Item label="文件大小">{formatBytes(detail.sizeBytes)}</Descriptions.Item>
              <Descriptions.Item label="分块数量">{detail.chunks.length}</Descriptions.Item>
              <Descriptions.Item label="Embedding 模型">{detail.embeddingModel ?? "尚未生成"}</Descriptions.Item>
              <Descriptions.Item label="已向量化分块">{detail.chunks.filter((chunk) => chunk.embedded).length} / {detail.chunks.length}</Descriptions.Item>
            </Descriptions>
            <Card size="small" title="原文预览">
              <div className="document-preview">{detail.preview}</div>
              {detail.previewTruncated && <Text type="secondary">这里只显示前 4,000 个字符。</Text>}
            </Card>
            {detail.chunks.length > 0 && (
              <Card size="small" title={`解析分块（${detail.chunks.length}）`}>
                <Collapse
                  items={detail.chunks.map((chunk) => ({
                    key: chunk.chunkIndex,
                    label: `Chunk ${chunk.chunkIndex + 1} · ${chunk.section ?? "无章节"}`,
                    extra: (
                      <Space>
                        <Tag>{chunk.tokenCount} tokens</Tag>
                        <Tag color={chunk.embedded ? "purple" : "default"}>
                          {chunk.embedded ? `${chunk.embeddingDimensions} 维向量` : "未向量化"}
                        </Tag>
                      </Space>
                    ),
                    children: <div className="chunk-content">{chunk.content}</div>,
                  }))}
                />
              </Card>
            )}
          </Space>
        )}
      </Modal>
    </Space>
  );
}
