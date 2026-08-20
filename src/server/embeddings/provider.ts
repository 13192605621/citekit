import { OpenAIEmbeddings } from "@langchain/openai";

import { getEmbeddingEnvironment, type EmbeddingEnvironment } from "@/server/env";
import { AppError } from "@/server/errors";

/**
 * 业务层使用的最小 Embedding 契约。
 *
 * 文档向量和查询向量必须由同一个 model、同一 dimensions 的 Provider 生成，
 * 这样检索阶段才能安全计算余弦相似度，并可在未来无缝替换为其他供应商。
 */
export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  embedQuery(text: string): Promise<number[]>;
  embedDocuments(texts: string[]): Promise<number[][]>;
}

/**
 * 根据已校验的环境配置创建百炼 OpenAI-compatible Embedding Provider。
 *
 * LangChain 负责请求格式和并发控制；业务层自己的 service 负责批次重试、
 * 完整性校验与数据库事务，因此这里关闭 LangChain 内建重试以避免重复叠加。
 */
export function createEmbeddingProvider(environment: EmbeddingEnvironment = getEmbeddingEnvironment()): EmbeddingProvider {
  const embeddings = new OpenAIEmbeddings({
    apiKey: environment.DASHSCOPE_API_KEY,
    model: environment.EMBEDDING_MODEL,
    dimensions: environment.EMBEDDING_DIMENSIONS,
    batchSize: environment.EMBEDDING_BATCH_SIZE,
    maxConcurrency: environment.EMBEDDING_MAX_CONCURRENCY,
    maxRetries: 0,
    timeout: environment.EMBEDDING_TIMEOUT_MS,
    configuration: { baseURL: environment.DASHSCOPE_BASE_URL },
  });

  return {
    model: environment.EMBEDDING_MODEL,
    dimensions: environment.EMBEDDING_DIMENSIONS,
    embedQuery: (text) => embeddings.embedQuery(text),
    embedDocuments: (texts) => embeddings.embedDocuments(texts),
  };
}

/**
 * 获取真实 Provider，并将缺失或非法配置转换为可安全返回给页面的业务错误。
 *
 * 该函数只在用户执行向量化时调用，因此未配置 API Key 不会阻止应用启动。
 */
export function getConfiguredEmbeddingProvider(): EmbeddingProvider {
  try {
    return createEmbeddingProvider();
  } catch (error) {
    throw new AppError({
      code: "EMBEDDING_NOT_CONFIGURED",
      message: "Embedding 尚未配置，请先填写百炼 API Key、Base URL、模型和维度。",
      status: 503,
      cause: error,
    });
  }
}
