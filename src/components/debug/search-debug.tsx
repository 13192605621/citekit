"use client";

import { FileSearchOutlined, SearchOutlined } from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Form,
  Input,
  InputNumber,
  List,
  Progress,
  Row,
  Select,
  Slider,
  Space,
  Statistic,
  Tag,
  Typography,
} from "antd";
import { useState } from "react";

const { Paragraph, Text, Title } = Typography;

interface SearchFormValues {
  query: string;
  topK: number;
  threshold: number;
  documentIds?: string[];
  mode: "vector" | "keyword" | "hybrid";
}

interface SearchResult {
  chunkId: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  content: string;
  section: string | null;
  pageNumber: number | null;
  tokenCount: number;
  similarity: number;
  keywordScore?: number;
  rrfScore?: number;
}

interface SearchResponse {
  query: string;
  model: string;
  mode: "vector" | "keyword" | "hybrid";
  dimensions: number;
  candidateCount: number;
  vectorCandidateCount: number;
  keywordCandidateCount: number;
  resultCount: number;
  durationMs: number;
  results: SearchResult[];
}

interface DocumentOption {
  id: string;
  originalName: string;
  embeddingModel: string | null;
}

interface SearchDebugProps {
  documents: DocumentOption[];
}

async function getErrorMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
  return body.error?.message ?? "检索失败，请稍后重试。";
}

export function SearchDebug({ documents }: SearchDebugProps) {
  const [form] = Form.useForm<SearchFormValues>();
  const [search, setSearch] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(values: SearchFormValues) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as { search: SearchResponse };
      setSearch(body.search);
    } catch (searchError) {
      setSearch(null);
      setError(searchError instanceof Error ? searchError.message : "检索失败，请稍后重试。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Space direction="vertical" size={24} style={{ width: "100%" }}>
      <Card bordered={false}>
        <Flex vertical gap={8}>
          <Text type="secondary">独立验证检索质量</Text>
          <Title level={1} style={{ margin: 0 }}>混合检索调试</Title>
          <Paragraph type="secondary" style={{ margin: 0 }}>
            对比向量、关键词和 RRF 混合检索，查看金额、编号、专有名词的独立排名信号。
          </Paragraph>
        </Flex>
      </Card>

      {documents.length === 0 && (
        <Alert type="warning" showIcon message="目前没有已向量化文档" description="请先在文档管理页完成解析分块并生成向量。" />
      )}
      {error && <Alert type="error" showIcon closable message="检索失败" description={error} onClose={() => setError(null)} />}

      <Card title="检索参数">
        <Form<SearchFormValues>
          form={form}
          layout="vertical"
          initialValues={{ query: "员工请假需要提前多久申请？", topK: 5, threshold: 0.2, mode: "hybrid" }}
          onFinish={(values) => void submit(values)}
        >
          <Form.Item name="query" label="检索问题" rules={[{ required: true, whitespace: true, message: "请输入检索问题。" }, { max: 500 }]}>
            <Input.TextArea rows={3} showCount maxLength={500} placeholder="例如：差旅住宿费用的报销上限是多少？" />
          </Form.Item>
          <Row gutter={20}>
            <Col xs={24} md={6}>
              <Form.Item name="mode" label="检索模式">
                <Select options={[{ value: "hybrid", label: "混合（RRF）" }, { value: "vector", label: "仅向量" }, { value: "keyword", label: "仅关键词" }]} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="topK" label="返回数量" rules={[{ required: true }]}>
                <InputNumber min={1} max={50} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="threshold" label="最低相似度">
                <Slider min={-1} max={1} step={0.05} marks={{ 0: "0", 0.5: "0.5", 1: "1" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="documentIds" label="限定文档（可选）">
                <Select
                  mode="multiple"
                  allowClear
                  maxTagCount="responsive"
                  placeholder="默认检索全部已向量化文档"
                  options={documents.map((document) => ({ value: document.id, label: document.originalName }))}
                />
              </Form.Item>
            </Col>
          </Row>
          <Button type="primary" htmlType="submit" icon={<SearchOutlined />} loading={loading} disabled={documents.length === 0}>
            开始检索
          </Button>
        </Form>
      </Card>

      {search && (
        <Space direction="vertical" size={20} style={{ width: "100%" }}>
          <Row gutter={[16, 16]}>
            <Col xs={12} md={6}><Card><Statistic title="候选 Chunk" value={search.candidateCount} /></Card></Col>
            <Col xs={12} md={6}><Card><Statistic title="返回结果" value={search.resultCount} /></Card></Col>
            <Col xs={12} md={6}><Card><Statistic title="检索耗时" value={search.durationMs} suffix="ms" /></Card></Col>
            <Col xs={12} md={6}><Card><Statistic title="向量维度" value={search.dimensions} /></Card></Col>
          </Row>
          <Card title="检索结果" extra={<Tag color="purple">{search.model}</Tag>}>
            {search.results.length === 0 ? (
              <Empty description="当前阈值和文档范围内没有找到相关证据。" />
            ) : (
              <List
                itemLayout="vertical"
                dataSource={search.results}
                renderItem={(result, index) => (
                  <List.Item key={result.chunkId}>
                    <List.Item.Meta
                      avatar={<FileSearchOutlined style={{ fontSize: 28, color: "#1677ff" }} />}
                      title={
                        <Space wrap>
                          <Text strong>#{index + 1} {result.documentName}</Text>
                          <Tag color="blue">{result.section ?? "无章节"}</Tag>
                          <Tag>Chunk {result.chunkIndex + 1}</Tag>
                          {result.pageNumber && <Tag>第 {result.pageNumber} 页</Tag>}
                        </Space>
                      }
                      description={
                        <Space direction="vertical" size={4} style={{ width: "100%" }}>
                          <Flex justify="space-between">
                            <Text type="secondary">{search.mode === "vector" ? "相似度" : search.mode === "keyword" ? "关键词分数" : "RRF / 相似度"}</Text>
                            <Text strong>{result.rrfScore?.toFixed(4) ?? result.keywordScore?.toFixed(2) ?? `${(result.similarity * 100).toFixed(2)}%`}</Text>
                          </Flex>
                          {search.mode === "vector" && <Progress percent={Math.max(0, Math.min(100, result.similarity * 100))} showInfo={false} strokeColor="#722ed1" />}
                        </Space>
                      }
                    />
                    <Paragraph style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, marginBottom: 0 }}>{result.content}</Paragraph>
                    <Text type="secondary">{result.tokenCount} tokens</Text>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Space>
      )}
    </Space>
  );
}
