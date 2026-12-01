import { createHash } from "node:crypto";
import type { VectorDocumentForAi } from "../../types/ai-contract.types";
import { normalizeVector } from "../embeddings";
import { embeddingModel, type OllamaClient } from "../llm/ollama-client";

export class LocalEmbeddings {
  private readonly cache = new Map<string, number[]>();

  constructor(private readonly ollama: Pick<OllamaClient, "embed">) {}

  async rankableDocuments(
    merchantId: string,
    documents: VectorDocumentForAi[],
    signal: AbortSignal,
  ): Promise<VectorDocumentForAi[]> {
    const output = documents.map(document => ({ ...document, embedding: null as number[] | null }));
    const uncached = new Map<string, VectorDocumentForAi>();
    for (const document of output) {
      const key = this.key(merchantId, "document", document.chunk_text);
      if (!this.cache.has(key)) uncached.set(key, document);
    }
    const pending = [...uncached];
    for (let offset = 0; offset < pending.length && !signal.aborted; offset += 3) {
      const batch = pending.slice(offset, offset + 3);
      try {
        const vectors = await this.ollama.embed(batch.map(([, document]) => document.chunk_text), signal);
        batch.forEach(([key], index) => this.store(key, vectors[index]));
      } catch { break; }
    }
    for (const document of output) {
      document.embedding = this.cache.get(this.key(merchantId, "document", document.chunk_text)) ?? null;
    }
    return output;
  }

  async query(merchantId: string, text: string, signal: AbortSignal): Promise<number[] | undefined> {
    signal.throwIfAborted();
    const key = this.key(merchantId, "query", text);
    const existing = this.cache.get(key);
    if (existing) return existing;
    const [vector] = await this.ollama.embed([text], signal);
    return this.store(key, vector);
  }

  private key(merchantId: string, purpose: "query" | "document", text: string): string {
    return createHash("sha256").update(JSON.stringify([merchantId, embeddingModel, purpose, text])).digest("hex");
  }

  private store(key: string, vector: number[]): number[] {
    const values = normalizeVector(vector);
    this.cache.set(key, values);
    while (this.cache.size > 256) this.cache.delete(this.cache.keys().next().value!);
    return values;
  }
}
