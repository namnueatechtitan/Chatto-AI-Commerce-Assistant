import type { LocalQaSnapshotSchema, MerchantChatRequest, QueryRow } from "@chatto/shared/ai-contract";
import type { VectorDocumentForAi } from "../../types/ai-contract.types";

type Snapshot = ReturnType<typeof LocalQaSnapshotSchema.parse>;
type Language = MerchantChatRequest["ai_options"]["language"];

export interface QaEvidence {
  id: string;
  sourceId: string;
  origin: "rag" | "sql";
  title: string;
  text: string;
}

export function snapshotDocuments(snapshot: Snapshot, policy: MerchantChatRequest["policy"]): VectorDocumentForAi[] {
  const documents: VectorDocumentForAi[] = [];
  const addDocument = (sourceId: string, sourceType: string, title: string, sourceText: string) => {
    for (const text of splitOriginalText(sourceText)) {
      documents.push({
        merchant_id: snapshot.merchant_id,
        source_type: sourceType,
        source_id: sourceId,
        chunk_text: text,
        metadata: { title, chunkId: documents.length },
        status: "active",
      });
      if (documents.length > 2500) throw new Error("INDEX_CAPACITY_EXCEEDED");
    }
  };
  if (policy.allows_product_evidence) {
    for (const product of snapshot.products.products) {
      addDocument(product.id, "product", product.name, [product.name, product.description, product.brand, product.category]
        .filter(Boolean).join("\n"));
    }
  }
  if (policy.allows_knowledge_evidence && !policy.disabled_capabilities.includes("answerFaq")) {
    for (const item of snapshot.knowledge_base.knowledge_base) {
      addDocument(item.id, item.type, item.title, item.content);
    }
  }
  return documents;
}

function splitOriginalText(text: string): string[] {
  const maximum = 1_200;
  const overlap = 160;
  const chunks: string[] = [];
  for (let offset = 0; offset < text.length;) {
    let end = Math.min(text.length, offset + maximum);
    if (end < text.length) {
      const candidate = Math.max(text.lastIndexOf("\n", end), text.lastIndexOf(" ", end));
      if (candidate >= offset + maximum * 0.65) end = candidate + 1;
      if (isLowSurrogate(text.charCodeAt(end))) end--;
    }
    const chunk = text.slice(offset, end).trim();
    if (chunk) chunks.push(chunk);
    if (end === text.length) break;
    offset = end - overlap;
    if (isLowSurrogate(text.charCodeAt(offset))) offset++;
  }
  return chunks;
}

function isLowSurrogate(charCode: number): boolean {
  return charCode >= 0xdc00 && charCode <= 0xdfff;
}

const labels = {
  en: { price: "Price", description: "Description", brand: "Brand", category: "Category", color: "Color", size: "Size",
    products: "Products", variants: "Variants", results: "Results" },
  th: { price: "ราคา", description: "รายละเอียด", brand: "แบรนด์", category: "หมวดหมู่", color: "สี", size: "ขนาด",
    products: "จำนวนสินค้า", variants: "จำนวนตัวเลือกสินค้า", results: "จำนวนผลลัพธ์" },
} as const;

export function sqlEvidence(rows: QueryRow[], language: Language): QaEvidence[] {
  const localized = labels[language];
  return rows.flatMap((row, index) => {
    const fields: string[] = [];
    const add = (value: QueryRow[string] | undefined, label?: string) => {
      if (typeof value === "string" && value.trim() || typeof value === "number") {
        fields.push(label ? `${label}: ${String(value)}` : String(value));
      }
    };
    add(row.name);
    add(row.variant_name === row.name ? undefined : row.variant_name);
    add(row.sku, "SKU");
    if (typeof row.price === "number" && typeof row.currency === "string" && /^[A-Z]{3}$/.test(row.currency)) {
      add(`${row.price} ${row.currency}`, localized.price);
    }
    for (const field of ["description", "brand", "category", "color", "size"] as const) add(row[field], localized[field]);
    add(row.title);
    add(row.content);
    add(row.count_distinct_product_id, localized.products);
    add(row.count_variant_id, localized.variants);
    add(row.count_distinct_variant_id, localized.variants);
    add(row.count_catalog_rows ?? row.count_knowledge_rows, localized.results);
    const text = fields.join("\n");
    if (!text || text.length > 2000) return [];
    const sourceId = row.variant_id ?? row.product_id ?? row.id;
    return [{ id: `sql:${index + 1}`, sourceId: typeof sourceId === "string" ? sourceId : `sql:${index + 1}`,
      origin: "sql", title: typeof row.name === "string" ? row.name : typeof row.title === "string" ? row.title : "", text }];
  });
}

export function bindClaims(
  claims: { source_id: string; quote: string }[],
  evidence: QaEvidence[],
): { source_id: string; quote: string; origin: QaEvidence["origin"] }[] | undefined {
  const bound: { source_id: string; quote: string; origin: QaEvidence["origin"] }[] = [];
  const seen = new Set<string>();
  for (const claim of claims) {
    const source = evidence.find(item => item.id === claim.source_id);
    if (!source || !claim.quote.trim() ||
      (source.origin === "sql" ? claim.quote !== source.text : !source.text.includes(claim.quote))) return undefined;
    if (seen.has(claim.quote)) continue;
    seen.add(claim.quote);
    bound.push({ source_id: source.sourceId, quote: claim.quote, origin: source.origin });
  }
  return bound;
}
