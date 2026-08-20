import type { EmbeddingProvider } from "./provider";

/**
 * 供自动测试使用的确定性 Embedding Provider。
 *
 * 相同文本始终得到相同的归一化向量，不访问网络、不产生费用；它只用于验证
 * 批处理、维度校验、事务入库和检索算法，不用于衡量真实语义相似度。
 */
export class FakeEmbeddingProvider implements EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;

  constructor(options: { model?: string; dimensions?: number } = {}) {
    this.model = options.model ?? "fake-embedding-v1";
    this.dimensions = options.dimensions ?? 8;
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.createVector(text);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.createVector(text));
  }

  private createVector(text: string): number[] {
    const vector = Array.from({ length: this.dimensions }, () => 0);
    for (let index = 0; index < text.length; index += 1) {
      vector[index % this.dimensions] += text.codePointAt(index) ?? 0;
    }
    const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
    return vector.map((value) => Number((value / norm).toFixed(8)));
  }
}
