// Synthetic records, a restricted runtime role and provider doubles only.
const {randomUUID,randomBytes}=require('node:crypto');
const {PrismaClient}=require('@prisma/client');
const {Module,ValidationPipe}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {AuthSessionService}=require('../../dist/auth/auth-session.service');
const {readCookie}=require('../../dist/auth/auth-http');
const {MerchantsService,MerchantsController}=require('../../dist/modules/merchants.module');
const {StoreInformationService}=require('../../dist/modules/store-information/store-information.service');
const {StoreInformationController}=require('../../dist/modules/store-information/store-information.controller');
const {StaffManagementService}=require('../../dist/modules/store-information/staff-management.service');
const {StaffManagementController,StaffInvitationController}=require('../../dist/modules/store-information/staff-management.controller');
const {MerchantLineService}=require('../../dist/modules/merchant-line/merchant-line.service');
const {MerchantLineController}=require('../../dist/modules/merchant-line/merchant-line.controller');
const {MerchantLineGuard}=require('../../dist/modules/merchant-line/merchant-line.guard');
const {CredentialCipherService}=require('../../dist/security/credential-cipher.service');
const {ConversationManagementService}=require('../../dist/modules/conversations/conversation-management.service');
const {LineChannelRuntimeService}=require('../../dist/modules/line-webhooks/line-channel-runtime.service');
exports.createFixture=async function(port=0){
 const url=new URL(process.env.CHATTO_STORE_DB_URL||'http://invalid');
 if(process.env.CHATTO_STORE_DB_CONFIRMED!=='1'||url.hostname!=='127.0.0.1'||url.pathname!=='/chatto_store_test')throw Error('Disposable store database required');
 const admin=new PrismaClient({datasources:{db:{url:url.href}}}),runtime=new URL(url);runtime.username='chatto_api_runtime';runtime.password='synthetic-store-test';
 const db=new PrismaClient({datasources:{db:{url:runtime.href}}});
 process.env.WEB_URL='http://localhost:3007';process.env.LINE_CREDENTIAL_ACTIVE_KEY_ID='store-test';
 process.env.LINE_CREDENTIAL_KEYRING=JSON.stringify({'store-test':randomBytes(32).toString('base64')});
 const sessions=new AuthSessionService(db),merchants=new MerchantsService(db),information=new StoreInformationService(db,merchants),staff=new StaffManagementService(db),cipher=new CredentialCipherService();
 const roles={Owner:await admin.role.create({data:{name:'Owner',status:'active'}}),Staff:await admin.role.create({data:{name:'Staff',status:'active'}})};
 async function user(name){const row=await admin.user.create({data:{name,email:randomUUID()+'@example.test',googleId:randomUUID(),globalRole:'merchant_user'}});await admin.user.update({where:{id:row.id},data:{googleVerifiedEmail:row.email}});return{...row,token:await sessions.create(row.id)};}
 const owner=await user('Store Test Owner'),other=await user('Other Owner'),employee=await user('Store Test Staff');
 const platform=await admin.platform.upsert({where:{code:'line'},update:{},create:{code:'line',name:'LINE',status:'active'}});
 const stores=[],profiles=new Map();
 for(let i=0;i<2;i++){
  const merchant=await admin.merchant.create({data:{slug:randomUUID(),shopName:'ร้านทดสอบ '+(i?'B':'A'),businessCategory:'other',operatingHours:'เวลาที่บันทึกไว้เดิม'}});
  const membership=await admin.merchantUser.create({data:{userId:owner.id,merchantId:merchant.id,roleId:roles.Owner.id}});
  const id=randomUUID(),token='synthetic-store-'+id,botUserId='U'+randomBytes(16).toString('hex'),externalChannelId=String(Date.now())+i;
  const profile={botUserId,displayName:'LINE OA ทดสอบ '+(i?'B':'A'),pictureUrl:null,basicId:'@store'+i};profiles.set(token,profile);
  const channel=await admin.channel.create({data:{id,merchantId:merchant.id,platformId:platform.id,externalChannelId,channelName:profile.displayName,lineBasicId:profile.basicId,lineBotUserId:botUserId,lineProfileUpdatedAt:new Date(),lineProfileRefreshAfter:new Date(Date.now()+86400000),lineClaimedAt:new Date(),status:'CONNECTED',isConnected:true,credentialRevision:1,credentialsVerifiedAt:new Date(),webhookVerifiedAt:new Date(),accessTokenEncrypted:cipher.encrypt(token,{merchantId:merchant.id,channelId:id,field:'channelAccessToken'}),channelSecretEncrypted:cipher.encrypt(randomBytes(16).toString('hex'),{merchantId:merchant.id,channelId:id,field:'channelSecret'})}});
  stores.push({...merchant,channel,membership});
 }
 const member=await admin.merchantUser.create({data:{userId:employee.id,merchantId:stores[0].id,roleId:roles.Staff.id}});
 let providerCalls=0;
 const provider={botProfile:async token=>{providerCalls++;if(!profiles.has(token))throw Error('Unexpected test credential');return profiles.get(token);},verify:async input=>{providerCalls++;const p=profiles.get(input.channelAccessToken);if(!p)throw Error('Unexpected credential');return{botUserId:p.botUserId,profile:p};},push:async()=>{throw Error('Outbound customer messages forbidden in store tests');}};
 const line=new MerchantLineService(db,information,cipher,provider),management=new ConversationManagementService(db,new LineChannelRuntimeService(db,cipher),provider);
 class TestModule{};Module({controllers:[MerchantsController,StoreInformationController,StaffManagementController,StaffInvitationController,MerchantLineController],providers:[{provide:AuthSessionService,useValue:sessions},{provide:MerchantsService,useValue:merchants},{provide:StoreInformationService,useValue:information},{provide:StaffManagementService,useValue:staff},{provide:MerchantLineService,useValue:line},MerchantLineGuard]})(TestModule);
 const app=await NestFactory.create(TestModule,{logger:false});app.useGlobalPipes(new ValidationPipe({whitelist:true,transform:true}));
 app.use(async(req,res,next)=>{if(req.url==='/auth/profile'){try{return res.json(await sessions.profile(readCookie(req,'chatto_session')));}catch{return res.status(401).json({});}}if(req.url.includes('/activation/readiness'))return res.json({ready:false,aiEnabled:false,channel:{connected:true},checks:{knowledge:{productsCount:0,faqCount:0}},aiSummary:{assistantName:'Test AI'}});next();});
 await app.listen(port,'127.0.0.1');const base=await app.getUrl();
 const call=(path,token=owner.token,body,method=body===undefined?'GET':'POST',origin='http://localhost:3007')=>fetch(base+path,{method,headers:{Cookie:`chatto_session=${token}`,Origin:origin,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 return{app,admin,db,owner,other,employee,member,stores,roles,sessions,merchants,information,staff,line,management,user,call,providerCalls:()=>providerCalls,close:async()=>{await app.close();await db.$disconnect();await admin.$disconnect();}};
};
if(require.main===module)(async()=>{const f=await exports.createFixture(4027);const fs=require('node:fs');fs.mkdirSync('/workspace/build/store-management',{recursive:true});fs.writeFileSync('/workspace/build/store-management/fixture.json',JSON.stringify({stores:f.stores.map(({id})=>({id})),ownerToken:f.owner.token,staffToken:f.employee.token}));console.log('Isolated store fixture ready; no external provider calls');})().catch(e=>{console.error(e.message);process.exitCode=1;});
