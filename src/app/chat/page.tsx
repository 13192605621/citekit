import { ChatWorkspace } from "@/components/chat/chat-workspace";
import { listConversations } from "@/server/conversations";

export const metadata = {
  title: "知识库问答 | CiteKit",
  description: "基于真实检索证据的本地流式问答",
};

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  return <ChatWorkspace initialConversations={await listConversations()} />;
}
