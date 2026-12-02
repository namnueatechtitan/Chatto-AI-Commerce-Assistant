const test=require("node:test"), assert=require("node:assert/strict"),http=require("node:http"),https=require("node:https"),net=require("node:net"),dns=require("node:dns"),crypto=require("node:crypto");
const c=require("@chatto/shared/ai-contract");
const {generalRequest,merchantRequest,id}=require("../../../packages/shared/scripts/ai-contract.test.cjs");

// One isolated loopback test server. It is never the normal application stack.
test("P1 unavailable boundary authenticates/validates and attempts zero outbound generation/embedding I/O",async t=>{
  const savedEnv=process.env;
  process.env={...Object.fromEntries(Object.entries(savedEnv).filter(([k])=>["PATH","Path","SystemRoot","TEMP","TMP"].includes(k))),
    NODE_ENV:"production",AI_SERVICE_TOKEN:crypto.randomBytes(32).toString("hex"),INTERNAL_SERVICE_TOKEN:crypto.randomBytes(32).toString("hex"),
    AI_LLM_PROVIDER:"disabled",AI_EMBEDDING_PROVIDER:"disabled",AI_RUNTIME_ENABLED:"false"};
  const attempts=[],restore=[];
  function patch(object,key,value){const old=object[key];object[key]=value;restore.push(()=>object[key]=old);}
  const deny=kind=>(..._args)=>{attempts.push(kind);throw new Error("Outbound transport prohibited in P1 test");};
  const originalRequest=http.request.bind(http),originalConnect=net.Socket.prototype.connect;
  // Newer Node agents delegate to net.createConnection lazily. Preserve the fixture
  // transport before denying it; the socket guard below still permits only this server.
  const loopbackAgent=new http.Agent({keepAlive:false});loopbackAgent.createConnection=net.createConnection;
  let server,port;
  try{
    patch(globalThis,"fetch",deny("fetch"));
    for(const [object,key]of [[http,"request"],[http,"get"],[https,"request"],[https,"get"],[net,"connect"],[net,"createConnection"],[dns,"lookup"],[dns,"resolve"],[dns.promises,"lookup"],[dns.promises,"resolve"]])patch(object,key,deny(key));
    const {createApp}=require("../dist/app.js");
    const {LlmReplyService,assertLocalOnlyConfiguration,AiExecutionUnavailableError}=require("../dist/modules/llm/index.js");
    const {EmbeddingsService}=require("../dist/modules/embeddings/index.js");
    const llm=new LlmReplyService(),embed=new EmbeddingsService();
    await t.test("unsupported providers, active stale cloud config and arbitrary local endpoints are rejected",()=>{
      for(const key of ["AI_LLM_PROVIDER","AI_EMBEDDING_PROVIDER"])for(const provider of ["gemini","openai","mock","none","", "OLLAMA"]){
        assert.throws(()=>assertLocalOnlyConfiguration({...process.env,[key]:provider}));
      }
      for(const key of ["GEMINI_API_KEY","GEMINI_MODEL","OPENAI_API_KEY","OPENAI_MODEL"])assert.throws(()=>assertLocalOnlyConfiguration({...process.env,[key]:"fixture-only"}));
      for(const url of ["https://example.com","http://example.com:11434","http://127.0.0.1:11434/proxy","http://user:pass@localhost:11434","http://localhost:11434?target=remote","http://localhost:80","file:///tmp/model"]){
        assert.throws(()=>assertLocalOnlyConfiguration({...process.env,OLLAMA_BASE_URL:url}));
      }
      assert.throws(()=>assertLocalOnlyConfiguration({...process.env,AI_RUNTIME_ENABLED:"true"}));
      assert.throws(()=>assertLocalOnlyConfiguration({...process.env,AI_ALLOWED_ORIGINS:"*"}));
      assert.throws(()=>assertLocalOnlyConfiguration({...process.env,OLLAMA_EMBEDDING_DIMENSIONS:"768"}));
      assert.doesNotThrow(()=>assertLocalOnlyConfiguration({...process.env,AI_LLM_PROVIDER:"ollama",AI_EMBEDDING_PROVIDER:"ollama",OLLAMA_BASE_URL:"http://host.docker.internal:11434"}));
    });
    await t.test("all generation/embedding methods explicitly fail without fake text/vectors",async()=>{
      assert.equal(llm.getProvider(),"disabled");assert.equal(embed.isConfigured(),false);assert.equal(embed.getDimensions(),1024);assert.equal(embed.getModel(),"bge-m3");
      for(const invoke of [()=>llm.generateReply({}),()=>embed.embedQuery("fixture"),()=>embed.embedDocument("fixture","title"),()=>embed.enrichDocuments([]),()=>embed.createEmbedding("fixture")]){
        await assert.rejects(invoke,AiExecutionUnavailableError);
      }
    });
    // Bind using the original lookup; restore the deny guard immediately after listen.
    const lookupGuard=dns.lookup;dns.lookup=restoreLookup();
    function restoreLookup(){return (...args)=>{const address=args[0];if(address!=="127.0.0.1")return deny("listen-dns")();const cb=args.at(-1);cb(null,"127.0.0.1",4);};}
    server=http.createServer(createApp());
    await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
    dns.lookup=lookupGuard;port=server.address().port;
    patch(net.Socket.prototype,"connect",function(...args){
      // Node normalizes HTTP client options into [options, callback].
      const value=Array.isArray(args[0])?args[0][0]:args[0];
      const host=value?.host??value?.hostname, destination=value?.port;
      if(host!=="127.0.0.1"||Number(destination)!==port)return deny("socket")();
      return originalConnect.apply(this,args);
    });
    function request(route,{body,raw,auth=true,headers={},method="POST"}={}){
      return new Promise((resolve,reject)=>{
        const payload=raw??(body===undefined?"":JSON.stringify(body));
        const r=originalRequest({agent:loopbackAgent,host:"127.0.0.1",port,path:route,method,headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+process.env.AI_SERVICE_TOKEN}:{}),...headers}},res=>{
          let text="";res.setEncoding("utf8");res.on("data",part=>text+=part);res.on("end",()=>resolve({status:res.statusCode,text,body:JSON.parse(text)}));
        });r.on("error",reject);r.end(payload);
      });
    }
    const valid=(body=generalRequest())=>{return {body,headers:{"X-Request-Id":body.request_id,"X-Merchant-Id":body.merchant_id,"X-AI-Execution-Id":body.execution.id,
      "X-AI-Execution-Capability":crypto.randomBytes(32).toString("base64url"),"X-AI-Owner-Fence":body.execution.owner.owner_fence,"X-AI-Worker-Id":body.execution.owner.worker_id}};};
    function error(result,status,code){assert.equal(result.status,status,result.text);const parsed=c.ErrorSchema.parse(result.body);assert.equal(parsed.error.code,code);assert.equal(parsed.error.retryable,false);assert.equal(result.text.includes("private-marker"),false);}
    await t.test("public health is truthful liveness; all operational/debug/MCP routes authenticate before parsing",async()=>{
      const health=await request("/health",{method:"GET",auth:false});assert.deepEqual(health.body,{status:"ok",ready:false,execution_enabled:false});
      for(const route of ["/mcp/chat","/ai/chat","/mock-reply","/mcp","/mcp/manifest","/mcp/tools/list","/mcp/tools/chatto.create_embedding/call","/mcp/resources/read","/debug","/readiness"]){
        error(await request(route,{auth:false,raw:"{broken private-marker"}),401,"UNAUTHORIZED");
      }
      const saved=process.env.INTERNAL_SERVICE_TOKEN;process.env.INTERNAL_SERVICE_TOKEN=process.env.AI_SERVICE_TOKEN;
      error(await request("/mcp/chat",valid()),503,"DEPENDENCY_UNAVAILABLE");process.env.INTERNAL_SERVICE_TOKEN=saved;
      const token=process.env.AI_SERVICE_TOKEN;delete process.env.AI_SERVICE_TOKEN;
      error(await request("/readiness"),503,"DEPENDENCY_UNAVAILABLE");process.env.AI_SERVICE_TOKEN=token;
    });
    await t.test("strict aliases reject unsupported, malformed, legacy and oversized bodies",async()=>{
      for(const route of ["/mcp/chat","/ai/chat","/mock-reply"]){
        error(await request(route,{body:{merchant_id:id(1),message:"private-marker"}}),400,"CONTRACT_UNSUPPORTED");
        error(await request(route,{body:{schema_version:"chatto.local.v2"}}),400,"CONTRACT_UNSUPPORTED");
        error(await request(route,{body:{schema_version:c.CONTRACT_VERSION,private:"private-marker"}}),400,"INVALID_REQUEST");
        error(await request(route,{raw:"{malformed"}),400,"INVALID_REQUEST");
        error(await request(route,valid()),503,"DEPENDENCY_UNAVAILABLE");
        error(await request(route,valid(merchantRequest())),503,"DEPENDENCY_UNAVAILABLE");
      }
      error(await request("/mcp/chat",{raw:'{"schema_version":"'+c.CONTRACT_VERSION+'","message":"'+"x".repeat(c.MAX_BODY_BYTES)+'"}'}),400,"INVALID_REQUEST");
      const r=valid();r.body.ai_context.store_name="private-marker";r.body.execution.request_digest=c.requestDigest(r.body);
      error(await request("/mcp/chat",r),400,"INVALID_REQUEST");
    });
    await t.test("header substitution, missing binding and Origin cannot bypass unavailability",async()=>{
      const r=valid();delete r.headers["X-AI-Execution-Capability"];error(await request("/mcp/chat",r),400,"INVALID_REQUEST");
      const swapped=valid();swapped.headers["X-Merchant-Id"]=id(99);error(await request("/mcp/chat",swapped),403,"SCOPE_FORBIDDEN");
      const origin=valid();origin.headers.Origin="https://foreign.invalid";error(await request("/mcp/chat",origin),403,"SCOPE_FORBIDDEN");
      for(const route of ["/mcp","/mcp/manifest","/mcp/tools/chatto.create_embedding/call","/mcp/tools/unknown/call","/mcp/resources/read","/debug","/readiness"]){
        error(await request(route,{body:{text:"private-marker"}}),503,"DEPENDENCY_UNAVAILABLE");
      }
    });
    assert.deepEqual(attempts,[],"Any outbound attempt fails P1 even if transport error is caught.");
  }finally{
    for(const undo of restore.reverse())undo();
    if(server)await new Promise(resolve=>server.close(resolve));
    process.env=savedEnv;
  }
});
