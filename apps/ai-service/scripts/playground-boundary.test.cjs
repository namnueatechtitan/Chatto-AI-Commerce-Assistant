const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const contract=require('@chatto/shared/ai-contract');
const {merchantRequest}=require('../../../packages/shared/scripts/ai-contract.test.cjs');
function testRequest(){const line=merchantRequest(),requestId=randomUUID();return{schema_version:contract.CONTRACT_VERSION,purpose:'ai_playground',request_id:requestId,merchant_id:line.merchant_id,conversation_id:randomUUID(),message:{...line.message,id:requestId,text:'FAQ'},ai_options:line.ai_options,policy:line.policy,ai_context:line.ai_context,execution:{id:line.execution.id,deadline_at_ms:Date.now()+45000,policy_identity:line.policy.identity,policy_revision:line.policy.revision,request_digest:'0'.repeat(64),purpose:'ai_playground',owner:{...line.execution.owner,runtime_id:'chatto-playground',worker_id:'playground'}},response_class:'merchant_qa'};}
test('explicit Playground wire scope is signed and cannot contain production LINE/customer identity',()=>{
 const request=testRequest();request.execution.request_digest=contract.requestDigest(request);assert.equal(contract.PlaygroundChatRequestSchema.safeParse(request).success,true);
 for(const mutate of [r=>r.channel_id=randomUUID(),r=>r.customer={id:randomUUID()},r=>r.execution.credential_revision=1,r=>r.execution.purpose='chat_line',r=>r.execution.owner.worker_id='line-worker',r=>r.message.text='tampered',r=>r.ai_context.merchant_settings.merchant_id=randomUUID()]){const wrong=structuredClone(request);mutate(wrong);assert.equal(contract.PlaygroundChatRequestSchema.safeParse(wrong).success,false);}
 assert.equal(contract.MerchantChatRequestSchema.safeParse(request).success,false);
});
test('test admission never fills or jumps the production queue',async()=>{
 const {QaAdmission,QaCapacityExceeded}=require('../dist/modules/qa/admission'),a=new QaAdmission(),signal=new AbortController().signal;
 const release=await a.acquire(signal);const waiting=a.acquire(signal);await assert.rejects(a.acquire(signal,false),QaCapacityExceeded);release();const next=await waiting;await assert.rejects(a.acquire(signal,false),QaCapacityExceeded);next();const testRelease=await a.acquire(signal,false);testRelease();
});
test('Playground transport requires service auth and rejects cross-purpose requests before model calls',async t=>{
 const previous={...process.env};t.after(()=>process.env=previous);Object.assign(process.env,{NODE_ENV:'test',AI_RUNTIME_ENABLED:'true',AI_LLM_PROVIDER:'ollama',AI_EMBEDDING_PROVIDER:'ollama',AI_SERVICE_TOKEN:'a'.repeat(64),INTERNAL_SERVICE_TOKEN:'b'.repeat(64)});
 const app=require('../dist/app').createApp(),server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>new Promise(r=>server.close(r)));const base=`http://127.0.0.1:${server.address().port}`;
 const request=testRequest();request.execution.request_digest=contract.requestDigest(request);const headers={'Content-Type':'application/json',Authorization:'Bearer '+'a'.repeat(64)};
 assert.equal((await fetch(base+'/local/playground',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)})).status,401);
 assert.equal((await fetch(base+'/local/playground',{method:'POST',headers,body:JSON.stringify(merchantRequest())})).status,400);
 assert.equal((await fetch(base+'/local/chat',{method:'POST',headers,body:JSON.stringify(request)})).status,400);
 assert.equal((await fetch(base+'/local/playground',{method:'POST',headers:{...headers,Origin:'https://foreign.test'},body:JSON.stringify(request)})).status,403);
});
