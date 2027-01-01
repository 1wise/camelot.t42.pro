import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trackRecreation,type TrackedForgeProgress } from '../src/engine/trackedRecreation';
const nonce='rf_'+'a'.repeat(32);
const wire=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
test('client retries same nonce on lost start then polls real states only; no second mutation',async()=>{
 const posts:string[]=[],gets:string[]=[],seen:TrackedForgeProgress[]=[];
 let k=0;
 const fetcher=(async(url,init)=>{
  if(init?.method==='POST'){
   posts.push(String(init.body));
   if(posts.length===1)throw Error('lost response');
   return wire({ok:true,jobId:'fg_'+'1'.repeat(20),jobToken:'synthetic-job',status:'running',stage:'Puck activo',progressPct:28,engineStates:{puck:'running',mariane:'standby'}},202);
  }
  gets.push(String(url));assert.equal((init?.headers as any).Authorization,'Bearer synthetic-job');
  k++;
  if(k===1)throw Error('poll lost');
  if(k===2)return wire({status:'running',stage:'Miniyo activo',progressPct:56,engineStates:{puck:'done',miniyo:'running'}});
  return wire({status:'completed',stage:'Sellado',progressPct:100,engineStates:{puck:'done',miniyo:'fallback',mariane:'standby'},result:{marianeStory:'OK'}});
 }) as typeof fetch;
 const result=await trackRecreation<{marianeStory:string}>({sessionId:'sess-test'},'world',p=>seen.push(p),{fetcher,sleep:async()=>{},requestId:nonce});
 assert.equal(result.ok,true);assert.equal(result.data?.marianeStory,'OK');
 assert.equal(posts.length,2);assert.equal(posts[0],posts[1]);assert.equal(JSON.parse(posts[0]).clientRequestId,nonce);
 assert.equal(gets.length,3);assert.ok(seen.some(p=>p.engineStates.puck==='running'));assert.ok(seen.some(p=>p.engineStates.miniyo==='running'));
 assert.equal(seen.at(-1)?.engineStates.miniyo,'fallback');assert.equal(seen.at(-1)?.progressPct,100);
 assert.ok(seen.some(p=>p.indeterminate&&p.stage.includes('Reconectando')));
});
test('after a lost job, client does not re-submit a mutation',async()=>{
 let posts=0;
 const fetcher=(async(_url,init)=>{
  if(init?.method==='POST'){posts++;return wire({jobId:'fg_'+'0'.repeat(20),jobToken:'token',status:'running'},202);}
  return wire({error:'gone'},404);
 }) as typeof fetch;
 const x=await trackRecreation({sessionId:'sess'},'world',()=>{},{fetcher,sleep:async()=>{},requestId:nonce});
 assert.equal(x.ok,false);assert.equal(posts,1);
 assert.match(x.rawError||'',/No se ha enviado otra recreación/);
});
test('server tracks an accredited recreation, attaches identical nonce, rejects conflicting and unauthorized requests',async()=>{
 const http=await import('node:http'),fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tracked-forge-'));process.env.T42_PRIVATE_STATE_DIR=tmp;
 let calls=0;
 let releaseModels:()=>void=()=>{};
 const gate=new Promise<void>(r=>releaseModels=r);
 const model=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url?.endsWith('/models'))return res.end(JSON.stringify({data:[{id:'synthetic'}]}));
  if(req.method==='GET')return res.end(JSON.stringify({status:'ok'}));
  calls++;for await(const _ of req){};await gate;
  res.end(JSON.stringify({choices:[{message:{content:'{}'},finish_reason:'stop'}]}));
 });
 const listen=async(s:any)=>{await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+s.address().port;};
 const close=async(s:any)=>{s.closeAllConnections();await new Promise<void>(r=>s.close(r));};
 let app:any;
 try{
  const upstream=await listen(model);
  const {createT42ExpressApp}=await import('../server.ts');
  app=http.createServer(await createT42ExpressApp({privateStateDirOverride:tmp,localLlmBaseUrlsOverride:{local_gpt_oss:upstream+'/v1',local_deepseek:upstream+'/v1'}}));
  const base=await listen(app);
  const post=(url:string,b:unknown,token?:string)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});
  const acc=await post('/api/world/accredit',{sessionId:'sess-track-001',profileId:'systems'});assert.equal(acc.status,201);const {worldToken}=await acc.json() as any;assert.ok(worldToken);
  const body={sessionId:'sess-track-001',trainingProfile:'systems',engine:'gemma_local',generateImage:false,dayNumber:7,rewriteCount:3,advanceJourney:true,requireIdleVm:true,trackedRecreation:true,clientRequestId:nonce};
  const url='/api/labyrinth-transition/forge';
  assert.equal((await post(url,body)).status,403);
  const a=await post(url,body,worldToken);assert.equal(a.status,202);const job=await a.json() as any;
  const repeated=await post(url,body,worldToken);assert.equal(repeated.status,202);assert.equal((await repeated.json() as any).jobId,job.jobId);
  const conflict=await post(url,{...body,dayNumber:8},worldToken);assert.equal(conflict.status,409);
  const other=await post(url,{...body,clientRequestId:'rf_'+'b'.repeat(32)},worldToken);assert.equal(other.status,409);
  const status=()=>fetch(base+'/api/labyrinth-transition/status/'+job.jobId,{headers:{Authorization:'Bearer '+job.jobToken}});
  let observed=false;
  for(let i=0;i<80;i++){
   const d=await(await status()).json() as any;
   if(d.status==='running'&&d.engineStates?.puck==='running'){observed=true;break;}
   await new Promise(r=>setTimeout(r,30));
  }
  assert.ok(observed,'Puck visible como activo antes de liberar el modelo');
  releaseModels();
  let end:any;
  for(let i=0;i<120;i++){end=await(await status()).json();if(end.status!=='running')break;await new Promise(r=>setTimeout(r,30));}
  assert.equal(end.status,'completed',end.error);assert.equal(end.progressPct,100);
  assert.equal(end.engineStates.puck,'fallback');assert.equal(end.engineStates.miniyo,'fallback');
  assert.equal(end.result.playerProjection.journey,7);
  const count=calls;
  const recovered=await post(url,body,worldToken);assert.equal(recovered.status,202);assert.equal((await recovered.json() as any).jobId,job.jobId);assert.equal(calls,count);
 }finally{releaseModels();if(app)await close(app);await close(model);fs.rmSync(tmp,{recursive:true,force:true});}
});
