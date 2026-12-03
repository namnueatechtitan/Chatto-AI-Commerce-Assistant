module.exports=async({assert,evaluate,send,navigate,ready,pause,merchant,secondMerchant,setMessageFailure})=>{
 const route=id=>'/dashboard?merchantId='+id;
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1024,deviceScaleFactor:1,mobile:false});
 await navigate(route(merchant.id));
 await ready(()=>evaluate("document.body.innerText.includes('Alpha message')&&!!document.querySelector('[data-sender=AI]')"),'real-contract message history');
 assert.equal(await evaluate("document.querySelectorAll('[data-message-id]').length"),2);
 assert.equal(await evaluate("document.querySelector('aside[aria-label=\"แถบเมนูร้านค้า\"] strong').textContent"),'OA '+merchant.shopName);
 assert.ok(await evaluate("document.querySelector('textarea[aria-label=\"ข้อความถึงลูกค้า\"]').disabled"));
 assert.ok(await evaluate("![...document.querySelectorAll('section[aria-label=\"ประวัติการสนทนา\"] button')].some(e=>e.textContent==='รับช่วงต่อ')"),'read-only fixture cannot take over');
 assert.ok(await evaluate("document.body.innerText.includes('ยังไม่มีระบบคำสั่งซื้อ')&&!document.body.innerText.includes('฿56,980')&&!document.body.innerText.includes('87%')"));
 assert.equal(await evaluate("document.querySelector('aside[aria-label=\"แถบเมนูร้านค้า\"]').getBoundingClientRect().width"),281);
 assert.ok(await evaluate("document.querySelector('aside[aria-label=\"สรุปการสนทนา\"]').getBoundingClientRect().width>100"));
 await evaluate("[...document.querySelectorAll('button')].find(e=>e.textContent==='ดูแชท').click();true");
 await ready(()=>evaluate(`location.pathname==='/dashboard/conversations'&&new URLSearchParams(location.search).get('conversation')==='${merchant.id}'&&!!document.querySelector('[data-message-id]')`),'exact issue navigation');
 await navigate(route(merchant.id));await ready(()=>evaluate("!!document.querySelector('[data-conversation-id]')"),'dashboard restored');
 const search=async value=>evaluate(`(()=>{const input=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await search('no-match');await ready(()=>evaluate("document.body.innerText.includes('ไม่พบการสนทนาที่ค้นหา')"),'empty search');
 await search('');await ready(()=>evaluate("!!document.querySelector('[data-conversation-id]')"),'search reset');
 await evaluate(`(()=>{const input=document.querySelector('#messages-merchant');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(input,'${secondMerchant.id}');input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await ready(()=>evaluate("document.body.innerText.includes('Beta message')"),'merchant B');
 assert.ok(!await evaluate("document.body.innerText.includes('Alpha message')"));
 assert.equal(await evaluate("document.querySelector('aside[aria-label=\"แถบเมนูร้านค้า\"] strong').textContent"),'OA '+secondMerchant.shopName);
 setMessageFailure(503);await navigate(route(merchant.id));
 await ready(()=>evaluate("!!document.querySelector('[role=alert]')"),'error state');setMessageFailure(0);
 await navigate('/dashboard');assert.ok(await evaluate("document.body.innerText.includes('เลือกร้านค้าก่อนดูข้อความ')"));
 for(const width of [390,320]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await navigate(route(merchant.id));
  await ready(()=>evaluate("!!document.querySelector('[data-conversation-id]')"),'mobile conversation');
  await evaluate("document.querySelector('[data-conversation-id]').click();true");
  await ready(()=>evaluate("document.querySelector('[aria-label=\"ประวัติการสนทนา\"]').getBoundingClientRect().height>0"),'mobile history');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
  await evaluate("document.querySelector('[aria-label=\"กลับไปรายการสนทนา\"]').click();true");
  assert.ok(await evaluate("document.querySelector('[aria-label=\"รายการสนทนา\"]').getBoundingClientRect().height>0"));
 }
 console.log('PASS Owner report: inbox/history, exact issue link, merchant switch, unknown metrics, error/unselected states and backend-denied handover/composer; no writes.');
};
