import { LocalQaResponseSchema, type LocalQaResponse, type LocalQaRequest } from "@chatto/shared/ai-contract";
import { operationControl, type RequestBudget } from "../../request-budget";
import type { VectorDocumentForAi } from "../../types/ai-contract.types";
import { GuardrailService, safeHandoverReply } from "../guardrails";
import { chatModel, InvalidModelResponse, OllamaClient } from "../llm/ollama-client";
import { retrieveDocuments } from "../retrieval";
import { BackendCallbackError, type HttpKnowledgeBackend } from "./backend";
import { bindClaims, snapshotDocuments, sqlEvidence, type QaEvidence } from "./evidence";
import { LocalEmbeddings } from "./local-embeddings";
import { parsePlan, parseSelection, plannerInstruction, plannerSchema, selectorInstruction, selectorSchema } from "./planner";
import { styleVerifiedReply } from "./personality";
import { traceContent, traceError, traceEvent } from "@chatto/shared/ai-trace";

type KnowledgeBackend = Pick<HttpKnowledgeBackend, "version" | "snapshot" | "query">;
type Route = LocalQaResponse["route"];
type Evidence = LocalQaResponse["evidence"];
type Decision = LocalQaResponse["decision"];

const inventoryQuestion = /\b(?:stock|inventory|available\s+(?:quantity|units)|availability)\b|(?:สต็อก|สต๊อก|ของเหลือ|ของหมด|สินค้าคงเหลือ|จำนวนคงเหลือ|ยังมีของ|พร้อมส่ง)/iu;
const priceQuestion = /\b(?:price|prices|cost|costs|how much)\b|(?:ราคา|กี่บาท|เท่า[ไห]ร่)/iu;
const priceFact = /\b(?:price|cost)\b.{0,24}\d|\d[\s,.\d]{0,20}(?:\bTHB\b|\bUSD\b|บาท)|[$฿€£]\s*\d|ราคา.{0,24}\d/iu;
const promotionQuestion = /\b(?:promotion|promotional|coupon|discount|sale price)\b|(?:โปรโมชั่น|โปรโมชัน|ส่วนลด|คูปอง)/iu;
const greeting = /^(?:hello|hi|hey|สวัสดี(?:ครับ|ค่ะ|คะ)?)[!?.\s]*$/iu;
const currentOpeningQuestion=/(?:ตอนนี้|วันนี้|ขณะนี้).{0,40}(?:เปิด|ปิด)|(?:เปิด|ปิด).{0,40}(?:ตอนนี้|วันนี้)|\b(?:open|closed)\b.{0,30}\b(?:now|today)\b|\b(?:now|today)\b.{0,30}\b(?:open|closed)\b/iu;
const maxGenerationCalls = 4;

export class QaEngine {
  private readonly guardrails = new GuardrailService();
  private readonly embeddings: LocalEmbeddings;
  private readonly snapshotCache = new Map<string, { key: string; documents: VectorDocumentForAi[] }>();

  constructor(private readonly ollama: Pick<OllamaClient, "generateJson" | "embed"> = new OllamaClient()) {
    this.embeddings = new LocalEmbeddings(ollama);
  }

  async answer(request: LocalQaRequest, backend: KnowledgeBackend, budget: RequestBudget): Promise<LocalQaResponse> {
    const { policy, merchant_id: merchantId } = request;
    const message = request.message.text;
    const language = request.ai_options.language;
    const profile=request.ai_context.merchant_settings.ai_profile;
    const history = policy.allows_history ? request.ai_context.conversation_history.slice(-8).map(row => ({
      sender: row.sender_type, content: row.content.slice(0, 500), decision: row.decision,
    })) : [];
    traceEvent("context_assembly", () => ({ provenance: { merchant_settings: "LocalAiAuthorityService + MerchantAiSettingsService",
      history: "LocalAiAuthorityService.history (database), then QaEngine last 8 / 500 chars", policy: "AiPolicyResolver" },
      context: traceContent("context", () => ({ merchant_information: request.ai_context.merchant_settings,
        policies: policy, customer_message: message, history_selected: history,
        history_before_engine: request.ai_context.conversation_history })),
      history_input_count: request.ai_context.conversation_history.length, history_selected_count: history.length,
      history_allowed: policy.allows_history, history_limit: 8, history_message_char_limit: 500,
      history_truncated: request.ai_context.conversation_history.length > history.length ||
        request.ai_context.conversation_history.slice(-8).some(row => row.content.length > 500),
      user_message_characters: message.length, estimated_tokens: null }));
    const hasPricePermission = !policy.disabled_capabilities.includes("showPrices");
    const hasPromotionPermission = !policy.disabled_capabilities.includes("showPromotions");
    let route: Route = "clarify";
    let calls = 0;
    const generate = (system: string, input: object, schema: Record<string, unknown>) => {
      budget.signal.throwIfAborted();
      if (++calls > maxGenerationCalls) throw new InvalidModelResponse();
      const kind = "evidence" in input ? "evidence_selector" : calls === 1 ? "query_planner" : "sql_repair";
      return this.ollama.generateJson(system, input, schema, budget.signal, { call_number: calls, kind });
    };
    const response = (decision: Decision, reason: string, text: string, evidence: Evidence = [], version: string | null = null) => {
      const confidence = decision === "answer" ? 1 : 0;
      const result = LocalQaResponseSchema.parse({
        schema_version: "chatto.local.qa.v1",
        request_id: request.request_id,
        execution_id: request.execution.id,
        merchant_id: merchantId,
        conversation_id: request.conversation_id,
        message_id: request.message.id,
        knowledge_version: version,
        decision, route,
        reason_code: reason,
        reply: { text, confidence },
        generation: { provider: "ollama", model: chatModel, latency_ms: budget.elapsedMs(), fallback_used: decision !== "answer" },
        evidence,
      });
      traceEvent("response_validation", () => ({ decision, route, reason_code: reason,
        confidence, confidence_semantics: "binary_acceptance_gate_not_probability", model_calls: calls,
        final_validated_response: traceContent("context", () => result), latency_ms: budget.elapsedMs() }));
      return result;
    };
    const handover = (reason: string, blocked = false) => response("handover", reason, safeHandoverReply(language, blocked));
    const clarify = (reason: string) => {
      const lastAssistant = [...history].reverse().find(row => row.sender === "ai" || row.sender === "human_agent");
      if (lastAssistant?.decision === "clarify") return handover("CLARIFICATION_UNRESOLVED");
      return response("clarify", reason,
        language === "th" ? "ช่วยระบุชื่อสินค้า รุ่น หรือเรื่องที่ต้องการสอบถามเพิ่มเติมได้ไหมคะ"
          : "Which product, variant, or policy would you like to ask about?");
    };

    try {
      const guard = this.guardrails.evaluate(message);
      traceEvent("input_validation", () => ({ guardrail: guard }));
      if (!guard.allowed || guard.requires_handover) return handover(guard.reasons[0] ?? "UNSAFE_INPUT", !guard.allowed);
      if (message.length > 2500) return handover("QUESTION_CAPACITY_EXCEEDED");
      if (policy.denied || request.ai_context.policy_denied || inventoryQuestion.test(message) ||
        (!hasPricePermission && priceQuestion.test(message)) || (!hasPromotionPermission && promotionQuestion.test(message))) {
        return handover("MERCHANT_POLICY_DENIED");
      }
      if (greeting.test(message.trim())) return clarify("CONTEXT_FREE_GREETING");
      const historyGuard = this.guardrails.evaluateContext(JSON.stringify(history));
      traceEvent("history_validation", () => ({ guardrail: historyGuard }));
      if (!historyGuard.allowed) return handover("UNSAFE_HISTORY");
      const rulesGuard = this.guardrails.evaluateContext(JSON.stringify(profile.rules));
      traceEvent("rules_validation", () => ({ guardrail: rulesGuard }));
      if (!rulesGuard.allowed) return handover("UNSAFE_MERCHANT_RULES");

      const hours=currentOpeningQuestion.test(message)?request.ai_context.business_hours:undefined;
      if(currentOpeningQuestion.test(message)&&!hours)return handover("BUSINESS_HOURS_UNAVAILABLE");
      const prompt = { question: message, history, language, price_allowed: hasPricePermission,
        merchant_preferences:{name:profile.assistantName,pronoun:profile.pronoun,tone:profile.tone,use_emoji:profile.useEmoji,response_length:profile.responseLength},
        merchant_rules:profile.rules.map(rule=>rule.text),
        ...(hours?{backend_calculated_business_hours_available:true}:{}), };
      const plan = parsePlan(await generate(plannerInstruction, prompt, plannerSchema));
      route = plan.route;
      traceEvent("query_routing", () => ({ original_query: traceContent("context", () => message),
        selected_route: route, plan: traceContent("context", () => plan),
        reason: "validated_planner_output", detected_intent: null,
        supported_routes: ["rag", "sql", "hybrid", "clarify"], provenance: "parsePlan(Ollama planner JSON)" }));
      if (route === "clarify") return clarify("AMBIGUOUS_QUESTION");
      if (!policy.allowed_operations.includes("knowledge.version") ||
        (plan.sql && (!policy.allowed_operations.includes("knowledge.query") || !policy.allows_product_evidence)) ||
        (plan.search_query && !policy.allowed_operations.includes("knowledge.snapshot"))) {
        return handover("MERCHANT_POLICY_DENIED");
      }
      const version = await backend.version(budget.signal);
      if(hours&&(hours.knowledge_version!==version || Date.now()-Date.parse(hours.evaluated_at)>60000 || Date.parse(hours.evaluated_at)>Date.now()+1000))return handover("STALE_BUSINESS_HOURS");
      const evidence: QaEvidence[] = [];
      if (plan.sql) {
        let result;
        try {
          result = await backend.query(plan.sql, version, budget.signal);
        } catch (error) {
          if (!(error instanceof BackendCallbackError) || error.status !== 400 ||
            (error.code !== undefined && error.code !== "INVALID_READONLY_QUERY")) throw error;
          const repair = parsePlan(await generate(
            `${plannerInstruction}\nThe backend rejected the previous SQL. Return a corrected query with route sql.`,
            { ...prompt, rejected_sql: plan.sql }, plannerSchema));
          traceEvent("sql_repair", () => ({ plan: traceContent("context", () => repair), reason: "backend_rejected_readonly_query" }));
          if (repair.route !== "sql" || !repair.sql) return handover("INVALID_READONLY_QUERY");
          result = await backend.query(repair.sql, version, budget.signal);
        }
        if (result.truncated) return handover("INCOMPLETE_SQL_EVIDENCE");
        if (!hasPricePermission && result.columns.some(column => ["price", "currency"].includes(column))) {
          return handover("MERCHANT_POLICY_DENIED");
        }
        evidence.push(...sqlEvidence(result.rows, language).slice(0, 5));
      }
      if (plan.search_query) {
        const ranked = await this.retrieve(request, backend, version, plan.search_query, budget);
        evidence.push(...ranked.map(chunk => ({
          id: `rag:${chunk.metadata.chunkId}`,
          sourceId: chunk.source_id,
          origin: "rag" as const,
          title: chunk.title,
          text: chunk.chunk_text,
        })));
        if(hours&&policy.allows_knowledge_evidence){
          traceEvent("context_replaced", () => ({ reason: "backend_calculated_business_hours",
            discarded: traceContent("retrieval", () => evidence), selected: traceContent("context", () => hours) }));
          // Current-state answers must copy the request-bound backend calculation.
          // The ordinary selector, quote binding, policy and revision checks still run.
          evidence.splice(0,evidence.length,{id:`store-hours:${merchantId}`,sourceId:merchantId,origin:"rag",title:"Backend calculated business hours",text:hours.text});
        }
      }
      const allowedEvidence = evidence.filter(item =>
        !inventoryQuestion.test(item.text) &&
        (hasPricePermission || !priceFact.test(item.text)) &&
        (hasPromotionPermission || !promotionQuestion.test(item.text)) &&
        this.guardrails.evaluateContext(`${item.title}\n${item.text}`).allowed);
      traceEvent("evidence_context", () => ({ provenance: "SQL evidence or merchant-scoped hybrid retrieval, existing policy/guardrail filter",
        selected: traceContent("retrieval", () => allowedEvidence),
        excluded: traceContent("retrieval", () => evidence.filter(item => !allowedEvidence.includes(item))),
        selected_count: allowedEvidence.length, excluded_count: evidence.length - allowedEvidence.length,
        selected_characters: allowedEvidence.reduce((sum, item) => sum + item.text.length, 0),
        estimated_tokens: null }));
      if (!allowedEvidence.length) return handover("NO_VERIFIED_EVIDENCE");
      const selectorInput = {
        question: message,
        history: history.filter(row => row.sender === "customer"),
        language,
        merchant_preferences:prompt.merchant_preferences,merchant_rules:prompt.merchant_rules,
        evidence: allowedEvidence.map(item => ({ source_id: item.id, type: item.origin, title: item.title, text: item.text })),
      };
      const select = async (instruction: string) => {
        const selection = parseSelection(await generate(instruction, selectorInput, selectorSchema));
        const bound = selection.answerable ? bindClaims(selection.claims, allowedEvidence) : null;
        traceEvent("evidence_binding", () => ({ answerable: selection.answerable, ambiguous: selection.ambiguous,
          grounded: Boolean(bound?.length), method: "exact_source_span_binding",
          claims: traceContent("context", () => selection.claims), bound: traceContent("context", () => bound) }));
        return { selection, bound };
      };
      let selected = await select(selectorInstruction).catch(error => {
        if (error instanceof InvalidModelResponse && calls < maxGenerationCalls) return null;
        throw error;
      });
      if ((!selected || (selected.selection.answerable && !selected.bound)) && calls < maxGenerationCalls) {
        selected = await select(`${selectorInstruction}\nCheck that the output matches the JSON schema exactly. Copy source IDs and quote text character for character.`);
      }
      if (selected?.selection.ambiguous) return clarify("AMBIGUOUS_EVIDENCE");
      const bound = selected?.bound;
      if (!bound?.length ||
        (plan.sql && !bound.some(claim => claim.origin === "sql")) ||
        (plan.search_query && !bound.some(claim => claim.origin === "rag"))) return handover("INSUFFICIENT_EVIDENCE");

      const verified = bound.map(({ source_id, quote }) => ({ source_id, quote }));
      const facts = verified.map(claim => claim.quote).join("\n\n");
      if (!this.guardrails.evaluateOutput({
        reply:facts, chunks: allowedEvidence.map(item => ({ chunk_text: item.text })), requires_evidence: true,
      }).allowed) return handover("UNSAFE_OUTPUT");
      const styled=styleVerifiedReply(verified.map(claim=>claim.quote),profile);
      const reply=styled.length<=4500?styled:facts;
      if(!this.guardrails.evaluateOutput({reply,chunks:[...allowedEvidence.map(item=>({chunk_text:item.text})),{chunk_text:profile.assistantName}],requires_evidence:true}).allowed)return handover("UNSAFE_OUTPUT");
      if (await backend.version(budget.signal) !== version) return handover("STALE_KNOWLEDGE");
      budget.signal.throwIfAborted();
      return response("answer", "SOURCE_SPANS_VERIFIED", reply, verified, version);
    } catch (error) {
      traceError("qa_error", error);
      if (budget.signal.aborted) return handover("DEADLINE_EXCEEDED");
      if (error instanceof InvalidModelResponse) return handover("INVALID_MODEL_OUTPUT");
      if (error instanceof BackendCallbackError && error.status === 409) return handover("STALE_KNOWLEDGE");
      return handover("QA_UNAVAILABLE");
    }
  }

  private async retrieve(request: LocalQaRequest, backend: KnowledgeBackend, version: string, query: string, budget: RequestBudget) {
    const merchantId = request.merchant_id;
    const key = JSON.stringify([version, request.policy.identity, request.policy.revision]);
    const cached = this.snapshotCache.get(merchantId);
    const documents = cached?.key === key ? cached.documents
      : snapshotDocuments(await backend.snapshot(version, budget.signal), request.policy);
    traceEvent("snapshot_cache", () => ({ cache_hit: cached?.key === key, version, document_chunks: documents.length,
      tenant_filter: merchantId, provenance: "snapshotDocuments(HttpKnowledgeBackend.snapshot)" }));
    if (cached?.key !== key) {
      this.snapshotCache.delete(merchantId);
      this.snapshotCache.set(merchantId, { key, documents });
      while (this.snapshotCache.size > 8) this.snapshotCache.delete(this.snapshotCache.keys().next().value!);
    }
    if (!documents.length) return [];

    const options = { merchantId, topK: request.ai_options.top_k };
    const embeddingBudget = operationControl(Math.min(3500, budget.remainingMs() - 4000), budget.signal);
    let queryEmbedding;
    let rankableDocuments = documents;
    try {
      queryEmbedding = await this.embeddings.query(merchantId, query, embeddingBudget.signal).catch(error => {
        traceError("query_embedding_unavailable", error); return undefined;
      });
      if (queryEmbedding) {
        const lexicalCandidates = retrieveDocuments(query, documents, undefined, { ...options, topK: 10, mode: "bm25" });
        const priority = new Set(lexicalCandidates.map(chunk => chunk.metadata.chunkId));
        const prioritized = [...documents.filter(document => priority.has(document.metadata?.chunkId)),
          ...documents.filter(document => !priority.has(document.metadata?.chunkId))];
        rankableDocuments = await this.embeddings.rankableDocuments(merchantId, prioritized, embeddingBudget.signal);
      }
    } finally {
      embeddingBudget.dispose();
    }
    budget.signal.throwIfAborted();
    return retrieveDocuments(query, rankableDocuments, queryEmbedding, { ...options, mode: "hybrid" });
  }
}
