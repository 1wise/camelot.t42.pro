import type {GameState,TrainingProfileId} from '../types/game';
import {examFor} from './eruditeExam';
import {ERUDITE_CRITERIA,studyCaseKey,validStudyCase} from '../types/marianeStudy';
import {BUILTIN_STORY_TREES,createPhase2Session,exportPhase2SaveJson,importPhase2SaveJson,validateAndNormalizeStoryTree,type Phase2SessionState,type StoryTreeSpec} from './phase2Engine';

export const BACKUP_SCHEMA='t42-game-save-v1';
export const CASES='labyrinth_eigo1_cases_v1', TREES='labyrinth_eigo1_generated_cases_v1', ACTIVE='labyrinth_eigo1_active_tree_v1';
// Old keys remain untouched: they have no reliable owner. Never adopt them automatically.
export function mesaStorageKeys(sessionId?:string){
  const suffix=':partida:'+encodeURIComponent(sessionId||'practica-independiente');
  return {cases:CASES+suffix,trees:TREES+suffix,active:ACTIVE+suffix};
}
const EXAM='t42-erudito-examen-v1:', REVIEW='t42-erudito-autoevaluacion-v1';
const MAX_BYTES=40*1024*1024;
export const MAX_BACKUP_BYTES=MAX_BYTES;
type Bag=Record<string,any>;
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>;
const obj=(x:unknown): x is Bag=>!!x&&typeof x==='object'&&!Array.isArray(x);
const safeId=(x:unknown):x is string=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,180}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const SECRET=/^(?:__proto__|prototype|constructor|worldToken|teamJoinToken|jobToken|draftToken|handoffToken|sshGrant|grant|authorization|bearer|accessToken|refreshToken|apiKey|apiKeyInRam|api_key|secret|privateKey|password|passphrase)$/i;
function scrub(x:any,depth=0):any{
  if(depth>64)throw Error('Estructura demasiado profunda.');
  if(Array.isArray(x))return x.map(v=>scrub(v,depth+1));
  if(!obj(x))return x;
  return Object.fromEntries(Object.entries(x).filter(([k])=>!SECRET.test(k)).map(([k,v])=>[k,scrub(v,depth+1)]));
}
function read(s:Store,key:string):any{const raw=s.getItem(key);return raw?JSON.parse(raw):null;}
function safeRead(s:Store,key:string):any{try{return read(s,key)}catch{return null}}
function validateGame(raw:unknown):GameState{
  if(!obj(raw)||!safeId(raw.sessionId)||!['INTRO','EXPLORING','CONFRONTATION','VICTORY','DEFEAT'].includes(raw.mode)||
    !['ipxe','libro','fase2_go','equipos','workstation','mesa_te','cuaderno','dosier','descargas'].includes(raw.activeView)||
    typeof raw.cwd!=='string'||!obj(raw.prologue)||!obj(raw.round42)||!obj(raw.expedition)||!obj(raw.phase1)||!obj(raw.guardias)||!obj(raw.phase3)||
    (!Array.isArray(raw.eventAuditLog)&&!Array.isArray(raw.eventLog)))throw Error('El JSON no contiene una partida T42 compatible.');
  // Reject corrupt core collections rather than silently restoring fabricated defaults.
  for(const k of ['customNotes','manualDeductions','terminalLines','earnedGems','readFiles','discoveredObservationIds','resolvedPillars'])if(!Array.isArray(raw[k]))throw Error('Partida incompleta: '+k);
  if(!Array.isArray(raw.prologue.inspectedTestimonies)||typeof raw.round42.elapsedMinutes!=='number'||![1,2,3,4].includes(raw.phase))throw Error('Prólogo o fase incompatible.');
  if(raw.trainingProfile!==undefined&&!['data','systems','monitor','penetration'].includes(raw.trainingProfile))throw Error('Perfil formativo incompatible.');
  if(raw.foxAccess!==undefined&&(!obj(raw.foxAccess)||typeof raw.foxAccess.verified!=='boolean'))throw Error('Acreditación local inválida.');
  if(!Number.isInteger(raw.expedition.dayNumber)||raw.expedition.dayNumber<1||!Array.isArray(raw.expedition.independentProofsRead))throw Error('Jornada inválida.');
  const s=scrub(raw);if(!Array.isArray(s.eventAuditLog))s.eventAuditLog=s.eventLog;delete s.eventLog;
  return s as GameState;
}
function validateMesa(raw:unknown):Phase2SessionState{
  if(!obj(raw)||raw.schemaVersion!=='t42-phase2-save-v1'||!safeId(raw.treeId)||!Array.isArray(raw.claims)||!Array.isArray(raw.decisionsLog))throw Error('Mesa guardada inválida.');
  const mesa=scrub(raw) as Phase2SessionState;
  let trees:Record<string,StoryTreeSpec>={};
  if(mesa.activeTreeSnapshot){
    if(mesa.activeTreeSnapshot.id!==mesa.treeId||!validateAndNormalizeStoryTree(mesa.activeTreeSnapshot).ok)throw Error('Árbol de la mesa inválido.');
    trees={[mesa.treeId]:mesa.activeTreeSnapshot};
  } else if(!Object.hasOwn(BUILTIN_STORY_TREES,mesa.treeId))throw Error('Falta el expediente de la mesa.');
  const result=importPhase2SaveJson(JSON.stringify(mesa),createPhase2Session({treeId:mesa.treeId,extraTrees:trees}),trees);
  if(!result.ok||result.state.treeId!==mesa.treeId)throw Error(result.error||'No se reconoce la mesa.');
  // Keep original records/decisions, but never resume a multiplayer authorization from a file.
  return {...mesa,playMode:'solo_all_branches',lastRouteTelemetry:null};
}
function caseKeys(value:unknown,keys=new Set<string>()):Set<string>{
  if(!value||typeof value!=='object')return keys;
  if(validStudyCase(value)){keys.add(studyCaseKey(value));return keys;}
  if(Array.isArray(value)){for(const x of value)caseKeys(x,keys);}else for(const x of Object.values(value))caseKeys(x,keys);
  return keys;
}
function examAnswers(raw:unknown,checkpoint:string,sessionId:string):Record<string,number>|null{
  if(!checkpoint.startsWith(sessionId+':')||!obj(raw))return null;
  const tail=checkpoint.slice(sessionId.length+1);
  const m=/^([1-9]\d{0,5}):(data|systems|monitor|penetration)$/.exec(tail);
  if(!m)return null;
  const qs=examFor(m[2] as TrainingProfileId,Number(m[1]));
  if(!qs.every(q=>Number.isInteger(raw[q.id])&&raw[q.id]>=0&&raw[q.id]<q.options.length))return null;
  return Object.fromEntries(qs.map(q=>[q.id,raw[q.id]]));
}
function cleanReview(raw:unknown,allowed:Set<string>):Record<string,string[]>{
  if(!obj(raw))return {};
  const criteria=new Set<string>(ERUDITE_CRITERIA.map(c=>c.id));
  return Object.fromEntries(Object.entries(raw).filter(([k,v])=>allowed.has(k)&&Array.isArray(v)).map(([k,v])=>[k,[...new Set((v as unknown[]).filter((x):x is string=>typeof x==='string'&&criteria.has(x)))]]));
}
export interface SessionBackup {
  schemaVersion:typeof BACKUP_SCHEMA;
  exportedAt:string;
  state:GameState;
  mesa:Phase2SessionState|null;
  erudito:{exams:Record<string,Record<string,number>>;reviews:Record<string,string[]>};
}
export type ParsedBackup=SessionBackup&{legacy:boolean};
export function buildSessionBackup(state:GameState,storage?:Store):SessionBackup{
  const clean=validateGame(state);
  if(!storage)return {schemaVersion:BACKUP_SCHEMA,exportedAt:new Date().toISOString(),state:clean,mesa:null,erudito:{exams:{},reviews:{}}};
  const keys=mesaStorageKeys(clean.sessionId);
  const active=storage.getItem(keys.active);
  let mesa:Phase2SessionState|null=null;
  if(safeId(active)){
    const saved=safeRead(storage,keys.cases), extra=safeRead(storage,keys.trees);
    const row=obj(saved)?saved[active]:null;
    if(row){
      const exported=JSON.parse(exportPhase2SaveJson(row,obj(extra)?extra:{}));
      mesa=validateMesa(exported);
    }
  }
  const exams:SessionBackup['erudito']['exams']={};
  for(let i=0;i<storage.length;i++){
    const k=storage.key(i);if(!k?.startsWith(EXAM+clean.sessionId+':'))continue;
    const checkpoint=k.slice(EXAM.length),answers=examAnswers(safeRead(storage,k),checkpoint,clean.sessionId);
    if(answers)exams[checkpoint]=answers;
  }
  const reviews=cleanReview(safeRead(storage,REVIEW),caseKeys([clean,mesa]));
  return {schemaVersion:BACKUP_SCHEMA,exportedAt:new Date().toISOString(),state:clean,mesa,erudito:{exams,reviews}};
}
export function parseSessionBackup(text:string):ParsedBackup{
  if(text.length>MAX_BYTES)throw Error('Archivo demasiado grande.');
  const raw=JSON.parse(text);if(!obj(raw))throw Error('JSON de partida inválido.');
  const modern=raw.schemaVersion===BACKUP_SCHEMA;
  if(!modern&&raw.schemaVersion&&raw.schemaVersion!=='t42-beta-v1'&&raw.schemaVersion!=='t42-notebook-full-v1')throw Error('Formato de partida no reconocido.');
  const state=validateGame(modern||raw.schemaVersion==='t42-beta-v1'?raw.state:raw.schemaVersion==='t42-notebook-full-v1'?raw.resumableState:raw);
  const mesa=modern&&raw.mesa!==null?validateMesa(raw.mesa):null;
  const exams:SessionBackup['erudito']['exams']={};
  if(modern&&obj(raw.erudito)&&obj(raw.erudito.exams))for(const [k,v] of Object.entries(raw.erudito.exams)){
    const a=examAnswers(v,k,state.sessionId);if(!a)throw Error('Examen de Erudito incompatible con la partida.');exams[k]=a;
  }
  const reviews=modern?cleanReview(raw.erudito?.reviews,caseKeys([state,mesa])):{};
  return {schemaVersion:BACKUP_SCHEMA,exportedAt:typeof raw.exportedAt==='string'?raw.exportedAt:'',state,mesa,erudito:{exams,reviews},legacy:!modern};
}
// Only the active case and Erudito assignments included in the file; do not overwrite unrelated browser items.
export function restoreBackupAnnex(backup:ParsedBackup,storage:Store,main?:{key:string;value:string}):void{
  const changes=new Map<string,string|null>();
  if(main)changes.set(main.key,main.value);
  if(!backup.legacy){
  const keys=mesaStorageKeys(backup.state.sessionId);
  if(backup.mesa){
    const m=backup.mesa;
    changes.set(keys.cases,JSON.stringify({...safeRead(storage,keys.cases),[m.treeId]:m}));
    if(m.activeTreeSnapshot)changes.set(keys.trees,JSON.stringify({...safeRead(storage,keys.trees),[m.treeId]:m.activeTreeSnapshot}));
    changes.set(keys.active,m.treeId);
  }else changes.set(keys.active,null);
  for(const [k,v] of Object.entries(backup.erudito.exams))changes.set(EXAM+k,JSON.stringify(v));
  if(Object.keys(backup.erudito.reviews).length)changes.set(REVIEW,JSON.stringify({...safeRead(storage,REVIEW),...backup.erudito.reviews}));
  }
  const previous=new Map([...changes.keys()].map(k=>[k,storage.getItem(k)]));
  try{for(const[k,v]of changes){if(v===null)storage.removeItem(k);else storage.setItem(k,v);}}
  catch(e){for(const[k,v]of previous){try{if(v===null)storage.removeItem(k);else storage.setItem(k,v)}catch{}}throw Error('No hay espacio para recuperar la mesa o Erudito; se ha conservado la partida abierta.');}
}
