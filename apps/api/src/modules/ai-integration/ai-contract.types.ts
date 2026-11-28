// Protected P producers migrate in P3/P7. These compatibility aliases are NOT v1 wire schemas.
export * from "@chatto/shared/ai-contract";
/** @deprecated Legacy producer only; strict ingress rejects this shape. */
export type AiChatRequest = LegacyAiChatRequest;
/** @deprecated Legacy diagnostic consumer only. */
export type AiChatResponse = LegacyAiChatResponse;
import type { MerchantAiSettings } from "../merchant-ai-settings/merchant-ai-settings.types";
export type ChattoChannel = "line" | "web_chat" | "messenger";

export type AiIntent =
  | "product_search"
  | "product_question"
  | "recommendation"
  | "shipping_question"
  | "payment_question"
  | "return_question"
  | "language_preference"
  | "small_talk"
  | "unknown";

export type AiSourceType =
  | "product"
  | "product_variant"
  | "knowledge_base"
  | "faq"
  | "shipping_policy"
  | "payment_policy"
  | "return_policy"
  | "store_info"
  | "custom";

export interface LegacyAiChatRequest {
  request_id: string;
  merchant_id: string;
  channel: ChattoChannel;
  conversation_id: string;
  customer: {
    id: string;
    display_name?: string;
  };
  message: {
    id: string;
    text: string;
    timestamp: string;
  };
  execution?: { deadline_at_ms: number };
  ai_options?: {
    language?: string;
    top_k?: number;
  };
  ai_context?: AiContextForRequest;
}

export interface LegacyAiChatResponse {
  request_id: string;
  merchant_id: string;
  conversation_id: string;
  intent: AiIntent | string;
  reply: {
    text: string;
    confidence: number;
  };
  sources?: Array<{
    source_type: AiSourceType | string;
    source_id: string;
    title: string;
  }>;
  generation?: {
    provider: string;
    model: string | null;
    used_external_provider: boolean;
    fallback_used: boolean;
    fallback_reason?: string;
    latency_ms: number;
    pipeline_latency_ms?: number;
    context_export_ms?: number;
    stage_timings?: Partial<Record<"document_embedding" | "query_embedding" | "vector_sync" | "retrieval" | "generation", { latency_ms: number; outcome: "completed" | "skipped" | "timed_out" | "cancelled" | "failed" }>>;
    timed_out?: boolean;
    provider_request_attempted?: boolean;
    provider_success?: boolean;
    error_category?: string;
    provider_http_status?: number;
    retrieved_chunk_count?: number;
    fallback_source?: "merchant_policy" | "trusted_catalog" | "deterministic" | "none";
  };
  actions?: Array<Record<string, unknown>>;
  handover_required: boolean;
  mcp?: {
    server: string;
    resources_used: string[];
    tools_called: string[];
  };
}

export interface ProductVariantForAi {
  id: string;
  product_id: string;
  variant_name: string;
  sku?: string;
  color?: string;
  size?: string;
  price: number | null;
  currency: string;
  /** False means the legacy numeric quantities represent unknown stock. */
  stock_known?: boolean;
  stock_qty: number;
  reserved_qty: number;
  available_qty: number;
  low_stock_threshold?: number | null;
  status: string;
}

export interface ProductForAi {
  id: string;
  merchant_id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  brand?: string | null;

  /**
   * Your Product model has no direct price.
   * Backend calculates this from active variants.
   */
  price: number | null;
  currency: string;

  image_urls: string[];
  status: string;
  variants: ProductVariantForAi[];
  updated_at: string;
}

export interface ProductExportResponse {
  merchant_id: string;
  products: ProductForAi[];
}

export interface KnowledgeBaseItemForAi {
  id: string;
  merchant_id: string;
  type:
    | "faq"
    | "shipping_policy"
    | "payment_policy"
    | "return_policy"
    | "store_info"
    | "custom"
    | string;
  title: string;
  content: string;
  status: string;
  updated_at: string;
}

export interface KnowledgeBaseExportResponse {
  merchant_id: string;
  knowledge_base: KnowledgeBaseItemForAi[];
}

export interface MerchantSettingsForAi {
  ai_profile?: MerchantAiSettings;
  merchant_id: string;
  store_name: string;
  bot_name: string;
  default_language: string;
  ai_tone: string;
  rules: string[];
  enabled_features: {
    product_qa: boolean;
    recommendation: boolean;
    checkout: boolean;
    memory: boolean;
    human_handover: boolean;
    [key: string]: boolean;
  };
}

export interface AiKnowledgeDocument {
  merchant_id: string;
  source_type: AiSourceType | string;
  source_id: string;
  title: string;
  content: string;
  metadata: Record<string, unknown>;
}

export interface VectorDocumentForAi {
  id?: string;
  merchant_id: string;
  source_type: string;
  source_id: string;
  chunk_text: string;
  embedding?: number[] | null;
  metadata?: Record<string, unknown> | null;
  status: string;
}

export interface VectorDocumentSyncRequest {
  merchant_id: string;
  documents: VectorDocumentForAi[];
}

export interface VectorDocumentSyncResponse {
  merchant_id: string;
  upserted: number;
  deleted: number;
}

export interface AiContextForRequest {
  policy_denied?: boolean;
  vector_sync_allowed?: boolean;
  merchant_settings?: MerchantSettingsForAi;
  products?: ProductExportResponse;
  knowledge_base?: KnowledgeBaseExportResponse;
  vector_documents?: VectorDocumentForAi[];
  conversation_history?: AiConversationMessage[];
}

export interface AiConversationMessage {
  sender_type: "customer" | "ai" | "human" | string;
  content: string;
  created_at: string;
}
