"use client";

import { MessageOutlined } from "@ant-design/icons";
import { Button, Card, Empty, Space, Typography } from "antd";
import Link from "next/link";

const { Paragraph, Title } = Typography;

export default function ChatPage() {
  return (
    <Card>
      <Empty
        image={<MessageOutlined style={{ fontSize: 56, color: "#1677ff" }} />}
        description={
          <Space direction="vertical" size={4}>
            <Title level={2} style={{ margin: 0 }}>知识库问答</Title>
            <Paragraph type="secondary">完成检索管线后，这里将提供基于证据的流式问答。</Paragraph>
          </Space>
        }
      >
        <Link href="/documents"><Button type="primary">先准备知识文档</Button></Link>
      </Empty>
    </Card>
  );
}
