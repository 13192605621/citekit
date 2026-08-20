"use client";

import { SendOutlined, StopOutlined } from "@ant-design/icons";
import { Button, Flex, Input } from "antd";

export function ChatComposer({
  value,
  loading,
  onChange,
  onSend,
  onStop,
}: {
  value: string;
  loading: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
}) {
  return (
    <Flex gap={12} align="flex-end">
      <Input.TextArea
        value={value}
        autoSize={{ minRows: 2, maxRows: 6 }}
        maxLength={1000}
        showCount
        placeholder="询问知识库中的制度、流程或要求…"
        onChange={(event) => onChange(event.target.value)}
        onPressEnter={(event) => {
          if (!event.shiftKey) {
            event.preventDefault();
            if (!loading && value.trim()) onSend();
          }
        }}
      />
      {loading ? (
        <Button danger icon={<StopOutlined />} onClick={onStop}>停止</Button>
      ) : (
        <Button type="primary" icon={<SendOutlined />} disabled={!value.trim()} onClick={onSend}>发送</Button>
      )}
    </Flex>
  );
}
