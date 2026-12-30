import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {buildBuiltinTop144AlertsCatalog,buildBuiltinTop144LinuxCatalog} from '../src/data/foxTop144BuiltinCatalog.ts';
import {validateTop144CatalogBundle} from '../src/engine/foxTop144Matrix.ts';
import {resolveFoxContinuity,foxAtlasFingerprint,FOX_V19_ATLAS_HASH,projectFoxFormativeReceipt} from '../src/server/foxContinuity.ts';
import {createT42ExpressApp} from '../server.ts';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/fox-v19-atlas.json',import.meta.url),'utf8'));
function atlas(){
 const l=buildBuiltinTop144LinuxCatalog(),a=buildBuiltinTop144AlertsCatalog();
 for(const x of l.piezas){const n=fixture.catalog.maintenance.find((f:any)=>f.codigo===x.codigo);x.nombre=n.titulo; x.disciplina=n.disciplina;}
 for(const x of a.avisos){const n=fixture.catalog.alerts.find((f:any)=>f.codigo===x.codigo);x.titulo=n.titulo;x.disciplina=n.disciplina;x.prioridadEditorial=n.prioridadEditorial;}
 return validateTop144CatalogBundle(l,a);
}
test('Fox V19 exact receipt and atlas revision, no fallback to unknown codes or incorrect cohort',()=>{
 const b=atlas();assert.equal(foxAtlasFingerprint(b),FOX_V19_ATLAS_HASH);
 const r=resolveFoxContinuity(fixture.receipt,fixture.key,b);
 assert(r.ok&&r.continuity);assert.equal(Object.keys(r.continuity.pairs).length,4);
 assert.deepEqual(resolveFoxContinuity(projectFoxFormativeReceipt(fixture.receipt),fixture.key,b),r);
 const wrong=structuredClone(fixture.receipt);wrong.folios[0].codigo='LINUX-999';
 assert.deepEqual(resolveFoxContinuity(wrong,fixture.key,b),{ok:false,reason:'fox_quartet_mismatch'});
 const changed=structuredClone(fixture.receipt);changed.atlasRef='0'.repeat(40);
 assert.deepEqual(resolveFoxContinuity(changed,fixture.key,b),{ok:false,reason:'fox_atlas_revision_mismatch'});
 assert.deepEqual(resolveFoxContinuity(fixture.receipt,fixture.key,validateTop144CatalogBundle(buildBuiltinTop144LinuxCatalog(),buildBuiltinTop144AlertsCatalog())),{ok:false,reason:'fox_atlas_revision_mismatch'});
 assert.deepEqual(resolveFoxContinuity(undefined,undefined,b,r.continuity),r);
});
test('HTTP: strict continuity reaches sealed quartet, reuse stays identical, incorrect imported receipt rejected before forge',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'t42-fox-v19-'));
 const app=await createT42ExpressApp({privateStateDirOverride:tmp,top144CatalogOverride:atlas()});
 const srv=http.createServer(app);await new Promise<void>(r=>srv.listen(0,'127.0.0.1',()=>r()));
 const addr=srv.address();assert(addr&&typeof addr==='object');
 const url='http://127.0.0.1:'+addr.port;
 const post=(p:string,b:any,t?:string)=>fetch(url+p,{method:'POST',headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:JSON.stringify(b)});
 try{
  const sid='fox-v19-fixture';
  const acc=await post('/api/world/accredit',{sessionId:sid,branch:'monitor'});
  assert.equal(acc.status,201);const token=(await acc.json()).worldToken;
  const body={sessionId:sid,trainingProfile:'monitor',engine:'guion_local',generateImage:false,
    foxBook:{bookKeyGrouped:fixture.key,extraData:{formacionV3:fixture.receipt}}};
  const wrong=structuredClone(body);wrong.foxBook.extraData.formacionV3.folios[3].codigo='LINUX-999';
  const reject=await post('/api/labyrinth-transition/forge',wrong,token);
  assert.equal(reject.status,409);
  const f=await post('/api/labyrinth-transition/forge',body,token);
  assert.equal(f.status,202);const j=await f.json();
  let result:any;
  for(let i=0;i<60;i++){
    const s=await fetch(url+'/api/labyrinth-transition/status/'+j.jobId,{headers:{Authorization:'Bearer '+j.jobToken}}).then(r=>r.json());
    if(s.status==='completed'){result=s.result;break;}
    if(s.status==='failed')throw Error(s.error);await new Promise(r=>setTimeout(r,25));
  }
  assert(result?.foxContinuity);
  const expected=resolveFoxContinuity(fixture.receipt,fixture.key,atlas());
  assert(expected.ok&&expected.continuity);
  assert.deepEqual(result.top144QuartetCodes,expected.continuity.pairs);
  const vfs=await post('/api/world/vfs-inspect',{sessionId:sid,relativePath:'cuarteto_formativo_top144.txt'},token);
  assert.equal(vfs.status,200);const text=(await vfs.json()).content;
  for(const p of Object.values(expected.continuity.pairs)){assert(text.includes(p.linuxCode));assert(text.includes(p.alertCode));}
  assert(text.includes(expected.continuity.receiptSha256));
  const reuse=await post('/api/labyrinth-transition/forge',body,token);
  assert.equal(reuse.status,200);const q=await reuse.json();assert.equal(q.manifestSha256,result.manifestSha256);
  assert.deepEqual(q.result.foxContinuity,expected.continuity);
  assert.equal((await post('/api/labyrinth-transition/forge',wrong,token)).status,409);
 }finally{srv.closeAllConnections();await new Promise<void>(r=>srv.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});}
});

test('HTTPS browser accreditation resumes only the same member using a host-only secure cookie',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'t42-resume-'));
 const app=await createT42ExpressApp({privateStateDirOverride:tmp,top144CatalogOverride:atlas()});
 const srv=http.createServer(app);await new Promise<void>(r=>srv.listen(0,'127.0.0.1',()=>r()));
 const addr=srv.address();assert(addr&&typeof addr==='object');
 const base='http://127.0.0.1:'+addr.port, origin=base.replace('http:', 'https:');
 const acc=(id:string,cookie?:string,from=origin,site='same-origin')=>fetch(base+'/api/world/accredit',{method:'POST',headers:{'Content-Type':'application/json',Origin:from,'Sec-Fetch-Site':site,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify({sessionId:id,branch:'systems'})});
 try {
  const a=await acc('fox-resume-a');assert.equal(a.status,201);const d=await a.json();
  const setCookie=a.headers.get('set-cookie');assert.ok(setCookie);assert.match(setCookie,/^__Host-t42w-[a-f0-9]{32}=/);assert.match(setCookie,/; Path=\//);assert.match(setCookie,/; HttpOnly/);assert.match(setCookie,/; Secure/);assert.match(setCookie,/; SameSite=Strict/);
  assert.doesNotMatch(setCookie,/; Domain=/i);const cookie=setCookie.split(';')[0];
  const resumed=await acc('fox-resume-a',cookie);assert.equal(resumed.status,200);assert.equal((await resumed.json()).worldToken,d.worldToken);
  assert.equal((await acc('fox-resume-a')).status,403);
  assert.equal((await acc('fox-resume-a',cookie,'https://elsewhere.invalid','cross-site')).status,403);
  assert.equal((await acc('fox-resume-a',cookie,origin,'same-site')).status,403);
  assert.equal((await acc('fox-resume-b')).status,201);
  assert.equal((await acc('fox-resume-b',cookie)).status,403);
  const state=await fetch(base+'/api/world/state?sessionId=fox-resume-a',{headers:{Cookie:cookie}});assert.equal(state.status,403);
  assert.equal((await fetch(base+'/api/world/state?sessionId=fox-resume-a',{headers:{Authorization:'Bearer '+d.worldToken}})).status,200);
 }finally{srv.closeAllConnections();await new Promise<void>(r=>srv.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});}
});

test('training vocabulary keeps arguments and hidden evidence policy intact; TAB never executes a command',async()=>{
 const {TRAINING_COMMAND_ALIASES,normalizeTrainingCommand,buildTrainingAliasProfile,completeTrainingPrefix}=await import('../src/engine/trainingCommandLexicon.ts');
 const {generateOriginalDossier,resolveExpedienteSubrootCommand}=await import('../src/engine/dossierGenerator.ts');
 const {ptyCommandBarInput}=await import('../src/engine/ptyCommandBar.ts');
 assert.equal(Object.keys(TRAINING_COMMAND_ALIASES).length,16);
 assert.equal(normalizeTrainingCommand('  lire-fichier /subroot/Un_Fichier.txt'),'  cat /subroot/Un_Fichier.txt');
 assert.equal(normalizeTrainingCommand('cat list-directory'),'cat list-directory');
 assert.equal(normalizeTrainingCommand('\\list-directory -a'),'\\list-directory -a');
 assert.equal(normalizeTrainingCommand('list-directory-and-run'),'list-directory-and-run');
 const d=generateOriginalDossier({seed:'training-lang-test'});
 const args={cwd:'/subroot',aliasActive:true,tree:d.tree};
 for(const a of ['list-directory','listar-directorio','llistar-directori','lister-repertoire']) {
   assert.deepEqual(resolveExpedienteSubrootCommand({...args,command:a}),resolveExpedienteSubrootCommand({...args,command:'ls'}));
 }
 assert.deepEqual(resolveExpedienteSubrootCommand({...args,command:'print-working-directory'}),resolveExpedienteSubrootCommand({...args,command:'pwd'}));
 assert.deepEqual(completeTrainingPrefix('chan',[]),{completed:'change',candidates:['change-directory','changer-repertoire']});
 assert.equal(completeTrainingPrefix('change-d',[]).completed,'change-directory ');
 assert.deepEqual(completeTrainingPrefix('cat Fo',['cat'],['Foo.txt','Folder/']),{completed:'cat Fo',candidates:['Folder/','Foo.txt']});
 assert.equal(ptyCommandBarInput('cat E','complete'),'cat E\t');
 assert.equal(ptyCommandBarInput('cat E','execute'),'cat E\r');
 assert.equal(fs.readFileSync(new URL('../deploy/camelot/91-t42-language.sh',import.meta.url),'utf8'),buildTrainingAliasProfile());
});
