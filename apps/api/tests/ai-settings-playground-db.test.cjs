const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { randomUUID } = require("node:crypto");
const {
  createFixture,
} = require("./helpers/ai-settings-playground-fixture.cjs");
test("AI Settings and isolated Playground under real runtime grants", async (t) => {
  const f = await createFixture();
  t.after(f.close);
  const a = f.stores[0],
    b = f.stores[1],
    path = `/merchants/${a.id}`,
    pg = path + "/ai-playground";
  const check = async (p, token, body, status, method) => {
    const r = await f.call(p, token, body, method);
    assert.equal(r.status, status, `${p}: ${await r.clone().text()}`);
    return r.json();
  };
  const actor = await f.playground.actor(f.owner.id, f.owner.token);
  const counts = async () => ({
    customers: await f.admin.customer.count(),
    conversations: await f.admin.conversation.count(),
    messages: await f.admin.message.count(),
    issues: await f.admin.handoverTicket.count(),
    memory: await f.admin.customerMemory.count(),
    products: await f.admin.product.count(),
    decisions: await f.admin.aiActionLog.count(),
  });
  await t.test('new stores use explicit defaults without claiming a saved row',async()=>{
    const store=await f.admin.merchant.create({data:{shopName:'Fresh AI defaults',slug:randomUUID()}});
    const ownerMember=await f.admin.merchantUser.findFirstOrThrow({where:{merchantId:a.id,userId:f.owner.id}});
    await f.admin.merchantUser.create({data:{merchantId:store.id,userId:f.owner.id,roleId:ownerMember.roleId}});
    const initial=await f.settings.read(f.owner.id,store.id);assert.equal(initial.assistantName,'Chatto');assert.equal(initial.configured,false);assert.equal(await f.db.aiSetting.count({where:{merchantId:store.id}}),0);
    const saved=await f.settings.update(f.owner.id,store.id,{assistantName:initial.assistantName,policyRevision:initial.policyRevision});assert.equal(saved.configured,true);assert.equal((await f.settings.read(f.owner.id,a.id)).assistantName,'Persona A');
  });
  await t.test(
    "saved personality/rules/FAQ persist with optimistic revisions and exact source retrieval",
    async () => {
      const initial = await check(
        path + "/ai-settings",
        f.owner.token,
        undefined,
        200,
      );
      assert.equal(initial.assistantName, "Persona A");
      const saved = await check(
        path + "/ai-settings",
        f.owner.token,
        {
          assistantName: "Chatto ร้าน A",
          pronoun: "ผม / ครับ",
          tone: "polite",
          useEmoji: false,
          responseLength: "short",
          policyRevision: initial.policyRevision,
          rules: [{ text: "ตอบเฉพาะข้อมูลที่ตรวจสอบได้" }],
        },
        200,
        "PATCH",
      );
      assert.ok(BigInt(saved.policyRevision) > BigInt(initial.policyRevision));
      await check(
        path + "/ai-settings",
        f.owner.token,
        { assistantName: "Stale", policyRevision: initial.policyRevision },
        409,
        "PATCH",
      );
      assert.equal(
        (await check(path + "/ai-settings", f.owner.token, undefined, 200))
          .assistantName,
        saved.assistantName,
      );
      const faqs = await check(
          path + "/ai-settings/faqs",
          f.owner.token,
          undefined,
          200,
        ),
        updated = await check(
          path + "/ai-settings/faqs",
          f.owner.token,
          {
            knowledgeRevision: faqs.knowledgeRevision,
            faqs: [
              ...faqs.faqs,
              {
                question: "เวลาติดต่อร้าน",
                answer: "ติดต่อร้านได้เวลา 10:00 ถึง 17:00",
              },
            ],
          },
          200,
          "PATCH",
        );
      assert.equal(updated.faqs.length, 2);
      await assert.rejects(f.information.update(f.owner.id,a.id,{shopName:a.shopName,businessCategory:'other',operatingHours:a.operatingHours,revision:0}),e=>e.getStatus()===409,'FAQ updates invalidate stale legacy onboarding drafts');
      assert.ok(
        BigInt(updated.knowledgeRevision) > BigInt(faqs.knowledgeRevision),
      );
      await check(
        path + "/ai-settings/faqs",
        f.owner.token,
        faqs,
        409,
        "PATCH",
      );
      const before = await counts(),
        session = await check(pg + "/sessions", f.owner.token, {}, 201),
        requestId = randomUUID();
      const answer = await check(
        pg + `/sessions/${session.sessionId}/messages`,
        f.owner.token,
        { requestId, text: "เปลี่ยนหรือคืนสินค้าได้ไหม" },
        201,
      );
      assert.equal(answer.messages.length, 2);
      assert.equal(answer.messages[1].decision, "answer");
      assert.match(answer.messages[1].content, /7 วัน/);
      assert.match(
        answer.messages[1].content,
        /Chatto ร้าน A ขอแจ้งข้อมูลดังนี้ครับ/,
      );
      assert.ok(!answer.messages[1].content.includes("14 วัน"));
      assert.ok(
        f.state.prompts
          .at(-1)
          .merchant_rules.includes("ตอบเฉพาะข้อมูลที่ตรวจสอบได้"),
      );
      assert.equal(
        f.state.prompts.at(-1).merchant_preferences.response_length,
        "short",
      );
      const turn = await check(
        pg + `/sessions/${session.sessionId}/messages`,
        f.owner.token,
        { requestId: randomUUID(), text: "แล้วติดต่อร้านได้เมื่อไร" },
        201,
      );
      assert.equal(turn.messages.length, 4);
      assert.equal(
        f.state.requests.at(-1).request.ai_context.conversation_history.length,
        2,
      );
      const executions = await f.db.aiExecution.findMany({
        where: { purpose: "ai_playground", actorUserId: f.owner.id },
      });
      assert.ok(
        executions.every(
          (e) =>
            e.channelId === null &&
            e.customerId === null &&
            e.conversationId === null &&
            e.inboundMessageId === null &&
            e.deliveryState === "not_applicable",
        ),
      );
      assert.deepEqual(await counts(), before);
    },
  );
  await t.test(
    "same-user idempotency, other users/stores, Staff, forged scope and read-only queries",
    async () => {
      const session = await check(pg + "/sessions", f.owner.token, {}, 201),
        sid = session.sessionId;
      await check(pg + `/sessions/${sid}`, f.peer.token, undefined, 404);
      await check(
        `/merchants/${b.id}/ai-playground/sessions/${sid}`,
        f.owner.token,
        undefined,
        404,
      );
      await check(path + "/ai-settings", f.staff.token, undefined, 403);
      await check(pg + "/sessions", f.staff.token, {}, 403);
      await check(path + "/ai-settings", f.outsider.token, undefined, 404);
      const sameUserToken=await f.sessions.create(f.owner.id);
      await check(pg+`/sessions/${sid}`,sameUserToken,undefined,404);
      await check(pg+`/sessions/${sid}/messages`,f.owner.token,{requestId:randomUUID(),text:"invalid\u0000text"},400);
      await check(pg+`/sessions/${sid}/messages`,f.owner.token,{requestId:randomUUID(),text:"x".repeat(2501)},400);
      await check(
        pg + `/sessions/${sid}/messages`,
        f.owner.token,
        { requestId: randomUUID(), text: "Q", merchantId: b.id },
        400,
      );
      const requestId = randomUUID(),
        answer = await check(
          pg + `/sessions/${sid}/messages`,
          f.owner.token,
          { requestId, text: "เปลี่ยนหรือคืนสินค้าได้ไหม" },
          201,
        ),
        calls = f.state.requests.length;
      assert.deepEqual(
        await check(
          pg + `/sessions/${sid}/messages`,
          f.owner.token,
          { requestId, text: "เปลี่ยนหรือคืนสินค้าได้ไหม" },
          201,
        ),
        answer,
      );
      assert.equal(f.state.requests.length, calls);
      await check(
        pg + `/sessions/${sid}/messages`,
        f.owner.token,
        { requestId, text: "different" },
        409,
      );
      const input = f.state.requests.at(-1);
      await assert.rejects(
        f.authority.require(
          { ...input.headers, authorization: "Bearer " + "b".repeat(64) },
          "knowledge.version",
        ),
        (e) => e.getStatus() === 403,
        "completed authority cannot be replayed",
      );
      const response = await f.call(pg + "/sessions", f.owner.token, {});
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      assert.equal((await f.call(pg + "/sessions", "", {})).status, 401);
    },
  );
  await t.test(
    "disabled capabilities, scoped memory and simulated handover have no production writes",
    async () => {
      const current = await f.settings.read(f.owner.id, a.id);
      await f.settings.update(f.owner.id, a.id, {
        policyRevision: current.policyRevision,
        capabilities: {
          ...current.capabilities,
          answerFaq: false,
          rememberCustomerInterest: false,
        },
  });
      const before = await counts(),
        s = await f.playground.create(actor, a.id),
        r = await f.playground.send(
          actor,
          a.id,
          s.sessionId,
          randomUUID(),
          "เปลี่ยนหรือคืนสินค้าได้ไหม",
          new AbortController().signal,
        );
      assert.equal(r.messages.at(-1).decision, "handover");
      assert.equal(
        f.state.requests.at(-1).request.ai_context.conversation_history.length,
        0,
      );
      assert.equal(
        f.state.requests.at(-1).request.policy.allows_knowledge_evidence,
        false,
      );
      assert.deepEqual(await counts(), before);
      await f.settings.update(f.owner.id, a.id, {
        capabilities: current.capabilities,
      });
    },
  );
  await t.test(
    "pending reset cancels authority, global admission is bounded, and write SQL is rejected",
    async () => {
      const s = await f.playground.create(actor, a.id);
      f.state.wait = true;
      let entered;
      const waiting = new Promise((r) => (entered = r));
      f.state.entered = entered;
      const sending = f.playground.send(
        actor,
        a.id,
        s.sessionId,
        randomUUID(),
        "เปลี่ยนหรือคืนสินค้าได้ไหม",
        new AbortController().signal,
      );
      await waiting;
      const scope = f.state.requests.at(-1),
        headers = {
          ...scope.headers,
          authorization: "Bearer " + "b".repeat(64),
        };
      assert.ok(
        (await f.authority.require(headers, "knowledge.snapshot")).policy
          .allows_knowledge_evidence,
      );
      await assert.rejects(
        f.authority.require(
          { ...headers, "x-merchant-id": b.id },
          "knowledge.snapshot",
        ),
        (e) => e.getStatus() === 403,
      );
      await assert.rejects(
        f.authority.require(headers, "tool.draft_mock_reply"),
        (e) => e.getStatus() === 403,
      );
      const {
          ReadonlyQueryService,
        } = require("../dist/modules/internal-ai/readonly-query.service"),
        {
          readKnowledgeVersion,
        } = require("../dist/modules/internal-ai/local-knowledge.service"),
        service = new ReadonlyQueryService(f.db),
        authorized = await f.authority.require(headers, "knowledge.query");
      await assert.rejects(
        service.query(
          authorized,
          await readKnowledgeVersion(f.db, a.id),
          "UPDATE products SET name = 'NO'",
        ),
        (e) => e.getStatus() === 400,
      );
      const another = await f.playground.create(actor, b.id);
      await assert.rejects(
        f.playground.send(
          actor,
          b.id,
          another.sessionId,
          randomUUID(),
          "test",
          new AbortController().signal,
        ),
        (e) => e.getStatus() === 503,
      );
      await f.playground.reset(actor, a.id, s.sessionId);
      await assert.rejects(
        f.authority.require(headers, "knowledge.version"),
        (e) => e.getStatus() === 403,
      );
      f.state.wait = false;
      f.state.release();
      await assert.rejects(sending);
      assert.equal(
        (
          await f.db.aiPlaygroundSession.findUniqueOrThrow({
            where: { id: s.sessionId },
          })
        ).history.length,
        0,
      );
    },
  );
  await t.test(
    "logout revokes pending tests without breaking execution foreign keys",
    async () => {
      const peer = await f.playground.actor(f.peer.id, f.peer.token),
        s = await f.playground.create(peer, a.id);
      f.state.wait = true;
      let entered;
      const waiting = new Promise((r) => (entered = r));
      f.state.entered = entered;
      const sending = f.playground.send(
        peer,
        a.id,
        s.sessionId,
        randomUUID(),
        "เปลี่ยนหรือคืนสินค้าได้ไหม",
        new AbortController().signal,
      );
      await waiting;
      const input = f.state.requests.at(-1);
      await f.sessions.revoke(f.peer.token);
      await assert.rejects(
        f.authority.require(
          { ...input.headers, authorization: "Bearer " + "b".repeat(64) },
          "knowledge.version",
        ),
        (e) => e.getStatus() === 403,
      );
      f.state.wait = false;
      f.state.release();
      await assert.rejects(sending);
      const replacement = await f.sessions.create(f.peer.id);
      assert.ok((await f.sessions.profile(replacement)).user.id === f.peer.id);
    },
  );
});
