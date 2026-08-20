import type { EmbeddingProvider } from "./provider";

const synonymGroups = [
  ["请假", "休假", "年假", "病假", "事假"],
  ["报销", "费用", "发票", "补贴"],
  ["审批", "批准", "负责人", "总监", "总经理"],
  ["采购", "供应商", "报价"],
  ["安全", "密码", "账号", "权限", "邮箱"],
  ["入职", "新员工", "培训", "试用期", "带教"],
];

function hashToken(token: string): number {
  let hash = 2166136261;
  for (const character of token) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function tokenize(text: string): string[] {
  const normalized = text.toLowerCase().replace(/\s+/g, "");
  const chinese = [...normalized].filter((character) => /[\u3400-\u9fff]/.test(character));
  const tokens = [...chinese];
  for (let index = 0; index < chinese.length - 1; index += 1) tokens.push(chinese[index] + chinese[index + 1]);
  tokens.push(...(text.toLowerCase().match(/[a-z0-9]+/g) ?? []));

  for (const group of synonymGroups) {
    if (group.some((term) => normalized.includes(term))) tokens.push(`concept:${group[0]}`);
  }
  return tokens;
}

/**
 * 面向本地端到端演示的确定性文本向量 Provider。
 *
 * 它对中文单字、二元词组、英文词和少量业务同义概念进行特征哈希并归一化，
 * 不访问网络、不下载模型。它比 Fake Provider 更适合真实页面流程，但不替代
 * 生产语义模型；切换到百炼时业务层和数据库结构无需变化。
 */
export class LocalHashingEmbeddingProvider implements EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;

  constructor(options: { model?: string; dimensions?: number } = {}) {
    this.model = options.model ?? "local-hashing-v1";
    this.dimensions = options.dimensions ?? 384;
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.embed(text);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.embed(text));
  }

  private embed(text: string): number[] {
    const vector = Array.from({ length: this.dimensions }, () => 0);
    for (const token of tokenize(text)) {
      const hash = hashToken(token);
      const index = hash % this.dimensions;
      vector[index] += hash & 1 ? 1 : -1;
    }
    const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
    return vector.map((value) => value / norm);
  }
}
