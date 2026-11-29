# Chatto Rebuild — Part 06: Implementation Roadmap, Execution Strategy & Validation Gates

## 1. Executive Summary

เอกสารนี้เป็นแผนดำเนินงานภาษาไทยสำหรับ Phase 2 เท่านั้น สร้าง roadmap ครบ 10 Implementation Phases (P0–P9) โดยใช้ P Web/NestJS/PostgreSQL เป็น foundation และ selectively transfer M Backend QA/Ollama/Qwen3.5:9b/BGE-M3/1024/RAM retrieval ไม่ใช้ integration derivative เป็นฐาน ไม่เริ่ม implementation และไม่รับรอง production readiness

APPROVED REQUIREMENT: A01–A11, PD01–PD04 และ APPROVED TECHNICAL BASELINE: G01–G11 มาจากคำสั่ง Project Owner ใน Part 06 การอนุมัติ package เปลี่ยน disposition ของ preferred technical directions แต่ไม่เปลี่ยน historical ADR status ใน Part 05 และไม่ใช่ runtime pass การ harden เพิ่มใน AR01–AR08 ด้านล่างเป็น PROPOSED IMPLEMENTATION DETAIL ต้อง review ก่อน phase ที่ใช้

ข้อเสนอหลัก: แยก authorization/decision/resource/delivery state ใน AiExecution เดิมที่เสนอ; ใส่ operation/required-fact descriptors และ Backend checkpoint ก่อน disclosure; ผูก normalized chunks กับ original UTF-8 source; ใช้ monotonic Merchant.aiPolicyRevision ร่วม policy hash ป้องกัน ABA; รับคืน capacity เมื่อมี terminal proof ของงานทุกชนิดเท่านั้น; ใช้ H-A transaction และ narrow handover reservation; General Knowledge ไม่มี merchant callback/context และยังมี model-dependent semantic release gate

Critical path: P0 → P1 → P2 → P3 → P4 → P5 → P7 → P8 → P9 โดย P6 แตกแขนงหลัง P5 และ join ก่อน P8; G03 non-browser principal/consumer evidence อาจทำให้ P6 กลายเป็น critical path อีกเส้น จุดเสี่ยงสูงสุดคือ P3 authority/draining, P4 SQL/evidence, P5 semantic correctness และ P7 decision/delivery

ผลวิเคราะห์ source: dev เป็น descendant ของ P (0 commits ด้าน P/6 ด้าน dev) และ tree ปัจจุบันตรง P จริง แต่ future branch ต้องเริ่ม exact P ตาม requirement รายงานนี้ map ทั้ง 211 responsibility entries ซึ่งครอบคลุม 188 literal existing paths / 208 branch+commit+path identities ไม่ใช่ 211 unique changed files รายละเอียด counts/conditional collisions อยู่ §23

Runtime Validation Groups V01–V15 ยัง PENDING ทั้งหมด ไม่มี build/test/migration/model/network execution ในงานนี้ offline checkpoint ไม่ให้เปิด live AI; production acceptance ต้องผ่านทุก applicable gate พร้อม owner-approved measured quality/performance thresholds และ rollback drill

## 2. Inspection Metadata and Source Baselines

วันที่ 28 พฤศจิกายน 2026, Asia/Bangkok; workspace C:/Users/User/Chatto-AI-Commerce-Assistant-1. ตรวจ output conflict ก่อนเริ่มแล้วไม่พบ 06_IMPLEMENTATION_ROADMAP.md. ขอบเขตการเขียนมีเพียงรายงานนี้ ไม่มี helper/temp files

| รายการ | ค่า baseline |
|---|---|
| Current branch | dev |
| HEAD | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| P branch / commit | feature/multi-tenant / d936580c06f7af8ef27fc14da7c57a2edf5a28e7 |
| M branch / commit | feature/mcp-confidence-guardrail / 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| P tree / current HEAD tree | 24ebb3df75e3a06e471fb0eb66fcde86cd4f6252 |
| M tree | 48a32de81a188c449e10ecd8cebeb180a8d27f85 |
| P/M merge-base | 8759b6f543aaf9432385364cbd5787a47c857f5e |
| Tracked entries / pre-existing files | 389 / 394 |
| Tracked modifications / staged changes | ไม่มี / ไม่มี |
| Existing untracked files | reports 01–05 เท่านั้น |
| Git index SHA-256 (raw bytes) | AC3A846E90675AA477D67AB8ECB597536A95B50830AD0B024D45730110C8ACC5 |
| Git refs | 11 refs; full list และ comparison ใน §35 |
| Source inspection | read-only Git show/ls-tree/diff/log/rev-parse/merge-base/rev-list; ไม่ checkout/fetch |
| Baseline protection | SHA-256 ของ 394 existing files, refs และ index เก็บใน memory; enumerate filesystem ก่อน/หลัง |
| Runtime execution | 0 builds, 0 tests, 0 migrations, 0 model calls/downloads, 0 Docker/service actions |

Git ownership mismatch จัดการด้วย per-command safe.directory และ GIT_OPTIONAL_LOCKS=0 โดยไม่เปลี่ยน global/local config. Remote-tracking refs ที่มีในเครื่องตรง pinned hashes ไม่อ้างว่านี่คือ remote server state สด

อ่านไฟล์อ้างอิงทั้งห้าแบบ full-file รวม appendices/schema/diagrams/registers; full-file structural traversal และ extracted registers ตรวจ counts/paths/ranges ซ้ำกับ pinned Git blobs ไม่ถือคำแนะนำเก่าว่าเป็น source fact. Report 02 กล่าวถึง workspace/branch อีกช่วงและ Part 01 unavailable ในเวลานั้น เป็น HISTORICAL EVIDENCE ไม่ใช่สภาพปัจจุบัน. Hashes และ source blob identities ใน §34–35

VERIFIED SOURCE FACT ใช้กับ original declaration/control flow เท่านั้น; APPROVED REQUIREMENT ใช้ A/PD; APPROVED TECHNICAL BASELINE ใช้ G; PROPOSED IMPLEMENTATION DETAIL ใช้ target fields/files/transitions; CONDITIONAL ใช้ข้อที่ยังต้อง evidence/approval; DEFERRED ใช้งานนอกขอบเขต; HISTORICAL EVIDENCE ใช้ผลเก่า; UNVERIFIED ใช้ runtime ที่ยังไม่วัด. P/M ทุกแห่ง resolve เป็น full branch+commit ในตารางนี้; E01–E42 resolve path/symbol/line ranges ใน §34

## 3. Approved Architecture Constraints

| ID | Constraint และการรักษา | Implementation Phases / validation |
|---|---|---|
| A01 | KEEP complete P frontend/UI/UX/routes/forms/assets/current API consumers; ไม่มี redesign | P0,P8; V01–V04,V07 |
| A02 | P Backend/database/history/tenant constraints เป็นฐาน; additive migrations | P0,P2–P4,P7; V02–V04,V11 |
| A03 | M Backend QA เป็น primary; ไม่ downgrade ไป Inline | P1,P5–P7; V01,V05,V14 |
| A04 | ปิด cloud execution ตั้งแต่ isolated rebuild แรก; remove closure; local-only rollback | P0–P1,P5–P9; V01,V13,V15 |
| A05 | คง Ollama/qwen3.5:9b/bge-m3, options และ 1024 initial baseline; ตรวจ actual digest | P1,P5,P8; V10,V12,V13,V15 |
| A06 | RAM index เดิมและ algorithm constants; ไม่เพิ่ม vector DB | P4–P5,P8; V10–V12,V15 |
| A07 | MCP SDK, 10 tools, 2 static resources, 3 templates คงครบและ authorized | P1,P6,P8; V02,V06,V14 |
| A08 | UI/DTO/normalization/settings ทั้งหมดคงเจตนา; enforcement หลายชั้น | P1,P3–P7; V05–V07,V09 |
| A09 | NestJS authority ของ tenant/member/channel/data/decision/send | P2–P4,P6–P7; V02,V06,V11,V14 |
| A10 | Phase 2 เท่านั้น; ไม่เติม scaffold/commerce/publishing/console | P0–P9; scope review ทุก checkpoint |
| A11 | คง tests/gold/provenance; ไม่ลด assertions เพื่อให้ผ่าน | P0–P9; V01–V15 |

Repository AGENTS.md เรื่อง Phase 2.2/2.3/2.4 ยังคงมีผลกับ future coding: roadmap stages P0–P9 เป็น integration work packages ไม่ใช่การประกาศผ่าน product milestone นั้น การปรับ real LINE/RAG ในอนาคตต้องมี checkpoint ที่ยืนยัน milestone authorization; Part 06 ไม่มีการ implement LINE/OpenAI/RAG ใด ๆ และ target ไม่อนุญาต real OpenAI

## 4. Approved Product Decisions

| ID | ข้อกำหนดที่อนุมัติ / implementation consequence | Phases / gate |
|---|---|---|
| PD01 | General Knowledge เป็น local response class ที่ Backend preauthorize แยก; pure general เท่านั้น; failed merchant retrieval ไม่มี route upgrade | P3,P5,P7; AR05,V05,V07,V09,V15 |
| PD02 | Backend QA primary; Inline retirement หลัง dependency+consumer closure; deterministic mock/confidence และครบ 10+2+3 capabilities คงอยู่ | P1,P5,P6; AR04,G09,V14 |
| PD03 | Import ยังคง DRAFT; AI อ่าน owned ACTIVE products+ACTIVE variants/KB; controlled ACTIVE fixtures; ไม่มี publishing/auto-activation | P2,P4,P5,P8; V03,V09,V11 |
| PD04 | คง original evidence/quotes/canonical facts/conditions; finite authored presentation; ไม่มี free LLM rewrite หลัง binding/translation subsystem | P1,P4,P5,P7; AR03,V07,V09,V10 |

ข้อเท็จจริงร้านที่ขาดหลักฐานต้อง clarify/handover. Language เปลี่ยน authored labels เท่านั้น ไม่แปลง English source quote เป็น Thai quote. Fallback handoff_immediately/notify_and_handoff ใช้ bounded fixed notices ที่ current lifecycle อนุญาต. Memory ไม่ขยาย CustomerMemory persistence

## 5. Technical Design Baseline Disposition

| Gate | Current disposition หลังคำสั่ง Part 06 | Phase / evidence ที่ยังต้องได้ |
|---|---|---|
| G01 | APPROVED TECHNICAL BASELINE strict chatto.local.v1 บน route เดิม; consumer compatibility CONDITIONAL | P0 inventory,P1 schema,P6 closure; หาก coexist จำเป็นต้อง approve versioned route ก่อน breaking deploy |
| G02 | APPROVED typed AiExecution/opaque capability/unique logical decision; AR01/AR06/AR07 schema amendments PROPOSED | P2–P3; migration/grants/restart/deletion tests และ retention approval |
| G03 | APPROVED Backend-controlled MCP gateway/P session membership | P6; non-browser credential/delegation + external clients ยัง BLOCKER ไม่เลือก credential แทน owner |
| G04 | APPROVED conservative policy/finite presentation/separate general | P3–P5; AR02/AR05 semantic negative cases ต้องผ่าน; tighter design ต้อง approve หากไม่ผ่าน |
| G05 | APPROVED explicit unknown/zero/currency/completeness | P4–P5; ไม่ขออนุมัติ NULL/currency direction ซ้ำ แต่ fixture/domain interpretation ที่ไม่ครอบคลุมต้อง owner resolve |
| G06 | APPROVED H-A + narrowly owned outbound reservation | P7; locking/crash/401/unknown delivery evidence ยัง PENDING |
| G07 | APPROVED deadlines/admission/draining direction; 14/15/20s,1 active/4 queue เป็น experimental baseline | P3,P5,P8; terminal proof/runtime reset/thresholds UNVERIFIED |
| G08 | APPROVED revision/consistent snapshot/existing RAM | P2,P4–P5; trigger/exact-role/race/identity tests |
| G09 | APPROVED conditional Inline retirement evaluation ไม่ใช่ unconditional delete | P0,P6; consumer/dependency closure + all protocol tests |
| G10 | APPROVED P infrastructure/local-only foundation | P1,P8; actual model/topology/build/dependency/readiness evidence |
| G11 | APPROVED current measured validation requirement | P8–P9; quality/performance operational thresholds TBD จนวัดและ owner approve |

D01–D17 historical statuses ใน Part 05 ไม่แก้ย้อนหลัง; current disposition crosswalk ใน §32. Approval ของ G ไม่ทำให้ migrations applied, configured model verified หรือ runtime tests passed

## 6. Architecture Review Closure AR01–AR08

ทุก resolution ต่อไปนี้เป็น specification amendment ภายใน Part 06 เท่านั้น ไม่แก้ Part 05/source และไม่อ้างว่า runtime defect ทุกข้อเกิดขึ้นแล้ว ต้องให้ owner รับรอง hardening package ก่อน P2/P3 ที่ใช้ schema/authority ใหม่ จุดที่ยังไม่มี evidence เป็น blocker ตามคอลัมน์ validation

### AR01 — Separate authorization, decision, resource ownership and delivery

ใช้ AiExecution ที่เสนอเดิมเพียง table เดียว เพิ่ม typed dimensions และ bounded operation/evidence JSON ไม่เพิ่ม lifecycle table อีกชุด ให้ Backend เป็น sole durable writer; AI worker รายงาน observed facts ผ่าน fenced control channel

| Dimension | States | Allowed transitions / owner |
|---|---|---|
| authorizationState | issued, live, revoked, expired, closed | Backend issued→live หลัง claim; issued/live→revoked เมื่อ policy/member/channel/human/pause เปลี่ยน; issued/live→expired เมื่อ work deadline; live→closed เมื่อผลยอมรับ/จบงาน; revoked/expired/closed ไม่มีทางกลับ live |
| decisionState | pending, validating, accepted, rejected, failed, suppressed, not_applicable | Backend pending→validating เมื่อรับ result ที่ยังทัน; validating→accepted/rejected/failed/suppressed; pending→failed/suppressed เมื่อไม่มี valid result; MCP tool/resource ใช้ not_applicable; accepted immutable และ duplicate คืน existing association |
| resourceState | not_required, queued, owned, draining, released | admission owner not_required→queued/owned เฉพาะงานใหม่; queued→owned เมื่อมี slot หรือ queued→released เมื่อถอนและไม่มี child operation; owned→draining เมื่อ cancel/expiry/worker หาย; owned/draining→released เฉพาะ terminal proof; released ห้าม reacquire สำหรับ execution เดิม |
| deliveryState | not_applicable, unreserved, reserved, sending, delivered, rejected, unknown, suppressed | Backend unreserved→reserved เฉพาะ accepted logical decision; reserved→sending ภายใต้ send authorization หรือ reserved→suppressed; sending→delivered/rejected/unknown; crash หลัง provider attempt ถือ unknown; terminal delivery ไม่ retry |

ก่อน admission ค่า resourceState=not_required หมายถึงยังไม่มี ownership; หากต้องใช้ compute ต้อง atomically transition queued/owned ก่อนเริ่ม operation. authorization/decision ไม่ได้เป็น alias ของ resourceState. MCP deterministic tool อาจไม่ใช้ Ollama แต่ต้อง account CPU/callback ที่เริ่มจริงด้วย

Atomic requirements: claim/fence/runtime slot ภายใต้ per-runtime advisory transaction และ execution row CAS/version; revocation + policy revision serialization; acceptance+logical key+audit+ticket+transition+reservation ใน H-A transaction; terminal release ใช้ owner fence/runtime epoch + operation ledger และ release CAS แบบ idempotent. ห้าม worker update DB โดยตรง และห้าม acceptance/revocation update outstanding count เป็น 0

Invalid transition ตอบ conflict และไม่ทำ side effect เช่น revoked→live, accepted→accepted พร้อม payload ใหม่, released→owned, reserved โดยไม่มี accepted decision, provider-terminal=false แต่ release=true. Duplicate terminal report เดิมตอบ current release state โดยไม่คืน slotซ้ำ; mismatched owner/fence ปฏิเสธ

Invariant examples: (revoked,accepted,draining,reserved) เป็นไปได้หลัง settings edit: suppress reservation, retain runtime slot. (expired,failed,draining,unreserved) เป็นไปได้หลัง timeout: HTTP คืนแล้วแต่ capacity ยัง occupied. (closed,accepted,owned,delivered) เป็นไปได้หากมี shared child work เหลือ: delivery สำเร็จไม่ปล่อย slot. ไม่มี transition ใดอนุมาน inference หยุดจาก HTTP completion/decision acceptance

Restart: reload durable dimensions; freeze admission ของ runtime ที่มี owned/draining unresolved; ไม่ reissue capability/replay LINE inference; lease expiry ไม่เปลี่ยนเป็น released. รับ late terminal control ของ old bound owner ได้เมื่อ fence/runtime epochยังตรง แต่ data/decision ยัง denied. Recovery ที่ย้าย ownership ต้อง sealed recovery procedure AR06

Terminal record สำหรับ retention ต้อง authorization ไม่ live/issued, decision terminal/not_applicable, resource released/not_required และ outstanding ทุกชนิด=0, delivery terminal/not_applicable. BEFORE DELETE guard บน merchant/execution ป้องกัน cascade/cleanup ทำ ownershipหาย รวม queued/build anchors; optional parent referencesต้องไม่ cascade live resource row. Retention durations/data minimization เป็น owner decision; หลัง terminal จึงล้าง sensitive ledger ตาม policy แต่คง minimal audit/decision/reservation/ticket association ที่ต้องใช้ reconciliation. ไม่ใช้ TTL ลบเพื่อคืน capacity

Validation: V06,V11,V12,V14 ครอบคลุมทุก edge และ cross-product ตัวอย่างข้างบน; crash/restart/delete/race duplicate release ต้องไม่มี free-slot drift

### AR02 — Operation and required-fact descriptor contract

แยก semantic operation จาก transport permissions (knowledge.query/tool.*). Closed SemanticOperation enum ที่เสนอ:
greeting, catalog.describe, catalog.price, catalog.availability, catalog.count, catalog.aggregate, catalog.recommend, catalog.compare, catalog.related, knowledge.faq, knowledge.policy, knowledge.promotion, memory.context, general.explain, clarify, handover.
ไม่มี payment/order/refund/inventory-write operation; การอธิบาย payment_policy เป็น knowledge.policy แบบ read-only

OperationDescriptor = descriptor_version=operation.v1, plan_id UUID, question_digest SHA-256, route rag/sql/hybrid/clarify/general/deterministic, operations[] (distinct enum; bounded≤8), subquestions[] (≤8), entity_bindings[], required_facts[], requested_scope, optional sql_digest. Backend ออก authorized_plan_id และ descriptor_digest หลังตรวจ ไม่ใช้ plan_id จาก model เป็น capability

Subquestion มี id, exact question span offsets, operation, entity_refs[], required_fact_ids[]; ทุกสาระของ compound questionต้องถูก cover หรือคืน clarify/handover ทั้งคำตอบ ไม่แสดง partial answer ว่าครบ. EntityBinding มี ref, kind product/variant/knowledge, mention literal+input offsets, resolution unresolved/unique/ambiguous, canonical product_id/variant_id/source_id nullable, constraints (SKU/color/size/brand), candidates bounded. Ambiguous ID ห้ามเดาหรือใช้ first row; resolution ต้องมาจาก authorized Backend evidence/history ที่อนุญาต

RequiredFact = id, subquestion_id, domain catalog/knowledge/general, entity_ref?, field enum name/description/brand/category/variant_identity/price/currency/available_qty/product_count/variant_count/aggregate_value/policy_text/conditions/exceptions/general_explanation, quantifier single/all/top_n, aggregate enum none/count/sum/avg/min/max, unit?, currency_scope[], completeness_required boolean, evidence_kind exact_span/canonical_row/none_general, conditions_required[]. Runtime validation ผูก aggregate/units/entity/variant; model ไม่กรอก known=true เพื่อสร้าง fact

Placement:
1. ChatRequest มี immutable purpose/response_class/request digest/policyRevision และคำถามที่ trusted Backend บันทึก; descriptor ยังไม่เกิดก่อน Planner.
2. PlannerPlan ใน AI เพิ่ม operation_descriptor/required_facts จาก M route/sql/search_query.
3. CheckpointRequest stage=authorize_operation มี descriptor + candidate SQL digest; Backend ตอบ authorized_plan_id/descriptor_digest/authorized operations/facts หรือ denial.
4. Version/Snapshot/Query/EvidenceUse requests ต้องมี authorized_plan_id/descriptor_digest; Query มี descriptor+sql digest cross-check; receipts ผูก digest และ requested scope.
5. ChatResponse มี authorized_plan_id/descriptor_digest + satisfied_fact_ids/claim bindings; Backend ตรวจทุก required fact และไม่ยอมให้ response ลด required setเอง.
6. MCP gateway สร้าง descriptor จาก tool/resource semantics และ current question/args; ไม่รับ unrestricted operation จาก client; general scopeไม่มี retrieval descriptor

Backend checkpoint ตรวจ independently: current policy/8 caps, immutable user question/history referents, entity resolution, AST ทุก referenced field/clause, output topology (comparison≥2 entity/aggregate/count units), RAG source domain และ exact facts ที่กำลังจะเปิดเผย. SQL AST ที่ปลอด syntax ยังต้อง operation gate; RAG prose ที่เกี่ยวกับราคา/stock/promotion ต้องอยู่ใน authorized domain แม้ค้นด้วยคำว่า FAQ. Custom rules/model label/general label ไม่เพิ่ม permissions. ถ้า semantics ระบุอย่างปลอดภัยไม่ได้ให้ clarify/handover ก่อน disclosure

การจับ arbitrary natural-language semantics ไม่ใช่ deterministic security theorem: แบบจำลองอาจ mislabel และ keyword ไม่ครอบคลุมทุก paraphrase. Deterministic guarantees คือไม่มี data query/receipt/use เมื่อ descriptor/policy/AST/domain checksไม่ผ่าน และ outputถูกจำกัดตาม authorized facts; semantic test failures ยัง block release. ห้ามแก้ด้วยเชื่อ label หรือเพิ่ม relaxed fallback

Negative suite: stock request mislabeled catalog.describe; compare แบบอ้อม “ตัวไหนคุ้มกว่า”; price ผ่าน COUNT WHERE/HAVING/ORDER; recommend disguised FAQ; “อันนั้น” จาก historyที่ถูกปิด; mixed Thai/English stock+shipping; subquestionหล่น; renamed aggregate units; related/recommend disabled; obfuscated SKU/Unicode/spacing; tool supplied_context bypass; General label แทรก merchant claim. ทุก disabled capability ต้องมี paraphrase/history/warm-cache/compound negative cases V05–V09,V14

### AR03 — Original evidence versus normalized retrieval

VERIFIED SOURCE FACT: M document-chunker normalizeText ใช้ NFKC/whitespace และ combine/overlap; hashesเดิมผูก normalized chunk ไม่ใช่ original text (E32, M rag/document-chunker.ts L37–92,L95–end). คง algorithm/IDs/rank representation เพื่อรักษา retrieval regression แต่เพิ่ม immutable provenance sidecar

| Field | Authoritative meaning / production |
|---|---|
| original_source_text / original_source_hash | exact UTF-8 exported source body ก่อน normalization; Backendอ่าน owned ACTIVE sourceใน snapshot; SHA-256 raw bytes |
| normalized_retrieval_text / normalized_chunk_hash | output chunker เดิม; hash UTF-8 chunk_text; ไม่เรียกว่า original quote |
| source_identity | merchant + source_type + canonical source UUID + version + builder/chunker version |
| source_field_identity | product text ที่ builderประกอบจาก canonical fields แยก constructed export จาก merchant-authored KB content; ไม่อ้าง builder labels เป็นข้อความร้านเดิม |
| canonical_row_identity | query_id + product_id + variant_id หรือ aggregate operation/group/filter/currency scope + row digest; source_id aggregateไม่สร้าง UUIDปลอม |
| original_spans / normalized_spans | start/end offsets กับ encodingที่ระบุ (UTF-8 bytes + validated boundaries), exact text; Backend verify substring/hash จาก bodyจริง |
| conditions / exceptions | required-fact references และ bound source spans ที่ต้องอยู่ครบ; semantic applicability ยังต้อง validation |

Initial conservative binding: claim exact_span ต้องเป็น literal contiguous substring ของทั้ง registered normalized chunk และ original exported body พร้อม identity/offsetตรวจซ้ำ. ไม่ normalize claim เพื่อให้ผ่าน ไม่ reverse map ด้วย LLM. ถ้า NFKC/whitespace/combineทำให้ข้อความที่ต้องอ้างไม่ตรงทั้งสอง representation ให้เลือก spanที่ตรงและยังครบเงื่อนไข หรือ clarify/handover; รายงาน coverage loss ใน V09/V10/V15. ไม่ออกแบบ offset reconstruction subsystem ที่เปลี่ยน chunk algorithmโดยไม่มีเหตุผล

Thai/English tests: combining marks/Thai สระและวรรณยุกต์, decomposed/composed forms, full-width Latin/NFKC changes, U+200B/FEFF, tabs/CRLF/multiple spaces, punctuation/newlines, surrogate/emoji boundaries, mixed source languages, overlapping chunks. Overlapที่ concatenate “ท้าย chunkก่อน + newline + chunkใหม่” ไม่ใช่ contiguous original span ให้ reject; dedup source identity+original span เพื่อไม่เพิ่ม source countเทียม. เหมือนข้อความแต่ต่าง source/variantหรือคนละ merchantใช้แทนกันไม่ได้

SQL ใช้ canonical row facts ตาม types/identity/currency/null/completeness ไม่ใช่ source quotationจาก LLM. Original SQL row/query fingerprints ออกโดย Backend read transaction; final validation rechecks selected live factsแบบ boundedและ current policy. Retention ledgerเก็บ digests/selected bounded spans ไม่ persist full corpusซ้ำไม่จำกัด. Missing original sourceไม่ reconstruct; no evidence weakening เพื่อเพิ่ม coverage

### AR04 — MCP authentication and consumer compatibility

Known source inventory: P LINE respond → AiIntegrationService.chat → POST /mcp/chat (E19P L196–244,E04P); M ChatPipeline dispatch Backend QA/Inline (E11M L24–154); M app aliases /mcp/chat,/ai/chat,/mock-reply และ SDK /mcp (E10M,E14); M qa-ai-http, qa-api-integration, demo-safety และ experiment run/load เป็น script/evaluation consumers. ไม่มีหลักฐานยืนยัน external caller ใดใช้งานจริง. Static references ไม่ใช่ owner attestation ว่า consumersครบ

| Surface | Inventory record required before change | Compatibility disposition |
|---|---|---|
| /mcp/chat | ทุก API caller, scripts, payload fields, headers, timeout/score assumptions, owner | strict v1; known LINE caller adapt; external inventory pending |
| /ai/chat | code refs + external owner confirmation | strict same schema; alias contract tests |
| /mock-reply | P simple-debug shape versus M chat alias; demo/test consumers | ห้าม silently accept legacy shape/return debug; incompatible need explicit route/migration decision |
| /mcp protocol | SDK version, transports, session behavior, initialization/lists/call/read/cancel, browser Origin | Backend gateway only; preserve SDK operation semantics |
| SDK clients | repo examples/tests plus operator/customer integration declarations | ไม่ invent callers; evidence missing means G01/G03/G09 deployment blocked |
| Internal tools/resources | exact 10+2+3 registry plus callers/defaults/supplied contexts | retain local deterministic behavior and scope; no Inline dependency assumed unnecessaryจน closureผ่าน |
| Scripts/eval | all direct QaEngine/HTTP/fixture mutators in §24 | scoped auth/deadline fixtures; no production URLs |
| External callers | named owner, contract sample (redacted), auth flow, deprecation acknowledgment | UNVERIFIED; no “none” conclusionจาก repo grep |

Gateway baseline: existing P opaque session, ACTIVE user and active MerchantUser membership; verify browser Origin before stateful call; merchant selection/URI/bodyเป็น cross-check ไม่ใช่ authority. Initialize/list ต้อง principal แม้ไม่อ่าน merchant data; every call/read binds purpose/tool/resource/merchant/member and durable execution. Static policy resourcesไม่ให้ anonymous path; tenant resources require matching live membership. No browser/service token-only tenant access

Non-browser principal requires separately approved mechanism: authenticate actual user/delegated principal, provable current membership, audience/tool/resource restrictions, short bounded lifetime, revocation and rotation, replay controls, safe credential storage, SDK initialize/list/call/read/cancel compatibility. ไม่เลือก PAT/OAuth/delegation type หรือ lifetimeตัวเลขเอง; exact approvalคือ G03 mechanism+issuance+revocation+client compatibility. จนได้ design/evidence ให้ external non-browser access disabled; implementationที่ไม่พึ่งส่วนนี้ทำต่อได้ แต่ full intended releaseยัง blocked

Transport close/cancelไม่คืน inference slot; authenticated cancelเฉพาะ requestที่ตนเป็นเจ้าของ. Gateway translates SDK errors safely, never leaks capability/session/internal headers. P session expiry/logout/member revocationหยุด new operation/use; protocol reconnectต้อง new authorization ไม่ revive executionเก่า

### AR05 — General Knowledge semantic boundaries

Deterministic boundaries: Backend preauthorizes response_class=general_knowledge ก่อน generation; allowed operations เฉพาะ execution.checkpoint/general.generate; no knowledge.version/snapshot/query/evidence.use/tools/resources/merchant data. Project model inputจาก allowlisted current question + finite language/tone/length/emoji preferencesเท่านั้น ไม่มี customer history, merchant corpus, custom rules, store name, IDs, credentials, capability หรือ arbitrary assistant-name/pronoun textเข้า model. Trust metadataใน transportไม่กลายเป็น context

Merchant QA execution ไม่มี transition/permissionให้ general.generate เมื่อ retrieval fail แม้ fallback settingเป็น general_knowledge. General response claims=[],sources=[],merchant_evidence_verified=false, confidence.semantics=acceptance_gate,evidence signal=0; authored labelบอกข้อมูลทั่วไปไม่ใช่ข้อมูลร้าน. acceptance=1 ไม่หมายถึง evidence certainty/truth probability. Malformed/disallowed outputไม่ repair promptแบบเปิดกว้าง

Semantic classifier/output checksยัง model/heuristic dependent: “ผ้าฝ้ายคืออะไร” อาจ eligible; “เสื้อตัวนั้นผ้าฝ้ายไหม”/“ร้านนี้…”/mixed question ไม่ eligible; unresolved pronoun/history referentให้ clarify. ไม่ส่ง historyเข้า general modelเพื่อแก้ referent; Backendคัดกรอง referentด้วย owned policy-eligible historyก่อนเลือก class และ denyหากไม่แน่ใจ

V05/V07/V09/V15 matrixต้องมี pure general, named merchant facts, missing evidence, product referentsจาก history, mixed general+merchant, prompt injectionในคำถาม/Unicode, obfuscated shop claims, capability bypass, Thai/English paraphrases และ outputที่แอบอ้างราคา/stock/policyแม้ label general. Instrument callback count=0 และ corpus/history input absenceอย่าง deterministic. Blind held-out semantic casesกับ owner reviewต้องผ่านทุก declared negative case. หาก fail ให้ release BLOCKED จน tighter boundaryได้รับ approvalและ retest; ไม่ลบ setting/เปลี่ยนความหมายเงียบ ๆ และไม่กล่าวว่า finite suiteพิสูจน์ universal semantic safety

### AR06 — Runtime capacity and terminal proof

Owner identity = runtime_id + runtime_epoch + execution_id + worker_id + owner_fence. Backend reserveก่อน dispatch; worker register operation_id/kind/parent build/provider request correlation (ไม่มี prompt/secret) ก่อนเริ่ม I/O. Operation kinds generation, embedding, sql_statement, backend_callback, cpu_stage, shared_index_build; track countsแยกและ started/terminal/uncertain. “max outstanding=3” ใน Part05 ใช้เป็น provider concurrency capเท่านั้น ไม่ใช่จำนวน callback/SQL/shared workทั้งหมด

ReleaseRequest แก้เป็น typed operation terminal observations + outstanding_by_kind + resource_state + terminal_proof refs, ไม่เชื่อ scalar provider_terminal=true อย่างเดียว. Generationทีละ1, embedding batch≤3, รวม provider outstanding≤3; SQL≤1, callback≤1 และ bounded CPU/build owner ต่อ execution. Parent shared-buildเป็น ownership anchorไม่ double-count child provider slots; ledger compacts terminal entriesด้วย monotonic sequence/summary แต่ห้ามลืม outstanding entryที่ยังไม่จบ. Exact total bounds/schemaใน P1/P3 ต้องตรวจ cross-fields ไม่ derive zeroจาก HTTP state

| Observed event | Terminal proof / capacity consequence |
|---|---|
| API/AI HTTP complete หรือ abort | ไม่พิสูจน์ providerหยุด; resource owned/drainingคงเดิม |
| cancellation requested / expired lease / worker disconnect | ขอหยุดเท่านั้น; fenceห้าม new work; retain slot |
| Ollama response | ต้อง observed complete terminal result/body ของ registered operation ไม่ใช่แค่ status/header; partial body/connection errorยัง uncertain |
| Embedding result | valid terminal result/errorที่พิสูจน์ operationจบของ exact local runtime; resultผิด dimensionทำ fact failureได้ แต่ transport failureไม่พิสูจน์ computeหยุด |
| DB timeout/cancel | ต้อง driver/server statement completion acknowledgment/settlement; promise race/transaction client timeoutอย่างเดียวไม่เท่ากับ SQLจบ |
| Shared build | waiter cancellationลด waiter count; ownerยังถือ child work; last valid waiterหายขอ cancelและ drain; valid waiterอื่นไม่ถูกตัด |
| AI worker exit | ไม่พิสูจน์ Ollama/DB/shared workจบ |
| Runtime process exit/reset | ใช้ได้เมื่อ operatorยืนยัน actual runtime processes/childrenหยุดและ old operationsทั้งหมดสิ้นสุด; AI worker restartไม่เทียบเท่า runtime reset |
| Loaded model/health/API ps | ไม่ใช่ proofว่า inferenceไม่มีงาน |
| Actual slot release | all registered operations terminal/settled + no shared ownership outstanding + current fence/epoch CAS; idempotent once |

Recovery: disable admission → enumerate durable owned/draining/ledger and shared waiters → request cancel/collect terminal evidence → หากยังไม่รู้ ให้ unavailable ต่อและ owner/operatorดำเนิน approved resetของ exact runtime → verify process/service boundaryหยุดจริง, outstanding DBจบ, ไม่มี unaccounted caller → seal recovery record/evidence + increment runtime epoch/fenceภายใต้ runtime lock → mark old resource releasedครั้งเดียว → probe readiness → allow admissionใหม่. ไม่ resetด้วยลบ AiExecution/counters. Unknown deliveryไม่ retryแม้ runtime recoverแล้ว

Initial designใช้ AiExecutionเป็น durable anchorรวม shared-build ownership ไม่มี extra tableจำเป็น; waiter references boundedและแต่ละ executionต้อง live reauthorize. หาก future topologyต้องแชร์ workข้าม runtime/independent maintenance ownerจน representationนี้ไม่เพียงพอให้ blocker/owner review ไม่เพิ่ม service/tableอัตโนมัติ. Non-Chatto Ollama callersต้องปิด/ร่วม admission หรือถือ capacity proof unresolved. Retention/delete guardคง ownerแม้ requestหมดสิทธิ์หรือ parent cleanup. V12 live provider termination/reset/duplicate release/restart/fencing tests required; original Ollama clientมี timeoutแต่ไม่มี proofชุดนี้ (E26M L5–20,E27M L98–119)

### AR07 — Policy revocation and ABA prevention

Canonical hashเพียงอย่างเดียวไม่พอ: executionจับ A, เปลี่ยน B แล้วกลับ A ก่อน callbackทำให้ hashเท่าเดิมได้. นี่เป็น PROPOSED architecture hardening ไม่ใช่รายงาน verified exploited runtime defect

เพิ่ม Merchant.aiPolicyRevision BigInt NOT NULL default0 (decimal stringใน JSON) บน existing Merchant เพื่อครอบ merchantที่ยังไม่มี AiSetting; ไม่มี third model. Capture revision+canonical exact profile hashเมื่อสร้าง execution; ทุก callback/cache receipt/final decision/reservation/sendต้อง revisionเท่าปัจจุบันและ authorizationไม่ terminal. Revoked executionไม่มีทางกลับliveแม้ hashเหมือนเดิม

DB triggersสำหรับ policy-affecting AiSetting changes และ MerchantAiRule insert/update/delete/enable/order/text/parent move increment affected merchant revisionsใน transactionเดียว; enabled/activation/pause transitionsครอบด้วย writer coordinationและ separate activation epochยังคงอยู่. Multiple incrementsใน settings transactionยอมรับได้; ไม่ใช้ timestamp/hash equalityเพื่อ collapse A→B→A. No-opที่ไม่มี actual protected-field changeไม่จำเป็นต้อง increment แต่ explicit successful change/back changeต้องเพิ่มทุกครั้ง. Legacy storeRules/rulesConfigured/default source changesอยู่ใน policy field set. ห้าม trigger merchant.updated_atทั่วไปทำ revisionวนซ้ำ

Runtime writersทั้ง settings/rules/activation/channel rotation/coordinator/revokerใช้ lock orderเดียว (§13/§20) และ revision transaction. Maintenance/direct SQL writerต้องใช้ protocolหรือทำเมื่อ admissionหยุด+drained; ไม่ให้ undocumented writer bypassโดยการ update child rule. Child-to-parent ownership/cascade semanticsต้องทดสอบก่อน enforce. Increment failure rollbackทั้ง setting/rule change ไม่ commit policyโดยไม่เปลี่ยน revision

Concurrent callbacks serializeกับ writerผ่าน authorization barrier; operationที่ linearizeก่อน editอาจได้ข้อมูลที่ authorized ณเวลานั้น แต่ evidence/use/decision/sendหลัง editต้อง deny. In-flight evidenceและ warm cacheไม่ได้สิทธิ์จาก content hash; corpus numeric embedding reuseได้เฉพาะ identity แต่ authorized view/receiptsต้องใหม่. Final accepted decisionไม่กลับ pending; reservationเก่า suppressเมื่อ revisionเปลี่ยน. Pause→reactivateใช้ทั้ง revisionและ activation epoch จึงไม่ revive old job

V07/V11/V12/V14: A→B→Aทุก setting/custom rule, concurrent callback/acceptance/send, presentation-only edit, no-op, separate merchants, cachewarm, restart, pause/reactivation, rule reorder/delete และ maintenance writer evidence. Schema/writer amendmentsต้อง owner reviewก่อน P2/P3; G02/G04 approvalเดิมไม่ถือว่า schema amendmentนี้ถูก implementแล้ว

### AR08 — Cross-document consistency amendments

| Part05 seam / contradiction | Part06 normative resolution |
|---|---|
| S01/S03 snapshotก่อน Planner แต่ §17 plannerก่อน route retrieval | strict authorize/admit/inputguard → Planner → Backend authorize_operation → route-specific version/snapshot/query → receipts → selector/bind/render; greeting/general no merchant retrieval |
| callback schemasไม่มี operation descriptor | เพิ่ม authorize_operation checkpoint และ mandatory authorized_plan_id/digestในทุก retrieval/evidence/final result |
| combined execution stateและ Release scalar≤3 | ใช้ four dimensions AR01 + typed operation ledger AR06; ไม่มี releaseตาม decision/HTTP |
| canonical policy hashเท่านั้น | เพิ่ม monotonic revision AR07; live authorization irreversible |
| normalized quoteกับoriginal source | dual identity/hash/span gates AR03; no reconstructed original |
| General ChatRequestบังคับ full merchant settings/history | strict discriminated merchant/general model-context variants; general transportมี scope IDsได้ แต่ไม่ส่ง merchant facts/history/rulesเข้า generation; required general-safe projectionแตกต่างอย่าง explicit |
| SQL READ ONLY กับ FOR SHARE authorization locks/receipt writes | ห้าม row-lock SELECT FOR SHARE/FOR UPDATE หรือ ledger DMLใน read-only SQL transaction. ใช้ transaction-level shared advisory authorization barriers + plain live readsใน read-only transaction; all protected writers exclusive barrierก่อน row locks. หลัง SQLจบให้ short writable receipt-registration transaction reauthorize/revision-checkก่อนคืนข้อมูลแก่ AI; ไม่เปิดช่วง disclosureระหว่างสอง transaction. Exact-role/lock behaviorต้อง V08/V11พิสูจน์ |
| snapshot/version/ledger | RepeatableRead revision+eligible data snapshot; receipt/view persistแยก bounded writable stepพร้อม revision/lifecycle recheck; stale→reject ไม่ติด versionผิด |
| work vs decision deadline | AI data/model dispatch/useภายใน t0+14s; Backend acceptance/fixed trusted-job failure decisionภายใน +15s; sendภายใน +20s. การบันทึก failureไม่ต่ออายุ AI capability |
| accepted decisionปิด data permission แต่ยังต้องส่ง | sendใช้ immutable owned reservation + current job/policy/epoch/channel checks ไม่ reopen data authorization |
| H-A transitionทำ ownedJobเดิม reject | coordinator atomic accepted decision/ticket/HANDOVER_REQUESTED/exact notice reservation; narrow send predicateเฉพาะ reservationนั้น; ordinary AIยังต้อง AI_ACTIVE |
| resource ledger cleanupกับmerchant cascade | active/queued/draining guardก่อนdelete; no capacityจากcascade |
| shared runtime code package ESM/CJS | P shared ESMกับ API/AI CommonJSต้อง explicit dual runtime exports/subpath buildsก่อน reuse pure validator; ไม่ app-to-app dist import (E43) |
| migration/source ownership | P schema/history authoritative; M revision conceptใน new additive migration; shared pure extractionมี wrappers; no wholesale M Backend/schema/lock transfer |

Shared advisory barrierใน read-only transactionเป็น PROPOSED detail ต้อง validate exact PostgreSQL/runtime roleและ writer closureใน P2–P4; หากพิสูจน์ protocolไม่ได้ให้หยุด affected data path ไม่เปลี่ยน executorเป็น unrestricted read-write. ทุก diagram/schema/promptใน Part06ใช้ orderingนี้และถือ amendmentsเหนือ illustrative sequence/stateของ Part05เฉพาะ execution planใหม่

### Exact lock and recovery clarifications

VERIFIED SOURCE FACT: P LineChannelRuntimeService.locked ใช้ pg_advisory_xact_lock(hashtext("merchant-line:" + merchantId.toLowerCase())) L53–62; P settings writerใช้ hashtext(merchantId) L55–58; P activationใช้ LINE keyก่อน policy key L32–40. PROPOSED amendment: Backend canonicalize trusted UUID เป็น lowercaseก่อน lock/digest bindingทุก path แล้วใช้ keysเดียวกัน: LINE="merchant-line:"+canonicalMerchantUUID; POLICY=canonicalMerchantUUID; runtime admission="ai-runtime:"+stableRuntimeId ใน distinct fixed namespace. Writers exclusive, protected read barriers shared บน keyเดียวกัน. UUID casingไม่ให้สร้าง independent authorization lock. ใช้ SQL parameter bindingไม่ concat untrusted SQL.

Runtime epoch/reset identityเป็น recovery correlationที่ Backend/operator seal ภายใต้ runtime lock; การเปลี่ยน config/epochเองไม่ใช่terminal proof. Admissionต้องนับ unresolved owned/draining rowsของ stable runtime ID ข้ามทุกepoch ไม่ ignore old rows. Immutable per-execution capability/owner fenceเป็น acceptance checkจริง; sealed reset recordsผูก affected executionsและactual process boundaryก่อนrelease. หากไม่สามารถพิสูจน์ durable epoch/reset ownershipใน topologyจริงให้ runtime unavailableและ ownerreview แทนเพิ่มtable/maintenanceprincipalเอง.

Budget composition correction: P RequestBudget.preprocessingMs L45–49 สงวน generation15sและ prep3sบน old19s envelope. Reuseทั้ง classโดยไม่ปรับกับ work14s จะทำ prep budgetเป็น0 (INFERRED direct-composition consequence, not a current P runtime defect). IN17/N05ต้อง ADAPT existing request-budget.ts ให้ absolute work deadline/stage remaining budgets; reuse operationControl/listener cleanupได้ ไม่ copy fixed15s reserve. Generation call options/capsของ Mคง baselineแล้ว clampด้วยremaining budget. Validate cold embedding/preparation actually eligible undernewbudget V12/V15.

New-row integrity clarification: historical null-key auditsต้องไม่ถูก globalnonnull CHECKย้อนไปinvalidate. ใช้nullable unique+paired association CHECKร่วม BEFORE INSERT guardสำหรับ new ai_reply_decisionและimmutable UPDATE guardตาม§13; allnewwritersถูกบังคับunique decision โดยไม่ลบ/backfillเดาประวัติ.

## 7. Remaining Implementation Preconditions

| Precondition | Owner / exact evidence | Blocks |
|---|---|---|
| รับรอง AR01–AR08 hardening/schema/lock amendments | Project Owner + Backend/security reviewer; versioned review record | P2/P3 protected implementation; ไม่ขอ A/PD/G approvalซ้ำ |
| Complete consumer inventory | API/MCP owners; repo refs + external attestation + contract examples/redacted expectations | G01 breaking deploy/G09 Inline retirement/P6 acceptance |
| Non-browser principal mechanism | Owner/security/client owner; issuance/lifetime/revocation/delegation/SDK tests design | intended non-browser MCP release; browser-session laneทำได้ก่อน |
| Isolated validation environment | maintainer; disposable DB/local runtime/network policy/test identity/backup-restore plan | DB/model/live gates; ไม่ใช้ production credentials/services |
| Current exact migration/grants/data audit | DB owner; full P chain + legacy rows/duplicates/NOT VALID status + exact role | P2 runtime gateและ protected reads/writes |
| Verified model/runtime topology | operator; actual tags,digests,version,1024,hardware,local endpoint/access ownership | P5/P8 live runtime acceptance |
| Terminal-proof/reset runbook | operator + Backend owner; reset boundary and outstanding accounting evidence | G07/V12 runtime acceptance |
| Retention/deletion recovery governance | owner; durations, minimal audit requirements, guarded cleanup process | execution cleanup/release operations; preserve state while TBD |
| Operational thresholds | owner after P8 measurements; quality/performance/concurrency/coverage acceptable deltas | P9 release; no fabricated SLA |
| Product milestone authorization | owner; existing Phase2.2/2.3/2.4 checkpoints applicable to future LINE/RAG work | affected future code phase; roadmap itselfไม่ authorize scope expansion |

ข้อที่ต้อง evidence ไม่ขวางการจัดทำแผนนี้ ทุก implementation phaseแยก offline checkpointออกจาก runtime acceptance; offline passต้องแสดง pending gatesและ traffic remains disabled ห้ามเขียนว่า “ready”เมื่อ compileผ่านอย่างเดียว

## 8. Future Integration Branch Strategy

PROPOSED IMPLEMENTATION DETAIL — documentation only; ไม่มีคำสั่งต่อไปนี้ถูก execute ใน Part 06

Branch candidate integration/local-llm-rebuild เริ่ม d936580c06f7af8ef27fc14da7c57a2edf5a28e7 เท่านั้น. Prefer separate worktree เพื่อคง current dev/untracked studies/HEAD untouched. ปัจจุบัน dev/P treeเหมือนกันแต่ ancestryต่างกัน; ความเท่ากันวันนี้ไม่ใช่เหตุให้เปลี่ยน pinned starting commit

Future commands (PowerShell; run only in separately authorized P0, verify paths/branch absenceก่อน):
```powershell
git status --porcelain=v1 --untracked-files=all
git rev-parse HEAD
git rev-parse "d936580c06f7af8ef27fc14da7c57a2edf5a28e7^{commit}"
git rev-parse "604ffb6035f84efd9e74d935d5fab5b7f639c054^{commit}"
git show-ref --verify refs/heads/integration/local-llm-rebuild
# verify exit 1 means absent; any other failure must be investigated
git worktree list --porcelain
# Path below is a proposed sibling; future write authorization must cover it
git worktree add -b integration/local-llm-rebuild C:/Users/User/Chatto-local-llm-rebuild d936580c06f7af8ef27fc14da7c57a2edf5a28e7
git -C C:/Users/User/Chatto-local-llm-rebuild rev-parse HEAD
```

P0 ต้องตรวจ existing target directory/worktree/branch และ owner constraintsก่อนสร้าง; stopเมื่อ conflict ห้าม overwrite. หาก sibling permissionไม่ครอบคลุมให้ขอ authorizationของ exact targetใน P0 หรือเลือก isolated pathที่ ownerอนุญาต ไม่สร้าง pathใน Part06

Reports01–06 เป็น untracked workใน original workspace: record hashes, keep original filesที่เดิม; future worktreeไม่พก untracked filesเอง. คัดลอก approved reportsแบบ no-overwriteหลังตรวจ hashไป destination docs/rebuild-study หาก ownerเลือกให้ execution workspaceมีสำเนา; หรืออ่าน absolute original pathแบบ read-only. ห้ามย้าย/checkoutทับ/stash/cleanเพื่อรักษาเอกสาร. Provenance/checkpoint recordระบุวิธีที่เลือกและ hashes; prior reportsไม่แก้

Selective source transfer: ใช้ §23 work rowsเป็น allowlist; อ่าน git show M:path และ record blob ID/SHA-256 ก่อนนำไป target; reuse algorithm fileตรง ๆ เฉพาะ REUSEที่มี target allowlist; ADAPTนำเฉพาะ responsibility เช่น BE13 mergedเข้า P InternalAiService. ห้าม git merge ทั้ง M, checkout M schema/backend/LINE/auth/lockfileทั้งหมด หรือใช้ archived outputs implementation. RM01/RM03ไม่มี active replacement pathไม่ควรถ่าย cloud blobเข้า runtime

Future phase commitใน integration worktreeเท่านั้น: git add -- <reviewed explicit paths> หลัง diffและ tests; git commit พร้อม phase/checkpoint/source-provenance trailers; record resulting full commit + changed paths + pending gates. ห้าม git add . แบบไม่ review/untracked reportอัตโนมัติ. ไม่ commit broken live-enabled state. Source branch historiesไม่ rewrite; branch pointer/HEAD safety checkก่อนทุก mutation, protected source refs read-onlyตาม workflow. ไม่มี merge/push/releaseโดยอัตโนมัติจาก prompt

## 9. Implementation Strategy

เลือก 10 phasesเพื่อให้ security/data foundationsมาก่อน engineและ live delivery โดยไม่แยก algorithmเดียวซ้ำหลาย phase. Source cleanupมีสองขอบเขตชัด: P0 ปิด execution/egressจากแรก; P1 ถอน reachable cloud dispatch/configและเตรียม local/deterministic capability closure; P5–P6 integrate local engineและปิด conditional Inline closureหลัง inventory ไม่ใช้ cloudระหว่างรอ

P1/P2 สามารถทำ design review/fixture preparationอิสระหลัง P0 แต่ acceptanceของ database client/buildต้อง shared contractsพร้อม; ให้ commit serial P1→P2 เพื่อหลีกเลี่ยง schema/type churn. P3 วาง admission/deadlines/drainingพร้อม authority ไม่รอท้ายงาน. P4 ไม่มี data disclosureก่อน execution/policy operation checkpoint. P5 ทำ QA/General/evidence/presentationร่วมเพราะต้องรักษา source binding end-to-end. P6 MCPและ P7 LINEใช้ P3–P5เดียวกันโดยไม่ทำ auth/decision authorityซ้ำ. P8วัด actual local runtimeและครบ regression; P9 review evidence/thresholds/rollbackและ release decisionเท่านั้น

ทุก intermediate build: no cloud I/O; missing gate→AI unavailable/safe-disabled. Platform UI/auth/onboarding/import/feedคงทำงานตามเดิม; AIไม่พยายามเติม commerce/scaffoldเพื่อเพิ่ม coverage. Fixed safe failure/handoverยังต้อง current job authorityและ deadline ไม่ใช่ universal permissionให้ตอบลูกค้า

Entry criteriaของทุก phase: previous checkpoint evidenceครบ, current branch correct, allowed paths reviewed, unexpected dependencyไม่มี. Owner checkpointให้รายงานเป็น OFFLINE_COMPLETE_RUNTIME_PENDING หรือ RUNTIME_ACCEPTED ตาม evidence; next phaseไม่ auto-authorized ต้อง ownerสั่ง promptถัดไป. P0–P9 labelsไม่เปลี่ยน repository product Phase2 milestones

## 10. Phase Dependency Graph

```mermaid
flowchart TD
  O[Owner accepts AR amendments and scoped prerequisites] --> P0[P0 Isolation / safe-disabled baseline]
  P0 --> P1[P1 Contracts / local-only closure / build exports]
  P1 --> P2[P2 Additive database / exact grants]
  P2 --> P3[P3 Authority / policy / deadlines / admission]
  P3 --> P4[P4 Snapshot / SQL / evidence receipts]
  P4 --> P5[P5 Local QA / binding / presenter / general]
  P5 --> P6[P6 MCP gateway / consumer closure]
  P5 --> P7[P7 LINE H-A / history / delivery]
  C[Consumer and non-browser decisions] --> P6
  P6 --> P8[P8 Infrastructure / live validation / measurement]
  P7 --> P8
  R[Model identity / runtime proof / isolated DB] --> P8
  P8 --> T[Owner approves measured operational thresholds]
  T --> P9[P9 Acceptance / rollback drill / release decision]
```

Critical dependency path P0→P1→P2→P3→P4→P5→P7→P8→P9; P6→P8เป็น mandatory joinและกลายเป็น criticalหาก consumer/principal blockerช้ากว่า LINE. ไม่มี elapsed-time critical-path estimateเพราะยังไม่วัด effort/durations

Independent work: static consumer inventory, test/gold catalog, runtime environment planning, additive DDL reviewและ source provenanceสามารถเตรียมอิสระโดยไม่ enabletraffic. ต้อง sequential: schema→Prisma client→authority→authorized reads→QA receipts→H-A send; final migrations/grants→runtime integration→measurement→threshold approval. P6/P7 work streamsแก้คนละ gateway/coordinator files; shared app/module editsต้องรวมทีละ checkpointไม่ editพร้อมกันจน conflict

Orderingนี้ลด reworkเพราะ contract/security/lifecycle semanticsถูก freezeก่อน port algorithmและ network sends; baseline/test assertionsคงไว้ตั้งแต่แรก ทำให้การเปลี่ยน renderer/SQL/policyสัมพันธ์กับ goldอย่างตรวจสอบได้

## 11. Complete Phase-by-Phase Roadmap

Phase IDs ต่อไปนี้เป็น future implementation only. Exact P/M source aliasesใน §2และ per-file work rows §23. ทุก phaseมี allowlistข้างล่าง; pathsที่ไม่ได้ระบุเป็น out-of-scopeรวม source branches/previous reports/AGENTS.md. KEEP listsไม่ใช่ permissionให้แก้ไฟล์. Conditional removalของ responsibilityใน adapted fileไม่แปลว่าลบทั้งไฟล์.

### Command catalogue — future instructions only

| Code | Source-verified command / prerequisite | Disposition |
|---|---|---|
| K01 | pnpm build; pnpm --filter @chatto/shared build; pnpm --filter @chatto/config build; pnpm --filter @chatto/api build; pnpm --filter @chatto/ai-service build | มีใน P manifests E36; ห้ามรันใน Part06; future clean isolated buildหลัง safe-disabled |
| K02 | pnpm --filter @chatto/api prisma:generate | P manifest E36; future onlyหลัง approved schema; migration commandแยก maintenance controlled environment |
| K03 | pnpm --filter @chatto/api test:security / test:ai-settings / test:activation / test:messages / test:onboarding / test:store | P script namesจริง; executeแต่ละ scriptแยก ไม่ใช้ slash syntaxเป็น shell command; fixtures/runtime dependenciesตาม §24 |
| K04 | pnpm --filter @chatto/ai-service test | P/M scriptจริง; P policy suiteต้อง API compiled defaultsด้วย; M tests/contract fixturesต้อง adaptก่อน combined pass |
| K05 | pnpm --filter @chatto/api test:phase-b; test:phase-cd; test:activation:db; test:phase-b:db; test:phase-cd:db; test:security:db | ชื่อ scriptมีจริงใน P; รูปย่อหลัง semicolonเป็นชื่อ script ไม่ใช่คำสั่ง shell. DBต้อง disposable validated target/explicit runner prerequisites |
| K06 | pnpm --filter @chatto/api test | มีใน M เท่านั้น; ไม่ใช่ available P commandจน approved script union. ทางเลือก future direct node --test scripts/readonly-query.test.cjs และ scripts/ai-safety.test.cjs หลัง port/build |
| K07 | pnpm --filter @chatto/ai-service experiment:qa | มีใน M; targetต้อง port/guard fixture writer/auth; ไม่ใช่ P available script; live DB/model/file side effects |
| K08 | node apps/ai-service/dist/experiments/qa/load.js | original M executable module ไม่ใช่ root manifest script; required arguments/envตรวจ sourceก่อน future execution; current thresholdsไม่อนุมาน |
| STALE | pnpm --filter @chatto/api test:auth | P manifestประกาศแต่ tests/auth.test.cjs ไม่มีใน pinned tree; BLOCKED command ไม่ใช้เป็น auth coverage. Use actual auth/session security tests; adding dedicated testเป็น separate justified workหากต้องการ |

Proposed testsที่ยังไม่มี script: หลังเพิ่มไฟล์/buildจึงเสนอ pnpm --filter @chatto/api exec node --test tests/local-execution-lifecycle.test.cjs / tests/local-mcp-security.test.cjs / tests/local-ai-compatibility.test.cjs และ pnpm --filter @chatto/ai-service exec node --test scripts/local-policy-semantics.test.cjs. รูป slashแยกทางเลือกไฟล์; ต้องใช้ actual commandต่อไฟล์ ไม่รันคำสั่งรูปย่อ. ไม่มี proposed test:* aliasใดถูกอ้างว่า existingแล้ว

Runtime gate templates/fixtures/assertionsที่แต่ละ phaseอ้างให้รายละเอียดใน §25. ทุก phaseเก็บ actual stdout/stderr/code commit/env/fixture hashesและ failures; ไม่ใช้ชื่อ testหรือ historical passแทน result.

### P0 — Architecture checkpoint, isolated baseline และ safe-disabled candidate

| Phase metadata | Requirement |
|---|---|
| Objective / scope | สร้าง workspace จาก exact P โดยไม่แตะ original work; ปิด customer/cloud AI ก่อนเริ่ม setup |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | §7/§8 explicit future authorization and architecture preconditions |
| Approved decisions | A01–A11,PD01–PD04,G01–G11; AR package review |
| Conditional gates | §7 owner amendments, target path/branch absence, product milestone evidence |
| Relative effort / risk | MEDIUM / HIGH |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | PT01, PT02, PT03, PT04, PT05, PT06, PT07, PT08, PT09, PT10, PT11, PT12, PT13, PT14, PT15, PT16, PT17, PT18, PT19, PT20, PT21, PT22, PT23, PT24, PT25, PT26, PT28, PT29, PT30, PT31, PT33, PT34, PT36, PT37, PT38, PT39, PT40, PT42, PT43, PT44, PT45, PT46, PT47, PT48, PT49, PT50, PT51, PT52 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: apps/web/app/login/page.tsx [PT01: LoginPage]; apps/web/app/merchants/page.tsx [PT02: MerchantsPage]; apps/web/app/onboarding/[step]/page.tsx [PT03: SetupStatusPage]; apps/web/app/dashboard/layout.tsx [PT04: DashboardLayout]; apps/web/components/dashboard/merchant-owner-dashboard.tsx [PT05: MerchantOwnerDashboard]; apps/web/next.config.mjs [PT06: rewrites/transpilePackages]; apps/api/src/auth/google-auth.service.ts [PT07: GoogleAuthService]; apps/api/src/auth/line-auth.service.ts [PT08: LineAuthService]; apps/api/src/auth/auth.controller.ts [PT09: AuthController]; apps/api/src/auth/auth-session.service.ts [PT10: AuthSessionService]; apps/api/src/auth/auth-http.ts [PT11: cookie/origin helpers]; apps/api/src/modules/merchants.module.ts [PT12: MerchantsService/Controller]; apps/api/src/modules/store-information/store-information.service.ts [PT13: StoreInformationService.authorize/saveFaqs]; apps/web/app/dashboard/providers.tsx [PT14: DashboardProviders]; apps/api/src/modules/onboarding/onboarding.service.ts [PT15: OnboardingService]; apps/api/src/modules/onboarding/onboarding.controller.ts [PT16: OnboardingController]; apps/api/src/modules/onboarding/onboarding-status.ts [PT17: onboarding progress helpers]; apps/api/src/modules/store-information/store-information.controller.ts [PT18: StoreInformationController]; apps/api/src/modules/store-information/store-information.dto.ts [PT19: store DTOs]; apps/api/src/modules/catalog-imports/catalog-imports.service.ts [PT20: CatalogImportsService]; apps/api/src/modules/catalog-imports/catalog-imports.controller.ts [PT21: CatalogImportsController]; apps/api/src/modules/catalog-imports/catalog-parser.ts [PT22: catalog parser]; apps/api/src/modules/catalog-imports/catalog-parser.worker.ts [PT23: parser worker entry]; apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts [PT24: UpdateMerchantAiSettingsDto]; apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts [PT25: MerchantAiSettingsGuard]; apps/web/components/onboarding/ai-context-sections.tsx [PT26: AiPersonalitySection/AiCapabilitiesSection/StoreRulesSection]; apps/api/src/modules/merchant-line/merchant-line.controller.ts [PT28: MerchantLineController]; apps/api/src/modules/merchant-line/merchant-line.guard.ts [PT29: MerchantLineGuard]; apps/api/src/modules/merchant-line/line-provider.adapter.ts [PT30: LineProviderAdapter]; apps/api/src/security/credential-cipher.service.ts [PT31: CredentialCipherService]; apps/api/src/modules/merchant-activation/activation-readiness.ts [PT33: loadActivationReadiness/activeAiEpoch]; apps/api/src/modules/merchant-activation/merchant-activation.guard.ts [PT34: MerchantActivationGuard]; apps/api/src/modules/conversations/conversations.service.ts [PT36: ConversationsService]; apps/api/src/modules/conversations/conversations.controller.ts [PT37: ConversationsController]; apps/web/lib/api.ts [PT38: getLatestMessages/fetchJson]; apps/web/hooks/useLatestMessages.ts [PT39: useLatestMessages]; apps/web/components/onboarding/ai-context-settings.tsx [PT40: AiContextSettingsPage]; apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts [PT42: MerchantAiSettings/defaults]; apps/api/src/modules/merchant-line/merchant-line.dto.ts [PT43: credential DTOs]; apps/api/src/modules/merchant-line/merchant-line.module.ts [PT44: MerchantLineModule]; apps/api/src/modules/merchant-activation/merchant-activation.controller.ts [PT45: MerchantActivationController]; apps/api/src/modules/merchant-activation/activation.dto.ts [PT46: Activation DTOs]; apps/web/app/dashboard/settings/page.tsx [PT47: SettingsPage]; apps/web/app/merchants/new/create-merchant-form.tsx [PT48: CreateMerchantForm]; apps/web/components/onboarding/store-information-form.tsx [PT49: StoreInformationForm]; apps/web/components/onboarding/line-connection-form.tsx [PT50: LineConnectionForm]; apps/web/components/onboarding/activation-page.tsx [PT51: ActivationPage]; apps/web/components/dashboard/LiveMessagesFeed.tsx [PT52: LiveMessagesFeed].
- REUSE: ไม่มี.
- ADAPT: ไม่มี.
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: ไม่มี.
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: docker-compose.yml; .env.example. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. ตรวจ current workspace/status/refs/index/report/source hashes และ consumer inventory; ยืนยัน owner AR acceptance ที่จำเป็น.
2. สร้าง isolated future worktreeตาม §8 หลัง explicit scopeอนุญาต; copy reports no-overwriteหรือ reference read-only.
3. ตั้ง execution/LINE AI traffic safe-disabled และ outbound AI egress denyก่อน install/build/start; preserve platform OAuth/LINE identity routes.
4. บันทึก pinned source/test/gold manifests และ first local-only checkpoint; ยังไม่เปิด AI traffic.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | static baseline diff/hash/allowlist checks; future K01 build เฉพาะหลัง safe-disabled guardพร้อม; no cloud requests; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | ไม่มี production service; local-disabled config และ redacted consumer inventory |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | missing cloud configuration must not trigger default Gemini; wrong branch/dirty path/overwrite conflict must stop |
| Applicable runtime gates | V01 baseline, V02–V04 preservation inventory; runtime PENDING |
| Acceptance criteria | original workspace preserved; isolated HEAD=P; cloud execution unreachable/egress denied; consumer gaps recorded; no live inference/delivery |
| Evidence to record | P0 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | เก็บ isolated workspace/checkpoint; original dev untouched; candidate stays disabled; no reset/stash/clean/delete worktree as default recovery |
| Stop conditions | stop after P0; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P1 — Strict shared contracts, local-only boundary และ build closure

| Phase metadata | Requirement |
|---|---|
| Objective / scope | ทำ runtime schemas/export order/local-only config และ entry ที่ fail closed แม้ QA ยังไม่พร้อม |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P0 |
| Approved decisions | A01–A05,A07–A11,PD02,PD04,G01,G04,G10; AR02/AR08 |
| Conditional gates | G01 consumers; no breaking deploy before inventory; package resolution unverified |
| Relative effort / risk | HIGH / HIGH |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | BE02, AI25, AI26, AI27, AI28, RM01, RM02, RM03, RM04, RM05, RM08, RM14, IN01, IN02, IN03, IN04, IN07, IN08, IN09, IN10, IN11, IN12, IN13, IN14, IN16, IN24, IN25, RM15, IN26, X01, X04, X05, S03, S04, S05, S16 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: package.json [IN11: rootbuild/devscripts]; tsconfig.base.json [IN12: strictES2022]; apps/web/package.json [IN16: frontenddependencies/scripts]; apps/api/src/main.ts [IN24: bootstrap/ValidationPipe].
- REUSE: apps/ai-service/package.json [IN14: SDK/Zod/parserresolutions].
- ADAPT: apps/api/src/modules/ai-integration/ai-contract.types.ts [BE02: AiChatRequest/AiChatResponse/context types]; apps/ai-service/src/app.ts [AI25: createApp/authorized/chat]; apps/ai-service/src/index.ts [AI26: envloader/listen]; apps/ai-service/src/types/ai-contract.types.ts [AI27: request/response/profile]; apps/ai-service/src/modules/mcp/schemas.ts [AI28: chatSchema/settingsSchema/assertMerchantContext]; apps/ai-service/src/modules/llm/index.ts [RM02: LlmReplyService/providerdispatch]; apps/ai-service/src/modules/llm/llm.types.ts [RM14: provider/result/inputtypes]; Dockerfile [IN01: buildstages]; docker-compose.yml [IN02: AI/API/services/env]; .env.example [IN03: AIenvironmentexample]; docs/deployment/runtime.env.example [IN04: deploymentenvcatalog]; apps/ai-service/package.json [IN07: dependencies/scripts]; apps/api/package.json [IN08: dependencies/scripts]; packages/config/src/index.ts [IN09: envKeys/envExample]; pnpm-lock.yaml [IN10: resolveddependency graph]; packages/shared/src/index.ts [IN13: domainenums/User/AiResponse]; apps/api/src/app.module.ts [IN25: AppModuleregistrations]; apps/ai-service/src/types/ai-contract.types.ts [RM15: legacy HTTP/profile/provider types]; packages/shared/package.json [S03: runtime exports/build dependencies]; packages/shared/tsconfig.json [S04: ESM runtime declarations]; .dockerignore [S05: exclude source-only artifacts/private runtime files from production image]; docs/api-contract/phase-2-draft.md [S16: document strict local v1 and producer/consumer compatibility].
- REPLACE: apps/ai-service/src/modules/embeddings/index.ts [RM04: Gemini EmbeddingsService]; apps/ai-service/src/index.ts [RM05: customMCP/buildAiChatResponse].
- REMOVE: apps/ai-service/src/modules/llm/gemini-client.ts [RM01: GeminiClient/extractGeminiText]; apps/ai-service/src/modules/openai-client/index.ts [RM03: OpenAiClientStub]; apps/ai-service/src/modules/vector-store/index.ts [RM08: VectorStoreClient].
- ADD: packages/shared/src/ai-contract.ts [X01: runtime strict contracts]; packages/shared/tsconfig.runtime-cjs.json [X04: CommonJS runtime subpath build]; packages/shared/scripts/build-runtime.cjs [X05: dual-export build and generated CJS package boundary].
- DEFERRED: packages/config/src/index.ts [IN26: legacy env catalog].
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: README.md; docs/architecture/mcp-phase-2.md; docs/architecture/repo-structure.md; packages/shared/package.json; packages/shared/tsconfig.json. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. เพิ่ม strict chatto.local.v1 schemas/operation/general union/error/control contracts และ producer/consumer wrappers; derive strict TS types.
2. แก้ shared ESM/CommonJS runtime subpath exportsด้วย dual build; root build shared/configก่อน API/AI/Web; no app-to-app dist import.
3. ตัด P Gemini/OpenAI imports/selectors/cloud embedding/env/fallbackใน reachable boundary; คง service token/auth/budget helpersและ OAuth/LINE.
4. adapt manifests/lock/config/Docker build plumbingขั้นต่ำจาก P; M SDK/Zod/parser exact candidate versionsตรวจresolution; AI entryตอบ unavailableจน P3–P5พร้อม.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | K01 shared/config/API/AI builds; proposed schema round-trip/unknown-field/header/class cross-field/import smoke; V01 network stub normal/error/debug/rollback; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | sanitized v1 good/bad/missing/extra/legacy payloads; local-disabled transports; CJS+ESM import fixtures |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | security fields stripped, missing discriminator, unsafe URL/cloud selectors, general merchant context, mixed CJS import failure |
| Applicable runtime gates | V01,V05 contract,V06 boundary,V13 config; model runtime still PENDING |
| Acceptance criteria | strict shape failures rejected without inline downgrade; local-only gate fail closed; shared require/import work in clean build; cloud reachable imports/config none |
| Evidence to record | P1 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | กลับ first validated safe-disabled candidate; keep contract explicit rejection; never restore cloud client/image/config |
| Stop conditions | stop after P1; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P2 — Additive database foundations, policy revision และ exact grants

| Phase metadata | Requirement |
|---|---|
| Objective / scope | คง full P migration historyแล้วเพิ่ม revision/execution/logical key/lifecycle integrityโดยไม่เสียข้อมูล |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P1 |
| Approved decisions | A02,A09–A11,PD03,G02,G05,G08; AR01/AR06/AR07/AR08 |
| Conditional gates | owner schema/retention/lock review; isolated DB and tested backup/restore; actual legacy data unknown |
| Relative effort / risk | VERY HIGH / CRITICAL |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | DB01, DB02, DB03, DB04, DB05, DB06, IN05, IN23, N06, X09, X10, S15 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql [DB03: sevenFKs/fouruniquetargets]; apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql [DB04: LINEclaims/proof/immutabletriggers]; apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql [DB05: activationproofCHECK/actorFK]; apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql [DB06: foundationDDL]; apps/api/src/prisma/prisma.service.ts [IN23: PrismaService/runtime-rolecheck].
- REUSE: ไม่มี.
- ADAPT: apps/api/prisma/schema.prisma [DB01: Merchant/MerchantKnowledgeRevision relation]; apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql [DB02: revisionDDL/function/triggers/backfill]; apps/api/prisma/provisioning/api-runtime-grants.sql [IN05: runtimeprivileges]; docs/database/phase-2-schema.md [S15: document additive schema/roles/migration boundaries].
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql [N06: additiverevisionmigration]; apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql [X09: AiExecution/logical key/policy revision]; apps/api/prisma/migrations/20261128000300_local_ai_lifecycle_integrity/migration.sql [X10: guarded transitions/deletion/indexes/new-row integrity].
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: docs/architecture/repo-structure.md; docs/database/phase-2-schema.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. preflight all 30 P models/full 10 migrations/seven tenant FKs/NOT VALID rows/channel proofs/vector immutability/duplicate legacy decisions.
2. ออก additive migration 3ชุดตาม §13: knowledge revision; execution+policy revision+decision association; lifecycle deletion/constraints/indexes.
3. backfill revisions0/legacy audit nullable; validate new-row logical key uniquenessและ tenant bindings; no zero/currency backfill.
4. ปรับ exact least privilegesและ minimal UPDATE(updated_at) สำหรับ FOR SHARE writers; test invoker trigger grantsโดยใช้ production whitelistจริง; regenerate Prisma clientหลัง isolated migration.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | K02 generate plus future migration/restore/exact-grant DB harness; existing P DB suitesใช้ isolated documented runners; proposed V11 concurrent trigger/ABA/deletion tests; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | disposable Postgres/full P history, multi-tenant legacy/null/duplicate/parent-delete/no-op fixtures, nonowner runtime role, maintenance role |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | cross-tenant FK, duplicated decision key, active execution cascade delete, owner/superuser/DDL grants, missing rule/audit/trigger privilege |
| Applicable runtime gates | V03,V06,V08,V11,V12 schema,V14 decision uniqueness; no tenant traffic |
| Acceptance criteria | full chain/restore pass; old data preserved; constraints new writes correct; exact runtime role permits required operations only; draining survives deletion attempts |
| Evidence to record | P2 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | application readers/writers safe-disabled; retain additive structures/state; no automatic down/drop; restore only separately approved recovery after drain/data review |
| Stop conditions | stop after P2; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P3 — Execution authority, Merchant Policy, admission/deadline/resource lifecycle

| Phase metadata | Requirement |
|---|---|
| Objective / scope | ไม่มี tenant data/model dispatchโดยปราศจาก durable live scopeและ bounded owner |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P2 |
| Approved decisions | A08–A11,PD01,PD04,G02,G04,G07; AR01/AR02/AR06/AR07 |
| Conditional gates | runtime terminal/reset proof pending; protected writer closure; product milestone checks |
| Relative effort / risk | VERY HIGH / CRITICAL |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | PT27, PT32, PT35, PT41, BE01, BE05, BE15, IN17, IN18, IN19, IN20, IN21, IN22, N01, N02, N05, TS06, TS09, TS12, TS13, TS14, TS15, TS16, TS21, TS22, TS23, TS24, X06, X13 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: apps/api/src/auth/internal-service.guard.ts [IN20: InternalServiceGuard]; apps/api/src/auth/service-token.ts [IN21: configuredServiceToken/tokencheck]; apps/api/src/auth/service-token-policy.ts [IN22: servicepurposepolicy]; apps/api/tests/catalog-parser.test.cjs [TS06: static test declarations / assertions / fixtures]; apps/api/tests/latest-messages.test.cjs [TS09: static test declarations / assertions / fixtures]; apps/api/tests/merchant-line-configure.test.cjs [TS14: static test declarations / assertions / fixtures]; apps/api/tests/onboarding-db.test.cjs [TS15: static test declarations / assertions / fixtures]; apps/api/tests/onboarding.test.cjs [TS16: static test declarations / assertions / fixtures]; apps/api/tests/store-information-db.test.cjs [TS21: static test declarations / assertions / fixtures]; apps/api/tests/store-information.test.cjs [TS22: static test declarations / assertions / fixtures]; apps/api/tests/tenant-security-db.test.cjs [TS23: static test declarations / assertions / fixtures]; apps/api/tests/tenant-security.test.cjs [TS24: static test declarations / assertions / fixtures].
- REUSE: apps/ai-service/src/service-auth.ts [IN18: configuredServiceToken/authmiddleware]; apps/ai-service/src/service-token-policy.ts [IN19: productioncredentialpolicy].
- ADAPT: apps/api/src/modules/merchant-line/merchant-line.service.ts [PT27: MerchantLineService]; apps/api/src/modules/merchant-activation/merchant-activation.service.ts [PT32: MerchantActivationService]; apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts [PT35: LineChannelRuntimeService]; apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts [PT41: getSettingsForMerchant/read/update]; apps/api/src/modules/ai-integration/ai-integration.service.ts [BE01: AiIntegrationService.chat/withMerchantContext]; apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts [BE05: AiPolicyResolver.resolve]; apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts [BE15: buildAiChatRequest]; apps/ai-service/src/request-budget.ts [IN17: RequestBudget/operationControl]; apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts [N02: canonicalruntime policy]; apps/ai-service/src/request-budget.ts [N05: requestbudget/cancellationcontext]; apps/api/tests/merchant-ai-settings-db.test.cjs [TS12: static test declarations / assertions / fixtures]; apps/api/tests/merchant-ai-settings.test.cjs [TS13: static test declarations / assertions / fixtures].
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts [N01: executionauthorizationboundary]; apps/api/src/modules/internal-ai/ai-execution.service.ts [X06: durable authority/admission/resource ledger]; apps/api/tests/local-execution-lifecycle.test.cjs [X13: revocation/draining/ABA/recovery suite].
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: apps/api/src/modules/internal-ai/internal-ai.module.ts; docs/architecture/mcp-phase-2.md; docs/architecture/merchant-ai-activation.md; docs/architecture/repo-structure.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. issue opaque capabilityhashและ immutable purpose/identity/digest/policyRevision/epoch/credential/deadlines; bind LINE jobหรือ current P member separately.
2. implement independent state dimensions/fenced claim/operation registration/release/control-after-revoke; runtime capacity1 queue4 permerchant1active+1queued.
3. normalize settings authorityเดิม; add monotonic revision/current policy checksทุก read/use/accept/send; coordinate settings/rules/activation/rotation writers.
4. operation authorization checkpoint independently checks question/AST/domain/caps; callback denialไม่ repair; testsก่อน data endpointsenable.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | K03 P security/settings/activation portable suites; proposed local-execution-lifecycle test; contract/DB race/fence/queue/shared-waiter suites; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | A/B merchant/member/channel/job fixtures; fake clocks; fake provider terminal/nonterminal; settings A→B→A; worker/restart/deletion cases |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | valid service bearer with wrong execution/tenant/customer/member/channel; stolen request ID; changed fence; expired/cancelled/policy ABA; HTTP abort attempts slot release |
| Applicable runtime gates | V02,V04 lifecycle,V06,V07,V11,V12,V13 control; live provider terminal still PENDING |
| Acceptance criteria | all declared scope/ABA/admission/state negative cases pass offline+DB; no release without proof; old scopes never revive; all callbacks disabled until P4 passes |
| Evidence to record | P3 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | stop admission/data; revoke authority without deleting ownership; keep old compatible API disabled if unable to understand new state; controlled runtime recovery only |
| Stop conditions | stop after P3; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P4 — Knowledge revision/snapshot, read-only SQL และ Backend evidence ledger

| Phase metadata | Requirement |
|---|---|
| Objective / scope | คืนเฉพาะ owned eligible active dataพร้อม receiptและ fact semanticsที่ตรวจย้อนกลับได้ |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P3 |
| Approved decisions | A02,A06,A08–A11,PD03–PD04,G05,G08; AR02/AR03/AR07/AR08 |
| Conditional gates | exact role/snapshot locking/decimal/completeness costs pending; original-source gate acceptance |
| Relative effort / risk | VERY HIGH / CRITICAL |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | BE03, BE04, BE07, BE08, BE11, BE13, BE14, AI29, TS46, S01 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: ไม่มี.
- REUSE: apps/api/src/modules/internal-ai/readonly-query.compiler.ts [BE08: compileReadonlyQuery/aggregateOutputName].
- ADAPT: apps/api/src/modules/internal-ai/internal-ai.service.ts [BE03: exports/history/settings/sync]; apps/api/src/modules/internal-ai/internal-ai.controller.ts [BE04: InternalAiController]; apps/api/src/modules/internal-ai/readonly-query.service.ts [BE07: ReadonlyQueryService.query/scopedRelations]; apps/api/src/modules/internal-ai/internal-ai.module.ts [BE11: InternalAiModule]; apps/api/src/modules/internal-ai/internal-ai.service.ts [BE13: exportKnowledgeVersion/Snapshot + legacyexports]; apps/api/src/modules/internal-ai/internal-ai.controller.ts [BE14: knowledgeVersion/knowledgeSnapshot/query]; apps/ai-service/src/modules/qa/backend.ts [AI29: HttpKnowledgeBackend]; apps/api/scripts/readonly-query.test.cjs [TS46: static test declarations / assertions / fixtures]; apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts [S01: ReadonlyQueryDto].
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: ไม่มี.
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: docs/architecture/qa-system.md; docs/architecture/repo-structure.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. adapt P InternalAiService/controller/moduleด้วย selected M version/snapshot/query; preserve P ownership/history/settings/vector immutability; deny AI sync.
2. read revision+corpus RepeatableRead under shared authorization barriers; capsและ no partial trusted snapshot; current writable receipt-registration recheckก่อน return.
3. reuse M compiler unchanged dialect; policy AST gateทุก clause + NULL/reserved/currency/count/completeness companions/identity; bounded READ ONLY query.
4. produce original/normalized/row hashes+spans+source identity ledger; no model-created receipt; validate warm view useและ final fact refreshbudget.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | M readonly-query suite adapted auth/companions; P store/import/tenant DB preservation; proposed query/snapshot/ledger contract+DB concurrency V08/V09/V11; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | ACTIVE/DRAFT/archived/deleted A/B sources; many variants/NULL/zero/reservedNULL/mixed currency/>50/matching LIMIT20/offset; Thai/English whitespace/Unicode/overlap |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | disabled price in predicate/aggregate/order; forged receipt/variant/merchant; stale view and policyABA; statement still running after timeout; normalized-only quote |
| Applicable runtime gates | V03,V06–V11,V12 SQL; local runtime RAG PENDING |
| Acceptance criteria | syntax/tenant/policy/domain/identity/complete facts validated; unknown never0/THB; no unqualified partial total; original-binding receipts verified; exact role read-only pass |
| Evidence to record | P4 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | disable new read routes; keep P data/history; invalidate process cache; retain ledger/draining ownership; don't remove migrations/grants automatically |
| Stop conditions | stop after P4; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P5 — Local QA dependency migration, exact binding, finite presentation และ General Knowledge

| Phase metadata | Requirement |
|---|---|
| Objective / scope | primary M QA algorithmsทำงานบน new authorized callbacksโดยรักษา facts/quality boundaries |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P4 |
| Approved decisions | A03–A06,A08–A11,PD01,PD03–PD04,G04–G05,G07–G08; AR02/AR03/AR05/AR06 |
| Conditional gates | actual models/digests/semantic held-out gates pending; no release for failed general negatives |
| Relative effort / risk | VERY HIGH / CRITICAL |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | BE09, AI01, AI02, AI03, AI04, AI05, AI06, AI07, AI08, AI09, AI10, AI11, AI12, AI13, AI30, RM06, RM07, RM11, RM12, N03, TS01, TS02, TS03, TS04, TS05, TS37, TS38, TS39, TS41, TS43, TS44, RM16, RM17, AI33, TS47, X02, X03, X07, X12 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts [RM12: trustedcatalogfallback].
- REUSE: apps/ai-service/src/modules/rag/vector-document.builder.ts [AI07: buildProductKnowledgeDocument/KBbuilder]; apps/ai-service/src/modules/retrieval/index.ts [AI08: retrieveDocuments/RRF/corpusIndex]; apps/ai-service/src/modules/retrieval/bm25.ts [AI09: tokenize/Bm25Index]; apps/ai-service/src/modules/qa/fallback.ts [AI13: permitsNameSearchFallback]; apps/ai-service/src/modules/rag/index.ts [AI30: RagService]; apps/ai-service/scripts/retrieval.test.cjs [TS43: static test declarations / assertions / fixtures].
- ADAPT: apps/api/src/modules/ai-integration/ai-response.validator.ts [BE09: assertAiChatResponse]; apps/ai-service/src/modules/qa/engine.ts [AI01: QaEngine.prepare/retrieveOnly/answer]; apps/ai-service/src/modules/chat-pipeline.ts [AI02: ChatPipeline.chat/constructor]; apps/ai-service/src/modules/embeddings/index.ts [AI03: EmbeddingsService]; apps/ai-service/src/modules/llm/ollama-client.ts [AI04: OllamaClient.generateJson]; apps/ai-service/src/modules/guardrails/index.ts [AI05: GuardrailService/containsSecret]; apps/ai-service/src/modules/rag/document-chunker.ts + packages/shared/src/ai-evidence.ts [AI06: chunkKnowledgeDocuments/deterministicUuid]; apps/ai-service/src/modules/mcp/context.ts [AI10: buildVectorDocumentsFromContext]; apps/ai-service/src/modules/qa/grounding.ts + packages/shared/src/ai-evidence.ts [AI11: bindClaims/renderCatalogRow]; apps/ai-service/src/modules/qa/customer-renderer.ts + packages/shared/src/ai-presentation.ts [AI12: renderCustomerRow/renderCustomerAnswer]; apps/ai-service/scripts/ai-behavior.test.cjs [TS01: static test declarations / assertions / fixtures]; apps/ai-service/scripts/deadline-pipeline.test.cjs [TS02: static test declarations / assertions / fixtures]; apps/ai-service/scripts/fallback-diagnostics.test.cjs [TS03: static test declarations / assertions / fixtures]; apps/ai-service/scripts/merchant-policy.test.cjs [TS04: static test declarations / assertions / fixtures]; apps/ai-service/scripts/service-auth.test.cjs [TS05: static test declarations / assertions / fixtures]; apps/ai-service/scripts/ai-behavior.test.cjs [TS37: static test declarations / assertions / fixtures]; apps/ai-service/scripts/customer-renderer.test.cjs [TS38: static test declarations / assertions / fixtures]; apps/ai-service/scripts/qa-engine.test.cjs [TS39: static test declarations / assertions / fixtures]; apps/ai-service/scripts/qa-grounding.test.cjs [TS41: static test declarations / assertions / fixtures]; apps/ai-service/scripts/safety.test.cjs [TS44: static test declarations / assertions / fixtures]; apps/ai-service/src/modules/merchant-policy/index.ts [AI33: merchantBehaviorInstruction/resolveMerchantFallback/applyMerchantOutputPolicy].
- REPLACE: apps/ai-service/src/modules/rag/index.ts [RM06: weightedRagService]; apps/ai-service/src/modules/rag/vector-document.builder.ts [RM07: numericproductbuilder]; apps/ai-service/src/modules/mock-ai-reply/index.ts [RM11: MockAiReplyService]; apps/ai-service/src/modules/prompt-manager/index.ts [RM16: PromptManager]; apps/ai-service/src/modules/guardrails/index.ts [RM17: mock GuardrailService].
- REMOVE: apps/ai-service/scripts/ai-behavior.test.cjs [TS47: extractGeminiText-only test declarations].
- ADD: apps/ai-service/src/modules/qa/merchant-presentation.ts [N03: profilepresentationpolicy]; packages/shared/src/ai-evidence.ts [X02: reused chunk/bind/canonical pure verification]; packages/shared/src/ai-presentation.ts [X03: finite deterministic presentation]; apps/ai-service/src/modules/qa/general-knowledge.ts [X07: separate authorized general class]; apps/ai-service/scripts/local-policy-semantics.test.cjs [X12: operation/general/evidence adversarial cases].
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: apps/ai-service/src/app.ts; apps/ai-service/src/modules/mcp/schemas.ts; docs/architecture/qa-system.md; docs/architecture/repo-structure.md; docs/architecture/retrieval-index.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. selectively port M closureใน §18; keep planner/selector/chunk/Thai/BM25/dense/RRF/rerank/constantsและ bounded repairs.
2. propagate scope/control outside model context; Planner→authorize_operation→route reads→receipt→selector→bind→requiredfact check→render→Backend re-render.
3. adapt BGE local-only identity/digest/normalization/batch3/cache, provider begin/terminal accounting, bounded shared builds; no stale vectors/cloud branch.
4. implement finite presenterและ structured clarification; separate pure-general projection/generator/validator; preserve fallbacksetting; migrate mixed P/M tests and cloud-only extractor declarationsตาม explicit expectationdelta.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | K04 AI test + M QA/render/grounding/retrieval/safety and preserved P deadline/policy/fallback tests; proposed local-policy-semantics; live V05/V09/V10/V12 after model prerequisites; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | original held-out gold, current-policy A/B data, original/normalized Thai-English quotes, adversarial mixed/paraphrase/disabledcap/history cases, fake+live local provider |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | mislabeled operation, lost compound fact, wrong entity/currency/unit, span normalization, arbitrary style rewrite, general merchantfact or callback, failed QA→general upgrade |
| Applicable runtime gates | V01,V05–V13,V15 baseline preservation; no customer LINE enable |
| Acceptance criteria | algorithm identity fixtures pass; generation normal2/max4, generalmax1; full binding and settings assertions preserved; all declared semantic negatives pass; live pending explicitly blocks traffic |
| Evidence to record | P5 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | disable QA/general; preserve deterministic authenticated MCP tools where validated; never restore P cloud/legacy whole-chat fallback |
| Stop conditions | stop after P5; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P6 — Authorized MCP protocol compatibility และ conditional Inline closure

| Phase metadata | Requirement |
|---|---|
| Objective / scope | คง 10 tools+2 static+3 templatesผ่าน P principal gatewayโดยไม่ expose tenant service bearer |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P5 |
| Approved decisions | A07–A11,PD02,G01,G03,G09; AR04/AR05/AR06 |
| Conditional gates | external inventory/non-browser auth decision; Inline retirement requires closure evidence |
| Relative effort / risk | HIGH / HIGH |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | AI14, AI15, AI16, AI21, AI22, AI23, AI24, AI31, AI32, RM09, RM10, RM13, X08, X11, S02, S11 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: ไม่มี.
- REUSE: apps/ai-service/src/modules/retrieval/knowledge-index.ts [AI21: KnowledgeIndex]; apps/ai-service/src/modules/intent-classifier/index.ts [AI22: IntentClassifier]; apps/ai-service/src/modules/memory/index.ts [AI23: MemoryService]; apps/ai-service/src/modules/confidence/index.ts [AI24: ConfidenceService]; apps/ai-service/src/modules/evaluation/index.ts [AI31: EvaluationService]; apps/ai-service/src/modules/context-builder/index.ts [AI32: ContextBuilder]; apps/ai-service/src/modules/mock-ai-reply/index.ts [RM13: MockAiReplyService].
- ADAPT: apps/ai-service/src/modules/mcp/server.ts [AI14: createMcpServer/handleMcpRequest]; apps/ai-service/src/modules/mcp/tools.ts [AI15: McpToolRegistry]; apps/ai-service/src/modules/mcp/resources.ts [AI16: readResource/templates]; apps/ai-service/src/types/ai-response.ts [S02: AiResponse]; apps/ai-service/scripts/demo-safety.ps1 [S11: opt-in QA validation utility].
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: apps/api/src/modules/ai-integration/mcp-gateway.controller.ts [X08: session/membership SDK gateway]; apps/api/tests/local-mcp-security.test.cjs [X11: protocol/auth negative suite].
- DEFERRED: ไม่มี.
- UNDECIDED: apps/ai-service/src/modules/vector-store/index.ts [RM09: syncDocuments]; apps/ai-service/src/modules/chat-pipeline.ts [RM10: inlineblock/constructorfields].

Supporting edits explicitly permitted: apps/ai-service/src/app.ts; apps/ai-service/src/modules/chat-pipeline.ts; apps/api/src/modules/ai-integration/ai-integration.module.ts; docs/architecture/mcp-phase-2.md; docs/architecture/repo-structure.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. implement P session/membership/Origin gateway plus pertool/resource purpose scope; keep official SDK transport initialize/list/call/read/cancel.
2. adapt tools/resources to local dependencies, policy/domain/argument/source proof and peroperation admission; supplied eval contextไม่กลายเป็น customer evidence.
3. inventory and prove all Inline/VectorStore/façade consumers; retire only whole-chat branch if gatesครบ; keep deterministic mock/confidence/Memory=[]/evaluation capabilities.
4. capture client compatibility matrix; no non-browser external enable before approved mechanism; route/version decisionif required.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | proposed local-mcp-security suite + M tool/safety regressions; SDK initialize/list/call/read/cancel/reconnect/error for all 10+2+3; local embedding and network instrumentation; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | P browser session/member/Staff/expired/revoked principal, SDK controlled client, all 15 capability descriptors, cancellation/supplied-context adversarial fixtures |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | anonymous/list bypass, service-token-only tenant request, foreign URI/args, stolen scope, revoked membership, cancel otherrequest, vector DB fallback |
| Applicable runtime gates | V01,V02,V05–V07,V10–V14; G01/G03/G09 conditions |
| Acceptance criteria | all capabilities retained/names/URIs/behavior documented; no unauthorized disclosure; zero cloud; conditional retirement proven; unknown consumers/auth keep affected release blocked |
| Evidence to record | P6 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | close gateway/direct AI access and keep validated local protocol implementation; restore compatible local facade only; no cloud or insecure legacy payload downgrade |
| Stop conditions | stop after P6; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P7 — LINE H-A transaction, owned outbound reservation และ delivered history

| Phase metadata | Requirement |
|---|---|
| Objective / scope | คง signed P LINE lifecycleและ integrate QAโดยไม่ให้ human-owned ordinary replies/duplicates/uncertain resend |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P5 |
| Approved decisions | A01–A02,A08–A11,PD01,PD04,G02,G06–G07; AR01/AR07/AR08 |
| Conditional gates | Phase2.2 milestone; all writer lock order/crash/provider fixtures; actual live delivery evidence pending |
| Relative effort / risk | VERY HIGH / CRITICAL |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | BE06, BE10, BE12, N04, TS07, TS08, TS10, TS11, TS17, TS18, TS19, TS20, TS45 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: ไม่มี.
- REUSE: ไม่มี.
- ADAPT: apps/api/src/modules/line-webhooks/line-webhooks.service.ts [BE06: respond/ownedJob/generationMetadata]; apps/api/src/modules/ai-integration/ai-decision-coordinator.ts [BE10: isAiActive/record]; apps/api/src/modules/ai-integration/ai-integration.module.ts [BE12: AiIntegrationModule]; apps/api/tests/deadline-pipeline.test.cjs [TS07: static test declarations / assertions / fixtures]; apps/api/tests/generation-diagnostics.test.cjs [TS08: static test declarations / assertions / fixtures]; apps/api/tests/merchant-activation-db.test.cjs [TS10: static test declarations / assertions / fixtures]; apps/api/tests/merchant-activation.test.cjs [TS11: static test declarations / assertions / fixtures]; apps/api/tests/phase-b-db.test.cjs [TS17: static test declarations / assertions / fixtures]; apps/api/tests/phase-b.test.cjs [TS18: static test declarations / assertions / fixtures]; apps/api/tests/phase-cd-db.test.cjs [TS19: static test declarations / assertions / fixtures]; apps/api/tests/phase-cd.test.cjs [TS20: static test declarations / assertions / fixtures]; apps/api/scripts/ai-safety.test.cjs [TS45: static test declarations / assertions / fixtures].
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: apps/api/src/modules/ai-integration/ai-decision-coordinator.ts [N04: decision-ticket-reservationcoordination].
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts; apps/api/src/modules/merchant-activation/merchant-activation.service.ts; apps/api/src/modules/merchant-line/merchant-line.service.ts; docs/architecture/merchant-ai-activation.md; docs/architecture/repo-structure.md; docs/deployment/final-line-rollout.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. preserve P signature/channel proof/encryption/dedup/inbound/activation and create scoped execution from trusted persisted job.
2. validate response/evidence/current facts and H-A accepted decision+unique key+audit+ticket/state+exact reservation atomically under ordered locks.
3. authorize/send only matching reservation with current policyRevision/epoch/credential/deadline; narrow handover notification exception; 401 invalidates proof; unknown no retry.
4. persist bounded local diagnostics/delivery outcomes and delivered accepted decision history; trusted Backend safe failurewithin decision budget; no human console/resume expansion.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | K05 P phase-b/cd/activation/config/deadline/generation/feed suites + M safety adapted coordinator; DB race/crash every reservation/provider point; E2E fixture first, controlled live only in P8; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | signed A/B channels, duplicate events/decisions, existing ticket, pause/reactivate/rotation/policyedit/human takeover, controlled LINE provider 2xx/401/reject/unknown, crash injection |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | M standalone safety transition before reservation, ordinary reply in HANDOVER/HUMAN, late result, wrong reservation, unknown delivery retry, old epoch/policy send |
| Applicable runtime gates | V04,V06,V07,V09,V12–V14; live LINE still PENDING until P8 |
| Acceptance criteria | one logical decision/reservation; correct owned handover notice; inbound preserved; no unproven AI history; no delivery after revoked scope; DB crash matrix pass |
| Evidence to record | P7 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | pause/disable admission/send; preserve inbound/audit/tickets/reservations/unknown status; compatible local-only image; never retry unknown delivery or reset conversation automatically |
| Stop conditions | stop after P7; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P8 — Local infrastructure integration, complete regression และ current measurement

| Phase metadata | Requirement |
|---|---|
| Objective / scope | พิสูจน์ combined systemด้วย current controlled evidenceรวม failureและ resource recovery |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P6, P7 |
| Approved decisions | A01–A11,PD01–PD04,G01–G11 |
| Conditional gates | actual runtime/digests/isolation/exact role/LINE test authorization; thresholds not yet approved |
| Relative effort / risk | HIGH / HIGH |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | AI17, AI18, AI19, AI20, IN06, IN15, N07, TS25, TS26, TS27, TS28, TS29, TS30, TS31, TS32, TS33, TS34, TS35, TS36, TS40, TS42, DC01, DC02, DC03, DC04, DC05, DC06, DC07, DC08, S06, S07, S08, S09, S10, S12, S13, S14 |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: apps/web/tests/ai-context-interactions.cjs [TS25: static test declarations / assertions / fixtures]; apps/web/tests/ai-context-ui.cjs [TS26: static test declarations / assertions / fixtures]; apps/web/tests/dashboard-interactions.cjs [TS27: static test declarations / assertions / fixtures]; apps/web/tests/dashboard-model.test.cjs [TS28: static test declarations / assertions / fixtures]; apps/web/tests/dashboard-owner-ui.cjs [TS29: static test declarations / assertions / fixtures]; apps/web/tests/latest-messages-api.test.cjs [TS30: static test declarations / assertions / fixtures]; apps/web/tests/latest-messages-ui.cjs [TS31: static test declarations / assertions / fixtures]; apps/web/tests/line-webhook-url.test.cjs [TS32: static test declarations / assertions / fixtures]; apps/web/tests/merchant-activation-api.test.cjs [TS33: static test declarations / assertions / fixtures]; apps/web/tests/merchant-line-api.test.cjs [TS34: static test declarations / assertions / fixtures]; apps/web/tests/onboarding-ui.cjs [TS35: static test declarations / assertions / fixtures]; apps/web/tests/responsive-ui.cjs [TS36: static test declarations / assertions / fixtures]; docs/experiments/qa-validation-final-20261005.md [DC06: historical validation report]; apps/api/scripts/test-activation-db.cjs [S06: isolated DB regression runner]; apps/api/scripts/test-phase-b-db.cjs [S07: isolated DB regression runner]; apps/api/scripts/test-phase-cd-db.cjs [S08: isolated DB regression runner]; apps/api/scripts/test-tenant-security-db.cjs [S09: isolated DB regression runner]; apps/api/tests/helpers/latest-messages-fixture.cjs [S10: latest message fixture].
- REUSE: apps/ai-service/src/experiments/qa/dataset.ts [AI17: qaCases/gold]; apps/ai-service/src/experiments/qa/grading.ts [AI18: gradeAnswer/retrievalMetrics].
- ADAPT: apps/ai-service/src/experiments/qa/run.ts [AI19: main/captureCodeManifest]; apps/ai-service/src/experiments/qa/load.ts [AI20: loadrunner/telemetry]; scripts/setup-local-models.ps1 [IN06: daemon/modelsetup]; apps/ai-service/scripts/qa-experiment.test.cjs [TS40: static test declarations / assertions / fixtures]; apps/ai-service/scripts/qa-load.test.cjs [TS42: static test declarations / assertions / fixtures]; README.md [DC01: current setup/runtime claims]; docs/architecture/mcp-phase-2.md [DC02: MCP/AI architecture description]; docs/architecture/repo-structure.md [DC03: module/route structure]; docs/architecture/qa-system.md [DC04: QA algorithm/runtime documentation]; docs/architecture/retrieval-index.md [DC05: RAM/revision/retrieval design]; docs/deployment/final-line-rollout.md [DC07: LINE rollout/runbook]; docs/architecture/merchant-ai-activation.md [DC08: activation/readiness documentation]; apps/ai-service/scripts/qa-ai-http.cjs [S12: opt-in QA validation utility]; apps/ai-service/scripts/qa-seed.cjs [S13: opt-in QA validation utility]; apps/api/scripts/qa-api-integration.cjs [S14: opt-in QA validation utility].
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: apps/api/tests/local-ai-compatibility.test.cjs [N07: cross-systemregressionharness].
- DEFERRED: docker-compose.yml [IN15: originallocalruntime configuration].
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: Dockerfile; docker-compose.yml; apps/ai-service/src/index.ts; docs/deployment/final-line-rollout.md. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. finalize P private Docker/Compose/Ollama topology/readiness/startup/roles/log sanitization; no circular dependency/public internal ports.
2. run full migrated unit/contract/DB/local runtime/E2E V01–V15; network capture normal/error/fallback/MCP/rollback paths.
3. measure original M and rebuilt engine under equivalent fixtures/model/runtime/hardware/cold-warm/concurrency where possible; platform cloud compareuses offline deterministic fixtures.
4. record all failures/abstentions/queue/provider outstanding/drain/reset plus exact code/model/dataset manifest; draft operational thresholdsfor ownerapproval; preserve original gold.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | K01–K08 applicable commands + proposed integration/eval/load matrix; all V groups and rollback recovery exercises; no production DB; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | disposable complete P DB, local Qwen/BGE measured digest, isolated merchant fixtures/small-large corpus, controlled LINE accounts/provider, documented hardware/OS |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | missing model/API/role grant, coldtimeout/churn/eviction/concurrentmerchants/provider restart/sustaineduncertainwork/cloudleak/rollbacknetwork |
| Applicable runtime gates | V01–V15 all applicable runtime evidence; thresholds decision still pending |
| Acceptance criteria | all deterministic and declared security/fact negatives pass; current measured reports complete/no fabricated thresholds; any failed mandatory gate blocks P9 release |
| Evidence to record | P8 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | safe-disabled or last validated local-only artifact; preserve additive DB/state; freeze admission until proof; uncertain outbound unchanged |
| Stop conditions | stop after P8; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

### P9 — Final acceptance, rollback drill และ owner release decision

| Phase metadata | Requirement |
|---|---|
| Objective / scope | ตรวจ traceability/evidence/rollback readinessและให้ ownerตัดสินใจ releaseจาก concrete reviewable result |
| Non-goals | no commerce/publishing/autoactivation/frontend redesign/new console/translation/persistent memory/vectorDB/prewarming; no next phase |
| Prerequisite phases | P8 |
| Approved decisions | A01–A11,PD01–PD04,G01–G11 |
| Conditional gates | owner approves measured thresholds, operational/recovery/consumer/retention decisions; no pending mandatory V gate |
| Relative effort / risk | MEDIUM / HIGH |
| Original sources | P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Work / impact IDs | all prior checkpoints and §31 release review |

Source change plan (each item path + Work ID + relevant symbol; full required change/dependency in §23):

- KEEP: ไม่มี.
- REUSE: ไม่มี.
- ADAPT: ไม่มี.
- REPLACE: ไม่มี.
- REMOVE: ไม่มี.
- ADD: ไม่มี.
- DEFERRED: ไม่มี.
- UNDECIDED: ไม่มี.

Supporting edits explicitly permitted: ไม่มี. All other source paths outside phase scope; protected AGENTS/prior studies/source branches/history never modified. Update structure docs within same phase; KEEP paths are preservation/read-only.

Dependency-ordered implementation:

1. audit all 211 impacts/C/B/R/D/G/V/AR/A/PD/E mappings and final source provenance.
2. check original platform behavior, no cloud paths/DB access from AI, settings/General/MCP/LINE/capacity claims against current evidence.
3. perform approved local-only rollback/restore/recovery drill including preserved draining/unknown delivery; threshold acceptance compared with P8 actual metrics.
4. prepare signed acceptance checklist/residual limitations/runbook/checkpoint; stop for owner release decision with fully reviewable artifact; do not deploy automatically.

Required intermediate states: after every task, customer AI either validated authorized local-only or safely disabled; no temporary cloud fallback. Contract/schema effects §13–§14, writer/receipt/resource boundaries §6. No unintended data mutation/scope expansion.

| Validation / owner checkpoint | Requirement |
|---|---|
| Exact available / proposed commands | evidence audit + targeted retest required by changed dependencies; rollback drill; no invented generic test:release command; command catalog above; never execute documentary shorthand literally |
| Fixtures / environment | immutable candidate artifacts/digests/evidence bundle; representative preserved data and recovery drill environment |
| Regression preservation | §24 original suite/assertion/gold inventory; preserve all portable assertions; explicit TD deltas only |
| Negative security/factual tests | missing evidence/pending threshold/insecure consumer/failed semantic negative/unreleased zombie/unknown outcome treated delivered |
| Applicable runtime gates | V01–V15 final disposition + G01–G11; roadmap completion alone never acceptance |
| Acceptance criteria | §31 all conditions evidenced and owner decisions explicit; no mandatory failure waived silently; release approved only by owner |
| Evidence to record | P9 actual full checkpoint commit/diff, original source blob provenance, command outputs/exit status, fixture/model/runtime/schema/grants manifest, V statuses and pending reasons, zero-cloud/negative case evidence |
| Failure handling | security/data/semantic failure → disable affected path, document blocker and owner review; no assertion weakening, insecure legacy fallback or deadline increase |
| Rollback | remain safe-disabled if any condition fails; beyond schema/protocol/state compatibility boundary use separately approved recovery; no auto destructive DB or Git rollback |
| Stop conditions | stop after P9; unexpected dependency, contradiction, security failure or scope expansion → documented blocker and owner review before affected work; no next phase automatically |
| Owner deliverables | reviewable source/schema/config/docs diff as applicable + command evidence + residual risks/pending gates + checkpoint/provenance + rollback state preservation |
| Owner review checklist | scope and exact allowed paths; all mandatory negatives; actual vs proposed/unrun commands; pending runtime gates; data/resource/delivery integrity; no cloud; documentation updated |
| Next-phase authorization | Project Owner must explicitly authorize next phase. OFFLINE_COMPLETE_RUNTIME_PENDING allows only disabled dependent work with explicit pending gates; production requires all runtime gates |

## 12. Full Local-only Migration Plan

Cloud removalเป็น dependency-ordered closure ไม่ใช่ลบไฟล์ตามชื่อ provider. P0 candidateไม่เริ่ม AI/cloud I/O และ LINE AI opt-inปิด; outbound AI network policy denyก่อน setup. P1 entry/auth/health/shared schemasตอบ unavailableอย่าง explicitและไม่ instantiate cloudclients. P5 local QAพร้อมจึงเปลี่ยน primary dispatch; P6ถอน whole-chat Inlineได้เมื่อ inventoryปิด. ระหว่างทุกขั้น missing local model→safe failure/disabled ไม่กลับ Gemini/OpenAI

RM01–RM17 exact file/consumer/replacement/build/test ledgerในตารางท้าย sectionนี้; removalsเป็น future workเท่านั้น. ประเด็นที่ต้องรักษา:
- Google OAuth/LINE Login/LINE Messagingไม่ใช่ cloud AI; คง google-auth-library และ identity credentials/configเดิม.
- P OpenAiClientStubเดิมไม่ได้ inferenceจริง แต่ targetต้องไม่มี reachable OpenAI selector/client/config. Geminiใช้ native fetchทั้ง generation/embedding ไม่ถอน SDKที่ไม่มีหรือถอน Google identity packageผิดตัว (E26–E27,E36).
- M EmbeddingsServiceมี local+Geminiในไฟล์เดียว: adaptเฉพาะ cloud branch/key/timeout fallback, คง BGE vectors/cache/normalization/batch3. M deterministic mock/confidence/prompt policyยังคงสำหรับ tools ไม่ลบตาม Inline.
- P vectorsเดิม/history/reports/historical benchmark filesคง; zero-cloud scanตรวจ reachable import/callgraph/config/env/build/runtime egress ไม่ใช้คำว่า Geminiใน historical reportเป็น failureเอง.
- Legacy vector sync clientถอนไม่ได้โดยเดาว่าไม่มี consumer; target QAไม่ syncและ endpoint runtime deny. RM09/RM10 conditionalจน P6 evidenceครบ

Leakage checks future V01: enumerate active import graphและ compiled artifacts; config must reject cloud provider names/URLs/defaultsแม้ missing env; instrument fetch/DNS/socket/egressทุก processที่ทำ inference/embedding. Cover normalQA, RAGcold/warm, SQL/compilererror, input/outputguard, general, modelmissing, exception/fallback, MCP alltools/resources/debug/health, timeout/cancel/restart, rollbackimage/config. Expected cloud AI requests=0ในทุก declared scenario; record destination/purpose/callcountแบบ sanitized. OAuth/LINE trafficแยก allowlistไม่ปิด platform functionality

Build consequence: mixed suitesที่ import extractGeminiTextต้องย้าย portable assertionsและ retireเฉพาะ extractor-only declarationsตาม §24; dangling imports/config/typesแก้ใน checkpointเดียวกับ caller. ขั้นใดยัง buildไม่ได้ให้ AI pathdisabledและหยุด checkpoint ไม่ใช้cloudเพื่อให้ smokeผ่าน. Final releaseไม่มี reachable generation/embedding/fallbackcloud pathใน source/config/compiled/network evidence

Rollbackทุก removal: first validated local-only artifact หรือ safe-disabled candidate; ห้าม rollbackไป original P/M runtimeที่ cloud-enabled แม้ Git sourceยังเก็บประวัติไว้


### RM01–RM17 execution ledger

| Work / phase | Files / consumers | Replacement / build consequence | Tests / rollback |
|---|---|---|---|
| RM01 P1 | P+M apps/ai-service/src/modules/llm/gemini-client.ts — GeminiClient/extractGeminiText; LLMfaçade/behavior tests | REMOVE; removeGoogleAIHTTPclient; KEEP ขัด Full Local; coordinatedcallerreplacement ก่อนลบ | V01,V05; local-only/safe-disabled rollback; related source E26; P L1–164; M L1–184 |
| RM02 P1 | P+M apps/ai-service/src/modules/llm/index.ts — LlmReplyService/providerdispatch; index/chatpipeline | ADAPT; noactivecloudselector; KEEPcloudimports/OpenAIreserved ผิด future; directQA/localdispatcher แทน | V01,V05,V13; local-only/safe-disabled rollback; related source E26; P L1–65; M L1–72 |
| RM03 P1 | P apps/ai-service/src/modules/openai-client/index.ts — OpenAiClientStub; Pindex/health | REMOVE; removeunusedcloudplaceholder; KEEPobsoletecloudstub; ต้องตัด Pindeximports ด้วย | V01,V05; local-only/safe-disabled rollback; related source E26; P L1–9 |
| RM04 P1 | P apps/ai-service/src/modules/embeddings/index.ts — Gemini EmbeddingsService; Pindex/RAG/sync | REPLACE; switchembeddingimplementation; KEEP ไม่สร้าง BGEvectors และผูก Gemini; localservice แทน | V10,V11,V12; local-only/safe-disabled rollback; related source E27; P L1–323 |
| RM05 P1 | P apps/ai-service/src/index.ts — customMCP/buildAiChatResponse; alllegacyAIimports | REPLACE; localentryreplacement; KEEP monolithretainscloud/inline; preserveauth/budget/policyseamsseparately | V01,V05,V12,V14; local-only/safe-disabled rollback; related source E10; P L1–947 |
| RM06 P5 | P apps/ai-service/src/modules/rag/index.ts — weightedRagService; legacyindex/fallback | REPLACE; Mcoreasprimarycandidate; KEEPasprimarywouldnotpreserveMretrieval; nojustificationdualtuning | V05,V10,V15; local-only/safe-disabled rollback; related source E33; P L1–255 |
| RM07 P5 | P apps/ai-service/src/modules/rag/vector-document.builder.ts — numericproductbuilder; chunker/embedding | REPLACE; staticbuilder+live hydrate; KEEPvolatileprice/stockchunks ขัด static index/liveSQLdesign | V09,V10; local-only/safe-disabled rollback; related source E33; P L1–103 |
| RM08 P1 | P apps/ai-service/src/modules/vector-store/index.ts — VectorStoreClient; legacyindex/internalAPI | REMOVE; retireclientnotdeleteDBrows; KEEPunusedwrites เพิ่ม closure; candidateonlyifinline/storagedecisionremovesall callers | V06,V10; local-only/safe-disabled rollback; related source E33; P L1–76 |
| RM09 P6 | M apps/ai-service/src/modules/vector-store/index.ts — syncDocuments; ChatPipeline.inline | UNDECIDED; noneuntilstorage/inlinechoice; QAdoesn'tcallbutinline/SDKcapabilitymayrequire; noearlyremoval | V05,V06,V10; local-only/safe-disabled rollback; related source E33; M L1–70 |
| RM10 P6 | M apps/ai-service/src/modules/chat-pipeline.ts — inlineblock/constructorfields; app.tools/façade/registry | UNDECIDED; ifretiredadaptDIandroutes; REMOVE candidateonlyafterMCP/inlinepreservationdecision; KEEP unchangedcloudclosurestillinvalid | V01,V05,V14; local-only/safe-disabled rollback; related source E11; M L1–154 |
| RM11 P5 | P apps/ai-service/src/modules/mock-ai-reply/index.ts — MockAiReplyService; legacyindex/façade | REPLACE; localfixed/verifiedfallbackbydecision; KEEPoldenginefallbacknotsameMgrounding; retainintentgoldandrequiredsafeUX | V05,V07,V09; local-only/safe-disabled rollback; related source E34; P L1–170 |
| RM12 P5 | P apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts — trustedcatalogfallback; oldmockreply | KEEP; retain pure deterministic legacy utility pending consumers; do not make it a primary QA fallback; portableknown-vsunknownalgorithm; cleanupnotbeforefallbackdecision | V09; local-only/safe-disabled rollback; related source E34; P L1–77 |
| RM13 P6 | M apps/ai-service/src/modules/mock-ai-reply/index.ts — MockAiReplyService; registry/inline | REUSE; noneuntildecision; QAindependentbutregistrytoolneedsit; checkMCP consumerbeforeREMOVE | V05,V14; local-only/safe-disabled rollback; related source E34; M L1–164 |
| RM14 P1 | P+M apps/ai-service/src/modules/llm/llm.types.ts — provider/result/inputtypes; façade/consumer/tests | ADAPT; local-onlytypescoordinatedwithcontracts; KEEPcloudliteral/interfacesstaleafterreplacement; retainlocaltelemetrymeaning | V01,V13; local-only/safe-disabled rollback; related source E26; P L1–35; M L1–28 |
| RM15 P1 | P apps/ai-service/src/types/ai-contract.types.ts — legacy HTTP/profile/provider types; APIcopy/AIentry | ADAPT; align selected contract or retire duplicate after caller migration; KEEP old copies would drift from API/Mruntime; preserve profile/budget invariants in selected contract | V01,V05,V07,V12; local-only/safe-disabled rollback; related source E03; P L1–317 |
| RM16 P5 | P apps/ai-service/src/modules/prompt-manager/index.ts — PromptManager; legacyindex/Geminiinput | REPLACE; replace active prompt call graph only after local flow ready; KEEP old prompt not QA planner/selector contract; preserve subordinate merchant rules requirements | V05,V07,V09; local-only/safe-disabled rollback; related source E26; P L1–30 |
| RM17 P5 | P apps/ai-service/src/modules/guardrails/index.ts — mock GuardrailService; legacyindex/mocktools | REPLACE; actual input/context/output gates; KEEP always-allowed guard not equivalent Mprotection; local guards replace | V05,V07,V09; local-only/safe-disabled rollback; related source E30; P L1–9 |

## 13. Database and Migration Plan

VERIFIED SOURCE FACT: P schema30 models, M26/shared25/14 identical declarations/11 differing declarations; P physical catalog/KB fieldsพอสำหรับ original restricted SQL แต่ขาด MerchantKnowledgeRevision (E02,E07–E09). คง full P 10 migrationsและ seven composite FKs/channel proof/partial unique/immutability/activation constraints. ไม่ใช้ complete M schemaหรือ rewrite migration history

PROPOSED final core count=32 Prisma models (30+MerchantKnowledgeRevision+AiExecution) หาก ownerยอมรับ amended typed design; AR01/AR06ใช้ fields/JSONใน AiExecution, AR07เพิ่ม Merchantcolumn ไม่เพิ่ม modelที่สาม. นี่คือ proposed countไม่ใช่ applied fact; หาก approved redesignจำเป็นให้ update count/owner checkpointก่อน DDL

| Object | Additive difference / constraints |
|---|---|
| MerchantKnowledgeRevision | merchant_id UUID PK/FK, revision BigInt default0, updated_at; existing M static invalidation concept |
| Merchant | relation knowledgeRevision/executions; aiPolicyRevision BigInt default0; monotonic NOT negative/no resetผ่าน runtime |
| AiExecution identity | UUID PK; immutable merchant/request/purpose/digest/capabilityHash unique; LINE owned chain fieldsหรือ MCP actor/membership/sessionAuthorityId; purpose CHECK ไม่ fabricate LINE IDsสำหรับ MCP |
| AiExecution authority | policyIdentity+policyRevision, allowedOperations, responseClass, activationEpoch/credentialRevisionสำหรับ LINE, work/decision/delivery absolute deadlines; no plaintext capability |
| AiExecution state | authorizationState/decisionState/resourceState/deliveryState, rowVersion; owner runtime/epoch/instance/fence; leaseเป็น observationไม่สิทธิ์reclaim |
| AiExecution ledgers | bounded evidence≤512KiB/≤160 receipts, operation ledger/outstanding_by_kind/shared waiters/terminal proof summary; no unbounded corpus/raw secrets |
| AiActionLog | nullable unique logicalDecisionKeyและ execution association for new decisions; new ai_reply_decision CHECK requires nonnull key+execution; legacy rows explicit nullable compatibility |
| Message/event metadata | versioned decision_id/execution_id/reservation_id/owner policyRevision/epoch/channel revision/delivery outcome; preserve P storage/feed |
| Integrity/indexes | purpose-specific required fields, deadline order, nonnegative bounded counts, valid state enums, owner binding, merchant/state/deadline, runtime/resourceState/epoch, logical key uniqueness, execution/audit/reservation associations |
| Delete guards | BEFORE DELETE merchant/execution: reject when queued/owned/draining/unsettled operations; guard optional parent deletionที่ทำ live scopeหาย; terminal cleanup approved separately |
| Optional composite audit/ticket hardening | CONDITIONAL after legacy tenant/SetNull audit; application validates ownersอยู่แล้ว; ไม่ใช้เป็นเหตุเปลี่ยน migrationเก่า |
| Old vectors/commerce | no vector rewrite/drop; no new commerce table/mutation |

Migration dependency order (proposed filenames ต้องตรวจ collisionใน P0/P2; ไม่มีไฟล์เหล่านี้ถูกสร้าง):
1. Preflight full history/backup restore/legacy constraint validity/role grants/duplicate audits and reserved deliveries. Owner sign-off amendment.
2. 20261128000100_local_knowledge_revision/migration.sql: revision model/static triggers/backfill.
3. 20261128000200_local_ai_execution_policy/migration.sql: execution dimensions, Merchant policy revision/triggers, decision key/link and legacy compatibility.
4. 20261128000300_local_ai_lifecycle_integrity/migration.sql: new-write checks/indexes/deletion guard, separately validated optional hardening only if approved.
5. Exact runtime grants → combined Prisma generation → schema-aware disabled API/AI → migrations/role/locking/runtime gates → enable after P8/P9 approval

Backfill revision0สำหรับ existing merchants; missing rowของ merchantใหม่อ่าน0และ first static write upsert. AiExecutionไม่สร้างย้อนหลังจาก unproven old logs. Historical decision rowsคง nullable keyถ้าไม่มี trusted inbound association; ห้ามเดา keyจากข้อความหรือ model request. New logicalDecisionKey=merchantUUID + persisted inboundMessageUUID + ai_reply purpose (≤255); uniqueสำหรับทุก new writer, duplicateคืน original immutable decision/reservationไม่สร้าง inferenceซ้ำ. หาก legacy key backfillมี collisionให้ preserve rows/explicit reconciliationก่อน enforce ไม่ลบ audit

Static triggers reuse exact M fields: products merchant_id/name/description/category/brand/status; variants merchant_id/product_id/variant_name/sku/color/size/status; KB merchant_id/type/title/content/status. INSERT/DELETEและ changed-field UPDATE; IS NOT DISTINCT FROM no-op check. Numeric price/stock/reserved/currency/updated_at-onlyไม่ bump static revision; factsอ่าน liveSQL. Old/new affected merchant distinct+UUIDsorted, parent-exists guardกัน cascade recreate. Concurrent upsertไม่ lost increment. Snapshot revision+data RepeatableReadแล้ว current receipt-registration recheck

Policy triggersตาม AR07 ไม่รวม arbitrary Merchant.updated_at; increment parent revisionสำหรับ settings/customrules/activation/pauseที่เปลี่ยนจริง. Legacy rulesConfigured/storeRulesและ child enable/order/textอยู่ใน fieldset. Trigger transaction abortต้อง rollback policy changeทั้งชุด. อนุญาต incrementsหลายครั้งต่อtransactionแต่ไม่ reset/ABA

Lock coordinationแยกสอง domains:
- Admission/release: per-runtime advisory → execution CAS; ห้ามถือ merchant/channel lockระหว่างรอ runtime capacity. Protected callbacksไม่ขอ runtime admissionlockซ้อนหลัง merchantlocks; slotต้อง reserveก่อน.
- Protected reads: shared merchant/channel-policy advisory barriers + plain current-state readsใน read-only SQL; no FOR SHARE/ledger DMLใน READ ONLY. All policy/channel protected writersใช้ exclusive barrierก่อน row locks; receipt registration writableสั้น rechecks currentrevisionก่อนส่งข้อมูล.
- H-A/send: merchant-line advisory → merchant-policy advisory (reuse actual P hashtext merchant policy keyหรือ migrateพร้อมทุกwriter) → merchant FOR SHARE → channel FOR UPDATE → conversation FOR UPDATE → execution FOR UPDATE → event/inbound/outbound sorted IDs → audit/ticket.
- Settings-only writerไม่ acquire merchant-lineย้อนหลังหลัง policy; rotation/activationที่ใช้ทั้งคู่ต้อง orderเดียว. All mutex-key namespaces/version fixedเพื่อไม่ให้ half migrated writersใช้คนละkey. Deadlock/lock wait failclosedภายใน budget ไม่ retryงาน external

Exact role plan: คง explicit P table whitelist; เพิ่ม SELECT/INSERT/UPDATE ai_executions, merchant_knowledge_revisions, ai_action_logs และ required guardrail/ticket access; ai_settings INSERT/UPDATE/SELECT, merchant_ai_rules SELECT/INSERT/UPDATE/DELETE ตาม CRUDเดิม; Merchant.aiPolicyRevision UPDATEสำหรับ invoker triggers; minimal UPDATE(updated_at)ที่ row-lock helperต้องใช้เช่น users/ai_settingsตาม audited operation; ไม่ให้ membership/status/identity mutationเพียงเพื่อ FOR SHARE. ห้าม GRANT ALL TABLES/owner/superuser/BYPASSRLS/CREATE/DDL/migration-history privileges. Exact columns/SQLใน future reviewต้อง deriveจาก actual writer list ไม่คัด unrestricted runner grants

SQL executorใช้ READ ONLY transactionใน API roleที่ยังมี platformwrites; write immunityของ queryมาจาก restricted compiler+transactionไม่ใช่อ้างว่า API roleทั้งตัว read-only. AI/Ollamaไม่มี DATABASE_URL/Prisma/client connection. Maintenance roleเท่านั้นใช้ DDL/backfill. Testด้วย grant scriptจริงรวม invoker triggers ไม่ใช้ P activation DB runnerที่ grantALLเป็นหลักฐาน least privilege (E39)

Acceptance: full P migration chain/restore, legacy history preservation, FK/proof/vector invariants, revision no-op/move/delete/cascade/newmerchant/backfill, policyABA, queryREADONLY grants, uniqueness races, active-delete denial, lock-order concurrencyและ crash testsครบ V03/V06/V08/V11/V12/V14. Online applied stateยัง UNVERIFIED

Rollback applicationก่อน schema; pause admission/drain/retain audit/tickets/reservations/executions; additive tables/columnsไม่ dropโดยอัตโนมัติ. เมื่อมี persisted new decisions/ownership/reservationsแล้วห้ามกลับ applicationที่อ่าน statesไม่ได้โดยเพียง revert code; safe-disabled compatible versionหรือ separately approved backup/recovery migrationเท่านั้น


### Legacy decision enforcement resolution

เพื่อไม่ให้ CHECKใหม่ทำให้ historical ai_reply_decision rowsที่ key=NULL ผิดconstraint: unique nullable logicalDecisionKeyคง oldrowsได้; paired-field CHECKอนุญาตทั้งkey/execution=NULLสำหรับlegacyหรือทั้งคู่nonnullตามnewassociation. BEFORE INSERT triggerสำหรับทุกnew ai_reply_decisionบังคับnonnull key+executionและowned association ไม่อนุญาตwriterส่งlegacy/nullเพื่อ bypass. BEFORE UPDATE guardทำdecision/key/association immutable; legacy rowsไม่ auto-promote เป็นverifiednewdecision. Validated maintenance backfillแยกภายใต้pause/drain/auditreviewเท่านั้น. New decision execution associationมีunique per-execution decisionและtenant-consistent relation; duplicate logicalkeyคืนเดิม ไม่สร้างrowใหม่. ไม่ใช้ created_at cutoff/modeltextเดาlegacyidentity. Retentionล้างsensitiveledgerหลังterminalได้ แต่คงminimalexecution/audit/reservation identityตราบที่association/reconciliationต้องใช้; execution rowที่ auditอ้างไม่ลบอัตโนมัติ.

## 14. API Contract and Shared Validation Plan

chatto.local.v1 strict runtime schemasใน packages/shared/src/ai-contract.ts; derive TS typesและ wrapper exportsใน API/AI. recursive unknown properties reject, UUID/date/hash/finite numbers/body size/length limitsและ cross-field validation; ไม่ใช้ whitelist strip security context. Existing routes POST /mcp/chat,/ai/chatตาม G01; /mock-reply legacy compatibility conditional. ไม่มี fallbackไป inlineเมื่อ missing/old schema. MCP protocolมี purpose-specific envelopeต่างหาก ไม่ปลอม channel=line

| Contract | Producer → consumer | Required validation / security amendment |
|---|---|---|
| ChatRequest | API trusted job → AI REST | schema_version, IDs/digest, immutable purpose/response_class, exact deadline order, policyRevision, scope metadata; merchant/general strict union |
| ExecutionScope | Backend durable authority → trusted transport/guard | purpose/chainหรือmember/session; capability headers only, service audience/worker/fence/runtimeepoch; no secretsใน model/bodylogs |
| MerchantProfile/Policy | P normalization/resolver → planner/gates/presenter | full actual settings + derived legacy consistency, policy hash+monotonic revision; no model grant |
| PlannerPlan/OperationDescriptor/RequiredFact | AI candidate → Backend authorize_operation | closed enums/bounded compounds/entities/facts/question+SQL digests; independently authorize before reads |
| AuthorizedPlan | Backend → callbacks/AI/final validator | execution-owned plan ID/digest/approved fact set; cannot reduce requiredfactsเอง |
| VersionResponse | Backend → RAM client | current revision decimal string + view ID + policyRevision/descriptor; no independent cache permission |
| SnapshotResponse | Backend consistent read → AI | owned ACTIVE nested data, original source body/hash + normalized metadata, complete=true or error; caps |
| QueryRequest/Response | AI candidate → Backend executor → AI | plan/digest/SQL, current scope, AST permissions, canonical IDs/rows/completeness/currency/queryreceipt; ≤50returned |
| EvidenceReceipt | Backend only → AI/Backend validator | execution/merchant/policyRevision/descriptor/view/version/source/rowhash/original+chunkhash/spans/observed time; exact source use |
| Checkpoint | AI/control client → Backend | existing stages + authorize_operation + operation_register/operation_terminal; immutable owner; newwork requires liveworkbudget; terminalcontrol can survive revoke |
| Release | worker → Backend | typed outstanding/proof/fence/runtimeepoch; CAS no capacity from scalar/HTTP completion; no data permission |
| ChatResponse | AI → API | all identities, plan/facts/receipts, coherent decision/flags/confidence, claims/sources, exact deterministic re-render, local actual generation metadata |
| Error | REST/callback/SDK adapter | bounded code/status/request/execution correlation, retryable=false automatic, sanitized no raw SQL/prompt/stack/secret |

Preserve Part05 bounds: 5MiB request/snapshot; message≤10000 nonblank original text; reply≤4500; history export≤12/model last8×1500; source≤10/claims≤6/quote≤2000; snapshot≤1000 products/≤500active variants per product/≤1000KB/≤5000chunks; evidence ledger≤512KiB/160 receipts; query≤8000/≤50rows. Inputsเกินlimit reject explicit ไม่ truncate question/conditions. AR06แก้ Release outstanding representationไม่ใช้ scalarmax3ของPart05สำหรับงานทุกชนิด

ChatResponse answer/clarify/handover flagsต้องสอดคล้อง; QA binary score1เฉพาะ acceptanceไม่ใช่ probability, score0 clarify/handover; greeting deterministic sourcefree, general sourcefree/evidence0/merchant_evidence_verified=false. Actions=[]; no order/payment writes. Backend compare reply.textกับ shared binding/presentationตรงทุก byteหลัง canonical serialization; no extra model rewriteหรือappendหลังvalidation

Error code/statusตาม Part05คง semantics: CONTRACT_UNSUPPORTED/INVALID_REQUEST400; UNAUTHORIZED401; SCOPE_FORBIDDEN/OPERATION_FORBIDDEN403; POLICY_CHANGED/STALE_KNOWLEDGE409; EXECUTION_EXPIRED/REVOKED410; CAPACITY_EXCEEDED429; INDEX_CAPACITY_EXCEEDED/INCOMPLETE_FACTS/INVALID_MODEL_OUTPUT/INVALID_AI_RESPONSE422; MODEL_UNAVAILABLE/DEPENDENCY_UNAVAILABLE503; DEADLINE_EXCEEDED504; INTERNAL_FAILURE500. INVALID_READONLY_QUERY400เพียง codeที่อนุญาต bounded SQLrepair; auth/policy/timeout failuresไม่ปลอม400เพื่อretry

Build order: shared/config → Prisma generation/API → AI → Web. P shared type=module/ESNext แต่ API/AI CommonJS (E43): preserve root indexสำหรับ Web, add explicit pure-runtime subpath exportsสำหรับ import/requireและ declarations. Proposed dual CJS build config/script generated nested package boundaryเฉพาะ compiled output; Zod runtime dependencyอยู่ shared pure schemas; SDK/model/Prismaไม่เข้Webbundle. Import smokeทั้ง clean CommonJS API/AIและ ESM/Next required. No app-to-app dist import

Contract tests: producer/consumer roundtrip, aliases identical, missing/extra/unknownsecurityfield, forged header/body IDs, oldpayload, classunion, operation/factcoverage, revision/fence, timeout/error codes, canonical decimal/Unicode/spans, local generationtruthfulnessและ no-secretserialization. External coexistต้อง explicit versioned-route approval ไม่ deploy incompatibilityเงียบ


Module interoperability qualification: VERIFIED SOURCE FACT มีเพียง package/tsconfig declarations ที่ต่างกัน; ยังไม่ได้พิสูจน์ runtime import failure บน Node22 versionใดในงานนี้. Explicit dual subpath exports/build เป็น PROPOSED selected compatibility plan เพื่อไม่พึ่ง unverified interop; future P1ต้อง clean import/require smoke จริงและบันทึก Node/image version. Equivalent smaller designต้องรักษาทั้ง consumers/types/build boundariesและ update proposed file countsก่อนใช้ ไม่อ้างว่าทุก Node22 require(ESM) ใช้ไม่ได้.

## 15. Tenant Security Implementation Plan

Entry pointsทั้งหมดต้อง authorize: API LINE trusted job dispatch; REST aliases/debug; MCP gateway initialize/list/call/read/cancel; internal version/snapshot/query/products/KB/settings/vector export; evidence/checkpoint/release; cache use; final result/decision/reservation/send; evaluation HTTP/direct engine fixtures. Publichealthมีเฉพาะ sanitized livenessไม่มี tenant/configsecret; operational endpointsไม่ anonymous

Service bearerพิสูจน์ peer; opaque capabilityพิสูจน์ exact execution; Backenddurable chain/current authorityพิสูจน์ authorization. Validate body/header/URI scope against Backendresolved identity, current merchant ACTIVE/TRIAL, customer/channel/conversation/inbound ownership, active membership/sessionสำหรับMCP, requestpurpose/allowedoperations, activation epoch/credential revision, captured policyRevision+hash, workbudget/runtimeowner/fence. Valid service credentialกับ wrongexecution/merchantต้อง failก่อน data lookup. Request ID/UUID/tenantfilter/cachehitไม่ให้สิทธิ์

Capabilityสร้าง32randombytes เก็บSHA-256hash unique; plaintextส่งครั้งเดียวเฉพาะ private transport ไม่เข้า prompt/history/log/SDK output. AIไม่มี DBcredentials/directdataaccess. Local Ollama endpointallowlisted actuallocal topology ไม่ยอม arbitrary HTTP proxy/URLจากclient. Token strength/distinctnessใช้ P helpers ไม่คัด defaultdevtokensของM

Reauthorizeก่อน cached statistics/ranking/context/selector/evidence/use/finalreturn; policyviewไม่เพียงfilterหลัง modelเห็นfacts. Old receiptใช้ข้ามexecution/merchant/descriptor/revisionไม่ได้. Settings/pause/rotation/revocationไม่ revokeข้อมูลที่เปิดเผยถูกสิทธิ์ก่อนหน้าได้ แต่ห้าม use/accept/send stale afterward. Final sendใช้ owned reservation currentcheckแยกจาก AI authorizationที่ปิดแล้ว ไม่ reopen execution

General scope zero merchant callbacks/context; MCP supplied_contextใช้ evaluationได้เฉพาะ authorized policy/ownership ไม่สร้าง receiptsเอง. Vector sync deniedสำหรับAIruntime; Pimmutability/storageคงอยู่. Cleanup/deleteไม่ล้างresourceauthority. Auth/member/session revocationwritersที่มีจริงต้อง inventoryและ deny/stickyrevoke bound executions; maintenance changesใช้ approved barrierหรือหยุดadmission/drain ไม่เพิ่ม global admin endpointในงานintegration

Negative testmatrixก่อน traffic: all identityswaps/nestedforeignsource, validbearer-invalidscope, expired/revoked/replayed/oldfence/cancel, session/memberloss, body/URI mismatches, unknownmethod, policyA-B-A/warmcache, inactive/DRAFT/deletedsource, forged originalhash/row/receipt, generalcallback and suppliedcontextbypass. All declared negatives expected denied/no data/no newwrite/no provider/sendตาม stage; finite suiteไม่ universal securityproof

## 16. Merchant AI Settings Plan

คง UI/DTO/default normalizationของ P เป็น authorityเดียว ไม่เพิ่ม controlหรือactivate stored-only features. Runtimeenforcementต่อsettingตารางท้ายsectionนี้เป็น updated mappingจาก Part05. All capabilityrestrictionsบังคับที่ Planner operation authorization, ASTทุกclause, snapshot/sourceeligibility, retrievalstatistics, history/warmviews, evidence/requiredfacts, finite renderer/outputvalidatorและ MCP tools/resources ไม่อาศัย promptingอย่างเดียว

Conservative initial domain: showPrices/checkStock/showPromotionsต้องอนุญาตทั้งหมดก่อน unstructured productfacts; knowledgeต้อง answerFaqเพิ่มเติม; recommendation/comparison/related restrictionsยังจำกัดhistory/operation. สิทธิ์ที่พิสูจน์ไม่ได้ deny relevant domain; ไม่เขียน semantic redactor/translation subsystemใหม่เพื่อเพิ่มcoverage. Exactsourceconditionsชนะstyle/length preference; 4500ใส่ไม่ครบให้clarify/handover

Testทุก actualsettingแยกและ relevantpairwise/compound cases: save/read/default/legacyrule normalization→profile→plan→callbacks→ASTfilter/order/aggregate→RAG/cache→boundoutput→MCP. All8capsมี off-negativeThai/English/paraphrase/mixedintent/history/rules/warmcache. Presentationmatrixทุก enumและ assistantname/pronounescaping, emoji-offไม่แก้ originalidentifier/quote, shortไม่ตัดexception. Rulesยาว/unsafe/foreignID/order/legacyfallbackไม่ให้factauthority. memoryEnabled=falseปิด memory/historyตาม Ppolicy; trueยังmemorytool=[] ไม่มี persistent CustomerMemory expansion

Every protectedsetting/rule changeเพิ่ม monotonicrevisionและ invalidate currentpermissions evenif contentกลับเดิม; warmvectorsreuseได้เฉพาะ embeddingidentity ไม่reusepolicyreceipt. Activation/pauseใช้ separate commands/proofs/epochsเดิมและ currentchecks; fallbackgeneralผ่าน AR05เท่านั้น. Legacy handoverThreshold/formality/maxRecommendedProducts/allowedTopics/forbiddenActionsคง dataและ stored-only semantics ไม่เปลี่ยนเป็น newroutingcontrols


### Complete settings enforcement register

| Setting | Database source | Runtime field | Enforcement location | Failure behavior | Required test |
|---|---|---|---|---|---|
| Assistant name | AiSetting.botName | ai_profile.assistantName | authored prefix/templates, strict literal escaping | omit optional decoration, never alter evidence | V07,V09 |
| Language | AiSetting.language | ai_profile.language | authored labels/greeting/clarification/general; source prose stays original | Thai wrapper + English quote allowed; no translation | V07,V09 |
| Tone | AiSetting.tone normalized enum | ai_profile.tone | finite authored templates; planner preference subordinate | factual completeness wins | V07 |
| Pronoun | AiSetting.pronoun/default | ai_profile.pronoun | authored text only; never replace words inside quote | safe pronoun-neutral template if needed | V07,V14 |
| Emoji | useEmoji | useEmoji | no emojis in authored text when false; original fact/identifier remains literal | omit authored emoji; don't corrupt source spans | V07,V09 |
| Response length | responseLength enum | short/medium/detailed | choose necessary claims/compact labels, bounded4500; no truncating exceptions | exceed preference if facts need space; if4500 cannot fit, clarify/handover | V07,V09 |
| Recommend products | recommendProducts | capabilities.recommendProducts | P keyword denial + permitted plan operation + selection/output; history gate | no recommendation; no general bypass | V06,V07 |
| Stock check | checkStock | capabilities.checkStock | conservative corpus gate; all AST references including predicates/order/aggregate; receipts/output | reject plan/operation before DB/model data disclosure | V07,V09 |
| Product comparison | compareProducts | capabilities.compareProducts | deny comparison route/operation; validate structured requested operation and outputs | clarify or handover, not silent compare | V07 |
| FAQ | answerFaq | capabilities.answerFaq | knowledge snapshot/query/RAG eligibility/history/warm cache/use | exclude knowledge and mixed sources as P policy requires | V06,V07,V11 |
| Price | showPrices | capabilities.showPrices | conservative evidence gate + AST references in projection/filter/order/HAVING/aggregate + output | COUNT WHERE price<500 forbidden too | V07,V09 |
| Promotions | showPromotions | capabilities.showPromotions | preserve P broad product/KB/history withholding when off | no new promotion subsystem or speculative redactor | V07 |
| Related products | recommendRelatedProducts | capabilities.recommendRelatedProducts | recommendation operation + output gate | no similarity-based recommendation if disabled | V07 |
| Remember interest | memoryEnabled null→Pdefault | rememberCustomerInterest | memory tool remains []; preserve P history restrictions separately | no new persistent memory writes; recent context not advertised as long-term memory | V07,V14 |
| Custom rules | MerchantAiRule enabled/order; legacy storeRules until rulesConfigured | rules ordered text/ID | untrusted subordinate preferences; scoped ownership; planner input + authored presentation policy | reject unsafe conflicting rule; never derive authorization or facts from rule | V02,V05,V07 |
| Fallback | fallbackBehavior enum | fallbackBehavior | response-class router and fixed notice policy | PD01 general eligibility; otherwise explicit clarify/handover | V05,V07,V14 |
| Activate | aiEnabled/activatedAt/actor | execution.activation_epoch + liveDB | create/callback/use/decision/send | refuse inactive execution | V04,V06 |
| Pause | aiEnabledfalse; last activation timestamp kept | live state + captured epoch | revoke/cancel; no old work after reactivation | suppress old reservation; no automatic replay | V04,V12,V14 |
| Handover | fallback preference; no separate modern on/off control | explicit decision + reason | Backend coordinator; safety may force review | no claim staff assigned if only ticket created | V14 |
| Legacy handoverThreshold | Decimal? stored-only P | diagnostic/tool threshold only | MCP calculate_confidence explicit input; QA threshold .65 metadata | not a new merchant routing setting | V05,V07 |
| Formality/maxRecommendedProducts/allowedTopics/forbiddenActions | legacy stored columns | not operational profile fields | retain data; no silent activation of previously unused policy | no new controls/features | V01,V07 |

Part06เพิ่ม captured policyRevision/irreversible revocationทุกแถวตามAR07; memory/historyและoperationalstateคงapprovedsemantics.

## 17. Knowledge, RAG and SQL Plan

P owns merchant data/writers/history/integrity; M compiler/revision/static builder/retrievalนำมาเฉพาะclosure. Version/snapshot/API bindingsใน §14และ authorizationก่อนอ่านตามAR02/AR08. ACTIVEproductที่ไม่มีactivevariantยัง catalogrowแต่ไม่พิสูจน์ availability; importsDRAFTเหมือนเดิม ไม่มี publishingหรือautomaticactivation; storecontact/hoursไม่ autoKBด้วย integration

Cache identity: merchant+knowledgeRevision+embeddingprovider/model/dimensions+observeddigest+chunkalgorithmversion. PolicyRevision/descriptor/current sourceeligibilityอยู่ requestview/receipt ไม่มองfullmerchantRAMเป็น permission. Filtertenant/status/sourcepolicyก่อน BM25statistics/dense/rankingและก่อน modelcontext. Archive/delete/revisionchange atomicreplacement ไม่ fallbackobsoletevectors; version/snapshot/queryembeddingfailureไม่ serve staleindex

Preserve M retrieval constants: chunk1200/overlap160 (original normalization preserved+dual provenance), Thai Intl.Segmenter/ICU and SKU compoundtokens; BM25 k1=1.2,b=.75; densefullscan cosine; RRF k60; existing optional deterministic rerank .55RRF+.25coverage+.20entity; QA combinedexplicit hybridตามเดิม. RAM32merchantindices/BM25cache16/embedcache256/chunks5000; no ANN/newrerankmodel/vectorDB/persistentembeddingstore. KnowledgeIndex compatibilityre-exportคงไว้แต่ไม่อ้างว่าเป็น primarycacheอีกชุด (E29,E32–E33)

SQL compilerpreserve catalog14columns/knowledge4, reconstructed plainSELECT, literalbound$2+และ tenant$1trusted, original ASTcomplexity/limits/canonical aliases. Reject unsupportedtables/joins/WITH/subqueries/scalarfunctions/casts/arithmetic/writes; commentsที่parserdiscardแล้วrebuildไม่ถูกส่งต่อ ไม่อ้างว่าทุก commentinputถูกreject. Permissiongateครอบ SELECT/WHERE/ORDER/GROUP/HAVING/aggregateรวม inferenceผ่านcount/filter

Facts:
- priceNULL≠0; missingcurrency≠THB; monetaryfactต้อง recordedcurrency; mixedcurrencyไม่รวมเท่าหน่วยเดียว ไม่เพิ่ม FX
- onhandNULLหรือ reservedNULL→availableNULL; knownzeroคง0; no data backfillหรือinventorymutation
- COUNT(*)=catalogrows; COUNT(DISTINCT product_id)=products; distinct variantcount≠productcount
- aggregatesมี unknown/currency/completeness companionsใน snapshotเดียว; partialknownsubtotalไม่ใช้แทนwhole total
- probe extra matchingrowด้วย validated plan (≤51) และ return≤50; modelLIMIT20/truncatedfalseไม่แปลcomplete; OFFSET>0ไม่พิสูจน์wholepopulation; topNต้อง explicit authorized scope
- canonical individualrowต้อง product+variant identity; aggregateมี operation/group/filter/unit/currency identityไม่fakeUUID; no wrongentity/hydration fielddrop

BoundedSQL READONLY statement≤min(2s,remaining), lock≤500ms, transaction≤3s/maxWait≤2sและไม่เลยworkdeadline; callback≤min(10s,remaining). Receiptwriteแยกreadonlytxและ currentrecheckก่อนreturn. Queryattempts≤3 (planned/repaired/hydration), only compilererrorrepair1; finalBackend selectedlivefactrecheckมีbudgetแยกไม่เริ่ม modelrepairใหม่. ค่าเปลี่ยนหรือไม่เหลืองบverify→reject ไม่ส่งstaleassertion. Observationtimeไม่ใช่ guaranteeโลกไม่เปลี่ยนหลังsend

V08/V09/V11ครอบ syntax+role+policy+NULL/zero/currency/partial/count/entity+snapshot/trigger/cache; V10/V15วัด retrieval/coverage/coldcost. No persistent/prewarm authorizationจน measuredneed+ownerapprove


Source-specific carry-forward fix: M QaEngine.prepare L70–74 อาจนำ old metadataทั้งก้อนกลับมาเมื่อ chunk_textเหมือนเดิม. Targetนำกลับเฉพาะ vector/embedding identityที่ยังตรง; current source hash/version/original spans/policy view/receiptsต้องมาจาก fresh authorized snapshotเสมอ. Test original whitespace/NFKCเปลี่ยนแต่ normalized chunkเดิมเพื่อไม่คืน stale provenance (AR03/AR07,V09/V11). Snapshot implementationต้อง bounded count probes/paged readsใน RepeatableReadเดียว พร้อม byte/chunk accountingระหว่างสร้าง payload; ห้าม fetch corpusไม่จำกัดแล้วค่อยเช็ค5MiBท้ายงาน.

## 18. Local QA Engine Migration Plan

Exact original M dependency closureที่ตรวจจาก relative import/exportแสดงตารางท้ายsectionนี้ (28 paths; includes type-only/compatibility exports). นำ codeจาก M pinnedเท่านั้น; filehash/sourcecommit/symbolใน §23/§34. AIServiceยัง noDBและ modelinputuntrusted. ไม่ reuse M mockauth/globalLINE/backendschema

Port sequence: source/runtimepuretypes → retrieval/Thai/BM25/RRF/chunker/staticbuilders → BGE/Ollamaclients → scoped HttpKnowledgeBackend → QA Planner/selection/binding/renderer → strictentry/Backendvalidator. Preserve algorithms/options/prompts initial intent; deltaที่เพิ่ม descriptor/authority/requiredfacts/deadlines/originalsourcegate/finitepresentationทุกข้อ traceAR/C/G. Promptadaptationมี original/newprovenanceและ heldoutretest ไม่ rewrite rankingเพื่อ fitdeadline

Canonical futuresequence:
strict ingress/auth/size → claim/admit/control → currentpolicy/inputguard → deterministic greetingหรือ Backendauthorizedgeneral → merchantPlanner → authorize_operation → authorizedSQL/RAG/hybrid → Backendreceipts → evidenceguard/selector → boundedrepair → exactbind+requiredfactcoverage → deterministicrender+finitepresenter → outputguard → Backendcurrentre-render/proof → H-Adecision → ownedfinalsend.
No route-specificcorpusก่อนPlanner authorization; greeting/humanrequest/policydenyไม่ใช้ expensive lookup/generation

Sourcebaseline model: qwen3.5:9b, temperature0, seed42, num_ctx8192,num_predict700,thinkfalse,streamfalse,keep_alive30m; BGEbge-m3/1024 L2normalization, truncatefalse,keep_alive15m, batch3 (E26M L3–20,E27M L27–127). Preserveinitialoptionsแต่ verify actualtag/digest/Ollamaversion/dimension/localendpoint; configuredaliasไม่immutableweights. Healthไม่ inferenceโดยอัตโนมัติ

Callbounds: merchantQA normalplanner+selector2/max4 (+compilerrepair1,+spanrepair1); clarificationfromplanner1; greeting/guardblock0; generalmax1; embeddingsนับnetworkoperationsแยกgenerationusage. SQLmax3; empty-name recoveryเฉพาะ original permissive name/SKU AST, ไม่ broaden color/size/price/aggregateconstraints. Providerfailure/authorizationerrorไม่repair; malformedclaimsไม่ unboundedspanrepair. Recordactualattempt/skipped/timeout/tokensไม่fabricate

Regression: compare purefixtures bit-for-bit เมื่อ deterministic; originalgold/dataset/grading frozen; settings/security/uncertaintysemanticsมี additivegolddeltaexplicit. Verify bilingualsourcebinding, canonicalrenderidentity, chunkstableIDs/hashes, ThaiICU/SKU, cacheinvalidationและ sharedwaitercancel. Coldbudgetอาจabstainต้องรายงาน ไม่เพิ่มtimeout/replacealgorithmเอง. OriginalMcurrentmeasurement isolatedlocalmodelเทียบrebuiltแบบequivalent; Pcloud behaviorใช้offlinefixturesเท่านั้น


### Exact pinned M import/export closure

| Original M path | Transfer / target responsibility | Gate |
|---|---|---|
| apps/ai-service/src/modules/confidence/index.ts | AI24 REUSE → apps/ai-service/src/modules/confidence/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/context-builder/index.ts | AI32 REUSE → apps/ai-service/src/modules/context-builder/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/embeddings/index.ts | AI03 ADAPT → apps/ai-service/src/modules/embeddings/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/evaluation/index.ts | AI31 REUSE → apps/ai-service/src/modules/evaluation/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/guardrails/index.ts | AI05 ADAPT → apps/ai-service/src/modules/guardrails/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/intent-classifier/index.ts | AI22 REUSE → apps/ai-service/src/modules/intent-classifier/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/llm/ollama-client.ts | AI04 ADAPT → apps/ai-service/src/modules/llm/ollama-client.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/mcp/context.ts | AI10 ADAPT → apps/ai-service/src/modules/mcp/context.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/mcp/resources.ts | AI16 ADAPT → apps/ai-service/src/modules/mcp/resources.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/mcp/schemas.ts | AI28 ADAPT → apps/ai-service/src/modules/mcp/schemas.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/mcp/server.ts | AI14 ADAPT → apps/ai-service/src/modules/mcp/server.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/mcp/tools.ts | AI15 ADAPT → apps/ai-service/src/modules/mcp/tools.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/memory/index.ts | AI23 REUSE → apps/ai-service/src/modules/memory/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/mock-ai-reply/index.ts | RM13 REUSE → apps/ai-service/src/modules/mock-ai-reply/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/prompt-manager/index.ts | shared/local wrapper; mandatory closure inventory | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/qa/backend.ts | AI29 ADAPT → apps/ai-service/src/modules/qa/backend.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/qa/customer-renderer.ts | AI12 ADAPT → apps/ai-service/src/modules/qa/customer-renderer.ts, packages/shared/src/ai-presentation.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/qa/engine.ts | AI01 ADAPT → apps/ai-service/src/modules/qa/engine.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/qa/fallback.ts | AI13 REUSE → apps/ai-service/src/modules/qa/fallback.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/qa/grounding.ts | AI11 ADAPT → apps/ai-service/src/modules/qa/grounding.ts, packages/shared/src/ai-evidence.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/rag/document-chunker.ts | AI06 ADAPT → apps/ai-service/src/modules/rag/document-chunker.ts, packages/shared/src/ai-evidence.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/rag/index.ts | AI30 REUSE → apps/ai-service/src/modules/rag/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/rag/vector-document.builder.ts | AI07 REUSE → apps/ai-service/src/modules/rag/vector-document.builder.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/retrieval/bm25.ts | AI09 REUSE → apps/ai-service/src/modules/retrieval/bm25.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/retrieval/index.ts | AI08 REUSE → apps/ai-service/src/modules/retrieval/index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/modules/retrieval/knowledge-index.ts | AI21 REUSE → apps/ai-service/src/modules/retrieval/knowledge-index.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/types/ai-contract.types.ts | AI27 ADAPT → apps/ai-service/src/types/ai-contract.types.ts | P5/P6; V01,V05–V14 |
| apps/ai-service/src/types/ai-response.ts | S02 ADAPT → apps/ai-service/src/types/ai-response.ts | P5/P6; V01,V05–V14 |

## 19. General Knowledge and MCP Protocol Plan

General implementationตามAR05/PD01ไม่ใช่ fallbackจาก merchantmiss. Generalcontextstrictsafeprojection+1localcall+restrictedvalidator+truthfulsourcefreemetadata; policyrevocation/negativecasesครอบทั้ง entry/selectorlessoutput. ถ้าsemanticnegativeไม่ผ่านreleaseblockedจนapprovedtighterdesign ไม่ปิดsettingเงียบ

Protocolคง official SDK StreamableHTTPและ names/URIs; tools/resource tablesท้ายsectionนี้ให้ originalsymbol/dependency/output/localmodel/sideeffects/authorization/testsครบ. Everycall/readหลังauthenticatedinitializeต้อง purpose/member/session/currentpolicy. Initialnon-browsermechanismยังdecisionblocker; no directexternalAI/service-token-onlytenantaccess. ControlledPsessionclientใช้พิสูจน์protocolได้แต่ไม่อ้างว่าทุกexternalclientcompatible

Inlineclosureinventory: createApp→ChatPipeline constructor→registry/façade/vectorclient; QAanswerไม่ต้อง whole-chatinlineแต่ app.tools/serverยังต้อง registry. SeparateprotocolfaçadeจากprimaryQA; keepclassifier/ContextBuilder/Memory=[]/MockAiReply/Evaluation/Confidence/PromptManagerlocalpolicy. KnowledgeIndexเป็น compatibilityexportdependencyคงได้โดยไม่มีnewprimarycache. VectorStorelegacyclient conditionaluntil allconsumersremoved; denyruntimewrites/evidencefromoldvectors. RetireonlywholechatbranchหลังG09inventory+SDKcapabilities+regressionsผ่าน

Suppliedevaluationcontextต้อง tenant/policyeligibleและ mark untrusted/unproven; ไม่ออกreceiptจากsourceIDsที่callerอ้าง ไม่ส่งcustomerLINE. MCP deterministicmock/confidenceไม่ใช่ primaryQAหรือ100%factcertificate. Embeddingtool localBGEเท่านั้นและผ่านbudget/admission/terminalaccounting. Cancel/transportcloseไม่freecapacity


### Complete protocol capability register

| Original tool | Existing dependency | Target implementation / local dependency | Scope, side effects, compatibility, tests |
|---|---|---|---|
| chatto.classify_intent | IntentClassifier | REUSE Thai/English heuristic; ไม่มี generation | authenticated operation; ข้อความ caller ไม่ใช่ authority; ไม่มี DB writes; V05,V14 |
| chatto.build_context | ContextBuilder/schemas | ADAPT context จาก authorized Backend หรือ isolated supplied evaluation | ตรวจ IDs/policy ทุก field; ไม่ให้ evaluation data เป็น chat proof; ไม่มี DB writes; V06,V14 |
| chatto.retrieve_knowledge | RagService/documents | REUSE dense/BM25/RRF/rerank/topK เดิม; local BGE1024 เมื่อใช้ dense | tenant/policy eligibility ก่อน ranking; reject incompatible768 vectors; RAM เท่านั้น; V06,V10,V14 |
| chatto.load_customer_memory | MemoryService | KEEP ผล [] ตาม scaffold เดิม | customer ต้องอยู่ใน scope; ไม่เพิ่ม persistent memory; V07,V14 |
| chatto.evaluate_guardrails | GuardrailService | REUSE local rule checks; ไม่มี model | bounded text, ไม่ log secrets, ไม่มี writes; V05,V14 |
| chatto.draft_mock_reply | MockAiReplyService | REUSE deterministic templates; ไม่ใช้ cloud façade | eligible evidence/current scope; evaluation reply ส่งลูกค้าหรือสร้าง ticket ไม่ได้; V07,V09,V14 |
| chatto.evaluate_reply | EvaluationService | REUSE deterministic evaluation summary | caller reply เป็นข้อมูลประเมิน ไม่ใช่ certification/authority; ไม่มี generation/writes; V05,V14 |
| chatto.create_embedding | EmbeddingsService | ADAPT local BGE-M3 /api/embed เท่านั้น | explicit permission, budget/admission/input guard; ไม่มี vector sync; V10,V12,V14 |
| chatto.calculate_confidence | ConfidenceService | REUSE heuristic .2 intent + .8 evidence | input scores ไม่ใช่ verified evidence; ไม่ใช่ probability หรือ primary QA gate; V05,V14 |
| chatto.validate_output | GuardrailService/PromptManager | REUSE local output checks + fixed local system policy | ไม่แทน Backend source proof ด้วย numeric union check; ไม่มี generation/writes; V09,V14 |

| Original resource / URI | Target implementation | Authorization, local dependency, side effects, tests |
|---|---|---|
| guardrail_policy — chatto://ai/guardrails/default | static local no-commerce policy | authenticated principal; ไม่มี tenant data/model/writes; V14 |
| handover_policy — chatto://handover/policy/default | อธิบาย QA acceptance และ retained tool heuristic แยกกัน | default threshold เป็น diagnostic; ไม่มี model/writes; ADAPT truthful metadata; V14 |
| merchant_profile — chatto://merchants/{merchant_id} | P normalized profile ผ่าน authorized adapter | live membership/tenant/policy; ไม่ส่ง secrets; ไม่มี model/writes; V06,V07,V14 |
| knowledge_documents — chatto://merchants/{merchant_id}/knowledge-base | eligible ACTIVE KB view ณ current revision | scope/limits/receipt boundary เดียวกับ callbacks; ไม่มี model/writes; V06,V11,V14 |
| vector_documents — chatto://merchants/{merchant_id}/vector-documents | eligible ACTIVE local RAM documents พร้อม provider/model/dimension/content identity | current cache authorization; cold path อาจ embed local ใน budget; ไม่มี Gemini DB fallback/persistence; V06,V10,V14 |

Original paths/symbols: M modules/mcp/tools.ts McpToolRegistry L15–88, resources.ts resources/resourceTemplates/readResource L4–44, server.ts createMcpServer/handleMcpRequest L11–48; exact full branch/hashใน§2. ทุกrowเพิ่มAR04gateway/member/toolpurposeและAR07revisionก่อนexecution.

## 20. LINE OA and Handover Plan

คง P signedrawbody/perchannelUUID/AES-GCMAAD/claimproof/credentialrevision/dedup/persistinbound/activationepoch/opt-in/provider/feed (E19,E21,E39). ไม่ copy MglobalLINE. Newintegrationเริ่มหลัง P3–P5/Phase2.2authorizationและยังdisabledliveจนP8

1. Signature/channel/merchantresolve → scopingdedup → inboundpersist. Duplicateevent/messageคืนexistingstate ไม่มีsecondinference
2. Currentactivation/customer/conversationAI_ACTIVE/ownedchain → AiExecutioncreatedt0/deadlines/policyRevision
3. StrictlocalQA → Backendvalidateidentities/plan/requiredfacts/receipts/output/currentfacts
4. H-Atransactionunder§13lockorder: uniquelogicaldecision+audit/guardlog+reuse/createownedopenticket+conversationtransition+exactoutboundreservation atomically; noLLM/callback/networkในdecisiontransaction
5. Answers/clarifyยังAI_ACTIVE; handoverเปลี่ยนHANDOVER_REQUESTED/ownerhumanและreserveเฉพาะfixedhandovernotice; no M safetycommitก่อนPownedJobreservation
6. Sendtransactionตรวจexactdecision/reservation/merchant/customer/channel/epoch/credential/policyRevision/deadlineปัจจุบัน; ordinaryreplyต้องAI_ACTIVE; handoverexceptionเฉพาะdecisionที่ทำtransitionนั้นและnohumantakeover/newhumanmessage
7. BoundedLINEcall≤min(5s,deliveryremaining), persist delivered/rejected/unknown/suppressed; 401invalidateproof/revisionตามP. ไม่ย้อนhumanstateเพราะnoticefail

Pause/rotation/policywriter serializeกับbounded sendที่เริ่มถูกสิทธิ์ภายใต้locks; ยกเลิกข้อความที่providerรับไปแล้วไม่ได้. ส่งก่อนdeadlineแล้วprovideroutcomeไม่ชัดต้องunknown ไม่เขียนsuccess. Crashbeforereservationcommitrollback; crashafterreservation/beforeproviderคงintentและnoretry; crashduringprovider/aftercallbeforeoutcomepersistunknown. Noexactly-oncenetworkclaim

Backendsafe failure: งานAIหมดworkdeadlineหรือinvalidresponseอาจสร้างtrusted-jobfixedhandoverภายในdecisiondeadlineและcurrentjobauthority; ไม่reopenexpiredcapabilityหรือinferenceซ้ำ. Paused/human-owned/revokedcredential/expireddecisionไม่อนุญาตnotice. No deliverybudget→persistallowedfailureแล้วsuppress

History: ownedpersistedinbound; AIcontextเฉพาะdeliveredaccepteddecisionพร้อมstructuredclarificationmetadata. Reserved/rejected/suppressed/unknown/unprovenlegacyAItextไม่เข้modelcontextแต่เก็บstorage/feedตามเดิม. Clarifyonceแล้วunresolved→handoverตามstructureddecisionchain ไม่regexThai/Englishwording. Memorytoggleไม่สร้างpersistentmemory; nohumanconsole/resumeexpansion

Requiredcases: duplicatewebhook/decision,existingticket,racinghandover/pause/reactivate/rotation/policyA-B-A/humantakeover/timeout,eachcrashpoint,401,unknownprovider; oneownednotice/nounauthorizedordinaryreply/noautomaticresend/tenantfeedpreserved V04,V14

## 21. Deadline, Cancellation and Resource Plan

ExperimentalbaselineจากPart05: t0หลังinboundpersistก่อนauthorization; work=t0+14s,decision=t0+15s,delivery=t0+20s; global1active/Ollamaruntime,queue4; permerchant1active+1queued; FIFOwithinmerchant/roundrobineligiblemerchants. เป็น initialexperimentalparameters ไม่SLA/permanentcapacity/hardwareclaim

Queue/context/auth/export/embedding/callback/repair/serializationเวลารวมในabsoluteclockbudgetเดิม; crossprocess clockskewบันทึกและ boundออกแบบก่อนruntimeacceptance ไม่ต่อdeadline. Providerbudget=min(original60scap,remainingwork-returnreserve), callback≤10s/remaining,SQLbounds§17. ทุกstageตรวจremainingbeforestart/afterreturn; repairsข้ามเมื่อเวลาไม่พอ. CPUchunk/rankloop/bodyparse/sizecapsต้อง cancellationcheckด้วย ไม่พึ่งfetchtimeout

PropagateAPI→AIingress→Planner/selector→Backendfetch/embedding/cpustages. RevocationยังDBlivecheckแยกsignal. WorkexpireหยุดnewI/O/data/evidence/modelและrejectlatecandidate; Backenddecisionwindowไม่ให้AIสิทธิ์เพิ่ม. Accepteddecision/HTTPreturnไม่ปล่อยruntime slot

Outstandingresource/owner/draining/terminalproofใช้AR01/AR06exactrepresentation. Sharedbuildkeymerchant+revision+embeddingidentity, boundedwaiterscurrentauthorized; canceloneไม่cancelothers; allgone→cancelrequest+drainanchor. Cacheevictionไม่ลบownedpendingwork. Leaseexpiry/processdisconnect/loadedmodelไม่proof. Restartfreezeuntilterminaloroperatorsealedruntime-resetprocedure; duplicatereleaseCASnopdoublefree

Controlledexperiments P8: cold/warm; small/largeeligiblecorpus; concurrencyincludingqueueoverflow; multiplemerchants/fairness; knowledge/policychanges; evictions; timeoutbeforeeachstage; SQLstatementcompletion; partialproviderbody; providertermination;workerexit;fullruntimerestart; sustainedworkload; blockeddrain; sharedwaitercancel; recovery/duplicate release. Recordthroughput/queue/latency/failure/provideroutstanding/RAM/VRAManddrain. Failureไม่แก้ด้วยเพิ่มtimeoutอัตโนมัติ; nofuturebenchmarkclaimuntilrun


P budget helper migration: operationControl/cancel/listener cleanupนำมาใช้ซ้ำได้ แต่ RequestBudget.preprocessingMs ที่หัก fixed15sของ Pต้องเปลี่ยนเมื่อ work budget14s; ไม่คงสูตรเก่าที่ทำทุกoptionalprepเป็น0. NewBudgetนับauthorization/queue/prep/planner/selector/return overheadตามabsoluteเวลาเดียวและใช้measuredstagebudget ไม่เพิ่มdeadlineเอง.

## 22. Infrastructure and Deployment Plan

P Node22/pnpm9.12/PostgreSQL16/privateports/admin-runtimeDBsplitเป็นfoundation; manifest/lock/TypeScript/sharedexports/Prismagenerationเปลี่ยนminimumunion ไม่แทนMlockfile/Dockerทั้งชุด. M SDK1.30.0/Zod4.5.4/parser12.0.1เป็น source-declared candidates ต้องverifyresolution/buildcompatibilityในfutureP1; ไม่มี install/networkverificationในPart06

Docker/Compose: maintenanceDBinit/migrateก่อนschema-awareAPItraffic; shared/configbuildก่อนAPI/AI/Web. AIและAPIprocessstartโดยไม่รอreadinessที่เรียกกันวน; APIlivenessไม่รอAI,AIเริ่มแต่rejectoperationuntilBackend/modelprotocolready. Healthprocess≠modelreadiness≠merchantactivation. TenantactivationUI/proofsคงPไม่มีtechnicalcontrolsใหม่

Network: Web/publicintendedAPIingressเท่านั้น; AI5000/DB5432/Ollama11434private,API4000privatebehindapprovedingress; authenticatedMCPgatewayไม่proxyarbitraryinternalroute. NoAI/OllamaDATABASE_URL; noadminDBurlในruntimeAPI. Localhost/host.docker.internalcandidateverifyactualWindows/Linux/containerplacement. Setup-local-modelsscriptfutureexplicitoperatorstep; ไม่download/startmodelonapphealth/startupอัตโนมัติ

Environmentexamples/catalog: removecloudAIkeys/providerselectors/fallbacktimingsทุกactiveconsumer; keepGoogle/LINELogin/LINEkeyring/replyopt-in; preserveAI_SERVICE_TOKEN/INTERNAL_SERVICE_TOKENdistinctstrongPpolicy; localOLLAMA_BASE_URL/MODEL/EMBEDDING_MODEL/DIMENSIONS/runtimeID/deadlines/admission fields documented. No realcredentialvalues. UnknownlocalURL/configfailsclosed; noegressproxyshortcut

Runtimepermissions: exactP+additiveDBgrants§13,maintenanceidentityแยก,privateOllamaendpointandoneadmissionauthority. Diagnosticsredactcookies/capabilities/servicekeys/credentials/prompts/customer/rejectedtext; bounded IDs/codes/actualstageoutcomes/modelidentity/timings/generationcounts. used_external_provider=falseหมายถึงไม่มีcloudinference ไม่แปลว่าOllamaอยู่processเดียวกัน

Readinesschecksbounded/noinferencebydefault: processhealth,configuredprotocol,currentlocalmodeltag/digest/dimensionmetadatawhenavailable,Backendcallbackcompatibility,networkavailability/exactDBrolewhereappropriate. Missingmodel/dependencydraining→notreadyและsafe-disabled; noautoactivate/auto-seed/prewarm. Imageexcludehistorical/temp/privatefilesผ่านreviewed.dockerignore; don'tdeletehistoricalartifacts

Deploymentfuture: immutablelocal-onlyartifact+manifest,isolatedstagingVgates,approvedthresholds/rollbackdrill,ownerreleaseapproval. Rollbacklastvalidatedlocal-onlyimageหรือsafe-disabledcompatibleAPI; preserveadditivemigrations/ownedexecutions/audit/reservations. NeverrestorecloudAI

## 23. Complete File-level Implementation Register

ครบ 211 original Part04 responsibility entriesเป็น Work W-<ImpactID>; เพิ่ม 29 supplemental execution rows (X01–X13,S01–S16) สำหรับ dependency/schema/package/test/structure-doc gapsที่มีเหตุผล ไม่แอบนับเป็น original impacts. ทั้งหมดเป็น future planไม่ใช่ actual source diff. Pathsใหม่ต้องตรวจ collisionก่อน implementation; existing filesไม่ overwriteเพียงเพราะ targetชื่อเดียวกัน.

| Count basis | Original 211 impact rows | Expanded execution register |
|---|---:|---:|
| Responsibility rows | 211 | 240 |
| Unique existing literal original paths | 188 | 204 |
| Source branch+commit+path identities | 208 | 224 |
| Unique candidate target paths incl removed/conditional candidates | ไม่ใช้211แทนจำนวนไฟล์ | 220 |
| Proposed ADD unique target paths | conceptual responsibility ≠ file count | 18 |

Source-file counts collapse multiple responsibilities per branch+commit+path. Consolidation priority ADAPT→REPLACE→REUSE→UNDECIDED→REMOVE→KEEP→DEFERRED; targetเป็นADDเมื่อเป็นproposed new path. Conditional inner-block retirementไม่ทำให้ทั้ง adapted fileเป็นREMOVE. Source-path countsไม่ใช่target-path countsหรือchanged-file estimate.

| Planned treatment | Original existing source identities | Expanded existing source identities | Candidate target paths |
|---|---:|---:|---:|
| KEEP | 85 | 90 | 88 |
| REUSE | 19 | 19 | 15 |
| ADAPT | 90 | 101 | 92 |
| REPLACE | 7 | 7 | 4 |
| REMOVE | 4 | 4 | 2 |
| ADD | N/A | N/A | 18 |
| DEFERRED | 2 | 2 | 0 |
| UNDECIDED | 1 | 1 | 1 |

Proposed ADD file count=18 deduplicated paths; reused M file absent Pยังเป็น existing source transferไม่ใช่ newly invented ADD. Final delete/change countsยังconditionalต่อRM09/RM10และexternalconsumercompatibility. REMOVEของsource Pที่targetใช้Mอาจเป็นREPLACE/ADAPT ไม่ใช่targetfiledeleted. Responsibility countรวม KEEP/DEFERRED/UNDECIDEDไม่ใช่commitdiff.

Part04 disposition amendments: PT27/PT32/PT35/PT41เฉพาะwriter-lock/revision seams→ADAPT; BE13 selectedbehavior→ADAPTในPservice; AI14–AI16→ADAPT authorized preserved protocol; AI22–AI24/AI31–AI32/RM13→REUSE retained tools; AI21 REUSE compatibility exportไม่primarycache; N02/N05รวมexistingresolver/budget→ADAPT; pure chunk/bind extractionมี sharedtargets+wrappers; RM12KEEP pureutility; TS47REMOVEเฉพาะextractor-onlydeclarationsหลังportablecasespreserved. Any original reasonที่ยังใช้คำว่าawaitapprovalให้resolveด้วย current§5/§6/§32 ไม่เอา historicalcandidateแทน currentdisposition.

| Work ID | Phase | Source Branch | Source Commit | Original Path | Target Path | Symbol | Treatment | Required Change | Dependencies | Impact IDs | Validation | Risk |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W-PT01 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/login/page.tsx | apps/web/app/login/page.tsx | LoginPage | KEEP | ไม่มี source change ที่จำเป็น; คง OAuth controls; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E15; P L1–157 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT01 | V02 | LOW change / HIGH preservation value |
| W-PT02 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/merchants/page.tsx | apps/web/app/merchants/page.tsx | MerchantsPage | KEEP | ไม่มี source change ที่จำเป็น; คง authorized merchant selection; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E16; P L1–25 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT02 | V02 | LOW change / HIGH preservation value |
| W-PT03 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/onboarding/[step]/page.tsx | apps/web/app/onboarding/[step]/page.tsx | SetupStatusPage | KEEP | ไม่มี source change ที่จำเป็น; คง step routing; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E17; P L1–42 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT03 | V03,V07 | LOW change / HIGH preservation value |
| W-PT04 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/dashboard/layout.tsx | apps/web/app/dashboard/layout.tsx | DashboardLayout | KEEP | ไม่มี source change ที่จำเป็น; คง session layout; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20; P L1–25 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT04 | V02,V04 | LOW change / HIGH preservation value |
| W-PT05 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/dashboard/merchant-owner-dashboard.tsx | apps/web/components/dashboard/merchant-owner-dashboard.tsx | MerchantOwnerDashboard | KEEP | ไม่มี source change ที่จำเป็น; คง dashboard/readiness UI; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E21; P L1–56 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT05 | V04 | LOW change / HIGH preservation value |
| W-PT06 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/next.config.mjs | apps/web/next.config.mjs | rewrites/transpilePackages | KEEP | ไม่มี source change ที่จำเป็น; คง same-origin API/session proxy; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20; P L1–19 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT06 | V02 | LOW change / HIGH preservation value |
| W-PT07 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/google-auth.service.ts | apps/api/src/auth/google-auth.service.ts | GoogleAuthService | KEEP | ไม่มี source change ที่จำเป็น; คง Google OAuth/PKCE/state/identity; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E15; P L1–99 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT07 | V02 | LOW change / HIGH preservation value |
| W-PT08 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/line-auth.service.ts | apps/api/src/auth/line-auth.service.ts | LineAuthService | KEEP | ไม่มี source change ที่จำเป็น; คง LINE Login OAuth; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E15; P L1–117 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT08 | V02 | LOW change / HIGH preservation value |
| W-PT09 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/auth.controller.ts | apps/api/src/auth/auth.controller.ts | AuthController | KEEP | ไม่มี source change ที่จำเป็น; คง login callbacks/profile/logout; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E15; P L1–102 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT09 | V02 | LOW change / HIGH preservation value |
| W-PT10 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/auth-session.service.ts | apps/api/src/auth/auth-session.service.ts | AuthSessionService | KEEP | ไม่มี source change ที่จำเป็น; คง opaque session hashing/expiry/revoke; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E15; P L1–51 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT10 | V02 | LOW change / HIGH preservation value |
| W-PT11 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/auth-http.ts | apps/api/src/auth/auth-http.ts | cookie/origin helpers | KEEP | ไม่มี source change ที่จำเป็น; คง HTTP session boundary; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E15; P L1–31 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT11 | V02 | LOW change / HIGH preservation value |
| W-PT12 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchants.module.ts | apps/api/src/modules/merchants.module.ts | MerchantsService/Controller | KEEP | ไม่มี source change ที่จำเป็น; คง membership/create/list/detail; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E16; P L1–128 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT12 | V02,V03 | LOW change / HIGH preservation value |
| W-PT13 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/store-information/store-information.service.ts | apps/api/src/modules/store-information/store-information.service.ts | StoreInformationService.authorize/saveFaqs | KEEP | ไม่มี source change ที่จำเป็น; คง Owner authorization/revision/FAQ persistence; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E16,E17; P L1–83 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT13 | V02,V03 | LOW change / HIGH preservation value |
| W-PT14 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/dashboard/providers.tsx | apps/web/app/dashboard/providers.tsx | DashboardProviders | KEEP | ไม่มี source change ที่จำเป็น; คง selected merchant/query scopes; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20; P L1–53 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT14 | V02,V04 | LOW change / HIGH preservation value |
| W-PT15 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/onboarding/onboarding.service.ts | apps/api/src/modules/onboarding/onboarding.service.ts | OnboardingService | KEEP | ไม่มี source change ที่จำเป็น; คง persisted progress; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–42 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT15 | V03 | LOW change / HIGH preservation value |
| W-PT16 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/onboarding/onboarding.controller.ts | apps/api/src/modules/onboarding/onboarding.controller.ts | OnboardingController | KEEP | ไม่มี source change ที่จำเป็น; คง authorized status route; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–42 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT16 | V02,V03 | LOW change / HIGH preservation value |
| W-PT17 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/onboarding/onboarding-status.ts | apps/api/src/modules/onboarding/onboarding-status.ts | onboarding progress helpers | KEEP | ไม่มี source change ที่จำเป็น; คง six-step readiness model; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–25 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT17 | V03 | LOW change / HIGH preservation value |
| W-PT18 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/store-information/store-information.controller.ts | apps/api/src/modules/store-information/store-information.controller.ts | StoreInformationController | KEEP | ไม่มี source change ที่จำเป็น; คง store/FAQ routes; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–21 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT18 | V02,V03 | LOW change / HIGH preservation value |
| W-PT19 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/store-information/store-information.dto.ts | apps/api/src/modules/store-information/store-information.dto.ts | store DTOs | KEEP | ไม่มี source change ที่จำเป็น; คง validated store/FAQ inputs; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–30 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT19 | V03 | LOW change / HIGH preservation value |
| W-PT20 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/catalog-imports/catalog-imports.service.ts | apps/api/src/modules/catalog-imports/catalog-imports.service.ts | CatalogImportsService | KEEP | ไม่มี source change ที่จำเป็น; คง preview/confirm/idempotency/DRAFT; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–205 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT20 | V03,V11 | LOW change / HIGH preservation value |
| W-PT21 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/catalog-imports/catalog-imports.controller.ts | apps/api/src/modules/catalog-imports/catalog-imports.controller.ts | CatalogImportsController | KEEP | ไม่มี source change ที่จำเป็น; คง authorized bounded upload; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–73 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT21 | V03 | LOW change / HIGH preservation value |
| W-PT22 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/catalog-imports/catalog-parser.ts | apps/api/src/modules/catalog-imports/catalog-parser.ts | catalog parser | KEEP | ไม่มี source change ที่จำเป็น; คง CSV/XLSX/structured PDF safety; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–155 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT22 | V03 | LOW change / HIGH preservation value |
| W-PT23 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/catalog-imports/catalog-parser.worker.ts | apps/api/src/modules/catalog-imports/catalog-parser.worker.ts | parser worker entry | KEEP | ไม่มี source change ที่จำเป็น; คง isolated parsing/resource budget; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E17; P L1–8 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT23 | V03 | LOW change / HIGH preservation value |
| W-PT24 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts | UpdateMerchantAiSettingsDto | KEEP | ไม่มี source change ที่จำเป็น; คง existing settings input validation; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E18; P L1–31 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT24 | V07 | LOW change / HIGH preservation value |
| W-PT25 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts | MerchantAiSettingsGuard | KEEP | ไม่มี source change ที่จำเป็น; คง session/Origin/tenant key boundary; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E18; P L1–30 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT25 | V02,V07 | LOW change / HIGH preservation value |
| W-PT26 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/onboarding/ai-context-sections.tsx | apps/web/components/onboarding/ai-context-sections.tsx | AiPersonalitySection/AiCapabilitiesSection/StoreRulesSection | KEEP | ไม่มี source change ที่จำเป็น; คง all existing preference controls; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E18; P L1–170 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT26 | V07 | LOW change / HIGH preservation value |
| W-PT27 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-line/merchant-line.service.ts | apps/api/src/modules/merchant-line/merchant-line.service.ts | MerchantLineService | ADAPT | ไม่มี source change ที่จำเป็น; คง configure/verify/disconnect/revision; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–200 | P session/DB/HTTP ตาม responsibility; prerequisites P2 | PT27 | V04 | LOW change / HIGH preservation value |
| W-PT28 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-line/merchant-line.controller.ts | apps/api/src/modules/merchant-line/merchant-line.controller.ts | MerchantLineController | KEEP | ไม่มี source change ที่จำเป็น; คง per-merchant configuration endpoints; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–27 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT28 | V04 | LOW change / HIGH preservation value |
| W-PT29 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-line/merchant-line.guard.ts | apps/api/src/modules/merchant-line/merchant-line.guard.ts | MerchantLineGuard | KEEP | ไม่มี source change ที่จำเป็น; คง Owner/Origin enforcement; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–24 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT29 | V02,V04 | LOW change / HIGH preservation value |
| W-PT30 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-line/line-provider.adapter.ts | apps/api/src/modules/merchant-line/line-provider.adapter.ts | LineProviderAdapter | KEEP | ไม่มี source change ที่จำเป็น; คง tenant token verification/reply opt-in; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–80 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT30 | V04,V14 | LOW change / HIGH preservation value |
| W-PT31 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/security/credential-cipher.service.ts | apps/api/src/security/credential-cipher.service.ts | CredentialCipherService | KEEP | ไม่มี source change ที่จำเป็น; คง AES-GCM/AAD/keyring rotation; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E39; P L1–68 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT31 | V04,V06 | LOW change / HIGH preservation value |
| W-PT32 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-activation/merchant-activation.service.ts | apps/api/src/modules/merchant-activation/merchant-activation.service.ts | MerchantActivationService | ADAPT | ไม่มี source change ที่จำเป็น; คง activation/pause/epoch/audit/locks; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E21; P L1–67 | P session/DB/HTTP ตาม responsibility; prerequisites P2 | PT32 | V04,V14 | LOW change / HIGH preservation value |
| W-PT33 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-activation/activation-readiness.ts | apps/api/src/modules/merchant-activation/activation-readiness.ts | loadActivationReadiness/activeAiEpoch | KEEP | ไม่มี source change ที่จำเป็น; คง DB readiness/monotonic epoch consumer; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E21; P L1–52 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT33 | V04,V06 | LOW change / HIGH preservation value |
| W-PT34 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-activation/merchant-activation.guard.ts | apps/api/src/modules/merchant-activation/merchant-activation.guard.ts | MerchantActivationGuard | KEEP | ไม่มี source change ที่จำเป็น; คง authorized empty commands; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E21; P L1–23 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT34 | V02,V04 | LOW change / HIGH preservation value |
| W-PT35 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts | apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts | LineChannelRuntimeService | ADAPT | ไม่มี source change ที่จำเป็น; คง signature/channel proof/locked/accessToken; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–81 | P session/DB/HTTP ตาม responsibility; prerequisites P2 | PT35 | V04,V06,V14 | LOW change / HIGH preservation value |
| W-PT36 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/conversations/conversations.service.ts | apps/api/src/modules/conversations/conversations.service.ts | ConversationsService | KEEP | ไม่มี source change ที่จำเป็น; คง scoped latest-message reads; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E23; P L1–76 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT36 | V02,V04 | LOW change / HIGH preservation value |
| W-PT37 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/conversations/conversations.controller.ts | apps/api/src/modules/conversations/conversations.controller.ts | ConversationsController | KEEP | ไม่มี source change ที่จำเป็น; คง feed authentication/UUID validation; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E23; P L1–38 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT37 | V02,V04 | LOW change / HIGH preservation value |
| W-PT38 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/lib/api.ts | apps/web/lib/api.ts | getLatestMessages/fetchJson | KEEP | ไม่มี source change ที่จำเป็น; คง browser credentials/merchant query; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E23; P L1–35 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT38 | V02,V04 | LOW change / HIGH preservation value |
| W-PT39 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/hooks/useLatestMessages.ts | apps/web/hooks/useLatestMessages.ts | useLatestMessages | KEEP | ไม่มี source change ที่จำเป็น; คง polling/cancellation/tenant cache; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E23; P L1–42 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT39 | V04 | LOW change / HIGH preservation value |
| W-PT40 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/onboarding/ai-context-settings.tsx | apps/web/components/onboarding/ai-context-settings.tsx | AiContextSettingsPage | KEEP | ไม่มี source change ที่จำเป็น; คง profile save/preview UI; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E18; P L1–96 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT40 | V07 | LOW change / HIGH preservation value |
| W-PT41 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts | getSettingsForMerchant/read/update | ADAPT | ไม่มี source change ที่จำเป็น; คง normalization/atomic owned rules; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E18; P L1–96 | P session/DB/HTTP ตาม responsibility; prerequisites P2 | PT41 | V02,V07,V11 | LOW change / HIGH preservation value |
| W-PT42 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts | MerchantAiSettings/defaults | KEEP | ไม่มี source change ที่จำเป็น; คง single source of current defaults; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E18; P L1–34 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT42 | V07 | LOW change / HIGH preservation value |
| W-PT43 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-line/merchant-line.dto.ts | apps/api/src/modules/merchant-line/merchant-line.dto.ts | credential DTOs | KEEP | ไม่มี source change ที่จำเป็น; คง partial credentials/revision validation; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–15 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT43 | V04 | LOW change / HIGH preservation value |
| W-PT44 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-line/merchant-line.module.ts | apps/api/src/modules/merchant-line/merchant-line.module.ts | MerchantLineModule | KEEP | ไม่มี source change ที่จำเป็น; คง credential DI composition; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19; P L1–14 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT44 | V01,V04 | LOW change / HIGH preservation value |
| W-PT45 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-activation/merchant-activation.controller.ts | apps/api/src/modules/merchant-activation/merchant-activation.controller.ts | MerchantActivationController | KEEP | ไม่มี source change ที่จำเป็น; คง activation API contract; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E21; P L1–21 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT45 | V04 | LOW change / HIGH preservation value |
| W-PT46 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-activation/activation.dto.ts | apps/api/src/modules/merchant-activation/activation.dto.ts | Activation DTOs | KEEP | ไม่มี source change ที่จำเป็น; คง empty command/readiness response; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E21; P L1–26 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT46 | V04 | LOW change / HIGH preservation value |
| W-PT47 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/dashboard/settings/page.tsx | apps/web/app/dashboard/settings/page.tsx | SettingsPage | KEEP | ไม่มี source change ที่จำเป็น; คง current settings layout; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20; P L1–28 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT47 | V07 | LOW change / HIGH preservation value |
| W-PT48 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/app/merchants/new/create-merchant-form.tsx | apps/web/app/merchants/new/create-merchant-form.tsx | CreateMerchantForm | KEEP | ไม่มี source change ที่จำเป็น; คง real create merchant form; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E16; P L1–58 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT48 | V02,V03 | LOW change / HIGH preservation value |
| W-PT49 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/onboarding/store-information-form.tsx | apps/web/components/onboarding/store-information-form.tsx | StoreInformationForm | KEEP | ไม่มี source change ที่จำเป็น; คง store/FAQ forms; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E17; P L1–123 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT49 | V03 | LOW change / HIGH preservation value |
| W-PT50 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/onboarding/line-connection-form.tsx | apps/web/components/onboarding/line-connection-form.tsx | LineConnectionForm | KEEP | ไม่มี source change ที่จำเป็น; คง LINE proof/revision UX; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E19,E20; P L1–298 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT50 | V04 | LOW change / HIGH preservation value |
| W-PT51 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/onboarding/activation-page.tsx | apps/web/components/onboarding/activation-page.tsx | ActivationPage | KEEP | ไม่มี source change ที่จำเป็น; คง activation UX; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E20,E21; P L1–88 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT51 | V04 | LOW change / HIGH preservation value |
| W-PT52 | P0 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/components/dashboard/LiveMessagesFeed.tsx | apps/web/components/dashboard/LiveMessagesFeed.tsx | LiveMessagesFeed | KEEP | ไม่มี source change ที่จำเป็น; คง latest-message presentation; ไม่ต้องเปลี่ยนเพื่อย้าย inference; E23,E20; P L1–210 | P session/DB/HTTP ตาม responsibility; prerequisites P0 requirements | PT52 | V04 | LOW change / HIGH preservation value |
| W-BE01 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/ai-integration/ai-integration.service.ts | apps/api/src/modules/ai-integration/ai-integration.service.ts | AiIntegrationService.chat/withMerchantContext | ADAPT | เปลี่ยน outboundenvelope/validator/failurepath; KEEP ไม่พอ: ต้องเลือก QA/propagatebudget+scope+profile และรับ decision; E04; P L1–131 | InternalAiService/contract/auth; prerequisites P2 | BE01 | V05,V06,V07,V12,V14 | HIGH |
| W-BE02 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/ai-integration/ai-contract.types.ts | apps/api/src/modules/ai-integration/ai-contract.types.ts | AiChatRequest/AiChatResponse/context types | ADAPT | extend หรือ version ตาม decision; KEEP ไม่พอ: missingbackendflag/guards/clarify และ required semantics; E03; P L1–218 | API+AIcopies/runtimevalidation; prerequisites P0 | BE02 | V01,V05,V07,V13 | HIGH |
| W-BE03 | P4 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/internal-ai/internal-ai.service.ts | apps/api/src/modules/internal-ai/internal-ai.service.ts | exports/history/settings/sync | ADAPT | เพิ่ม consistentauthorizedreads; KEEP ไม่พอ: missingversion/snapshot; ต้องคง P normalization/ownership; E05; P L1–380 | Prisma/settings/revision; prerequisites P3 | BE03 | V06,V07,V09,V11 | HIGH |
| W-BE04 | P4 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/internal-ai/internal-ai.controller.ts | apps/api/src/modules/internal-ai/internal-ai.controller.ts | InternalAiController | ADAPT | เพิ่ม version/snapshot/queryroutes; KEEP ไม่พอ: ไม่มี3callbacks และ request-scoped policy; E06; P L1–63 | Pguard/DTO/jobauthority; prerequisites P3 | BE04 | V06,V08,V11,V12 | HIGH |
| W-BE05 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts | apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts | AiPolicyResolver.resolve | ADAPT | reusecoarsegates พร้อม runtimepermissions; KEEP อย่างเดียวคุมแค่ inlineexports; callback/AST ต้อง policy เดียวกัน; E18; P L1–24 | normalized profile; prerequisites P2 | BE05 | V06,V07,V09 | HIGH |
| W-BE06 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/line-webhooks/line-webhooks.service.ts | apps/api/src/modules/line-webhooks/line-webhooks.service.ts | respond/ownedJob/generationMetadata | ADAPT | decision-reservationcooperation/localcodes; KEEP ไม่พอ: Msafetytransition ขัด reservation; Ollamametadata ถูก drop; E19,E25; P L1–268 | channelruntime/epoch/decision; prerequisites P5 | BE06 | V04,V06,V12,V13,V14 | VERY HIGH |
| W-BE07 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/readonly-query.service.ts | apps/api/src/modules/internal-ai/readonly-query.service.ts | ReadonlyQueryService.query/scopedRelations | ADAPT | portscopedread-onlycore+authorizedfacts; REUSE alone ไม่พอ: needsrequest policy/current epoch/NULLfacts/deadline; E07; M L1–81 | Prisma/compiler/trustedcontext; prerequisites P3 | BE07 | V06,V08,V09,V12 | HIGH |
| W-BE08 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/readonly-query.compiler.ts | apps/api/src/modules/internal-ai/readonly-query.compiler.ts | compileReadonlyQuery/aggregateOutputName | REUSE | เพิ่ม module ที่ P ไม่มีโดยไม่เปลี่ยน grammar; คง ASTallowlist/boundliterals/canonical aliases; policylayer แยก; E08; M L1–177 | pgsql-ast-parser/Nestexception; prerequisites P3 | BE08 | V08,V09 | MEDIUM |
| W-BE09 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/ai-integration/ai-response.validator.ts | apps/api/src/modules/ai-integration/ai-response.validator.ts | assertAiChatResponse | ADAPT | validatecoherentreply/guards/actions; REUSE alone ไม่พอ: tightenrequiredscope/provenance/localcontractswithoutlosingdecisionchecks; E24; M L1–39 | contract/request context; prerequisites P4 | BE09 | V05,V06,V09,V13,V14 | HIGH |
| W-BE10 | P7 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/ai-integration/ai-safety.service.ts | apps/api/src/modules/ai-integration/ai-decision-coordinator.ts | isAiActive/record | ADAPT | portdecision persistenceinsidechosenboundary; REUSEunchanged ทำ Pnotification ล้ม; ต้องร่วม transaction/idempotencykey; E25; M L1–81 | Prisma/conversation/audit/ticket; prerequisites P5 | BE10 | V06,V14 | VERY HIGH |
| W-BE11 | P4 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/internal-ai/internal-ai.module.ts | apps/api/src/modules/internal-ai/internal-ai.module.ts | InternalAiModule | ADAPT | registernewproviders; KEEP ไม่พอ: missingquery/guardproviders; ห้ามเสีย settingsDI; E05; P L1–14 | PrismaModule/settings/query; prerequisites P3 | BE11 | V01,V06,V08 | MEDIUM |
| W-BE12 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/ai-integration/ai-integration.module.ts | apps/api/src/modules/ai-integration/ai-integration.module.ts | AiIntegrationModule | ADAPT | targetedDIcomposition; KEEP ไม่พอ: newvalidator/safetycoordinationproviders; E04; P L1–10 | InternalAiModule/decision; prerequisites P5 | BE12 | V01,V14 | MEDIUM |
| W-BE13 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/internal-ai.service.ts | apps/api/src/modules/internal-ai/internal-ai.service.ts | exportKnowledgeVersion/Snapshot + legacyexports | ADAPT | referencebehaviorport เข้าฐาน P พร้อม adaptationsBE03; reuse เฉพาะ version/snapshotbehavior; ไม่ portweakvectorsync/legacysettings ทั้ง class; E05; M L1–390 | revision/Prisma/lifecycle; prerequisites P3 | BE13 | V06,V07,V11 | HIGH ifwhole class |
| W-BE14 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/internal-ai.controller.ts | apps/api/src/modules/internal-ai/internal-ai.controller.ts | knowledgeVersion/knowledgeSnapshot/query | ADAPT | reuseendpointpurpose ไม่ replacePcontroller; REUSEmanualtokenhandler ไม่คง Pguardordering; adaptregistration/auth; E06; M L1–111 | queryDTO/guard/service; prerequisites P3 | BE14 | V06,V08,V11 | HIGH |
| W-BE15 | P3 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts | apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts | buildAiChatRequest | ADAPT | noneunlessversiondecisionrequires; same blob; persistedidentitymapping คงได้ถ้า scope เติมที่ integrationlayer; E03; P L1–40; M L1–40 | DBjob/contract; prerequisites P2 | BE15 | V04,V05 | LOW |
| W-DB01 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/schema.prisma | apps/api/prisma/schema.prisma | Merchant/MerchantKnowledgeRevision relation | ADAPT | one proposed model+relation; KEEP ไม่พอสำหรับ Mrevisionlookup; additiveonly ไม่ replacePmodels; E02,E09; P L1–742 | revisionDDL/Prismagenerate; prerequisites P1 | DB01 | V01,V06,V11 | HIGH |
| W-DB02 | P2 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql | apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql | revisionDDL/function/triggers/backfill | ADAPT | sourceforfutureadditivemigrationN06; REUSEdesign แต่ต้อง reviewPdeployment/permissions/concurrency; ไม่แก้ old migration; E09; M L1–80 | P full schema/runtime writers; prerequisites P1 | DB02 | V03,V11 | HIGH |
| W-DB03 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql | apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql | sevenFKs/fouruniquetargets | KEEP | none; คง tenantintegrity; noDDLweakening เพื่อ portM; E09; P L1–32 | Pparenttables; prerequisites P1 | DB03 | V06,V11 | CRITICAL preservation |
| W-DB04 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql | apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql | LINEclaims/proof/immutabletriggers | KEEP | none; canonicalLINE และ proofconstraints เป็น authority; E09; P L1–69 | channel/platform; prerequisites P1 | DB04 | V04,V06 | CRITICAL preservation |
| W-DB05 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql | apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql | activationproofCHECK/actorFK | KEEP | none; ไม่ใช้ conversationAI_ACTIVE แทน merchantactivation; E09; P L1–13 | settings/user; prerequisites P1 | DB05 | V04,V14 | HIGH preservation |
| W-DB06 | P2 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql | apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql | foundationDDL | KEEP | none; same blob;ไม่ rewritehistory หรือ addcommerce; E09; P L1–756; M L1–756 | Prisma/current DB; prerequisites P1 | DB06 | V11 | HIGH preservation |
| W-AI01 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/qa/engine.ts | apps/ai-service/src/modules/qa/engine.ts | QaEngine.prepare/retrieveOnly/answer | ADAPT | runtimecontextandcontrolseams; preserve fresh original-source/version/policy metadata when reusing vectors (M L70–74); REUSEcorealone ขาด scope/policy/budget/settings; ห้าม redesignranking/grounding; E12; M L1–237 | Ollama/embeddings/backend/RAG/renderer; prerequisites P4 | AI01 | V05,V06,V07,V09,V11,V12 | HIGH |
| W-AI02 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/chat-pipeline.ts | apps/ai-service/src/modules/chat-pipeline.ts | ChatPipeline.chat/constructor | ADAPT | explicit local path/profile/decisionenvelope; KEEPselector/defaultconstructor ยังดึง inline/cloud; needslocaldispatch/decisionmapping; E11; M L1–154 | QaEngine/tools/façade; prerequisites P4 | AI02 | V01,V05,V07,V14 | HIGH |
| W-AI03 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/embeddings/index.ts | apps/ai-service/src/modules/embeddings/index.ts | EmbeddingsService | ADAPT | local-onlyIOandcancellation; REUSE alone มี Gemini และไม่รับ parent deadline; keepBGEidentity/cachemath; E27; M L1–128 | Ollama/BGE/fingerprint; prerequisites P4 | AI03 | V05,V10,V11,V12 | HIGH |
| W-AI04 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/llm/ollama-client.ts | apps/ai-service/src/modules/llm/ollama-client.ts | OllamaClient.generateJson | ADAPT | remaining budget/signal/shapevalidation; REUSE alone60stimeout ไม่ respectPbudget; schemaJSONParsechecksneeded; E26; M L1–22 | Qwen/Ollama/fetch; prerequisites P4 | AI04 | V05,V12,V15 | HIGH |
| W-AI05 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/guardrails/index.ts | apps/ai-service/src/modules/guardrails/index.ts | GuardrailService/containsSecret | ADAPT | localconfigcleanup+safe output gatecooperation; KEEPcloudkeycatalog ไม่ futurelocal; preservegenericsecret/actionchecksandpolicycoverage; E30; M L1–131 | request/evidence/profile; prerequisites P4 | AI05 | V05,V06,V07,V09 | MEDIUM-HIGH |
| W-AI06 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/rag/document-chunker.ts | apps/ai-service/src/modules/rag/document-chunker.ts + packages/shared/src/ai-evidence.ts | chunkKnowledgeDocuments/deterministicUuid | ADAPT | none; same blobP; no algorithm changejustified; E32; M L1–211 | crypto/text; prerequisites P4 | AI06 | V10,V11 | LOW |
| W-AI07 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/rag/vector-document.builder.ts | apps/ai-service/src/modules/rag/vector-document.builder.ts | buildProductKnowledgeDocument/KBbuilder | REUSE | no initial algorithm change; preservestatictext/live factseparation; E33; M L1–94 | activeexports/chunker; prerequisites P4 | AI07 | V09,V10 | MEDIUM |
| W-AI08 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/retrieval/index.ts | apps/ai-service/src/modules/retrieval/index.ts | retrieveDocuments/RRF/corpusIndex | REUSE | none; preserveweights/ranks/tenant-beforestats; E29; M L1–114 | BM25/cosine/ICU; prerequisites P4 | AI08 | V06,V10,V15 | MEDIUM |
| W-AI09 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/retrieval/bm25.ts | apps/ai-service/src/modules/retrieval/bm25.ts | tokenize/Bm25Index | REUSE | none; ThaiICU/SKU/normalizationexisting; E29; M L1–56 | Intl.Segmenter/Node; prerequisites P4 | AI09 | V10 | MEDIUM |
| W-AI10 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/context.ts | apps/ai-service/src/modules/mcp/context.ts | buildVectorDocumentsFromContext | ADAPT | noneforauthorizedsnapshot; QAusesbuilderwithoutSDK; scopecheckedbeforeuse; E33; M L1–69 | staticbuilders/chunker; prerequisites P4 | AI10 | V06,V10,V11 | MEDIUM |
| W-AI11 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/qa/grounding.ts | apps/ai-service/src/modules/qa/grounding.ts + packages/shared/src/ai-evidence.ts | bindClaims/renderCatalogRow | ADAPT | none; exactsource binding/canonicalevidenceno algorithm change; E34; M L1–21 | evidence/claims; prerequisites P4 | AI11 | V09,V10 | HIGH preservation |
| W-AI12 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/qa/customer-renderer.ts | apps/ai-service/src/modules/qa/customer-renderer.ts + packages/shared/src/ai-presentation.ts | renderCustomerRow/renderCustomerAnswer | ADAPT | boundedpresentationandcertaintyhandling; REUSE aloneignoresPpreferences; facts/quoteintegritymustremain; E34; M L1–90 | bound claims/rows/profilepresentation; prerequisites P4 | AI12 | V07,V09,V14 | HIGH |
| W-AI13 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/qa/fallback.ts | apps/ai-service/src/modules/qa/fallback.ts | permitsNameSearchFallback | REUSE | none; boundedASTfallbackpreservesquerysemantics; E34; M L1–22 | pgsql-ast-parser; prerequisites P4 | AI13 | V05,V08,V09 | MEDIUM |
| W-AI14 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/server.ts | apps/ai-service/src/modules/mcp/server.ts | createMcpServer/handleMcpRequest | ADAPT | noneuntilPart5; protocol capabilitydecision ก่อนลบ SDKclosure; E14; M L1–49 | SDK/tools/resources; prerequisites P5 | AI14 | V14 | MEDIUM |
| W-AI15 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/tools.ts | apps/ai-service/src/modules/mcp/tools.ts | McpToolRegistry | ADAPT | local-onlyadaptifretained; QAdoesnotneedprotocolbutapp/pipelineeagerimportregistry; E14; M L1–92 | tools/embeddings/façade; prerequisites P5 | AI15 | V01,V14 | MEDIUM |
| W-AI16 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/resources.ts | apps/ai-service/src/modules/mcp/resources.ts | readResource/templates | ADAPT | noneuntildecision; samecapabilitypreservationdecision;ไม่ blindremove; E14; M L1–45 | SDK/context/merchantScope; prerequisites P5 | AI16 | V06,V14 | MEDIUM |
| W-AI17 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/experiments/qa/dataset.ts | apps/ai-service/src/experiments/qa/dataset.ts | qaCases/gold | REUSE | noneexistinggold; keephistoricalgold/held-out; appendintegrationcasesseparately; E42; M L1–86 | fixtureidentities; prerequisites P6, P7 | AI17 | V15 | LOW |
| W-AI18 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/experiments/qa/grading.ts | apps/ai-service/src/experiments/qa/grading.ts | gradeAnswer/retrievalMetrics | REUSE | noneunlesscontractchangesrequireexplicitadapter; don'tweakenqualitygatesforpassrate; E42; M L1–92 | QaAnswer/dataset; prerequisites P6, P7 | AI18 | V15 | MEDIUM |
| W-AI19 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/experiments/qa/run.ts | apps/ai-service/src/experiments/qa/run.ts | main/captureCodeManifest | ADAPT | newauthorizedharness/provenance; KEEPold fixtures/auth/paths ไม่ตรง P/combinedsource; E42; M L1–269 | isolatedDB/localmodels/manifest; prerequisites P6, P7 | AI19 | V11,V15 | MEDIUM |
| W-AI20 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/experiments/qa/load.ts | apps/ai-service/src/experiments/qa/load.ts | loadrunner/telemetry | ADAPT | authorizedboundedload+coldwarmclassification; KEEPoldcontext/cancellation/configunrepresentative; E42; M L1–197 | runutilities/models; prerequisites P6, P7 | AI20 | V12,V15 | MEDIUM |
| W-AI21 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/retrieval/knowledge-index.ts | apps/ai-service/src/modules/retrieval/knowledge-index.ts | KnowledgeIndex | REUSE | retain compatibility re-export dependency from retrieval/index.ts; not a second primary QA cache; utility ไม่ใช่ QaEnginecache; noprimaryindexreplacementneeded; E29; M L1–42 | retrievalexport; prerequisites P5 | AI21 | V10,V11ifused | LOW |
| W-AI22 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/intent-classifier/index.ts | apps/ai-service/src/modules/intent-classifier/index.ts | IntentClassifier | REUSE | retainuntilMCPdecision; inline/toolsuse; notQAplannerreplacement; E32; M L1–90 | registry; prerequisites P5 | AI22 | V05,V14ifused | LOW |
| W-AI23 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/memory/index.ts | apps/ai-service/src/modules/memory/index.ts | MemoryService | REUSE | none; emptyloader; noapprovedpersistent memoryfeature; E32; M L1–5 | tools; prerequisites P5 | AI23 | V07 | LOW |
| W-AI24 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/confidence/index.ts | apps/ai-service/src/modules/confidence/index.ts | ConfidenceService | REUSE | semanticsdecisionbeforeport; inlineheuristicnotQAbinary; don'tsubstituteorsilentlyremoveprotocol capability; E31; M L1–69 | intent/chunks/threshold; prerequisites P5 | AI24 | V05,V07,V13 | MEDIUM |
| W-AI25 | P1 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/app.ts | apps/ai-service/src/app.ts | createApp/authorized/chat | ADAPT | localentry+scopedcontract/auth/errorcontrol; KEEPdevfallback/schema/dispatcherdoesn'tpreservePsecurity/deadlines; E10; M L1–84 | ChatPipeline/Zod/MCP; prerequisites P0 | AI25 | V01,V05,V06,V12,V14 | HIGH |
| W-AI26 | P1 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/index.ts | apps/ai-service/src/index.ts | envloader/listen | ADAPT | explicitlocalstartupvalidation; REUSEenvloadbutPproductioncredentialpolicy/startupvalidationmissing; E10; M L1–51 | createApp/config; prerequisites P0 | AI26 | V01,V13 | MEDIUM |
| W-AI27 | P1 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/types/ai-contract.types.ts | apps/ai-service/src/types/ai-contract.types.ts | request/response/profile | ADAPT | targetedcontractalignment; KEEPcopiesomitPprofile/execution; optionaltypesnotruntimeguarantee; E03; M L1–306 | schema/APIcopy; prerequisites P0 | AI27 | V01,V05,V07 | HIGH |
| W-AI28 | P1 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/schemas.ts | apps/ai-service/src/modules/mcp/schemas.ts | chatSchema/settingsSchema/assertMerchantContext | ADAPT | validatedenvelopewithscope/profile/budget; KEEPstripsrequiredPfields/sizepolicy; schemaauthorityneeded; E14; M L1–103 | Zod/contracts; prerequisites P0 | AI28 | V05,V06,V07 | HIGH |
| W-AI29 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/qa/backend.ts | apps/ai-service/src/modules/qa/backend.ts | HttpKnowledgeBackend | ADAPT | scopedcallbackheaders/remaining budget/errors; KEEPmerchantID+beareronlynotexecutionauthorization/noaggregatecancel; E13; M L1–27 | internalAPI/token/jobcontext; prerequisites P3 | AI29 | V06,V11,V12 | HIGH |
| W-AI30 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/rag/index.ts | apps/ai-service/src/modules/rag/index.ts | RagService | REUSE | noneinitial; modeadapterexisting; don'tchangetopK/rankingwithoutneed; E33; M L1–29 | retrievalcore; prerequisites P4 | AI30 | V10,V15 | MEDIUM |
| W-AI31 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/evaluation/index.ts | apps/ai-service/src/modules/evaluation/index.ts | EvaluationService | REUSE | none; inlineutilitynotofflinegradingorQAacceptanceauthority; E32; M L1–12 | tools; prerequisites P5 | AI31 | V05ifused | LOW |
| W-AI32 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/context-builder/index.ts | apps/ai-service/src/modules/context-builder/index.ts | ContextBuilder | REUSE | none; aggregationutilitynotrequirednew framework; E32; M L1–19 | tools; prerequisites P5 | AI32 | V14ifused | LOW |
| W-RM01 | P1 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/llm/gemini-client.ts | apps/ai-service/src/modules/llm/gemini-client.ts | GeminiClient/extractGeminiText | REMOVE | removeGoogleAIHTTPclient; KEEP ขัด Full Local; coordinatedcallerreplacement ก่อนลบ; E26; P L1–164; M L1–184 | LLMfaçade/behavior tests; prerequisites P0 | RM01 | V01,V05 | HIGH ifearly |
| W-RM02 | P1 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/llm/index.ts | apps/ai-service/src/modules/llm/index.ts | LlmReplyService/providerdispatch | ADAPT | noactivecloudselector; KEEPcloudimports/OpenAIreserved ผิด future; directQA/localdispatcher แทน; E26; P L1–65; M L1–72 | index/chatpipeline; prerequisites P0 | RM02 | V01,V05,V13 | HIGH |
| W-RM03 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/openai-client/index.ts | apps/ai-service/src/modules/openai-client/index.ts | OpenAiClientStub | REMOVE | removeunusedcloudplaceholder; KEEPobsoletecloudstub; ต้องตัด Pindeximports ด้วย; E26; P L1–9 | Pindex/health; prerequisites P0 | RM03 | V01,V05 | MEDIUM |
| W-RM04 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/embeddings/index.ts | apps/ai-service/src/modules/embeddings/index.ts | Gemini EmbeddingsService | REPLACE | switchembeddingimplementation; KEEP ไม่สร้าง BGEvectors และผูก Gemini; localservice แทน; E27; P L1–323 | Pindex/RAG/sync; prerequisites P0 | RM04 | V10,V11,V12 | HIGH |
| W-RM05 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/index.ts | apps/ai-service/src/index.ts | customMCP/buildAiChatResponse | REPLACE | localentryreplacement; KEEP monolithretainscloud/inline; preserveauth/budget/policyseamsseparately; E10; P L1–947 | alllegacyAIimports; prerequisites P0 | RM05 | V01,V05,V12,V14 | HIGH |
| W-RM06 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/rag/index.ts | apps/ai-service/src/modules/rag/index.ts | weightedRagService | REPLACE | Mcoreasprimarycandidate; KEEPasprimarywouldnotpreserveMretrieval; nojustificationdualtuning; E33; P L1–255 | legacyindex/fallback; prerequisites P4 | RM06 | V05,V10,V15 | HIGH |
| W-RM07 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/rag/vector-document.builder.ts | apps/ai-service/src/modules/rag/vector-document.builder.ts | numericproductbuilder | REPLACE | staticbuilder+live hydrate; KEEPvolatileprice/stockchunks ขัด static index/liveSQLdesign; E33; P L1–103 | chunker/embedding; prerequisites P4 | RM07 | V09,V10 | HIGH |
| W-RM08 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/vector-store/index.ts | apps/ai-service/src/modules/vector-store/index.ts | VectorStoreClient | REMOVE | retireclientnotdeleteDBrows; KEEPunusedwrites เพิ่ม closure; candidateonlyifinline/storagedecisionremovesall callers; E33; P L1–76 | legacyindex/internalAPI; prerequisites P0 | RM08 | V06,V10 | MEDIUM conditional |
| W-RM09 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/vector-store/index.ts | apps/ai-service/src/modules/vector-store/index.ts | syncDocuments | UNDECIDED | noneuntilstorage/inlinechoice; QAdoesn'tcallbutinline/SDKcapabilitymayrequire; noearlyremoval; E33; M L1–70 | ChatPipeline.inline; prerequisites P5 | RM09 | V05,V06,V10 | MEDIUM |
| W-RM10 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/chat-pipeline.ts | apps/ai-service/src/modules/chat-pipeline.ts | inlineblock/constructorfields | UNDECIDED | ifretiredadaptDIandroutes; REMOVE candidateonlyafterMCP/inlinepreservationdecision; KEEP unchangedcloudclosurestillinvalid; E11; M L1–154 | app.tools/façade/registry; prerequisites P5 | RM10 | V01,V05,V14 | HIGH |
| W-RM11 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/mock-ai-reply/index.ts | apps/ai-service/src/modules/mock-ai-reply/index.ts | MockAiReplyService | REPLACE | localfixed/verifiedfallbackbydecision; KEEPoldenginefallbacknotsameMgrounding; retainintentgoldandrequiredsafeUX; E34; P L1–170 | legacyindex/façade; prerequisites P4 | RM11 | V05,V07,V09 | HIGH |
| W-RM12 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts | apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts | trustedcatalogfallback | KEEP | retain pure deterministic legacy utility pending consumers; do not make it a primary QA fallback; portableknown-vsunknownalgorithm; cleanupnotbeforefallbackdecision; E34; P L1–77 | oldmockreply; prerequisites P4 | RM12 | V09 | MEDIUM |
| W-RM13 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mock-ai-reply/index.ts | apps/ai-service/src/modules/mock-ai-reply/index.ts | MockAiReplyService | REUSE | noneuntildecision; QAindependentbutregistrytoolneedsit; checkMCP consumerbeforeREMOVE; E34; M L1–164 | registry/inline; prerequisites P5 | RM13 | V05,V14 | MEDIUM |
| W-RM14 | P1 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/llm/llm.types.ts | apps/ai-service/src/modules/llm/llm.types.ts | provider/result/inputtypes | ADAPT | local-onlytypescoordinatedwithcontracts; KEEPcloudliteral/interfacesstaleafterreplacement; retainlocaltelemetrymeaning; E26; P L1–35; M L1–28 | façade/consumer/tests; prerequisites P0 | RM14 | V01,V13 | MEDIUM |
| W-IN01 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | Dockerfile | Dockerfile | buildstages | ADAPT | minimalbuildcontext/ordering; KEEPbuildmustincludecombineddeps/client; don'tcopyMNode20wholesale; E35; P L1–52 | root/lock/packages; prerequisites P0 | IN01 | V01,V13 | MEDIUM |
| W-IN02 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docker-compose.yml | docker-compose.yml | AI/API/services/env | ADAPT | localsettings/privatecallbacknetwork; KEEPnoOllamaconnectivity/cloudvars; retainPports/DBsplit/maintenanceinit; E35; P L1–170 | localmodels/tokens/API; prerequisites P0 | IN02 | V01,V12,V13 | HIGH |
| W-IN03 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | .env.example | .env.example | AIenvironmentexample | ADAPT | local-onlyAIexamples; KEEPcloudvariablesmisleadfull-local config; preserveidentity/LINEkeys; E35; P L1–46 | runtimeconsumers; prerequisites P0 | IN03 | V01,V13 | MEDIUM |
| W-IN04 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/deployment/runtime.env.example | docs/deployment/runtime.env.example | deploymentenvcatalog | ADAPT | localmodel/scopedauthconfig; KEEPcloudAIkeysafterremovalstale; preserveOAuth/keyring/DB; E35; P L1–44 | Compose/runbooks; prerequisites P0 | IN04 | V01,V13 | MEDIUM |
| W-IN05 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/provisioning/api-runtime-grants.sql | apps/api/prisma/provisioning/api-runtime-grants.sql | runtimeprivileges | ADAPT | explicitminimalprivileges; KEEPcurrentlyinsufficientsettings/activationandnewtrigger/audit; E39; P L1–18 | actualrole/DDL/invoker functions; prerequisites P1 | IN05 | V02,V03,V11,V14 | HIGH |
| W-IN06 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | scripts/setup-local-models.ps1 | scripts/setup-local-models.ps1 | daemon/modelsetup | ADAPT | localreadiness/configprovenance; REUSE alonehostassumptions/notimmutablemodelidentity; requiredeploymentdecision; E35; M L1–24 | Ollama/Qwen/BGE; prerequisites P6, P7 | IN06 | V13,V15 | MEDIUM |
| W-IN07 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/package.json | apps/ai-service/package.json | dependencies/scripts | ADAPT | minimumlocaldependencyunion; KEEPmissingMZod/parser/optionalSDK; removeobsoletebuildtargetsafterclosure; E36; P L1–22 | chosenAIentry/lock; prerequisites P0 | IN07 | V01,V14 | MEDIUM |
| W-IN08 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/package.json | apps/api/package.json | dependencies/scripts | ADAPT | addparser/new testregistration; KEEPmissingSQLparser/scripts; preserveplatformdeps; E36; P L1–64 | compiler/Prismaclient/Ptests; prerequisites P0 | IN08 | V01,V08 | MEDIUM |
| W-IN09 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/config/src/index.ts | packages/config/src/index.ts | envKeys/envExample | ADAPT | removeAIcloudcatalog/addlocalnames; KEEPcloudkeys/diagnosticcatalogstale; notactualauthorityalone; E40; P L1–87 | appenvreaders; prerequisites P0 | IN09 | V01,V13 | LOW-MEDIUM |
| W-IN10 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | pnpm-lock.yaml | pnpm-lock.yaml | resolveddependency graph | ADAPT | plannedminimalresolutionupdate; KEEPnotresolveaddedpackages; MwholelocklosesPpackages; E36; P L1–4208 | manifests/pnpm9.12; prerequisites P0 | IN10 | V01 | MEDIUM |
| W-IN11 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | package.json | package.json | rootbuild/devscripts | KEEP | noneinitial; existingworkspaceordercanremain; onlyadjustifnew testentryneedsit; E36; P L1–23 | shared/config/API/AI/Web; prerequisites P0 | IN11 | V01 | LOW |
| W-IN12 | P1 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | tsconfig.base.json | tsconfig.base.json | strictES2022 | KEEP | none; samebaseconfig; nostrictnessrelaxationjustforport; E36; P L1–11; M L1–11 | TypeScript; prerequisites P0 | IN12 | V01 | LOW |
| W-IN13 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/shared/src/index.ts | packages/shared/src/index.ts | domainenums/User/AiResponse | ADAPT | noneunlesscontractdecisionexplicit; preservePextendedChannelStatus/nullableemail; don'treplacewitholderM; E40; P L1–193 | sharedconsumers; prerequisites P0 | IN13 | V01 | LOW |
| W-IN14 | P1 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/package.json | apps/ai-service/package.json | SDK/Zod/parserresolutions | REUSE | portchosenlocaldependenciesIN07; referenceonlyselectedrequireddepsnotwhole workspace overwrite; E36; M L1–26 | Mentry/tests; prerequisites P0 | IN14 | V01,V14 | MEDIUM |
| W-IN15 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | docker-compose.yml | docker-compose.yml | originallocalruntime configuration | DEFERRED | nooriginalconfigcopy; useasevidencenotportglobalLINE/adminDB/all-interfaceports; E35; M L1–173 | Mhostmodels; prerequisites P6, P7 | IN15 | V13 | LOW change |
| W-IN16 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/package.json | apps/web/package.json | frontenddependencies/scripts | KEEP | none; noengine-specificnewwebdependencyrequired; E36; P L1–39 | Next/React/PUItests; prerequisites P0 | IN16 | V01,V02 | LOW |
| W-IN17 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/request-budget.ts | apps/ai-service/src/request-budget.ts | RequestBudget/operationControl | ADAPT | reuse operationControl/cancellation helpers; adapt RequestBudget fixed 19s/3s/15s assumptions to absolute work deadline and stage remaining budgets; AR08/TD09: legacy preprocessingMs reserves15s, so direct reuse with14s work budget would skip preparation; E28; P L1–56 | AbortSignal/timing; prerequisites P2 | IN17 | V12 | MEDIUM |
| W-IN18 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/service-auth.ts | apps/ai-service/src/service-auth.ts | configuredServiceToken/authmiddleware | REUSE | trustedserviceboundary; preservefailclosedauthinMentryratherthandevfallback; E39; P L1–31 | productiontokenpolicy; prerequisites P2 | IN18 | V01,V06,V13 | HIGH preservation |
| W-IN19 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/service-token-policy.ts | apps/ai-service/src/service-token-policy.ts | productioncredentialpolicy | REUSE | startupchecks; preservedistinctstrongpurposes; noproviderdependency; E39; P L1–18 | APIcopypolicy; prerequisites P2 | IN19 | V01,V06 | HIGH preservation |
| W-IN20 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/internal-service.guard.ts | apps/api/src/auth/internal-service.guard.ts | InternalServiceGuard | KEEP | nonecore; classguardbeforeDTOvalidationretained; scopesN01additional; E39; P L1–11 | service-tokenhelper; prerequisites P2 | IN20 | V06 | HIGH preservation |
| W-IN21 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/service-token.ts | apps/api/src/auth/service-token.ts | configuredServiceToken/tokencheck | KEEP | none; missingcredentialfailsclosed; E39; P L1–18 | productionpolicy; prerequisites P2 | IN21 | V06 | HIGH preservation |
| W-IN22 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/auth/service-token-policy.ts | apps/api/src/auth/service-token-policy.ts | servicepurposepolicy | KEEP | none; keepAPI/AIpolicyparity; E39; P L1–18 | AIpolicycopy; prerequisites P2 | IN22 | V01,V06 | HIGH preservation |
| W-IN23 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/prisma/prisma.service.ts | apps/api/src/prisma/prisma.service.ts | PrismaService/runtime-rolecheck | KEEP | noneunlessread-onlyclientdecision; rejectprivilegedruntime; MdefaultadminURLnotadopted; E39; P L1–21 | API_DATABASE_URL/role; prerequisites P1 | IN23 | V11 | HIGH preservation |
| W-IN24 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/main.ts | apps/api/src/main.ts | bootstrap/ValidationPipe | KEEP | noneinitial; Pvalidation/rawbody/servicepolicystartupretained; E37; P L1–39 | Nest/AppModule; prerequisites P0 | IN24 | V01,V02,V04 | HIGH preservation |
| W-IN25 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/app.module.ts | apps/api/src/app.module.ts | AppModuleregistrations | ADAPT | minimalDIregistration; KEEPneedsnewboundaryprovidersviamodules; don'tdropPmodules; E37; P L1–90 | existing+localintegrationmodules; prerequisites P0 | IN25 | V01,V13 | MEDIUM |
| W-N01 | P3 | CONCEPTUAL | ไม่มี — proposed target | apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts | apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts | executionauthorizationboundary | ADD | newrequest-scopedcallbackcheck; KEEP/REUSEservice beareronlycan'tbindjob/epoch/policy; mayextendexistingguardinstead; E06,E19,E21,E39; §12; conceptual; not an existing source file | Pjob/channel/DB/token; prerequisites P2 | N01 | V06,V07,V12,V14 | CRITICAL |
| W-N02 | P3 | CONCEPTUAL | ไม่มี — proposed target | apps/api/src/modules/merchant-ai-settings/ai-runtime-policy.ts | apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts | canonicalruntime policy | ADAPT | policybinding/revision/hashdecision; existingresolveronlyexportflags; AST/cache/outputoperationsneedsharedauthority; preferexistingresolverifclean; E18,E07,E12; §11–12; conceptual; not an existing source file | normalized profile/plan/sourcepolicy; prerequisites P2 | N02 | V06,V07,V09,V11 | CRITICAL |
| W-N03 | P5 | CONCEPTUAL | ไม่มี — proposed target | apps/ai-service/src/modules/qa/merchant-presentation.ts | apps/ai-service/src/modules/qa/merchant-presentation.ts | profilepresentationpolicy | ADD | boundedname/pronoun/tone/lengthbehavior; MrendererignoresPstyle; authored templatesneedseam; mayadaptcustomer-rendererinstead; E18,E34; §11; conceptual; not an existing source file | bound claims/profile/validator; prerequisites P4 | N03 | V07,V09,V14 | HIGH |
| W-N04 | P7 | CONCEPTUAL | ไม่มี — proposed target | apps/api/src/modules/ai-integration/ai-decision-coordinator.ts | apps/api/src/modules/ai-integration/ai-decision-coordinator.ts | decision-ticket-reservationcoordination | ADD | logical decision/owned notificationtransaction; MstandalonetransactionconflictsPownedJob; addresponsibilitynotnecessarilynewfile; E19,E25; §15; conceptual; not an existing source file | Pchannel/epoch/DB/Msafety; prerequisites P5 | N04 | V04,V06,V14 | CRITICAL |
| W-N05 | P3 | CONCEPTUAL | ไม่มี — proposed target | apps/ai-service/src/execution-control.ts | apps/ai-service/src/request-budget.ts | requestbudget/cancellationcontext | ADAPT | adapt existing request-budget.ts (no duplicate execution-control.ts) for14/15/20 absolute deadlines; remove incompatible fixed15s generation reserve from preprocessing; Mclientslackparent control; canreusePrequest-budgetfileinsteadofduplicate; E04,E12,E26–E28; §16; conceptual; not an existing source file | Pbudget/HTTP/Mclients; prerequisites P2 | N05 | V12,V15 | HIGH |
| W-N06 | P2 | CONCEPTUAL | ไม่มี — proposed target | apps/api/prisma/migrations/<approved_new_revision_migration>/migration.sql | apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql | additiverevisionmigration | ADD | revisiontable/triggers/backfillafterreview; Pmissingrevision; don'trewriteexistingmigrationhistory; exactnameundecided; E02,E09; §10; conceptual; not an existing source file | P full schema/MDDL/grants; prerequisites P1 | N06 | V03,V11 | HIGH |
| W-N07 | P8 | CONCEPTUAL | ไม่มี — proposed target | apps/api/tests/local-ai-compatibility.test.cjs | apps/api/tests/local-ai-compatibility.test.cjs | cross-systemregressionharness | ADD | controlledintegrationassertions; branchsuitesalonecannotprovecombinedpolicies/races; canextendexistingtestswithoutnewfile; E42; §18; conceptual; not an existing source file | authorizedlocalfixtures/contracts; prerequisites P6, P7 | N07 | V02–V15 | MEDIUM |
| W-TS01 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/ai-behavior.test.cjs | apps/ai-service/scripts/ai-behavior.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT local path; REMOVE CANDIDATE only extractor-only cloud assertions; keep behavior gold; E42; P L1–285 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS01 | V05,V10 | MEDIUM; avoid weakened assertions |
| W-TS02 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/deadline-pipeline.test.cjs | apps/ai-service/scripts/deadline-pipeline.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT local IO mocks; preserve deadline/disconnect/no-late-work invariants; E42; P L1–199 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS02 | V12 | MEDIUM; avoid weakened assertions |
| W-TS03 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/fallback-diagnostics.test.cjs | apps/ai-service/scripts/fallback-diagnostics.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT portable unknown/zero/catalog/errors; REMOVE CANDIDATE only Gemini-specific transport assertions after replacements; E42; P L1–218 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS03 | V05,V09,V13 | MEDIUM; avoid weakened assertions |
| W-TS04 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/merchant-policy.test.cjs | apps/ai-service/scripts/merchant-policy.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT Gemini prompt checks to local presentation; preserve all disabled-capability/fallback assertions; E42; P L1–48 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS04 | V07,V09 | MEDIUM; avoid weakened assertions |
| W-TS05 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/service-auth.test.cjs | apps/ai-service/scripts/service-auth.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT operational route inventory; retain fail-closed/distinct-token assertions; E42; P L1–56 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS05 | V06,V13 | MEDIUM; avoid weakened assertions |
| W-TS06 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/catalog-parser.test.cjs | apps/api/tests/catalog-parser.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–92 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS06 | V02,V03,V11 | LOW change |
| W-TS07 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/deadline-pipeline.test.cjs | apps/api/tests/deadline-pipeline.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–98 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS07 | V04,V12 | MEDIUM; avoid weakened assertions |
| W-TS08 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/generation-diagnostics.test.cjs | apps/api/tests/generation-diagnostics.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–48 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS08 | V13 | MEDIUM; avoid weakened assertions |
| W-TS09 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/latest-messages.test.cjs | apps/api/tests/latest-messages.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–85 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS09 | V02,V04,V06 | LOW change |
| W-TS10 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-activation-db.test.cjs | apps/api/tests/merchant-activation-db.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–116 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS10 | V04,V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS11 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-activation.test.cjs | apps/api/tests/merchant-activation.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–119 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS11 | V04,V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS12 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-ai-settings-db.test.cjs | apps/api/tests/merchant-ai-settings-db.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–89 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS12 | V02,V07,V11 | MEDIUM; avoid weakened assertions |
| W-TS13 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-ai-settings.test.cjs | apps/api/tests/merchant-ai-settings.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–102 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS13 | V02,V07,V11 | MEDIUM; avoid weakened assertions |
| W-TS14 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-line-configure.test.cjs | apps/api/tests/merchant-line-configure.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–341 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS14 | V04,V06,V14 | LOW change |
| W-TS15 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/onboarding-db.test.cjs | apps/api/tests/onboarding-db.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–73 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS15 | V02,V03,V11 | LOW change |
| W-TS16 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/onboarding.test.cjs | apps/api/tests/onboarding.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–166 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS16 | V02,V03,V11 | LOW change |
| W-TS17 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-b-db.test.cjs | apps/api/tests/phase-b-db.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–273 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS17 | V04,V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS18 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-b.test.cjs | apps/api/tests/phase-b.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–162 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS18 | V04,V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS19 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-cd-db.test.cjs | apps/api/tests/phase-cd-db.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–287 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS19 | V04,V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS20 | P7 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-cd.test.cjs | apps/api/tests/phase-cd.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants; E42; P L1–124 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS20 | V04,V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS21 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/store-information-db.test.cjs | apps/api/tests/store-information-db.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–71 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS21 | V02,V03,V11 | LOW change |
| W-TS22 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/store-information.test.cjs | apps/api/tests/store-information.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–127 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS22 | V02,V03,V11 | LOW change |
| W-TS23 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/tenant-security-db.test.cjs | apps/api/tests/tenant-security-db.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–191 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS23 | V02,V04,V06 | LOW change |
| W-TS24 | P3 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/tenant-security.test.cjs | apps/api/tests/tenant-security.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs; E42; P L1–123 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P2 | TS24 | V02,V04,V06 | LOW change |
| W-TS25 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/ai-context-interactions.cjs | apps/web/tests/ai-context-interactions.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–127 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS25 | V02,V03,V04,V07 | LOW change |
| W-TS26 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/ai-context-ui.cjs | apps/web/tests/ai-context-ui.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–4 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS26 | V02,V03,V04,V07 | LOW change |
| W-TS27 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/dashboard-interactions.cjs | apps/web/tests/dashboard-interactions.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–54 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS27 | V02,V03,V04,V07 | LOW change |
| W-TS28 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/dashboard-model.test.cjs | apps/web/tests/dashboard-model.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–20 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS28 | V02,V03,V04,V07 | LOW change |
| W-TS29 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/dashboard-owner-ui.cjs | apps/web/tests/dashboard-owner-ui.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–4 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS29 | V02,V03,V04,V07 | LOW change |
| W-TS30 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/latest-messages-api.test.cjs | apps/web/tests/latest-messages-api.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–34 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS30 | V02,V03,V04,V07 | LOW change |
| W-TS31 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/latest-messages-ui.cjs | apps/web/tests/latest-messages-ui.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–229 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS31 | V02,V03,V04,V07 | LOW change |
| W-TS32 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/line-webhook-url.test.cjs | apps/web/tests/line-webhook-url.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–29 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS32 | V02,V03,V04,V07 | LOW change |
| W-TS33 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/merchant-activation-api.test.cjs | apps/web/tests/merchant-activation-api.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–21 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS33 | V02,V03,V04,V07 | LOW change |
| W-TS34 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/merchant-line-api.test.cjs | apps/web/tests/merchant-line-api.test.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–89 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS34 | V02,V03,V04,V07 | LOW change |
| W-TS35 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/onboarding-ui.cjs | apps/web/tests/onboarding-ui.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–600 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS35 | V02,V03,V04,V07 | LOW change |
| W-TS36 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/responsive-ui.cjs | apps/web/tests/responsive-ui.cjs | static test declarations / assertions / fixtures | KEEP | future fixture/import/assertion treatment; no execution now; คง UI/client behavior ไม่ต้องเพิ่ม engine dependency; E42; P L1–167 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS36 | V02,V03,V04,V07 | LOW change |
| W-TS37 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/ai-behavior.test.cjs | apps/ai-service/scripts/ai-behavior.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT local path; REMOVE CANDIDATE only extractor-only cloud assertions; keep behavior gold; E42; M L1–200 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS37 | V05,V10 | MEDIUM; avoid weakened assertions |
| W-TS38 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/customer-renderer.test.cjs | apps/ai-service/scripts/customer-renderer.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT profile/unknown-fact cases; keep exact binding and canonical fact assertions; E42; M L1–120 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS38 | V07,V09 | MEDIUM; avoid weakened assertions |
| W-TS39 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-engine.test.cjs | apps/ai-service/scripts/qa-engine.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT new execution/policy context mocks; keep original planner/selector/binding cases; E42; M L1–565 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS39 | V05,V07,V09,V11,V12 | MEDIUM; avoid weakened assertions |
| W-TS40 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-experiment.test.cjs | apps/ai-service/scripts/qa-experiment.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT local authorized fixture/provenance; do not rewrite held-out gold; E42; M L1–217 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS40 | V12,V15 | MEDIUM; avoid weakened assertions |
| W-TS41 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-grounding.test.cjs | apps/ai-service/scripts/qa-grounding.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT profile/unknown-fact cases; keep exact binding and canonical fact assertions; E42; M L1–15 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS41 | V07,V09 | MEDIUM; avoid weakened assertions |
| W-TS42 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-load.test.cjs | apps/ai-service/scripts/qa-load.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT local authorized fixture/provenance; do not rewrite held-out gold; E42; M L1–63 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P6, P7 | TS42 | V12,V15 | MEDIUM; avoid weakened assertions |
| W-TS43 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/retrieval.test.cjs | apps/ai-service/scripts/retrieval.test.cjs | static test declarations / assertions / fixtures | REUSE | future fixture/import/assertion treatment; no execution now; รักษา BM25/Thai/SKU/RRF/identity math regression; E42; M L1–113 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS43 | V06,V10,V11 | MEDIUM; avoid weakened assertions |
| W-TS44 | P5 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/safety.test.cjs | apps/ai-service/scripts/safety.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT local profile/policy/entry; preserve injection/confidence/MCP assertions if protocol retained; E42; M L1–257 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P4 | TS44 | V05,V06,V07,V14 | MEDIUM; avoid weakened assertions |
| W-TS45 | P7 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/ai-safety.test.cjs | apps/api/scripts/ai-safety.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT transaction/owned reservation fixtures; unchanged transition would conflict; E42; M L1–141 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P5 | TS45 | V06,V14 | MEDIUM; avoid weakened assertions |
| W-TS46 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/readonly-query.test.cjs | apps/api/scripts/readonly-query.test.cjs | static test declarations / assertions / fixtures | ADAPT | future fixture/import/assertion treatment; no execution now; ADAPT role/auth/schema fixtures; preserve compiler allow/reject tests; E42; M L1–220 | compiled module/contracts + test-specific DB/HTTP/browser fixtures; prerequisites P3 | TS46 | V06,V08,V09,V11 | MEDIUM; avoid weakened assertions |
| W-DC01 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | README.md | README.md | current setup/runtime claims | ADAPT | future documentation accuracy; existing study reports never modified; KEEP cloud/default workflow claims stale after local migration; E35,E40; P L1–194 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC01 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC02 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/architecture/mcp-phase-2.md | docs/architecture/mcp-phase-2.md | MCP/AI architecture description | ADAPT | future documentation accuracy; existing study reports never modified; KEEP old custom/cloud pipeline description not future behavior; E10,E40; P L1–109 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC02 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC03 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/architecture/repo-structure.md | docs/architecture/repo-structure.md | module/route structure | ADAPT | future documentation accuracy; existing study reports never modified; KEEP misses added callbacks/decision boundary; update only actualfuturestructure; E40; P L1–107 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC03 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC04 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | docs/architecture/qa-system.md | docs/architecture/qa-system.md | QA algorithm/runtime documentation | ADAPT | future documentation accuracy; existing study reports never modified; REUSE algorithm explanation; revise auth/budget/policy/fact semantics to chosen implementation; E12,E41; M L1–520 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC04 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC05 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | docs/architecture/retrieval-index.md | docs/architecture/retrieval-index.md | RAM/revision/retrieval design | ADAPT | future documentation accuracy; existing study reports never modified; REUSE math; document actualidentity/freshness/storagedecision rather than stale assumptions; E29,E41; M L1–54 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC05 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC06 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | docs/experiments/qa-validation-final-20261005.md | docs/experiments/qa-validation-final-20261005.md | historical validation report | KEEP | future documentation accuracy; existing study reports never modified; preserve historical provenance; never rewrite old measurements as new results; E41; M L1–282 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC06 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC07 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/deployment/final-line-rollout.md | docs/deployment/final-line-rollout.md | LINE rollout/runbook | ADAPT | future documentation accuracy; existing study reports never modified; KEEP channel controls; local readiness/decision/failure/rollback instructions change; E35,E19; P L1–198 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC07 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-DC08 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/architecture/merchant-ai-activation.md | docs/architecture/merchant-ai-activation.md | activation/readiness documentation | ADAPT | future documentation accuracy; existing study reports never modified; KEEP DBreadiness semantics; distinguish model readiness and policy revocation; E21,E40; P L1–48 | chosen source/config/contracts; historical metadata where applicable; prerequisites P6, P7 | DC08 | V01,V13,V15; source-to-doc review | LOW code / MEDIUM misleading guidance |
| W-RM15 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/types/ai-contract.types.ts | apps/ai-service/src/types/ai-contract.types.ts | legacy HTTP/profile/provider types | ADAPT | align selected contract or retire duplicate after caller migration; KEEP old copies would drift from API/Mruntime; preserve profile/budget invariants in selected contract; E03; P L1–317 | APIcopy/AIentry; prerequisites P0 | RM15 | V01,V05,V07,V12 | HIGH |
| W-RM16 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/prompt-manager/index.ts | apps/ai-service/src/modules/prompt-manager/index.ts | PromptManager | REPLACE | replace active prompt call graph only after local flow ready; KEEP old prompt not QA planner/selector contract; preserve subordinate merchant rules requirements; E26; P L1–30 | legacyindex/Geminiinput; prerequisites P4 | RM16 | V05,V07,V09 | HIGH |
| W-RM17 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/guardrails/index.ts | apps/ai-service/src/modules/guardrails/index.ts | mock GuardrailService | REPLACE | actual input/context/output gates; KEEP always-allowed guard not equivalent Mprotection; local guards replace; E30; P L1–9 | legacyindex/mocktools; prerequisites P4 | RM17 | V05,V07,V09 | HIGH |
| W-AI33 | P5 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/src/modules/merchant-policy/index.ts | apps/ai-service/src/modules/merchant-policy/index.ts | merchantBehaviorInstruction/resolveMerchantFallback/applyMerchantOutputPolicy | ADAPT | select portable policy behavior; no unsupported routing claims; REUSE alone insufficient: no-admin-routing statement and old generation fallback differ from actual handover; preserve settings distinctions; E18; P L1–40 | profile/QA presentation/decision; prerequisites P4 | AI33 | V07,V09,V14 | HIGH |
| W-IN26 | P1 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | packages/config/src/index.ts | packages/config/src/index.ts | legacy env catalog | DEFERRED | no wholesale reuse; do not port globalLINE/cloud catalog over P; required local names derive actualMclients; E40; M L1–66 | Pconfig/localAIconsumers; prerequisites P0 | IN26 | V01,V13 | LOW |
| W-TS47 | P5 | P+M | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/ai-behavior.test.cjs | apps/ai-service/scripts/ai-behavior.test.cjs | extractGeminiText-only test declarations | REMOVE | retire extractor-only declarations after portable assertions preserved and local transport/error tests replace dependency; never delete the mixed suite; cloud-only extractor assertion unnecessary after caller removal; other same-file RAG/tenant/greeting tests retained; E42; P L1–285; M L1–200 | removedGeminiClient/imports; prerequisites P4 | TS47 | V01,V05,V10 | MEDIUM |
| W-X01 | P1 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | packages/shared/src/ai-contract.ts | runtime strict contracts | ADD | runtime strict contracts; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V06 | HIGH |
| W-X02 | P5 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | packages/shared/src/ai-evidence.ts | reused chunk/bind/canonical pure verification | ADD | reused chunk/bind/canonical pure verification; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P4 | SUPPLEMENTAL — not original impact | V05,V07,V09,V10 | HIGH |
| W-X03 | P5 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | packages/shared/src/ai-presentation.ts | finite deterministic presentation | ADD | finite deterministic presentation; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P4 | SUPPLEMENTAL — not original impact | V05,V07,V09,V10 | HIGH |
| W-X04 | P1 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | packages/shared/tsconfig.runtime-cjs.json | CommonJS runtime subpath build | ADD | CommonJS runtime subpath build; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V06 | HIGH |
| W-X05 | P1 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | packages/shared/scripts/build-runtime.cjs | dual-export build and generated CJS package boundary | ADD | dual-export build and generated CJS package boundary; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V06 | HIGH |
| W-X06 | P3 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/api/src/modules/internal-ai/ai-execution.service.ts | durable authority/admission/resource ledger | ADD | durable authority/admission/resource ledger; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P2 | SUPPLEMENTAL — not original impact | V06,V07,V11,V12 | HIGH |
| W-X07 | P5 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/ai-service/src/modules/qa/general-knowledge.ts | separate authorized general class | ADD | separate authorized general class; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P4 | SUPPLEMENTAL — not original impact | V05,V07,V09,V10 | HIGH |
| W-X08 | P6 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/api/src/modules/ai-integration/mcp-gateway.controller.ts | session/membership SDK gateway | ADD | session/membership SDK gateway; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P5 | SUPPLEMENTAL — not original impact | V02,V06,V14 | HIGH |
| W-X09 | P2 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql | AiExecution/logical key/policy revision | ADD | AiExecution/logical key/policy revision; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P1 | SUPPLEMENTAL — not original impact | V03,V06,V11,V12,V14 | HIGH |
| W-X10 | P2 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/api/prisma/migrations/20261128000300_local_ai_lifecycle_integrity/migration.sql | guarded transitions/deletion/indexes/new-row integrity | ADD | guarded transitions/deletion/indexes/new-row integrity; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P1 | SUPPLEMENTAL — not original impact | V03,V06,V11,V12,V14 | HIGH |
| W-X11 | P6 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/api/tests/local-mcp-security.test.cjs | protocol/auth negative suite | ADD | protocol/auth negative suite; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P5 | SUPPLEMENTAL — not original impact | V02,V06,V14 | HIGH |
| W-X12 | P5 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/ai-service/scripts/local-policy-semantics.test.cjs | operation/general/evidence adversarial cases | ADD | operation/general/evidence adversarial cases; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P4 | SUPPLEMENTAL — not original impact | V05,V07,V09,V10 | HIGH |
| W-X13 | P3 | CONCEPTUAL | ไม่มี — proposed target | ไม่มี | apps/api/tests/local-execution-lifecycle.test.cjs | revocation/draining/ABA/recovery suite | ADD | revocation/draining/ABA/recovery suite; AR01–AR08/G01–G11 required seam; no equivalent existing responsibility; PROPOSED IMPLEMENTATION DETAIL; §6 | previous phase checkpoint + strict contracts; prerequisites P2 | SUPPLEMENTAL — not original impact | V06,V07,V11,V12 | HIGH |
| W-S01 | P4 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts | apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts | ReadonlyQueryDto | ADAPT | reuse portable types/validation; no authority from legacy fields; verified dependency closure beyond 211 original rows; E06/E34; original pinned M blob | strict shared schemas + consumer adapters; prerequisites P3 | SUPPLEMENTAL — not original impact | V01,V06,V08,V14 | MEDIUM |
| W-S02 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/types/ai-response.ts | apps/ai-service/src/types/ai-response.ts | AiResponse | ADAPT | reuse portable types/validation; no authority from legacy fields; verified dependency closure beyond 211 original rows; E06/E34; original pinned M blob | strict shared schemas + consumer adapters; prerequisites P5 | SUPPLEMENTAL — not original impact | V01,V06,V08,V14 | MEDIUM |
| W-S03 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/shared/package.json | packages/shared/package.json | runtime exports/build dependencies | ADAPT | runtime exports/build dependencies; AR08 runtime packaging/export closure beyond Part04 rows; E43; pinned P | P1 strict pure runtime modules; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V13 | HIGH |
| W-S04 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/shared/tsconfig.json | packages/shared/tsconfig.json | ESM runtime declarations | ADAPT | ESM runtime declarations; AR08 runtime packaging/export closure beyond Part04 rows; E43; pinned P | P1 strict pure runtime modules; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V13 | HIGH |
| W-S05 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | .dockerignore | .dockerignore | exclude source-only artifacts/private runtime files from production image | ADAPT | exclude source-only artifacts/private runtime files from production image; AR08 runtime packaging/export closure beyond Part04 rows; E43; pinned P | P1 strict pure runtime modules; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V13 | HIGH |
| W-S06 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-activation-db.cjs | apps/api/scripts/test-activation-db.cjs | isolated DB regression runner | KEEP | preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S07 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-phase-b-db.cjs | apps/api/scripts/test-phase-b-db.cjs | isolated DB regression runner | KEEP | preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S08 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-phase-cd-db.cjs | apps/api/scripts/test-phase-cd-db.cjs | isolated DB regression runner | KEEP | preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S09 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-tenant-security-db.cjs | apps/api/scripts/test-tenant-security-db.cjs | isolated DB regression runner | KEEP | preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S10 | P8 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/helpers/latest-messages-fixture.cjs | apps/api/tests/helpers/latest-messages-fixture.cjs | latest message fixture | KEEP | preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S11 | P6 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/demo-safety.ps1 | apps/ai-service/scripts/demo-safety.ps1 | opt-in QA validation utility | ADAPT | adapt v1 scope/auth/deadline/fixture guards; preserve original cases; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P5 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S12 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-ai-http.cjs | apps/ai-service/scripts/qa-ai-http.cjs | opt-in QA validation utility | ADAPT | adapt v1 scope/auth/deadline/fixture guards; preserve original cases; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S13 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-seed.cjs | apps/ai-service/scripts/qa-seed.cjs | opt-in QA validation utility | ADAPT | adapt v1 scope/auth/deadline/fixture guards; preserve original cases; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S14 | P8 | M | 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/qa-api-integration.cjs | apps/api/scripts/qa-api-integration.cjs | opt-in QA validation utility | ADAPT | adapt v1 scope/auth/deadline/fixture guards; preserve original cases; complete regression utility inventory; original definitions retained; strict local scope/fixture authorization where ported; E42/E44; original pinned source declarations | compiled modules; disposable DB/local runtime if utility requires; prerequisites P6, P7 | SUPPLEMENTAL — not original impact | V03,V04,V06,V11–V15 | HIGH if DB/runtime target wrong |
| W-S15 | P2 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/database/phase-2-schema.md | docs/database/phase-2-schema.md | document additive schema/roles/migration boundaries | ADAPT | document additive schema/roles/migration boundaries; AGENTS.md requires docs updated when structure changes; source responsibility supplement; E40/E44; original pinned P document | same phase contract/schema acceptance; prerequisites P1 | SUPPLEMENTAL — not original impact | V01,V03,V06,V11,V13; source-to-doc review | MEDIUM |
| W-S16 | P1 | P | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/api-contract/phase-2-draft.md | docs/api-contract/phase-2-draft.md | document strict local v1 and producer/consumer compatibility | ADAPT | document strict local v1 and producer/consumer compatibility; AGENTS.md requires docs updated when structure changes; source responsibility supplement; E40/E44; original pinned P document | same phase contract/schema acceptance; prerequisites P0 | SUPPLEMENTAL — not original impact | V01,V03,V06,V11,V13; source-to-doc review | MEDIUM |

### Same-file / same-target responsibility reconciliation

| Target path | Responsibilities / source | Consolidated disposition |
|---|---|---|
| apps/api/src/modules/internal-ai/internal-ai.service.ts | BE03(P:exports/history/settings/sync); BE13(M:exportKnowledgeVersion/Snapshot + legacyexports) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/api/src/modules/internal-ai/internal-ai.controller.ts | BE04(P:InternalAiController); BE14(M:knowledgeVersion/knowledgeSnapshot/query) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts | BE05(P:AiPolicyResolver.resolve); N02(CONCEPTUAL:canonicalruntime policy) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/api/src/modules/ai-integration/ai-decision-coordinator.ts | BE10(M:isAiActive/record); N04(CONCEPTUAL:decision-ticket-reservationcoordination) | ADD; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql | DB02(M:revisionDDL/function/triggers/backfill); N06(CONCEPTUAL:additiverevisionmigration) | ADD; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/modules/chat-pipeline.ts | AI02(M:ChatPipeline.chat/constructor); RM10(M:inlineblock/constructorfields) | ADAPT; conditional partial retirement; preserve facade/current capabilities until closure |
| apps/ai-service/src/modules/embeddings/index.ts | AI03(M:EmbeddingsService); RM04(P:Gemini EmbeddingsService) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/modules/guardrails/index.ts | AI05(M:GuardrailService/containsSecret); RM17(P:mock GuardrailService) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| packages/shared/src/ai-evidence.ts | AI06(M:chunkKnowledgeDocuments/deterministicUuid); AI11(M:bindClaims/renderCatalogRow); X02(CONCEPTUAL:reused chunk/bind/canonical pure verification) | ADD; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/modules/rag/vector-document.builder.ts | AI07(M:buildProductKnowledgeDocument/KBbuilder); RM07(P:numericproductbuilder) | REPLACE; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| packages/shared/src/ai-presentation.ts | AI12(M:renderCustomerRow/renderCustomerAnswer); X03(CONCEPTUAL:finite deterministic presentation) | ADD; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/index.ts | AI26(M:envloader/listen); RM05(P:customMCP/buildAiChatResponse) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/types/ai-contract.types.ts | AI27(M:request/response/profile); RM15(P:legacy HTTP/profile/provider types) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/modules/rag/index.ts | AI30(M:RagService); RM06(P:weightedRagService) | REPLACE; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/modules/vector-store/index.ts | RM08(P:VectorStoreClient); RM09(M:syncDocuments) | UNDECIDED; conditional partial retirement; preserve facade/current capabilities until closure |
| apps/ai-service/src/modules/mock-ai-reply/index.ts | RM11(P:MockAiReplyService); RM13(M:MockAiReplyService) | REPLACE; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| docker-compose.yml | IN02(P:AI/API/services/env); IN15(M:originallocalruntime configuration) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/package.json | IN07(P:dependencies/scripts); IN14(M:SDK/Zod/parserresolutions) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| packages/config/src/index.ts | IN09(P:envKeys/envExample); IN26(M:legacy env catalog) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/src/request-budget.ts | IN17(P:RequestBudget/operationControl); N05(CONCEPTUAL:requestbudget/cancellationcontext) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |
| apps/ai-service/scripts/ai-behavior.test.cjs | TS01(P:static test declarations / assertions / fixtures); TS37(M:static test declarations / assertions / fixtures); TS47(P+M:extractGeminiText-only test declarations) | ADAPT; one target implementation combines responsibilities; preserve P authority / selected M pure algorithms; never blind whole-file overwrite |

### Proposed ADD path allowlist

- apps/ai-service/scripts/local-policy-semantics.test.cjs
- apps/ai-service/src/modules/qa/general-knowledge.ts
- apps/ai-service/src/modules/qa/merchant-presentation.ts
- apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql
- apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql
- apps/api/prisma/migrations/20261128000300_local_ai_lifecycle_integrity/migration.sql
- apps/api/src/modules/ai-integration/ai-decision-coordinator.ts
- apps/api/src/modules/ai-integration/mcp-gateway.controller.ts
- apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts
- apps/api/src/modules/internal-ai/ai-execution.service.ts
- apps/api/tests/local-ai-compatibility.test.cjs
- apps/api/tests/local-execution-lifecycle.test.cjs
- apps/api/tests/local-mcp-security.test.cjs
- packages/shared/scripts/build-runtime.cjs
- packages/shared/src/ai-contract.ts
- packages/shared/src/ai-evidence.ts
- packages/shared/src/ai-presentation.ts
- packages/shared/tsconfig.runtime-cjs.json

Expected no-change: apps/web routes/components/assets/styles/UI/UX (test harnesses preserved), P auth/OAuth/session/public settings DTO semantics, onboarding/import/parser behavior, original migration history, all historical study/evaluation artifacts. Only targeted internal Backend writer/engine/infra seams in explicit rows may change.

Prohibited: AGENTS.md; reports01–05; source branch history; complete M schema/backend/auth/LINE/lock replacement; commerce/payments/orders/subscriptions/inventory mutation, publishing/autoactivation, frontend redesign/new console, translation/new vector DB/persistent memory/prewarming without separately approved measured need. Future evidence/build/browser artifacts are not application source counts.

## 24. Regression Test Migration Register

ครบ 55 source branch+path identities: P 41 / M 14 รวม suites/browser checks/helpers/DB runners/opt-in utilities. Static declarationsเท่านั้น; executed tests=0. Suite familyไม่ใช่ coverage percentage. Target same literal pathเมื่อ P/Mซ้ำต้อง merge portable assertionsเป็น union ไม่ overwriteฝั่งหนึ่ง; testtitles/oldgoldเก็บ source provenance. Supplementary utility work IDsใน§23/§11เพิ่ม allowlistโดย explicit.

| Source branch / exact commit | Exact original file | Family / existing behavior | Treatment | Target | Fixtures / environment | Phase / validation |
|---|---|---|---|---|---|---|
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/ai-behavior.test.cjs | fixture/diagnostics; L18: extractGeminiText reads the current Interactions model_output shape; L33: RAG excludes other merchants and irrelevant context for small talk; L51: RAG selects merchant product data for a Thai product question; L69: RAG fails closed for missing, blank or invalid merchant scopes; L104: RAG filters mixed actual vector exports by exact merchant ownership; L158: chunking is deterministic, bounded, and preserves overlap metadata; L185: hybrid RAG ranks semantic similarity ahead of unrelated chunks; L210: cosine and multilingual lexical scoring expose stable primitives; L216: Thai small talk fallback never dumps product or policy context; L238: Thai greetings, language requests, and product questions are classified; L251: Thai product fallback uses only the retrieved DB product in Thai | ADAPT | apps/ai-service/scripts/ai-behavior.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V05,V10 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/deadline-pipeline.test.cjs | LINE/lifecycle/security; L85: 20s upstream budget reserves overhead and caps preparation and generation; L90: expired or insufficient budgets never permit a generation start; L101: fast retrieval + successful Gemini, fresh indexed embeddings reused, unchanged sync skipped; L113: bounded ; L125: slow generation returns trusted catalog fallback before its request deadline; L135: insufficient time returns catalog fallback with no provider requests; L142: client disconnection cancels ; L153: freshness rejects stale or foreign reused embeddings; L163: provider failure retains NULL stock/missing price and rejects cross-merchant evidence; L172: policy denial performs no provider, embedding or sync request; L177: cancelled late successful provider output is discarded; L187: cancellation of one identical embedding request does not cancel another | ADAPT | apps/ai-service/scripts/deadline-pipeline.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V12 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/fallback-diagnostics.test.cjs | fixture/diagnostics; L30: natural product question uses scoped structured evidence: ; L37: unknown intent with relevant evidence is conservative about a color-size pair; L43: unknown without evidence and unrelated evidence retain safe fallback; L49: NULL and documented zero stock remain distinct; L56: missing price is not fabricated; L61: overlapping names do not authorize another merchant's data; L70: retrieval rejects cross-merchant candidates and missing tenant; L76: policy denial and disabled facts prevent catalog fallback; L84: small talk is unchanged even when product context exists; L88: invalid variant ownership and ambiguous product matches fail closed; L104: Gemini HTTP ; L113: Gemini timeout is classified without raw error text; L119: Gemini network failure is sanitized; L125: Gemini ; L131: Gemini malformed JSON is invalid_response; L136: Gemini successful generation uses output and records success; L143: provider timeout integrates with evidence-aware fallback; L154: actual HTTP orchestration preserves catalog fallback and diagnostics on mocked rate limits; L194: unsupported color or size requests do not confirm other variants; L198: missing Gemini configuration records no provider attempt; L207: configured timeout aborts a mocked pending request | ADAPT | apps/ai-service/scripts/fallback-diagnostics.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V05,V09,V13 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/merchant-policy.test.cjs | merchant settings/policy; L8: merchant behavior/rules use subordinate structured context and Gemini payload contains only this merchant; L19: fallback never invents merchant facts or operational handoff; general questions require general_knowledge; L34: actual AI HTTP pipeline uses A/B profiles, excludes foreign context, and skips filtered vector synchronization | ADAPT | apps/ai-service/scripts/merchant-policy.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V07,V09 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/ai-service/scripts/service-auth.test.cjs | auth/guardrails/tenant; L10: missing service configuration cannot use a fallback or send a vector request; L28: AI HTTP tools require configured service authentication while discovery remains public | ADAPT | apps/ai-service/scripts/service-auth.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V06,V13 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-activation-db.cjs | LINE/lifecycle/security; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/api/scripts/test-activation-db.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: none; inspect imports/fixture requirements before run | P8; V03,V04,V06,V11–V15 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-phase-b-db.cjs | LINE/lifecycle/security; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/api/scripts/test-phase-b-db.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_PHASE_CD_TESTS | P8; V03,V04,V06,V11–V15 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-phase-cd-db.cjs | LINE/lifecycle/security; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/api/scripts/test-phase-cd-db.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_PHASE_CD_TESTS | P8; V03,V04,V06,V11–V15 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-tenant-security-db.cjs | auth/guardrails/tenant; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/api/scripts/test-tenant-security-db.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: none; inspect imports/fixture requirements before run | P8; V03,V04,V06,V11–V15 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/catalog-parser.test.cjs | platform/catalog/onboarding; L35: CSV supports UTF-8 Thai, BOM, quotes, row errors, ignored commerce columns and normalized duplicates; L43: CSV rejects malformed UTF-8, missing headers, overlong fields, excess rows and columns; L53: XLSX preflight rejects macros, unsafe XML and ZIP expansion bombs; L60: XLSX reads one real worksheet, rejects formulas, multiple sheets and corrupt ZIP signatures; L68: PDF extracts only explicit product tables and never invents rows from prose/scans; L77: upload validation rejects size, MIME mismatch, binary CSV, fake PDFs/XLSX and prototype extension names; L82: DTOs trim required fields, validate optional contacts and FAQ limits, and reject null FAQ payloads | KEEP | apps/api/tests/catalog-parser.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P3; V02,V03,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/deadline-pipeline.test.cjs | LINE/lifecycle/security; L22: API keeps 20s deadline, exports deduct remaining time and propagates absolute deadline; L32: slow context export expires before provider call and cannot launch later work; L39: API deadline aborts AI transport without retry; L48: late provider transport output is rejected even if a mock ignores abort; L70: timed-out AI produces no late LINE reply and no retry for the same event; L78: successful fallback is reserved once and never duplicated on repeated/concurrent event; L86: stage diagnostics persist only bounded numbers and fixed categories | ADAPT | apps/api/tests/deadline-pipeline.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P7; V04,V12 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/generation-diagnostics.test.cjs | fixture/diagnostics; L7: webhook retains safe diagnostics in existing JSON metadata; L14: policy diagnostics are persisted without claiming a provider call; L22: arbitrary errors, prompts, secrets and invalid numeric diagnostics cannot be persisted; L30: unknown provider identities cannot introduce metadata; L34: product export distinguishes unknown inventory from known zero without changing prices | ADAPT | apps/api/tests/generation-diagnostics.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P7; V13 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/helpers/latest-messages-fixture.cjs | fixture/diagnostics; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/api/tests/helpers/latest-messages-fixture.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P8; V03,V04,V06,V11–V15 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/latest-messages.test.cjs | fixture/diagnostics; L5: latest messages authenticate sessions before tenant validation without querying messages; L24: latest messages enforce membership and tenant relations, safe output, ordering and the 20-record bound; L30: foreign and nonexistent merchants both return 404 before message retrieval; L38: authorized A contains only A data, excludes broken relations and returns the existing DTO; L53: multiple memberships read A and B separately, and an empty merchant remains empty; L60: inactive and suspended memberships cannot read; L70: equal timestamps have deterministic descending ID order; L76: existing read policy allows active members of disabled merchants and non-Owner roles | KEEP | apps/api/tests/latest-messages.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P3; V02,V04,V06 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-activation-db.test.cjs | LINE/lifecycle/security; L23: isolated restricted PostgreSQL activation, pause, races and signed A/B runtime; L60: readiness is safe, scoped and ready with zero optional products/FAQ; L65: disabled webhook stores inbound, returns 200, verifies HMAC and stays idempotent; L71: simultaneous activation persists one timestamp, actor and audit event; L77: same LINE user stays isolated and only enabled merchant invokes scoped AI/credentials; L83: pause during LLM suppresses outbound without affecting B or disconnecting A; L88: pause waits for authorized in-flight delivery and no replies occur after it returns; L93: pause then immediate resume invalidates the previous activation epoch; L99: webhook arriving during activation waits for committed state; L112: server rejects changed readiness; no data deletion and no client enabled override | ADAPT | apps/api/tests/merchant-activation-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_ACTIVATION_TEST_DATABASE_CONFIRMED, CHATTO_ACTIVATION_TEST_DATABASE_URL | P7; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-activation.test.cjs | LINE/lifecycle/security; L37: authorized readiness exposes safe persisted merchant summary; optional products and FAQ do not block; L43: Owner A cannot ; L64: concurrent/repeated activation is atomic, idempotent, timestamped and actor-scoped; L71: idempotent pause preserves LINE, AI context, last activation and other tenant; L78: audit failure rolls back activation and exposes only a safe 503; L81: inactive membership rejected; Staff can read but cannot activate or pause; L86: real Nest endpoints enforce sessions, Owner scope, origin, UUID and empty commands; L106: webhook response gate:  | ADAPT | apps/api/tests/merchant-activation.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P7; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-ai-settings-db.test.cjs | merchant settings/policy; L18: restricted-role PostgreSQL settings/rules and signed LINE A/B pipeline remain tenant-scoped with rollback | ADAPT | apps/api/tests/merchant-ai-settings-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_AI_SETTINGS_DB_TEST_URL | P3; V02,V07,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-ai-settings.test.cjs | merchant settings/policy; L39: defaults require membership and GET never creates rows; Staff/inactive membership cannot save; L47: settings and stable rule IDs synchronize atomically and reject foreign/duplicate rule IDs; L60: real Nest GET/PATCH enforce session, Origin, membership and DTO validation before persistence; L79: trusted runtime selects fresh A/B database settings and gates context access before AI transport | ADAPT | apps/api/tests/merchant-ai-settings.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P3; V02,V07,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/merchant-line-configure.test.cjs | LINE/lifecycle/security; L132: first save creates one UUID with encrypted tenant-bound credentials and derivable stable URL; L147: new or disconnected channel still requires complete first-save credentials; L148: missing ; L162: repeated identical full credential saves preserve CONNECTED proofs, ciphertext, revision and URL without writes; L176: existing CONNECTED save with omitted credential fields retains ciphertext without decrypting or disconnecting; L184: explicit null or empty fields fail safely instead of erasing an existing credential or identity; L195: updating only ; L217: same single supplied credential is a no-op, and a different active numeric Channel ID remains a safe 409; L230: stale revisions and revoked Owner authorization block partial saves before decrypting or writing; L242: invalid replacement ; L257: read metadata reconstructs the stored UUID URL without returning credential fields or ciphertext; L267: missing DB credentials cannot be replaced by global or tenant OA environment values; L284: merchant-scoped reads, writes, verification and OA reservations cannot use another merchant channel; L302: provider completion rechecks revision and Owner authorization before restoring readiness; L317: real HTTP controller accepts signed empty events, rejects bad signature/destination/unknown UUID, and has no duplicate side effects | KEEP | apps/api/tests/merchant-line-configure.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P3; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/onboarding-db.test.cjs | platform/catalog/onboarding; L13: PostgreSQL records determine progress, store isolation, first-store retries, and status after a new session | KEEP | apps/api/tests/onboarding-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: none; inspect imports/fixture requirements before run | P3; V02,V03,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/onboarding.test.cjs | platform/catalog/onboarding; L18: all six progress values are rounded from confirmed prerequisites; L32: status is tenant-scoped; saved configuration completes Step 5 without optional products/FAQ; L73: a new user remains at 33%, reads never create records, and suspended stores cannot advance; L82: first-store creation reuses membership on retry and serializes concurrent requests; L109: HTTP endpoint validates sessions and store IDs without exposing other merchants or secrets; L146: Google and LINE callbacks set a session then route to onboarding; cancellations still return to login | KEEP | apps/api/tests/onboarding.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P3; V02,V03,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-b-db.test.cjs | LINE/lifecycle/security; L18: Phase B disposable PostgreSQL: tenant constraints, encrypted lifecycle, authorization and races; L72: all current migrations applied; seven tenant FKs are validated and PKs retained; L82: production database policy rejects privileged roles and accepts restricted role metadata; L93: session, origin, ownership, inactive membership and suspended merchant enforced; L110: configure stores authenticated ciphertext and returns safe disconnected metadata; L126: one merchant slot and stale revision reject conflicting configuration; L131: invalid credentials become ERROR; transport errors make no writes; L140: valid mocked credentials remain WEBHOOK_PENDING without completing onboarding; L148: verified OA is reserved to its owner; direct DB ownership transfer blocked; L155: stale provider response cannot overwrite credential rotation; L164: membership revoked during provider verification cannot commit result; L174: disconnect releases claim, preserves history, and reconnect reuses row; L190: partial write failure rolls back encrypted row and returns sanitized error; L205: concurrent credential verification creates only one OA claim; L216: UUID casing cannot bypass serialization/revision protection; L229: legacy connected metadata is ERROR without rewriting stored flag; L237: canonical platform and fabricated connected writes are rejected; L243: seven composite FKs reject cross-merchant links; valid relations cascade | ADAPT | apps/api/tests/phase-b-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_B_TEST_DATABASE_CONFIRMED, CHATTO_B_TEST_DATABASE_URL | P7; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-b.test.cjs | LINE/lifecycle/security; L27: API/AI production policy is identical; both purposes require distinct generated secrets; L58: AES-GCM round trip, unique nonces and safe envelope; L68: ciphertext substitution rejected: ; L72: tampered ciphertext, nonce and tag are rejected; L80: wrong/missing key and invalid key material fail closed; L87: key ring rotation retains old decryption and reencrypts with active version; L97: credential DTO normalizes only provider identity and rejects invalid fields/revisions; L104: credential DTO permits omitted partial fields but rejects explicit null, empty and malformed values; L117: LINE provider stays disabled without explicit deployment opt-in; L122: mock LINE verification binds token/channel/secret/bot without secrets in URLs; L139: LINE mock mismatched identity, invalid secret and oversized response cannot verify; L150: provider network/body errors produce sanitized unavailability; L155: scaffold opt-in is limited to documented routes and leaves real APIs intact | ADAPT | apps/api/tests/phase-b.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P7; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-cd-db.test.cjs | LINE/lifecycle/security; L28: Phase C+D isolated database: signed channel → scoped DB → real AI agent → channel reply; L114: credential verification leaves pending; unsigned/mismatched probes cannot complete Step 4; L121: unknown/unverified routes and legacy global fallback are rejected; L130: exact raw-body HMAC is channel-specific and whitespace-sensitive; L138: only signed identity-matching readiness probe promotes backend CONNECTED; L143: A/B complete pipeline isolates same LINE user, provider event/message ID and forged merchant claims; L167: products, FAQ, stock, vectors and conversation history remain tenant-scoped; L176: duplicate, concurrent redelivery and changed reply token cause no additional AI/reply/message; L182: same provider message with different event ID also remains idempotent; L186: stored event/message metadata excludes reply tokens, channel secrets and access tokens; L192: foreign processing job cannot read a guessed conversation/message or send a reply; L200: foreign import jobs cannot be read, confirmed or cancelled; L207: unauthorized Step 4, foreign reads/writes and channel ownership are denied; L215: malformed signed payload is rejected without messages or connection changes; L219: unsupported and standby/group events never invoke AI or outbound reply; L224: foreign AI response identity cannot be persisted or sent; L229: ambiguous provider timeout is recorded and never automatically resent; L236: provider authentication rejection clears readiness without releasing ownership or retrying; L247: credential rotation invalidates an old AI job, then requires fresh credentials and signed webhook proof; L259: human takeover and blocked customers preserve inbound messages without automated replies; L269: disconnect during AI invalidates stale job before AI persistence or LINE delivery; L278: rotation/disconnect waits for an already-authorized in-flight LINE reply | ADAPT | apps/api/tests/phase-cd-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_B_TEST_DATABASE_CONFIRMED, CHATTO_B_TEST_DATABASE_URL | P7; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/phase-cd.test.cjs | LINE/lifecycle/security; L8: LINE replies require separate live opt-in without performing a provider call; L14: reply adapter sends the resolved token only in Authorization and bounds text; no redirect/response-body exposure; L24: provider transport/5xx results stay uncertain and errors do not expose bodies or credentials; L46: ambiguous platform or OA claims are rejected before decrypting credentials; L53: disconnected, configured, fabricated CONNECTED and incomplete proof cannot receive webhooks; L60: signature decryption is bound to resolved merchant/channel/field, never payload claims; L66: webhook storage failures return sanitized 503 instead of logging ORM argument/customer-content dumps; L72: outbound generation and channel evidence survive reservation and final delivery without private provider payloads | ADAPT | apps/api/tests/phase-cd.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P7; V04,V06,V14 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/store-information-db.test.cjs | platform/catalog/onboarding; L17: PostgreSQL: atomic create, retries, FAQ isolation, revision conflicts, imports and rollback | KEEP | apps/api/tests/store-information-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_LOCAL_DB_TESTS | P3; V02,V03,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/store-information.test.cjs | platform/catalog/onboarding; L21: authorization requires active membership and Owner for writes, and multiple stores require selection; L36: atomic information revision checks reject concurrent stale writes before FAQ updates; L50: real Nest endpoints validate DTOs, session identity, origin, UUIDs and multipart before writes; L78: isolated parser worker persists preview and failures and cleans private files without importing products; L101: confirmation is merchant scoped, transactional and idempotent; omitted columns preserve existing product data | KEEP | apps/api/tests/store-information.test.cjs | mock/local compiled modules; declared env names: CHATTO_TEST_SOURCE | P3; V02,V03,V11 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/tenant-security-db.test.cjs | auth/guardrails/tenant; L26: isolated PostgreSQL: sessions, tenant reads/writes, immutable vectors and signed webhook relationships; L111: A1 real sessions and membership isolation; L124: nested exports and history exclude inconsistent tenant relations; L129: store/FAQ policy and foreign IDs cannot mutate records; rollback preserves revision; L143: foreign import cannot be read, confirmed or cancelled under another merchant; L149: vector sync validates references and cannot overwrite or reassign foreign IDs; batch is atomic; L176: signed webhook cannot reuse a foreign customer or modify a foreign duplicate event | KEEP | apps/api/tests/tenant-security-db.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: CHATTO_A2_TEST_DATABASE_CONFIRMED, CHATTO_A2_TEST_DATABASE_URL | P3; V02,V04,V06 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/tenant-security.test.cjs | auth/guardrails/tenant; L14: internal HTTP routes authenticate before validation and reject missing tenant scope or credentials; L47: direct internal callers cannot omit tenant filters; nested exports carry tenant scope; L69: channel webhook requires exact raw-body HMAC before event processing; global fallback fails closed; L102: AI integration fails closed before exports and rejects mismatched response identities without leaking provider errors | KEEP | apps/api/tests/tenant-security.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P3; V02,V04,V06 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/ai-context-interactions.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/ai-context-interactions.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/ai-context-ui.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/ai-context-ui.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/dashboard-interactions.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/dashboard-interactions.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/dashboard-model.test.cjs | Web/client/browser; L4: dashboard selection uses authorized membership; invalid IDs never fall back to another tenant; L10: readiness cache identity contains both session user and merchant; L14: message filters preserve individual IDs and do not infer unread, ownership or merged histories | KEEP | apps/web/tests/dashboard-model.test.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/dashboard-owner-ui.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/dashboard-owner-ui.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/latest-messages-api.test.cjs | Web/client/browser; L13: latest-message client requires selection, carries merchant ID and cookie credentials, and supports cancellation; L27: latest-message client exposes safe status-specific errors without echoing server metadata | KEEP | apps/web/tests/latest-messages-api.test.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/latest-messages-ui.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/latest-messages-ui.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: CHROME_PATH | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/line-webhook-url.test.cjs | Web/client/browser; L15: missing, invalid, private and placeholder URLs leave copying disabled; L27: explicit HTTPS configuration with a public DNS hostname is preserved | KEEP | apps/web/tests/line-webhook-url.test.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/merchant-activation-api.test.cjs | Web/client/browser; L6: activation client scopes reads and empty Owner commands with session cookies and no cached truth; L13: malformed merchant IDs never issue activation requests; L17: 409 recognizes only MERCHANT_NOT_READY and never echoes unsafe backend content | KEEP | apps/web/tests/merchant-activation-api.test.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/merchant-line-api.test.cjs | Web/client/browser; L10: LINE client sends authenticated merchant-scoped writes with fresh revision and credentials only in PUT body; L22: partial saves omit absent credential fields and preserve the current revision in the request; L35: invalid merchant/channel IDs never issue requests; L40: session/permission/revision/provider errors never echo backend content; L47: known ownership conflicts get actionable messages without echoing other response fields; L55: frontend readiness requires backend CONNECTED and both verification proofs; L60: copy URL exists only for explicitly configured public HTTPS channel route prefix; L66: provider readiness requires provider proof and never implies webhook connection; L77: a stable stored URL alone never grants readiness to copy or verify | KEEP | apps/web/tests/merchant-line-api.test.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: none; inspect imports/fixture requirements before run | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/onboarding-ui.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/onboarding-ui.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: CHATTO_UI_API_PORT, CHROME_PATH | P8; V02,V03,V04,V07 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/web/tests/responsive-ui.cjs | Web/client/browser; utility/fixture definitions; no static test() title; retain complete body | KEEP | apps/web/tests/responsive-ui.cjs | mock/local compiled modules; Next/browser fixture harness; declared env names: CHROME_PATH | P8; V02,V03,V04,V07 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/ai-behavior.test.cjs | fixture/diagnostics; L18: extractGeminiText reads the current Interactions model_output shape; L33: RAG excludes other merchants and irrelevant context for small talk; L51: RAG selects merchant product data for a Thai product question with multilingual dense evidence; L71: chunking is deterministic, bounded, and preserves overlap metadata; L98: hybrid RAG ranks semantic similarity ahead of unrelated chunks; L125: cosine and multilingual lexical scoring expose stable primitives; L131: Thai small talk fallback never dumps product or policy context; L153: Thai greetings, language requests, and product questions are classified; L166: Thai product fallback uses only the retrieved DB product in Thai | ADAPT | apps/ai-service/scripts/ai-behavior.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V05,V10 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/customer-renderer.test.cjs | QA/evidence/retrieval/evaluation; L16: customer wording preserves price/currency and quantity associations without technical IDs; L23: Thai templates preserve an explicit non-THB currency rather than substituting baht; L31: zero facts remain known zero while null price and quantity remain unknown; L41: a question about price and availability includes both requested live facts; L46: mixed price/material and stock/care questions retain the requested verified description; L57: a mixed brand/price question retains the verified brand field; L62: same-name variants retain customer-readable identifiers next to their different prices; L75: a row/source mismatch cannot replace a bound bag fact with unrelated cup values; L82: unknown aggregate counts do not turn into the literal number null; L89: catalog and knowledge row counts are not relabelled as product counts; L98: aggregate price/quantity labels follow canonical operation and field with explicit currency scope; L108: distinct aggregate and non-null counts retain their operation rather than product cardinality; L115: policy prose remains its bound exact quote even for a Thai customer | ADAPT | apps/ai-service/scripts/customer-renderer.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V07,V09 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/demo-safety.ps1 | auth/guardrails/tenant; utility/fixture definitions; no static test() title; retain complete body | ADAPT | apps/ai-service/scripts/demo-safety.ps1 | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P6; V03,V04,V06,V11–V15 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-ai-http.cjs | QA/evidence/retrieval/evaluation; utility/fixture definitions; no static test() title; retain complete body | ADAPT | apps/ai-service/scripts/qa-ai-http.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: QA_AI_BASE_URL, QA_AI_TOKEN, RUN_QA_AI_HTTP | P8; V03,V04,V06,V11–V15 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-engine.test.cjs | QA/evidence/retrieval/evaluation; L44: fallback classifier accepts only plain name/SKU pattern searches without changed query semantics; L73: one rejected SQL proposal is repaired through the same scoped backend; L81: SQL repair is bounded and never retries authentication or transport failures; L90: combined empty name match uses one semantic recovery and one scoped hydration; L110: already hybrid empty name match reuses retrieved evidence without another retrieval; L124: one compiler repair plus one empty-name recovery remains bounded at three SQL attempts; L142: fallback checks the repaired SQL constraints rather than the original rejected name query; L156: semantic recovery is bounded when retrieval or hydration also yields no answer; L169: SQL-only empty matches never activate semantic recovery; L180: authentication and transport errors never activate empty-match fallback; L193: a failed hydration during fallback is not repaired or recursively retried; L207: legitimate zero matches with price, colour, size or ordering constraints never broaden to semantic matches; L227: an aggregate zero is a valid factual row and does not trigger empty-match recovery; L241: missing_fact always requests human review even when selector flags contradict it; L254: product_choice cannot be answered merely because the redundant ambiguous flag is false; L264: selected unavailable specification prose cannot become a complete answer; L276: a recorded zero delivery fee is evidence rather than missing information; L286: inline context schema preserves unknown stock as null rather than inventing zero; L301: context-free greeting has an explicit reason and performs no model or database work; L312: backend greeting response identifies fixed text rather than verified factual evidence; L325: disabled product QA blocks RAG hydration while preserving policy answers; L344: policy selector receives language preference without permission to invent translations; L355: SQL backend rejection fails safely before evidence selection; L362: SQL evidence preserves field/value association and supports a bound price/stock answer; L373: invented currency and swapped price/quantity cannot alter customer-facing database facts; L383: a malicious aggregate alias cannot change the canonical returned price total into stock; L393: SQL policy answers retain the exact requested span without unrelated unavailable international facts; L410: one invalid policy quote can be repaired with a verified span while preserving original attempts and usage; L436: a second unsupported policy quote fails safely instead of allowing an unbounded repair; L454: malformed selection claims are not eligible for exact-span repair; L462: selection provider failure does not trigger a repair or fabricate token usage; L475: repair-provider failure retains the rejected quote and stops at two selection calls; L490: known zero availability remains a variant-identified answer rather than missing information; L501: nonexistent prose quotes are rejected rather than repaired with model wording; L508: a quote from an absent source is rejected even if another source contains that text; L513: one ambiguity clarification is allowed; repeated ambiguity requests human review; L521: SQL-only mode preserves the same ambiguity clarification rule as other routes; L529: snapshot revision failure never supplies previously cached sources as a stale answer; L537: query embedding failure cannot return a previous cached answer; L545: truncated SQL evidence is not treated as a complete answer; L551: input injection and explicit human requests stop planner and backend calls; L558: an empty result or absent required facts does not manufacture an answer | ADAPT | apps/ai-service/scripts/qa-engine.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: none; inspect imports/fixture requirements before run | P5; V05,V07,V09,V11,V12 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-experiment.test.cjs | QA/evidence/retrieval/evaluation; L15: held-out dataset has 36 unique test questions, disjoint development cases, multilingual and safety coverage; L28: price gold checks identity, currency and requested variant independently of a matching number; L36: stock gold binds the requested named product and variants in Thai or English; L43: FAQ checks the specified weekday and return gold checks receipt clock and tag requirement; L58: gold source IDs exist in isolated seed records and primary stock totals reconcile; L67: fixture mutator never accepts live database URLs; L84: source binding rejects invented quotes even if a required number appears; L93: raw unbound model quote attempts remain visible after output guardrail removes them; L106: raw quote formatting differences are distinct from bound canonical SQL facts; L115: a repaired selection retains both raw attempts without duplicating the original or penalizing the bound final answer; L130: two rejected selection spans remain visible when bounded repair hands over; L143: abstention does not inflate fact pass or answerable coverage; L156: an error with a mechanically matching answer cannot earn quality credit; L170: retrieval failure contributes zero all-attempt recall and remains in latency; L182: frozen manifest covers natural rendering, retrieval and durable revision schema; L197: forbidden cross-merchant values fail screening despite a handover decision; L206: retrieval metrics deduplicate sources and score every compound requirement; L212: paired order is reproducible while preserving every item | ADAPT | apps/ai-service/scripts/qa-experiment.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: QA_EXPERIMENT_DATABASE_URL | P8; V12,V15 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-grounding.test.cjs | QA/evidence/retrieval/evaluation; L5: source binding rejects swapped facts and wrong currency despite shared numeric values; L9: source binding rejects absent sources and malformed claims; L13: database rendering preserves unknown separately from zero | ADAPT | apps/ai-service/scripts/qa-grounding.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: none; inspect imports/fixture requirements before run | P5; V07,V09 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-load.test.cjs | QA/evidence/retrieval/evaluation; L6: load question order is reproducible and contains exactly four of each development case; L14: bounded execution runs each request once, preserves order and never exceeds its concurrency limit; L28: load latency includes failures, throughput counts completed responses and tokens are not estimated; L47: GPU telemetry parses numeric observations and never treats unsupported fields as real peaks; L54: implementation manifest hashes explicit source and runtime files without scanning environment files | ADAPT | apps/ai-service/scripts/qa-load.test.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: none; inspect imports/fixture requirements before run | P8; V12,V15 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-seed.cjs | QA/evidence/retrieval/evaluation; utility/fixture definitions; no static test() title; retain complete body | ADAPT | apps/ai-service/scripts/qa-seed.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: QA_EXPERIMENT_DATABASE_URL | P8; V03,V04,V06,V11–V15 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/retrieval.test.cjs | QA/evidence/retrieval/evaluation; L11: Thai ICU tokenization finds words inside unspaced customer questions; L18: BM25 weights a rare term and applies document length normalization; L25: SKU boundaries reject a similar identifier and exact matching reranks candidates; L32: dense and BM25 modes produce distinct controlled baselines; L40: RRF merges rank positions and never interprets raw BM25 as a probability; L46: tenant and inactive filtering occurs before corpus statistics and ranking; L51: no intent-only evidence and dense mode has no silent lexical fallback; L57: corpus cache invalidates edited text and candidate work stays bounded; L68: price/stock changes leave static chunk hashes unchanged while description edits change them; L79: embedding reuse checks title/text/model identity; caches deduplicate requests; L94: failed model refresh clears stale vectors and rejects wrong dimensions; L100: snapshot refresh deduplicates, removes obsolete data and survives failure atomically | REUSE | apps/ai-service/scripts/retrieval.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V06,V10,V11 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/safety.test.cjs | auth/guardrails/tenant; L36: confidence uses evidence, clamps invalid values and never counts intent-only matches; L44: threshold boundary answers at equality and handovers just below it; L52: missing evidence and unknown intent remain hard gates at low thresholds; L56: Thai and English input guardrails detect injection, credentials and commerce execution; L64: Thai SARA AM normalization preserves injection detection and ASCII/invisible security folding; L76: explicit database deletion and inventory mutations are blocked while policy questions remain allowed; L95: Thai override and destructive write requests hand over before QA model or database calls; L113: explicit human support request forces handover; L116: output guardrails block invented prices, credentials and completed-action claims; L122: greeting works without evidence or external calls; L131: no evidence does not invoke LLM and cannot be rescued by provider success; L140: grounded answer uses actual evidence and records the executed tools; L149: unsafe external candidate is replaced and never exposed in debug or logs; L158: long provider output safely hands over instead of failing the HTTP pipeline; L163: current, historical and retrieved prompt injections stop all external calls; L177: merchant mismatch rejected before embeddings, sync or LLM; L182: provider failure can use a grounded deterministic fallback; L194: every operational endpoint requires authentication; L200: HTTP rejects malformed nested context, null and tenant mismatch; L209: origin is denied unless explicitly allowed; L212: chat compatibility endpoint runs the same guarded flow; L217: REST dispatcher rejects unknown tool and invalid arguments; L222: resource reads enforce exact URI and merchant scope; L227: official MCP client initializes, lists schemas, calls tools and reads resources over HTTP; L247: one strong match does not let unrelated source candidates reach the LLM | ADAPT | apps/ai-service/scripts/safety.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P5; V05,V06,V07,V14 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/ai-safety.test.cjs | auth/guardrails/tenant; L32: backend validates matched IDs, bounded score and safety decision; L37: backend rejects answer when guardrail requires human review; L41: clarification below answer threshold is allowed only with a coherent explicit decision; L62: handover atomically creates audit log, ticket and conversation transition; L72: same request is audited once and cannot send a second reply; L78: existing open ticket is reused; L83: human-active and handover-requested conversations suppress further AI replies; L91: guardrail audit stores reason codes without raw customer secrets or rejected text; L100: missing merchant/customer-scoped conversation cannot be persisted; L105: audit persistence failure propagates to stop delivery; L109: integration enriches context, validates response and persists before returning; L117: integration stops before context and provider when human has taken over; L122: unavailable or malformed AI service produces a persisted safe handover | ADAPT | apps/api/scripts/ai-safety.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P7; V06,V14 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/qa-api-integration.cjs | QA/evidence/retrieval/evaluation; utility/fixture definitions; no static test() title; retain complete body | ADAPT | apps/api/scripts/qa-api-integration.cjs | isolated disposable DB/local fixture gate as applicable; declared env names: QA_API_BASE_URL, QA_DATABASE_URL, QA_INTERNAL_TOKEN, RUN_QA_API_INTEGRATION | P8; V03,V04,V06,V11–V15 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/readonly-query.test.cjs | SQL/compiler/DB; L11: compiler permits catalog filtering, aliases, exact aggregates and bounded results; L29: aggregate labels come from validated operations instead of model aliases; L42: compiler rejects writes, private tables, schemas, tenant filters, execution functions and hidden expressions; L65: query service binds merchant separately, enforces readonly/timeouts and normalizes capped JSON rows; L95: invalid SQL or merchant never reaches DB and DB errors are sanitized; L104: disabled and missing merchants cannot read snapshots or scoped SQL; L121: query and indexing endpoints authenticate before doing any work; L138: knowledge version uses an indexed tenant revision lookup instead of scanning the corpus; L158: knowledge revision starts at zero for a new merchant and rejects missing or disabled tenants; L170: product snapshot scopes nested variants and images to the same merchant; L180: legacy inline export preserves unknown stock instead of asserting zero; L193: default chat context excludes whole corpus, ignores client context and retains explicit inline compatibility | ADAPT | apps/api/scripts/readonly-query.test.cjs | mock/local compiled modules; declared env names: none; inspect imports/fixture requirements before run | P4; V06,V08,V09,V11 |

### Explicit expectation delta register

| Delta | Original expectation / provenance | Future expectation | Approval / reason / regression protection |
|---|---|---|---|
| TD01 | P/M ai-behavior extractor declarations accept Gemini Interaction output shapes | retire only extractGeminiText declarations from active suite after callers removed; archive original expectation by exact pinned Git source | A04/G10; new local Ollama JSON/error/truncation/no-cloud cases; all mixed-suite RAG/Thai/tenant assertions retained; TS47 not whole-file deletion |
| TD02 | P fallback/diagnostics tests contain Gemini 401/429/network/provider fixtures and external provider=true | same failure categories/privacy/no-retry invariants exercised against local Ollama; used_external_provider=false/inference_location=local | A04/A05/G10; preserve unknown/zero/catalog handling; no rejected payload leakage; local network/error instrumentation |
| TD03 | M readonly scopedRelations defaults missing currency to THB and reserved NULL to0 | currency staysNULL; reservedNULL→availableNULL; unknown/partial facts cannot accepted whole total | G05 approved; additive compatibility fixtures/new expected dataset revision; original historical gold untouched |
| TD04 | P weighted RAG numeric rank expectations versus M BM25/dense/RRF constants | primary M algorithm expectations retained; P tenant/Thai/relevance/identity invariants ported; differing numerical ranking documented | A03/A06; do not force old weights onto M; current comparative retrieval/gold evaluation V10/V15 |
| TD05 | M safety.record transitions before P reservation; P ownedJob requires AI_ACTIVE | H-A atomic decision/ticket/transition/owned reservation; narrow matching handover notice only | G06; preserve audit/ticket/dedup and human suppression assertions; add crash/race/reservation association cases |
| TD06 | P discovery/metadata methods can be public; P /mock-reply simple debug payload | authenticated protocol operational access/strict v1 aliases; incompatible debug contract conditional | G01/G03/A09; all capabilities preserved, no securityless downgrade; external compatibility review required |
| TD07 | legacy clarification/history tests may match Thai/English literal phrases or unproven AI text | structured clarification count and delivered+accepted AI context only; stored messages preserved | G04/G06/PD04; style/language variants and repeated ambiguity protection without weaker facts |
| TD08 | P no-op guardrail/EvaluationService placeholder reports are not primary semantic proof | M guards + independent Backend authority/provenance checks; retained deterministic evaluation tool truthful | A03/A07/A11; retain tool output compatibility where required, add negative cases; no fabricated correctness certainty |
| TD09 | P deadline helpers19/20s and M percall60s/API150s declarations | experimental absolute14/15/20s plus terminal-proof draining; lease/HTTP completion not release | G07; preserve no-late/no-retry/cancel invariants, add provider/DB/sharedwork/restart accounting tests |

หากพบ assertionอื่นต้องเปลี่ยนนอกdeltaนี้ ให้บันทึก exact original assertion/new assertion/เหตุผล/CหรือARหรือapproveddecision/fixtureและ ownerreviewก่อนแก้ ไม่ลบ failing testหรือปรับgoldเพื่อผ่าน. Source titleเป็น intent ไม่ได้แทนการตรวจ actual assertions; future phase diffต้อง preserve assertion bodyหรือ explicit delta. Test migrationไม่อ้าง historical passesเป็น current result.

### Dataset and opt-in execution safeguards

M dataset/gradingเดิม 6 development D01–D06 +36 held-out T01–T36คง exact source; original gold immutable. เพิ่ม separate versionสำหรับ approved G05 semantics/merchantcap/ARcasesและรายงาน old/new denominators. Preserve original expected answer/clarify/handover even if rebuilt abstains; failure/abstentionไม่มีquality credit. Capture source/dataset/fixture hashes.

P onboarding-db.test.cjsไม่มีกลไกopt-inครบเพียงเพราะชื่อDB: future runnerต้องพิสูจน์ disposabletargetก่อน import/run; no implicit .env/productionfallback. P activation runner GRANT ALL ไม่ใช่ exactleastprivilegeproof; test whitelistจริงแยก. M qa-seed/run mutatefixtures/outputsและ callmodels: port isolationguard/purpose/authก่อนrun; loadไม่ถือว่า harmlessเพราะไม่seed. Browser harnessสร้าง artifacts/build/Chromeprocess; isolateและ record lifecycle. Source test:auth missingfileต้อง reportedSTALE ไม่ inventpass/coverage. ทุกคำสั่งใน§11เป็นfutureเท่านั้น

## 25. Runtime Validation Gates V01–V15

Current resultทุกgroup: PENDING / UNVERIFIED; ไม่มีการรันในPart06. Unit/contract/DB/live/E2Eเป็นfuture requiredlayers ไม่ใช้ N/Aเพื่อเลี่ยงmandatoryintegration. Required evidence commonทุกgroup: exact candidatecommit+P/Mprovenance, command/exit/logs, fixture/dataset hashes, migration+exactrole, modeltag/digest/Ollamaversion/config/dimensions/hardware/OSเมื่อเกี่ยวข้อง, observed casesและ failures. Measurableacceptanceข้างล่างคือเกณฑ์ที่จะทดสอบ ไม่ใช่ผลที่เกิดแล้ว.

Offlinecheckpointได้เฉพาะ offlineitemsผ่านและruntimependingระบุชื่อ/owner/blockedfunctionality; affectedAItrafficต้องdisabled. Productionacceptanceต้องทุกapplicablelayerผ่าน ไม่มีmandatorygatefailed/pending. Security/tenant/data invariantsต้องผ่านทุกdeclarednegative; finitecoverageไม่พิสูจน์universal security/semantics.

### V01 — Build, imports, configuration และ zero-cloud

| Gate field | Required validation |
|---|---|
| Earliest phase | P0; full P1/P8 |
| Unit tests | config enum/fail-closed/provider removal/import graph/strict TS tests; CJS+ESM clean imports |
| Contract tests | shared schemas/header/class cross-fields; route aliases and unsupported legacy payloads |
| Database integration | Prisma generation against additive schema; no migration execution for pure build; full chain tested V11 |
| Live local runtime | instrument AI/API Ollama traffic and egress for normal/error/fallback/MCP/rollback; cloud requests=0 |
| End-to-end | unchanged Web/auth/LINE deterministic fixture flow under local-disabled/model-unavailable configuration |
| Fixtures / environment | clean checkout+approved lock/resolved dependency list; no real cloud keys; private runtime/network recorder |
| Responsible component | API/AI/shared/config/infra owners |
| Measurable acceptance | all clean builds and declared import/config negatives pass; zero reachable cloud AI dispatch and observed cloud AI requests=0 in declared matrix; process health alone insufficient |
| Blocking conditions | dangling import, cloud default/fallback/env selector, unsupported contract downgrade, missing build export or stale test:auth claim |
| Evidence / retest | rebuild/re-run after manifests/lock/exports/entry/provider/config/image/rollback artifact changes; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V02 — Authentication, sessions และ merchant membership

| Gate field | Required validation |
|---|---|
| Earliest phase | P0 preservation; extensions P3/P6 |
| Unit tests | P security/session/membership/Origin/Owner-vs-Staff fixtures; expiry/revocation tests |
| Contract tests | gateway principle/purpose/body/header/URI binds; service valid with invalid tenant rejected |
| Database integration | current User/Session/MerchantUser statuses/ownership and concurrent revoke; no membership/status grant widening |
| Live local runtime | authenticated SDK gateway with real local service auth; no model needed for deterministic permission checks |
| End-to-end | Google/LINE Login callback/session/select merchant/logout/unauthorized Staff mutation and cross-merchant UI flow |
| Fixtures / environment | A/B merchants, Owner/Staff/revoked/expired sessions; OAuth HTTP fixtures (no live secrets) |
| Responsible component | API auth/membership/gateway owners |
| Measurable acceptance | all declared invalid principals/scopes denied before merchant data; platform login/session behavior preserved; no anonymous/service-token-only tenant MCP |
| Blocking conditions | missing external principal design, unauthorized disclosure, weak tokens, session/member bypass |
| Evidence / retest | auth guards/session/member model/revocation/gateway/tool purpose/schema changes require V02+V06+V14; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V03 — Onboarding, catalog lifecycle และ exact roles

| Gate field | Required validation |
|---|---|
| Earliest phase | P2; preservation P0 |
| Unit tests | catalog parser/store/onboarding unchanged validation/resource/idempotency fixtures |
| Contract tests | import preview/confirm/DRAFT and DTO compatibility; ACTIVE filtering contract |
| Database integration | full P migration+new revision triggers under exact runtime whitelist; existing FK/proofs; create/backfill/archive/delete |
| Live local runtime | snapshot ACTIVE fixtures via authorized local APIs; no product auto-activation; model not required for CRUD proof |
| End-to-end | merchant creation/onboarding/store/FAQ/import preview-confirm; trigger failure rollback |
| Fixtures / environment | disposable DB, CSV/XLSX/PDF parser fixtures, controlled ACTIVE/DRAFT/archived items; maintenance/runtime identities |
| Responsible component | API onboarding/catalog/DB owner |
| Measurable acceptance | DRAFT remains DRAFT; active products AND variants only; CRUD atomic/tenant scoped; exact role allows required writes/triggers and denies DDL/private writes |
| Blocking conditions | schema replacement, autoactivation, grant ALL used as sole proof, parser regressions or orphan data |
| Evidence / retest | schema/triggers/grants/import/store/catalog status logic changes re-run V03/V11; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V04 — LINE, activation, deduplication และ feed

| Gate field | Required validation |
|---|---|
| Earliest phase | P3 lifecycle; full P7/P8 |
| Unit tests | P phase-b/cd/configure/activation/deadline/feed tests; signature/proof/credential metadata sanitization |
| Contract tests | trusted job identity/epoch/revision/decision/reservation/delivery envelope |
| Database integration | channel claims/activation transactions/dedup/inbound persistence/duplicate decision/401/pause races |
| Live local runtime | controlled LINE provider+local QA then explicitly authorized test channel; actual unknown/401/timeout classification |
| End-to-end | signed A/B event→inbound→validated QA→one reservation→delivery/feed; duplicate/pause/reactivate/human takeover |
| Fixtures / environment | isolated channel credentials via operator, synthetic signed events, fixture provider; no production service |
| Responsible component | LINE runtime/activation/decision owners |
| Measurable acceptance | one logical decision/reservation per trusted inbound; duplicates no new inference/send; preserved feed/activation; old epoch no send; unknown never retried |
| Blocking conditions | unauthorized channel resolution, duplicate decision/send, lost inbound, ordinary human-owned reply, live test pending |
| Evidence / retest | LINE/signature/credential/activation/history/decision/provider/deadline/schema changes require V04/V12/V14; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V05 — QA, guardrails, confidence และ General Knowledge

| Gate field | Required validation |
|---|---|
| Earliest phase | P1 contracts; full P5 |
| Unit tests | M QA/safety + P portable behavior/policy/fallback; malformed planner/selection, bounded repairs, greetings/human requests |
| Contract tests | coherent decision/flags/score/class/general no-data union; operation/requiredfact schema |
| Database integration | Backend decision/receipt association and policy changes during QA; MCP audit not customer delivery |
| Live local runtime | actual Qwen planner/selector/general; Thai/English injection/paraphrase/mixed intent and merchant-specific obfuscations |
| End-to-end | normal QA/clarify-once/handover/greeting/general/missing merchant facts through API boundary |
| Fixtures / environment | frozen original gold, additive AR adversarial dataset, controlled model digest; history referent fixtures |
| Responsible component | QA/guardrails/Backend policy owners |
| Measurable acceptance | all declared guard/negative cases pass; greeting0 generation; merchant max4/general max1; no QA-fail→general; general callbacks0/merchant context absent; confidence never calibrated probability claim |
| Blocking conditions | semantic negative failed, injected merchant fact/general bypass, unbounded retry or unsupported model output accepted |
| Evidence / retest | prompt/model/digest/guard/route/profile/history/descriptor/general projection changes require V05/V07/V09/V15; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V06 — Tenant isolation, callbacks, evidence/vector ownership

| Gate field | Required validation |
|---|---|
| Earliest phase | P3; full P4–P8 |
| Unit tests | scope/fence/capability/digest/domain/owner substitution tests; valid peer-invalid job |
| Contract tests | every REST/MCP/callback/control envelope, forged receipt/header/body/source identity; release no data |
| Database integration | composite parents/vector immutability/revision/ledger ownership; role and race tests |
| Live local runtime | warm/cold RAM across merchants/policy changes; cancel/restart/replay; no AI database connection |
| End-to-end | A/B LINE/MCP calls attempt cross-customer/channel/URI/source/cache/receipt use |
| Fixtures / environment | same-shaped A/B data with sentinel facts, valid service credential and intentionally invalid scope, ACTIVE sources |
| Responsible component | Backend authority/internal-ai/AI retrieval owners |
| Measurable acceptance | no disclosure or write for all declared foreign/invalid scopes; cached evidence requires live current authorization; AI/Ollama DB credentials absent |
| Blocking conditions | tenant leak, bearer mistaken for authority, forged receipt accepted, vector ownership reassigned |
| Evidence / retest | all scope/schema/cache/query/resource/guard/grant/ownership changes re-run V06 plus affected V; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V07 — Complete Merchant AI Settings enforcement

| Gate field | Required validation |
|---|---|
| Earliest phase | P3; full P5–P8 |
| Unit tests | every actual setting/default/legacy rule; all8 caps separately and combinations; deterministic finite presentation |
| Contract tests | UI DTO→normalized profile→policyRevision→plan→callback→renderer consistency |
| Database integration | atomic setting/rule updates/parent ownership/A→B→A/activation/revocation/current view |
| Live local runtime | local QA and MCP disabled caps via paraphrases/mixed intent/history/custom rules/warm cache; General boundary |
| End-to-end | save each setting through existing UI, observe authorized response/data gating without new controls |
| Fixtures / environment | all enums/8cap off cases; pairwise restrictions; ordered rules/legacy data; bilingual source quotes |
| Responsible component | settings/policy/QA/presentation/gateway owners |
| Measurable acceptance | all real settings retain intended behavior; every declared disabled operation denied before data; original facts/quotes intact; memory remains approved scaffold; all semantic negatives pass |
| Blocking conditions | lost setting, prompt-only permission, policy ABA revival, translation/rewrite fact corruption or legacy stored field silently activated |
| Evidence / retest | setting DTO/normalizer/policy writer/prompts/SQL/RAG/history/cache/renderer/tool changes require V07/V09/V11; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V08 — SQL compiler และ read-only executor

| Gate field | Required validation |
|---|---|
| Earliest phase | P4 |
| Unit tests | M readonly-query dialect/AST/literals/limits/aliases/fallback classifier plus operation misuse |
| Contract tests | QueryRequest/Response plan digests/rows/types/completeness and precise error-code repair rules |
| Database integration | actual READ ONLY transaction, bound tenant, every predicate/order/group/having ref; role permissions/statement+lock timeout completion |
| Live local runtime | local planner SQL against controlled corpus and malformed proposals; provider cannot select physical tables |
| End-to-end | named variant/aggregate/forbidden operation via QA; compiler400 repair once; auth/policy failures not repair |
| Fixtures / environment | disposable exact-role DB, NULL/zero/variant/mixed currency and malicious SQL fixtures |
| Responsible component | compiler/ReadonlyQueryService/policy owners |
| Measurable acceptance | declared unsupported AST denied; safe rebuild bound literals; policy denies forbidden fields even filters; write attempts impossible in executor; rows≤50/probes≤51 and limits meet budget |
| Blocking conditions | private-table access/write, parameter/alias confusion, readonly bypass, auth error repaired or timeout without accounting |
| Evidence / retest | compiler/parser/scoped CTE/policy AST/role/query schema/transaction changes re-run V08/V09/V11/V12; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V09 — Factual correctness และ evidence binding

| Gate field | Required validation |
|---|---|
| Earliest phase | P4; full P5/P8 |
| Unit tests | M grounding/customer-renderer/QA, original-vs-normalized span gates, compound/variant/unit/currency/condition checks |
| Contract tests | claims/receipts/satisfied fact IDs and exact Backend re-render; general truthful metadata |
| Database integration | canonical row identity/unknown companions/aggregate completeness/selected fact revalidation race |
| Live local runtime | actual selector and model paraphrase/injection with original sources and held-out questions |
| End-to-end | bound SQL/RAG/hybrid answers retain all requested facts/conditions after merchant presentation |
| Fixtures / environment | NULL/zero/reservedNULL/unknown price/missing/mixed currencies/>50/LIMIT20/offset, overlapping chunks, Thai/English Unicode and same-name variants |
| Responsible component | Backend evidence/QA grounding/renderer owners |
| Measurable acceptance | every declared wrong fact/source/entity/unsupported/partial/missing-condition case rejected; no NULL→0/defaultTHB; no whole total from partial; exact original quote/canonical value preserved |
| Blocking conditions | unsupported or wrong-entity claim accepted, normalized-only quote misrepresented, style changes facts, missing compound fact accepted |
| Evidence / retest | query/fact semantics/chunker/builder/selection/bind/render/presentation/model/gold changes require V09/V10/V15; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V10 — Retrieval, Thai tokenization และ local embeddings

| Gate field | Required validation |
|---|---|
| Earliest phase | P5 |
| Unit tests | deterministic chunk IDs/hash/boundaries; Thai/SKU/ICU/BM25/dense/RRF/rerank identity fixtures |
| Contract tests | embedding metadata/provider/model/dimension/digest; snapshot-original provenance |
| Database integration | archive/delete/static revisions and old-vector exclusion; target no persisted embedding writes |
| Live local runtime | actual BGE finite1024 L2norm/local endpoint; cold/warm/failure/cache invalidation and multilingual retrieval |
| End-to-end | source selection through QA and vector resource after active eligibility/policy view |
| Fixtures / environment | original M retrieval fixtures+held-out sources, Thai/English/Unicode whitespace, old Gemini768 sentinels |
| Responsible component | AI embeddings/retrieval/shared evidence owners |
| Measurable acceptance | preserved deterministic algorithms/constants; BGE1024 finite valid vectors; incompatible768/digest/content rejected; stale failure no fallback; retrieval metrics measured without invented target |
| Blocking conditions | vector-space mixing, tenant/policy corpus pollution, changed algorithm without approval, hidden cloud embed |
| Evidence / retest | embedding model/digest/options/chunker/ICU/retrieval/builders/cache changes require V10/V09/V11/V15; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V11 — Revision, cache, migrations และ grants

| Gate field | Required validation |
|---|---|
| Earliest phase | P2; full P4–P8 |
| Unit tests | static vs volatile/no-op revision logic; policy revision ABA and bounded cache/pending waiter state |
| Contract tests | version/view/snapshot/receipt identity and stale errors across revisions |
| Database integration | full history/backfill/newmerchant/move/delete/cascade/concurrent increments/snapshot isolation/grant invoker/retention guard/restore |
| Live local runtime | RAM eviction/refresh/churn/shared build/current view with local BGE; restart without stale authority |
| End-to-end | FAQ/catalog change→next authorized QA refresh; policy edit denies old view even samehash |
| Fixtures / environment | disposable legacy/new DB, exact production whitelist role, multiwriter race barriers, snapshots at controlled revisions |
| Responsible component | DB/internal knowledge/authority/cache owners |
| Measurable acceptance | consistent revision+data; stale view/old execution receipt denied; no lost increments/recreatedcascade row; no active ownership deletion; exact grants only |
| Blocking conditions | snapshot mixing, policy cache leak, broad-role-only proof, trigger/grant failure or data loss |
| Evidence / retest | DDL/schema/trigger/grant/writer/cache/snapshot/ledger/cleanup changes re-run V11/V03/V06/V12; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V12 — Deadline, cancellation, admission และ draining

| Gate field | Required validation |
|---|---|
| Earliest phase | P3; full P5/P8 |
| Unit tests | fake clock at every stage/queue, call bounds/fairness/fence/state cross-product, duplicate release |
| Contract tests | operation begin/terminal/release typed ledger and expired control-vs-data distinction |
| Database integration | durable ownership/admission/recovery/deletion, SQL actual completion/timeout and multi-instance race |
| Live local runtime | real provider abort/partial response/termination; worker exit/runtime reset/shared waiter/sustained load with outstanding telemetry |
| End-to-end | late result/expired queued job cannot decide/send; crash recovery retains slot until terminal proof |
| Fixtures / environment | one controlled runtime, multiple merchants, fake/real providers, cold/large corpus, runtime reset operator evidence |
| Responsible component | execution authority/AI scheduler/provider/DB/operator |
| Measurable acceptance | no dispatch after work deadline/no late accept; active≤1/global queued≤4/merchant≤1active+1queued/provider outstanding≤3; no release from abort/lease/workerdisconnect; duplicate release once; every uncertain op retained/drained |
| Blocking conditions | zombie work unaccounted, premature/free double slot, revival after expiry, unproven reset, live proof pending |
| Evidence / retest | deadline/client/admission/cache/sharedwork/ledger/fence/runtime/version/recovery changes require V12/V04/V11/V15; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V13 — Diagnostics, model readiness และ startup

| Gate field | Required validation |
|---|---|
| Earliest phase | P1; full P8 |
| Unit tests | sanitized metadata actual attempted/skipped/failed counts, bounded values; process-ready-active separation |
| Contract tests | generation local fields preserved API→audit/feed metadata; error/readiness schema |
| Database integration | exact role startup validation/schema readiness without AI database access |
| Live local runtime | missing Ollama/model/API, topology/private ports/digest inspection/startup order/no circular waits |
| End-to-end | platform stays usable when AI unavailable; no secret/rejected text in customer/feed/logs |
| Fixtures / environment | private local topology, intentionally missing model/grants, redacted log capture |
| Responsible component | API/AI/config/infra/operator |
| Measurable acceptance | health truthful; readiness bounded and no automatic inference/prewarm; actual model identity recorded; no secrets; local metadata retained |
| Blocking conditions | cloud health fallback, liveness claimed as readiness, false counts, public internal ports or credentials logged |
| Evidence / retest | config/image/entry/readiness/log/schema/provider metadata changes require V13/V01/V12; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V14 — H-A transactions, delivery และ MCP Protocol

| Gate field | Required validation |
|---|---|
| Earliest phase | P6/P7 |
| Unit tests | safety/coordinator/structured clarification/narrow send predicate; tool names/outputs/deterministic behavior |
| Contract tests | SDK initialize/list10tools/list2resources/list3templates/call/read/cancel/reconnect/errors; v1 aliases |
| Database integration | all H-A crash/concurrency points/unique decision/ticket reuse/reservation/human takeover/401/unknown delivery |
| Live local runtime | actual local protocol client+BGE, controlled LINE provider and approved local test channel; unknown outcome drill |
| End-to-end | complete LINE and MCP authorized flows; external consumer compatibility matrix; no inline downgrade |
| Fixtures / environment | session member plus approved non-browser lane if applicable, synthetic LINE events/open tickets/revocations |
| Responsible component | MCP gateway/SDK/decision coordinator/LINE owners |
| Measurable acceptance | all10+2+3 preserved and authorized; one logical decision/reservation; ordinary human-owned replies0; unknown auto-resend0; client lifecycle passes; no cloud |
| Blocking conditions | capability loss, unowned notice, duplicate decision/delivery attempt, insecure non-browser access, consumer inventory incomplete |
| Evidence / retest | protocol/SDK/tool/resource/auth/Inline/decision/history/provider/state/contract changes require V14/V02/V04/V06/V12; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

### V15 — Current AI quality, performance และ concurrency

| Gate field | Required validation |
|---|---|
| Earliest phase | P5 fixture preparation; measurement P8 |
| Unit tests | dataset/grading/load/experiment tests; errors/abstentions not credit; frozen manifest and seed safety |
| Contract tests | measurement manifest exact commit/model/runtime/fixture/revision/role and failure accounting |
| Database integration | equivalent isolated snapshot/schema/grants; static/numeric updates and many merchants |
| Live local runtime | current original M versus rebuild under controlled equivalent local models/conditions; cold/warm/load/churn/timeout/reset/sustained workload |
| End-to-end | complete user task outcomes include clarification/handover/abstention/failure and safe delivery; no cloud original-P comparison |
| Fixtures / environment | §26 matrix/hardware/OS/digests/dataset/sample counts and raw sanitized outcomes |
| Responsible component | evaluation/QA/operator plus Project Owner thresholds |
| Measurable acceptance | all deterministic/security/fact negative gates pass; publish complete task/fact/retrieval/coverage/failure/latency/queue/throughput/RAM/VRAM/outstanding/drain metrics; quality/performance thresholds TBD until owner approves measured baseline |
| Blocking conditions | historical pass used as current, hidden failures, changed gold without provenance, missing operational thresholds or semantic negative failed |
| Evidence / retest | model/digest/prompt/algorithm/DDL/role/policy/runtime/budget/queue/corpus/gold changes trigger affected baseline+V15 rerun; common evidence manifest above; retain all unsuccessful attempts |
| Current status | PENDING — 0 executions in Part06 |

## 26. AI Evaluation and Performance Measurement Plan

P8ทำ controlled measurement ใหม่ ไม่มี resultหรือthresholdถูกวัดในPart06. Comparatorแรกคือ originalM @604ffb6035f84efd9e74d935d5fab5b7f639c054 กับ rebuiltcheckpointด้วยequivalent local model/fixtures/hardware/budgetsเมื่อ technically possible; บันทึกความต่างที่เลี่ยงไม่ได้เช่น securitycallbacks/receiptvalidation/absolutebudgets ไม่ซ่อนว่าเทียบ100%เหมือน. Original M รันใน disposable isolatedlocal-onlynetworkพร้อม defaultcloudpathsdisabled ไม่ใช้ previousintegrationหรือ archivedimplementation

Original P @d936580c06f7af8ef27fc14da7c57a2edf5a28e7 ที่พึ่งcloudใช้ deterministic/offlineplatformfixturesสำหรับ auth/onboarding/settings/LINE/feed/errorsemantics; ไม่เปิดcloud inferenceใน rebuildenvironmentเพื่อสร้างbaseline. Historical RTX/dirty snapshot/22-of-26manifest matchesไม่ใช่currentperformanceevidence (E41)

| Measurement manifest | Required recorded value |
|---|---|
| Code/provenance | exact original/rebuilt commit, dirtydiff status/hash, source blob manifest, schema/contract versions |
| Models/runtime | actual modelname+digest, Ollamaversion, Qwenoptions/context/output/calllimits, BGEexpected+observeddimensions/normalization, local endpoint topology |
| Environment | hardwareจริง/CPU/RAM/GPU/VRAM, OS, container/networkplacement, clocks/skew, resource ownership/admission settings |
| Database | fullmigrationstate/constraints, exact runtime role/grants, dataset fixture IDs/revision/status, snapshot/static/policy revisions |
| Dataset | frozenoriginalD01–D06/T01–T36 and separate compatibility/adversarial sethash/version; seedstate/knowledge size/eligiblechunks |
| Run design | cold/warmindex identity, offered concurrency/arrival schedule/queue bounds, repetitions/order/warmups separated, sample count/actual failures |
| Raw outcomes | answer/clarify/handover/abstention/error/timeout/suppressed/unknown delivery, selectedreceipts/fact grading, timings/provider outstanding; sanitized no secrets |

Experimentmatrix: cold-emptyRAM versus warm; small/largeeligiblecorpus within caps; corpusoverlimit explicitfailure; one/multiplemerchants; originaloffered concurrency1/2/4as comparable candidate plus queueoverflow/sustainedrate chosenfrommeasurements; knowledge/policychurn,archive/delete,cacheeviction; providerunavailable/timeout/termination/workerexit/fullreset; sharedwaitercancel; retention/deleteattemptwhile draining. ไม่ inventhardware/throughputrequirements. Offeredconcurrencyไม่ใช่ acceptedactivecapacity; globalactive1ตามexperimentaldesign

Metricsและdenominators:
- task pass/decision correctnessบนall attempts; expectedanswer exactfactpassบนall answerable attempts ไม่ตัดerrors/abstentions; unsupported claim rateรายงานnumerator/denominatorพร้อมrawattemptsและbound finalแยก
- answer coverage,clarification/handover/abstention/error/timeout ratesแยก; noqualitycreditจากerrorที่บังเอิญมีmatchingnumber
- retrieval Recall@k/MRR@5/sourcecoverageต่อcompound required sources; failed retrieval=0ในall-attemptmetrics; dedupsourceIDs/overlapไม่เพิ่มscore
- successful/failurelatenciesแยก plus all-attempt distribution; P50/P95/P99พร้อม sample count/method; smallsample99thuncertaintyระบุ ไม่ dropunsuccessfulrequests
- throughput completed/accepted/failed, queuewait, rejectrate, model/load/embed/query/selector/receipt/decision/delivery timings
- peak/steady RAM/VRAM, index size, active/queued/outstanding_by_kind, drainingduration/unrecoveredwork/resetbehaviorและfairnessต่อmerchant

Preserve M gradeAnswer/retrievalMetricsและoriginal gold; compatibilitysemanticsเช่นunknownreserved/currencyมีnewdatasetrevision/deltaTD03 ไม่editold goldย้อนหลัง. Recordhumanreviewเมื่อsemanticconditions/relevance/generalpurityไม่ตรวจด้วยregexได้. Negative security/factcasesต้องผ่านทุกdeclaredcaseก่อนrelease; taskquality/performancebudgets/deltaที่ยอมรับได้ยัง TBD จนownerเห็นcurrent measurementsและapprove. ไม่มีเปอร์เซ็นต์SLAหรือdeadlineextensionเพื่อให้ผ่าน

Comparisonreportต้องแสดงboth original/rebuiltattempts, equivalent/non-equivalentconditions, failures/abstentions, coverage-versus-latencyและ resource cost. ถ้าoriginal baselineไม่ reproduceได้รายงานexactblocker ไม่แทนด้วยhistorical number. รอownerthreshold approvalก่อน P9release

## 27. Risk and Blocker Register

Risk severity/likelihoodรักษาจากPart04; mitigationออกแบบแล้วไม่ถือruntime closedและไม่ลดseverityเพราะมีroadmap. Tablesท้ายsectionนี้ mapR01–R20และB01–B11ครบพร้อมphase/validation/remainingevidence. AR07ABAเป็นproposedhardeningไม่ใช่verifiedexistingexploit; AR05semantics/AR06terminalproofเพิ่มrelease conditions

Currentcommonblockers: external consumer inventory/non-browser principal; ARamendments/schema/lockingreview; actual model digest/localtopology; fullisolatedDB/exactgrant/restore; genuineprovider/DBterminationproof; General/operationnegativeheldoutcases; current measured quality/performanceandapprovedthresholds. ทั้งหมดต้องมีnamedcomponentowner/evidence ไม่ใช้คำว่าแก้แล้วจากstaticdesign

Stoprule: unexpecteddependency/contradiction/securityfailure/scopeexpansion→recordexacttrigger/source/affectedwork/Vgates/safe-disabled state/options/owner decision. Progressindependentauthorizedphasesได้ตามcheckpointแต่ไม่enableblockedfunctionality. Missingexternalinputไม่ fabricateevidenceหรือretirecapabilityแทนowner


### R01–R20 complete register

| Risk | Concern / original severity / likelihood | Mitigation / phase | Required validation and residual |
|---|---|---|---|
| R01 | VERIFIED incompatibility: callbackSQL/RAGbypassPdisabledcaps; CRITICAL; CONDITIONALonbackendflag+unguardedcallbacks | P3–P6; trustedruntime policy/AST/source/cache/outputgates; Part06 AR01–AR08 where applicable | V06,V07,normalizedpolicytests; free text/semantic operation bypass ยัง heuristic; V06,V07; owner component=BE03–BE07,AI01; runtime closure PENDING |
| R02 | integration-induced: serviceauthmistakenfortenantauthority; CRITICAL; CONDITIONAL | P3,P6; job-boundauthorization+current epoch/revision/relationshipchecks; Part06 AR01–AR08 where applicable | negativeHTTPtestsallcallbacks; misconfigured/bypass route; V02,V06,V14; owner component=N01,AI29,BE04; runtime closure PENDING |
| R03 | VERIFIED existingMsourceweakness: globalvectorIDupsertcanreassignmerchant/source; CRITICAL; CONDITIONALonservicecaller/syncuse | P2,P4,P6; retainPownedsourceimmutableupdates; disableunusedsyncsurfacebydecision; Part06 AR01–AR08 where applicable | Pvectorimmutabilitytests+dataaudit; legacy data remains pending audit; V06; owner component=BE03,RM09; runtime closure PENDING |
| R04 | VERIFIED compositionconflict: transitionblocksPownedJobnotification; HIGH; VERIFIED ON DIRECT COMPOSITION | P7; H-A/H-B/H-Cwithowned reservation; Part06 AR01–AR08 where applicable | V14transaction/crashmatrix; crash/unknown provider outcome remains; V14; owner component=BE06,BE10,N04; runtime closure PENDING |
| R05 | integration-induced: schema/DIreplacementlosesPnullableOAuth/proofs/FKs; CRITICAL; CONDITIONALonwholesaleport | P2; additive-onlyfoundation+modulewhitelist; Part06 AR01–AR08 where applicable | fullschema/migrationdiff+V02–V04; legacy NOT VALID rows need inspection; V02–V04,V11; owner component=DB01–DB06,PT07–PT35; runtime closure PENDING |
| R06 | EXISTING P grantsgap + integrationtriggerprivileges; HIGH; CONDITIONALonexact grantdeployment | P2–P4; exactminimalgrants/invoker functiontests; Part06 AR01–AR08 where applicable | V03,V11,V14exact role; actual DB grants unknown; V03,V11,V14; owner component=IN05,DB02,PT20,PT41; runtime closure PENDING |
| R07 | VERIFIED sourcebudgetmismatch; latecomputeaftertimeout; HIGH; CONDITIONALoncold/slow/queue/repair | P3,P5,P8; propagatedbudget/signal/admissionandlate-resultrejection; Part06 AR01–AR08 where applicable | V12,currentcold/warmmetrics; unknown downstream may require runtime reset/unavailability; V12,V15; owner component=AI01–AI04,AI29,BE01; runtime closure PENDING |
| R08 | INFERRED factualrisk: NULLreserved→knownavailable / partial SUM; HIGH; CONDITIONALonnullablevariants | P4–P5; explicitcertainty/completenesswithgoldcases; Part06 AR01–AR08 where applicable | D08+V09; domain/currency approval + cost not measured; V09; owner component=BE07,AI12; runtime closure PENDING |
| R09 | INFERRED wrongentity/count/mixed currency/LIMITpartialanswers despitebinding; HIGH; CONDITIONALonqueryplan/corpus | P4–P5,P8; queryintent/completeness/entityvalidation; don'tweakenbinding; Part06 AR01–AR08 where applicable | held-outmulti-variant/compoundgold; semantic completeness not proven for arbitrary questions; V09,V15; owner component=BE08,AI01,AI11–AI12; runtime closure PENDING |
| R10 | VERIFIED vectoridentitymismatch; same JSON/UUIDreusedincorrectly; HIGH; CONDITIONALonlegacyreuse | P5,P8; re-embedlocal/exactidentity/noincompatiblestalevector; Part06 AR01–AR08 where applicable | model digest/provenance+V10; model alias mutability/digest still unverified; V10; owner component=AI03,AI06–AI10; runtime closure PENDING |
| R11 | INFERRED snapshotrevisionrace/cachepolicycontamination; HIGH; CONDITIONALonconcurrentwrites/policy change | P2–P5; consistent readorboundedversioncheck/currentauthonhit; Part06 AR01–AR08 where applicable | V06,V11; revision churn/cold cost; V06,V11; owner component=BE03,AI01,N02; runtime closure PENDING |
| R12 | VERIFIED settingsgap; INFERREDstyle changesdamagequotes/conditions/clarifycounter; HIGH; CONDITIONALonprofile/styleuse | P3,P5–P7; boundedpresentation/sourceintegrity+explicit decision; Part06 AR01–AR08 where applicable | D03,D10,V07,V09,V14; general purity/injection detection remain heuristic; V05,V07,V09; owner component=AI01,AI12,N03; runtime closure PENDING |
| R13 | EXISTING responsevalidatornotdeepvalidateallprovenance; historycanincludeundeliveredAItext; MEDIUM-HIGH; CONDITIONAL | P4–P5,P7; validatechosenresponse/sourcecontract; definehistorydeliveryeligibility; Part06 AR01–AR08 where applicable | V09,V13,V14; old rows remain stored but not authoritative context; V09,V13,V14; owner component=BE09,BE03,BE06; runtime closure PENDING |
| R14 | integration-induced duplicates/lockdeadlocks/wrong resume; HIGH; CONDITIONALonmixedwriters/crash | P3,P7; singlelock order/logicalkey/ownednotice/crashpolicy; Part06 AR01–AR08 where applicable | V04,V14/lockreview; all writers must conform; network exactly-once unavailable; V04,V14; owner component=N04,PT32,PT35,BE10; runtime closure PENDING |
| R15 | VERIFIED observabilitygap: Ollamametadatafiltered; healthy≠model ready; MEDIUM; CONDITIONALonlocalresponse/outage | P1,P7–P8; safeprovideragnosticcodes/separatereadiness; Part06 AR01–AR08 where applicable | V13; model/hardware/current topology unverified; V13; owner component=BE06,AI26,IN02; runtime closure PENDING |
| R16 | integration-induced danglingimports/cloud fallback/lockmissingplatformdeps; HIGH; CONDITIONALonearlycut/wholesalelock | P1,P5–P6,P8; stagedclosurecleanup/frozenbuild/zero-cloudgate; Part06 AR01–AR08 where applicable | V01,V05,V13; hidden consumers/config assumptions; V01,V05,V13; owner component=RM01–RM17,IN01–IN14; runtime closure PENDING |
| R17 | UNVERIFIED currentAIquality/performance; historicaldirty snapshotnotproof; HIGH; UNVERIFIED | P8–P9; provenance-controlledregression/eval/loadafterauthorization; Part06 AR01–AR08 where applicable | V15; fixture bias/abstention/hardware variability; V15; owner component=AI17–AI20,TS*,N07; runtime closure PENDING |
| R18 | integration-induced lossofMCPprotocol capabilitywhenremovinginline; MEDIUM-HIGH; CONDITIONALonSDKremoval | P6; consumerinventory/retainlocaltoolsorowner-approvedretirement; Part06 AR01–AR08 where applicable | D14–D15,V14; consumer/auth compatibility remains blocking; V14; owner component=AI14–AI16,RM10; runtime closure PENDING |
| R19 | EXISTING limitation: DRAFTpublish/storeinfoKB/scaffoldUIincomplete; MEDIUM; VERIFIED limitation; useimpactconditional | P0,P4,P8; preservehonestbehavior; scopedowner decisionifnewrepresentationneeded; Part06 AR01–AR08 where applicable | D16,V03,V09; coverage remains limited; no publishing feature; V03,V09; owner component=PT18–PT23,AI07; runtime closure PENDING |
| R20 | UNVERIFIED productionLINEtokens/network/keyrotation/deliveryrecovery; HIGH; UNVERIFIED | P7–P9; controlledintegrationenvironment/backup/recoveryvalidation; Part06 AR01–AR08 where applicable | V04,V14,currentdeploymentevidence; external provider outcomes/real credentials unverified; V04,V14; owner component=PT27–PT35,BE06,IN02; runtime closure PENDING |

### B01–B11 implementation dispositions

| Blocker / severity | Planned solution | Phase / work | Acceptance evidence / current disposition |
|---|---|---|---|
| B01 CRITICAL | full profile/operation gates + execution capability/live authority ทุก data use; Part06 §6/§11 amendments | P3, P4, P5; BE03,BE04,BE05,BE07,AI01,N01,N02 | ยังต้อง V06/V07 negative matrix; no prompt-only enforcement; applicable V gates §25; NOT RUNTIME CLOSED |
| B02 CRITICAL | P additive revision/execution/decision/grants + consistent snapshot; Part06 §6/§11 amendments | P2, P4; DB01,DB02,BE03,BE04,BE07,BE08,IN05,N06 | schema/constraint/grant approval+exact-role/concurrency validation ยังไม่ผ่าน runtime; applicable V gates §25; NOT RUNTIME CLOSED |
| B03 CRITICAL | H-A single transaction + narrow notice association; Part06 §6/§11 amendments | P5, P7; BE06,BE09,BE10,N04 | all writers lock order/crash/provider tests V14 ยัง required; applicable V gates §25; NOT RUNTIME CLOSED |
| B04 CRITICAL | retain P ownership/FKs/channelproof/vector immutability; deny unused sync; Part06 §6/§11 amendments | P0, P2, P3, P4; DB03,DB04,PT27,PT31,PT35,BE03,N01 | legacy data/applied constraints/exact grants ยังต้อง audit; applicable V gates §25; NOT RUNTIME CLOSED |
| B05 HIGH | absolutebudget/queue/cancel/fence/draining; no150s fix; Part06 §6/§11 amendments | P3, P4, P5; BE01,AI01,AI03,AI04,AI29,IN17,N05 | cold model performance/terminal proof/recovery procedure ยัง unverified V12/V15; applicable V gates §25; NOT RUNTIME CLOSED |
| B06 HIGH | explicit NULL/currency/count/partial semantics + receipts; Part06 §6/§11 amendments | P4, P5; BE03,BE07,BE08,AI11,AI12 | owner domain confirmation + V09 gold/performance required; applicable V gates §25; NOT RUNTIME CLOSED |
| B07 HIGH | preserve all settings; separate general class; finite presentation; Part06 §6/§11 amendments | P0, P3, P5; PT24,PT26,PT41,BE05,AI01,AI12,AI33,N03 | PD01/PD04 approvedแล้ว; detailed semantic gates/style testsยัง proposed/unverified; applicable V gates §25; NOT RUNTIME CLOSED |
| B08 HIGH | approved RAM first + exactBGEidentity/current authorized view; Part06 §6/§11 amendments | P1, P2, P5; AI03,AI06,AI07,AI08,DB01,DB02,RM04 | coldcapacity/identity/digest/currentretrieval testsยัง required; persistence deferred; applicable V gates §25; NOT RUNTIME CLOSED |
| B09 MEDIUM | minimum dependency union/P runtime/exact privileges/private readiness; Part06 §6/§11 amendments | P1, P2, P8; IN01,IN02,IN05,IN06,IN07,IN08,IN10 | future build/roles/deployment evidence required; no packages installed; applicable V gates §25; NOT RUNTIME CLOSED |
| B10 MEDIUM | provider-neutral local metadata + structured decision/history; Part06 §6/§11 amendments | P1, P5, P7; BE06,BE09,AI02,RM14,IN09 | diagnostic consumer assumptions + V13/V14 required; applicable V gates §25; NOT RUNTIME CLOSED |
| B11 MEDIUM | V01–V15 retain original tests/gold + new integrations; Part06 §6/§11 amendments | P8; N07,AI17,AI18,AI19,AI20 | ไม่มี current passes; all future acceptance gates remain open; applicable V gates §25; NOT RUNTIME CLOSED |

## 28. Rollback and Checkpoint Strategy

ทุกphaseมีfuture checkpoint commit full hash=TBDจนexecuteจริง; ไม่สร้างcommitในPart06. ต้องผูก reviewed explicitpathdiff/source provenance/testevidence/remainingruntimegates. ไม่ใช้reset/stash/clean/historyrewriteเป็นdefault; source historyเก็บและfuturefixเป็นreviewedforwardcommitหรือcompatibleartifact rollback

Rollbackinvariants: no cloud generation/embedding/fallback, noautomaticadditivedrop, nopersistedexecutiondeletiontoclaimcapacity, preserveinbound/audit/ticket/reservation/unknown outcome, no automatic external retry. Stopadmissionก่อนrollbackและhold owned/drainingjobsuntilterminalproof. Applicationcompatibilityต้องอ่านnew state/contractได้หรือstaydisabled

Pointofnonsimple rollback: เมื่อapplynewrequiredintegrity/policytriggersหรือpersistnewAiExecution/decision/reservationแล้ว originalP/Mimageไม่ใช่compatiblelocal-onlyrecovery. การย้อนschema/data/ownerprotocolต้อง separatelyapprovedrecoveryprocedureรวม testedbackup/restore/dataretention/drainproof; ห้ามย้อนเพื่อกลับcloud. เมื่อproviderattemptอาจเกิดแล้ว delivery unknownไม่เปลี่ยนเป็นunattempted/retryแม้restoreapplication

Per-phasecheckpoint/rollback matrixท้ายsectionนี้เป็นfuture instructions; compatibilitychecksต้องรวมstrictv1 rejection/consumerchoice, additiveDDLbackwardcompatibility, preserved state/resourceownershipและtestedlocal-only image


| Phase / future checkpoint | Application / contract recovery | Data / resource / delivery preservation |
|---|---|---|
| P0 commit=TBD (record full hash after future implementation) | เก็บ isolated workspace/checkpoint; original dev untouched; candidate stays disabled; no reset/stash/clean/delete worktree as default recovery | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P1 commit=TBD (record full hash after future implementation) | กลับ first validated safe-disabled candidate; keep contract explicit rejection; never restore cloud client/image/config | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P2 commit=TBD (record full hash after future implementation) | application readers/writers safe-disabled; retain additive structures/state; no automatic down/drop; restore only separately approved recovery after drain/data review | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P3 commit=TBD (record full hash after future implementation) | stop admission/data; revoke authority without deleting ownership; keep old compatible API disabled if unable to understand new state; controlled runtime recovery only | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P4 commit=TBD (record full hash after future implementation) | disable new read routes; keep P data/history; invalidate process cache; retain ledger/draining ownership; don't remove migrations/grants automatically | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P5 commit=TBD (record full hash after future implementation) | disable QA/general; preserve deterministic authenticated MCP tools where validated; never restore P cloud/legacy whole-chat fallback | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P6 commit=TBD (record full hash after future implementation) | close gateway/direct AI access and keep validated local protocol implementation; restore compatible local facade only; no cloud or insecure legacy payload downgrade | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P7 commit=TBD (record full hash after future implementation) | pause/disable admission/send; preserve inbound/audit/tickets/reservations/unknown status; compatible local-only image; never retry unknown delivery or reset conversation automatically | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P8 commit=TBD (record full hash after future implementation) | safe-disabled or last validated local-only artifact; preserve additive DB/state; freeze admission until proof; uncertain outbound unchanged | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |
| P9 commit=TBD (record full hash after future implementation) | remain safe-disabled if any condition fails; beyond schema/protocol/state compatibility boundary use separately approved recovery; no auto destructive DB or Git rollback | additive compatibility reviewed; no auto drop/reset/delete; preserve audit/tickets/reservations/unknown outcome; resource release only AR06 terminal proof |

## 29. Relative Development Effort and Critical Path

LOW/MEDIUM/HIGH/VERY HIGHเป็นrelativecomplexity ไม่ใช่hours/deliverydate. Developmentcodingแยกruntimevalidationและoperationalreadiness; P8/P9อาจติด external/model/thresholdevidenceแม้source complete

P3/P4/P5/P7ยากและเสี่ยงสูงสุด: securitystate/cross-processresourceaccounting, SQL/currentevidence/unknownsemantics, model-dependentsemanticpreservationและ H-A/uncertainnetwork. P2migrations/grants/legacyhistoryเป็นhigh-riskfoundationไม่ลดเพียงเพราะschemaaddsสองmodels. P6codingแคบกว่าแต่unknownclient/principaldecisionทำให้criticalได้

Criticalpathจากdependencyไม่ใช่duration: P0→P1→P2→P3→P4→P5→P7→P8→P9. P5→P6→P8mandatoryjoin; externalauth/consumerblockerอาจ dominate. DDLreviews/fixtureinventory/provenancetests/runtimeplanningทำindependentlyได้แต่ sharedcontracts/schema/authority/read/QA/decision/sendต้องผ่านsequentialcheckpoints. ไม่รวมmultiplephasesเป็นsilentimplementationrun


| Phase | Development complexity | Runtime validation / operations | Reason |
|---|---|---|---|
| P0 | MEDIUM | MEDIUM; isolated workspace approval | branch/history/untracked protection + cloud-disabled starting state; broad preservation inventory, no algorithm change |
| P1 | HIGH | HIGH; import/client/network validation | shared runtime schema/export union/ESM-CJS/dependencies/entry/config; wide import regression surface |
| P2 | VERY HIGH | VERY HIGH; isolated DB/live local/race/recovery proof | three additive migrations/new constraints/triggers/legacy compatibility/exact privileges and restore; deep DB dependency |
| P3 | VERY HIGH | VERY HIGH; isolated DB/live local/race/recovery proof | multi-instance authorization/policy ABA/fencing/queue/draining; security-critical race/state invariants |
| P4 | VERY HIGH | VERY HIGH; isolated DB/live local/race/recovery proof | consistent snapshot/read-only barriers/compiler wrapping/provenance/NULL+aggregate facts; many concurrent data paths |
| P5 | VERY HIGH | VERY HIGH; isolated DB/live local/race/recovery proof | preserve algorithm+prompts/retrieval/selection while adding policy/evidence/general semantics; large factual regression surface |
| P6 | HIGH | HIGH; import/client/network validation | SDK façade/client inventory/session gateway; retained15 capabilities; external credential evidence uncertainty |
| P7 | VERY HIGH | VERY HIGH; isolated DB/live local/race/recovery proof | all LINE/human/decision/audit/ticket/reservation writers and network uncertainty; crash/race correctness |
| P8 | HIGH | VERY HIGH; isolated DB/live local/race/recovery proof | combined current models/hardware/DB/fixtures/security/evaluation/load; operational evidence workload dominates |
| P9 | MEDIUM | HIGH; final evidence/threshold/recovery acceptance | evidence/threshold/traceability/rollback acceptance; source coding small, operational approval depth high |

## 30. Phase-specific Codex Implementation Prompts

ทุกpromptด้านล่างเป็นdocumentation onlyในรายงานเดียว; ไม่executeในPart06 ไม่สร้างpromptfiles. Standalonepromptระบุexactbaselines/constraints/preconditions/allowlist/tasks/tests/gates/acceptance/rollback/evidence/finalreport/stop. ผู้ใช้ต้องเลือกauthorizephaseนั้นในอนาคต; completionของphaseหนึ่งไม่authorizeถัดไป. Stopทันทีเมื่อพบunexpecteddependency/contradiction/securityfailure/scopeexpansionและส่งdocumentedblockerให้ownerreview


### Standalone future prompt P0

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P0 — Architecture checkpoint, isolated baseline และ safe-disabled candidate.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี owner acceptance ของ AR amendments/isolated workspace scopeตาม §7 ก่อน dependent changes.
§7 owner amendments, target path/branch absence, product milestone evidence. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
สร้าง workspace จาก exact P โดยไม่แตะ original work; ปิด customer/cloud AI ก่อนเริ่ม setup

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- .env.example
- docker-compose.yml

KEEP / READ-ONLY PRESERVATION PATHS:
- apps/api/src/auth/auth-http.ts
- apps/api/src/auth/auth-session.service.ts
- apps/api/src/auth/auth.controller.ts
- apps/api/src/auth/google-auth.service.ts
- apps/api/src/auth/line-auth.service.ts
- apps/api/src/modules/catalog-imports/catalog-imports.controller.ts
- apps/api/src/modules/catalog-imports/catalog-imports.service.ts
- apps/api/src/modules/catalog-imports/catalog-parser.ts
- apps/api/src/modules/catalog-imports/catalog-parser.worker.ts
- apps/api/src/modules/conversations/conversations.controller.ts
- apps/api/src/modules/conversations/conversations.service.ts
- apps/api/src/modules/merchant-activation/activation-readiness.ts
- apps/api/src/modules/merchant-activation/activation.dto.ts
- apps/api/src/modules/merchant-activation/merchant-activation.controller.ts
- apps/api/src/modules/merchant-activation/merchant-activation.guard.ts
- apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts
- apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts
- apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts
- apps/api/src/modules/merchant-line/line-provider.adapter.ts
- apps/api/src/modules/merchant-line/merchant-line.controller.ts
- apps/api/src/modules/merchant-line/merchant-line.dto.ts
- apps/api/src/modules/merchant-line/merchant-line.guard.ts
- apps/api/src/modules/merchant-line/merchant-line.module.ts
- apps/api/src/modules/merchants.module.ts
- apps/api/src/modules/onboarding/onboarding-status.ts
- apps/api/src/modules/onboarding/onboarding.controller.ts
- apps/api/src/modules/onboarding/onboarding.service.ts
- apps/api/src/modules/store-information/store-information.controller.ts
- apps/api/src/modules/store-information/store-information.dto.ts
- apps/api/src/modules/store-information/store-information.service.ts
- apps/api/src/security/credential-cipher.service.ts
- apps/web/app/dashboard/layout.tsx
- apps/web/app/dashboard/providers.tsx
- apps/web/app/dashboard/settings/page.tsx
- apps/web/app/login/page.tsx
- apps/web/app/merchants/new/create-merchant-form.tsx
- apps/web/app/merchants/page.tsx
- apps/web/app/onboarding/[step]/page.tsx
- apps/web/components/dashboard/LiveMessagesFeed.tsx
- apps/web/components/dashboard/merchant-owner-dashboard.tsx
- apps/web/components/onboarding/activation-page.tsx
- apps/web/components/onboarding/ai-context-sections.tsx
- apps/web/components/onboarding/ai-context-settings.tsx
- apps/web/components/onboarding/line-connection-form.tsx
- apps/web/components/onboarding/store-information-form.tsx
- apps/web/hooks/useLatestMessages.ts
- apps/web/lib/api.ts
- apps/web/next.config.mjs

SOURCE CHANGE RESPONSIBILITIES:
- PT01 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/login/page.tsx; symbol=LoginPage; target=apps/web/app/login/page.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT02 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/merchants/page.tsx; symbol=MerchantsPage; target=apps/web/app/merchants/page.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT03 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/onboarding/[step]/page.tsx; symbol=SetupStatusPage; target=apps/web/app/onboarding/[step]/page.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03,V07
- PT04 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/dashboard/layout.tsx; symbol=DashboardLayout; target=apps/web/app/dashboard/layout.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT05 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/dashboard/merchant-owner-dashboard.tsx; symbol=MerchantOwnerDashboard; target=apps/web/components/dashboard/merchant-owner-dashboard.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT06 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/next.config.mjs; symbol=rewrites/transpilePackages; target=apps/web/next.config.mjs; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT07 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/google-auth.service.ts; symbol=GoogleAuthService; target=apps/api/src/auth/google-auth.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT08 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/line-auth.service.ts; symbol=LineAuthService; target=apps/api/src/auth/line-auth.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT09 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/auth.controller.ts; symbol=AuthController; target=apps/api/src/auth/auth.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT10 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/auth-session.service.ts; symbol=AuthSessionService; target=apps/api/src/auth/auth-session.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT11 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/auth-http.ts; symbol=cookie/origin helpers; target=apps/api/src/auth/auth-http.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02
- PT12 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchants.module.ts; symbol=MerchantsService/Controller; target=apps/api/src/modules/merchants.module.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V03
- PT13 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/store-information/store-information.service.ts; symbol=StoreInformationService.authorize/saveFaqs; target=apps/api/src/modules/store-information/store-information.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V03
- PT14 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/dashboard/providers.tsx; symbol=DashboardProviders; target=apps/web/app/dashboard/providers.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT15 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/onboarding/onboarding.service.ts; symbol=OnboardingService; target=apps/api/src/modules/onboarding/onboarding.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT16 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/onboarding/onboarding.controller.ts; symbol=OnboardingController; target=apps/api/src/modules/onboarding/onboarding.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V03
- PT17 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/onboarding/onboarding-status.ts; symbol=onboarding progress helpers; target=apps/api/src/modules/onboarding/onboarding-status.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT18 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/store-information/store-information.controller.ts; symbol=StoreInformationController; target=apps/api/src/modules/store-information/store-information.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V03
- PT19 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/store-information/store-information.dto.ts; symbol=store DTOs; target=apps/api/src/modules/store-information/store-information.dto.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT20 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/catalog-imports/catalog-imports.service.ts; symbol=CatalogImportsService; target=apps/api/src/modules/catalog-imports/catalog-imports.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03,V11
- PT21 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/catalog-imports/catalog-imports.controller.ts; symbol=CatalogImportsController; target=apps/api/src/modules/catalog-imports/catalog-imports.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT22 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/catalog-imports/catalog-parser.ts; symbol=catalog parser; target=apps/api/src/modules/catalog-imports/catalog-parser.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT23 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/catalog-imports/catalog-parser.worker.ts; symbol=parser worker entry; target=apps/api/src/modules/catalog-imports/catalog-parser.worker.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT24 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts; symbol=UpdateMerchantAiSettingsDto; target=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V07
- PT25 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts; symbol=MerchantAiSettingsGuard; target=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V07
- PT26 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/onboarding/ai-context-sections.tsx; symbol=AiPersonalitySection/AiCapabilitiesSection/StoreRulesSection; target=apps/web/components/onboarding/ai-context-sections.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V07
- PT28 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-line/merchant-line.controller.ts; symbol=MerchantLineController; target=apps/api/src/modules/merchant-line/merchant-line.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT29 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-line/merchant-line.guard.ts; symbol=MerchantLineGuard; target=apps/api/src/modules/merchant-line/merchant-line.guard.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT30 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-line/line-provider.adapter.ts; symbol=LineProviderAdapter; target=apps/api/src/modules/merchant-line/line-provider.adapter.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04,V14
- PT31 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/security/credential-cipher.service.ts; symbol=CredentialCipherService; target=apps/api/src/security/credential-cipher.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04,V06
- PT33 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-activation/activation-readiness.ts; symbol=loadActivationReadiness/activeAiEpoch; target=apps/api/src/modules/merchant-activation/activation-readiness.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04,V06
- PT34 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-activation/merchant-activation.guard.ts; symbol=MerchantActivationGuard; target=apps/api/src/modules/merchant-activation/merchant-activation.guard.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT36 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/conversations/conversations.service.ts; symbol=ConversationsService; target=apps/api/src/modules/conversations/conversations.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT37 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/conversations/conversations.controller.ts; symbol=ConversationsController; target=apps/api/src/modules/conversations/conversations.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT38 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/lib/api.ts; symbol=getLatestMessages/fetchJson; target=apps/web/lib/api.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V04
- PT39 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/hooks/useLatestMessages.ts; symbol=useLatestMessages; target=apps/web/hooks/useLatestMessages.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT40 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/onboarding/ai-context-settings.tsx; symbol=AiContextSettingsPage; target=apps/web/components/onboarding/ai-context-settings.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V07
- PT42 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts; symbol=MerchantAiSettings/defaults; target=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V07
- PT43 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-line/merchant-line.dto.ts; symbol=credential DTOs; target=apps/api/src/modules/merchant-line/merchant-line.dto.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT44 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-line/merchant-line.module.ts; symbol=MerchantLineModule; target=apps/api/src/modules/merchant-line/merchant-line.module.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V01,V04
- PT45 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-activation/merchant-activation.controller.ts; symbol=MerchantActivationController; target=apps/api/src/modules/merchant-activation/merchant-activation.controller.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT46 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-activation/activation.dto.ts; symbol=Activation DTOs; target=apps/api/src/modules/merchant-activation/activation.dto.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT47 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/dashboard/settings/page.tsx; symbol=SettingsPage; target=apps/web/app/dashboard/settings/page.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V07
- PT48 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/app/merchants/new/create-merchant-form.tsx; symbol=CreateMerchantForm; target=apps/web/app/merchants/new/create-merchant-form.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V03
- PT49 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/onboarding/store-information-form.tsx; symbol=StoreInformationForm; target=apps/web/components/onboarding/store-information-form.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V03
- PT50 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/onboarding/line-connection-form.tsx; symbol=LineConnectionForm; target=apps/web/components/onboarding/line-connection-form.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT51 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/onboarding/activation-page.tsx; symbol=ActivationPage; target=apps/web/components/onboarding/activation-page.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT52 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/components/dashboard/LiveMessagesFeed.tsx; symbol=LiveMessagesFeed; target=apps/web/components/dashboard/LiveMessagesFeed.tsx; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. ตรวจ current workspace/status/refs/index/report/source hashes และ consumer inventory; ยืนยัน owner AR acceptance ที่จำเป็น.
2. สร้าง isolated future worktreeตาม §8 หลัง explicit scopeอนุญาต; copy reports no-overwriteหรือ reference read-only.
3. ตั้ง execution/LINE AI traffic safe-disabled และ outbound AI egress denyก่อน install/build/start; preserve platform OAuth/LINE identity routes.
4. บันทึก pinned source/test/gold manifests และ first local-only checkpoint; ยังไม่เปิด AI traffic.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
static baseline diff/hash/allowlist checks; future K01 build เฉพาะหลัง safe-disabled guardพร้อม; no cloud requests
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: ไม่มี production service; local-disabled config และ redacted consumer inventory.
Negative cases: missing cloud configuration must not trigger default Gemini; wrong branch/dirty path/overwrite conflict must stop.
Applicable runtime groups: V01 baseline, V02–V04 preservation inventory; runtime PENDING.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
original workspace preserved; isolated HEAD=P; cloud execution unreachable/egress denied; consumer gaps recorded; no live inference/delivery. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
เก็บ isolated workspace/checkpoint; original dev untouched; candidate stays disabled; no reset/stash/clean/delete worktree as default recovery. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P0. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P1

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P1 — Strict shared contracts, local-only boundary และ build closure.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P0 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
G01 consumers; no breaking deploy before inventory; package resolution unverified. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
ทำ runtime schemas/export order/local-only config และ entry ที่ fail closed แม้ QA ยังไม่พร้อม

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- .dockerignore
- .env.example
- Dockerfile
- README.md
- apps/ai-service/package.json
- apps/ai-service/src/app.ts
- apps/ai-service/src/index.ts
- apps/ai-service/src/modules/embeddings/index.ts
- apps/ai-service/src/modules/llm/gemini-client.ts
- apps/ai-service/src/modules/llm/index.ts
- apps/ai-service/src/modules/llm/llm.types.ts
- apps/ai-service/src/modules/mcp/schemas.ts
- apps/ai-service/src/modules/openai-client/index.ts
- apps/ai-service/src/modules/vector-store/index.ts
- apps/ai-service/src/types/ai-contract.types.ts
- apps/api/package.json
- apps/api/src/app.module.ts
- apps/api/src/modules/ai-integration/ai-contract.types.ts
- docker-compose.yml
- docs/architecture/mcp-phase-2.md
- docs/architecture/repo-structure.md
- docs/deployment/runtime.env.example
- packages/config/src/index.ts
- packages/shared/package.json
- packages/shared/scripts/build-runtime.cjs
- packages/shared/src/ai-contract.ts
- packages/shared/src/index.ts
- packages/shared/tsconfig.json
- packages/shared/tsconfig.runtime-cjs.json
- pnpm-lock.yaml

KEEP / READ-ONLY PRESERVATION PATHS:
- apps/api/src/main.ts
- apps/web/package.json
- package.json
- tsconfig.base.json

SOURCE CHANGE RESPONSIBILITIES:
- BE02 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/ai-integration/ai-contract.types.ts; symbol=AiChatRequest/AiChatResponse/context types; target=apps/api/src/modules/ai-integration/ai-contract.types.ts; change=extend หรือ version ตาม decision; dependencies=API+AIcopies/runtimevalidation; validation=V01,V05,V07,V13
- AI25 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/app.ts; symbol=createApp/authorized/chat; target=apps/ai-service/src/app.ts; change=localentry+scopedcontract/auth/errorcontrol; dependencies=ChatPipeline/Zod/MCP; validation=V01,V05,V06,V12,V14
- AI26 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/index.ts; symbol=envloader/listen; target=apps/ai-service/src/index.ts; change=explicitlocalstartupvalidation; dependencies=createApp/config; validation=V01,V13
- AI27 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/types/ai-contract.types.ts; symbol=request/response/profile; target=apps/ai-service/src/types/ai-contract.types.ts; change=targetedcontractalignment; dependencies=schema/APIcopy; validation=V01,V05,V07
- AI28 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/mcp/schemas.ts; symbol=chatSchema/settingsSchema/assertMerchantContext; target=apps/ai-service/src/modules/mcp/schemas.ts; change=validatedenvelopewithscope/profile/budget; dependencies=Zod/contracts; validation=V05,V06,V07
- RM01 REMOVE; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/llm/gemini-client.ts; symbol=GeminiClient/extractGeminiText; target=apps/ai-service/src/modules/llm/gemini-client.ts; change=removeGoogleAIHTTPclient; dependencies=LLMfaçade/behavior tests; validation=V01,V05
- RM02 ADAPT; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/llm/index.ts; symbol=LlmReplyService/providerdispatch; target=apps/ai-service/src/modules/llm/index.ts; change=noactivecloudselector; dependencies=index/chatpipeline; validation=V01,V05,V13
- RM03 REMOVE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/openai-client/index.ts; symbol=OpenAiClientStub; target=apps/ai-service/src/modules/openai-client/index.ts; change=removeunusedcloudplaceholder; dependencies=Pindex/health; validation=V01,V05
- RM04 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/embeddings/index.ts; symbol=Gemini EmbeddingsService; target=apps/ai-service/src/modules/embeddings/index.ts; change=switchembeddingimplementation; dependencies=Pindex/RAG/sync; validation=V10,V11,V12
- RM05 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/index.ts; symbol=customMCP/buildAiChatResponse; target=apps/ai-service/src/index.ts; change=localentryreplacement; dependencies=alllegacyAIimports; validation=V01,V05,V12,V14
- RM08 REMOVE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/vector-store/index.ts; symbol=VectorStoreClient; target=apps/ai-service/src/modules/vector-store/index.ts; change=retireclientnotdeleteDBrows; dependencies=legacyindex/internalAPI; validation=V06,V10
- RM14 ADAPT; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/llm/llm.types.ts; symbol=provider/result/inputtypes; target=apps/ai-service/src/modules/llm/llm.types.ts; change=local-onlytypescoordinatedwithcontracts; dependencies=façade/consumer/tests; validation=V01,V13
- IN01 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=Dockerfile; symbol=buildstages; target=Dockerfile; change=minimalbuildcontext/ordering; dependencies=root/lock/packages; validation=V01,V13
- IN02 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docker-compose.yml; symbol=AI/API/services/env; target=docker-compose.yml; change=localsettings/privatecallbacknetwork; dependencies=localmodels/tokens/API; validation=V01,V12,V13
- IN03 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=.env.example; symbol=AIenvironmentexample; target=.env.example; change=local-onlyAIexamples; dependencies=runtimeconsumers; validation=V01,V13
- IN04 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/deployment/runtime.env.example; symbol=deploymentenvcatalog; target=docs/deployment/runtime.env.example; change=localmodel/scopedauthconfig; dependencies=Compose/runbooks; validation=V01,V13
- IN07 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/package.json; symbol=dependencies/scripts; target=apps/ai-service/package.json; change=minimumlocaldependencyunion; dependencies=chosenAIentry/lock; validation=V01,V14
- IN08 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/package.json; symbol=dependencies/scripts; target=apps/api/package.json; change=addparser/new testregistration; dependencies=compiler/Prismaclient/Ptests; validation=V01,V08
- IN09 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=packages/config/src/index.ts; symbol=envKeys/envExample; target=packages/config/src/index.ts; change=removeAIcloudcatalog/addlocalnames; dependencies=appenvreaders; validation=V01,V13
- IN10 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=pnpm-lock.yaml; symbol=resolveddependency graph; target=pnpm-lock.yaml; change=plannedminimalresolutionupdate; dependencies=manifests/pnpm9.12; validation=V01
- IN11 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=package.json; symbol=rootbuild/devscripts; target=package.json; change=noneinitial; dependencies=shared/config/API/AI/Web; validation=V01
- IN12 KEEP; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=tsconfig.base.json; symbol=strictES2022; target=tsconfig.base.json; change=none; dependencies=TypeScript; validation=V01
- IN13 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=packages/shared/src/index.ts; symbol=domainenums/User/AiResponse; target=packages/shared/src/index.ts; change=noneunlesscontractdecisionexplicit; dependencies=sharedconsumers; validation=V01
- IN14 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/package.json; symbol=SDK/Zod/parserresolutions; target=apps/ai-service/package.json; change=portchosenlocaldependenciesIN07; dependencies=Mentry/tests; validation=V01,V14
- IN16 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/package.json; symbol=frontenddependencies/scripts; target=apps/web/package.json; change=none; dependencies=Next/React/PUItests; validation=V01,V02
- IN24 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/main.ts; symbol=bootstrap/ValidationPipe; target=apps/api/src/main.ts; change=noneinitial; dependencies=Nest/AppModule; validation=V01,V02,V04
- IN25 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/app.module.ts; symbol=AppModuleregistrations; target=apps/api/src/app.module.ts; change=minimalDIregistration; dependencies=existing+localintegrationmodules; validation=V01,V13
- RM15 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/types/ai-contract.types.ts; symbol=legacy HTTP/profile/provider types; target=apps/ai-service/src/types/ai-contract.types.ts; change=align selected contract or retire duplicate after caller migration; dependencies=APIcopy/AIentry; validation=V01,V05,V07,V12
- IN26 DEFERRED; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=packages/config/src/index.ts; symbol=legacy env catalog; target=packages/config/src/index.ts; change=no wholesale reuse; dependencies=Pconfig/localAIconsumers; validation=V01,V13
- X01 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=runtime strict contracts; target=packages/shared/src/ai-contract.ts; change=runtime strict contracts; dependencies=previous phase checkpoint + strict contracts; validation=V01,V06
- X04 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=CommonJS runtime subpath build; target=packages/shared/tsconfig.runtime-cjs.json; change=CommonJS runtime subpath build; dependencies=previous phase checkpoint + strict contracts; validation=V01,V06
- X05 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=dual-export build and generated CJS package boundary; target=packages/shared/scripts/build-runtime.cjs; change=dual-export build and generated CJS package boundary; dependencies=previous phase checkpoint + strict contracts; validation=V01,V06
- S03 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=packages/shared/package.json; symbol=runtime exports/build dependencies; target=packages/shared/package.json; change=runtime exports/build dependencies; dependencies=P1 strict pure runtime modules; validation=V01,V13
- S04 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=packages/shared/tsconfig.json; symbol=ESM runtime declarations; target=packages/shared/tsconfig.json; change=ESM runtime declarations; dependencies=P1 strict pure runtime modules; validation=V01,V13
- S05 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=.dockerignore; symbol=exclude source-only artifacts/private runtime files from production image; target=.dockerignore; change=exclude source-only artifacts/private runtime files from production image; dependencies=P1 strict pure runtime modules; validation=V01,V13
- S16 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/api-contract/phase-2-draft.md; symbol=document strict local v1 and producer/consumer compatibility; target=docs/api-contract/phase-2-draft.md; change=document strict local v1 and producer/consumer compatibility; dependencies=same phase contract/schema acceptance; validation=V01,V03,V06,V11,V13; source-to-doc review

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. เพิ่ม strict chatto.local.v1 schemas/operation/general union/error/control contracts และ producer/consumer wrappers; derive strict TS types.
2. แก้ shared ESM/CommonJS runtime subpath exportsด้วย dual build; root build shared/configก่อน API/AI/Web; no app-to-app dist import.
3. ตัด P Gemini/OpenAI imports/selectors/cloud embedding/env/fallbackใน reachable boundary; คง service token/auth/budget helpersและ OAuth/LINE.
4. adapt manifests/lock/config/Docker build plumbingขั้นต่ำจาก P; M SDK/Zod/parser exact candidate versionsตรวจresolution; AI entryตอบ unavailableจน P3–P5พร้อม.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
K01 shared/config/API/AI builds; proposed schema round-trip/unknown-field/header/class cross-field/import smoke; V01 network stub normal/error/debug/rollback
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: sanitized v1 good/bad/missing/extra/legacy payloads; local-disabled transports; CJS+ESM import fixtures.
Negative cases: security fields stripped, missing discriminator, unsafe URL/cloud selectors, general merchant context, mixed CJS import failure.
Applicable runtime groups: V01,V05 contract,V06 boundary,V13 config; model runtime still PENDING.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
strict shape failures rejected without inline downgrade; local-only gate fail closed; shared require/import work in clean build; cloud reachable imports/config none. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
กลับ first validated safe-disabled candidate; keep contract explicit rejection; never restore cloud client/image/config. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P1. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P2

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P2 — Additive database foundations, policy revision และ exact grants.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P1 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
owner schema/retention/lock review; isolated DB and tested backup/restore; actual legacy data unknown. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
คง full P migration historyแล้วเพิ่ม revision/execution/logical key/lifecycle integrityโดยไม่เสียข้อมูล

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql
- apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql
- apps/api/prisma/migrations/20261128000300_local_ai_lifecycle_integrity/migration.sql
- apps/api/prisma/provisioning/api-runtime-grants.sql
- apps/api/prisma/schema.prisma
- docs/architecture/repo-structure.md
- docs/database/phase-2-schema.md

KEEP / READ-ONLY PRESERVATION PATHS:
- apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql
- apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql
- apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql
- apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql
- apps/api/src/prisma/prisma.service.ts

SOURCE CHANGE RESPONSIBILITIES:
- DB01 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/prisma/schema.prisma; symbol=Merchant/MerchantKnowledgeRevision relation; target=apps/api/prisma/schema.prisma; change=one proposed model+relation; dependencies=revisionDDL/Prismagenerate; validation=V01,V06,V11
- DB02 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql; symbol=revisionDDL/function/triggers/backfill; target=apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql; change=sourceforfutureadditivemigrationN06; dependencies=P full schema/runtime writers; validation=V03,V11
- DB03 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql; symbol=sevenFKs/fouruniquetargets; target=apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql; change=none; dependencies=Pparenttables; validation=V06,V11
- DB04 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql; symbol=LINEclaims/proof/immutabletriggers; target=apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql; change=none; dependencies=channel/platform; validation=V04,V06
- DB05 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql; symbol=activationproofCHECK/actorFK; target=apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql; change=none; dependencies=settings/user; validation=V04,V14
- DB06 KEEP; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql; symbol=foundationDDL; target=apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql; change=none; dependencies=Prisma/current DB; validation=V11
- IN05 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/prisma/provisioning/api-runtime-grants.sql; symbol=runtimeprivileges; target=apps/api/prisma/provisioning/api-runtime-grants.sql; change=explicitminimalprivileges; dependencies=actualrole/DDL/invoker functions; validation=V02,V03,V11,V14
- IN23 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/prisma/prisma.service.ts; symbol=PrismaService/runtime-rolecheck; target=apps/api/src/prisma/prisma.service.ts; change=noneunlessread-onlyclientdecision; dependencies=API_DATABASE_URL/role; validation=V11
- N06 ADD; CONCEPTUAL ไม่มี — proposed target; original=apps/api/prisma/migrations/<approved_new_revision_migration>/migration.sql; symbol=additiverevisionmigration; target=apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql; change=revisiontable/triggers/backfillafterreview; dependencies=P full schema/MDDL/grants; validation=V03,V11
- X09 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=AiExecution/logical key/policy revision; target=apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql; change=AiExecution/logical key/policy revision; dependencies=previous phase checkpoint + strict contracts; validation=V03,V06,V11,V12,V14
- X10 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=guarded transitions/deletion/indexes/new-row integrity; target=apps/api/prisma/migrations/20261128000300_local_ai_lifecycle_integrity/migration.sql; change=guarded transitions/deletion/indexes/new-row integrity; dependencies=previous phase checkpoint + strict contracts; validation=V03,V06,V11,V12,V14
- S15 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/database/phase-2-schema.md; symbol=document additive schema/roles/migration boundaries; target=docs/database/phase-2-schema.md; change=document additive schema/roles/migration boundaries; dependencies=same phase contract/schema acceptance; validation=V01,V03,V06,V11,V13; source-to-doc review

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. preflight all 30 P models/full 10 migrations/seven tenant FKs/NOT VALID rows/channel proofs/vector immutability/duplicate legacy decisions.
2. ออก additive migration 3ชุดตาม §13: knowledge revision; execution+policy revision+decision association; lifecycle deletion/constraints/indexes.
3. backfill revisions0/legacy audit nullable; validate new-row logical key uniquenessและ tenant bindings; no zero/currency backfill.
4. ปรับ exact least privilegesและ minimal UPDATE(updated_at) สำหรับ FOR SHARE writers; test invoker trigger grantsโดยใช้ production whitelistจริง; regenerate Prisma clientหลัง isolated migration.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
K02 generate plus future migration/restore/exact-grant DB harness; existing P DB suitesใช้ isolated documented runners; proposed V11 concurrent trigger/ABA/deletion tests
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: disposable Postgres/full P history, multi-tenant legacy/null/duplicate/parent-delete/no-op fixtures, nonowner runtime role, maintenance role.
Negative cases: cross-tenant FK, duplicated decision key, active execution cascade delete, owner/superuser/DDL grants, missing rule/audit/trigger privilege.
Applicable runtime groups: V03,V06,V08,V11,V12 schema,V14 decision uniqueness; no tenant traffic.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
full chain/restore pass; old data preserved; constraints new writes correct; exact runtime role permits required operations only; draining survives deletion attempts. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
application readers/writers safe-disabled; retain additive structures/state; no automatic down/drop; restore only separately approved recovery after drain/data review. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P2. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P3

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P3 — Execution authority, Merchant Policy, admission/deadline/resource lifecycle.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P2 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
runtime terminal/reset proof pending; protected writer closure; product milestone checks. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
ไม่มี tenant data/model dispatchโดยปราศจาก durable live scopeและ bounded owner

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- apps/ai-service/src/request-budget.ts
- apps/ai-service/src/service-auth.ts
- apps/ai-service/src/service-token-policy.ts
- apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts
- apps/api/src/modules/ai-integration/ai-integration.service.ts
- apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts
- apps/api/src/modules/internal-ai/ai-execution.service.ts
- apps/api/src/modules/internal-ai/internal-ai.module.ts
- apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts
- apps/api/src/modules/merchant-activation/merchant-activation.service.ts
- apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts
- apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts
- apps/api/src/modules/merchant-line/merchant-line.service.ts
- apps/api/tests/local-execution-lifecycle.test.cjs
- apps/api/tests/merchant-ai-settings-db.test.cjs
- apps/api/tests/merchant-ai-settings.test.cjs
- docs/architecture/mcp-phase-2.md
- docs/architecture/merchant-ai-activation.md
- docs/architecture/repo-structure.md

KEEP / READ-ONLY PRESERVATION PATHS:
- apps/api/src/auth/internal-service.guard.ts
- apps/api/src/auth/service-token-policy.ts
- apps/api/src/auth/service-token.ts
- apps/api/tests/catalog-parser.test.cjs
- apps/api/tests/latest-messages.test.cjs
- apps/api/tests/merchant-line-configure.test.cjs
- apps/api/tests/onboarding-db.test.cjs
- apps/api/tests/onboarding.test.cjs
- apps/api/tests/store-information-db.test.cjs
- apps/api/tests/store-information.test.cjs
- apps/api/tests/tenant-security-db.test.cjs
- apps/api/tests/tenant-security.test.cjs

SOURCE CHANGE RESPONSIBILITIES:
- PT27 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-line/merchant-line.service.ts; symbol=MerchantLineService; target=apps/api/src/modules/merchant-line/merchant-line.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04
- PT32 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-activation/merchant-activation.service.ts; symbol=MerchantActivationService; target=apps/api/src/modules/merchant-activation/merchant-activation.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04,V14
- PT35 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts; symbol=LineChannelRuntimeService; target=apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V04,V06,V14
- PT41 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts; symbol=getSettingsForMerchant/read/update; target=apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts; change=ไม่มี source change ที่จำเป็น; dependencies=P session/DB/HTTP ตาม responsibility; validation=V02,V07,V11
- BE01 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/ai-integration/ai-integration.service.ts; symbol=AiIntegrationService.chat/withMerchantContext; target=apps/api/src/modules/ai-integration/ai-integration.service.ts; change=เปลี่ยน outboundenvelope/validator/failurepath; dependencies=InternalAiService/contract/auth; validation=V05,V06,V07,V12,V14
- BE05 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts; symbol=AiPolicyResolver.resolve; target=apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts; change=reusecoarsegates พร้อม runtimepermissions; dependencies=normalized profile; validation=V06,V07,V09
- BE15 ADAPT; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts; symbol=buildAiChatRequest; target=apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts; change=noneunlessversiondecisionrequires; dependencies=DBjob/contract; validation=V04,V05
- IN17 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/request-budget.ts; symbol=RequestBudget/operationControl; target=apps/ai-service/src/request-budget.ts; change=preserveboundedworkinvariants; dependencies=AbortSignal/timing; validation=V12
- IN18 REUSE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/service-auth.ts; symbol=configuredServiceToken/authmiddleware; target=apps/ai-service/src/service-auth.ts; change=trustedserviceboundary; dependencies=productiontokenpolicy; validation=V01,V06,V13
- IN19 REUSE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/service-token-policy.ts; symbol=productioncredentialpolicy; target=apps/ai-service/src/service-token-policy.ts; change=startupchecks; dependencies=APIcopypolicy; validation=V01,V06
- IN20 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/internal-service.guard.ts; symbol=InternalServiceGuard; target=apps/api/src/auth/internal-service.guard.ts; change=nonecore; dependencies=service-tokenhelper; validation=V06
- IN21 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/service-token.ts; symbol=configuredServiceToken/tokencheck; target=apps/api/src/auth/service-token.ts; change=none; dependencies=productionpolicy; validation=V06
- IN22 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/auth/service-token-policy.ts; symbol=servicepurposepolicy; target=apps/api/src/auth/service-token-policy.ts; change=none; dependencies=AIpolicycopy; validation=V01,V06
- N01 ADD; CONCEPTUAL ไม่มี — proposed target; original=apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts; symbol=executionauthorizationboundary; target=apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts; change=newrequest-scopedcallbackcheck; dependencies=Pjob/channel/DB/token; validation=V06,V07,V12,V14
- N02 ADAPT; CONCEPTUAL ไม่มี — proposed target; original=apps/api/src/modules/merchant-ai-settings/ai-runtime-policy.ts; symbol=canonicalruntime policy; target=apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts; change=policybinding/revision/hashdecision; dependencies=normalized profile/plan/sourcepolicy; validation=V06,V07,V09,V11
- N05 ADAPT; CONCEPTUAL ไม่มี — proposed target; original=apps/ai-service/src/execution-control.ts; symbol=requestbudget/cancellationcontext; target=apps/ai-service/src/request-budget.ts; change=sharedremaining budget/signal; dependencies=Pbudget/HTTP/Mclients; validation=V12,V15
- TS06 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/catalog-parser.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/catalog-parser.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V11
- TS09 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/latest-messages.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/latest-messages.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V04,V06
- TS12 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/merchant-ai-settings-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/merchant-ai-settings-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V07,V11
- TS13 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/merchant-ai-settings.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/merchant-ai-settings.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V07,V11
- TS14 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/merchant-line-configure.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/merchant-line-configure.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS15 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/onboarding-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/onboarding-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V11
- TS16 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/onboarding.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/onboarding.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V11
- TS21 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/store-information-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/store-information-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V11
- TS22 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/store-information.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/store-information.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V11
- TS23 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/tenant-security-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/tenant-security-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V04,V06
- TS24 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/tenant-security.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/tenant-security.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V04,V06
- X06 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=durable authority/admission/resource ledger; target=apps/api/src/modules/internal-ai/ai-execution.service.ts; change=durable authority/admission/resource ledger; dependencies=previous phase checkpoint + strict contracts; validation=V06,V07,V11,V12
- X13 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=revocation/draining/ABA/recovery suite; target=apps/api/tests/local-execution-lifecycle.test.cjs; change=revocation/draining/ABA/recovery suite; dependencies=previous phase checkpoint + strict contracts; validation=V06,V07,V11,V12

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. issue opaque capabilityhashและ immutable purpose/identity/digest/policyRevision/epoch/credential/deadlines; bind LINE jobหรือ current P member separately.
2. implement independent state dimensions/fenced claim/operation registration/release/control-after-revoke; runtime capacity1 queue4 permerchant1active+1queued.
3. normalize settings authorityเดิม; add monotonic revision/current policy checksทุก read/use/accept/send; coordinate settings/rules/activation/rotation writers.
4. operation authorization checkpoint independently checks question/AST/domain/caps; callback denialไม่ repair; testsก่อน data endpointsenable.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
K03 P security/settings/activation portable suites; proposed local-execution-lifecycle test; contract/DB race/fence/queue/shared-waiter suites
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: A/B merchant/member/channel/job fixtures; fake clocks; fake provider terminal/nonterminal; settings A→B→A; worker/restart/deletion cases.
Negative cases: valid service bearer with wrong execution/tenant/customer/member/channel; stolen request ID; changed fence; expired/cancelled/policy ABA; HTTP abort attempts slot release.
Applicable runtime groups: V02,V04 lifecycle,V06,V07,V11,V12,V13 control; live provider terminal still PENDING.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
all declared scope/ABA/admission/state negative cases pass offline+DB; no release without proof; old scopes never revive; all callbacks disabled until P4 passes. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
stop admission/data; revoke authority without deleting ownership; keep old compatible API disabled if unable to understand new state; controlled runtime recovery only. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P3. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P4

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P4 — Knowledge revision/snapshot, read-only SQL และ Backend evidence ledger.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P3 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
exact role/snapshot locking/decimal/completeness costs pending; original-source gate acceptance. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
คืนเฉพาะ owned eligible active dataพร้อม receiptและ fact semanticsที่ตรวจย้อนกลับได้

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- apps/ai-service/src/modules/qa/backend.ts
- apps/api/scripts/readonly-query.test.cjs
- apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts
- apps/api/src/modules/internal-ai/internal-ai.controller.ts
- apps/api/src/modules/internal-ai/internal-ai.module.ts
- apps/api/src/modules/internal-ai/internal-ai.service.ts
- apps/api/src/modules/internal-ai/readonly-query.compiler.ts
- apps/api/src/modules/internal-ai/readonly-query.service.ts
- docs/architecture/qa-system.md
- docs/architecture/repo-structure.md

KEEP / READ-ONLY PRESERVATION PATHS:
- all unaffected P platform/frontend/history/tests remain preserved

SOURCE CHANGE RESPONSIBILITIES:
- BE03 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/internal-ai/internal-ai.service.ts; symbol=exports/history/settings/sync; target=apps/api/src/modules/internal-ai/internal-ai.service.ts; change=เพิ่ม consistentauthorizedreads; dependencies=Prisma/settings/revision; validation=V06,V07,V09,V11
- BE04 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/internal-ai/internal-ai.controller.ts; symbol=InternalAiController; target=apps/api/src/modules/internal-ai/internal-ai.controller.ts; change=เพิ่ม version/snapshot/queryroutes; dependencies=Pguard/DTO/jobauthority; validation=V06,V08,V11,V12
- BE07 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/internal-ai/readonly-query.service.ts; symbol=ReadonlyQueryService.query/scopedRelations; target=apps/api/src/modules/internal-ai/readonly-query.service.ts; change=portscopedread-onlycore+authorizedfacts; dependencies=Prisma/compiler/trustedcontext; validation=V06,V08,V09,V12
- BE08 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/internal-ai/readonly-query.compiler.ts; symbol=compileReadonlyQuery/aggregateOutputName; target=apps/api/src/modules/internal-ai/readonly-query.compiler.ts; change=เพิ่ม module ที่ P ไม่มีโดยไม่เปลี่ยน grammar; dependencies=pgsql-ast-parser/Nestexception; validation=V08,V09
- BE11 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/internal-ai/internal-ai.module.ts; symbol=InternalAiModule; target=apps/api/src/modules/internal-ai/internal-ai.module.ts; change=registernewproviders; dependencies=PrismaModule/settings/query; validation=V01,V06,V08
- BE13 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/internal-ai/internal-ai.service.ts; symbol=exportKnowledgeVersion/Snapshot + legacyexports; target=apps/api/src/modules/internal-ai/internal-ai.service.ts; change=referencebehaviorport เข้าฐาน P พร้อม adaptationsBE03; dependencies=revision/Prisma/lifecycle; validation=V06,V07,V11
- BE14 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/internal-ai/internal-ai.controller.ts; symbol=knowledgeVersion/knowledgeSnapshot/query; target=apps/api/src/modules/internal-ai/internal-ai.controller.ts; change=reuseendpointpurpose ไม่ replacePcontroller; dependencies=queryDTO/guard/service; validation=V06,V08,V11
- AI29 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/qa/backend.ts; symbol=HttpKnowledgeBackend; target=apps/ai-service/src/modules/qa/backend.ts; change=scopedcallbackheaders/remaining budget/errors; dependencies=internalAPI/token/jobcontext; validation=V06,V11,V12
- TS46 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/scripts/readonly-query.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/scripts/readonly-query.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V06,V08,V09,V11
- S01 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts; symbol=ReadonlyQueryDto; target=apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts; change=reuse portable types/validation; no authority from legacy fields; dependencies=strict shared schemas + consumer adapters; validation=V01,V06,V08,V14

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. adapt P InternalAiService/controller/moduleด้วย selected M version/snapshot/query; preserve P ownership/history/settings/vector immutability; deny AI sync.
2. read revision+corpus RepeatableRead under shared authorization barriers; capsและ no partial trusted snapshot; current writable receipt-registration recheckก่อน return.
3. reuse M compiler unchanged dialect; policy AST gateทุก clause + NULL/reserved/currency/count/completeness companions/identity; bounded READ ONLY query.
4. produce original/normalized/row hashes+spans+source identity ledger; no model-created receipt; validate warm view useและ final fact refreshbudget.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
M readonly-query suite adapted auth/companions; P store/import/tenant DB preservation; proposed query/snapshot/ledger contract+DB concurrency V08/V09/V11
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: ACTIVE/DRAFT/archived/deleted A/B sources; many variants/NULL/zero/reservedNULL/mixed currency/>50/matching LIMIT20/offset; Thai/English whitespace/Unicode/overlap.
Negative cases: disabled price in predicate/aggregate/order; forged receipt/variant/merchant; stale view and policyABA; statement still running after timeout; normalized-only quote.
Applicable runtime groups: V03,V06–V11,V12 SQL; local runtime RAG PENDING.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
syntax/tenant/policy/domain/identity/complete facts validated; unknown never0/THB; no unqualified partial total; original-binding receipts verified; exact role read-only pass. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
disable new read routes; keep P data/history; invalidate process cache; retain ledger/draining ownership; don't remove migrations/grants automatically. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P4. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P5

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P5 — Local QA dependency migration, exact binding, finite presentation และ General Knowledge.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P4 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
actual models/digests/semantic held-out gates pending; no release for failed general negatives. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
primary M QA algorithmsทำงานบน new authorized callbacksโดยรักษา facts/quality boundaries

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- apps/ai-service/scripts/ai-behavior.test.cjs
- apps/ai-service/scripts/customer-renderer.test.cjs
- apps/ai-service/scripts/deadline-pipeline.test.cjs
- apps/ai-service/scripts/fallback-diagnostics.test.cjs
- apps/ai-service/scripts/local-policy-semantics.test.cjs
- apps/ai-service/scripts/merchant-policy.test.cjs
- apps/ai-service/scripts/qa-engine.test.cjs
- apps/ai-service/scripts/qa-grounding.test.cjs
- apps/ai-service/scripts/retrieval.test.cjs
- apps/ai-service/scripts/safety.test.cjs
- apps/ai-service/scripts/service-auth.test.cjs
- apps/ai-service/src/app.ts
- apps/ai-service/src/modules/chat-pipeline.ts
- apps/ai-service/src/modules/embeddings/index.ts
- apps/ai-service/src/modules/guardrails/index.ts
- apps/ai-service/src/modules/llm/ollama-client.ts
- apps/ai-service/src/modules/mcp/context.ts
- apps/ai-service/src/modules/mcp/schemas.ts
- apps/ai-service/src/modules/merchant-policy/index.ts
- apps/ai-service/src/modules/mock-ai-reply/index.ts
- apps/ai-service/src/modules/prompt-manager/index.ts
- apps/ai-service/src/modules/qa/customer-renderer.ts
- apps/ai-service/src/modules/qa/engine.ts
- apps/ai-service/src/modules/qa/fallback.ts
- apps/ai-service/src/modules/qa/general-knowledge.ts
- apps/ai-service/src/modules/qa/grounding.ts
- apps/ai-service/src/modules/qa/merchant-presentation.ts
- apps/ai-service/src/modules/rag/document-chunker.ts
- apps/ai-service/src/modules/rag/index.ts
- apps/ai-service/src/modules/rag/vector-document.builder.ts
- apps/ai-service/src/modules/retrieval/bm25.ts
- apps/ai-service/src/modules/retrieval/index.ts
- apps/api/src/modules/ai-integration/ai-response.validator.ts
- docs/architecture/qa-system.md
- docs/architecture/repo-structure.md
- docs/architecture/retrieval-index.md
- packages/shared/src/ai-evidence.ts
- packages/shared/src/ai-presentation.ts

KEEP / READ-ONLY PRESERVATION PATHS:
- apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts

SOURCE CHANGE RESPONSIBILITIES:
- BE09 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/ai-integration/ai-response.validator.ts; symbol=assertAiChatResponse; target=apps/api/src/modules/ai-integration/ai-response.validator.ts; change=validatecoherentreply/guards/actions; dependencies=contract/request context; validation=V05,V06,V09,V13,V14
- AI01 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/qa/engine.ts; symbol=QaEngine.prepare/retrieveOnly/answer; target=apps/ai-service/src/modules/qa/engine.ts; change=runtimecontextandcontrolseams; dependencies=Ollama/embeddings/backend/RAG/renderer; validation=V05,V06,V07,V09,V11,V12
- AI02 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/chat-pipeline.ts; symbol=ChatPipeline.chat/constructor; target=apps/ai-service/src/modules/chat-pipeline.ts; change=explicit local path/profile/decisionenvelope; dependencies=QaEngine/tools/façade; validation=V01,V05,V07,V14
- AI03 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/embeddings/index.ts; symbol=EmbeddingsService; target=apps/ai-service/src/modules/embeddings/index.ts; change=local-onlyIOandcancellation; dependencies=Ollama/BGE/fingerprint; validation=V05,V10,V11,V12
- AI04 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/llm/ollama-client.ts; symbol=OllamaClient.generateJson; target=apps/ai-service/src/modules/llm/ollama-client.ts; change=remaining budget/signal/shapevalidation; dependencies=Qwen/Ollama/fetch; validation=V05,V12,V15
- AI05 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/guardrails/index.ts; symbol=GuardrailService/containsSecret; target=apps/ai-service/src/modules/guardrails/index.ts; change=localconfigcleanup+safe output gatecooperation; dependencies=request/evidence/profile; validation=V05,V06,V07,V09
- AI06 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/rag/document-chunker.ts; symbol=chunkKnowledgeDocuments/deterministicUuid; target=apps/ai-service/src/modules/rag/document-chunker.ts + packages/shared/src/ai-evidence.ts; change=none; dependencies=crypto/text; validation=V10,V11
- AI07 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/rag/vector-document.builder.ts; symbol=buildProductKnowledgeDocument/KBbuilder; target=apps/ai-service/src/modules/rag/vector-document.builder.ts; change=no initial algorithm change; dependencies=activeexports/chunker; validation=V09,V10
- AI08 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/retrieval/index.ts; symbol=retrieveDocuments/RRF/corpusIndex; target=apps/ai-service/src/modules/retrieval/index.ts; change=none; dependencies=BM25/cosine/ICU; validation=V06,V10,V15
- AI09 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/retrieval/bm25.ts; symbol=tokenize/Bm25Index; target=apps/ai-service/src/modules/retrieval/bm25.ts; change=none; dependencies=Intl.Segmenter/Node; validation=V10
- AI10 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/mcp/context.ts; symbol=buildVectorDocumentsFromContext; target=apps/ai-service/src/modules/mcp/context.ts; change=noneforauthorizedsnapshot; dependencies=staticbuilders/chunker; validation=V06,V10,V11
- AI11 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/qa/grounding.ts; symbol=bindClaims/renderCatalogRow; target=apps/ai-service/src/modules/qa/grounding.ts + packages/shared/src/ai-evidence.ts; change=none; dependencies=evidence/claims; validation=V09,V10
- AI12 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/qa/customer-renderer.ts; symbol=renderCustomerRow/renderCustomerAnswer; target=apps/ai-service/src/modules/qa/customer-renderer.ts + packages/shared/src/ai-presentation.ts; change=boundedpresentationandcertaintyhandling; dependencies=bound claims/rows/profilepresentation; validation=V07,V09,V14
- AI13 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/qa/fallback.ts; symbol=permitsNameSearchFallback; target=apps/ai-service/src/modules/qa/fallback.ts; change=none; dependencies=pgsql-ast-parser; validation=V05,V08,V09
- AI30 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/rag/index.ts; symbol=RagService; target=apps/ai-service/src/modules/rag/index.ts; change=noneinitial; dependencies=retrievalcore; validation=V10,V15
- RM06 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/rag/index.ts; symbol=weightedRagService; target=apps/ai-service/src/modules/rag/index.ts; change=Mcoreasprimarycandidate; dependencies=legacyindex/fallback; validation=V05,V10,V15
- RM07 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/rag/vector-document.builder.ts; symbol=numericproductbuilder; target=apps/ai-service/src/modules/rag/vector-document.builder.ts; change=staticbuilder+live hydrate; dependencies=chunker/embedding; validation=V09,V10
- RM11 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/mock-ai-reply/index.ts; symbol=MockAiReplyService; target=apps/ai-service/src/modules/mock-ai-reply/index.ts; change=localfixed/verifiedfallbackbydecision; dependencies=legacyindex/façade; validation=V05,V07,V09
- RM12 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts; symbol=trustedcatalogfallback; target=apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts; change=retain pure deterministic legacy utility pending consumers; do not make it a primary QA fallback; dependencies=oldmockreply; validation=V09
- N03 ADD; CONCEPTUAL ไม่มี — proposed target; original=apps/ai-service/src/modules/qa/merchant-presentation.ts; symbol=profilepresentationpolicy; target=apps/ai-service/src/modules/qa/merchant-presentation.ts; change=boundedname/pronoun/tone/lengthbehavior; dependencies=bound claims/profile/validator; validation=V07,V09,V14
- TS01 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/scripts/ai-behavior.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/ai-behavior.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V05,V10
- TS02 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/scripts/deadline-pipeline.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/deadline-pipeline.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V12
- TS03 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/scripts/fallback-diagnostics.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/fallback-diagnostics.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V05,V09,V13
- TS04 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/scripts/merchant-policy.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/merchant-policy.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V07,V09
- TS05 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/scripts/service-auth.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/service-auth.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V06,V13
- TS37 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/ai-behavior.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/ai-behavior.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V05,V10
- TS38 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/customer-renderer.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/customer-renderer.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V07,V09
- TS39 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/qa-engine.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/qa-engine.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V05,V07,V09,V11,V12
- TS41 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/qa-grounding.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/qa-grounding.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V07,V09
- TS43 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/retrieval.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/retrieval.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V06,V10,V11
- TS44 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/safety.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/safety.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V05,V06,V07,V14
- RM16 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/prompt-manager/index.ts; symbol=PromptManager; target=apps/ai-service/src/modules/prompt-manager/index.ts; change=replace active prompt call graph only after local flow ready; dependencies=legacyindex/Geminiinput; validation=V05,V07,V09
- RM17 REPLACE; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/guardrails/index.ts; symbol=mock GuardrailService; target=apps/ai-service/src/modules/guardrails/index.ts; change=actual input/context/output gates; dependencies=legacyindex/mocktools; validation=V05,V07,V09
- AI33 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/ai-service/src/modules/merchant-policy/index.ts; symbol=merchantBehaviorInstruction/resolveMerchantFallback/applyMerchantOutputPolicy; target=apps/ai-service/src/modules/merchant-policy/index.ts; change=select portable policy behavior; no unsupported routing claims; dependencies=profile/QA presentation/decision; validation=V07,V09,V14
- TS47 REMOVE; P+M d936580c06f7af8ef27fc14da7c57a2edf5a28e7 + 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/ai-behavior.test.cjs; symbol=extractGeminiText-only test declarations; target=apps/ai-service/scripts/ai-behavior.test.cjs; change=retire extractor-only declarations after portable assertions preserved and local transport/error tests replace dependency; never delete the mixed suite; dependencies=removedGeminiClient/imports; validation=V01,V05,V10
- X02 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=reused chunk/bind/canonical pure verification; target=packages/shared/src/ai-evidence.ts; change=reused chunk/bind/canonical pure verification; dependencies=previous phase checkpoint + strict contracts; validation=V05,V07,V09,V10
- X03 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=finite deterministic presentation; target=packages/shared/src/ai-presentation.ts; change=finite deterministic presentation; dependencies=previous phase checkpoint + strict contracts; validation=V05,V07,V09,V10
- X07 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=separate authorized general class; target=apps/ai-service/src/modules/qa/general-knowledge.ts; change=separate authorized general class; dependencies=previous phase checkpoint + strict contracts; validation=V05,V07,V09,V10
- X12 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=operation/general/evidence adversarial cases; target=apps/ai-service/scripts/local-policy-semantics.test.cjs; change=operation/general/evidence adversarial cases; dependencies=previous phase checkpoint + strict contracts; validation=V05,V07,V09,V10

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. selectively port M closureใน §18; keep planner/selector/chunk/Thai/BM25/dense/RRF/rerank/constantsและ bounded repairs.
2. propagate scope/control outside model context; Planner→authorize_operation→route reads→receipt→selector→bind→requiredfact check→render→Backend re-render.
3. adapt BGE local-only identity/digest/normalization/batch3/cache, provider begin/terminal accounting, bounded shared builds; no stale vectors/cloud branch.
4. implement finite presenterและ structured clarification; separate pure-general projection/generator/validator; preserve fallbacksetting; migrate mixed P/M tests and cloud-only extractor declarationsตาม explicit expectationdelta.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
K04 AI test + M QA/render/grounding/retrieval/safety and preserved P deadline/policy/fallback tests; proposed local-policy-semantics; live V05/V09/V10/V12 after model prerequisites
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: original held-out gold, current-policy A/B data, original/normalized Thai-English quotes, adversarial mixed/paraphrase/disabledcap/history cases, fake+live local provider.
Negative cases: mislabeled operation, lost compound fact, wrong entity/currency/unit, span normalization, arbitrary style rewrite, general merchantfact or callback, failed QA→general upgrade.
Applicable runtime groups: V01,V05–V13,V15 baseline preservation; no customer LINE enable.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
algorithm identity fixtures pass; generation normal2/max4, generalmax1; full binding and settings assertions preserved; all declared semantic negatives pass; live pending explicitly blocks traffic. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
disable QA/general; preserve deterministic authenticated MCP tools where validated; never restore P cloud/legacy whole-chat fallback. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P5. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P6

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P6 — Authorized MCP protocol compatibility และ conditional Inline closure.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P5 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
external inventory/non-browser auth decision; Inline retirement requires closure evidence. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
คง 10 tools+2 static+3 templatesผ่าน P principal gatewayโดยไม่ expose tenant service bearer

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- apps/ai-service/src/app.ts
- apps/ai-service/src/modules/chat-pipeline.ts
- apps/ai-service/src/modules/confidence/index.ts
- apps/ai-service/src/modules/context-builder/index.ts
- apps/ai-service/src/modules/evaluation/index.ts
- apps/ai-service/src/modules/intent-classifier/index.ts
- apps/ai-service/src/modules/mcp/resources.ts
- apps/ai-service/src/modules/mcp/server.ts
- apps/ai-service/src/modules/mcp/tools.ts
- apps/ai-service/src/modules/memory/index.ts
- apps/ai-service/src/modules/mock-ai-reply/index.ts
- apps/ai-service/src/modules/retrieval/knowledge-index.ts
- apps/ai-service/src/modules/vector-store/index.ts
- apps/ai-service/src/types/ai-response.ts
- apps/api/src/modules/ai-integration/ai-integration.module.ts
- apps/api/src/modules/ai-integration/mcp-gateway.controller.ts
- apps/api/tests/local-mcp-security.test.cjs
- docs/architecture/mcp-phase-2.md
- docs/architecture/repo-structure.md

KEEP / READ-ONLY PRESERVATION PATHS:
- all unaffected P platform/frontend/history/tests remain preserved

SOURCE CHANGE RESPONSIBILITIES:
- AI14 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/mcp/server.ts; symbol=createMcpServer/handleMcpRequest; target=apps/ai-service/src/modules/mcp/server.ts; change=noneuntilPart5; dependencies=SDK/tools/resources; validation=V14
- AI15 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/mcp/tools.ts; symbol=McpToolRegistry; target=apps/ai-service/src/modules/mcp/tools.ts; change=local-onlyadaptifretained; dependencies=tools/embeddings/façade; validation=V01,V14
- AI16 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/mcp/resources.ts; symbol=readResource/templates; target=apps/ai-service/src/modules/mcp/resources.ts; change=noneuntildecision; dependencies=SDK/context/merchantScope; validation=V06,V14
- AI21 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/retrieval/knowledge-index.ts; symbol=KnowledgeIndex; target=apps/ai-service/src/modules/retrieval/knowledge-index.ts; change=retain compatibility re-export dependency from retrieval/index.ts; not a second primary QA cache; dependencies=retrievalexport; validation=V10,V11ifused
- AI22 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/intent-classifier/index.ts; symbol=IntentClassifier; target=apps/ai-service/src/modules/intent-classifier/index.ts; change=retainuntilMCPdecision; dependencies=registry; validation=V05,V14ifused
- AI23 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/memory/index.ts; symbol=MemoryService; target=apps/ai-service/src/modules/memory/index.ts; change=none; dependencies=tools; validation=V07
- AI24 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/confidence/index.ts; symbol=ConfidenceService; target=apps/ai-service/src/modules/confidence/index.ts; change=semanticsdecisionbeforeport; dependencies=intent/chunks/threshold; validation=V05,V07,V13
- AI31 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/evaluation/index.ts; symbol=EvaluationService; target=apps/ai-service/src/modules/evaluation/index.ts; change=none; dependencies=tools; validation=V05ifused
- AI32 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/context-builder/index.ts; symbol=ContextBuilder; target=apps/ai-service/src/modules/context-builder/index.ts; change=none; dependencies=tools; validation=V14ifused
- RM09 UNDECIDED; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/vector-store/index.ts; symbol=syncDocuments; target=apps/ai-service/src/modules/vector-store/index.ts; change=noneuntilstorage/inlinechoice; dependencies=ChatPipeline.inline; validation=V05,V06,V10
- RM10 UNDECIDED; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/chat-pipeline.ts; symbol=inlineblock/constructorfields; target=apps/ai-service/src/modules/chat-pipeline.ts; change=ifretiredadaptDIandroutes; dependencies=app.tools/façade/registry; validation=V01,V05,V14
- RM13 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/modules/mock-ai-reply/index.ts; symbol=MockAiReplyService; target=apps/ai-service/src/modules/mock-ai-reply/index.ts; change=noneuntildecision; dependencies=registry/inline; validation=V05,V14
- X08 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=session/membership SDK gateway; target=apps/api/src/modules/ai-integration/mcp-gateway.controller.ts; change=session/membership SDK gateway; dependencies=previous phase checkpoint + strict contracts; validation=V02,V06,V14
- X11 ADD; CONCEPTUAL ไม่มี — proposed target; original=ไม่มี; symbol=protocol/auth negative suite; target=apps/api/tests/local-mcp-security.test.cjs; change=protocol/auth negative suite; dependencies=previous phase checkpoint + strict contracts; validation=V02,V06,V14
- S02 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/types/ai-response.ts; symbol=AiResponse; target=apps/ai-service/src/types/ai-response.ts; change=reuse portable types/validation; no authority from legacy fields; dependencies=strict shared schemas + consumer adapters; validation=V01,V06,V08,V14
- S11 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/demo-safety.ps1; symbol=opt-in QA validation utility; target=apps/ai-service/scripts/demo-safety.ps1; change=adapt v1 scope/auth/deadline/fixture guards; preserve original cases; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. implement P session/membership/Origin gateway plus pertool/resource purpose scope; keep official SDK transport initialize/list/call/read/cancel.
2. adapt tools/resources to local dependencies, policy/domain/argument/source proof and peroperation admission; supplied eval contextไม่กลายเป็น customer evidence.
3. inventory and prove all Inline/VectorStore/façade consumers; retire only whole-chat branch if gatesครบ; keep deterministic mock/confidence/Memory=[]/evaluation capabilities.
4. capture client compatibility matrix; no non-browser external enable before approved mechanism; route/version decisionif required.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
proposed local-mcp-security suite + M tool/safety regressions; SDK initialize/list/call/read/cancel/reconnect/error for all 10+2+3; local embedding and network instrumentation
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: P browser session/member/Staff/expired/revoked principal, SDK controlled client, all 15 capability descriptors, cancellation/supplied-context adversarial fixtures.
Negative cases: anonymous/list bypass, service-token-only tenant request, foreign URI/args, stolen scope, revoked membership, cancel otherrequest, vector DB fallback.
Applicable runtime groups: V01,V02,V05–V07,V10–V14; G01/G03/G09 conditions.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
all capabilities retained/names/URIs/behavior documented; no unauthorized disclosure; zero cloud; conditional retirement proven; unknown consumers/auth keep affected release blocked. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
close gateway/direct AI access and keep validated local protocol implementation; restore compatible local facade only; no cloud or insecure legacy payload downgrade. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P6. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P7

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P7 — LINE H-A transaction, owned outbound reservation และ delivered history.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P5 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
Phase2.2 milestone; all writer lock order/crash/provider fixtures; actual live delivery evidence pending. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
คง signed P LINE lifecycleและ integrate QAโดยไม่ให้ human-owned ordinary replies/duplicates/uncertain resend

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- apps/api/scripts/ai-safety.test.cjs
- apps/api/src/modules/ai-integration/ai-decision-coordinator.ts
- apps/api/src/modules/ai-integration/ai-integration.module.ts
- apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts
- apps/api/src/modules/line-webhooks/line-webhooks.service.ts
- apps/api/src/modules/merchant-activation/merchant-activation.service.ts
- apps/api/src/modules/merchant-line/merchant-line.service.ts
- apps/api/tests/deadline-pipeline.test.cjs
- apps/api/tests/generation-diagnostics.test.cjs
- apps/api/tests/merchant-activation-db.test.cjs
- apps/api/tests/merchant-activation.test.cjs
- apps/api/tests/phase-b-db.test.cjs
- apps/api/tests/phase-b.test.cjs
- apps/api/tests/phase-cd-db.test.cjs
- apps/api/tests/phase-cd.test.cjs
- docs/architecture/merchant-ai-activation.md
- docs/architecture/repo-structure.md
- docs/deployment/final-line-rollout.md

KEEP / READ-ONLY PRESERVATION PATHS:
- all unaffected P platform/frontend/history/tests remain preserved

SOURCE CHANGE RESPONSIBILITIES:
- BE06 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/line-webhooks/line-webhooks.service.ts; symbol=respond/ownedJob/generationMetadata; target=apps/api/src/modules/line-webhooks/line-webhooks.service.ts; change=decision-reservationcooperation/localcodes; dependencies=channelruntime/epoch/decision; validation=V04,V06,V12,V13,V14
- BE10 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/src/modules/ai-integration/ai-safety.service.ts; symbol=isAiActive/record; target=apps/api/src/modules/ai-integration/ai-decision-coordinator.ts; change=portdecision persistenceinsidechosenboundary; dependencies=Prisma/conversation/audit/ticket; validation=V06,V14
- BE12 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/src/modules/ai-integration/ai-integration.module.ts; symbol=AiIntegrationModule; target=apps/api/src/modules/ai-integration/ai-integration.module.ts; change=targetedDIcomposition; dependencies=InternalAiModule/decision; validation=V01,V14
- N04 ADD; CONCEPTUAL ไม่มี — proposed target; original=apps/api/src/modules/ai-integration/ai-decision-coordinator.ts; symbol=decision-ticket-reservationcoordination; target=apps/api/src/modules/ai-integration/ai-decision-coordinator.ts; change=logical decision/owned notificationtransaction; dependencies=Pchannel/epoch/DB/Msafety; validation=V04,V06,V14
- TS07 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/deadline-pipeline.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/deadline-pipeline.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V12
- TS08 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/generation-diagnostics.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/generation-diagnostics.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V13
- TS10 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/merchant-activation-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/merchant-activation-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS11 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/merchant-activation.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/merchant-activation.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS17 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/phase-b-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/phase-b-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS18 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/phase-b.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/phase-b.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS19 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/phase-cd-db.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/phase-cd-db.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS20 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/phase-cd.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/tests/phase-cd.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V04,V06,V14
- TS45 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/scripts/ai-safety.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/api/scripts/ai-safety.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V06,V14

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. preserve P signature/channel proof/encryption/dedup/inbound/activation and create scoped execution from trusted persisted job.
2. validate response/evidence/current facts and H-A accepted decision+unique key+audit+ticket/state+exact reservation atomically under ordered locks.
3. authorize/send only matching reservation with current policyRevision/epoch/credential/deadline; narrow handover notification exception; 401 invalidates proof; unknown no retry.
4. persist bounded local diagnostics/delivery outcomes and delivered accepted decision history; trusted Backend safe failurewithin decision budget; no human console/resume expansion.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
K05 P phase-b/cd/activation/config/deadline/generation/feed suites + M safety adapted coordinator; DB race/crash every reservation/provider point; E2E fixture first, controlled live only in P8
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: signed A/B channels, duplicate events/decisions, existing ticket, pause/reactivate/rotation/policyedit/human takeover, controlled LINE provider 2xx/401/reject/unknown, crash injection.
Negative cases: M standalone safety transition before reservation, ordinary reply in HANDOVER/HUMAN, late result, wrong reservation, unknown delivery retry, old epoch/policy send.
Applicable runtime groups: V04,V06,V07,V09,V12–V14; live LINE still PENDING until P8.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
one logical decision/reservation; correct owned handover notice; inbound preserved; no unproven AI history; no delivery after revoked scope; DB crash matrix pass. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
pause/disable admission/send; preserve inbound/audit/tickets/reservations/unknown status; compatible local-only image; never retry unknown delivery or reset conversation automatically. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P7. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P8

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P8 — Local infrastructure integration, complete regression และ current measurement.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P6, P7 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
actual runtime/digests/isolation/exact role/LINE test authorization; thresholds not yet approved. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
พิสูจน์ combined systemด้วย current controlled evidenceรวม failureและ resource recovery

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- Dockerfile
- README.md
- apps/ai-service/scripts/qa-experiment.test.cjs
- apps/ai-service/scripts/qa-load.test.cjs
- apps/ai-service/src/experiments/qa/dataset.ts
- apps/ai-service/src/experiments/qa/grading.ts
- apps/ai-service/src/experiments/qa/load.ts
- apps/ai-service/src/experiments/qa/run.ts
- apps/ai-service/src/index.ts
- apps/api/tests/local-ai-compatibility.test.cjs
- docker-compose.yml
- docs/architecture/mcp-phase-2.md
- docs/architecture/merchant-ai-activation.md
- docs/architecture/qa-system.md
- docs/architecture/repo-structure.md
- docs/architecture/retrieval-index.md
- docs/deployment/final-line-rollout.md
- scripts/setup-local-models.ps1

KEEP / READ-ONLY PRESERVATION PATHS:
- apps/api/scripts/test-activation-db.cjs
- apps/api/scripts/test-phase-b-db.cjs
- apps/api/scripts/test-phase-cd-db.cjs
- apps/api/scripts/test-tenant-security-db.cjs
- apps/api/tests/helpers/latest-messages-fixture.cjs
- apps/web/tests/ai-context-interactions.cjs
- apps/web/tests/ai-context-ui.cjs
- apps/web/tests/dashboard-interactions.cjs
- apps/web/tests/dashboard-model.test.cjs
- apps/web/tests/dashboard-owner-ui.cjs
- apps/web/tests/latest-messages-api.test.cjs
- apps/web/tests/latest-messages-ui.cjs
- apps/web/tests/line-webhook-url.test.cjs
- apps/web/tests/merchant-activation-api.test.cjs
- apps/web/tests/merchant-line-api.test.cjs
- apps/web/tests/onboarding-ui.cjs
- apps/web/tests/responsive-ui.cjs
- docs/experiments/qa-validation-final-20261005.md

SOURCE CHANGE RESPONSIBILITIES:
- AI17 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/experiments/qa/dataset.ts; symbol=qaCases/gold; target=apps/ai-service/src/experiments/qa/dataset.ts; change=noneexistinggold; dependencies=fixtureidentities; validation=V15
- AI18 REUSE; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/experiments/qa/grading.ts; symbol=gradeAnswer/retrievalMetrics; target=apps/ai-service/src/experiments/qa/grading.ts; change=noneunlesscontractchangesrequireexplicitadapter; dependencies=QaAnswer/dataset; validation=V15
- AI19 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/experiments/qa/run.ts; symbol=main/captureCodeManifest; target=apps/ai-service/src/experiments/qa/run.ts; change=newauthorizedharness/provenance; dependencies=isolatedDB/localmodels/manifest; validation=V11,V15
- AI20 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/src/experiments/qa/load.ts; symbol=loadrunner/telemetry; target=apps/ai-service/src/experiments/qa/load.ts; change=authorizedboundedload+coldwarmclassification; dependencies=runutilities/models; validation=V12,V15
- IN06 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=scripts/setup-local-models.ps1; symbol=daemon/modelsetup; target=scripts/setup-local-models.ps1; change=localreadiness/configprovenance; dependencies=Ollama/Qwen/BGE; validation=V13,V15
- IN15 DEFERRED; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=docker-compose.yml; symbol=originallocalruntime configuration; target=docker-compose.yml; change=nooriginalconfigcopy; dependencies=Mhostmodels; validation=V13
- N07 ADD; CONCEPTUAL ไม่มี — proposed target; original=apps/api/tests/local-ai-compatibility.test.cjs; symbol=cross-systemregressionharness; target=apps/api/tests/local-ai-compatibility.test.cjs; change=controlledintegrationassertions; dependencies=authorizedlocalfixtures/contracts; validation=V02–V15
- TS25 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/ai-context-interactions.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/ai-context-interactions.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS26 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/ai-context-ui.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/ai-context-ui.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS27 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/dashboard-interactions.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/dashboard-interactions.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS28 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/dashboard-model.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/dashboard-model.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS29 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/dashboard-owner-ui.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/dashboard-owner-ui.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS30 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/latest-messages-api.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/latest-messages-api.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS31 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/latest-messages-ui.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/latest-messages-ui.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS32 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/line-webhook-url.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/line-webhook-url.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS33 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/merchant-activation-api.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/merchant-activation-api.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS34 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/merchant-line-api.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/merchant-line-api.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS35 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/onboarding-ui.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/onboarding-ui.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS36 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/web/tests/responsive-ui.cjs; symbol=static test declarations / assertions / fixtures; target=apps/web/tests/responsive-ui.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V02,V03,V04,V07
- TS40 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/qa-experiment.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/qa-experiment.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V12,V15
- TS42 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/qa-load.test.cjs; symbol=static test declarations / assertions / fixtures; target=apps/ai-service/scripts/qa-load.test.cjs; change=future fixture/import/assertion treatment; no execution now; dependencies=compiled module/contracts + test-specific DB/HTTP/browser fixtures; validation=V12,V15
- DC01 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=README.md; symbol=current setup/runtime claims; target=README.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC02 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/architecture/mcp-phase-2.md; symbol=MCP/AI architecture description; target=docs/architecture/mcp-phase-2.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC03 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/architecture/repo-structure.md; symbol=module/route structure; target=docs/architecture/repo-structure.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC04 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=docs/architecture/qa-system.md; symbol=QA algorithm/runtime documentation; target=docs/architecture/qa-system.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC05 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=docs/architecture/retrieval-index.md; symbol=RAM/revision/retrieval design; target=docs/architecture/retrieval-index.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC06 KEEP; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=docs/experiments/qa-validation-final-20261005.md; symbol=historical validation report; target=docs/experiments/qa-validation-final-20261005.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC07 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/deployment/final-line-rollout.md; symbol=LINE rollout/runbook; target=docs/deployment/final-line-rollout.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- DC08 ADAPT; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=docs/architecture/merchant-ai-activation.md; symbol=activation/readiness documentation; target=docs/architecture/merchant-ai-activation.md; change=future documentation accuracy; existing study reports never modified; dependencies=chosen source/config/contracts; historical metadata where applicable; validation=V01,V13,V15; source-to-doc review
- S06 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/scripts/test-activation-db.cjs; symbol=isolated DB regression runner; target=apps/api/scripts/test-activation-db.cjs; change=preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S07 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/scripts/test-phase-b-db.cjs; symbol=isolated DB regression runner; target=apps/api/scripts/test-phase-b-db.cjs; change=preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S08 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/scripts/test-phase-cd-db.cjs; symbol=isolated DB regression runner; target=apps/api/scripts/test-phase-cd-db.cjs; change=preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S09 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/scripts/test-tenant-security-db.cjs; symbol=isolated DB regression runner; target=apps/api/scripts/test-tenant-security-db.cjs; change=preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S10 KEEP; P d936580c06f7af8ef27fc14da7c57a2edf5a28e7; original=apps/api/tests/helpers/latest-messages-fixture.cjs; symbol=latest message fixture; target=apps/api/tests/helpers/latest-messages-fixture.cjs; change=preserve original utility; execute only validated isolated target; not proof of exact runtime grants by itself; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S12 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/qa-ai-http.cjs; symbol=opt-in QA validation utility; target=apps/ai-service/scripts/qa-ai-http.cjs; change=adapt v1 scope/auth/deadline/fixture guards; preserve original cases; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S13 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/ai-service/scripts/qa-seed.cjs; symbol=opt-in QA validation utility; target=apps/ai-service/scripts/qa-seed.cjs; change=adapt v1 scope/auth/deadline/fixture guards; preserve original cases; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15
- S14 ADAPT; M 604ffb6035f84efd9e74d935d5fab5b7f639c054; original=apps/api/scripts/qa-api-integration.cjs; symbol=opt-in QA validation utility; target=apps/api/scripts/qa-api-integration.cjs; change=adapt v1 scope/auth/deadline/fixture guards; preserve original cases; dependencies=compiled modules; disposable DB/local runtime if utility requires; validation=V03,V04,V06,V11–V15

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. finalize P private Docker/Compose/Ollama topology/readiness/startup/roles/log sanitization; no circular dependency/public internal ports.
2. run full migrated unit/contract/DB/local runtime/E2E V01–V15; network capture normal/error/fallback/MCP/rollback paths.
3. measure original M and rebuilt engine under equivalent fixtures/model/runtime/hardware/cold-warm/concurrency where possible; platform cloud compareuses offline deterministic fixtures.
4. record all failures/abstentions/queue/provider outstanding/drain/reset plus exact code/model/dataset manifest; draft operational thresholdsfor ownerapproval; preserve original gold.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
K01–K08 applicable commands + proposed integration/eval/load matrix; all V groups and rollback recovery exercises; no production DB
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: disposable complete P DB, local Qwen/BGE measured digest, isolated merchant fixtures/small-large corpus, controlled LINE accounts/provider, documented hardware/OS.
Negative cases: missing model/API/role grant, coldtimeout/churn/eviction/concurrentmerchants/provider restart/sustaineduncertainwork/cloudleak/rollbacknetwork.
Applicable runtime groups: V01–V15 all applicable runtime evidence; thresholds decision still pending.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
all deterministic and declared security/fact negatives pass; current measured reports complete/no fabricated thresholds; any failed mandatory gate blocks P9 release. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
safe-disabled or last validated local-only artifact; preserve additive DB/state; freeze admission until proof; uncertain outbound unchanged. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P8. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

### Standalone future prompt P9

```text
คุณคือ Codex ผู้รับผิดชอบ Chatto Rebuild P9 — Final acceptance, rollback drill และ owner release decision.
ทำเฉพาะ phase นี้ และ STOP หลัง checkpoint ห้ามเริ่ม phase ถัดไปเอง. นี่คือ future implementation prompt ไม่ใช่ permission ของ Part06 ที่สร้าง roadmap.

SOURCE BASELINES (exact):
P feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7
M feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054
ใช้ future integration/local-llm-rebuild ที่เริ่ม exact P; อย่า branch จาก dev/previous integration. ก่อน mutationตรวจ branch/HEAD/status/preserved work. P0สร้าง isolated worktreeได้เฉพาะ pathที่อนุญาตหลัง conflict checks; phase อื่นไม่เปลี่ยน source branches/history. ห้ามใช้ archived outputs/implementation เป็นฐาน.

APPROVED CONSTRAINTS:
A01 preserve complete P frontend/UI/UX; A02 P Backend/database/migration foundation; A03 M Backend QA primary; A04 no Gemini/OpenAI/cloud inference/embedding/fallback and local-only rollback; A05 Ollama qwen3.5:9b + bge-m3/1024 initial options; A06 existing RAM retrieval; A07 preserve MCP10 tools +2 static resources +3 templates; A08 every existing Merchant AI Setting; A09 NestJS tenant/member/data authority and no AI DB access; A10 Phase2 only; A11 retain original regression/gold/factual checks. PD01 separate authorized local General Knowledge, never missing-merchant fallback; PD02 conditional whole-chat Inline retirement after dependency/consumer closure, retain protocol capabilities; PD03 import DRAFT/ACTIVE-only AI, no publishing/auto-activation; PD04 original quotes/canonical facts/conditions unchanged, finite authored style only, no post-binding LLM rewrite/translation subsystem.

TECHNICAL BASELINE:
G01 strict chatto.local.v1 existing routes subject consumers; G02 durable AiExecution/opaque capability/unique logical decision; G03 P-controlled authenticated MCP gateway; G04 conservative policy/finite presentation/separate general; G05 explicit unknown/zero/currency/completeness; G06 H-A transaction/narrow outbound reservation; G07 absolute14/15/20s experimental budgets,1active/4queue,merchant1active+1queue,fenced draining; G08 durable revision/consistent snapshot/existing RAM; G09 Inline retirement conditional; G10 P local-only infra; G11 current measured validation and owner-approved thresholds (TBD until measured). These approvals do not certify runtime tests/migrations/models/consumers/credentials/performance.

MANDATORY PART06 AMENDMENTS:
Budget seam: adapt P RequestBudget.preprocessingMs fixed15s reserve to14s work deadline; direct reuse would leave prep0. Keep operationControl cleanup semantics, absolute remaining budgets and M model options; no timeout extension. Fresh original-source metadata must not be overwritten by old cache metadata when reusing embeddings.
AR01 four independent authorization/decision/resource/delivery dimensions in same AiExecution; AR02 structured operation+required-fact descriptor and independent Backend authorize_operation before route-specific disclosure; AR03 preserve original exported text/hash/spans alongside normalized chunk/hash and canonical row identity, no LLM reconstruction; AR04 session/member gateway and explicit external/non-browser blocker; AR05 general model context has no merchant corpus/history/custom rules and no data callback permissions; AR06 operation begin/terminal ledger,fence/runtime epoch, no release from HTTP abort/lease/disconnect and retain draining until real terminal proof or approved verified reset; AR07 monotonic Merchant.aiPolicyRevision+irreversible revoke prevents A-B-A; AR08 Planner→operation authorization→retrieval→receipts→selector/bind/render→Backend/H-A; READ ONLY SQL cannot take row locks/write ledger, separate current rechecked receipt registration; shared ESM/CJS runtime exports must work. Amendments require owner review before dependent coding.
อ่าน AGENTS.md และ docs/rebuild-study/01..06 ทั้งชุดโดยรักษา historical reports read-only. Resolve exact source factsจาก pinned blobs/path/symbolใน Part06 evidence register ไม่สมมติว่า devเท่ากับ Pในอนาคต.

PREVIOUS CHECKPOINTS / CONDITIONAL GATES:
ต้องมี accepted P8 checkpoints พร้อม full commit/evidence; runtime pendingต้อง explicitและ dependent live functionality disabled.
owner approves measured thresholds, operational/recovery/consumer/retention decisions; no pending mandatory V gate. ต้องมี actual explicit authorization สำหรับ phase นี้; previous completionไม่ authorizephaseใหม่. Product Phase2.2/2.3/2.4 constraintsยังมีผล.

OBJECTIVE / SCOPE:
ตรวจ traceability/evidence/rollback readinessและให้ ownerตัดสินใจ releaseจาก concrete reviewable result

EXACT PERMITTED TARGET SOURCE PATHS (only listed edits, in isolated workspace):
- ไม่มี source edits; evidence/acceptance reviewและ authorized isolated rollback drillเท่านั้น

KEEP / READ-ONLY PRESERVATION PATHS:
- all unaffected P platform/frontend/history/tests remain preserved

SOURCE CHANGE RESPONSIBILITIES:
- audit complete Part06 work register/traceability and all accepted prior checkpoints

PROHIBITED PATHS / ACTIONS:
AGENTS.md; docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md; 02_MCP_SOURCE_ANALYSIS.md; 03_COMPATIBILITY_ANALYSIS.md; 04_IMPACT_ANALYSIS.md; 05_TARGET_ARCHITECTURE.md; 06_IMPLEMENTATION_ROADMAP.md; all apps/web source/assets except an explicitly allowed existing manifest (KEEP here); all original historical migration files; unrelated auth/platform/scaffold/commerce features; source branch refs/history. No wholesale M backend/schema/LINE/lock transfer; no production DB/services/credential exposure; no cloud AI at any stage/rollback. No reset/stash/clean/destructive default recovery; no automatic commit of unrelated files/push/merge/deploy.
Tests may generate disposable dist/browser/log/evaluation evidence artifacts only inside approved isolated validation workspace; never count them as planned application source or write outside authorization. No helper infrastructure/prewarming/new persistence/translation/service scope. Docs for structure changes must be updated in same phase via allowed docs paths.

DEPENDENCY-ORDERED TASKS:
1. audit all 211 impacts/C/B/R/D/G/V/AR/A/PD/E mappings and final source provenance.
2. check original platform behavior, no cloud paths/DB access from AI, settings/General/MCP/LINE/capacity claims against current evidence.
3. perform approved local-only rollback/restore/recovery drill including preserved draining/unknown delivery; threshold acceptance compared with P8 actual metrics.
4. prepare signed acceptance checklist/residual limitations/runbook/checkpoint; stop for owner release decision with fully reviewable artifact; do not deploy automatically.
Intermediate builds must either expose authorized validated local-only execution or keep customer AI disabled. No temporary cloud path. Any file deletion needs verified closed consumers; a REMOVE responsibility in adapted file never authorizes whole-file deletion.

REQUIRED TESTS / COMMAND TRUTH:
evidence audit + targeted retest required by changed dependencies; rollback drill; no invented generic test:release command
Use source manifests/scripts verified in Part06 §11. test:auth is stale (missing file) and must not be claimed runnable/coverage. Proposed new tests are not existing scripts. No broad DB suite import until disposable target/env opt-in verified. Existing P policy suite requires API compiled defaults; exact grants must be tested with whitelist not GRANT ALL runner.
Fixtures/environment: immutable candidate artifacts/digests/evidence bundle; representative preserved data and recovery drill environment.
Negative cases: missing evidence/pending threshold/insecure consumer/failed semantic negative/unreleased zombie/unknown outcome treated delivered.
Applicable runtime groups: V01–V15 final disposition + G01–G11; roadmap completion alone never acceptance.
Read complete V gate scenarios in Part06 §25; preserve original test expectations/gold, allow only explicit documented TD01–TD09 deltas. Record actual command, exit/result and every failure; no assertion weakening. Runtime gate not run must be PENDING and live traffic disabled.

ACCEPTANCE CRITERIA:
§31 all conditions evidenced and owner decisions explicit; no mandatory failure waived silently; release approved only by owner. Code compilation alone is insufficient. Security/tenant/data negative scenarios must all pass; semantic negative failure blocks release pending tighter owner-approved design. Quality/performance thresholds remain TBD until actual P8 measurements and owner decision.

ROLLBACK:
remain safe-disabled if any condition fails; beyond schema/protocol/state compatibility boundary use separately approved recovery; no auto destructive DB or Git rollback. Always retain additive DB structures, inbound/audit/tickets/reservations/owned or draining executions; no unknown-delivery retry or cloud restoration. Beyond persisted new lifecycle/schema compatibility boundary require separately approved recovery.

REQUIRED EVIDENCE / OWNER CHECKPOINT:
Provide full candidate commit/working diff, exact pinned source blob provenance, changed paths/work IDs, contract/schema/export/migration/grant deltas, command results and fixtures/model/runtime manifests, every applicable V result/pending reason, no-cloud evidence, residual risks, tested rollback compatibility and next-phase preconditions. Future checkpoint commit only in integration workspace with explicit reviewed path staging; record real resulting hash, never invent it. Follow session authorization for commits and never push/deploy automatically.

FINAL REPORT:
ภาษาไทย: objective/result; exact files and reasons; preserved tests/gold and any approved expectation deltas; actual versus proposed/unrun commands; gate evidence/pending blockers; rollback/state preservation; current Git status; whether this phase is offline complete/runtime pending or runtime accepted; owner decisions needed. Do not claim production ready because roadmap or phase compiles.

STOP CONDITION:
Stop immediately after P9. Do not start any next phase. Unexpected dependency, architecture contradiction, failed security invariant, needed source outside allowlist or scope expansion requires a documented blocker and owner review before affected work. Complete independent safe in-scope work only; never infer missing approval/evidence.
```

## 31. Final Release Acceptance Criteria

Productionacceptanceต้องมีactual evidenceครบตามตารางท้ายsectionนี้และowner acceptanceที่ระบุexplicit. No mandatory gatefail/pending; noimplicitwaiver. Roadmapcompleteหมายถึงplanningdeliverableเท่านั้น ไม่certifyintegratedproductionready

Requiredcandidate: completePfrontend/UI/UXและexistingliveplatformfunctionalityยัง operational; Pdatabasehistory/integrity/tenant ownershippreserved; BackendQAprimary; actualQwen3.5:9b+BGE-M3localพร้อมdigest/config; MCP10+2+3authorizedcapabilitiesครบ; Gemini generation0/Gemini embedding0/OpenAI inference0/cloud fallback0/cloud AI network requests0ในdeclaredpaths; AI/Ollamaไม่มีdirectDBaccess

Tenant/policy/evidence: service+scope+currentmember/channel/jobauthority; MerchantSettings ทุก actual setting; disabledcapnegatives/Generalboundarysemanticsผ่าน; correctSQL/RAG/unknown/zero/currency/completeness/variant/conditionbinding; original source quotes/canonical factsunchanged; nofreeLLMrewrite/translation; cachecurrent permissions; nopolA-B-Arevival

Operations: safehumanhandover/H-A/ownedLINEdelivery/dedup; no ordinary AI reply in human-owned conversation; noautomaticunknown resend; boundedactivequeue/provider/SQL/sharedresources; actualcancel/drain/resetproof; truthfuldiagnostics/readiness/startup; current measured quality/performance/coverage/failure/latency/throughput/RAM/VRAM; ownerapprovedthresholds; validatedlocal-onlyrollback/restore/recovery/retention. AllrequiredG/V/ARconditionsต้องclosedwithevidenceหรือapprovedout-of-scopeclassificationที่ไม่ลดA/PD

Finalreleaseownerตรวจevidencebundleและresidualsemanticlimitsไม่ใช้source compileเป็นproof. Deployment/push/mergeไม่ถูกauthorizeจากPart06หรือP9evidenceauditอัตโนมัติ


| Release condition | Gates / evidence owner | Required observation |
|---|---|---|
| Platform preserved | A01–A02/A08/A10; V01–V04,V07; P8/P9 | existing frontend/live behavior/database history/FKs/proofs/data unchanged except approved additive/internal seams |
| Primary local engine | A03–A06; V05,V10,V13,V15 | QA primary, actual Qwen/BGE model digest+1024/local runtime; MCP mock not primary |
| Zero cloud | A04; V01,V13,V15 | generation/embedding/fallback/AI cloud network all zero across declared normal/error/MCP/rollback matrix |
| Authority/isolation | A09; V02,V06,V11 | no AI direct DB; scoped current tenant/member/job/capability; ABA/owner/fence negatives pass |
| Settings/facts/general | A08/PD01/PD04; V05,V07–V10 | all actual settings; no missing merchant facts via general; original/canonical binding, NULL/currency/complete scope correct |
| MCP compatibility | A07/PD02; V02,V06,V14 | all10tools/2static/3templates, authenticated initialize/list/call/read/cancel; consumer/principal decisions closed |
| LINE/H-A | G06/PD04; V04,V12,V14 | safe handover/unique logical decision/narrow reservation/current send/401/unknown no retry/history proof |
| Resources/recovery | AR01/AR06/G07; V11,V12,V15 | bounded admission+outstanding work, real terminal proof/drain/restart/reset/delete guards and operational recovery validated |
| Current quality/performance | G11/A11; V15 | complete metrics incl failures/abstentions/current comparator; thresholds owner approved, not historical benchmark |
| Release/rollback | G10–G11; all V; P9 | all mandatory evidence passed; local-only rollback+restore drilled; unresolved blocker none; owner explicit release approval |

## 32. Compatibility, Impact and Decision Traceability

A01–A11→phases§3; PD01–PD04→phases§4; AR01–AR08→specification/validation§6; all211impacts→workrows§23; R/B→§27; V01–V15→§25; G01–G11→dispositions§5; E01–E42→§34. Tablesท้ายsectionนี้แสดงC01–C32→tasks/phases/validationและD01–D17historical/currentdispositions. ไม่มีIDหายหรือใช้rangeเป็นข้ออ้างแทนrow mapping

Treatmentของsamefileหลายresponsibilitiesresolveใน§23; Part04countsไม่เท่ากับchangedfiles. Part05historicalADRstatusesไม่แก้; packageapprovalในPart06ปรับcurrent directionโดยคงconditionalblocksตาม§5/§33. Majororiginalsourceclaimsใช้P/M+fullcommit+path/symbol/linerangeจาก§34; targetmechanismsติดPROPOSED/CONDITIONALแม้Gdirectionapproved


### C01–C32 complete task crosswalk

| Finding | Current implementation treatment | Exact work / dependency phases | Validation |
|---|---|---|---|
| C01 | P Google/LINE session authority คงเดิม; M mock authไม่port; AR01–AR08 amendments supersede illustrative Part05 control details | PT07,PT08,PT09,PT10,PT11,PT12,IN20; P0, P3; §23 work IDs same as impact IDs | V02,V06 |
| C02 | P complete Web/merchant/onboarding คง; live/scaffoldแยก; AR01–AR08 amendments supersede illustrative Part05 control details | PT01,PT02,PT03,PT12,PT15,PT18,PT20,PT26; P0; §23 work IDs same as impact IDs | V02–V04,V07 |
| C03 | strict route extension+required backend_retrieval; one QA primary; AR01–AR08 amendments supersede illustrative Part05 control details | BE01,BE02,AI01,AI02,AI25,AI28; P1, P3, P5; §23 work IDs same as impact IDs | V01,V05 |
| C04 | absolute20s baseline + propagatedremaining/draining; AR01–AR08 amendments supersede illustrative Part05 control details | BE01,AI01,AI03,AI04,AI29,IN17,N05; P3, P4, P5; §23 work IDs same as impact IDs | V12,V15 |
| C05 | full normalized profile + policy/data/history/output gates; AR01–AR08 amendments supersede illustrative Part05 control details | PT24,PT26,PT41,BE03,BE04,BE05,AI01,AI12,AI28,N01,N02,N03; P0, P1, P3, P4, P5; §23 work IDs same as impact IDs | V06–V07,V09 |
| C06 | additive revision/execution persistence ไม่copyM schema; AR01–AR08 amendments supersede illustrative Part05 control details | DB01,DB02,BE03,AI01,N06,IN05; P2, P4, P5; §23 work IDs same as impact IDs | V03,V11 |
| C07 | P scoped callbacks + M version/snapshot/query behavior; AR01–AR08 amendments supersede illustrative Part05 control details | BE03,BE04,BE11,BE13,BE14,AI29; P4; §23 work IDs same as impact IDs | V06,V11 |
| C08 | reuse M compiler + P authority/policy wrapper; AR01–AR08 amendments supersede illustrative Part05 control details | BE07,BE08,BE11,IN08,AI13; P1, P4, P5; §23 work IDs same as impact IDs | V06,V08 |
| C09 | preserve nullable facts/canonical identity/DDL columns; AR01–AR08 amendments supersede illustrative Part05 control details | DB01,DB03,BE07,BE08,AI12; P2, P4, P5; §23 work IDs same as impact IDs | V08–V09 |
| C10 | keep P migrations/composite/channel/activation constraints; AR01–AR08 amendments supersede illustrative Part05 control details | DB01,DB02,DB03,DB04,DB05,DB06,IN23; P2; §23 work IDs same as impact IDs | V02–V04,V11 |
| C11 | P vector source/owner invariants keep; runtime sync denied; AR01–AR08 amendments supersede illustrative Part05 control details | DB03,DB04,BE03,BE10; P2, P4, P7; §23 work IDs same as impact IDs | V06,V11 |
| C12 | no M global ID upsert or legacy Gemini vector fallback; AR01–AR08 amendments supersede illustrative Part05 control details | BE03,DB03,RM08,RM09; P1, P2, P4, P6; §23 work IDs same as impact IDs | V06,V10 |
| C13 | Qwen/Ollama local-only façade closure; no cloud selector; AR01–AR08 amendments supersede illustrative Part05 control details | AI03,RM04,IN06; P1, P5, P8; §23 work IDs same as impact IDs | V01,V05,V13 |
| C14 | BGE1024 exact identity; exclude Gemini768; AR01–AR08 amendments supersede illustrative Part05 control details | AI06,AI07,AI10,RM07; P5; §23 work IDs same as impact IDs | V10 |
| C15 | price/stock live SQL with explicit unknown/completeness; AR01–AR08 amendments supersede illustrative Part05 control details | BE02,BE03,BE07,AI12,AI27,RM15; P1, P4, P5; §23 work IDs same as impact IDs | V09 |
| C16 | DRAFT import retained/ACTIVE-only AI/fixtures; coverage limitation; AR01–AR08 amendments supersede illustrative Part05 control details | PT20,PT22,BE03,AI07; P0, P4, P5; §23 work IDs same as impact IDs | V03,V09 |
| C17 | Store informationยังไม่autoKB; no publishing/ingestionfeature; AR01–AR08 amendments supersede illustrative Part05 control details | PT18,PT13,BE03,AI07; P0, P4, P5; §23 work IDs same as impact IDs | V03,V09 |
| C18 | RAM/revision/embedding/policy view/current receipts; AR01–AR08 amendments supersede illustrative Part05 control details | AI01,AI03,AI06,AI08,AI09,AI10,AI21; P5, P6; §23 work IDs same as impact IDs | V06,V10–V12 |
| C19 | binary QA acceptance≠MCP heuristic≠probability; AR01–AR08 amendments supersede illustrative Part05 control details | AI01,AI02,AI24,BE02,BE09; P1, P5, P6; §23 work IDs same as impact IDs | V05,V13–V15 |
| C20 | Backend deep evidence/required-fact validation + coordinateddecision; AR01–AR08 amendments supersede illustrative Part05 control details | BE09,BE10,AI25,AI28,N04; P1, P5, P7; §23 work IDs same as impact IDs | V09,V14 |
| C21 | H-A atomic ticket/state/owned notice reservation; AR01–AR08 amendments supersede illustrative Part05 control details | BE06,BE10,N04,PT32; P3, P7; §23 work IDs same as impact IDs | V04,V14 |
| C22 | P per-channel proof/signature/keyring preserved; no global LINE env; AR01–AR08 amendments supersede illustrative Part05 control details | PT27,PT28,PT29,PT30,PT31,PT35,IN02,IN15; P0, P1, P3, P8; §23 work IDs same as impact IDs | V04,V14 |
| C23 | narrow matching-notice send; ordinary human-owned reply suppressed; AR01–AR08 amendments supersede illustrative Part05 control details | BE06,BE10,N04,PT35; P3, P7; §23 work IDs same as impact IDs | V04,V12,V14 |
| C24 | history uses delivered proof; durable clarification + safe metadata; AR01–AR08 amendments supersede illustrative Part05 control details | BE03,BE06,AI01,AI12; P4, P5, P7; §23 work IDs same as impact IDs | V07,V09,V14 |
| C25 | local generation/decision/delivery diagnostics preserve privacy; AR01–AR08 amendments supersede illustrative Part05 control details | BE06,BE02,AI02,RM14,IN09; P1, P5, P7; §23 work IDs same as impact IDs | V13 |
| C26 | service+durable execution/purpose/current membership gateway; AR01–AR08 amendments supersede illustrative Part05 control details | IN18,IN19,IN20,IN21,IN22,AI25,AI29,N01; P1, P3, P4; §23 work IDs same as impact IDs | V02,V06,V14 |
| C27 | exact runtime grants + invoker revision triggers/new lifecycle writes; AR01–AR08 amendments supersede illustrative Part05 control details | IN05,DB01,DB02,BE10,IN23; P2, P7; §23 work IDs same as impact IDs | V03,V11,V14 |
| C28 | P Node/dependencies/private deployment union; no wholesalelockreplace; AR01–AR08 amendments supersede illustrative Part05 control details | IN01,IN02,IN07,IN08,IN10,IN11,IN12,IN14,IN16; P1; §23 work IDs same as impact IDs | V01,V13 |
| C29 | cloud off/removeclosure/zero-cloudgate/localrollback; AR01–AR08 amendments supersede illustrative Part05 control details | RM01,RM02,RM03,RM04,RM05,RM14,AI03,IN03,IN04,IN09; P1, P5; §23 work IDs same as impact IDs | V01,V05,V13 |
| C30 | retain tests/gold; controlled current evaluation includes abstention; AR01–AR08 amendments supersede illustrative Part05 control details | TS01,TS47,N07,AI17,AI18,AI19,AI20; P5, P8; §23 work IDs same as impact IDs | V01–V15 |
| C31 | liveness/readiness/activation distinct; bounded model availability; AR01–AR08 amendments supersede illustrative Part05 control details | PT33,AI26,IN02,IN06,N05; P0, P1, P3, P8; §23 work IDs same as impact IDs | V12–V13,V15 |
| C32 | MCP SDK10tools/5resources retained; inlinechat retirement conditional; AR01–AR08 amendments supersede illustrative Part05 control details | AI02,AI14,AI15,AI16,RM05,RM10,IN14; P1, P5, P6; §23 work IDs same as impact IDs | V14 |

### D01–D17 current decision disposition

| ADR / title | Historical Part05 status (unchanged) | Approved basis | Part06 current disposition | Phase / gate |
|---|---|---|---|---|
| D01 Strict contract บน existing route | PROPOSED | G01 | APPROVED TECHNICAL BASELINE; route deployment CONDITIONAL on consumers/version choice | P1,P6; V01,V05,V06,V14 |
| D02 P authority + selected M cores | PROPOSED | A01–A03,A09/G02,G10 | APPROVED direction P authority + selected M cores; exact split proposed | P0–P8; V01–V14 |
| D03 หนึ่ง normalized profile และ conservative gates | PROPOSED | G04 | APPROVED conservative normalized policy; AR02/AR07 hardening PROPOSED; semantics runtime pending | P3–P6; V05–V07,V09,V11 |
| D04 Durable live scope + opaque execution capability | PROPOSED | G02 | APPROVED opaque durable execution; amended lifecycle/control schema PROPOSED; principal conditional | P2–P3,P6; V02,V06,V11,V12 |
| D05 Additive revision/execution/decision persistence | PROPOSED | G02/G08 | APPROVED additive two-model direction; AR schema/grants/retention review and applied runtime pending | P2–P3; V03,V06,V11,V14 |
| D06 Durable revision + consistent bounded snapshot | PROPOSED | G08 | APPROVED durable revision+consistent snapshot; read-only barrier amendment proposed | P2,P4; V03,V06,V11 |
| D07 Existing local RAM index | PROPOSED | A05–A06/G08 | APPROVED RAM first; persistence/prewarming DEFERRED unless measured+approved | P5,P8; V06,V10–V12,V15 |
| D08 Explicit unknown/currency/count/completeness semantics | PROPOSED | G05 | APPROVED unknown/currency/completeness; exact companion implementation proposed/quality unverified | P4–P5; V08–V09,V15 |
| D09 QA acceptance แยกจาก MCP heuristic confidence | PROPOSED | A11/G04/G11 | PROPOSED exact binary envelope aligned with truthful acceptance; not calibrated probability; consumer compatibility conditional | P1,P5–P8; V05,V09,V13–V15 |
| D10 Preserve evidence binding + finite presentation | PROPOSED | PD04/G04 | APPROVED finite presentation/original evidence; original-span amendments proposed; semantic cases pending | P4–P5; V07,V09–V10 |
| D11 H-A coordinated decision + owned notification | PROPOSED | G06 | APPROVED H-A and narrow reservation; runtime lock/crash/provider gates PENDING | P7; V04,V06,V12,V14 |
| D12 Absolute budgets + bounded lifecycle capacity | PROPOSED | G07 | APPROVED absolute budgets/bounded ownership direction and experimental baseline; no production SLA; terminal proof pending | P3,P5,P8; V12,V15 |
| D13 Cloud off first, remove dependency closure | PROPOSED | A04/G10 | APPROVED cloud-off-first/local-only closure; actual network evidence pending | P0–P1,P5–P9; V01,V13 |
| D14 Retire whole-chat inline หลัง consumer closure | CONDITIONAL | PD02/G09 | CONDITIONAL whole-chat Inline retirement only after consumer+dependency closure; capabilities retained | P0,P6; V14 |
| D15 Keep MCP SDK; authorized Backend gateway | CONDITIONAL | A07/G03 | APPROVED gateway/SDK direction; CONDITIONAL non-browser principal/client design | P6; V02,V06,V14 |
| D16 Preserve Phase2 limitations / no product expansion | APPROVED | A10/PD03 | APPROVED scope preservation; existing scaffold not expanded | P0–P9; scope review,V03 |
| D17 P deployment foundation + future acceptance gates | CONDITIONAL | G10/G11 | APPROVED P local-only foundation/current validation requirement; CONDITIONAL runtime evidence+owner thresholds | P1,P8–P9; V01–V15 |

### AR closure traceability

| Review | Resolution | Phases | Validation | Remaining block |
|---|---|---|---|---|
| AR01 | four state dimensions / same AiExecution | P1–P3,P7 | V06,V11,V12,V14 | owner amendment/transition+restart runtime proof |
| AR02 | structured plan+required facts+Backend independent authorization | P1,P3–P6 | V05–V09,V14 | semantic negative cases |
| AR03 | original/normalized/row identity and exact span gates | P1,P4–P5 | V09,V10,V15 | coverage/current original-source validation |
| AR04 | complete inventory and P gateway/session/non-browser conditional | P0,P1,P6 | V02,V06,V14 | external evidence/credential choice |
| AR05 | general has no merchant permissions/context; semantic boundary release gate | P3,P5,P8 | V05,V07,V09,V15 | all declared semantic negatives must pass |
| AR06 | fenced operation ledger/terminal proof/draining/reset | P1–P3,P5,P8 | V11,V12,V15 | actual provider/DB/reset proof |
| AR07 | monotonic Merchant policy revision + irreversible revoke | P2–P7 | V07,V11,V12,V14 | writer closure/ABA DB races |
| AR08 | unified ordering/read-only receipt seam/deadline/H-A/package amendments | P1–P8 | V01,V06,V08,V11,V12,V14 | amendment review/combined contract+runtime proof |

## 33. Remaining Owner Decisions and Conditional Blockers

| Decision / blocker | Exact input / approval needed | Affected checkpoint / safe state |
|---|---|---|
| O01 AR hardening amendments | accept four state dimensions/operationdescriptor/originalsourcebinding/policyrevision/schema+writer/read-onlybarrier/terminal-proof designตาม§6; detailedDDLreview | ก่อนP2/P3codingที่พึ่งamendments; noimplementationในPart06 |
| O02 Consumer closure / route compatibility | namedownerattestation+allREST/MCP/scriptclientinventory; ifincompatibleexternalcoexistจำเป็น approveexplicitversionedroute/migrationplan | G01/G09/P6deployment; strict missing/legacyreject/no Inline fallback |
| O03 Non-browser MCP principal | chooseactualuser/delegationcredential mechanism,issuer/storage/audience/lifetime/revocation/rotation/SDKcompatibility; ไม่อนุมาน“ไม่มีexternalclient” | G03/nonbrowserMCPfullreleaseblocked; browserPsessionlaneใช้ได้เมื่อvalidated |
| O04 Recovery / retention | approveexactOllamaruntime-resetoperatorauthority,terminalproofaudits,retentionduration/sensitiveledgerminimization/deletionguardcleanup; noactiveownershipdeletion | G02/G07/P3/P8; uncertaintykeepsruntimeunavailable |
| O05 Runtime / isolated environment | provideapproveddisposableDB/maintenance/runtimeidentities/model tag+digest/version/hardware/topology/testLINEenvironment; no realsecretsinreports | DB/livegatesP2–P8; no productiondatabase/serviceaccess |
| O06 Operational thresholds | afterP8actual measurements approvequality/coverage/unsupportedclaims/performance/concurrency/drain/recoverybudgetsandcomparatordeltas | G11/P9release; thresholdsTBD |
| O07 Legacy integrity / optional hardening | reviewactuallegacyduplicates/NOTVALID/FK/SetNullimpactandbackfillorretentionchoice; optionalnewconstraintsnotrequiredtorewriteschema | P2migrationacceptance; preservehistoricalrowsuntilreview |
| O08 Future milestone and phase authorization | confirmPhase2.2/2.3/2.4scopeapplicableandexplicitcurrentphase prompt/checkpoint evidence; eachphasestops | liveLINE/RAGfuturework; noautomaticnextphase |

G05unknown/zero/currencydirection,A/PDrequirementsและGpreferredtechnicaldirectionsได้รับapprovalแล้ว ไม่ถามซ้ำ. Newdomaincaseที่ยังไม่มีsemanticsให้recordexact case/claim/evidenceแล้วownerresolve ไม่inventTHB/zero/FX/defaultเพื่อincreasecoverage. Optionalprewarming/persistentembeddings/translation/publishing/humanconsole/commerceยังDEFERREDหรือprohibitedตามscope ไม่ใช้เป็นworkaroundของfailedgate

Ownerapprovalต้องเป็นactual record ไม่เติมวันที่/ชื่อ/ผลอนุมัติเอง. Currentdocumentprovidesproposalsandfuturegates ไม่มีruntime approvalหรือproduction certification

## 34. Source Evidence Register

P = feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7; M = feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054. ทุกrowresolvefullbranch/commitนี้รวมtableที่ย่อP/M. OriginalrangesตามpinnedGitblobs; targetchangesเป็นPROPOSEDไม่อ้างว่าsourceมีแล้ว. E41historicalartifactsไม่ใช่implementationfoundation; E42staticdeclarationsไม่ใช่executedpasses

Full-file referenceinspectionรวมreports01–05/appendices/schemas/diagrams/decisions/evidence. Cross-check originalpathsof211impactsทั้งหมดexist; originalsourcefilesอ่านด้วยread-onlyGitโดยไม่เปลี่ยนbranch/ref. Evidencepath/symbol/rangeregisterท้ายsectionนี้คงE01–E42และเพิ่มE43modulecompatibility/E44utilities; sourceblobidentities/hashesเสริมสำหรับcriticalbaseline. Noexternal/privatecredentialreads


### Reference report hashes

| Report | Complete read lines (split including final newline) | SHA-256 |
|---|---:|---|
| 01_MULTI_TENANT_SOURCE_ANALYSIS.md | 2739 | DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE |
| 02_MCP_SOURCE_ANALYSIS.md | 3650 | B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160 |
| 03_COMPATIBILITY_ANALYSIS.md | 1776 | 57760072FD052CB8947AF7641FB3077833A6B07128813FEEA7F9A5D610F49DBE |
| 04_IMPACT_ANALYSIS.md | 1102 | 99B6DB98FEC8DDAF9705DFF6D23159F509C4BDEBD7174191001BAA912BA1BECC |
| 05_TARGET_ARCHITECTURE.md | 4320 | 7013DEAA69B3E902B7C8AAC7D8A2D97E0D44581B5672482B918A8D83F8920B53 |

### E01–E42 evidence-to-impact crosswalk

| Evidence | Related compatibility IDs | Related file-level Impact IDs |
|---|---|---|
| E01 | C01–C32 baseline/metadata context | baseline/source inventory; target mapping §29 |
| E02 | C06,C09–C10,C27 | DB01,N06 |
| E03 | C03,C15,C19,C25 | AI27,BE02,BE15,RM15 |
| E04 | C03–C04,C31 | BE01,BE12,N05 |
| E05 | C05–C08,C11–C12,C15–C17,C24 | BE03,BE11,BE13 |
| E06 | C05,C07,C26 | BE04,BE14,N01 |
| E07 | C05,C08–C09,C15 | BE07,N02 |
| E08 | C08–C09 | BE08 |
| E09 | C06,C09–C12,C27 | DB01–DB06,N06 |
| E10 | C03,C20,C26,C29,C31–C32 | AI25–AI26,DC02,RM05 |
| E11 | C03,C19,C25,C32 | AI02,RM10 |
| E12 | C03–C06,C18–C19,C24,C31 | AI01,DC04,N02,N05 |
| E13 | C04,C07,C26 | AI29 |
| E14 | C03,C05,C20,C32 | AI14–AI16,AI28 |
| E15 | C01–C02 | PT01,PT07–PT11 |
| E16 | C01–C02,C17 | PT02,PT12–PT13,PT48 |
| E17 | C02,C16–C17 | PT03,PT13,PT15–PT23,PT49 |
| E18 | C02,C05 | AI33,BE05,N02–N03,PT24–PT26,PT40–PT42 |
| E19 | C05,C20–C26 | BE06,DC07,N01,N04,PT27–PT30,PT35,PT43–PT44,PT50 |
| E20 | C02 | PT01–PT06,PT14,PT40,PT47–PT52 |
| E21 | C05,C21,C26,C31 | DC08,N01,PT05,PT32–PT34,PT45–PT46,PT51 |
| E22 | C01–C32 baseline/metadata context | baseline/source inventory; target mapping §29 |
| E23 | C01–C32 baseline/metadata context | PT36–PT39,PT52 |
| E24 | C19–C20 | BE09 |
| E25 | C11,C20–C21,C23–C25,C27 | BE06,BE10,N04 |
| E26 | C04,C25,C29,C31 | AI04,N05,RM01–RM03,RM14,RM16 |
| E27 | C04,C13,C18,C29 | AI03,RM04 |
| E28 | C04,C31 | IN17,N05 |
| E29 | C18 | AI08–AI09,AI21,DC05 |
| E30 | C01–C32 baseline/metadata context | AI05,RM17 |
| E31 | C19 | AI24 |
| E32 | C14,C18 | AI06,AI22–AI23,AI31–AI32 |
| E33 | C12,C14,C16–C18 | AI07,AI10,AI30,RM06–RM09 |
| E34 | C05,C08–C09,C15,C24 | AI11–AI13,N03,RM11–RM13 |
| E35 | C13,C22,C28–C29,C31 | DC01,DC07,IN01–IN04,IN06,IN15 |
| E36 | C08,C28,C32 | IN07–IN08,IN10–IN12,IN14,IN16 |
| E37 | C01–C32 baseline/metadata context | IN24–IN25 |
| E38 | C01–C32 baseline/metadata context | baseline/source inventory; target mapping §29 |
| E39 | C01,C05–C06,C10,C22,C26–C27 | IN05,IN18–IN23,N01,PT31 |
| E40 | C25,C29 | DC01–DC03,DC08,IN09,IN13,IN26 |
| E41 | C01–C32 baseline/metadata context | DC04–DC06 |
| E42 | C30 | AI17–AI20,N07,TS01–TS47 |

### Original file / symbol / exact pinned line ranges

Line rangesเป็น original P/M blobs; aliases resolve full commitsด้านบน. ตารางคง original source evidenceไม่ใช่ claimed implementation/approval/runtime result.

| Evidence ID | Original source file | P relevant range | M relevant range | Function / symbol / evidence scope |
|---|---|---|---|---|
| E01 | original Git trees / refs / module inventories | pinned P | pinned M | ls-tree, diff, rev-parse, merge-base; no application execution |
| E02 | `apps/api/prisma/schema.prisma` | L1–742 | L1–620 | Merchant/MerchantKnowledgeRevision relation |
| E03 | `apps/api/src/modules/ai-integration/ai-contract.types.ts` | L1–218 | L1–221 | AiChatRequest/AiChatResponse/context types |
| E03 | `apps/ai-service/src/types/ai-contract.types.ts` | L1–317 | L1–306 | request/response/profile; legacy HTTP/profile/provider types |
| E03 | `apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts` | L1–40 | L1–40 | buildAiChatRequest |
| E04 | `apps/api/src/modules/ai-integration/ai-integration.service.ts` | L1–131 | L1–127 | AiIntegrationService.chat/withMerchantContext |
| E04 | `apps/api/src/modules/ai-integration/ai-integration.module.ts` | L1–10 | L1–11 | AiIntegrationModule |
| E05 | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | L1–380 | L1–390 | exports/history/settings/sync; exportKnowledgeVersion/Snapshot + legacyexports |
| E05 | `apps/api/src/modules/internal-ai/internal-ai.module.ts` | L1–14 | L1–13 | InternalAiModule |
| E06 | `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | L1–63 | L1–111 | InternalAiController; knowledgeVersion/knowledgeSnapshot/query |
| E06 | `apps/api/src/modules/internal-ai/vector-sync.dto.ts` | L1–19 | — | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E06 | `apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts` | — | L1–11 | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E07 | `apps/api/src/modules/internal-ai/readonly-query.service.ts` | — | L1–81 | ReadonlyQueryService.query/scopedRelations |
| E08 | `apps/api/src/modules/internal-ai/readonly-query.compiler.ts` | — | L1–177 | compileReadonlyQuery/aggregateOutputName |
| E09 | `apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql` | L1–756 | L1–756 | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20260923000000_google_oauth/migration.sql` | L1–25 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20260929000000_line_login/migration.sql` | L1–13 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261002000000_store_information_catalog_import/migration.sql` | L1–40 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003010000_line_credential_states/migration.sql` | L1–5 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003020000_line_credential_columns/migration.sql` | L1–7 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql` | L1–32 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql` | L1–69 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261006000000_merchant_ai_context_settings/migration.sql` | L1–39 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql` | L1–13 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/migration_lock.toml` | L1–3 | L1–3 | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql` | — | L1–80 | DDL / enums / constraints / revision function/triggers; migration not executed |
| E10 | `apps/ai-service/src/index.ts` | L1–947 | L1–51 | envloader/listen; customMCP/buildAiChatResponse |
| E10 | `apps/ai-service/src/app.ts` | — | L1–84 | createApp/authorized/chat |
| E10 | `docs/architecture/mcp-phase-2.md` | L1–109 | L1–90 | documentation only — MCP/AI architecture description |
| E11 | `apps/ai-service/src/modules/chat-pipeline.ts` | — | L1–154 | ChatPipeline.chat/constructor; inlineblock/constructorfields |
| E12 | `apps/ai-service/src/modules/qa/engine.ts` | — | L1–237 | QaEngine.prepare/retrieveOnly/answer |
| E12 | `docs/architecture/qa-system.md` | — | L1–520 | documentation only — QA algorithm/runtime documentation |
| E13 | `apps/ai-service/src/modules/qa/backend.ts` | — | L1–27 | HttpKnowledgeBackend |
| E14 | `apps/ai-service/src/modules/mcp/schemas.ts` | — | L1–103 | chatSchema/settingsSchema/assertMerchantContext |
| E14 | `apps/ai-service/src/modules/mcp/server.ts` | — | L1–49 | createMcpServer/handleMcpRequest |
| E14 | `apps/ai-service/src/modules/mcp/tools.ts` | — | L1–92 | McpToolRegistry |
| E14 | `apps/ai-service/src/modules/mcp/resources.ts` | — | L1–45 | readResource/templates |
| E15 | `apps/api/src/auth/auth-session.service.ts` | L1–51 | — | AuthSessionService |
| E15 | `apps/api/src/auth/auth.controller.ts` | L1–102 | L1–32 | AuthController |
| E15 | `apps/api/src/auth/auth.service.ts` | — | L1–53 | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/google-auth.service.ts` | L1–99 | — | GoogleAuthService |
| E15 | `apps/api/src/auth/line-auth.service.ts` | L1–117 | — | LineAuthService |
| E15 | `apps/api/src/auth/auth-http.ts` | L1–31 | — | cookie/origin helpers |
| E16 | `apps/api/src/modules/merchants.module.ts` | L1–128 | L1–7 | MerchantsService/Controller |
| E16 | `apps/api/src/modules/store-information/store-information.service.ts` | L1–83 | — | StoreInformationService.authorize/saveFaqs |
| E17 | `apps/api/src/modules/onboarding/onboarding.service.ts` | L1–42 | — | OnboardingService |
| E17 | `apps/api/src/modules/onboarding/onboarding.controller.ts` | L1–42 | — | OnboardingController |
| E17 | `apps/api/src/modules/catalog-imports/catalog-imports.service.ts` | L1–205 | — | CatalogImportsService |
| E17 | `apps/api/src/modules/catalog-imports/catalog-parser.ts` | L1–155 | — | catalog parser |
| E17 | `apps/api/src/modules/store-information/store-information.controller.ts` | L1–21 | — | StoreInformationController |
| E17 | `apps/api/src/modules/store-information/store-information.dto.ts` | L1–30 | — | store DTOs |
| E17 | `apps/api/src/modules/onboarding/onboarding-status.ts` | L1–25 | — | onboarding progress helpers |
| E17 | `apps/api/src/modules/catalog-imports/catalog-imports.controller.ts` | L1–73 | — | CatalogImportsController |
| E17 | `apps/api/src/modules/catalog-imports/catalog-parser.worker.ts` | L1–8 | — | parser worker entry |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts` | L1–34 | — | MerchantAiSettings/defaults |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts` | L1–31 | — | UpdateMerchantAiSettingsDto |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | L1–96 | — | getSettingsForMerchant/read/update |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | L1–30 | — | MerchantAiSettingsGuard |
| E18 | `apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts` | L1–24 | — | AiPolicyResolver.resolve |
| E18 | `apps/web/components/onboarding/ai-context-sections.tsx` | L1–170 | — | AiPersonalitySection/AiCapabilitiesSection/StoreRulesSection |
| E18 | `apps/ai-service/src/modules/merchant-policy/index.ts` | L1–40 | — | merchantBehaviorInstruction/resolveMerchantFallback/applyMerchantOutputPolicy |
| E19 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | L1–268 | L1–783 | respond/ownedJob/generationMetadata |
| E19 | `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | L1–81 | — | LineChannelRuntimeService |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.service.ts` | L1–200 | — | MerchantLineService |
| E19 | `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | L1–80 | — | LineProviderAdapter |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.controller.ts` | L1–27 | — | MerchantLineController |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.guard.ts` | L1–24 | — | MerchantLineGuard |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.dto.ts` | L1–15 | — | credential DTOs |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.module.ts` | L1–14 | — | MerchantLineModule |
| E19 | `apps/web/components/onboarding/line-connection-form.tsx` | L1–298 | — | LineConnectionForm |
| E20 | `apps/web/app/dashboard/layout.tsx` | L1–25 | L1–26 | DashboardLayout |
| E20 | `apps/web/app/dashboard/page.tsx` | L1–5 | L1–110 | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/app/dashboard/settings/page.tsx` | L1–28 | L1–32 | SettingsPage |
| E20 | `apps/web/next.config.mjs` | L1–19 | L1–6 | rewrites/transpilePackages |
| E20 | `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | L1–56 | — | MerchantOwnerDashboard |
| E20 | `apps/web/lib/ai-context-settings.ts` | L1–43 | — | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/app/login/page.tsx` | L1–157 | — | LoginPage |
| E20 | `apps/web/app/merchants/page.tsx` | L1–25 | — | MerchantsPage |
| E20 | `apps/web/app/onboarding/[step]/page.tsx` | L1–42 | — | SetupStatusPage |
| E20 | `apps/web/app/dashboard/providers.tsx` | L1–53 | L1–26 | DashboardProviders |
| E20 | `apps/web/components/onboarding/ai-context-settings.tsx` | L1–96 | — | AiContextSettingsPage |
| E20 | `apps/web/app/merchants/new/create-merchant-form.tsx` | L1–58 | — | CreateMerchantForm |
| E20 | `apps/web/components/onboarding/store-information-form.tsx` | L1–123 | — | StoreInformationForm |
| E20 | `apps/web/components/onboarding/activation-page.tsx` | L1–88 | — | ActivationPage |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | L1–67 | — | MerchantActivationService |
| E21 | `apps/api/src/modules/merchant-activation/activation-readiness.ts` | L1–52 | — | loadActivationReadiness/activeAiEpoch |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | L1–23 | — | MerchantActivationGuard |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | L1–21 | — | MerchantActivationController |
| E21 | `apps/api/src/modules/merchant-activation/activation.dto.ts` | L1–26 | — | Activation DTOs |
| E21 | `docs/architecture/merchant-ai-activation.md` | L1–48 | — | documentation only — activation/readiness documentation |
| E22 | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts` | L1–50 | L1–40 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E22 | `apps/api/src/modules/line-webhooks/line-signature.service.ts` | L1–22 | L1–41 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E22 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | L1–268 | L1–783 | respond/ownedJob/generationMetadata |
| E23 | `apps/api/src/modules/conversations/conversations.service.ts` | L1–76 | L1–68 | ConversationsService |
| E23 | `apps/api/src/modules/conversations/conversations.controller.ts` | L1–38 | L1–22 | ConversationsController |
| E23 | `apps/web/lib/api.ts` | L1–35 | L1–30 | getLatestMessages/fetchJson |
| E23 | `apps/web/hooks/useLatestMessages.ts` | L1–42 | L1–23 | useLatestMessages |
| E23 | `apps/web/components/dashboard/LiveMessagesFeed.tsx` | L1–210 | L1–179 | LiveMessagesFeed |
| E24 | `apps/api/src/modules/ai-integration/ai-response.validator.ts` | — | L1–39 | assertAiChatResponse |
| E25 | `apps/api/src/modules/ai-integration/ai-safety.service.ts` | — | L1–81 | isAiActive/record |
| E26 | `apps/ai-service/src/modules/llm/index.ts` | L1–65 | L1–72 | LlmReplyService/providerdispatch |
| E26 | `apps/ai-service/src/modules/llm/gemini-client.ts` | L1–164 | L1–184 | GeminiClient/extractGeminiText |
| E26 | `apps/ai-service/src/modules/llm/ollama-client.ts` | — | L1–22 | OllamaClient.generateJson |
| E26 | `apps/ai-service/src/modules/llm/llm.types.ts` | L1–35 | L1–28 | provider/result/inputtypes |
| E26 | `apps/ai-service/src/modules/openai-client/index.ts` | L1–9 | — | OpenAiClientStub |
| E26 | `apps/ai-service/src/modules/prompt-manager/index.ts` | L1–30 | L1–28 | PromptManager |
| E27 | `apps/ai-service/src/modules/embeddings/index.ts` | L1–323 | L1–128 | EmbeddingsService; Gemini EmbeddingsService |
| E28 | `apps/ai-service/src/request-budget.ts` | L1–56 | — | RequestBudget/operationControl |
| E29 | `apps/ai-service/src/modules/retrieval/index.ts` | — | L1–114 | retrieveDocuments/RRF/corpusIndex |
| E29 | `apps/ai-service/src/modules/retrieval/bm25.ts` | — | L1–56 | tokenize/Bm25Index |
| E29 | `apps/ai-service/src/modules/retrieval/knowledge-index.ts` | — | L1–42 | KnowledgeIndex |
| E29 | `docs/architecture/retrieval-index.md` | — | L1–54 | documentation only — RAM/revision/retrieval design |
| E30 | `apps/ai-service/src/modules/guardrails/index.ts` | L1–9 | L1–131 | GuardrailService/containsSecret; mock GuardrailService |
| E31 | `apps/ai-service/src/modules/confidence/index.ts` | — | L1–69 | ConfidenceService |
| E32 | `apps/ai-service/src/modules/rag/document-chunker.ts` | L1–211 | L1–211 | chunkKnowledgeDocuments/deterministicUuid |
| E32 | `apps/ai-service/src/modules/intent-classifier/index.ts` | L1–90 | L1–90 | IntentClassifier |
| E32 | `apps/ai-service/src/modules/memory/index.ts` | L1–5 | L1–5 | MemoryService |
| E32 | `apps/ai-service/src/modules/context-builder/index.ts` | L1–19 | L1–19 | ContextBuilder |
| E32 | `apps/ai-service/src/modules/evaluation/index.ts` | L1–11 | L1–12 | EvaluationService |
| E33 | `apps/ai-service/src/modules/rag/index.ts` | L1–255 | L1–29 | RagService; weightedRagService |
| E33 | `apps/ai-service/src/modules/rag/vector-document.builder.ts` | L1–103 | L1–94 | buildProductKnowledgeDocument/KBbuilder; numeric product builder |
| E33 | `apps/ai-service/src/modules/mcp/context.ts` | — | L1–69 | buildVectorDocumentsFromContext |
| E33 | `apps/ai-service/src/modules/vector-store/index.ts` | L1–76 | L1–70 | VectorStoreClient; syncDocuments |
| E34 | `apps/ai-service/src/modules/qa/grounding.ts` | — | L1–21 | bindClaims/renderCatalogRow |
| E34 | `apps/ai-service/src/modules/qa/customer-renderer.ts` | — | L1–90 | renderCustomerRow/renderCustomerAnswer |
| E34 | `apps/ai-service/src/modules/qa/fallback.ts` | — | L1–22 | permitsNameSearchFallback |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/index.ts` | L1–170 | L1–164 | MockAiReplyService |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts` | L1–77 | — | trusted catalog fallback |
| E35 | `Dockerfile` | L1–52 | L1–50 | buildstages |
| E35 | `docker-compose.yml` | L1–170 | L1–173 | AI/API/services/env; original local runtime configuration |
| E35 | `.env.example` | L1–46 | L1–38 | AIenvironmentexample |
| E35 | `docs/deployment/runtime.env.example` | L1–44 | — | deploymentenvcatalog |
| E35 | `scripts/setup-local-models.ps1` | — | L1–24 | daemon/modelsetup |
| E35 | `scripts/line-webhook-gateway.cjs` | L1–34 | — | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `README.md` | L1–194 | L1–221 | documentation only — current setup/runtime claims |
| E35 | `docs/deployment/final-line-rollout.md` | L1–198 | — | documentation only — LINE rollout/runbook |
| E36 | `package.json` | L1–23 | L1–23 | rootbuild/devscripts |
| E36 | `apps/web/package.json` | L1–39 | L1–31 | frontenddependencies/scripts |
| E36 | `apps/api/package.json` | L1–64 | L1–39 | dependencies/scripts |
| E36 | `apps/ai-service/package.json` | L1–22 | L1–26 | dependencies/scripts; SDK/Zod/parserresolutions |
| E36 | `pnpm-lock.yaml` | L1–4208 | L1–3770 | resolved dependency graph |
| E36 | `tsconfig.base.json` | L1–11 | L1–11 | strictES2022 |
| E36 | `pnpm-workspace.yaml` | L1–3 | L1–3 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E37 | `apps/api/src/main.ts` | L1–39 | L1–38 | bootstrap/ValidationPipe |
| E37 | `apps/api/src/app.module.ts` | L1–90 | L1–75 | AppModule registrations |
| E38 | `apps/api/src/common/placeholders/placeholder-resource.factory.ts` | L1–132 | L1–126 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/common/placeholders/scaffold-policy.ts` | L1–15 | — | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/modules/ai-settings.module.ts` | L1–9 | L1–7 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/modules/products.module.ts` | L1–7 | L1–7 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/products/page.tsx` | L1–28 | L1–28 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/faq/page.tsx` | L1–28 | L1–28 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/handover/page.tsx` | L1–23 | L1–23 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/conversations/page.tsx` | L1–27 | L1–27 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E39 | `apps/api/src/auth/internal-service.guard.ts` | L1–11 | — | InternalServiceGuard |
| E39 | `apps/api/src/auth/service-token.ts` | L1–18 | — | configuredServiceToken/tokencheck |
| E39 | `apps/api/src/auth/service-token-policy.ts` | L1–18 | — | servicepurposepolicy |
| E39 | `apps/ai-service/src/service-auth.ts` | L1–31 | — | configuredServiceToken/authmiddleware |
| E39 | `apps/ai-service/src/service-token-policy.ts` | L1–18 | — | production credential policy |
| E39 | `apps/api/src/security/credential-cipher.service.ts` | L1–68 | — | CredentialCipherService |
| E39 | `apps/api/src/prisma/prisma.service.ts` | L1–21 | L1–9 | PrismaService/runtime-rolecheck |
| E39 | `apps/api/src/prisma/runtime-role.ts` | L1–5 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/prisma/provisioning/api-runtime-grants.sql` | L1–18 | — | runtimeprivileges |
| E39 | `apps/api/scripts/test-activation-db.cjs` | L1–49 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E40 | `packages/shared/src/index.ts` | L1–193 | L1–189 | domainenums/User/AiResponse |
| E40 | `packages/config/src/index.ts` | L1–87 | L1–66 | envKeys/envExample; legacy env catalog |
| E40 | `docs/architecture/repo-structure.md` | L1–107 | L1–39 | documentation only — module/route structure |
| E41 | `outputs/qa-validation-final-20261005/metadata.json` | — | L1–102 | HISTORICAL EVIDENCE — historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E41 | `outputs/qa-validation-final-20261005/code-manifest.json` | — | L1–350 | HISTORICAL EVIDENCE — historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E41 | `docs/experiments/qa-validation-final-20261005.md` | — | L1–282 | HISTORICAL EVIDENCE — historical validation report |
| E42 | `apps/api/scripts/readonly-query.test.cjs` | — | L1–220 | static test declarations / assertions / fixtures |
| E42 | `apps/api/scripts/ai-safety.test.cjs` | — | L1–141 | static test declarations / assertions / fixtures |
| E42 | `apps/api/scripts/qa-api-integration.cjs` | — | L1–346 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/qa-engine.test.cjs` | — | L1–565 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/safety.test.cjs` | — | L1–257 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/retrieval.test.cjs` | — | L1–113 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/customer-renderer.test.cjs` | — | L1–120 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/src/experiments/qa/dataset.ts` | — | L1–86 | qaCases/gold |
| E42 | `apps/ai-service/src/experiments/qa/run.ts` | — | L1–269 | main/captureCodeManifest |
| E42 | `apps/ai-service/src/experiments/qa/load.ts` | — | L1–197 | loadrunner/telemetry |
| E42 | `apps/ai-service/scripts/merchant-policy.test.cjs` | L1–48 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-activation-db.test.cjs` | L1–116 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/tenant-security.test.cjs` | L1–123 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/deadline-pipeline.test.cjs` | L1–98 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/src/experiments/qa/grading.ts` | — | L1–92 | gradeAnswer/retrievalMetrics |
| E42 | `apps/ai-service/scripts/ai-behavior.test.cjs` | L1–285 | L1–200 | static test declarations / assertions / fixtures; extractGeminiText-only test declarations |
| E42 | `apps/ai-service/scripts/deadline-pipeline.test.cjs` | L1–199 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/fallback-diagnostics.test.cjs` | L1–218 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/service-auth.test.cjs` | L1–56 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/catalog-parser.test.cjs` | L1–92 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/generation-diagnostics.test.cjs` | L1–48 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/latest-messages.test.cjs` | L1–85 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-activation.test.cjs` | L1–119 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-ai-settings-db.test.cjs` | L1–89 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-ai-settings.test.cjs` | L1–102 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-line-configure.test.cjs` | L1–341 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/onboarding-db.test.cjs` | L1–73 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/onboarding.test.cjs` | L1–166 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-b-db.test.cjs` | L1–273 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-b.test.cjs` | L1–162 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-cd-db.test.cjs` | L1–287 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-cd.test.cjs` | L1–124 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/store-information-db.test.cjs` | L1–71 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/store-information.test.cjs` | L1–127 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/tenant-security-db.test.cjs` | L1–191 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/ai-context-interactions.cjs` | L1–127 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/ai-context-ui.cjs` | L1–4 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/dashboard-interactions.cjs` | L1–54 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/dashboard-model.test.cjs` | L1–20 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/dashboard-owner-ui.cjs` | L1–4 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/latest-messages-api.test.cjs` | L1–34 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/latest-messages-ui.cjs` | L1–229 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/line-webhook-url.test.cjs` | L1–29 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/merchant-activation-api.test.cjs` | L1–21 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/merchant-line-api.test.cjs` | L1–89 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/onboarding-ui.cjs` | L1–600 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/responsive-ui.cjs` | L1–167 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/qa-experiment.test.cjs` | — | L1–217 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/qa-grounding.test.cjs` | — | L1–15 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/qa-load.test.cjs` | — | L1–63 | static test declarations / assertions / fixtures |

### Critical control-flow anchors re-read for Part06

| Source | Exact file / relevant symbol | Relevant lines | Claim boundary / traceability |
|---|---|---|---|
| P | apps/api/src/modules/line-webhooks/line-webhooks.service.ts — ownedJob / reservation / generation metadata | L139–188,L218–244 | P send checks conflict with independent M safety transition; C20–C25; BE06,N04 |
| P | apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts — locked channel use | L53–62 | preserve current credential/proof/lock authority; C22–C23; PT35,BE06 |
| P | apps/api/src/modules/merchant-activation/merchant-activation.service.ts — activation epoch | L49–51 | old epoch cannot revive after reactivation; C22–C23; PT33,BE06 |
| M | apps/api/src/modules/ai-integration/ai-safety.service.ts — transactional safety/dedup/transition | L23–75 | M direct safety composition is conflict source, not implemented H-A; C20–C24; BE10 |
| M | apps/ai-service/src/modules/chat-pipeline.ts — Backend QA return / inline branch | L24–44,L46–154 | separate QA acceptance vs legacy whole-chat path; C03,C19,C32; AI02,RM10 |
| M | apps/ai-service/src/modules/qa/engine.ts — prepare / plan / hydrate / repair / select / render | L58–81,L113–143,L175–237 | reused primary algorithm and bounded seam adaptations; C03,C15,C18–C20; AI01,AI11–AI12 |
| M | apps/api/src/modules/internal-ai/readonly-query.service.ts — scopedRelations / read-only transaction | L14–62 | scoped CTE plus proposed nullable/currency/policy fixes, not unchanged fact semantics; C08–C09,C15; BE07 |
| M | apps/api/src/modules/internal-ai/readonly-query.compiler.ts — compileReadonlyQuery | L1–177 | original dialect/limits preserved; policy/completeness wrappers proposed; C08–C09; BE08 |
| M | apps/api/src/modules/internal-ai/internal-ai.service.ts — exportKnowledgeVersion | L74–98 | revision endpoint reused; execution-owned views proposed; C06–C07; BE13 |
| M | apps/ai-service/src/modules/qa/backend.ts — BackendClient | L1–27 | callbacks originally service-fetch boundary; capability/deadline/receipt extensions proposed; C07,C26; AI29 |
| M | apps/ai-service/src/modules/mcp/tools.ts / resources.ts / server.ts — registries/SDK server | L15–25 / L4–12 / L11–48 |10 tools/5 resources remain distinct from inline chat; C32; AI14–AI16 |
| M | apps/ai-service/src/modules/embeddings/index.ts — model identity/batches/inflight | L76–96 | BGE identity/batch3 retained; zero-cloud/cancellation/admission adapted; C13–C14,C18; AI03 |
| P | apps/api/prisma/provisioning/api-runtime-grants.sql — runtime grant list | L1–18 | exact role gap/invoker privileges require future validation; C27; IN05,DB02 |
| P/M | apps/api/prisma/schema.prisma — complete original models/relations | P L1–742 / M L1–620 |30 P vs26 M; no assertion target exactly31; C09–C12; DB01 |

### Supplemental verification anchors

| Evidence | Branch / exact commit | Original path | Symbol / relevant lines / disposition |
|---|---|---|---|
| E43 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/shared/package.json; packages/shared/tsconfig.json | type=module/main/types and ESNext/Bundler output, whole package L1–14/tsconfig L1–11; VERIFIED SOURCE FACT, not current runtime import result |
| E43 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tsconfig.json; apps/ai-service/tsconfig.json | compilerOptions.module=CommonJS, L1–15 / L1–11; explicit dual runtime export implementation PROPOSED |
| E44 | M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/retrieval/index.ts | KnowledgeIndex re-export L1–5; retain utility for build/API compatibility, not second QA primary cache |
| E44 | M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/types/ai-response.ts | AiResponse L1–7; type dependency closure beyond original 211 rows |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts | locked L53–62 exact merchant-line key/row lock order; adaptation proposed |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-activation/merchant-activation.service.ts | writeAccess L32–40/activation epoch L49–51; actual current key order |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts | getSettingsForMerchant L17–38/update L55–94; existing profile/default/rule authority and lock |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-activation-db.cjs | isolated DB regression runner; L1–50; static utility only, never run in Part06 |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-phase-b-db.cjs | isolated DB regression runner; L1–117; static utility only, never run in Part06 |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-phase-cd-db.cjs | isolated DB regression runner; L1–5; static utility only, never run in Part06 |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/scripts/test-tenant-security-db.cjs | isolated DB regression runner; L1–66; static utility only, never run in Part06 |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/tests/helpers/latest-messages-fixture.cjs | latest message fixture; L1–115; static utility only, never run in Part06 |
| E44 | M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/demo-safety.ps1 | opt-in QA validation utility; L1–23; static utility only, never run in Part06 |
| E44 | M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-ai-http.cjs | opt-in QA validation utility; L1–21; static utility only, never run in Part06 |
| E44 | M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/scripts/qa-seed.cjs | opt-in QA validation utility; L1–97; static utility only, never run in Part06 |
| E44 | M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/scripts/qa-api-integration.cjs | opt-in QA validation utility; L1–347; static utility only, never run in Part06 |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/shared/package.json | runtime exports/build dependencies; L1–15; source-to-doc/build plan only |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | packages/shared/tsconfig.json | ESM runtime declarations; L1–12; source-to-doc/build plan only |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | .dockerignore | exclude source-only artifacts/private runtime files from production image; L1–30; source-to-doc/build plan only |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/database/phase-2-schema.md | document additive schema/roles/migration boundaries; L1–76; source-to-doc/build plan only |
| E44 | P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | docs/api-contract/phase-2-draft.md | document strict local v1 and producer/consumer compatibility; L1–90; source-to-doc/build plan only |

### Relevant source baseline hashes (Git blob content, UTF-8 LF)

| Branch / exact commit | Original path | Git blob ID | SHA-256 |
|---|---|---|---|
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/schema.prisma | fec8925195c3473875bb1838385d9a3c245e559d | 6d5375cd3101b114943fd88a5cbb19e23036820ccb61fded1c9217ee41db8c0f |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/prisma/schema.prisma | bd55e61a37b696681b746cf23057a1566e7229de | aed8fbe2cd86d968108c2ef4a566c897e90856e47e509c4f7092ef50b393f8c1 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/prisma/provisioning/api-runtime-grants.sql | dac8fafc2d795c603fc5953ca6ed1a9ef883b7f1 | 85909b836e2abbd198b7fb3284aa5cc15179a868f16963fd6dc6554bacb37774 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/line-webhooks/line-webhooks.service.ts | 35da78b832fcbbaf97cb4960b003e8f8ffa3273e | 76cb0cbb31825417e2db4fbc4cf0d22d019a876067c40b536be1439d3ef25529 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts | a42d36f4859913644b7b57a379a5fcf5bafba53e | b697e9caedb76c39e476c5ff1a985e489e905a357a8b5dc86a6c2ae51dd169e7 |
| P d936580c06f7af8ef27fc14da7c57a2edf5a28e7 | apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts | 557f4057a3c8d95da154278a4d88a8f8cf3f5624 | 5a027861843f326a66610b1684b0d033ede31eb20dc162002673a3a86ce68068 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/ai-integration/ai-safety.service.ts | e21024f65ddefee98472a051c5d8a54e874ba343 | f6728b105af1ee00532ea99d7a67dd6a4b6b6b53eb27a5f7b460f62036aea1be |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/readonly-query.compiler.ts | 5d441613d5db6a3279abdeb007c0a27d3e8c1273 | 1aa7f9efaad68ec71852822aaccfba31a471d39b18627bc4ab7275971b309168 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/api/src/modules/internal-ai/readonly-query.service.ts | fb80c88375ea56c7fc414f0ccf8ac78e411104ee | 73e7dc1cb822ed8af9219f5dad88b327cc8e8c1d1027337f182732a199151045 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/qa/engine.ts | a0a82b5bd5d2c82848260a4c8685ded47a8408f6 | a2ac170ff6df27a429b064f9c13840e2044040c9fc69d6125547f037b9335b6a |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/rag/document-chunker.ts | a09d0648aeb0045da37660399cccc1b400530385 | 15f985a0dca23e5df0c3d8fd59968fa158ee2d16c11b262cc2a72b4fa6d6e77e |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/llm/ollama-client.ts | 442f4f0e443e9f86a87f4829dde8b12c31f63414 | 432975eca5bb517eed55c3fc354841313faf2dd6d70e03b553c3c4c327951fbe |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/embeddings/index.ts | b51a172df4534b99af289520d540f75de78eeabc | 27a4b693146a0fc65e9bca99bf4c451a50940ed0d6bc198a6263ecb64da5746c |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/server.ts | 5768de35d0e683545b96c4f7d5986693755e847a | fee00892e3d3ef70395130fec60c2c9656428216e91730705492651a5d217c3a |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/tools.ts | 06423f36db708d2913ef47132b949588d512cb81 | c8ed87692ad494ef5e7d476b369dc07a69c5b0199f084e253ed2c9d86ae020fa |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/modules/mcp/resources.ts | de2bb8661fda461e432ff2638557c5f7bbff80a8 | 9937d9e5fdad05a83b0ed1f7e0a499c2d90e3d780d8235bd4464e029fbf3b448 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/experiments/qa/dataset.ts | 54e4e78d6738740a8487f3d373a12f1611f2214c | ed623316d4affdf8f91f1c52c2254c258b0a30faf160568515f8fff34fde7749 |
| M 604ffb6035f84efd9e74d935d5fab5b7f639c054 | apps/ai-service/src/experiments/qa/grading.ts | 8bdbd3eb1485b8ce97fc05e8df4345319df4ad8b | e550d9b7a8157e244aee0ef92c74b6423043cc5d63781912bde6ced3af2d197a |

Blob-content hashesนี้ต่างจาก raw working-tree SHA-256เพราะ checkout line endingsอาจต่าง; baselineworkingtree394filesใน§35ใช้rawbytesเดิมทั้งก่อน/หลัง. ไม่เปรียบเทียบLFblobhashกับCRLFworkingtreeแล้วอ้างsourcechanged.

## 35. Final Read-only Verification

Verificationในsectionนี้เป็นผลactualread-onlychecksของPart06เท่านั้น ต่างจากfutureimplementationcommands/tests. ก่อนwriteบันทึกHEAD/refs/index/394existing file hashes/all filesystem paths/report hashes; หลังcreateรายงานตรวจซ้ำทุกองค์ประกอบ และauditreportcoverageโดยอ่านเอกสาร ไม่runapplicationtests/builds

Allowedcreationเดียว: docs/rebuild-study/06_IMPLEMENTATION_ROADMAP.md. Existingreports01–05และ389trackedfilesต้องbyte-identical; index/refs/HEADต้องunchanged; existinguncommittedworkpreserved. ผลcomparisonและfinal Git statusอยู่ตารางท้ายsectionนี้

StopหลังPart06: ไม่สร้างintegrationbranch/worktree,ไม่implementP0/P1/phaseใด,ไม่install/build/test/migrate/model/Docker/production/network,ไม่commit/push. Roadmapcompleteไม่ใช่release complete

### Captured pre-analysis Git refs

| Ref | Object ID before analysis |
|---|---|
| refs/codex/turn-diffs/captures/1795851760013/beae2985-e59c-4672-a794-eec4d4596dad/base | 1afaf1e9a396f39c74dba5effd0ef2f698131a65 |
| refs/codex/turn-diffs/checkpoints/9def68d00fecef4232d71205000efb43/202bfe180f7fbb7555d397077135dbdb/1795816549532/76dcf6b4-52dc-4c0b-b790-e88f5e4de857 | 1afaf1e9a396f39c74dba5effd0ef2f698131a65 |
| refs/heads/dev | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/HEAD | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/dev | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/feature/ai-integration | 8759b6f543aaf9432385364cbd5787a47c857f5e |
| refs/remotes/origin/feature/line-integration | 429aa8095561e68067b793da151fc280f216a64e |
| refs/remotes/origin/feature/mcp-confidence-guardrail | 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| refs/remotes/origin/feature/multi-tenant | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 |
| refs/remotes/origin/feture/Authen-google | ef80db2574b531ec2bc7aacb425b94f651ac36af |
| refs/remotes/origin/main | 386eeed2dcaccffddd07973b9a53fba5ddf69dfc |

### Actual operations versus documentary commands

Actual: read files/full reports; enumerate/hash394protected files; git status/show-ref/rev-parse/ls-files/ls-tree/show/diff/log/merge-base/rev-list with command-local safe.directory and GIT_OPTIONAL_LOCKS=0; inline in-memory document/register analysis; create requested Markdown. Future git worktree/add/commit, pnpm/build/test/Prisma/migration/model/setup/LINE/rollback instructionsอยู่ในdocumentarysections/promptsเท่านั้น ไม่execute. No temporary/helper files.

Baseline manifest fingerprint SHA-256 (ordered path/hash JSON): A7A6B4C9A342E0B955AB0CBD84D5B0EAD2A24C8C708D7C47B01BAFECD748C81D. Source baseline tree hashes P24ebb3df75e3a06e471fb0eb66fcde86cd4f6252/M48a32de81a188c449e10ecd8cebeb180a8d27f85.

### Final observed comparison after report creation

| Protection item | Before | After creation / result |
|---|---|---|
| Branch | dev | dev — UNCHANGED |
| HEAD | 8e7a82eae0c9605663dcd97252e715fb7b19459b | 8e7a82eae0c9605663dcd97252e715fb7b19459b — UNCHANGED |
| Git refs | 11 refs | 11 refs; full names/object IDs identical |
| Git index raw SHA-256 | AC3A846E90675AA477D67AB8ECB597536A95B50830AD0B024D45730110C8ACC5 | AC3A846E90675AA477D67AB8ECB597536A95B50830AD0B024D45730110C8ACC5 — IDENTICAL |
| Existing raw file hashes | 394 files | 394 identical; changed0/missing0 |
| Tracked source/files | 389 tracked entries; no modifications | no tracked diff; staged diff empty |
| Reports01–05 | 5 original hashes §34 | all5 byte-identical and still untracked |
| Existing uncommitted work | reports01–05 only | preserved; no overwrite/move/discard |
| New files | 0 before analysis | exactly1: docs/rebuild-study/06_IMPLEMENTATION_ROADMAP.md |
| Builds/tests/migrations/models/Docker/network actions | not authorized in Part06 | 0 executed; all runtime gates PENDING |
| Coverage audit | required original IDs | 211/211 work mappings; C32/B11/R20/D17/G11/V15/E42/A11/PD4/AR8 present; 35 sections/10 phases/10 prompts |

Final Git status observed:

```text
?? docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md
?? docs/rebuild-study/02_MCP_SOURCE_ANALYSIS.md
?? docs/rebuild-study/03_COMPATIBILITY_ANALYSIS.md
?? docs/rebuild-study/04_IMPACT_ANALYSIS.md
?? docs/rebuild-study/05_TARGET_ARCHITECTURE.md
?? docs/rebuild-study/06_IMPLEMENTATION_ROADMAP.md
```

ไม่มี application source/schema/migration/manifest/lockfile/prior report/AGENTS change. No branch/worktree/merge/fetch/reset/stash/clean/commit/push. เอกสาร Part06 complete as planning deliverable; implementationและruntimeacceptanceยังไม่เกิด. STOP — do not begin P0 or any implementation phase.
