"use client";

import { App, ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import type { PropsWithChildren } from "react";

export function AntdProvider({ children }: PropsWithChildren) {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: "#1677ff",
          borderRadius: 10,
          colorBgLayout: "#f5f7fa",
          fontFamily: "var(--font-sans), system-ui, sans-serif",
        },
        components: {
          Layout: { headerBg: "#ffffff", bodyBg: "#f5f7fa" },
          Card: { borderRadiusLG: 16 },
        },
      }}
    >
      <App>{children}</App>
    </ConfigProvider>
  );
}
