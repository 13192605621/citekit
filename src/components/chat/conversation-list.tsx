"use client";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Flex, List, Popconfirm, Typography } from "antd";

const { Text } = Typography;

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export function ConversationList({
  conversations,
  selectedId,
  onCreate,
  onSelect,
  onDelete,
}: {
  conversations: ConversationSummary[];
  selectedId: string | null;
  onCreate: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Flex vertical gap={12} className="conversation-panel">
      <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>新建会话</Button>
      {conversations.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无历史会话" /> : (
        <List
          size="small"
          dataSource={conversations}
          renderItem={(conversation) => (
            <List.Item
              className={selectedId === conversation.id ? "conversation-item-active" : undefined}
              onClick={() => onSelect(conversation.id)}
              actions={[
                <Popconfirm key="delete" title="删除这个会话？" okText="删除" cancelText="取消" onConfirm={(event) => { event?.stopPropagation(); onDelete(conversation.id); }}>
                  <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={(event) => event.stopPropagation()} />
                </Popconfirm>,
              ]}
            >
              <Text ellipsis style={{ maxWidth: 180 }}>{conversation.title}</Text>
            </List.Item>
          )}
        />
      )}
    </Flex>
  );
}
