/** Read-only teaching-cycle projection. Not a StoryTreeSpec or evidence authority. */
const BOARDS={5:{intersections:25,saturationCeiling:22,maxMimeticEchoes:3},9:{intersections:81,saturationCeiling:72,maxMimeticEchoes:12},13:{intersections:169,saturationCeiling:152,maxMimeticEchoes:25},19:{intersections:361,saturationCeiling:324,maxMimeticEchoes:54}} as const;
const PRIVATE=new Set(['draft','teacherNotes','rubric','solution','closure','originId','proofPlan','assistance','api_key','apiKey','key','password']);
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj=>{if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Estructura de ciclo inválida.');return x as Obj;};
const list=(x:unknown,max:number):unknown[]=>{if(!Array.isArray(x)||x.length>max)throw new Error('Lista de ciclo inválida.');return x;};
const text=(x:unknown,max=64000):string=>{if(typeof x!=='string'||x.length>max)throw new Error('Texto de ciclo inválido.');return x;};
function rejectPrivate(x:unknown,depth=0):void {
  if(depth>32)throw new Error('Estructura demasiado profunda.');
  if(Array.isArray(x)){for(const v of x)rejectPrivate(v,depth+1);return;}
  if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){if(PRIVATE.has(k))throw new Error('El expediente contiene información reservada. Exporta la edición de alumnado desde Mama Office.');rejectPrivate(v,depth+1);}
}
const link=(v:unknown):string|undefined=>{
 try{const u=new URL(text(v,2048));return u.protocol==='https:'&&['alawise.es','www.alawise.es','fox.ask-jeeves.pro','fox.malapinta.es','labyrinth.t42.pro','camelot.t42.pro'].includes(u.hostname)&&!u.username&&!u.password?u.href:undefined;}catch{return undefined;}
};
export function parseMamaStudentCycle(raw:unknown){
 const c=obj(raw);if(c.schema!=='t42-learning-cycle-student-v1'||c.audience!=='student')throw new Error('Importa únicamente la edición de alumnado de Mama Office (JSON). No es una partida ni un expediente de juego.');
 rejectPrivate(c);
 const m=obj(c.metadata),b=obj(c.boardProfile),size=m.boardSize;
 if(typeof size!=='number'||!Object.hasOwn(BOARDS,size)||b.size!==size)throw new Error('Tablero de referencia no reconocido.');
 const board=BOARDS[size as keyof typeof BOARDS];
 for(const k of Object.keys(board) as (keyof typeof board)[])if(b[k]!==board[k])throw new Error('Perfil Go no coincide con el contrato del juego.');
 const title=text(m.title);if(!title.trim())throw new Error('Falta título.');
 const branches=list(c.branches,48).map(x=>{const v=obj(x);return {id:text(v.id,120),label:text(v.label,500),obligation:text(v.obligation),source:link(v.source)};});
 const cases=list(c.cases,288).map(x=>{const v=obj(x);if(v.classification!=='conceptual_not_observed')throw new Error('La ficha no es un caso conceptual Atlas.');return {id:text(v.id,120),title:text(v.title,500),scenario:text(v.scenario),evidence:text(v.evidence),question:text(v.question),plannedEvidence:list(v.plannedEvidence,10000).map(x=>text(obj(x).statement)),url:link(v.url)};});
 const readings=list(c.readings,100).map(x=>{const v=obj(x);return {id:text(v.id,120),title:text(v.title,500),use:text(v.use),question:text(v.question),url:link(v.url),rightsStatus:text(v.rightsStatus,500)};});
 if(!branches.length||!cases.length||new Set(branches.map(x=>x.id)).size!==branches.length||new Set(cases.map(x=>x.id)).size!==cases.length)throw new Error('Selección vacía o duplicada.');
 return {title,level:text(m.level,100),boardSize:size,board,objectives:text(m.objectives),questions:text(m.questions),practice:text(m.practice),bibliography:text(m.bibliography),branches,cases,readings};
}
export type MamaStudentCycle=ReturnType<typeof parseMamaStudentCycle>;
export function mamaOfficeLinks(origin?:string){
 const allowed=['https://labyrinth.t42.pro','https://camelot.t42.pro','https://fox.malapinta.es'];
 const base=origin&&allowed.includes(origin)?origin:'https://labyrinth.t42.pro';
 return {office:base+'/mama-catedra/',map:base+'/mama-catedra/mapa/',offline:base+'/mama-catedra/offline.html',bundledOffline:'/mama-catedra-offline.html'};
}
