import { ConflictException, HttpException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { MAX_BODY_BYTES, type Knowledge, type Policy, type Product } from "@chatto/shared/ai-contract";
import { PrismaService } from "../../prisma/prisma.service";

export interface LocalKnowledgeScope {
  merchantId: string;
  deadlineAtMs: number;
  policy: Policy;
}

const maxDocuments = 1000;
const maxVariants = 500;

@Injectable()
export class LocalKnowledgeService {
  constructor(private readonly prisma: PrismaService) {}

  async version(scope: LocalKnowledgeScope) {
    const version = await localReadTransaction(this.prisma, scope.deadlineAtMs, db => readKnowledgeVersion(db, scope.merchantId));
    return { merchant_id: scope.merchantId, version };
  }

  async snapshot(scope: LocalKnowledgeScope, requestedVersion: string) {
    return localReadTransaction(this.prisma, scope.deadlineAtMs, async db => {
      const { merchantId, policy } = scope;
      const version = await readKnowledgeVersion(db, merchantId);
      if (version !== requestedVersion) throw new ConflictException("STALE_KNOWLEDGE");
      const products = policy.allows_product_evidence
        ? await db.product.findMany({
            where: { merchantId, status: "ACTIVE" },
            orderBy: { id: "asc" },
            take: maxDocuments + 1,
            select: {
              id: true, name: true, description: true, category: true, brand: true, updatedAt: true,
              variants: {
                where: { merchantId, status: "ACTIVE" },
                orderBy: { id: "asc" },
                take: maxVariants + 1,
                select: { id: true, productId: true, variantName: true, sku: true, color: true, size: true },
              },
            },
          })
        : [];
      const knowledge = policy.allows_knowledge_evidence
        ? await db.knowledgeBaseDocument.findMany({
            where: { merchantId, type: {in:["faq","store_profile"]}, status: "ACTIVE" },
            orderBy: { id: "asc" },
            take: maxDocuments + 1,
            select: { id: true, title: true, content: true, updatedAt: true },
          })
        : [];

      if (products.length > maxDocuments || knowledge.length > maxDocuments ||
          products.some(product => product.variants.length > maxVariants)) {
        throw new ServiceUnavailableException("INDEX_CAPACITY_EXCEEDED");
      }
      const catalog: Product[] = products.map(product => ({
        id: product.id,
        merchant_id: merchantId,
        name: product.name,
        description: product.description,
        category: product.category,
        brand: product.brand,
        price: null,
        currency: null,
        image_urls: [],
        status: "active",
        variants: product.variants.map(variant => ({
          id: variant.id,
          product_id: variant.productId,
          variant_name: variant.variantName,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          price: null,
          currency: null,
          stock_known: false,
          stock_qty: null,
          reserved_qty: null,
          available_qty: null,
          low_stock_threshold: null,
          status: "active",
        })),
        updated_at: product.updatedAt.toISOString(),
      }));
      const documents: Knowledge[] = knowledge.map(document => ({
        id: document.id,
        merchant_id: merchantId,
        type: "faq",
        title: document.title,
        content: document.content,
        status: "active",
        updated_at: document.updatedAt.toISOString(),
      }));
      const result = {
        merchant_id: merchantId,
        version,
        products: { merchant_id: merchantId, products: catalog },
        knowledge_base: { merchant_id: merchantId, knowledge_base: documents },
      };
      if (Buffer.byteLength(JSON.stringify(result), "utf8") > MAX_BODY_BYTES) {
        throw new ServiceUnavailableException("INDEX_CAPACITY_EXCEEDED");
      }
      return result;
    });
  }
}

export async function readKnowledgeVersion(db: Prisma.TransactionClient, merchantId: string): Promise<string> {
  const row = await db.merchantKnowledgeRevision.findUnique({
    where: { merchantId },
    select: { revision: true },
  });
  return String(row?.revision ?? 0n);
}

export async function localReadTransaction<T>(
  prisma: PrismaService,
  deadlineAtMs: number,
  read: (db: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const remaining = deadlineAtMs - Date.now();
  if (remaining < 100) throw new ServiceUnavailableException("DEADLINE_EXCEEDED");
  try {
    return await prisma.$transaction(async db => {
      await db.$executeRaw`SET TRANSACTION READ ONLY`;
      const statementTimeout = Math.min(2000, deadlineAtMs - Date.now() - 50);
      if (statementTimeout <= 0) throw new ServiceUnavailableException("DEADLINE_EXCEEDED");
      await db.$queryRaw`
        SELECT set_config('statement_timeout', ${`${statementTimeout}ms`}, true),
               set_config('lock_timeout', '500ms', true)
      `;
      return read(db);
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: Math.min(3000, remaining),
      maxWait: Math.min(1000, remaining),
    });
  } catch (error: unknown) {
    if (error instanceof HttpException) throw error;
    throw new ServiceUnavailableException("DEPENDENCY_UNAVAILABLE");
  }
}
