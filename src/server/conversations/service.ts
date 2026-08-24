import { asc, desc, eq } from "drizzle-orm";

import { countTokens } from "@/server/documents/chunker";
import { db } from "@/server/db";
import { conversations, feedback, messages } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import type { ChatCitation } from "@/types/chat";

export interface SavedChatTurn {
  conversationId?: string;
  question: string;
  answer: string;
  citations: ChatCitation[];
  model: string;
  latencyMs: number;
}

export async function listConversations() {
  return db.select().from(conversations).orderBy(desc(conversations.updatedAt));
}

export async function createConversation(title?: string) {
  const [conversation] = await db
    .insert(conversations)
    .values({ title: title?.trim() || "新会话" })
    .returning();
  return conversation;
}

export async function getConversation(id: string) {
  const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  if (!conversation) throw new AppError({ code: "NOT_FOUND", message: "会话不存在。", status: 404 });

  const conversationMessages = await db
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      role: messages.role,
      content: messages.content,
      citations: messages.citations,
      model: messages.model,
      inputTokens: messages.inputTokens,
      outputTokens: messages.outputTokens,
      latencyMs: messages.latencyMs,
      createdAt: messages.createdAt,
      rating: feedback.rating,
    })
    .from(messages)
    .leftJoin(feedback, eq(feedback.messageId, messages.id))
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));

  return { conversation, messages: conversationMessages };
}

export async function deleteConversation(id: string) {
  const deleted = await db.delete(conversations).where(eq(conversations.id, id)).returning({ id: conversations.id });
  if (deleted.length === 0) throw new AppError({ code: "NOT_FOUND", message: "会话不存在。", status: 404 });
}

export async function saveChatTurn(turn: SavedChatTurn) {
  return db.transaction(async (transaction) => {
    let conversationId = turn.conversationId;
    if (conversationId) {
      const [existing] = await transaction.select({ id: conversations.id }).from(conversations).where(eq(conversations.id, conversationId)).limit(1);
      if (!existing) throw new AppError({ code: "NOT_FOUND", message: "会话不存在。", status: 404 });
    } else {
      const [created] = await transaction
        .insert(conversations)
        .values({ title: turn.question.slice(0, 60) })
        .returning({ id: conversations.id });
      conversationId = created.id;
    }

    await transaction.insert(messages).values({
      conversationId,
      role: "user",
      content: turn.question,
      inputTokens: countTokens(turn.question),
    });
    const [assistantMessage] = await transaction
      .insert(messages)
      .values({
        conversationId,
        role: "assistant",
        content: turn.answer,
        citations: turn.citations,
        model: turn.model,
        outputTokens: countTokens(turn.answer),
        latencyMs: turn.latencyMs,
      })
      .returning();
    await transaction.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, conversationId));

    return { conversationId, assistantMessage };
  });
}

export async function upsertFeedback(messageId: string, rating: "up" | "down", comment?: string) {
  const [message] = await db.select({ id: messages.id, role: messages.role }).from(messages).where(eq(messages.id, messageId)).limit(1);
  if (!message) throw new AppError({ code: "NOT_FOUND", message: "消息不存在。", status: 404 });
  if (message.role !== "assistant") throw new AppError({ code: "CONFLICT", message: "只能评价助手回答。", status: 409 });

  const [saved] = await db
    .insert(feedback)
    .values({ messageId, rating, comment: comment?.trim() || null })
    .onConflictDoUpdate({
      target: feedback.messageId,
      set: { rating, comment: comment?.trim() || null, createdAt: new Date() },
    })
    .returning();
  return saved;
}
