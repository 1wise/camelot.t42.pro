import index from '../data/mamaWorldIndex.json';
import type { PlayerProfileAxes, TrainingProfileId } from '../types/game';

export const MAMA_WORLD_INDEX = index;
export const PRESETS = ['free','strengths','practice','contrast','manual'] as const;
export const AXES = ['observacion','verificacion','prudencia','autonomia','tecnica'] as const;
export type WorldPreset = typeof PRESETS[number];
export type Axis = typeof AXES[number];
export const PRESET_LABELS: Record<WorldPreset,string>={free:'Libre',strengths:'Potenciar cualidades',practice:'Trabajar capacidades',contrast:'Contraste interdisciplinar',manual:'Human driven'};
export const AXIS_LABELS:Record<Axis,string>={observacion:'Observación',verificacion:'Verificación',prudencia:'Prudencia',autonomia:'Autonomía',tecnica:'Técnica'};
export const PROFILE_DISCIPLINE:Record<TrainingProfileId,string>={data:'datos',systems:'sistemas',monitor:'monitorizacion',penetration:'analisis_riesgos'};
const byId=new Map(index.branches.map(b=>[b.id,b]));
const facets=new Set(index.facetOnly);
const labelSet=new Set(Object.keys(index.labels));
export interface MamaWorldIntent {
  schema:'t42-mama-world-intent-v1';
  taxonomyVersion:string;
  preset:WorldPreset;
  axis:Axis|null;
  branchIds:string[];
  tagIds:string[];
}
export function freeWorldIntent():MamaWorldIntent{
 return {schema:'t42-mama-world-intent-v1',taxonomyVersion:index.taxonomyVersion,preset:'free',axis:null,branchIds:[],tagIds:[]};
}
export function tagsForBranches(ids:string[]):string[]{
 const branches=ids.map(id=>byId.get(id)).filter(Boolean) as typeof index.branches;
 return [...new Set(branches.flatMap(b=>[...b.primaryTags,...b.relatedTags]))].filter(t=>labelSet.has(t)&&!facets.has(t)).sort();
}
export function linkedBranches(ids:string[]):string[]{
 const set=new Set(ids);
 return [...new Set(index.connections.flatMap(c=>set.has(c.from)&&!set.has(c.to)?[c.to]:set.has(c.to)&&!set.has(c.from)?[c.from]:[]))].sort();
}
function safeIds(value:unknown, max:number):string[]{
 if(!Array.isArray(value)||value.length>max||value.some(s=>typeof s!=='string'||s.length>120)||new Set(value).size!==value.length)throw new Error('Selección inválida o duplicada.');
 return [...value].sort();
}
/** Strict projection (never a prompt, score, credential, or teacher notes). */
export function parseMamaWorldIntent(raw:unknown):MamaWorldIntent {
 if(raw===undefined||raw===null)return freeWorldIntent();
 if(typeof raw!=='object'||Array.isArray(raw))throw new Error('Intención formativa inválida.');
 const r=raw as Record<string,unknown>;
 if(Object.keys(r).some(k=>!['schema','taxonomyVersion','preset','axis','branchIds','tagIds'].includes(k)))throw new Error('El archivo contiene campos no admitidos.');
 if(r.schema!=='t42-mama-world-intent-v1'||r.taxonomyVersion!==index.taxonomyVersion||!PRESETS.includes(r.preset as WorldPreset))throw new Error('Versión o preset no reconocido.');
 if(r.axis!==null&&!AXES.includes(r.axis as Axis))throw new Error('Eje formativo inválido.');
 const branchIds=safeIds(r.branchIds,4),tagIds=safeIds(r.tagIds,8);
 if(branchIds.some(id=>!byId.has(id)))throw new Error('Rama desconocida.');
 const allowed=new Set(tagsForBranches(branchIds));
 if(tagIds.some(t=>!allowed.has(t)))throw new Error('Etiqueta no vinculada a una rama seleccionada.');
 if(r.preset==='free'&&(branchIds.length||tagIds.length||r.axis!==null))throw new Error('La forja libre no admite selección dirigida.');
 if(r.preset==='manual'&&!branchIds.length)throw new Error('Selecciona una rama para Human driven.');
 return {schema:'t42-mama-world-intent-v1',taxonomyVersion:index.taxonomyVersion,preset:r.preset as WorldPreset,axis:r.axis as Axis|null,branchIds,tagIds};
}
/** Only pedagogical recommendations from game axes; no diagnosis or personality inference. */
export function recommendAxis(axes:PlayerProfileAxes|undefined,preset:'strengths'|'practice'):Axis|null {
 if(!axes||AXES.some(a=>!Number.isFinite(axes[a])))return null;
 const ordered=[...AXES].sort((a,b)=>preset==='strengths'?axes[b]-axes[a]:axes[a]-axes[b]);
 return axes[ordered[0]]===axes[ordered[1]]?null:ordered[0];
}
export function complementaryDiscipline(profile:TrainingProfileId):string{
 return index.disciplines.find(d=>d.id===PROFILE_DISCIPLINE[profile])?.complement??PROFILE_DISCIPLINE[profile];
}
/** Server constructs the objective only from the pinned vocabulary. Never raw user data. */
export function buildMamaWorldObjective(intent:MamaWorldIntent,profile:TrainingProfileId):string {
 if(intent.preset==='free')return '';
 const branches=intent.branchIds.map(id=>byId.get(id)!);
 const labels=index.labels as Record<string,string>;
 const contrast=intent.preset==='contrast'?index.disciplines.find(d=>d.id===complementaryDiscipline(profile))?.label:null;
 return [
   'ORIENTACIÓN FORMATIVA MAMA OFFICE (no cambia hechos, evidencias, puntuaciones ni desenlace; no anunciar el preset al jugador ni desvelar soluciones).',
   'Preset: '+PRESET_LABELS[intent.preset]+'.',
   intent.axis?'Practicar: '+AXIS_LABELS[intent.axis]+'.':'',
   contrast?'Lectura transversal: '+contrast+'.':'',
   branches.length?'Temas: '+branches.map(b=>b.label).join('; ')+'.':'',
   intent.tagIds.length?'Etiquetas: '+intent.tagIds.map(t=>labels[t]).join(', ')+'.':'',
   'Proponer ocasiones de práctica y preguntas, no desvelar soluciones ni alterar el cuarteto sellado.'
 ].filter(Boolean).join(' ').slice(0,950);
}
export function mamaPracticeQuestion(intent:MamaWorldIntent,profile:TrainingProfileId):string {
 if(intent.preset==='free')return '';
 const branches=intent.branchIds.map(id=>byId.get(id)!);
 if(branches.length)return ' Lectura formativa: ¿cómo aplicarías «'+branches[0].label+'» al expediente sin inventar evidencia?';
 if(intent.axis)return ' Lectura formativa: ¿qué decisión permite ejercitar '+AXIS_LABELS[intent.axis].toLowerCase()+' sin anticipar el resultado?';
 if(intent.preset==='contrast')return ' Lectura transversal: contrasta tu observación con '+(index.disciplines.find(d=>d.id===complementaryDiscipline(profile))?.label??'otra disciplina')+'.';
 return '';
}
