// Isolated disposable database + actual Nest controllers. Never runs against the app database or LINE.
const { randomUUID, randomBytes } = require('node:crypto'), fs = require('node:fs');
const { PrismaClient } = require('@prisma/client'), { NestFactory } = require('@nestjs/core'), { Module } = require('@nestjs/common');
const { AuthSessionService } = require('../../dist/auth/auth-session.service');
const { readCookie } = require('../../dist/auth/auth-http');
const { MerchantsService } = require('../../dist/modules/merchants.module');
const { ConversationsService } = require('../../dist/modules/conversations/conversations.service');
const { ConversationsController } = require('../../dist/modules/conversations/conversations.controller');
const { ConversationManagementService } = require('../../dist/modules/conversations/conversation-management.service');
const { ConversationManagementController } = require('../../dist/modules/conversations/conversation-management.controller');
const { LineChannelRuntimeService } = require('../../dist/modules/line-webhooks/line-channel-runtime.service');
const { CredentialCipherService } = require('../../dist/security/credential-cipher.service');
(async()=>{
 const value=process.env.CHATTO_MANAGEMENT_DB_URL,url=new URL(value);
 if(process.env.CHATTO_MANAGEMENT_DB_CONFIRMED!=='1'||url.hostname!=='127.0.0.1'||url.pathname!=='/chatto_conversations_test')throw Error('Disposable database required');
 const admin=new PrismaClient({datasources:{db:{url:value}}});const runtimeUrl=new URL(url);runtimeUrl.username='chatto_api_runtime';runtimeUrl.password=process.env.CHATTO_MANAGEMENT_RUNTIME_PASSWORD||'synthetic-conversation-test';
 const db=new PrismaClient({datasources:{db:{url:runtimeUrl.href}}});
 process.env.LINE_REPLY_ENABLED='true';process.env.LINE_CREDENTIAL_ACTIVE_KEY_ID='ui-test';process.env.LINE_CREDENTIAL_KEYRING=JSON.stringify({'ui-test':randomBytes(32).toString('base64')});process.env.WEB_URL='http://localhost:3007';
 const cipher=new CredentialCipherService(),sessions=new AuthSessionService(db),merchants=new MerchantsService(db);
 const ownerRole=await admin.role.create({data:{name:'Owner',status:'active'}}),staffRole=await admin.role.create({data:{name:'Staff',status:'active'}});
 const owner=await admin.user.create({data:{name:'Merchant Test Owner',globalRole:'merchant_user'}}),staff=await admin.user.create({data:{name:'Merchant Test Staff',globalRole:'merchant_user'}});
 const platform=await admin.platform.findUniqueOrThrow({where:{code:'line'}}),stores=[],rooms=[];
 const now=Date.now();
 for(let storeIndex=0;storeIndex<2;storeIndex++){
  const merchant=await admin.merchant.create({data:{shopName:`ร้านทดสอบ ${storeIndex?'B':'A'}`,slug:randomUUID(),businessCategory:'other',operatingHours:'09:00-18:00'}});
  await admin.aiSetting.create({data:{merchantId:merchant.id,botName:'Fixture AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
  const member=await admin.merchantUser.create({data:{merchantId:merchant.id,userId:owner.id,roleId:ownerRole.id}});
  if(!storeIndex)await admin.merchantUser.create({data:{merchantId:merchant.id,userId:staff.id,roleId:staffRole.id}});
  const channelId=randomUUID();
  const channel=await admin.channel.create({data:{id:channelId,merchantId:merchant.id,platformId:platform.id,externalChannelId:String(Date.now())+storeIndex,channelName:`LINE OA ทดสอบ ${storeIndex?'B':'A'}`,
   status:'CONNECTED',isConnected:true,credentialRevision:1,credentialsVerifiedAt:new Date(),webhookVerifiedAt:new Date(),lineClaimedAt:new Date(),lineBotUserId:'U'+randomBytes(16).toString('hex'),
   accessTokenEncrypted:cipher.encrypt('synthetic-ui-token-'+channelId,{merchantId:merchant.id,channelId,field:'channelAccessToken'}),channelSecretEncrypted:cipher.encrypt(randomBytes(16).toString('hex'),{merchantId:merchant.id,channelId,field:'channelSecret'})}});
  const own=[];
  for(let i=0;i<(storeIndex?2:18);i++){
   const customer=await admin.customer.create({data:{merchantId:merchant.id,channelId,externalUserId:'U'+randomBytes(16).toString('hex'),displayName:`ลูกค้าทดสอบ ${storeIndex?'B':'A'} ${i+1}`,email:i?null:'customer@example.test',phone:i?null:'0000000000'}});
   const status=i===3?'AI_ACTIVE':i%3===1?'HUMAN_ACTIVE':i%3===2?'RESOLVED':'HANDOVER_REQUESTED';
   const room=await admin.conversation.create({data:{merchantId:merchant.id,customerId:customer.id,channelId,status,assignedStaffId:status==='HUMAN_ACTIVE'?member.id:null}});
   const count=i?4:110;
   for(let j=0;j<count;j++)await admin.message.create({data:{merchantId:merchant.id,conversationId:room.id,senderType:j%3?'CUSTOMER':'AI',messageType:'TEXT',content:j%3?`ข้อความลูกค้า ${storeIndex?'B':'A'} ${i+1} · ${j+1}`:`คำตอบ AI ที่บันทึกไว้ ${j+1}`,createdAt:new Date(now-i*60000-(count-j)*30000),metadata:j%3?{}:{line:{delivery:'delivered'}}}});
   let ticket=null;
   if(status!=='AI_ACTIVE')ticket=await admin.handoverTicket.create({data:{merchantId:merchant.id,conversationId:room.id,customerId:customer.id,reason:i%2?'ต้องการผู้ดูแล':'สอบถามรายละเอียดเพิ่มเติม',aiSummary:'สรุปที่บันทึกไว้จากข้อมูลทดสอบ: ลูกค้าต้องการให้ผู้ดูแลช่วยตรวจสอบข้อมูล',status:status==='HANDOVER_REQUESTED'?'OPEN':status==='HUMAN_ACTIVE'?'IN_PROGRESS':'RESOLVED',assignedMerchantUserId:status==='HUMAN_ACTIVE'?member.id:null,createdAt:new Date(now-i*60000-15000)}});
   own.push({id:room.id,customerId:customer.id,ticketId:ticket?.id,status});
  }
  stores.push({id:merchant.id,channelId,name:merchant.shopName});rooms.push(own);
 }
 let delivery='delivered',expired=false,pushes=0,aiAvailable=true;
 const provider={push:async()=>{pushes++;return{outcome:delivery,statusCode:delivery==='rejected'?400:200};}};
 const runtime=new LineChannelRuntimeService(db,cipher),management=new ConversationManagementService(db,runtime,provider,{assertReady:async()=>{if(!aiAvailable)throw new (require('@nestjs/common').ServiceUnavailableException)({code:'AI_UNAVAILABLE'});}}),inbox=new ConversationsService(db,merchants,{schedule(){}});
 class TestModule{};Module({controllers:[ConversationsController,ConversationManagementController],providers:[{provide:AuthSessionService,useValue:sessions},{provide:ConversationsService,useValue:inbox},{provide:ConversationManagementService,useValue:management}]})(TestModule);
 const app=await NestFactory.create(TestModule,{logger:false});
 app.use(async(req,res,next)=>{
  const requestUrl=new URL(req.url,'http://fixture');
  if(requestUrl.pathname==='/__fixture/add'){
   const index=Number(requestUrl.searchParams.get('store')||0),room=rooms[index][0];
   const message=await admin.message.create({data:{merchantId:stores[index].id,conversationId:room.id,senderType:'CUSTOMER',messageType:'TEXT',content:'Polling incoming message',createdAt:new Date()}});return res.json({ok:true,id:message.id});
  }
  if(requestUrl.pathname==='/__fixture/delivery'){if(requestUrl.searchParams.has('value'))delivery=requestUrl.searchParams.get('value');return res.json({pushes});}
  if(requestUrl.pathname==='/__fixture/expire'){expired=true;return res.json({ok:true});}
  if(requestUrl.pathname==='/__fixture/ai'){aiAvailable=requestUrl.searchParams.get('available')!=='0';return res.json({ok:true});}
  if(expired)return res.status(401).json({});
  try{
   if(requestUrl.pathname==='/auth/profile')return res.json(await sessions.profile(readCookie(req,'chatto_session')));
   if(requestUrl.pathname==='/merchants'){const{user}=await sessions.profile(readCookie(req,'chatto_session'));return res.json({memberships:await merchants.findForUser(user.id)});}
   const match=/^\/merchants\/([^/]+)\/(activation\/readiness|line-channel\/profile)$/.exec(requestUrl.pathname);
   if(match){const{user}=await sessions.profile(readCookie(req,'chatto_session'));const{merchant}=await merchants.findForMember(user.id,match[1]);
    if(match[2]==='line-channel/profile'){const channel=await db.channel.findFirst({where:{merchantId:merchant.id,status:'CONNECTED'}});return res.json({merchantId:merchant.id,channelId:channel.id,displayName:channel.channelName,pictureUrl:null,basicId:null,updatedAt:new Date().toISOString()});}
    return res.json({merchantId:merchant.id,ready:true,aiEnabled:true,activatedAt:new Date().toISOString(),channel:{connected:true},checks:{knowledge:{productsCount:0,faqCount:0}},aiSummary:{assistantName:'Test AI'}});
   }
   next();
  }catch{return res.status(404).json({});}
 });
 await app.listen(4027,'127.0.0.1');
 const metadata={stores,rooms,ownerToken:await sessions.create(owner.id),staffToken:await sessions.create(staff.id)};
 const output='/workspace/'+(process.env.CHATTO_CONVERSATION_TEST_OUTPUT||'build/conversation-management');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(output+'/fixture.json',JSON.stringify(metadata));
 console.log('Isolated conversation fixture ready; no live provider calls');
})().catch(error=>{console.error('Fixture startup failed:',error.message);process.exitCode=1;});
