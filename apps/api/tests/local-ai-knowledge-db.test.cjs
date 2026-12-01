const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { LocalQaQuerySchema, LocalQaSnapshotSchema } = require("@chatto/shared/ai-contract");
const { LocalKnowledgeService } = require("../dist/modules/internal-ai/local-knowledge.service");
const { ReadonlyQueryService } = require("../dist/modules/internal-ai/readonly-query.service");

const databaseUrl = process.env.CHATTO_CALLBACKS_TEST_DATABASE_URL;
const runtimeUrl = process.env.CHATTO_CALLBACKS_TEST_RUNTIME_DATABASE_URL ?? databaseUrl;

test("disposable PostgreSQL scopes live SQL and revisioned snapshots to two merchants", { skip: !databaseUrl }, async (t) => {
  for (const url of [databaseUrl, runtimeUrl].map(value => new URL(value))) {
    assert.ok(["127.0.0.1", "[::1]", "localhost"].includes(url.hostname), "Test database must be loopback");
    assert.equal(url.pathname, "/chatto_callbacks_test_local", "Use the disposable callback test database");
  }
  const admin = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  const reader = new PrismaClient({ datasources: { db: { url: runtimeUrl } } });
  const merchants = [];
  t.after(async () => {
    try {
      await admin.merchant.deleteMany({ where: { id: { in: merchants } } });
    } finally {
      await Promise.all([admin.$disconnect(), reader.$disconnect()]);
    }
  });

  const fixtures = [];
  for (const label of ["alpha", "beta"]) {
    const id = randomUUID();
    await admin.merchant.create({ data: { id, shopName: label, slug: `fixture-${id}` } });
    merchants.push(id);
    const product = await admin.product.create({
      data: { merchantId: id, name: "Same catalog name", description: label, status: "ACTIVE" },
    });
    const price = label === "alpha" ? 0 : 320;
    const variant = await admin.productVariant.create({
      data: { merchantId: id, productId: product.id, variantName: label, status: "ACTIVE", price, currency: "THB" },
    });
    await admin.productVariant.create({
      data: { merchantId: id, productId: product.id, variantName: "Draft variant", status: "DRAFT", price: 1, currency: "USD" },
    });
    const faq = await admin.knowledgeBaseDocument.create({
      data: { merchantId: id, type: "faq", title: "Same question", content: label, status: "ACTIVE" },
    });
    await admin.knowledgeBaseDocument.create({
      data: { merchantId: id, type: "custom", title: label, content: "Not an FAQ", status: "ACTIVE" },
    });
    const scope = {
      merchantId: id,
      policy: { denied: false, disabled_capabilities: [], allows_product_evidence: true, allows_knowledge_evidence: true },
    };
    fixtures.push({ label, scope, product, variant, price, faq });
  }

  const knowledge = new LocalKnowledgeService(reader), queries = new ReadonlyQueryService(reader);
  const freshScope = fixture => ({ ...fixture.scope, deadlineAtMs: Date.now() + 5000 });
  for (const fixture of fixtures) {
    const scope = freshScope(fixture);
    const { version } = await knowledge.version(scope);
    fixture.version = version;
    const snapshot = LocalQaSnapshotSchema.parse(await knowledge.snapshot(scope, version));
    assert.deepEqual(snapshot.products.products.map(item => item.id), [fixture.product.id]);
    assert.deepEqual(snapshot.products.products[0].variants.map(item => [item.id, item.price]), [[fixture.variant.id, null]]);
    assert.deepEqual(snapshot.knowledge_base.knowledge_base.map(item => item.content), [fixture.label]);

    const sql = "SELECT product_id, variant_id, price, currency FROM catalog WHERE name IN ('Same catalog name')";
    const price = LocalQaQuerySchema.parse(await queries.query(scope, version, sql));
    assert.deepEqual(price.rows, [{ product_id: fixture.product.id, variant_id: fixture.variant.id, price: fixture.price, currency: "THB" }]);
    assert.equal(price.truncated, false);
    const contents = await queries.query(scope, version, "SELECT id, content FROM knowledge WHERE title = 'Same question'");
    assert.deepEqual(contents.rows, [{ id: fixture.faq.id, content: fixture.label }]);
  }
  const [a, b] = fixtures;
  const priceSql = "SELECT price, currency FROM catalog WHERE variant_id = '" + a.variant.id + "'";
  await admin.productVariant.update({ where: { id: a.variant.id }, data: { price: 85 } });
  const afterPrice = (await knowledge.version(freshScope(a))).version;
  assert.equal(BigInt(afterPrice), BigInt(a.version) + 1n);
  await assert.rejects(queries.query(freshScope(a), a.version, priceSql), error => error.getStatus() === 409);
  await admin.productVariant.update({ where: { id: a.variant.id }, data: { price: 85 } });
  assert.equal((await knowledge.version(freshScope(a))).version, afterPrice);
  await admin.productVariant.update({ where: { id: a.variant.id }, data: { currency: "USD" } });
  const afterCurrency = (await knowledge.version(freshScope(a))).version;
  assert.equal(BigInt(afterCurrency), BigInt(afterPrice) + 1n);
  await admin.productVariant.update({
    where: { id: a.variant.id },
    data: { price: 90, variantName: "Updated alpha" },
  });
  const afterCombinedUpdate = (await knowledge.version(freshScope(a))).version;
  assert.equal(BigInt(afterCombinedUpdate), BigInt(afterCurrency) + 1n);
  assert.deepEqual((await queries.query(freshScope(a), afterCombinedUpdate, priceSql)).rows, [{ price: 90, currency: "USD" }]);

  await admin.knowledgeBaseDocument.update({ where: { id: a.faq.id }, data: { status: "ARCHIVED" } });
  const newA = await knowledge.version(freshScope(a));
  assert.notEqual(newA.version, a.version);
  assert.equal((await knowledge.version(freshScope(b))).version, b.version);
  await assert.rejects(knowledge.snapshot(freshScope(a), a.version), error => error.getStatus() === 409);
  await assert.rejects(queries.query(freshScope(a), a.version, "SELECT title FROM knowledge"), error => error.getStatus() === 409);
  assert.deepEqual((await knowledge.snapshot(freshScope(a), newA.version)).knowledge_base.knowledge_base, []);
});
