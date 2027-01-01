import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MAMA_WORLD_INDEX as map, freeWorldIntent, parseMamaWorldIntent, tagsForBranches, linkedBranches,
  buildMamaWorldObjective, mamaPracticeQuestion, recommendAxis, complementaryDiscipline } from '../src/engine/mamaWorldPreparation';
import { MamaWorldPreparationPanel } from '../src/components/MamaWorldPreparationPanel';
import { LabyrinthTransitionOverlay } from '../src/components/LabyrinthTransitionOverlay';
const valid={...freeWorldIntent(),preset:'manual' as const,branchIds:['integridad-copia'],tagIds:['checksum']};
test('pinned mindmap: 48 stable branches, 67 valid connections, 180 approved tags',()=>{
 assert.equal(map.branches.length,48);assert.equal(map.connections.length,67);assert.equal(Object.keys(map.labels).length,180);
 const ids=new Set(map.branches.map(b=>b.id));assert.equal(ids.size,48);
 assert.ok(map.connections.every(c=>ids.has(c.from)&&ids.has(c.to)));
 assert.deepEqual(map.layout,{north:'datos',east:'sistemas',south:'monitorizacion',west:'analisis_riesgos'});
 assert.ok(tagsForBranches(['integridad-copia']).includes('checksum'));
 assert.ok(linkedBranches(['integridad-copia']).includes('respaldo-datos'));
});
test('minimal projection, rejects extra teacher notes, arbitrary branch/tag and stale versions',()=>{
 assert.deepEqual(parseMamaWorldIntent(valid),valid);
 for(const bad of [{...valid,teacherNotes:'privado'},{...valid,tagIds:['roles-admin']},{...valid,branchIds:['evil']},{...valid,taxonomyVersion:'1.3'},{...valid,preset:'free'},{...valid,branchIds:['integridad-copia','integridad-copia']}])assert.throws(()=>parseMamaWorldIntent(bad));
 assert.equal(buildMamaWorldObjective(freeWorldIntent(),'systems'),'');
 const objective=buildMamaWorldObjective(valid,'systems');
 assert.match(objective,/Integridad y comprobación de copias/);assert.match(objective,/checksum|suma/i);
 assert.match(objective,/no cambia hechos/);
 assert.match(mamaPracticeQuestion(valid,'systems'),/sin inventar evidencia/);
});
test('recommendation is an optional training axis and opposition keeps cardinal order',()=>{
 const axes={observacion:15,verificacion:90,prudencia:60,autonomia:50,tecnica:25};
 assert.equal(recommendAxis(axes,'strengths'),'verificacion');
 assert.equal(recommendAxis(axes,'practice'),'observacion');
 assert.equal(recommendAxis({observacion:20,verificacion:20,prudencia:20,autonomia:20,tecnica:20},'practice'),null);
 assert.equal(complementaryDiscipline('systems'),'analisis_riesgos');
 assert.equal(complementaryDiscipline('data'),'monitorizacion');
});
test('despacho panel and blocking dialog are separate and no skip is shown while running',()=>{
 const html=renderToStaticMarkup(React.createElement(MamaWorldPreparationPanel,{current:valid,onApply:()=>{}}));
 assert.match(html,/48 ramas/); assert.match(html,/67 conexiones/);assert.match(html,/180 etiquetas/);
 assert.match(html,/Usar en próxima forja/);
 const overlay=renderToStaticMarkup(React.createElement(LabyrinthTransitionOverlay,{open:true,variant:'recreate',indeterminate:true,status:'running',stage:'Preparando',progressPct:0,elapsedSec:2,engineMode:'guion_local',engineStates:{puck:'pending',miniyo:'pending',mariane:'standby',image:'standby'},stagesLog:[],bookSummary:{bookChars:0,chaptersCount:0,teamMembers:[],extraDataKeys:[]},travelerAlias:'Viajero',trainingProfileLabel:'Sistemas',onRetryWithEngine:()=>{},onEnterWithoutReforge:()=>{},onCancel:()=>{}}));
 assert.match(overlay,/Partida suspendida/); assert.match(overlay,/En curso/);
 assert.doesNotMatch(overlay,/Omitir y entrar|Cambiar a Guion local|Cerrar transición/);
});
test('HTTP: valid intent changes learning question only; bad intent fails before generation', async()=>{
 const http=await import('node:http'),fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mama-intent-'));process.env.T42_PRIVATE_STATE_DIR=tmp;
 const {createT42ExpressApp}=await import('../server.ts');
 const app=http.createServer(await createT42ExpressApp({privateStateDirOverride:tmp}));
 await new Promise<void>(r=>app.listen(0,'127.0.0.1',r));const addr=app.address() as any,base='http://127.0.0.1:'+addr.port;
 const post=(url:string,b:unknown,token?:string)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});
 try{
  const ac=await post('/api/world/accredit',{sessionId:'sess-mama-test',profileId:'systems'});assert.equal(ac.status,201);
  const {worldToken}=await ac.json() as any;assert.ok(worldToken);
  const body={sessionId:'sess-mama-test',trainingProfile:'systems',engine:'guion_local',generateImage:false,seed:'mama-fixed',dayNumber:1,rewriteCount:0};
  for(const route of ['/api/reinvent-scene-v3','/api/labyrinth-transition/forge']){
   const bad=await post(route,{...body,mamaWorldPreparation:{...valid,teacherNotes:'secret'}},worldToken);assert.equal(bad.status,400);
  }
  const r=await post('/api/reinvent-scene-v3',{...body,mamaWorldPreparation:valid},worldToken);assert.equal(r.status,200);
  const d=await r.json() as any;
  assert.match(d.puckTrainingDrill,/Integridad y comprobación de copias/);
  assert.ok(d.top144QuartetCodes && Object.keys(d.top144QuartetCodes).length===4);
  assert.ok(!('worldPlan' in d));assert.equal(d.marianeInvokedDuringForge,false);
  assert.ok(!JSON.stringify(d).includes('teacherNotes'));
 }finally{app.closeAllConnections();await new Promise<void>(r=>app.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});}
});
test('guarded recreation refuses an uncleared running VM and retains the manifest',async()=>{
 const http=await import('node:http'),fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mama-idle-'));
 const secret='synthetic-test-key-only-'.padEnd(64,'x');
 const {UnifiedWorldStore}=await import('../src/server/unifiedWorldStore');
 const store=new UnifiedWorldStore({storageDir:path.join(tmp,'unified-worlds'),sealSecret:secret});
 const acc=store.accreditMember({sessionId:'sess-mama-vm',branch:'systems'});assert.ok(acc.ok);if(!acc.ok)return;
 const before=acc.record.manifest.manifestSha256;
 store.markVmRunning({sessionId:'sess-mama-vm',slotId:'synthetic-slot',materializedManifestSha256:before});
 const {createT42ExpressApp}=await import('../server.ts');
 const app=http.createServer(await createT42ExpressApp({privateStateDirOverride:tmp,camelotGrantSecretOverride:secret}));
 await new Promise<void>(r=>app.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+(app.address() as any).port;
 try{
  const req={sessionId:'sess-mama-vm',trainingProfile:'systems',engine:'guion_local',generateImage:false,advanceJourney:true,requireIdleVm:true,mamaWorldPreparation:valid};
  for(const route of ['/api/reinvent-scene-v3','/api/labyrinth-transition/forge']){
   const res:Response=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+acc.worldToken},body:JSON.stringify(req)});
   assert.equal(res.status,409);assert.match((await res.json() as any).error,/Cierra la VM/);
  }
  const reread=new UnifiedWorldStore({storageDir:path.join(tmp,'unified-worlds'),sealSecret:secret}).getRecord('sess-mama-vm');
  assert.equal(reread?.manifest.manifestSha256,before);assert.equal(reread?.pendingManifest,null);
 }finally{app.closeAllConnections();await new Promise<void>(r=>app.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});}
});
test('Puck receives approved learning vocabulary, not player axes; Miniyo receives neither',async()=>{
 const http=await import('node:http'),fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mama-prompt-'));
 const logs:{puck:string[],miniyo:string[]}={puck:[],miniyo:[]};
 const mock=(kind:'puck'|'miniyo')=>http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url?.endsWith('/models'))return res.end(JSON.stringify({data:[{id:'synthetic-'+kind}]}));
  const chunks=[];for await(const c of req)chunks.push(c);
  logs[kind].push(Buffer.concat(chunks).toString());res.end(JSON.stringify({choices:[{message:{content:'{}'},finish_reason:'stop'}]}));
 });
 const listen=async(s:any)=>{await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+s.address().port;};
 const close=async(s:any)=>{s.closeAllConnections();await new Promise<void>(r=>s.close(r));};
 const puck=mock('puck'),mini=mock('miniyo');let app:any;
 try{
  const puckURL=await listen(puck),miniURL=await listen(mini);
  const {createT42ExpressApp}=await import('../server.ts');
  app=http.createServer(await createT42ExpressApp({privateStateDirOverride:tmp,localLlmBaseUrlsOverride:{local_gpt_oss:puckURL+'/v1',local_deepseek:miniURL+'/v1'}}));
  const base=await listen(app);
  const post=(url:string,b:unknown,token?:string)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});
  const ac=await post('/api/world/accredit',{sessionId:'sess-mama-prompt',profileId:'systems'});const {worldToken}=await ac.json() as any;assert.ok(worldToken);
  const r=await post('/api/reinvent-scene-v3',{sessionId:'sess-mama-prompt',trainingProfile:'systems',engine:'gemma_local',generateImage:false,profileAxes:{observacion:87,verificacion:63,prudencia:42,autonomia:71,tecnica:56},mamaWorldPreparation:valid},worldToken);
  assert.equal(r.status,200);
  assert.ok(logs.puck.length>0);assert.match(logs.puck.join('\n'),/ORIENTACIÓN FORMATIVA MAMA OFFICE/);
  assert.match(logs.puck.join('\n'),/Integridad y comprobación de copias/);
  assert.ok(!logs.puck.join('\n').includes('PERFIL_USUARIO'));
  assert.ok(!logs.miniyo.join('\n').includes('ORIENTACIÓN FORMATIVA MAMA OFFICE'));
  assert.ok(!logs.miniyo.join('\n').includes('PERFIL_USUARIO'));
 }finally{if(app)await close(app);await close(puck);await close(mini);fs.rmSync(tmp,{recursive:true,force:true});}
});
