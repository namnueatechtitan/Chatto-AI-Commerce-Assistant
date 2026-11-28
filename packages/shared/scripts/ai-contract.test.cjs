const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawnSync } = require("node:child_process");
const c = require("@chatto/shared/ai-contract");

// Synthetic untrusted JSON fixtures, never Backend-issued grants/receipts/proofs.
const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12,"0");
const hash = s => crypto.createHash("sha256").update(s,"utf8").digest("hex");
const clone = v => JSON.parse(JSON.stringify(v));
const owner = () => ({runtime_id:"fixture-runtime",runtime_epoch:id(20),execution_id:id(6),worker_id:"fixture-worker",owner_fence:id(21)});
const counts = () => ({generation:0,embedding:0,sql_statement:0,backend_callback:0,cpu_stage:0,shared_index_build:0});
function generalRequest() {
  const question = "ผ้าฝ้ายคืออะไร 😀";
  const r = {schema_version:c.CONTRACT_VERSION,purpose:"chat_line",response_class:"general_knowledge",request_id:"p1-structural-fixture",
    merchant_id:id(1),channel:"line",channel_id:id(2),conversation_id:id(3),customer:{id:id(4)},message:{id:id(5),text:question,timestamp:"2026-11-28T00:00:00.000Z"},
    ai_options:{backend_retrieval:true,language:"th",top_k:5,response_class:"general_knowledge"},
    execution:{id:id(6),deadline_at_ms:14000,decision_deadline_at_ms:15000,delivery_deadline_at_ms:20000,activation_epoch:"2026-11-28T00:00:00.000Z",
      credential_revision:1,policy_identity:hash("policy"),request_digest:hash("pending"),purpose:"chat_line",policy_revision:"0",owner:owner()},
    policy:{identity:hash("policy"),revision:"0",mode:"conservative-v1",denied:false,allowed_operations:["execution.checkpoint","general.generate"],
      disabled_capabilities:[],allows_product_evidence:false,allows_knowledge_evidence:false,allows_history:false,general_knowledge_allowed:true},
    ai_context:{question,language:"th",tone:"friendly",responseLength:"short",useEmoji:false}};
  r.execution.request_digest = c.requestDigest(r); return r;
}
function merchantRequest() {
  const r=generalRequest();r.response_class=r.ai_options.response_class="merchant_qa";
  const capabilities={recommendProducts:true,checkStock:true,compareProducts:true,answerFaq:true,showPrices:true,rememberCustomerInterest:true,showPromotions:true,recommendRelatedProducts:true};
  const profile={assistantName:"Assistant",pronoun:"",tone:"friendly",language:"th",useEmoji:false,responseLength:"short",capabilities,rules:[],fallbackBehavior:"notify_and_handoff"};
  r.ai_context={policy_denied:false,vector_sync_allowed:false,merchant_settings:{merchant_id:r.merchant_id,store_name:"Fixture",bot_name:"Assistant",default_language:"th",ai_tone:"friendly",
    rules:[],enabled_features:{product_qa:true,recommendation:true,checkout:false,memory:true,human_handover:true},ai_profile:profile},conversation_history:[]};
  Object.assign(r.policy,{allowed_operations:["execution.checkpoint","knowledge.version","knowledge.snapshot","knowledge.query","evidence.use"],allows_product_evidence:true,allows_knowledge_evidence:true,allows_history:true,general_knowledge_allowed:false});
  r.execution.request_digest=c.requestDigest(r);return r;
}
function span(question,text=question) {
  const start=question.indexOf(text);return {encoding:"utf8",start:Buffer.byteLength(question.slice(0,start)),end:Buffer.byteLength(question.slice(0,start)+text),text};
}
function descriptor() {
  const question="ราคาเสื้อ",entity={product_id:id(31),variant_id:id(32),source_id:null};
  return {descriptor_version:"operation.v1",plan_id:id(30),question_digest:hash(question),question_text:question,route:"sql",operations:["catalog.price"],
    subquestions:[{id:"q1",span:span(question),operation:"catalog.price",entity_refs:["e1"],required_fact_ids:["f1"]}],
    entity_bindings:[{ref:"e1",kind:"variant",mention:span(question,"เสื้อ"),resolution:"unique",...entity,constraints:{sku:null,color:null,size:null,brand:null},candidates:[entity]}],
    required_facts:[{id:"f1",subquestion_id:"q1",domain:"catalog",entity_ref:"e1",field:"price",quantifier:"single",aggregate:"none",unit:"money",currency_scope:["THB"],
      completeness_required:true,evidence_kind:"canonical_row",conditions_required:[]}],
    requested_scope:{mode:"single",entity_refs:["e1"],top_n:null,currency_scope:["THB"],completeness_required:true},sql_digest:hash("SELECT price FROM catalog")};
}
function planBinding(d=descriptor()) { return {schema_version:c.CONTRACT_VERSION,execution_id:id(6),merchant_id:id(1),policy_identity:hash("policy"),policy_revision:"0",authorized_plan_id:id(40),descriptor_digest:c.canonicalHash(d)}; }
function release() {return {schema_version:c.CONTRACT_VERSION,owner:owner(),ledger_sequence:0,registered_operations:[],terminal_observations:[],terminal_proofs:[],
  outstanding_by_kind:counts(),compacted_ledger:{through_sequence:0,terminal_count:0,digest:null},shared_build_ownership:[],resource_state:"draining"};}
function generalResponse() {
  return {schema_version:c.CONTRACT_VERSION,execution_id:id(6),request_id:"p1-structural-fixture",merchant_id:id(1),customer_id:id(4),conversation_id:id(3),message_id:id(5),channel_id:id(2),
    response_class:"general_knowledge",intent:"general",decision:"handover",reason_code:"FIXTURE_ONLY",reply:{text:"fixture",confidence:0},
    confidence:{semantics:"acceptance_gate",score:0,threshold:0.65,level:"low",decision:"handover",reasons:[],signals:{intent:0,evidence:0,source_count:0}},
    guardrails:[{allowed:true,severity:"low",stage:"input",reasons:[],requires_handover:false}],sources:[],claims:[],
    generation:{provider:"ollama",model:"qwen3.5:9b",used_external_provider:false,inference_location:"local",model_call_count:0,fallback_used:false,fallback_reason:null,latency_ms:0,timed_out:false,stages:[]},
    actions:[],handover_required:true,clarification_required:false,authorized_plan_id:null,descriptor_digest:null,satisfied_fact_ids:[],merchant_evidence_verified:false,policy_identity:hash("policy"),policy_revision:"0"};
}
function invalid(schema,value) {assert.equal(schema.safeParse(value).success,false);}
function changedRequest(r,mutate) {mutate(r);r.execution.request_digest=c.requestDigest(r);return r;}

module.exports={generalRequest,merchantRequest,descriptor,planBinding,release,generalResponse,id,hash,owner,counts};
if (require.main === module) {
test("canonical SHA256/JSON matches independent crypto across Unicode and block boundaries",()=>{
  for(const s of ["","abc","ไทย 😀\r\n",..."a".repeat(130).split("").map((_,i)=>"a".repeat(i)), "\u0000"+"ผ้า".repeat(10000)])assert.equal(c.sha256(s),hash(s));
  assert.equal(c.canonicalHash({b:1,a:{z:2,x:["é","e\u0301"]}}),hash('{"a":{"x":["é","é"],"z":2},"b":1}'));
  assert.notEqual(c.sha256("é"),c.sha256("e\u0301"));
});
test("ESM, CommonJS and root domain exports resolve from clean package boundaries",async()=>{
  const esm=await import("@chatto/shared/ai-contract");
  assert.equal(esm.ChatRequestSchema.parse(generalRequest()).response_class,"general_knowledge");
  assert.equal(c.ChatRequestSchema.parse(merchantRequest()).response_class,"merchant_qa");
  assert.equal(require("@chatto/shared").ChannelStatus.CONNECTED,"connected");
  assert.equal((await import("@chatto/shared")).ChannelStatus.CONNECTED,"connected");
  const typescript=require.resolve("typescript/bin/tsc"),root=path.resolve(__dirname,"../../.."),dir=fs.mkdtempSync(path.join(__dirname,".type-fixture-"));
  try{
    for(const [name,module]of [["consumer.cts","Node16"],["consumer.mts","NodeNext"]]){
      const source=path.join(dir,name);
      fs.writeFileSync(source,'import { ChannelStatus } from "@chatto/shared";\nimport { ChatRequestSchema, type ChatRequest } from "@chatto/shared/ai-contract";\nconst parsed: ChatRequest = ChatRequestSchema.parse({});\nvoid parsed;\n');
      const run=spawnSync(process.execPath,[typescript,"--noEmit","--strict","--skipLibCheck","--target","ES2022","--module",module,"--moduleResolution",module,source],{cwd:root,encoding:"utf8"});
      assert.equal(run.status,0,run.stdout+run.stderr);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("all nested request objects reject unknown security properties and missing required fields",()=>{
  const base=merchantRequest(), objects=[];
  function walk(v,keys=[]){if(v&&typeof v==="object"&&!Array.isArray(v)){objects.push(keys);for(const [k,x]of Object.entries(v))walk(x,[...keys,k]);}}
  walk(base);
  for(const keys of objects){const v=clone(base);let target=v;for(const key of keys)target=target[key];target.capability="must-not-strip";
    v.execution.request_digest=c.requestDigest(v);const parsed=c.ChatRequestSchema.safeParse(v);assert.equal(parsed.success,false,keys.join("."));}
  for(const key of Object.keys(base)){const v=clone(base);delete v[key];invalid(c.ChatRequestSchema,v);}
  for(const version of [undefined,"old","chatto.local.v2",null]){const v=clone(base);v.schema_version=version;invalid(c.ChatRequestSchema,v);}
  invalid(c.ChatRequestSchema,{merchant_id:id(1),message:"legacy"});
});
test("general context is a closed projection and cannot gain merchant retrieval permission",()=>{
  assert.deepEqual(Object.keys(c.projectGeneralModelContext(generalRequest())).sort(),["question","language","tone","responseLength","useEmoji"].sort());
  assert.throws(()=>c.projectGeneralModelContext(merchantRequest()));
  for(const key of ["merchant_settings","conversation_history","rules","store_name","assistantName","pronoun","merchant_id","customer_id","capability","sources","products","vector_documents"]){
    invalid(c.ChatRequestSchema,changedRequest(generalRequest(),r=>r.ai_context[key]=key==="conversation_history"?[]:"forbidden"));
  }
  for(const operation of ["knowledge.version","knowledge.snapshot","knowledge.query","evidence.use","tool.create_embedding","resource.merchant_profile"]){
    invalid(c.ChatRequestSchema,changedRequest(generalRequest(),r=>r.policy.allowed_operations.push(operation)));
  }
  invalid(c.ChatRequestSchema,changedRequest(generalRequest(),r=>r.ai_context.question="different"));
  invalid(c.ChatRequestSchema,changedRequest(generalRequest(),r=>r.response_class="merchant_qa"));
  invalid(c.ChatRequestSchema,changedRequest(generalRequest(),r=>r.ai_options.response_class="merchant_qa"));
});
test("immutable bindings, finite values, deadline order and revisions fail closed",()=>{
  for(const value of [NaN,Infinity,-1,Number.MAX_SAFE_INTEGER+1])invalid(c.TimeSchema,value);
  for(const revision of ["-1","00","01","1.0","1e2","9223372036854775808",1])invalid(c.RevisionSchema,revision);
  assert.equal(c.RevisionSchema.parse("9223372036854775807"),"9223372036854775807");
  for(const mutate of [r=>r.execution.owner.execution_id=id(99),r=>r.execution.policy_revision="1",r=>r.execution.deadline_at_ms=16000,r=>r.message.text=" \n",r=>r.merchant_id=id(99)]){
    const r=generalRequest();mutate(r);
    if(r.merchant_id!==id(99))r.execution.request_digest=c.requestDigest(r);
    invalid(c.ChatRequestSchema,r);
  }
});
test("merchant profile projection retains P history semantics independently of memory flag",()=>{
  const profile=merchantRequest().ai_context.merchant_settings.ai_profile;
  invalid(c.ProfileSchema,{...profile,rules:[{id:id(1),text:"one",sortOrder:0},{id:id(1),text:"two",sortOrder:1}]});
  invalid(c.ProfileSchema,{...profile,assistantName:"   "});
  const r=merchantRequest();r.ai_context.merchant_settings.ai_profile.capabilities.rememberCustomerInterest=false;
  r.ai_context.merchant_settings.enabled_features.memory=false;r.policy.disabled_capabilities=["rememberCustomerInterest"];
  r.execution.request_digest=c.requestDigest(r);assert.equal(c.ChatRequestSchema.safeParse(r).success,true);
  invalid(c.ChatRequestSchema,changedRequest(merchantRequest(),r=>r.ai_context.merchant_settings.enabled_features.checkout=true));
  invalid(c.ChatRequestSchema,changedRequest(merchantRequest(),r=>r.ai_context.merchant_settings.merchant_id=id(99)));
});
test("descriptor binds exact UTF8 input, all compound refs, route, SQL and canonical digest",()=>{
  const d=descriptor();assert.equal(c.OperationDescriptorSchema.safeParse(d).success,true);
  const sql="SELECT price FROM catalog";assert.equal(c.QueryRequestSchema.safeParse({...planBinding(d),sql,descriptor:d,sql_digest:hash(sql)}).success,true);
  const changes=[x=>x.question_digest=hash("different"),x=>x.subquestions[0].span.start=1,x=>x.entity_bindings[0].mention.end--,
    x=>x.subquestions[0].entity_refs=["missing"],x=>x.subquestions[0].required_fact_ids=[],x=>x.required_facts[0].entity_ref="foreign",
    x=>x.required_facts.push(clone(x.required_facts[0])),x=>x.operations.push("catalog.count"),x=>x.route="general",
    x=>x.required_facts[0].currency_scope=[],x=>x.required_facts[0].aggregate="sum",x=>x.requested_scope.mode="top_n",
    x=>x.entity_bindings[0].kind="product",x=>x.entity_bindings[0].resolution="ambiguous",x=>x.entity_bindings[0].candidates.push(clone(x.entity_bindings[0].candidates[0])),
    x=>x.subquestions[0].operation="catalog.compare",x=>x.required_facts[0].conditions_required=["missing"]];
  for(const change of changes){const v=clone(d);change(v);invalid(c.OperationDescriptorSchema,v);}
  invalid(c.QueryRequestSchema,{...planBinding(d),sql:sql+" WHERE price < 100",descriptor:d,sql_digest:d.sql_digest});
  const plan={...planBinding(d),issuer:"backend",descriptor:d,approved_operations:d.operations,approved_fact_ids:["f1"]};
  assert.equal(c.AuthorizedPlanSchema.safeParse(plan).success,true);invalid(c.AuthorizedPlanSchema,{...plan,approved_fact_ids:[]});
});
test("entity states reject guessed/variant/product identity and conditions cannot form cycles",()=>{
  const base=descriptor().entity_bindings[0];
  const unresolved={...base,resolution:"unresolved",product_id:null,variant_id:null,candidates:[]};
  assert.equal(c.EntityBindingSchema.safeParse(unresolved).success,true);
  invalid(c.EntityBindingSchema,{...unresolved,candidates:base.candidates});
  const ambiguous={...unresolved,resolution:"ambiguous",candidates:[...base.candidates,{product_id:id(41),variant_id:id(42),source_id:null}]};
  assert.equal(c.EntityBindingSchema.safeParse(ambiguous).success,true);
  invalid(c.EntityBindingSchema,{...ambiguous,product_id:id(31)});
  const d=descriptor(),condition={...d.required_facts[0],id:"cond",field:"conditions",unit:"text",currency_scope:[],evidence_kind:"exact_span",conditions_required:["cond"]};
  d.required_facts[0].conditions_required=["cond"];d.required_facts.push(condition);d.subquestions[0].required_fact_ids.push("cond");
  invalid(c.OperationDescriptorSchema,d);
});
test("typed control retains uncertain operations, per-kind limits and shared build ownership",()=>{
  assert.equal(c.ReleaseRequestSchema.safeParse(release()).success,true);
  const v=release();v.ledger_sequence=1;v.registered_operations=[{operation_id:id(50),kind:"embedding",parent_operation_id:null,correlation_id:"fixture-operation",sequence:1,registered_at_ms:0}];
  v.terminal_observations=[{operation_id:id(50),status:"uncertain",proof_id:null,reason:"partial_body"}];v.outstanding_by_kind.embedding=1;
  assert.equal(c.ReleaseRequestSchema.safeParse(v).success,true);
  invalid(c.ReleaseRequestSchema,{...v,resource_state:"released"});
  invalid(c.ReleaseRequestSchema,{...v,outstanding_by_kind:counts()});
  invalid(c.ReleaseRequestSchema,{...v,provider_terminal:true});
  invalid(c.OutstandingByKindSchema,{...counts(),generation:1,embedding:3});
  for(const [kind,max]of [["generation",1],["embedding",3],["sql_statement",1],["backend_callback",1],["cpu_stage",1],["shared_index_build",1]]){
    invalid(c.OutstandingByKindSchema,{...counts(),[kind]:max+1});
  }
  for(const event of ["http_complete","cancel_requested","lease_expired","worker_exit","health"]){
    invalid(c.TerminalProofSchema,{proof_id:id(60),operation_id:id(50),kind:"embedding",observation:event,observed_at_ms:1,body_digest:null,recovery_record_id:null});
  }
  const shared=release();shared.ledger_sequence=2;
  shared.registered_operations=[{operation_id:id(70),kind:"shared_index_build",parent_operation_id:null,correlation_id:"anchor",sequence:1,registered_at_ms:0},
    {operation_id:id(71),kind:"embedding",parent_operation_id:id(70),correlation_id:"child",sequence:2,registered_at_ms:0}];
  shared.outstanding_by_kind={...counts(),embedding:1,shared_index_build:1};
  shared.shared_build_ownership=[{anchor_operation_id:id(70),waiter_execution_ids:[id(6)],child_operation_ids:[id(71)]}];
  assert.equal(c.ReleaseRequestSchema.safeParse(shared).success,true);
  const withCpu=clone(shared);withCpu.ledger_sequence=3;
  withCpu.registered_operations.push({operation_id:id(72),kind:"cpu_stage",parent_operation_id:id(70),correlation_id:"cpu-child",sequence:3,registered_at_ms:0});
  withCpu.outstanding_by_kind.cpu_stage=1;withCpu.shared_build_ownership[0].child_operation_ids.push(id(72));
  assert.equal(c.ReleaseRequestSchema.safeParse(withCpu).success,true);
  invalid(c.ReleaseRequestSchema,{...shared,shared_build_ownership:[]});
  invalid(c.ReleaseRequestSchema,{...shared,ledger_sequence:3});
});
test("general/deterministic responses preserve truthful empty evidence and request class",()=>{
  const r=generalResponse();assert.equal(c.ChatResponseSchema.safeParse(r).success,true);
  for(const mutate of [v=>v.merchant_evidence_verified=true,v=>v.satisfied_fact_ids=["f1"],v=>v.confidence.signals.evidence=1,v=>v.generation.model_call_count=2,
    v=>v.authorized_plan_id=id(40),v=>v.handover_required=false,v=>v.confidence.score=1,v=>v.actions=[{}]]){
    const v=clone(r);mutate(v);invalid(c.ChatResponseSchema,v);
  }
  assert.equal(c.responseMatchesRequest(r,generalRequest()),true);
  assert.equal(c.responseMatchesRequest(r,merchantRequest()),false);
  invalid(c.ChatResponseSchema,{...r,response_class:"merchant_qa",decision:"answer",handover_required:false,reply:{text:"unproven",confidence:1}});
});
test("snapshot quantities, original hashes, query widths and strict errors are bounded",()=>{
  const variant={id:id(32),product_id:id(31),variant_name:"",sku:null,color:null,size:null,price:null,currency:null,stock_known:true,stock_qty:0,reserved_qty:null,available_qty:null,low_stock_threshold:null,status:"active"};
  assert.equal(c.VariantSchema.safeParse(variant).success,true);
  invalid(c.VariantSchema,{...variant,available_qty:0});
  assert.equal(c.VariantSchema.safeParse({...variant,reserved_qty:0,available_qty:0}).success,true);
  const text="ภาษาไทย\r\n",doc={document_id:id(80),merchant_id:id(1),source_type:"knowledge",source_id:id(81),source_field_identity:"content",builder_version:"fixture",chunker_version:"fixture",original_source_text:text,original_source_hash:hash(text),normalized_chunks:[]};
  assert.equal(c.OriginalDocumentSchema.safeParse(doc).success,true);invalid(c.OriginalDocumentSchema,{...doc,original_source_hash:hash(text.trim())});
  const q={...planBinding(),query_id:id(82),columns:["price"],rows:[{price:0}],truncated:false,completeness:{status:"complete",reasons:[],has_more:false,unknown_value_count:0,currency_scope:["THB"]},sources:[]};
  assert.equal(c.QueryResponseSchema.safeParse(q).success,true);
  invalid(c.QueryResponseSchema,{...q,rows:[{price:{nested:1}}]});
  invalid(c.QueryResponseSchema,{...q,columns:["currency"]});
  invalid(c.QueryResponseSchema,{...q,truncated:true});
  invalid(c.QueryRowSchema,{merchant_id:id(99)});
  const error={schema_version:c.CONTRACT_VERSION,error:{code:"DEPENDENCY_UNAVAILABLE",request_id:null,execution_id:null,retryable:false}};
  assert.equal(c.ErrorSchema.safeParse(error).success,true);
  invalid(c.ErrorSchema,{...error,error:{...error.error,stack:"secret"}});
});
test("documented shapes, required fields, enums and finite bounds match every exported schema",()=>{
  const {toJSONSchema}=require("zod"),doc=fs.readFileSync(path.resolve(__dirname,"../../../docs/api-contract/phase-2-draft.md"),"utf8");
  const definitions=JSON.parse([...doc.matchAll(/\x60\x60\x60json\s*([\s\S]*?)\x60\x60\x60/g)][0][1]).$defs;
  function compare(expected,actual,label){
    if(expected.$ref)return compare(definitions[expected.$ref.split("/").pop()],actual,label);
    const alternatives=expected.oneOf??expected.anyOf;
    if(alternatives){const target=actual.oneOf??actual.anyOf;assert.equal(target?.length,alternatives.length,label);alternatives.forEach((item,i)=>compare(item,target[i],label+"."+i));return;}
    if(expected.enum){const values=actual.enum??(actual.anyOf??actual.oneOf??[]).map(x=>x.const);assert.deepEqual(values,expected.enum,label);return;}
    for(const key of ["type","const","minLength","maxLength","minimum","maximum","minItems","maxItems","format"]){
      if(key in expected)assert.deepEqual(actual[key],expected[key],label+"."+key);
    }
    if(expected.pattern)assert.equal(actual.pattern===expected.pattern||(actual.allOf??[]).some(x=>x.pattern===expected.pattern),true,label+".pattern");
    if(expected.properties){
      assert.deepEqual(Object.keys(actual.properties).sort(),Object.keys(expected.properties).sort(),label+".properties");
      assert.deepEqual([...(actual.required??[])].sort(),[...expected.required].sort(),label+".required");
      assert.equal(actual.additionalProperties,false,label+".closed");
      for(const [key,value]of Object.entries(expected.properties))compare(value,actual.properties[key],label+"."+key);
    }
    if(expected.items)compare(expected.items,actual.items,label+"[]");
    if(expected.propertyNames)compare(expected.propertyNames,actual.propertyNames,label+".keys");
    if(expected.additionalProperties&&typeof expected.additionalProperties==="object")compare(expected.additionalProperties,actual.additionalProperties,label+".value");
    // uniqueItems/property-count and cross-field rules are runtime refinements;
    // exercised by behavior negatives instead of inferred from JSON Schema export.
  }
  for(const [name,definition]of Object.entries(definitions)){
    assert.ok(c[name+"Schema"],name);
    compare(definition,toJSONSchema(c[name+"Schema"],{unrepresentable:"any",target:"draft-2020-12"}),name);
  }
});
test("receipt spans, response facts and callback plans cannot be substituted",()=>{
  const d=descriptor(),binding=planBinding(d),text="literal fixture quote",s=span(text);
  const source={ref:"s1",receipt_id:id(90),merchant_id:id(1),source_type:"faq",source_id:id(91),product_id:null,variant_id:null,title:"Fixture",
    origin:"rag",knowledge_version:"fixture-v1",snapshot_id:id(92),content_hash:hash(text),execution_id:id(6),policy_identity:hash("policy"),policy_revision:"0",
    authorized_plan_id:binding.authorized_plan_id,descriptor_digest:binding.descriptor_digest,observed_at:"2026-11-28T00:00:00.000Z",
    provenance:{kind:"original_span",source_field_identity:"content",builder_version:"fixture",chunker_version:"fixture",original_source_hash:hash(text),normalized_chunk_hash:hash(text),chunk_id:id(93),original_spans:[s],normalized_spans:[s]}};
  assert.equal(c.SourceSchema.safeParse(source).success,true);
  const receipt={...binding,sources:[source]};
  assert.equal(c.EvidenceUseResponseSchema.safeParse(receipt).success,true);
  invalid(c.EvidenceUseResponseSchema,{...receipt,sources:[{...source,merchant_id:id(99)}]});
  const r={...generalResponse(),response_class:"merchant_qa",decision:"answer",reason_code:"SYNTHETIC_SHAPE_ONLY",reply:{text,confidence:1},
    confidence:{semantics:"acceptance_gate",score:1,threshold:0.65,level:"high",decision:"answer",reasons:[],signals:{intent:1,evidence:1,source_count:1}},
    sources:[source],claims:[{source_ref:"s1",kind:"exact_span",quote:text,required_fact_ids:["f1"],original_span:s,normalized_span:s}],
    authorized_plan_id:binding.authorized_plan_id,descriptor_digest:binding.descriptor_digest,satisfied_fact_ids:["f1"],merchant_evidence_verified:true,handover_required:false};
  assert.equal(c.ChatResponseSchema.safeParse(r).success,true);
  const forged=clone(r);forged.claims[0].original_span.start=1;forged.claims[0].original_span.end++;invalid(c.ChatResponseSchema,forged);
  invalid(c.ChatResponseSchema,{...r,satisfied_fact_ids:[]});
  invalid(c.ChatResponseSchema,{...r,sources:[{...source,policy_revision:"1"}]});
  invalid(c.ChatResponseSchema,{...r,sources:[source,clone(source)]});
  const scope={purpose:"chat_line",execution_id:id(6),merchant_id:id(1),channel_id:id(2),customer_id:id(4),conversation_id:id(3),inbound_message_id:id(5),policy_identity:hash("policy"),policy_revision:"0",owner:owner()};
  assert.equal(c.CheckpointRequestSchema.safeParse({schema_version:c.CONTRACT_VERSION,scope,stage:"authorize_operation",descriptor:d,candidate_sql_digest:d.sql_digest}).success,true);
  invalid(c.CheckpointRequestSchema,{schema_version:c.CONTRACT_VERSION,scope,stage:"authorize_operation",descriptor:d,candidate_sql_digest:hash("other SQL")});
  invalid(c.CheckpointRequestSchema,{schema_version:c.CONTRACT_VERSION,scope,stage:"before_retrieval",knowledge_version:null,plan_binding:null});
  invalid(c.CheckpointRequestSchema,{schema_version:c.CONTRACT_VERSION,scope,stage:"before_render",knowledge_version:"fixture",plan_binding:{...binding,execution_id:id(99)}});
  invalid(c.ExecutionScopeSchema,{purpose:"mcp_tool",execution_id:id(6),merchant_id:id(1),actor_user_id:id(4),actor_membership_id:id(8),session_authority_id:id(9),operation:"tool.unknown",policy_identity:hash("policy"),policy_revision:"0",owner:owner()});
});

}
