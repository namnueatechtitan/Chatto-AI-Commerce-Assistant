const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { LocalKnowledgeService } = require("../dist/modules/internal-ai/local-knowledge.service");
const { compileReadonlyQuery } = require("../dist/modules/internal-ai/readonly-query.compiler");
const { ReadonlyQueryService } = require("../dist/modules/internal-ai/readonly-query.service");

function fixture() {
  const merchantId = randomUUID();
  const otherMerchantId = randomUUID();
  const scopes = [merchantId, otherMerchantId].map(merchantId => ({
    merchantId,
    deadlineAtMs: Date.now() + 5000,
    policy: {
      denied: false,
      disabled_capabilities: [],
      allows_product_evidence: true,
      allows_knowledge_evidence: true,
    },
  }));
  const merchants = new Map(scopes.map(({ merchantId }, index) => [
    merchantId,
    { revision: 7n, productId: randomUUID(), variantId: randomUUID(), faqId: randomUUID(), tag: `Shop ${index + 1}` },
  ]));
  const calls = [];
  const db = {
    $executeRaw: async ([sql]) => { assert.equal(sql, "SET TRANSACTION READ ONLY"); },
    $queryRaw: async ([sql]) => { assert.match(sql, /set_config\('statement_timeout'/); },
    $queryRawUnsafe: async (sql, id, ...params) => {
      calls.push({ sql, id, params });
      const merchant = merchants.get(id);
      return scopeRows ? scopeRows(id) : [{ name: merchant.tag }];
    },
    merchantKnowledgeRevision: { findUnique: async ({ where }) => ({ revision: merchants.get(where.merchantId).revision }) },
    product: {
      findMany: async ({ where, select }) => {
        assert.equal(where.status, "ACTIVE");
        assert.deepEqual(select.variants.where, where);
        assert.ok(!("stockOnHand" in select.variants.select) && !("price" in select.variants.select));
        calls.push({ took: "products", id: where.merchantId });
        const merchant = merchants.get(where.merchantId);
        return [{
          id: merchant.productId, name: merchant.tag, description: null, category: "Catalog", brand: null,
          updatedAt: new Date("2026-01-01T00:00:00.000Z"),
          variants: [{
            id: merchant.variantId, productId: merchant.productId, variantName: merchant.tag,
            sku: null, color: null, size: null,
          }],
        }];
      },
    },
    knowledgeBaseDocument: {
      findMany: async ({ where }) => {
        assert.deepEqual(where, { merchantId: where.merchantId, type: "faq", status: "ACTIVE" });
        calls.push({ took: "faq", id: where.merchantId });
        const merchant = merchants.get(where.merchantId);
        return [{ id: merchant.faqId, title: "FAQ", content: merchant.tag + " answer", updatedAt: new Date() }];
      },
    },
  };
  let scopeRows;
  const prisma = {
    $transaction: async (fn, options) => {
      assert.equal(options.isolationLevel, "RepeatableRead");
      assert.ok(options.timeout <= 3000 && options.maxWait <= 1000);
      return fn(db);
    },
  };
  return {
    scopes, merchants, calls, knowledge: new LocalKnowledgeService(prisma), sql: new ReadonlyQueryService(prisma),
    rowsFor: fn => { scopeRows = fn; },
  };
}

test("compile validates relation, binds model literals after the merchant, and probes row limits", () => {
  const query = compileReadonlyQuery("SELECT name FROM catalog WHERE sku IN ('ของทดสอบ') ORDER BY name LIMIT 10 OFFSET 1");
  assert.equal(query.relation, "catalog");
  assert.deepEqual(query.parameters, ["ของทดสอบ"]);
  assert.match(query.sql, /IN \(\$2\)/);
  assert.doesNotMatch(query.sql, /ของทดสอบ/);
  assert.match(query.sql, /LIMIT 11 OFFSET 1$/);
  assert.deepEqual([...query.referencedColumns].sort(), ["name", "sku"]);
  assert.deepEqual(compileReadonlyQuery("SELECT COUNT(DISTINCT product_id) FROM catalog").columns, ["count_distinct_product_id"]);
  for (const invalid of [
    "SELECT name FROM products",
    "SELECT name FROM public.catalog",
    "SELECT merchant_id FROM catalog",
    "SELECT available_qty FROM catalog",
    "SELECT MAX(price) FROM catalog",
    "SELECT name FROM catalog JOIN knowledge ON true",
    "SELECT name FROM catalog; SELECT title FROM knowledge",
    "DELETE FROM catalog",
  ]) assert.throws(() => compileReadonlyQuery(invalid), error => error.getStatus() === 400);
});

test("snapshot uses requested revision, active catalog/FAQ scope, and omits live facts", async () => {
  const { knowledge, scopes, merchants, calls } = fixture();
  const [a, b] = scopes;
  assert.deepEqual(await knowledge.version(a), { merchant_id: a.merchantId, version: "7" });
  const [snapshotA, snapshotB] = await Promise.all([knowledge.snapshot(a, "7"), knowledge.snapshot(b, "7")]);
  assert.deepEqual(snapshotA.products.products.map(row => [row.merchant_id, row.name]), [[a.merchantId, "Shop 1"]]);
  assert.deepEqual(snapshotB.products.products.map(row => [row.merchant_id, row.name]), [[b.merchantId, "Shop 2"]]);
  assert.deepEqual(snapshotA.knowledge_base.knowledge_base.map(row => row.content), ["Shop 1 answer"]);
  assert.deepEqual(snapshotB.knowledge_base.knowledge_base.map(row => row.content), ["Shop 2 answer"]);
  const [variant] = snapshotA.products.products[0].variants;
  assert.equal(variant.stock_known, false);
  assert.equal(variant.available_qty, null);
  assert.equal(variant.price, null);
  merchants.get(a.merchantId).revision++;
  await assert.rejects(knowledge.snapshot(a, "7"), error => error.getStatus() === 409);
  assert.equal((await knowledge.version(a)).version, "8");
  assert.equal((await knowledge.version(b)).version, "7");
  calls.length = 0;
  const hidden = await knowledge.snapshot({
    ...a,
    policy: { ...a.policy, allows_product_evidence: false, allows_knowledge_evidence: false },
  }, "8");
  assert.deepEqual(hidden.products.products, []);
  assert.deepEqual(hidden.knowledge_base.knowledge_base, []);
  assert.deepEqual(calls, []);
});

test("read-only SQL binds the verified merchant and refuses stale or policy-denied data", async () => {
  const { sql, scopes, calls, rowsFor } = fixture();
  const [a, b] = scopes;
  const statement = "SELECT name FROM catalog WHERE name ILIKE '%Shop%'";
  const [resultA, resultB] = await Promise.all([sql.query(a, "7", statement), sql.query(b, "7", statement)]);
  assert.deepEqual(resultA, { merchant_id: a.merchantId, version: "7", columns: ["name"], rows: [{ name: "Shop 1" }], truncated: false });
  assert.deepEqual(resultB.rows, [{ name: "Shop 2" }]);
  assert.deepEqual(calls.map(call => call.id).sort(), [a.merchantId, b.merchantId].sort());
  for (const call of calls) {
    assert.match(call.sql, /p\.merchant_id = \$1::uuid/);
    assert.match(call.sql, /v\.merchant_id = p\.merchant_id AND v\.product_id = p\.id/);
    assert.match(call.sql, /"name" ILIKE \$2/);
    assert.deepEqual(call.params, ["%Shop%"]);
  }
  calls.length = 0;
  await assert.rejects(sql.query(a, "8", statement), error => error.getStatus() === 409);
  await assert.rejects(sql.query({ ...a, policy: { ...a.policy, allows_knowledge_evidence: false } }, "7", "SELECT content FROM knowledge"), error => error.getStatus() === 403);
  await assert.rejects(sql.query({ ...a, policy: { ...a.policy, disabled_capabilities: ["showPrices"] } }, "7", "SELECT name FROM catalog WHERE price > 50"), error => error.getStatus() === 403);
  await assert.rejects(sql.query(a, "7", "SELECT name, price FROM catalog"), error => error.getStatus() === 400);
  assert.deepEqual(calls, []);

  rowsFor(() => [{ price: 50, currency: "THB" }, { price: 50, currency: "USD" }]);
  const mixed = await sql.query(a, "7", "SELECT price, currency FROM catalog");
  assert.deepEqual(mixed.rows, []);
  assert.equal(mixed.truncated, true);
  rowsFor(() => [{ price: null, currency: "THB" }]);
  const unknown = await sql.query(a, "7", "SELECT price, currency FROM catalog");
  assert.deepEqual(unknown.rows, []);
  assert.equal(unknown.truncated, true);
  rowsFor(() => [{ price: 0, currency: "THB" }]);
  assert.deepEqual((await sql.query(a, "7", "SELECT price, currency FROM catalog")).rows, [{ price: 0, currency: "THB" }]);
  rowsFor(() => [{ name: "First" }, { name: "Second" }]);
  const bounded = await sql.query(a, "7", "SELECT name FROM catalog LIMIT 1");
  assert.deepEqual(bounded.rows, [{ name: "First" }]);
  assert.equal(bounded.truncated, true);
});
