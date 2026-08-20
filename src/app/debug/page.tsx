"use client";

import { SearchOutlined } from "@ant-design/icons";
import { Button, Card, Empty, Space, Typography } from "antd";
import Link from "next/link";

const { Paragraph, Title } = Typography;

export default function DebugPage() {
  return (
    <Card>
      <Empty
        image={<SearchOutlined style={{ fontSize: 56, color: "#1677ff" }} />}
        description={
          <Space direction="vertical" size={4}>
            <Title level={2} style={{ margin: 0 }}>检索调试</Title>
            <Paragraph type="secondary">向量接入后，这里将展示召回片段、相似度、来源与检索耗时。</Paragraph>
          </Space>
        }
      >
        <Link href="/documents"><Button type="primary">查看当前文档</Button></Link>
      </Empty>
    </Card>
  );
}
