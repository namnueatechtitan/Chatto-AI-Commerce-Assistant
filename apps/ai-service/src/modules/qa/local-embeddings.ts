import { createHash } from "node:crypto";
import type { VectorDocumentForAi } from "../../types/ai-contract.types";
import { normalizeVector } from "../embeddings";
import { embeddingModel, type OllamaClient } from "../llm/ollama-client";
import { traceContent, traceError, traceEvent } from "@chatto/shared/ai-trace";

export class LocalEmbeddings {
  private readonly cache = new Map<string, number[]>();

  constructor(private readonly ollama: Pick<OllamaClient, "embed">) {}

  async rankableDocuments(
    merchantId: string,
    documents: VectorDocumentForAi[],
    signal: AbortSignal,
  ): Promise<VectorDocumentForAi[]> {
    const started = Date.now();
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
      } catch (error) { traceError("document_embedding_error", error); break; }
    }
    for (const document of output) {
      document.embedding = this.cache.get(this.key(merchantId, "document", document.chunk_text)) ?? null;
    }
    traceEvent("document_embeddings", () => ({ model: embeddingModel, dimensions: 1024,
      duration_ms: Date.now() - started, documents: output.length, cache_misses: uncached.size,
      embedded_documents: output.filter(document => document.embedding).length,
      results: traceContent("retrieval", () => output.map(document => ({ source_id: document.source_id,
        input_text: document.chunk_text, status: document.embedding ? "available" : "unavailable",
        vector: traceContent("embedding_vector", () => document.embedding) }))) }));
    return output;
  }

  async query(merchantId: string, text: string, signal: AbortSignal): Promise<number[] | undefined> {
    const started = Date.now();
    signal.throwIfAborted();
    const key = this.key(merchantId, "query", text);
    const existing = this.cache.get(key);
    if (existing) {
      traceEvent("query_embedding", () => ({ model: embeddingModel, dimensions: existing.length, cache_hit: true,
        duration_ms: Date.now() - started, input_text: traceContent("context", () => text),
        vector: traceContent("embedding_vector", () => existing), status: "available" }));
      return existing;
    }
    const [vector] = await this.ollama.embed([text], signal);
    traceEvent("query_embedding", () => ({ model: embeddingModel, dimensions: vector.length, cache_hit: false,
      duration_ms: Date.now() - started, input_text: traceContent("context", () => text),
      vector: traceContent("embedding_vector", () => vector), status: "available" }));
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
