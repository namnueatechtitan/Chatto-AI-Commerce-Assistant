const {test}=require('node:test'),assert=require('node:assert/strict');
const {merchantRequest}=require('../../../packages/shared/scripts/ai-contract.test.cjs');
const {QaEngine}=require('../../ai-service/dist/modules/qa/engine');
const {RequestBudget}=require('../../ai-service/dist/request-budget');
const {openingStatus}=require('../dist/modules/store-information/business-hours');
test('current opening answers quote backend facts, keep evidence/version/policy guards and avoid product embeddings',async()=>{
 const request=merchantRequest();request.message.text='ตอนนี้ร้านเปิดไหม';
 const status=openingStatus({individual:false,days:Array.from({length:7},()=>({open:false,start:'',end:''}))},'Asia/Bangkok');
 const text=`ณ ${status.evaluatedAt} (Asia/Bangkok) ร้านปิดอยู่ วันนี้ปิดทำการทั้งวัน`;
 request.ai_context.business_hours={text,evaluated_at:status.evaluatedAt,knowledge_version:'1'};
 let embeds=0;
 const model={generateJson:async(_instruction,input)=>input.evidence?{answerable:true,ambiguous:false,claims:[{source_id:input.evidence[0].source_id,quote:input.evidence[0].text}]}:{route:'rag',sql:null,search_query:'business opening hours'},embed:async()=>{embeds++;return[];}};
 const backend={version:async()=>'1',snapshot:async()=>({merchant_id:request.merchant_id,version:'1',products:{merchant_id:request.merchant_id,products:[]},knowledge_base:{merchant_id:request.merchant_id,knowledge_base:[]}})};
 async function answer(){const budget=new RequestBudget(Date.now()+10000);try{return await new QaEngine(model).answer(request,backend,budget);}finally{budget.dispose();}}
 const result=await answer();assert.equal(result.decision,'answer');assert.equal(result.reply.text.split('\n').slice(1).join('\n'),text);assert.equal(result.evidence[0].quote,text);assert.equal(embeds,0);
 request.ai_context.business_hours.knowledge_version='2';assert.equal((await answer()).reason_code,'STALE_BUSINESS_HOURS');
 request.ai_context.business_hours.knowledge_version='1';request.ai_context.business_hours.evaluated_at=new Date(Date.now()-120000).toISOString();assert.equal((await answer()).reason_code,'STALE_BUSINESS_HOURS');
 delete request.ai_context.business_hours;assert.equal((await answer()).reason_code,'BUSINESS_HOURS_UNAVAILABLE');
 request.policy.denied=true;assert.equal((await answer()).reason_code,'MERCHANT_POLICY_DENIED');
});
