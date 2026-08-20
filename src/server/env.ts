import { z } from "zod";

const serverEnvironmentSchema = z.object({
  DATABASE_URL: z.string().url().startsWith("postgresql://"),
  UPLOAD_DIR: z.string().trim().min(1).default("storage/uploads"),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().max(20 * 1024 * 1024).default(5 * 1024 * 1024),
});

const embeddingRuntimeEnvironmentSchema = z.object({
  EMBEDDING_PROVIDER: z.enum(["local", "dashscope"]).default("local"),
  EMBEDDING_MODEL: z.string().trim().min(1).default("local-hashing-v1"),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().max(4096).default(384),
  EMBEDDING_BATCH_SIZE: z.coerce.number().int().positive().max(2048).default(10),
  EMBEDDING_MAX_CONCURRENCY: z.coerce.number().int().positive().max(10).default(2),
  EMBEDDING_TIMEOUT_MS: z.coerce.number().int().positive().max(300_000).default(30_000),
  EMBEDDING_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
});

const dashscopeEmbeddingEnvironmentSchema = embeddingRuntimeEnvironmentSchema.extend({
  EMBEDDING_PROVIDER: z.literal("dashscope"),
  DASHSCOPE_API_KEY: z.string().trim().min(1),
  DASHSCOPE_BASE_URL: z.string().url(),
});

const chatEnvironmentSchema = z.object({
  CHAT_PROVIDER: z.literal("local").default("local"),
  CHAT_MODEL: z.string().trim().min(1).default("local-evidence-v1"),
  CHAT_RETRIEVAL_TOP_K: z.coerce.number().int().min(1).max(20).default(6),
  CHAT_RETRIEVAL_THRESHOLD: z.coerce.number().min(-1).max(1).default(0.08),
  CHAT_CONTEXT_MAX_TOKENS: z.coerce.number().int().min(128).max(16_000).default(3_000),
  CHAT_STREAM_DELAY_MS: z.coerce.number().int().min(0).max(1_000).default(20),
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;
export type EmbeddingRuntimeEnvironment = z.infer<typeof embeddingRuntimeEnvironmentSchema>;
export type DashscopeEmbeddingEnvironment = z.infer<typeof dashscopeEmbeddingEnvironmentSchema>;
export type ChatEnvironment = z.infer<typeof chatEnvironmentSchema>;

let cachedEnvironment: ServerEnvironment | undefined;

export function getServerEnvironment(): ServerEnvironment {
  if (cachedEnvironment) {
    return cachedEnvironment;
  }

  const result = serverEnvironmentSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(`Invalid server environment: ${z.prettifyError(result.error)}`);
  }

  cachedEnvironment = result.data;
  return cachedEnvironment;
}

export function getEmbeddingRuntimeEnvironment(): EmbeddingRuntimeEnvironment {
  const result = embeddingRuntimeEnvironmentSchema.safeParse(process.env);
  if (!result.success) throw new Error(`Invalid embedding runtime environment: ${z.prettifyError(result.error)}`);
  return result.data;
}

export function getDashscopeEmbeddingEnvironment(): DashscopeEmbeddingEnvironment {
  const result = dashscopeEmbeddingEnvironmentSchema.safeParse(process.env);
  if (!result.success) throw new Error(`Invalid DashScope embedding environment: ${z.prettifyError(result.error)}`);
  return result.data;
}

export function getChatEnvironment(): ChatEnvironment {
  const result = chatEnvironmentSchema.safeParse(process.env);
  if (!result.success) throw new Error(`Invalid chat environment: ${z.prettifyError(result.error)}`);
  return result.data;
}
