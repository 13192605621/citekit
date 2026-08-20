import { describe, expect, it } from "vitest";

import { FakeEmbeddingProvider } from "@/server/embeddings/fake-provider";

describe("FakeEmbeddingProvider", () => {
  it("returns deterministic normalized vectors", async () => {
    const provider = new FakeEmbeddingProvider({ dimensions: 6 });
    const [first, second] = await provider.embedDocuments(["相同文本", "相同文本"]);

    expect(first).toEqual(second);
    expect(first).toHaveLength(6);
    expect(Math.sqrt(first.reduce((sum, value) => sum + value * value, 0))).toBeCloseTo(1, 6);
    await expect(provider.embedQuery("相同文本")).resolves.toEqual(first);
  });
});
