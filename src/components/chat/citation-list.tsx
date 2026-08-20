"use client";

import { FileTextOutlined } from "@ant-design/icons";
import { Collapse, List, Space, Tag, Typography } from "antd";

import type { ChatCitation } from "@/types/chat";

const { Paragraph, Text } = Typography;

export function CitationList({ citations }: { citations: ChatCitation[] }) {
  if (citations.length === 0) return null;

  return (
    <Collapse
      size="small"
      items={[
        {
          key: "citations",
          label: `查看 ${citations.length} 条已验证来源`,
          children: (
            <List
              dataSource={citations}
              renderItem={(citation, index) => (
                <List.Item>
                  <Space direction="vertical" size={6} style={{ width: "100%" }}>
                    <Space wrap>
                      <FileTextOutlined />
                      <Text strong>[{index + 1}] {citation.documentName}</Text>
                      {citation.section && <Tag>{citation.section}</Tag>}
                      {citation.pageNumber && <Tag>第 {citation.pageNumber} 页</Tag>}
                    </Space>
                    <Paragraph className="chunk-content" style={{ margin: 0 }}>{citation.content}</Paragraph>
                  </Space>
                </List.Item>
              )}
            />
          ),
        },
      ]}
    />
  );
}
