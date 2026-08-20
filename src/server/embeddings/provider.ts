import { OpenAIEmbeddings } from "@langchain/openai";

import { getDashscopeEmbeddingEnvironment, getEmbeddingRuntimeEnvironment, type EmbeddingRuntimeEnvironment } from "@/server/env";
import { AppError } from "@/server/errors";

import { LocalHashingEmbeddingProvider } from "./local-provider";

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
export function createEmbeddingProvider(
  environment: EmbeddingRuntimeEnvironment = getEmbeddingRuntimeEnvironment(),
): EmbeddingProvider {
  if (environment.EMBEDDING_PROVIDER === "local") {
    return new LocalHashingEmbeddingProvider({
      model: environment.EMBEDDING_MODEL,
      dimensions: environment.EMBEDDING_DIMENSIONS,
    });
  }

  const dashscope = getDashscopeEmbeddingEnvironment();
  const embeddings = new OpenAIEmbeddings({
    apiKey: dashscope.DASHSCOPE_API_KEY,
    model: dashscope.EMBEDDING_MODEL,
    dimensions: dashscope.EMBEDDING_DIMENSIONS,
    batchSize: dashscope.EMBEDDING_BATCH_SIZE,
    maxConcurrency: dashscope.EMBEDDING_MAX_CONCURRENCY,
    maxRetries: 0,
    timeout: dashscope.EMBEDDING_TIMEOUT_MS,
    configuration: { baseURL: dashscope.DASHSCOPE_BASE_URL },
  });

  return {
    model: dashscope.EMBEDDING_MODEL,
    dimensions: dashscope.EMBEDDING_DIMENSIONS,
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
      message: "Embedding Provider 配置无效；local 无需 API Key，dashscope 需要有效凭据与 Base URL。",
      status: 503,
      cause: error,
    });
  }
}
