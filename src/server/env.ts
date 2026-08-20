import { z } from "zod";

const serverEnvironmentSchema = z.object({
  DATABASE_URL: z.string().url().startsWith("postgresql://"),
  UPLOAD_DIR: z.string().trim().min(1).default("storage/uploads"),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().max(20 * 1024 * 1024).default(5 * 1024 * 1024),
});

const embeddingEnvironmentSchema = z.object({
  DASHSCOPE_API_KEY: z.string().trim().min(1),
  DASHSCOPE_BASE_URL: z.string().url(),
  EMBEDDING_MODEL: z.string().trim().min(1).default("text-embedding-v4"),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().max(4096).default(1024),
  EMBEDDING_BATCH_SIZE: z.coerce.number().int().positive().max(2048).default(10),
  EMBEDDING_MAX_CONCURRENCY: z.coerce.number().int().positive().max(10).default(2),
  EMBEDDING_TIMEOUT_MS: z.coerce.number().int().positive().max(300_000).default(30_000),
  EMBEDDING_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;
export type EmbeddingEnvironment = z.infer<typeof embeddingEnvironmentSchema>;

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

export function getEmbeddingEnvironment(): EmbeddingEnvironment {
  const result = embeddingEnvironmentSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(`Invalid embedding environment: ${z.prettifyError(result.error)}`);
  }

  return result.data;
}
