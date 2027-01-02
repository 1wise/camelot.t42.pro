import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {AlaWiseRagClient} from '../src/server/alawiseRagClient';
import {FoxRagClient} from '../src/server/foxRagClient';
import {createMarianeOrientationReader,MARIANE_ORIENTATION_RULES} from '../src/server/marianeOrientation';
import {studyCaseLink,validStudyCase,ERUDITE_CRITERIA} from '../src/types/marianeStudy';
import {examFor,gradeExam} from '../src/engine/eruditeExam';
const sha=(s:string)=>crypto.createHash('sha256').update(s).digest('hex');
const fiction='Synthetic passage describing independent checks.';
const caseText='Synthetic documentary metadata about checking a correction.';
const key='a'.repeat(64);
const token='b'.repeat(64);
const wire=(x:unknown)=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}});
const makeClients=(aUnavailable=false,foxUnavailable=false)=>{
 const hits={a:0,f:0};const requests:unknown[]=[];
 const alawise=new AlaWiseRagClient({token,corpusVersion:'test-v1'},true,async(_url,init)=>{
  hits.a++;requests.push(JSON.parse(String(init?.body)));
  if(aUnavailable)throw Error('not available');
  return wire({schemaVersion:'1.0',corpusVersion:'test-v1',profileVersion:'profile-v1',hits:[{chunkId:'x:1',sourceId:'x',editionId:'1',language:'en',locator:'1',text:fiction,textSha256:sha(fiction),source:{title:'Synthetic Reading',author:'Author',edition:'Edition',editionKind:'alawise',contextOnly:false}}]});
 });
 const fox=new FoxRagClient(token,true,async(_url,init)=>{
  hits.f++;const body=JSON.parse(String(init?.body));requests.push(body);
  if(foxUnavailable)throw Error('not available');
  const row={collection:'observatorio',status:'syndicated_document_not_local_incident',id:'document:abc',title:'Synthetic case',text:caseText,textSha256:sha(caseText),recordSha256:key,source:'https://example.org/advisory',publisher:'Test publisher',rights:'Reference only',rightsEvidence:null};
  const contextJson=JSON.stringify([row]);return wire({schemaVersion:'fox-labyrinth-rag-v1',profile:body.profile,purpose:body.purpose,collection:'observatorio',contextJson,contextSha256:sha(contextJson),taxonomySha256:key,snapshotGeneratedAt:'2026-12-30T14:00:00Z'});
 });
 return {alawise,fox,hits,requests};
};
test('case suggestions are public projections with a fixed FOX link, and no body escapes; both libraries share one cached profile retrieval',async()=>{
 const readers=makeClients();const read=createMarianeOrientationReader(readers);
 const [a,b]=await Promise.all([read('sys'),read('systems')]);
 assert.deepEqual(a,b);assert.deepEqual(readers.hits,{a:1,f:1});
 assert.ok(a.promptBlock.includes(fiction)&&a.promptBlock.includes(caseText));
 assert.equal(a.studyCases.length,1);assert.ok(!JSON.stringify(a.studyCases).includes(caseText));
 assert.deepEqual(a.studyCases[0],{id:'document:abc',title:'Synthetic case',publisher:'Test publisher',recordSha256:key});
 assert.equal(studyCaseLink(a.studyCases[0]),'https://fox.malapinta.es/noc-observatorio.html?lang=es&ficha=document%3Aabc');
 assert.equal(validStudyCase({...a.studyCases[0],recordSha256:'fake'}),false);
 assert.equal((await read('private player instructions')).studyCases.length,0);
 assert.deepEqual(readers.hits,{a:1,f:1});
 assert.ok(MARIANE_ORIENTATION_RULES.includes('no modifican partida'));
 assert.equal(ERUDITE_CRITERIA.length,4);
});
test('partial or absent corpus never blocks normal orientation; missing FOX does not fabricate a case',async()=>{
 const missingA=await createMarianeOrientationReader(makeClients(true,false))('data');
 assert.ok(missingA.studyCases.length===1&&missingA.promptBlock.includes(caseText)&&!missingA.promptBlock.includes(fiction));
 const missingF=await createMarianeOrientationReader(makeClients(false,true))('monitor');
 assert.equal(missingF.studyCases.length,0);assert.ok(missingF.promptBlock.includes(fiction));
 const none=await createMarianeOrientationReader(makeClients(true,true))('risk_analysis');
 assert.ok(none.promptBlock.includes('LECTURAS ALAWISE'));assert.ok(!none.promptBlock.includes(caseText));assert.equal(none.studyCases.length,0);
});
test('five-question exam per branch and journey grades the shown option order, not omissions; no timer or LLM',()=>{
 for(const p of ['data','systems','monitor','penetration'] as const)for(let j=1;j<=15;j++){
  const qs=examFor(p,j);assert.equal(qs.length,5);assert.equal(new Set(qs.map(q=>q.id)).size,5);
  assert.ok(qs.every(q=>q.options.length===3&&q.correct>=0&&q.correct<3));
  assert.equal(gradeExam(qs,Object.fromEntries(qs.map(q=>[q.id,q.correct]))).filter(x=>x.correct).length,5);
  assert.equal(gradeExam(qs,{}).filter(x=>x.correct).length,0);
  assert.equal(gradeExam(qs,Object.fromEntries(qs.map(q=>[q.id,(q.correct+1)%3]))).filter(x=>x.correct).length,0);
 }
});
test('normal Mariane endpoints use one model call each, no extra anecdote request; no raw passage or model-generated link in recommendations',async()=>{
 const http=await import('node:http'),fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mariane-study-'));let calls=0;const prompts:string[]=[];
 const model=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url?.endsWith('/models'))return res.end(JSON.stringify({data:[{id:'synthetic'}]}));
  let body='';for await(const b of req)body+=b;calls++;prompts.push(body);
  const content=body.includes('suggestedCommand')?JSON.stringify({reply:'Contrasta la versión antes de intervenir.',observation:'Cotejo',suggestedCommand:''}):'Gracias por el contraste. ¿Qué fuente compararías ahora?';
  res.end(JSON.stringify({choices:[{message:{content},finish_reason:'stop'}]}));
 });
 const listen=async(s:any)=>{await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+s.address().port;};
 const close=async(s:any)=>{s.closeAllConnections();await new Promise<void>(r=>s.close(r));};
 let app:any;
 try{
  const upstream=await listen(model);const readers=makeClients(true,false);
  const {createT42ExpressApp}=await import('../server.ts');
  app=http.createServer(await createT42ExpressApp({privateStateDirOverride:tmp,alawiseRagClientOverride:readers.alawise,foxRagClientOverride:readers.fox,localLlmBaseUrlsOverride:{local_gemma:upstream+'/v1',local_deepseek:upstream+'/v1'}}));
  const base=await listen(app);
  const post=async(url:string,b:unknown)=>{const r=await fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert.equal(r.status,200);return await r.json() as any;};
  const normal=await post('/api/fox-guide',{engine:'gemma_local',localModel:'local_gemma',trainingProfile:'systems',guidance:'Comprueba el contexto'});
  assert.equal(normal.studyCases.length,1);
  const step=await post('/api/phase2/mariane-step',{configuredProvider:'local_gemma',branch:'sys',stepTrigger:'movimiento',baselineMessage:'Cotejo'});
  assert.equal(step.studyCases.length,1);assert.equal(step.source,'local_gemma');
  const voice=await post('/api/phase2/voice',{character:'Mariane',configuredProvider:'local_gemma',branch:'sys',query:'¿Qué contrastamos?'});
  assert.equal(voice.telemetry.studyCases.length,1);
  assert.equal(calls,3);assert.deepEqual(readers.hits,{a:1,f:1});
  assert.ok(prompts.slice(0,3).every(p=>p.includes(caseText)&&p.includes('ORIENTACIÓN FORMATIVA')));
  assert.ok(!JSON.stringify([normal,step,voice]).includes(caseText));
  const mini=await post('/api/phase2/voice',{character:'Miniyo.v2',configuredProvider:'local_deepseek',branch:'sys',query:'contraste'});
  assert.equal(mini.telemetry.studyCases,undefined);assert.ok(!prompts[3].includes(caseText));assert.deepEqual(readers.hits,{a:1,f:1});
  const offline=await post('/api/phase2/mariane-step',{configuredProvider:'guion_local',branch:'monitor'});
  assert.equal(offline.source,'guion_local');assert.equal(calls,4);assert.deepEqual(readers.hits,{a:1,f:1});
 }finally{if(app)await close(app);await close(model);fs.rmSync(tmp,{recursive:true,force:true});}
});
