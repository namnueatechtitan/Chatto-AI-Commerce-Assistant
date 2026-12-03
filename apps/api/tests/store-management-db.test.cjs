const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto');
const {createFixture}=require('./helpers/store-management-fixture.cjs');
const {openingStatus,validateSchedule}=require('../dist/modules/store-information/business-hours');
const {defaultStaffPermissions}=require('../dist/modules/store-information/merchant-permissions');
test('Store Management: actual Nest + PostgreSQL under restricted runtime role',async t=>{
 const f=await createFixture();t.after(f.close);const a=f.stores[0],b=f.stores[1],path=`/merchants/${a.id}`,invitePath='/merchants/staff-invitations';
 const check=async(p,token,body,status,method)=>{const r=await f.call(p,token,body,method);assert.equal(r.status,status,`${method||'request'} ${p}: ${await r.clone().text()}`);return r.json();};
 await t.test('real persistence, deterministic timezones, private contacts and knowledge revision',async()=>{
  const before=await f.admin.merchantKnowledgeRevision.findUnique({where:{merchantId:a.id}});
  const schedule={individual:false,days:Array.from({length:7},(_,i)=>({open:i<5,start:i<5?'09:15':'',end:i<5?'18:30':''}))};
  const input={shopName:'ร้านภาษาไทย',businessCategory:'other',operatingHours:'เดิม',revision:0,description:'คำอธิบายร้าน',phone:'0812345678',email:'private@example.test',address:'ที่อยู่เผยแพร่',businessSchedule:schedule,timeZone:'Asia/Bangkok',publicContacts:{phone:false,email:false,address:true}};
  const saved=await check(path+'/information',f.owner.token,input,200,'PATCH');assert.equal(saved.merchant.businessSchedule.days[0].start,'09:15');assert.equal((await check(path+'/information',f.owner.token,undefined,200)).merchant.shopName,input.shopName);
  const doc=await f.admin.knowledgeBaseDocument.findFirstOrThrow({where:{merchantId:a.id,type:'store_profile'}});assert.ok(doc.content.includes('ที่อยู่เผยแพร่'));assert.ok(!doc.content.includes(input.phone));assert.ok(!doc.content.includes(input.email));
  assert.ok((await f.admin.merchantKnowledgeRevision.findUniqueOrThrow({where:{merchantId:a.id}})).revision>(before?.revision??0n));
  await check(path+'/information',f.owner.token,input,409,'PATCH');
  await check(path+'/information',f.employee.token,{...input,revision:1},403,'PATCH');await check(path+'/information',f.other.token,undefined,404);
  await check(path+'/information',f.owner.token,{...input,revision:1,timeZone:'Invalid/Zone'},400,'PATCH');await check(path+'/information',f.owner.token,{...input,revision:1,businessSchedule:{...schedule,days:schedule.days.map(d=>({...d,start:'22:00',end:'05:00'}))}},400,'PATCH');
  assert.equal(openingStatus(schedule,'Asia/Bangkok',new Date('2026-12-03T02:15:00Z')).open,true);assert.equal(openingStatus(schedule,'Asia/Bangkok',new Date('2026-12-03T11:30:00Z')).open,false);assert.equal(openingStatus(schedule,'Asia/Bangkok',new Date('2026-12-06T04:00:00Z')).open,false);assert.equal(openingStatus(null,'Asia/Bangkok').known,false);
  const different=structuredClone(schedule);different.days[2].start='10:00';assert.throws(()=>validateSchedule(different,'Asia/Bangkok'));await check(path+'/information/opening-status',f.employee.token,undefined,200);
  const {MerchantAiSettingsService}=require('../dist/modules/merchant-ai-settings/merchant-ai-settings.service');
  const {LocalAiAuthorityService}=require('../dist/modules/ai-integration/local-ai-authority.service');
  const settings=new MerchantAiSettingsService(f.db,f.information),authority=new LocalAiAuthorityService(f.db,settings),activatedAt=new Date();
  await f.admin.aiSetting.create({data:{merchantId:a.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:activatedAt}});
  const customer=await f.admin.customer.create({data:{merchantId:a.id,channelId:a.channel.id,externalUserId:randomUUID()}}),eventId=randomUUID();
  const room=await f.admin.conversation.create({data:{merchantId:a.id,channelId:a.channel.id,customerId:customer.id,status:'AI_ACTIVE'}});
  const message=await f.admin.message.create({data:{merchantId:a.id,conversationId:room.id,senderType:'CUSTOMER',messageType:'TEXT',content:'ตอนนี้ร้านเปิดไหม',metadata:{line:{sourceWebhookEventId:eventId}}}});
  await f.admin.lineWebhookEvent.create({data:{merchantId:a.id,channelId:a.channel.id,webhookEventId:eventId,eventType:'message',rawPayload:{phase:'ai_started'}}});
  const issued=await authority.issue({merchantId:a.id,channelId:a.channel.id,customerId:customer.id,conversationId:room.id,messageId:message.id,eventId,revision:1,activationEpoch:activatedAt.toISOString()},new Date(Date.now()+15000));
  assert.ok(issued.request.ai_context.business_hours.text.includes('Asia/Bangkok'));assert.ok(issued.request.ai_context.business_hours.text.includes('ร้าน'));assert.ok(!JSON.stringify(issued.request).includes(input.email));
  const knowledgeVersion=(await f.admin.merchantKnowledgeRevision.findUniqueOrThrow({where:{merchantId:a.id}})).revision.toString();assert.equal(issued.request.ai_context.business_hours.knowledge_version,knowledgeVersion);
 });
 await t.test('invites are hashed, scoped, explicit, verified Google, expiring and single-use',async()=>{
  const user=await f.user('Invited Workspace User');const result=await check(path+'/staff/invite',f.owner.token,{email:user.email},201);assert.equal(result.emailSent,false);
  const stored=await f.admin.staffInvitation.findUniqueOrThrow({where:{id:result.id}});assert.equal(stored.tokenHash,createHash('sha256').update(result.token).digest('hex'));assert.ok(!JSON.stringify(stored).includes(result.token));
  await check(invitePath+'/inspect','',{token:result.token},201);assert.equal((await f.admin.staffInvitation.findUniqueOrThrow({where:{id:result.id}})).status,'PENDING');
  await check(path+'/staff/invite',f.owner.token,{email:user.email},409);await check(invitePath+'/accept',f.other.token,{token:result.token},403);
  const accepted=await check(invitePath+'/accept',user.token,{token:result.token},201);assert.equal(accepted.merchantId,a.id);await check(invitePath+'/accept',user.token,{token:result.token},404);
  assert.equal((await f.db.merchantUser.findUniqueOrThrow({where:{merchantId_userId:{merchantId:a.id,userId:user.id}}})).status,'ACTIVE');await check(`/merchants/${b.id}/staff/invite`,f.owner.token,{email:user.email},409);
  const next=await f.user('Revoked invite');const revoked=await check(path+'/staff/invite',f.owner.token,{email:next.email},201);await check(path+`/staff/${revoked.id}/revoke`,f.owner.token,{},201);await check(invitePath+'/accept',next.token,{token:revoked.token},404);
  const expired=await check(path+'/staff/invite',f.owner.token,{email:next.email},201);await f.admin.staffInvitation.update({where:{id:expired.id},data:{expiresAt:new Date(0)}});await check(invitePath+'/accept',next.token,{token:expired.token},404);
  await check(path+'/staff/invite',f.employee.token,{email:next.email},403);await check(path+'/staff',f.other.token,undefined,404);await check(path+'/staff',f.employee.token,undefined,403);
  assert.equal((await f.call(path+'/staff/invite',f.owner.token,{email:next.email},'POST','https://foreign.test')).status,403);await check(path+'/staff','',undefined,401);
 });
 await t.test('concurrent acceptance into two stores permits only one active Staff membership',async()=>{
  const user=await f.user('Concurrent Staff');const [x,y]=await Promise.all([f.staff.invite(f.owner.id,a.id,user.email),f.staff.invite(f.owner.id,b.id,user.email)]);
  const results=await Promise.allSettled([f.staff.accept(user.id,x.token),f.staff.accept(user.id,y.token)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(await f.db.merchantUser.count({where:{userId:user.id,status:'ACTIVE',role:{name:'Staff'}}}),1);
 });
 await t.test('live-session permission revocation, owner immunity, tenant isolation, no sensitive delegation',async()=>{
  await f.management.member(f.db,f.employee.id,a.id);const permissions={...defaultStaffPermissions,'chat.manage':false};
  await check(path+'/staff/permissions',f.employee.token,{revision:0,permissions},403);await check(path+'/staff/permissions',f.owner.token,{revision:0,permissions:{...permissions,'staff.manage':true}},400);
  await check(path+'/staff/permissions',f.owner.token,{revision:0,permissions},201);await check(path+'/staff/permissions',f.owner.token,{revision:0,permissions},409);
  await assert.rejects(f.management.member(f.db,f.employee.id,a.id),e=>e.getStatus()===403);await assert.rejects(f.merchants.findForMember(f.employee.id,a.id,'chat.manage'),e=>e.getStatus()===403);await f.management.member(f.db,f.owner.id,a.id);
  assert.equal((await f.merchants.findForUser(f.employee.id))[0].permissions['chat.manage'],false);await check(`/merchants/${b.id}/information`,f.employee.token,undefined,404);
  await check(`/merchants/${b.id}/staff/permissions`,f.employee.token,{revision:0,permissions},404);await f.staff.permissions(f.owner.id,a.id,1,defaultStaffPermissions);
 });
 await t.test('removal preserves user, history and human ownership, reassigning to Owner',async()=>{
  const customer=await f.admin.customer.create({data:{merchantId:a.id,channelId:a.channel.id,externalUserId:randomUUID()}});
  const room=await f.admin.conversation.create({data:{merchantId:a.id,channelId:a.channel.id,customerId:customer.id,status:'HUMAN_ACTIVE',assignedStaffId:f.member.id}});
  await f.admin.handoverTicket.create({data:{merchantId:a.id,conversationId:room.id,customerId:customer.id,reason:'Synthetic removal test',status:'IN_PROGRESS',assignedMerchantUserId:f.member.id}});
  await check(path+`/staff/${a.membership.id}/remove`,f.owner.token,{},403);await check(path+`/staff/${f.member.id}/remove`,f.owner.token,{},201);
  const after=await f.db.conversation.findUniqueOrThrow({where:{id:room.id}});assert.equal(after.status,'HUMAN_ACTIVE');assert.equal(after.assignedStaffId,a.membership.id);assert.equal(after.controlRevision,room.controlRevision+1);assert.ok(await f.db.user.findUnique({where:{id:f.employee.id}}));await assert.rejects(f.management.member(f.db,f.employee.id,a.id),e=>e.getStatus()===404);
  const audits=await f.db.aiActionLog.findMany({where:{merchantId:a.id}});assert.ok(audits.some(row=>row.actionType==='STAFF_REMOVED'));assert.ok(!JSON.stringify(audits).includes('tokenHash'));
 });
 await t.test('existing LINE data/profile, cross-tenant protection, no secret exposure or provider calls',async()=>{
  const profile=await check(path+'/line-channel/profile',f.owner.token,undefined,200);assert.equal(profile.basicId,'@store0');assert.equal(profile.displayName,'LINE OA ทดสอบ A');
  const config=await check(path+'/line-channel',f.owner.token,undefined,200);assert.equal(config.current.isConnected,true);assert.ok(!JSON.stringify(config).includes('Encrypted'));assert.ok(!JSON.stringify(config).includes('synthetic-store-'));assert.equal(f.providerCalls(),0);
  await check(path+'/line-channel',f.other.token,undefined,404);await check(path+'/line-channel',f.employee.token,undefined,404);
 });
});
