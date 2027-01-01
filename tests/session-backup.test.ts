import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SessionBackupDialog} from '../src/components/SessionBackupDialog';
import {FoxEntryLinks} from '../src/components/FoxEntryLinks';
import {createInitialRound42,createInitialExpedition} from '../src/engine/mateo';
import type {GameState} from '../src/types/game';
import {generateOriginalDossier} from '../src/engine/dossierGenerator';
import {createPhase2Session} from '../src/engine/phase2Engine';
import {examFor} from '../src/engine/eruditeExam';
import {ACTIVE,CASES,TREES,buildSessionBackup,parseSessionBackup,restoreBackupAnnex} from '../src/engine/sessionBackup';

class MemoryStore {
  m=new Map<string,string>(); failKey:string|null=null;
  get length(){return this.m.size}
  key(i:number){return [...this.m.keys()][i]??null}
  getItem(k:string){return this.m.get(k)??null}
  setItem(k:string,v:string){if(k===this.failKey){this.failKey=null;throw Error('quota')}this.m.set(k,v)}
  removeItem(k:string){this.m.delete(k)}
}
const state=()=>({sessionId:'t42_test',mode:'EXPLORING',activeView:'fase2_go',cwd:'/subroot',trainingProfile:'systems',
  phase:2,prologue:{inspectedTestimonies:[]},round42:createInitialRound42(),expedition:createInitialExpedition(2),phase1:{},guardias:{},phase3:{},
  foxAccess:{verified:true,fullBook:{extraData:{worldToken:'not-for-backup'}}},eventAuditLog:[],customNotes:[{id:'n',text:'nota de prueba'}],
  terminalLines:[],manualDeductions:[],earnedGems:[],readFiles:[],discoveredObservationIds:[],resolvedPillars:[]}) as unknown as GameState;
test('session, generated active case, local exam and only relevant study results roundtrip; no access tokens',()=>{
  const store=new MemoryStore(),s=state();
  const tree=generateOriginalDossier({seed:'backup-fixture-1'}).tree;
  const mesa=createPhase2Session({treeId:tree.id,extraTrees:{[tree.id]:tree}});
  store.setItem(ACTIVE,tree.id);
  store.setItem(TREES,JSON.stringify({[tree.id]:tree}));
  store.setItem(CASES,JSON.stringify({[tree.id]:{...mesa,worldToken:'not-for-backup'},unrelated:{notes:'not-for-backup'}}));
  const checkpoint=s.sessionId+':2:systems';
  const answers=Object.fromEntries(examFor('systems',2).map(q=>[q.id,q.correct]));
  store.setItem('t42-erudito-examen-v1:'+checkpoint,JSON.stringify(answers));
  store.setItem('t42-erudito-examen-v1:other:2:systems',JSON.stringify(answers));
  store.setItem('t42-erudito-autoevaluacion-v1',JSON.stringify({'unrelated@sha':['test']}));
  const file=JSON.stringify(buildSessionBackup(s,store));
  assert.ok(!file.includes('not-for-backup')&&!file.includes('unrelated'));
  const parsed=parseSessionBackup(file);
  assert.equal(parsed.state.customNotes[0].text,'nota de prueba');
  assert.equal(parsed.mesa?.treeId,tree.id);assert.deepEqual(parsed.mesa?.activeTreeSnapshot,tree);
  assert.deepEqual(parsed.erudito.exams[checkpoint],answers);
  const target=new MemoryStore();target.setItem(CASES,JSON.stringify({other:{id:'other'}}));
  restoreBackupAnnex(parsed,target,{key:'main',value:'session'});
  assert.equal(target.getItem(ACTIVE),tree.id);assert.equal(target.getItem('main'),'session');
  assert.ok(JSON.parse(target.getItem(CASES)!).other);
  assert.equal(target.getItem('t42-erudito-examen-v1:'+checkpoint),JSON.stringify(answers));
});
test('old Beta file reads, incompatible file rejected, no changes if quota fails',()=>{
  const s=state();const old=parseSessionBackup(JSON.stringify({schemaVersion:'t42-beta-v1',state:s}));
  assert.equal(old.legacy,true);assert.equal(old.state.sessionId,s.sessionId);
  assert.throws(()=>parseSessionBackup('{"schemaVersion":"unknown"}'));
  assert.throws(()=>parseSessionBackup('{"schemaVersion":"t42-game-save-v1","state":{}}'));
  const memory=new MemoryStore();memory.setItem('main','original');memory.setItem(ACTIVE,'other');
  const parsed=parseSessionBackup(JSON.stringify(buildSessionBackup(s,new MemoryStore())));
  const mesa=createPhase2Session();const m2={...parsed,mesa};
  memory.failKey=ACTIVE;
  assert.throws(()=>restoreBackupAnnex(m2,memory,{key:'main',value:'changed'}),/espacio/);
  assert.equal(memory.getItem('main'),'original');assert.equal(memory.getItem(ACTIVE),'other');
});
test('main navigation and intro expose partidas, guides precede developer downloads',()=>{
  for(const p of ['src/App.tsx','src/components/IntroScreen.tsx','src/components/DownloadAndGuideView.tsx']){
    assert.match(readFileSync(p,'utf8'),/Guardar \/ recuperar partida/);
  }
  const g=readFileSync('src/components/DownloadAndGuideView.tsx','utf8');
  assert.ok(g.indexOf('<DualRagEducationalSection />')<g.indexOf('Recursos técnicos, Git y descargas'));
  assert.ok(g.indexOf('Recursos técnicos, Git y descargas')<g.indexOf('Section 1: GitHub Repository'));
});

test('dialog visibly separates saving and recovery, and allows a saga-only file',()=>{
  const html=renderToStaticMarkup(React.createElement(SessionBackupDialog,{state:state(),blocked:false,onClose(){},onRestore(){}}));
  assert.ok(html.includes('Guardar partida (.json)')&&html.includes('Elegir archivo (.json)')&&html.includes('Incluir mesa activa y Erudito'));
  const parsed=parseSessionBackup(JSON.stringify(buildSessionBackup(state())));
  assert.equal(parsed.mesa,null);assert.deepEqual(parsed.erudito.exams,{});
});

test('FOX Tomo I is visible before saving or independent Phase 2; actual book and board links preserve the tab',()=>{
  const html=renderToStaticMarkup(React.createElement(FoxEntryLinks,{verified:false}));
  assert.match(html,/href="https:\/\/fox\.t42\.pro\/libro\.html" target="_blank" rel="noopener noreferrer"/);
  assert.match(html,/href="https:\/\/fox\.t42\.pro\/caza\.html" target="_blank" rel="noopener noreferrer"/);
  assert.ok(html.includes('Jugar al Tomo I · FOX')&&html.includes('Jugar en el tablero')&&html.includes('href="#fox-gate"'));
  assert.ok(renderToStaticMarkup(React.createElement(FoxEntryLinks,{verified:true})).includes('Volver al Tomo I'));
  const source=readFileSync('src/components/IntroScreen.tsx','utf8');
  assert.ok(source.indexOf('<FoxEntryLinks verified=')<source.indexOf('aria-label="Partidas guardadas"'));
  assert.ok(source.indexOf('id="fox-gate"')<source.indexOf('Práctica independiente · Ei-go-1'));
});
