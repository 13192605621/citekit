"use client";

import { MessageOutlined, ReloadOutlined, RobotOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, Avatar, Button, Card, Empty, Flex, Space, Spin, Tag, Typography } from "antd";
import { useRef, useState } from "react";

import { readChatStream } from "@/lib/chat-stream";
import type { ChatCitation } from "@/types/chat";

import { ChatComposer } from "./chat-composer";
import { CitationList } from "./citation-list";

const { Paragraph, Text, Title } = Typography;

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: ChatCitation[];
  refused?: boolean;
  stopped?: boolean;
}

async function responseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
  return body.error?.message ?? "问答请求失败，请稍后重试。";
}

export function ChatWorkspace() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  async function send(nextQuestion = question) {
    const trimmed = nextQuestion.trim();
    if (!trimmed || loading) return;

    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: trimmed, citations: [] };
    const assistantId = crypto.randomUUID();
    setMessages((current) => [...current, userMessage, { id: assistantId, role: "assistant", content: "", citations: [] }]);
    setQuestion("");
    setError(null);
    setLoading(true);

    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await responseError(response));
      if (!response.body) throw new Error("服务器没有返回可读取的流。" );

      let receivedDone = false;
      for await (const event of readChatStream(response.body)) {
        if (event.type === "delta") {
          setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + event.text } : message));
        } else if (event.type === "citations") {
          setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, citations: event.citations } : message));
        } else if (event.type === "done") {
          receivedDone = true;
          setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, refused: event.refused } : message));
        } else if (event.type === "error") {
          throw new Error(event.message);
        }
      }
      if (!receivedDone && !controller.signal.aborted) throw new Error("回答流意外中断，请重试。" );
    } catch (requestError) {
      if (controller.signal.aborted) {
        setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, stopped: true } : message));
      } else {
        setError(requestError instanceof Error ? requestError.message : "问答请求失败。" );
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setLoading(false);
    }
  }

  function stop() {
    controllerRef.current?.abort();
  }

  const lastUserQuestion = [...messages].reverse().find((message) => message.role === "user")?.content;

  return (
    <Space direction="vertical" size={20} style={{ width: "100%" }}>
      <Card bordered={false}>
        <Text type="secondary">离线证据问答</Text>
        <Title level={1} style={{ margin: "6px 0 8px" }}>知识库问答</Title>
        <Paragraph type="secondary" style={{ margin: 0 }}>
          回答只依据已向量化文档，并展示服务端验证过的真实来源。当前使用本地确定性回答器，无需外部 API。
        </Paragraph>
      </Card>

      {error && (
        <Alert
          type="error"
          showIcon
          message="回答失败"
          description={error}
          action={lastUserQuestion ? <Button size="small" icon={<ReloadOutlined />} onClick={() => void send(lastUserQuestion)}>重新生成</Button> : undefined}
          closable
          onClose={() => setError(null)}
        />
      )}

      <Card className="chat-card">
        <div className="chat-message-list" aria-live="polite">
          {messages.length === 0 ? (
            <Empty image={<MessageOutlined style={{ fontSize: 52, color: "#1677ff" }} />} description="输入问题，验证从检索到引用展示的完整 RAG 流程。" />
          ) : (
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              {messages.map((message) => (
                <Flex key={message.id} gap={12} align="flex-start" className={`chat-message chat-message-${message.role}`}>
                  <Avatar icon={message.role === "user" ? <UserOutlined /> : <RobotOutlined />} />
                  <Card size="small" className="chat-message-card">
                    <Paragraph className="chat-answer" style={{ marginBottom: message.citations.length ? 12 : 0 }}>
                      {message.content || (message.role === "assistant" && loading ? <Spin size="small" /> : "")}
                    </Paragraph>
                    {message.refused && <Tag color="warning">知识库证据不足</Tag>}
                    {message.stopped && <Tag>已停止生成</Tag>}
                    <CitationList citations={message.citations} />
                  </Card>
                </Flex>
              ))}
            </Space>
          )}
        </div>
        <ChatComposer value={question} loading={loading} onChange={setQuestion} onSend={() => void send()} onStop={stop} />
      </Card>
    </Space>
  );
}
