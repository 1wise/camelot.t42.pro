import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ALAWISE_CLASSICS,selectClassicReadings,classicReadingPrompt} from '../src/engine/alawiseClassicReadings';
import {MAMA_WORLD_INDEX} from '../src/engine/mamaWorldPreparation';
test('31 approved reading references, no copyrighted book body or contemporary works',()=>{
 assert.equal(ALAWISE_CLASSICS.length,31);assert.equal(new Set(ALAWISE_CLASSICS.map(r=>r.id)).size,31);
 const branches=new Set(MAMA_WORLD_INDEX.branches.map(b=>b.id));
 for(const r of ALAWISE_CLASSICS){assert(r.themeIds.every(id=>branches.has(id)));assert.match(r.url,/^https:\/\/(www\.)?alawise\.es\//);assert(!('originalText' in r));assert(!('text' in r));}
 for(const slug of ['the-psychedelic-experience','the-tao-of-programming','the-masters-of-destiny','a-los-pies-del-maestro','1-s'])assert(!ALAWISE_CLASSICS.some(r=>r.id===slug));
});
test('branch-aware bounded readings and independent original prompt',()=>{
 for(const profile of ['data','systems','monitor','penetration'] as const){
   const r=selectClassicReadings(profile,[],0);assert.equal(r.length,3);
   assert.notDeepEqual(r.map(x=>x.id),selectClassicReadings(profile,[],1).map(x=>x.id));assert(classicReadingPrompt(profile).length<2500);
 }
 assert(selectClassicReadings('data',['fuentes-contraste'],0).every(r=>r.themeIds.includes('fuentes-contraste')));
 assert.match(classicReadingPrompt('data'),/NO PROBATORIA/);
});
test('offline catalog same reading IDs and existing cycles accessible',()=>{
 const html=fs.readFileSync(new URL('../public/mama-catedra-offline.html',import.meta.url),'utf8');
 const d=JSON.parse(html.match(/<script type="application\/json" id="catalog-data">([^]*?)<\/script>/)![1]);
 assert.deepEqual(d.readings.map((r:any)=>r.id),ALAWISE_CLASSICS.map(r=>r.id));assert.equal(d.cases.length,288);
 assert(html.includes("x.edition==='mama-catedra-docente-v0.4.2-51085ae6570522fe'"));
});
