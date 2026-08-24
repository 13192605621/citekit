"use client";

import { DislikeOutlined, LikeOutlined, MessageOutlined, ReloadOutlined, RobotOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, App, Avatar, Button, Card, Empty, Flex, Input, Modal, Space, Spin, Tag, Typography } from "antd";
import { useRef, useState } from "react";

import { readChatStream } from "@/lib/chat-stream";
import type { ChatCitation } from "@/types/chat";

import { ChatComposer } from "./chat-composer";
import { CitationList } from "./citation-list";
import { ConversationList, type ConversationSummary } from "./conversation-list";

const { Paragraph, Text, Title } = Typography;

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: ChatCitation[];
  refused?: boolean;
  stopped?: boolean;
  rating?: "up" | "down";
}

async function responseError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
  return body.error?.message ?? "请求失败，请稍后重试。";
}

export function ChatWorkspace({ initialConversations }: { initialConversations: ConversationSummary[] }) {
  const { message: toast } = App.useApp();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState(initialConversations);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<{ id: string; rating: "up" | "down" } | null>(null);
  const [feedbackComment, setFeedbackComment] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  async function refreshConversations() {
    const response = await fetch("/api/conversations", { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    const body = (await response.json()) as { conversations: ConversationSummary[] };
    setConversations(body.conversations);
  }

  async function selectConversation(id: string) {
    if (loading) return;
    setError(null);
    try {
      const response = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await responseError(response));
      const body = (await response.json()) as {
        messages: Array<{ id: string; role: "user" | "assistant"; content: string; citations: ChatCitation[]; rating: "up" | "down" | null }>;
      };
      setConversationId(id);
      setMessages(body.messages.map((item) => ({ ...item, rating: item.rating ?? undefined, citations: item.citations ?? [] })));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "无法加载会话。" );
    }
  }

  async function createNewConversation() {
    if (loading) return;
    setConversationId(null);
    setMessages([]);
    setQuestion("");
    setError(null);
  }

  async function removeConversation(id: string) {
    try {
      const response = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response));
      if (conversationId === id) await createNewConversation();
      await refreshConversations();
      toast.success("会话已删除。");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除会话失败。" );
    }
  }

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
        body: JSON.stringify({ question: trimmed, conversationId: conversationId ?? undefined }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await responseError(response));
      if (!response.body) throw new Error("服务器没有返回可读取的流。" );

      let receivedDone = false;
      for await (const event of readChatStream(response.body)) {
        if (event.type === "delta") {
          setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content: item.content + event.text } : item));
        } else if (event.type === "citations") {
          setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, citations: event.citations } : item));
        } else if (event.type === "done") {
          receivedDone = true;
          if (event.conversationId) setConversationId(event.conversationId);
          setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, id: event.messageId ?? item.id, refused: event.refused } : item));
          await refreshConversations();
        } else if (event.type === "error") throw new Error(event.message);
      }
      if (!receivedDone && !controller.signal.aborted) throw new Error("回答流意外中断，请重试。" );
    } catch (requestError) {
      if (controller.signal.aborted) {
        setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, stopped: true } : item));
      } else setError(requestError instanceof Error ? requestError.message : "问答请求失败。" );
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setLoading(false);
    }
  }

  async function rateMessage(messageId: string, rating: "up" | "down", comment?: string) {
    try {
      const response = await fetch(`/api/messages/${messageId}/feedback`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setMessages((current) => current.map((item) => item.id === messageId ? { ...item, rating } : item));
      setFeedbackTarget(null);
      setFeedbackComment("");
      toast.success("感谢你的反馈。");
    } catch (feedbackError) {
      setError(feedbackError instanceof Error ? feedbackError.message : "保存反馈失败。" );
    }
  }

  const lastUserQuestion = [...messages].reverse().find((item) => item.role === "user")?.content;

  return (
    <Space direction="vertical" size={20} style={{ width: "100%" }}>
      <Card bordered={false}>
        <Text type="secondary">可持久化证据问答</Text>
        <Title level={1} style={{ margin: "6px 0 8px" }}>知识库问答</Title>
        <Paragraph type="secondary" style={{ margin: 0 }}>回答、引用和反馈会保存到本地 PostgreSQL，刷新页面后仍可继续查看。</Paragraph>
      </Card>

      {error && <Alert type="error" showIcon message="操作失败" description={error} action={lastUserQuestion ? <Button size="small" icon={<ReloadOutlined />} onClick={() => void send(lastUserQuestion)}>重试</Button> : undefined} closable onClose={() => setError(null)} />}

      <Flex gap={20} align="stretch" className="chat-workspace-layout">
        <Card className="conversation-card">
          <ConversationList conversations={conversations} selectedId={conversationId} onCreate={() => void createNewConversation()} onSelect={(id) => void selectConversation(id)} onDelete={(id) => void removeConversation(id)} />
        </Card>
        <Card className="chat-card">
          <div className="chat-message-list" aria-live="polite">
            {messages.length === 0 ? <Empty image={<MessageOutlined style={{ fontSize: 52, color: "#1677ff" }} />} description="新建问题，或从左侧打开历史会话。" /> : (
              <Space direction="vertical" size={16} style={{ width: "100%" }}>
                {messages.map((item) => (
                  <Flex key={item.id} gap={12} align="flex-start" className={`chat-message chat-message-${item.role}`}>
                    <Avatar icon={item.role === "user" ? <UserOutlined /> : <RobotOutlined />} />
                    <Card size="small" className="chat-message-card">
                      <Paragraph className="chat-answer" style={{ marginBottom: item.citations.length ? 12 : 0 }}>{item.content || (item.role === "assistant" && loading ? <Spin size="small" /> : "")}</Paragraph>
                      {item.refused && <Tag color="warning">知识库证据不足</Tag>}
                      {item.stopped && <Tag>已停止生成</Tag>}
                      <CitationList citations={item.citations} />
                      {item.role === "assistant" && item.content && !item.stopped && (
                        <Space size={4} style={{ marginTop: 8 }}>
                          <Button type={item.rating === "up" ? "primary" : "text"} size="small" icon={<LikeOutlined />} onClick={() => { setFeedbackComment(""); setFeedbackTarget({ id: item.id, rating: "up" }); }} />
                          <Button type={item.rating === "down" ? "primary" : "text"} danger size="small" icon={<DislikeOutlined />} onClick={() => { setFeedbackComment(""); setFeedbackTarget({ id: item.id, rating: "down" }); }} />
                        </Space>
                      )}
                    </Card>
                  </Flex>
                ))}
              </Space>
            )}
          </div>
          <ChatComposer value={question} loading={loading} onChange={setQuestion} onSend={() => void send()} onStop={() => controllerRef.current?.abort()} />
        </Card>
      </Flex>

      <Modal
        title={feedbackTarget?.rating === "up" ? "这条回答有帮助" : "这条回答需要改进"}
        open={feedbackTarget !== null}
        okText="提交反馈"
        cancelText="取消"
        onCancel={() => { setFeedbackTarget(null); setFeedbackComment(""); }}
        onOk={() => feedbackTarget && void rateMessage(feedbackTarget.id, feedbackTarget.rating, feedbackComment)}
      >
        <Input.TextArea
          value={feedbackComment}
          maxLength={500}
          showCount
          rows={4}
          placeholder="可选：告诉我们具体原因"
          onChange={(event) => setFeedbackComment(event.target.value)}
        />
      </Modal>
    </Space>
  );
}
