import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { createConversation, deleteConversation, getConversation, saveChatTurn, upsertFeedback } from "@/server/conversations";
import { db } from "@/server/db";
import { conversations } from "@/server/db/schema";

let conversationId: string;

describe("conversation persistence", () => {
  beforeAll(async () => {
    const conversation = await createConversation("集成测试会话");
    conversationId = conversation.id;
  });

  afterAll(async () => {
    if (conversationId) await db.delete(conversations).where(eq(conversations.id, conversationId));
  });

  it("saves a chat turn and feedback with cascade-safe references", async () => {
    const saved = await saveChatTurn({
      conversationId,
      question: "住宿标准是多少",
      answer: "住宿标准为每晚 500 元。",
      citations: [],
      model: "local-test",
      latencyMs: 12,
    });
    await upsertFeedback(saved.assistantMessage.id, "up", "引用清楚");

    const detail = await getConversation(conversationId);
    expect(detail.messages).toHaveLength(2);
    expect(detail.messages[1]).toMatchObject({ role: "assistant", rating: "up", model: "local-test", latencyMs: 12 });
  });

  it("deletes the complete conversation", async () => {
    const temporary = await createConversation("删除测试");
    await deleteConversation(temporary.id);
    await expect(getConversation(temporary.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
