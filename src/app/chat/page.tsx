import { ChatWorkspace } from "@/components/chat/chat-workspace";

export const metadata = {
  title: "知识库问答 | CiteKit",
  description: "基于真实检索证据的本地流式问答",
};

export default function ChatPage() {
  return <ChatWorkspace />;
}
