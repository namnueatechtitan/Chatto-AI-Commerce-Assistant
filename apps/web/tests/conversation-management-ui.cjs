// Actual Nest/Prisma fixture service and production Next build. No real provider or customer calls.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,process.env.CHATTO_CONVERSATION_TEST_OUTPUT||'build/conversation-management'),web=path.join(root,'apps/web'),origin='http://localhost:3007';
let next,chrome,socket,send,evaluate;const errors=[],results=[];
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function ready(check,label,timeout=20000){const until=Date.now()+timeout;while(Date.now()<until){try{if(await check())return;}catch{}await pause(100);}throw Error('Timed out: '+label);}
(async()=>{
 const meta=JSON.parse(await fs.readFile(path.join(out,'fixture.json'),'utf8'));await fs.mkdir(out,{recursive:true});
 next=spawn(process.execPath,[path.join(web,'node_modules/next/dist/bin/next'),'start','-p','3007'],{cwd:web,env:{...process.env,NEXT_BUILD_DIR:process.env.NEXT_BUILD_DIR||'.next-conversations-tests',API_INTERNAL_BASE_URL:'http://127.0.0.1:4027'},windowsHide:true,stdio:'ignore'});
 await ready(async()=>(await fetch(origin+'/login')).ok,'Next production server');
 chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu',...(process.platform==='linux'?['--no-sandbox']:[]),'--no-first-run','--remote-debugging-port=9345','--user-data-dir='+path.join(out,'browser-'+process.pid),'about:blank'],{windowsHide:true,stdio:'ignore'});
 await ready(async()=>(await fetch('http://127.0.0.1:9345/json/version')).ok,'Chromium');
 const target=await(await fetch('http://127.0.0.1:9345/json/new?about:blank',{method:'PUT'})).json();socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
 let sequence=0;const pending=new Map();socket.addEventListener('message',({data})=>{const message=JSON.parse(data);if(pending.has(message.id)){const callback=pending.get(message.id);pending.delete(message.id);clearTimeout(callback.timer);message.error?callback.reject(Error(message.error.message)):callback.resolve(message.result);}if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description??message.params.exceptionDetails.text);});
 send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
 evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.text);return result.result.value;};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 const cookie=token=>send('Network.setCookie',{name:'chatto_session',value:token,url:origin,httpOnly:true,sameSite:'Lax'});await cookie(meta.ownerToken);
 const a=meta.stores[0],b=meta.stores[1],room=meta.rooms[0][0];
 const url=(store=a,conversation=room.id,issues=false)=>`/dashboard/conversations?merchantId=${store.id}${conversation?'&conversation='+conversation:''}${issues?'&tab=issues':''}`;
 async function goto(route){const nav=await send('Page.navigate',{url:origin+route});if(nav.loaderId)await ready(async()=>{const tree=await send('Page.getFrameTree');return tree.frameTree.frame.loaderId===nav.loaderId;},'document committed');await ready(()=>evaluate(`location.pathname==='/dashboard/conversations'&&location.search===${JSON.stringify(new URL(route,origin).search)}&&document.readyState==='complete'&&!!document.querySelector('nav[aria-label="หน้าจัดการการสนทนา"]')`),'conversation route');await pause(200);}
 const click=async selector=>{await evaluate(`document.querySelector(${JSON.stringify(selector)}).click();true`);await pause(70);};
 const fill=async(selector,value)=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 const namedClick=async text=>{await ready(()=>evaluate(`[...document.querySelectorAll('button')].some(e=>e.textContent===${JSON.stringify(text)}&&!e.disabled)`),'enabled '+text);await evaluate(`[...document.querySelectorAll('button')].find(e=>e.textContent===${JSON.stringify(text)}&&!e.disabled).click();true`);await pause(70);};
 const screenshot=async name=>{const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(image.data,'base64'));};
 const measure=()=>evaluate(`(()=>{const visible=e=>!!e.getClientRects().length;return{width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('main *')].filter(e=>visible(e)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX==='visible'&&!['INPUT','TEXTAREA','SVG','PATH'].includes(e.tagName)).map(e=>({tag:e.tagName,class:String(e.className),client:e.clientWidth,scroll:e.scrollWidth})).slice(0,10)}})()`);
 if(process.env.CHATTO_RETURN_WORKFLOW_UI_ONLY==='1'){
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1024,deviceScaleFactor:1,mobile:false});
  const detail=id=>evaluate(`fetch('/api/conversations/management/${id}?merchantId=${a.id}').then(r=>r.json())`);
  const composerReady=()=>ready(()=>evaluate("!!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')"),'composer ready');
  async function confirmReturn(id,label){
   const before=await detail(id);assert.notEqual(before.status,'AI_ACTIVE');await namedClick('ส่งกลับให้ AI ดูแล');
   await ready(()=>evaluate("!!document.querySelector('dialog[open]')"),'confirmation open');
   assert.equal(await evaluate("document.querySelector('dialog[open] h2').textContent"),'ส่งกลับให้ AI ดูแลลูกค้า?');
   assert.equal(await evaluate("document.querySelector('dialog[open] > p').textContent"),'Chatto AI จะกลับมาตอบข้อความใหม่โดยอัตโนมัติ โดยใช้บริบทการสนทนาเดิม คุณสามารถรับช่วงต่ออีกครั้งได้ทุกเมื่อ');
   if(before.unresolvedIssueCount>0){
    assert.ok(await evaluate("!document.querySelector('dialog[open] [role=status]')"),'unresolved issue warning is hidden');
    assert.ok(await evaluate("[...document.querySelectorAll('dialog[open] button')].some(e=>e.textContent==='ยืนยัน'&&!e.disabled)"));
   }
   await screenshot(label+'-confirmation');await namedClick('ยืนยัน');
   await ready(()=>evaluate("!document.querySelector('dialog[open]')&&document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')?.disabled"),'return completes');
   const after=await detail(id);assert.equal(after.status,'AI_ACTIVE');assert.equal(after.assignee,null);assert.equal(after.permissions.canReturnToAi,false);assert.equal(after.controlRevision,before.controlRevision+1);
   assert.deepEqual(after.issue,before.issue);assert.equal(after.unresolvedIssueCount,before.unresolvedIssueCount);
   results.push({label,status:'PASS',preservedIssue:after.issue?.status??null});
  }
  const pending=meta.rooms[0][0];await cookie(meta.ownerToken);await goto(url(a,pending.id));await composerReady();
  await namedClick('ส่งกลับให้ AI ดูแล');await namedClick('ยกเลิก');assert.equal((await detail(pending.id)).status,'HANDOVER_REQUESTED');
  await confirmReturn(pending.id,'owner-pending-issue');
  const assigned=meta.rooms[0][6];await cookie(meta.staffToken);await goto(url(a,assigned.id));await composerReady();
  await namedClick('รับช่วงต่อ');await ready(()=>evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'assigned Staff takeover');
  await confirmReturn(assigned.id,'assigned-staff');
  await evaluate("document.querySelector('details[class*=resolve]').open=true;true");await namedClick('ยืนยันแก้ไขแล้ว');
  await ready(async()=>{const value=await detail(assigned.id);return value.issue.status==='RESOLVED'&&value.status==='AI_ACTIVE';},'ticket resolved independently while AI active');
  const unassigned=meta.rooms[0][1];await goto(url(a,unassigned.id));await composerReady();
  assert.ok(await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'unassigned Staff cannot send');
  await confirmReturn(unassigned.id,'unassigned-staff');await goto(url(a,unassigned.id));await composerReady();assert.equal((await detail(unassigned.id)).issue.status,'IN_PROGRESS');
  assert.equal(await evaluate(`fetch('/api/conversations/management/${unassigned.id}/return-to-ai?merchantId=${b.id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:1})}).then(r=>r.status)`),404);
  const ownedByStaff=meta.rooms[0][9];await goto(url(a,ownedByStaff.id));await composerReady();await namedClick('รับช่วงต่อ');
  await ready(()=>evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'Staff owns room');
  await cookie(meta.ownerToken);await goto(url(a,ownedByStaff.id));await composerReady();await confirmReturn(ownedByStaff.id,'unassigned-owner');
  await send('Page.navigate',{url:origin+'/dashboard?merchantId='+a.id});
  await ready(()=>evaluate("!!document.querySelector('section[aria-label=\"ประวัติการสนทนา\"] header')"),'mini chat ready');
  await click(`[data-conversation-id="${pending.id}"]`);await ready(()=>evaluate("document.querySelector('section[aria-label=\"ประวัติการสนทนา\"] header strong')?.textContent==='ลูกค้าทดสอบ A 1'"),'exact mini room selected');
  await namedClick('รับช่วงต่อ');await ready(()=>evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'mini takes over');
  await confirmReturn(pending.id,'mini-chat-unresolved');
  const normal=meta.rooms[0][3];await goto(url(a,normal.id));await composerReady();await namedClick('รับช่วงต่อ');
  await fetch('http://127.0.0.1:4027/__fixture/ai?available=0');await namedClick('ส่งกลับให้ AI ดูแล');await namedClick('ยืนยัน');
  await ready(()=>evaluate("document.querySelector('dialog[open] [role=alert]')?.innerText.includes('บริการ AI ยังไม่พร้อมใช้งาน')"),'readiness failure retained');
  assert.equal((await detail(normal.id)).status,'HUMAN_ACTIVE');await fetch('http://127.0.0.1:4027/__fixture/ai?available=1');await namedClick('ยกเลิก');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await confirmReturn(normal.id,'mobile-return');
  assert.ok((await measure()).scrollWidth<=390);assert.equal(errors.length,0);
  assert.equal((await(await fetch('http://127.0.0.1:4027/__fixture/delivery')).json()).pushes,0);
  await fs.writeFile(path.join(out,'return-workflow-results.json'),JSON.stringify({status:'PASS',fixtureOnly:true,realDatabase:true,realProvider:false,results,errors},null,2));
  console.log(JSON.stringify({status:'PASS',returnWorkflows:results.length,runtimeErrors:errors.length,liveProviderCalls:0}));return;
 }
 if(process.env.CHATTO_AI_AVATAR_ONLY==='1'){
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await goto(url());
  const checkAvatar=async label=>{await ready(()=>evaluate("Array.from(document.querySelectorAll('[data-sender=AI] img')).some(e=>e.complete&&e.naturalWidth>0)"),label+' AI avatar');assert.ok(await evaluate("Array.from(document.querySelectorAll('[data-sender=AI] img')).every(e=>decodeURIComponent(e.currentSrc).includes('/images/onboarding/hero.png')&&e.getBoundingClientRect().width===e.getBoundingClientRect().height&&getComputedStyle(e).objectFit==='contain')"));assert.ok(await evaluate("!Array.from(document.querySelectorAll('[data-sender=CUSTOMER] img,aside[aria-label=\"แถบเมนูร้านค้า\"] img,summary[aria-label^=\"บัญชี\"] img')).some(e=>decodeURIComponent(e.currentSrc).includes('/images/onboarding/hero.png'))"),'non-AI profiles remain distinct');assert.ok(await evaluate("document.querySelector('[data-sender=AI]').innerText.includes('Chatto')&&document.querySelector('[data-sender=AI] p').textContent.startsWith('คำตอบ AI ที่บันทึกไว้')"),'historical content unchanged, only AI identity presentation updated');assert.ok((await measure()).scrollWidth<=1440);};
  await checkAvatar('All Chat');await screenshot('all-chat-ai-avatar');await send('Page.navigate',{url:origin+'/dashboard?merchantId='+a.id});await ready(()=>evaluate("!!document.querySelector('[aria-labelledby=\"workspace-heading\"]')"),'Mini Chat dashboard');await checkAvatar('Mini Chat');await screenshot('mini-chat-ai-avatar');console.log('PASS: actual All Chat and Mini Chat mascot geometry/identity; customer/store/owner identities and historical text preserved');return;
 }
 for(const width of [1920,1440,1280,1024,768,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1024,deviceScaleFactor:1,mobile:false});
  for(const issues of [false,true]){
   await goto(url(a,room.id,issues));
   await ready(()=>evaluate(issues?"document.querySelectorAll('[data-issue-id]').length>0":"!!document.querySelector('[data-message-id]')"),issues?'issues data':'history data');
   const result=await measure();results.push({page:issues?'issues':'all-chat',...result});assert.ok(result.scrollWidth<=width+1,'No page horizontal overflow at '+width);assert.equal(result.overflow.length,0,'No component overflow at '+width+' '+JSON.stringify(result.overflow));
   if(width>=1200)assert.equal(await evaluate("document.querySelector('aside[aria-label=\"แถบเมนูร้านค้า\"]').getBoundingClientRect().width"),281);
   if(width===1440)await screenshot(issues?'customer-issues-1440':'all-chat-1440');
   if(width===390)await screenshot(issues?'customer-issues-390':'all-chat-390');
  }
 }
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1024,deviceScaleFactor:1,mobile:false});await goto(url());
 await evaluate("window.conversationNavigationMarker=1;[...document.querySelectorAll('nav[aria-label=\"หน้าจัดการการสนทนา\"] a')].find(e=>e.textContent==='Customer Issues').click();true");
 await ready(()=>evaluate("new URLSearchParams(location.search).get('tab')==='issues'&&!!document.querySelector('[data-issue-id]')"),'client-side issue tab');
 assert.equal(await evaluate('window.conversationNavigationMarker'),1,'tab navigation does not reload the app');
 await evaluate('history.back();true');await ready(()=>evaluate("new URLSearchParams(location.search).get('tab')!=='issues'&&!!document.querySelector('[data-message-id]')"),'browser Back restores chat');
 await evaluate('history.forward();true');await ready(()=>evaluate("new URLSearchParams(location.search).get('tab')==='issues'&&!!document.querySelector('[data-issue-id]')"),'browser Forward restores issues');await goto(url());
 await ready(()=>evaluate("!!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')"),'composer');
 await fill('input[aria-label="ค้นหาการสนทนา"]','A 18');await ready(()=>evaluate("document.querySelectorAll('[data-conversation-id]').length===1&&document.querySelector('[data-conversation-id]').textContent.includes('A 18')"),'merchant-scoped debounced search');
 await fill('input[aria-label="ค้นหาการสนทนา"]','no such synthetic customer');await ready(()=>evaluate("document.querySelectorAll('[data-conversation-id]').length===0&&document.body.innerText.includes('ไม่พบผลการค้นหา')"),'empty search');
 await fill('input[aria-label="ค้นหาการสนทนา"]','');await ready(()=>evaluate("document.querySelectorAll('[data-conversation-id]').length===18"),'search reset');
 await evaluate("[...document.querySelectorAll('button')].find(e=>e.textContent.startsWith('ยังไม่ได้อ่าน (')).click();true");await ready(()=>evaluate(`document.querySelectorAll('[data-conversation-id]').length===17&&!document.querySelector('[data-conversation-id="${room.id}"]')`),'personal unread filter');
 await evaluate("[...document.querySelectorAll('button')].find(e=>e.textContent.startsWith('ทั้งหมด (')).click();true");await ready(()=>evaluate("document.querySelectorAll('[data-conversation-id]').length===18"),'all rooms restored');
 assert.ok(await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'composer locked before takeover');
 assert.ok(await evaluate("document.querySelector('[aria-label=\"แนบไฟล์ (ยังไม่รองรับ)\"]').disabled"));
 await click('button[aria-label="แชทโปรด"]');await ready(()=>evaluate("document.querySelector('button[aria-label=\"แชทโปรด\"]').getAttribute('aria-pressed')==='true'"),'favorite persisted');
 const privateNote='Private note <script>window.noteLeak=1</script>';
 await fill('textarea[aria-label="โน้ตภายใน"]',privateNote);await namedClick('บันทึกโน้ต');
 await ready(()=>evaluate(`document.querySelector('details').innerText.includes(${JSON.stringify(privateNote)})||document.body.innerText.includes(${JSON.stringify(privateNote)})`),'saved note');
 assert.ok(!await evaluate(`document.querySelector('[aria-label="การสนทนาที่เลือก"]').innerText.includes(${JSON.stringify(privateNote)})`));assert.ok(!await evaluate('window.noteLeak===1'));
 await goto(url());await ready(()=>evaluate(`document.body.innerText.includes(${JSON.stringify(privateNote)})`),'note after reload');
 assert.equal(await evaluate("document.querySelector('button[aria-label=\"แชทโปรด\"]').getAttribute('aria-pressed')"),'true');
 await namedClick('รับช่วงต่อ');await ready(()=>evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'authoritative human takeover');
 await fill('textarea[aria-label="ข้อความถึงลูกค้า"]','UI human reply\nSecond line');
 await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').closest('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));true");
 await ready(()=>evaluate("[...document.querySelectorAll('[data-sender=MERCHANT]')].some(e=>e.innerText.includes('UI human reply')&&e.innerText.includes('LINE รับข้อความแล้ว'))"),'persisted human delivery');
 await evaluate(`fetch('/api/conversations/management/${room.id}?merchantId=${a.id}').then(r=>r.json())`);
 await fetch('http://127.0.0.1:4027/__fixture/add');
 await ready(()=>evaluate("document.querySelector('[aria-label=\"การสนทนาที่เลือก\"]').innerText.includes('Polling incoming message')"),'polling inbound update',12000);
 assert.ok(await evaluate("(()=>{const ids=[...document.querySelectorAll('[data-message-id]')].map(e=>e.dataset.messageId);return new Set(ids).size===ids.length})()"));
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});await ready(()=>evaluate("document.body.innerText.includes('ออฟไลน์')"),'offline banner');
 const missed=await(await fetch('http://127.0.0.1:4027/__fixture/add')).json();
 await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await ready(()=>evaluate(`!!document.querySelector('[data-message-id="${missed.id}"]')`),'missed message after reconnect',12000);
 const before=await evaluate("document.querySelectorAll('[data-message-id]').length");await namedClick('โหลดข้อความก่อนหน้า');await ready(async()=>(await evaluate("document.querySelectorAll('[data-message-id]').length"))>before,'older history');
 await fetch('http://127.0.0.1:4027/__fixture/delivery?value=rejected');await fill('textarea[aria-label="ข้อความถึงลูกค้า"]','Rejected UI message');await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').closest('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));true");
 await ready(()=>evaluate("document.body.innerText.includes('LINE ปฏิเสธข้อความ')"),'failed delivery feedback');
 assert.equal(await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').value"),'Rejected UI message');await fetch('http://127.0.0.1:4027/__fixture/delivery?value=delivered');
 await goto(url(a,room.id,true));await ready(()=>evaluate("document.querySelectorAll('[data-issue-id]').length===15"),'issue first page');
 await click('button[aria-label="หน้าถัดไป"]');await ready(()=>evaluate("new URLSearchParams(location.search).get('page')==='2'&&document.querySelectorAll('[data-issue-id]').length<15"),'issue pagination');
 await evaluate("[...document.querySelectorAll('[aria-label=\"กรองปัญหาลูกค้า\"] button')].find(e=>e.textContent.startsWith('รอรับช่วงต่อ')).click();true");await ready(()=>evaluate("new URLSearchParams(location.search).get('status')==='waiting'&&document.querySelectorAll('[data-issue-id]').length>0"),'issue status filter');
 const targetRoom=meta.rooms[0][6];await click(`[data-issue-id="${targetRoom.ticketId}"] button`);
 await ready(()=>evaluate(`new URLSearchParams(location.search).get('conversation')==='${targetRoom.id}'&&!!document.querySelector('textarea[aria-label="ข้อความถึงลูกค้า"]')&&!document.querySelector('textarea[aria-label="ข้อความถึงลูกค้า"]').disabled`),'issue takeover navigates to exact conversation');
 await evaluate("document.querySelector('details[class*=resolve]').open=true;true");await namedClick('ยืนยันแก้ไขแล้ว');
 await ready(()=>evaluate("!document.querySelector('details[class*=resolve]')&&!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'issue resolution preserves human conversation handling');
 assert.equal((await evaluate(`fetch('/api/conversations/management/${targetRoom.id}?merchantId=${a.id}').then(r=>r.json())`)).issue.status,'RESOLVED');
 await goto(url());await ready(()=>evaluate("!!document.querySelector('select[aria-label=\"เลือกผู้ดูแล\"]')"),'assignee options');
 await evaluate("(()=>{const e=document.querySelector('select[aria-label=\"เลือกผู้ดูแล\"]');e.value=[...e.options].find(o=>o.text==='Merchant Test Staff').value;e.dispatchEvent(new Event('change',{bubbles:true}));})()");await namedClick('บันทึกผู้ดูแล');
 await ready(()=>evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'owner cannot send after assignment transfers');
 await cookie(meta.staffToken);await goto(url());await ready(()=>evaluate("!!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')&&!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'assigned Staff can send');
 assert.equal(await evaluate("document.querySelector('button[aria-label=\"แชทโปรด\"]').getAttribute('aria-pressed')"),'false','favorites are personal');assert.ok(!await evaluate("!!document.querySelector('select[aria-label=\"เลือกผู้ดูแล\"]')"),'Staff cannot reassign');
 assert.equal(await evaluate(`fetch('/api/conversations/management/stats?merchantId=${b.id}').then(r=>r.status)`),404);
 await cookie(meta.ownerToken);await send('Page.navigate',{url:origin+'/dashboard?merchantId='+a.id});await ready(()=>evaluate("!!document.querySelector('[aria-labelledby=\"issues-title\"] tbody tr')&&!!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')"),'dashboard synchronized view');
 const authoritative=await evaluate(`fetch('/api/conversations/management/issues?merchantId=${a.id}&status=all&page=1&pageSize=15').then(r=>r.json())`);
 assert.equal(await evaluate("[...document.querySelectorAll('dt')].find(e=>e.textContent==='รอแอดมินรับช่วงต่อ').nextElementSibling.textContent"),String(authoritative.counts.waiting),'dashboard pending count uses same ticket source');
 assert.ok(await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'mini composer follows transferred assignment');
 assert.ok(await evaluate("document.querySelector('aside[aria-label=\"สรุปการสนทนา\"]').innerText.includes('สรุปที่บันทึกไว้จากข้อมูลทดสอบ')"),'mini chat uses stored ticket summary');
 await click('[aria-labelledby="issues-title"] tbody tr button');await ready(()=>evaluate(`location.pathname==='/dashboard/conversations'&&new URLSearchParams(location.search).get('conversation')==='${authoritative.items[0].conversationId}'&&new URLSearchParams(location.search).get('issue')==='${authoritative.items[0].id}'`),'dashboard opens exact issue and room');
 if(process.env.CHATTO_BIDIRECTIONAL_UI==='1'){
  const normal=meta.rooms[0][3];await goto(url(a,normal.id));await ready(()=>evaluate("!!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')"),'AI room');
  const beforeCalls=await(await fetch('http://127.0.0.1:4027/__fixture/delivery')).json();
  assert.ok(await evaluate("document.querySelector('textarea').disabled"));await namedClick('รับช่วงต่อ');await ready(()=>evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'manual takeover from AI');
  await namedClick('ส่งกลับให้ AI ดูแล');await ready(()=>evaluate("!!document.querySelector('dialog[open]')"),'return confirmation');await screenshot('return-confirmation');
  await namedClick('ยกเลิก');assert.ok(await evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"));
  await fetch('http://127.0.0.1:4027/__fixture/ai?available=0');await namedClick('ส่งกลับให้ AI ดูแล');await namedClick('ยืนยัน');
  await ready(()=>evaluate("document.querySelector('dialog').innerText.includes('บริการ AI ยังไม่พร้อมใช้งาน')"),'failed return explanation');assert.ok(await evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'failed return keeps human permission');
  await fetch('http://127.0.0.1:4027/__fixture/ai?available=1');await namedClick('ยืนยัน');await ready(()=>evaluate("!document.querySelector('dialog[open]')&&document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled&&document.querySelector('[aria-label=\"การสนทนาที่เลือก\"] header').innerText.includes('AI ดูแลอยู่')"),'return locks composer');
  await screenshot('returned-to-ai');await goto(url(a,normal.id));await ready(()=>evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]')?.disabled"),'AI ownership survives reload');
  const state=await evaluate(`fetch('/api/conversations/management/${normal.id}?merchantId=${a.id}').then(r=>r.json())`);assert.equal(state.issue,null);assert.equal(state.controlRevision,2);
  await send('Page.navigate',{url:origin+'/dashboard?merchantId='+a.id});await ready(()=>evaluate("document.querySelector('section[aria-label=\"ประวัติการสนทนา\"] header')?.innerText.includes('A 4')"),'mini chat observes AI return');
  await namedClick('รับช่วงต่อ');await ready(()=>evaluate("!document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'mini manual takeover');await namedClick('ส่งกลับให้ AI ดูแล');await namedClick('ยืนยัน');await ready(()=>evaluate("!document.querySelector('dialog[open]')&&document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"),'mini returns AI');await screenshot('dashboard-returned-to-ai');
  const afterCalls=await(await fetch('http://127.0.0.1:4027/__fixture/delivery')).json();assert.equal(afterCalls.pushes,beforeCalls.pushes,'control transitions send no LINE messages');
 }
 await cookie(meta.ownerToken);await goto(url());await ready(()=>evaluate("!!document.querySelector('[data-message-id]')"),'owner history');
 await evaluate(`(()=>{const e=document.querySelector('select[aria-label="เลือกร้านค้าสำหรับแชท"]');e.value='${b.id}';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await ready(()=>evaluate(`new URLSearchParams(location.search).get('merchantId')==='${b.id}'&&document.querySelector('[data-conversation-id]')?.textContent.includes('B')`),'actual merchant switch');
 assert.ok(!await evaluate("document.body.innerText.includes('UI human reply')||document.body.innerText.includes('Private note')"));
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await goto(url(b,null));await ready(()=>evaluate("!!document.querySelector('[data-conversation-id]')"),'mobile list');await click('[data-conversation-id]');await ready(()=>evaluate("document.querySelector('[aria-label=\"การสนทนาที่เลือก\"]').getBoundingClientRect().height>0"),'mobile detail');await click('button[aria-label="กลับไปรายการแชท"]');assert.ok(await evaluate("document.querySelector('[aria-label=\"รายการแชท\"]').getBoundingClientRect().height>0"));
 await fetch('http://127.0.0.1:4027/__fixture/expire');await ready(()=>evaluate("document.body.innerText.includes('เซสชันหมดอายุ')"),'expired session',12000);assert.equal(await evaluate("document.querySelectorAll('[data-message-id]').length"),0);
 assert.equal(errors.length,0,'No unhandled browser exceptions');
 await fs.writeFile(path.join(out,'results.json'),JSON.stringify({status:'PASS',fixtureOnly:true,realDatabase:true,realProvider:false,viewports:results,errors,checks:'UI, search, polling, notes, favorites, human handover/send/failure, pagination, resolution, assignment, tenant switch, Staff policy and session expiry'},null,2));
 console.log(JSON.stringify({status:'PASS',viewportChecks:results.length,runtimeErrors:errors.length,liveProviderCalls:0}));
})().catch(async error=>{await fs.mkdir(out,{recursive:true});let diagnostics;try{diagnostics=await evaluate("({url:location.href,alerts:[...document.querySelectorAll('[role=alert]')].map(e=>e.innerText),buttons:[...document.querySelectorAll('button[aria-pressed]')].map(e=>({name:e.getAttribute('aria-label'),pressed:e.getAttribute('aria-pressed'),disabled:e.disabled}))})");const shot=await send('Page.captureScreenshot',{format:'png'});await fs.writeFile(path.join(out,'failure.png'),Buffer.from(shot.data,'base64'));}catch{}await fs.writeFile(path.join(out,'results.json'),JSON.stringify({status:'FAIL',error:error.stack,results,errors,diagnostics},null,2));console.error(error.stack);console.error(JSON.stringify(diagnostics));process.exitCode=1;}).finally(()=>{socket?.close();chrome?.kill();next?.kill();});
