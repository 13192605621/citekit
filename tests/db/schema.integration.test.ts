import { config } from "dotenv";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

config({ path: ".env.local" });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required for database integration tests");
}

const sql = postgres(process.env.DATABASE_URL, { max: 1 });

const testContentHash = "stage2-integration-test-hash";
const testStorageName = "stage2-integration-test.md";

describe("PostgreSQL document schema", () => {
  beforeAll(async () => {
    await sql`delete from documents where content_hash = ${testContentHash}`;
  });

  afterAll(async () => {
    await sql`delete from documents where content_hash = ${testContentHash}`;
    await sql.end();
  });

  it("stores a 1024-dimensional embedding and cascades chunk deletion", async () => {
    const [document] = await sql<{ id: string }[]>`
      insert into documents (
        original_name,
        storage_name,
        mime_type,
        size_bytes,
        content_hash,
        status,
        embedding_model
      ) values (
        'stage2-integration-test.md',
        ${testStorageName},
        'text/markdown',
        64,
        ${testContentHash},
        'ready',
        'text-embedding-v4'
      )
      returning id
    `;

    expect(document).toBeDefined();

    await sql`
      insert into document_chunks (
        document_id,
        chunk_index,
        content,
        section,
        page_number,
        token_count,
        embedding,
        metadata
      ) values (
        ${document.id},
        0,
        'stage 2 integration test chunk',
        'verification',
        1,
        8,
        ${sql.array(Array<number>(1024).fill(0.1))}::real[],
        ${sql.json({ source: "stage2-integration-test" })}::jsonb
      )
    `;

    const [storedChunk] = await sql<{ dimensions: number }[]>`
      select array_length(embedding, 1)::int as dimensions
      from document_chunks
      where document_id = ${document.id}
    `;

    expect(storedChunk.dimensions).toBe(1024);

    await sql`delete from documents where id = ${document.id}`;

    const [remaining] = await sql<{ count: number }[]>`
      select count(*)::int as count
      from document_chunks
      where document_id = ${document.id}
    `;

    expect(remaining.count).toBe(0);
  });
});
