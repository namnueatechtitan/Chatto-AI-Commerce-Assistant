import { BadRequestException, ConflictException, ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { MAX_BODY_BYTES, QueryRowSchema, type QueryRow } from "@chatto/shared/ai-contract";
import { PrismaService } from "../../prisma/prisma.service";
import { localReadTransaction, readKnowledgeVersion, type LocalKnowledgeScope } from "./local-knowledge.service";
import { compileReadonlyQuery } from "./readonly-query.compiler";

// The compiler only exposes these logical relation names. The backend binds
// the authenticated merchant as $1 before binding the parser's literals.
const scopedCatalog = `WITH catalog AS (
  SELECT p.id::text AS product_id, v.id::text AS variant_id, p.name, p.description,
         p.category, p.brand, v.sku, v.variant_name, v.color, v.size, v.price,
         NULLIF(BTRIM(v.currency), '') AS currency, p.status::text AS status
  FROM public.products p
  LEFT JOIN public.product_variants v
    ON v.merchant_id = p.merchant_id AND v.product_id = p.id AND v.status = 'active'
  WHERE p.merchant_id = $1::uuid AND p.status = 'active'
) `;

const scopedKnowledge = `WITH knowledge AS (
  SELECT id::text AS id, type, title, content
  FROM public.knowledge_base_documents
  WHERE merchant_id = $1::uuid AND status = 'active' AND type = 'faq'
) `;

@Injectable()
export class ReadonlyQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async query(scope: LocalKnowledgeScope, version: string, statement: string) {
    const compiled = compileReadonlyQuery(statement);
    const { policy, merchantId } = scope;
    const isCatalog = compiled.relation === "catalog";
    const readsPrice = compiled.referencedColumns.has("price");
    if (policy.denied || (isCatalog ? !policy.allows_product_evidence : !policy.allows_knowledge_evidence)) {
      throw new ForbiddenException("OPERATION_FORBIDDEN");
    }
    if ((readsPrice || compiled.referencedColumns.has("currency")) &&
        policy.disabled_capabilities.includes("showPrices")) {
      throw new ForbiddenException("OPERATION_FORBIDDEN");
    }
    if (readsPrice && (!compiled.columns.includes("price") || !compiled.columns.includes("currency"))) {
      throw new BadRequestException("INVALID_READONLY_QUERY: price requires price and currency in the projection");
    }

    const projection = isCatalog ? scopedCatalog : scopedKnowledge;
    const raw = await localReadTransaction(this.prisma, scope.deadlineAtMs, async db => {
      if (await readKnowledgeVersion(db, merchantId) !== version) throw new ConflictException("STALE_KNOWLEDGE");
      try {
        // Only the fixed projection and compiler-reconstructed SQL reach Postgres.
        return await db.$queryRawUnsafe<Record<string, unknown>[]>(
          projection + compiled.sql, merchantId, ...compiled.parameters,
        );
      } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2010" && ["22P02", "42803", "42883", "42P18"].includes(String(error.meta?.code))) {
          throw new BadRequestException("INVALID_READONLY_QUERY");
        }
        throw error;
      }
    });

    const rows = raw.slice(0, compiled.limit).map(row => {
      const result = QueryRowSchema.safeParse(Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, jsonValue(value)]),
      ));
      if (!result.success) throw new ServiceUnavailableException("INCOMPLETE_FACTS");
      return result.data;
    });

    const incomplete = readsPrice && !completePrices(rows);
    const result = {
      merchant_id: merchantId,
      version,
      columns: compiled.columns,
      rows: incomplete ? [] : rows,
      truncated: raw.length > compiled.limit || compiled.offset > 0 || incomplete,
    };
    if (Buffer.byteLength(JSON.stringify(result), "utf8") > MAX_BODY_BYTES) {
      throw new ServiceUnavailableException("INCOMPLETE_FACTS");
    }
    return result;
  }
}

function jsonValue(value: unknown): unknown {
  if (typeof value === "bigint") return Number(value);
  if (Prisma.Decimal.isDecimal(value)) return value.toNumber();
  return value;
}

function completePrices(rows: QueryRow[]): boolean {
  return rows.length > 0 &&
    rows.every(row => typeof row.price === "number" && typeof row.currency === "string" && row.currency.length > 0) &&
    new Set(rows.map(row => row.currency)).size === 1;
}
