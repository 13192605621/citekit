export interface ChatCitation {
  id: string;
  documentId: string;
  documentName: string;
  section: string | null;
  pageNumber: number | null;
  content: string;
  similarity: number;
}

export type ChatStreamEvent =
  | { type: "start"; requestId: string; model: string }
  | { type: "delta"; text: string }
  | { type: "citations"; citations: ChatCitation[] }
  | { type: "done"; model: string; durationMs: number; refused: boolean; conversationId?: string; messageId?: string }
  | { type: "error"; code: string; message: string; requestId: string };
