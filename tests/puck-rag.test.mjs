import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPuckRag,retrievePuckRag} from '../tools/puck-rag.mjs';
test('36 fichas originales, distribución, procedencia y visibilidad',()=>{
 const c=loadPuckRag(); assert.equal(c.length,36);
 assert.equal(c.filter(x=>x.subdomain==='core').length,8);
 for(const d of ['datos','sistemas','monitorizacion','analisis_riesgos']) assert.equal(c.filter(x=>x.subdomain===d).length,7);
 assert.ok(c.every(x=>x.source_id==='puck-original-v1'&&x.audience==='puck_editorial'));
});
test('cada perfil recibe las cuatro disciplinas, invariantes y bloque acotado',()=>{
 for(const profile of ['data','systems','monitor','penetration']){
  for(let i=0;i<36;i++){
   const r=retrievePuckRag({profile,seed:'partida-ficticia-'+i});
   assert.ok(r.chars<=3200);
   assert.ok(r.cardIds.includes('PUCK-C01')&&r.cardIds.includes('PUCK-C06'));
   for(const prefix of ['D','S','M','R']) assert.equal(r.cardIds.filter(x=>x.startsWith('PUCK-'+prefix)).length,1);
  }
 }
});
test('prioridad por objetivo, selección determinista y variedad semántica',()=>{
 const input={profile:'systems',seed:'prueba-01',objective:'gentoo compilacion arquitectura'};
 const a=retrievePuckRag(input);
 assert.deepEqual(a,retrievePuckRag(input));
 assert.ok(a.cardIds.includes('PUCK-S01'));
 const b=retrievePuckRag({...input,previousCardIds:a.cardIds});
 assert.ok(!b.cardIds.includes('PUCK-S01'));
 assert.ok(b.cardIds.includes('PUCK-C01')&&b.cardIds.includes('PUCK-C06'));
});
test('presupuesto incompatible no recorta evidencia ni permite perfil inválido',()=>{
 assert.throws(()=>retrievePuckRag({profile:'data',seed:'x',maxChars:100}));
 assert.throws(()=>retrievePuckRag({profile:'admin',seed:'x'}));
});
