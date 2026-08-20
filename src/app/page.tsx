"use client";

import { ApiOutlined, DatabaseOutlined, FileSearchOutlined, MessageOutlined, RightOutlined } from "@ant-design/icons";
import { Button, Card, Col, Descriptions, Flex, Row, Space, Tag, Typography } from "antd";
import Link from "next/link";

const { Paragraph, Text, Title } = Typography;

const stages = [
  {
    title: "文档管理",
    description: "上传、解析、分块并追踪本地知识文件。",
    href: "/documents",
    status: "阶段 5 开发中",
    color: "processing",
    icon: <DatabaseOutlined />,
  },
  {
    title: "知识问答",
    description: "基于检索证据生成带引用的回答。",
    href: "/chat",
    status: "待实现",
    color: "default",
    icon: <MessageOutlined />,
  },
  {
    title: "检索调试",
    description: "检查召回片段、分数与检索耗时。",
    href: "/debug",
    status: "待实现",
    color: "default",
    icon: <FileSearchOutlined />,
  },
];

export default function Home() {
  return (
    <Space direction="vertical" size={28} style={{ width: "100%" }}>
      <Card className="hero-card" bordered={false}>
        <Flex vertical gap={18} style={{ maxWidth: 760 }}>
          <Tag color="blue" style={{ width: "fit-content" }}>本地 RAG 学习项目</Tag>
          <Title style={{ margin: 0 }}>让每个答案都能回到原始证据</Title>
          <Paragraph type="secondary" style={{ margin: 0, fontSize: 17, lineHeight: 1.8 }}>
            CiteKit 使用 Next.js、PostgreSQL、LangChain 和云端模型 API，逐步完成文档解析、向量检索与可追溯问答。
          </Paragraph>
          <Space wrap>
            <Link href="/documents"><Button type="primary" size="large" icon={<DatabaseOutlined />}>开始管理文档</Button></Link>
            <Link href="/api/health"><Button size="large" icon={<ApiOutlined />}>查看健康状态</Button></Link>
          </Space>
        </Flex>
      </Card>

      <Row gutter={[20, 20]}>
        {stages.map((stage) => (
          <Col xs={24} md={8} key={stage.href}>
            <Link href={stage.href}>
              <Card hoverable style={{ height: "100%" }}>
                <Flex justify="space-between" align="center">
                  <Tag color={stage.color}>{stage.status}</Tag>
                  <Text type="secondary"><RightOutlined /></Text>
                </Flex>
                <Title level={3} style={{ marginTop: 28 }}>{stage.icon} {stage.title}</Title>
                <Paragraph type="secondary" style={{ marginBottom: 0, lineHeight: 1.7 }}>{stage.description}</Paragraph>
              </Card>
            </Link>
          </Col>
        ))}
      </Row>

      <Card title="当前环境">
        <Descriptions column={{ xs: 1, sm: 3 }}>
          <Descriptions.Item label="应用">Next.js 16 + Ant Design 6</Descriptions.Item>
          <Descriptions.Item label="数据库">PostgreSQL 17</Descriptions.Item>
          <Descriptions.Item label="向量策略">real[]，后续迁移 pgvector</Descriptions.Item>
        </Descriptions>
      </Card>
    </Space>
  );
}
