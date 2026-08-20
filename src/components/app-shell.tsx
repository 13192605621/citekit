"use client";

import { DatabaseOutlined, HomeOutlined, MessageOutlined, SearchOutlined } from "@ant-design/icons";
import { Layout, Menu, Space, Typography } from "antd";
import { usePathname, useRouter } from "next/navigation";
import type { PropsWithChildren } from "react";

const { Header, Content } = Layout;
const { Text, Title } = Typography;

const navigation = [
  { key: "/", icon: <HomeOutlined />, label: "概览" },
  { key: "/documents", icon: <DatabaseOutlined />, label: "文档" },
  { key: "/chat", icon: <MessageOutlined />, label: "问答" },
  { key: "/debug", icon: <SearchOutlined />, label: "检索调试" },
];

export function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();
  const selectedKey = navigation.find((item) => item.key !== "/" && pathname.startsWith(item.key))?.key ?? "/";

  return (
    <Layout className="app-layout">
      <Header className="app-header">
        <Space size={12} className="brand" onClick={() => router.push("/")}>
          <span className="brand-mark">C</span>
          <div>
            <Title level={4} className="brand-title">CiteKit</Title>
            <Text type="secondary" className="brand-subtitle">可追溯 RAG</Text>
          </div>
        </Space>
        <Menu
          mode="horizontal"
          selectedKeys={[selectedKey]}
          items={navigation}
          className="main-menu"
          onClick={({ key }) => router.push(key)}
        />
      </Header>
      <Content className="app-content">{children}</Content>
    </Layout>
  );
}
