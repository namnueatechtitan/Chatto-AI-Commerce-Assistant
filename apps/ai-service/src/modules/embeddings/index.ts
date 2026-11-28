import type { RequestControl } from "../../request-budget";
import type { VectorDocumentForAi } from "../../types/ai-contract.types";
import { AiExecutionUnavailableError, assertLocalOnlyConfiguration } from "../llm";

export interface EmbeddingResult { model: string; dimensions: number; values: number[] }
export interface DocumentEmbeddingResult { documents: VectorDocumentForAi[]; generated: number; reused: number; errors: string[] }
// Full pinned M BGE cache/inflight/batch3 integrates in P5, without its cloud branch.
export class EmbeddingsService {
  constructor() { assertLocalOnlyConfiguration(); }
  isConfigured(): boolean { return false; }
  getModel(): string { return "bge-m3"; }
  getDimensions(): number { return 1024; }
  async embedQuery(_text: string, _control?: RequestControl): Promise<EmbeddingResult> { throw new AiExecutionUnavailableError(); }
  async embedDocument(_text: string, _title: string, _control?: RequestControl): Promise<EmbeddingResult> { throw new AiExecutionUnavailableError(); }
  async enrichDocuments(_documents: VectorDocumentForAi[], _control?: RequestControl): Promise<DocumentEmbeddingResult> { throw new AiExecutionUnavailableError(); }
  async createEmbedding(_text?: string): Promise<EmbeddingResult> { throw new AiExecutionUnavailableError(); }
}
// Pure normalizeVector from pinned M b51a172d, without provider code or algorithm changes.
export function normalizeVector(values: number[]): number[] {
  if (!values.length || !values.every(Number.isFinite)) throw new Error("Embedding vector has invalid values");
  const magnitude = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));
  if (!Number.isFinite(magnitude) || magnitude === 0) throw new Error("Embedding vector has zero or invalid magnitude");
  return values.map(value => value / magnitude);
}
