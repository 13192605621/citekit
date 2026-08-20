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

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;
export type EmbeddingRuntimeEnvironment = z.infer<typeof embeddingRuntimeEnvironmentSchema>;
export type DashscopeEmbeddingEnvironment = z.infer<typeof dashscopeEmbeddingEnvironmentSchema>;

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
