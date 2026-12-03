const { test }=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/conversation-management-api.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const api={};new Function('exports','require',code)(api,require);
const merchant='00000000-0000-4000-8000-000000000001',room='00000000-0000-4000-8000-000000000002',issue='00000000-0000-4000-8000-000000000003';
test('management reads are session-authenticated, tenant-scoped, cancellable and uncached',async t=>{
 const old=global.fetch,calls=[];t.after(()=>{global.fetch=old;});const controller=new AbortController();
 global.fetch=async(url,init)=>{calls.push({url,init});return Response.json({merchantId:merchant});};
 await api.getConversationDetail(merchant,room,controller.signal,issue);await api.getConversationStats(merchant,controller.signal);await api.getCustomerIssues(merchant,'waiting',2,15,controller.signal);
 assert.equal(calls.length,3);for(const{url,init}of calls){assert.ok(url.startsWith('/api/conversations/management/'));assert.equal(new URL(url,'http://local').searchParams.get('merchantId'),merchant);assert.equal(init.credentials,'same-origin');assert.equal(init.cache,'no-store');assert.equal(init.signal,controller.signal);}
 assert.equal(new URL(calls[0].url,'http://local').searchParams.get('issueId'),issue);assert.ok(calls[2].url.includes('status=waiting&page=2&pageSize=15'));
});
test('all mutations preserve server authority and put private drafts only in the request body',async t=>{
 const old=global.fetch,calls=[];t.after(()=>{global.fetch=old;});global.fetch=async(url,init)=>{calls.push({url,init});return Response.json({ok:true});};
 for(const action of ['takeover','return-to-ai','assign','resolve','note','favorite','read','send'])await api.changeConversation(merchant,room,action,{content:'private draft',requestId:issue,expectedRevision:2});
 assert.equal(calls.length,8);for(const{url,init}of calls){assert.equal(init.method,'POST');assert.ok(!url.includes('private'));assert.equal(JSON.parse(init.body).requestId,issue);assert.equal(JSON.parse(init.body).expectedRevision,2);assert.equal(init.credentials,'same-origin');}
});
test('invalid identities and foreign-tenant responses never populate conversation state',async t=>{
 const old=global.fetch;let calls=0;t.after(()=>{global.fetch=old;});global.fetch=async()=>{calls++;return Response.json({merchantId:issue});};
 await assert.rejects(async()=>api.getConversationDetail(merchant,'../../another-store'),e=>e.status===400);assert.equal(calls,0);
 await assert.rejects(api.getConversationStats(merchant),e=>e.status===404);
});
test('backend errors are finite and never display raw internal/provider details',async t=>{
 const old=global.fetch;t.after(()=>{global.fetch=old;});
 for(const status of [400,401,403,404,409,500]){global.fetch=async()=>new Response('private database/provider details',{status});await assert.rejects(api.getConversationDetail(merchant,room),e=>e.status===status&&!e.message.includes('private'));}
});
test('return failures show a safe actionable explanation from an allowlisted code',async t=>{
 const old=global.fetch;t.after(()=>global.fetch=old);for(const code of ['AI_DISABLED','AI_NOT_READY','AI_UNAVAILABLE','UNRESOLVED_ISSUE','CUSTOMER_BLOCKED','CONTROL_CHANGED']){global.fetch=async()=>Response.json({code,message:'SECRET PROVIDER DETAILS'},{status:409});await assert.rejects(api.changeConversation(merchant,room,'return-to-ai',{expectedRevision:2}),e=>e.status===409&&!e.message.includes('SECRET')&&e.message.length>20);}
});
