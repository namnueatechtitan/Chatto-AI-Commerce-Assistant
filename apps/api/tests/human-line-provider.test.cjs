const { test } = require('node:test'), assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { LineProviderAdapter } = require('../dist/modules/merchant-line/line-provider.adapter');
const recipient = 'U' + 'a'.repeat(32);
test('human push uses server bearer and stable retry identity with sanitized outcomes', async t => {
 const old = process.env.LINE_REPLY_ENABLED; process.env.LINE_REPLY_ENABLED = 'true';
 t.after(()=>{if(old===undefined)delete process.env.LINE_REPLY_ENABLED;else process.env.LINE_REPLY_ENABLED=old;});
 const id=randomUUID(),calls=[];
 const provider=new LineProviderAdapter(async(url,init)=>{calls.push({url,init});return new Response('{}',{status:200});});
 assert.equal((await provider.push('private-token',recipient,'Two\nlines',id)).outcome,'delivered');
 assert.equal(calls[0].url,'https://api.line.me/v2/bot/message/push');
 assert.equal(calls[0].init.headers.Authorization,'Bearer private-token');assert.equal(calls[0].init.headers['X-Line-Retry-Key'],id);
 assert.equal(calls[0].init.redirect,'error');assert.deepEqual(JSON.parse(calls[0].init.body),{to:recipient,messages:[{type:'text',text:'Two\nlines'}]});
 for(const [status,headers,outcome]of [[409,{'x-line-accepted-request-id':randomUUID()},'delivered'],[409,{},'rejected'],[401,{},'rejected'],[500,{},'unknown']]){
  const adapter=new LineProviderAdapter(async()=>new Response('private-provider-body',{status,headers}));
  assert.equal((await adapter.push('private-token',recipient,'x',id)).outcome,outcome);
 }
 assert.equal((await new LineProviderAdapter(async()=>{throw Error('private-token');}).push('private-token',recipient,'x',id)).outcome,'unknown');
 for(const [to,text,key]of [['not-line','x',id],[recipient,' ',id],[recipient,'x'.repeat(5001),id],[recipient,'x','bad']])await assert.rejects(provider.push('private-token',to,text,key));
 process.env.LINE_REPLY_ENABLED='false';await assert.rejects(provider.push('private-token',recipient,'x',id));
});
