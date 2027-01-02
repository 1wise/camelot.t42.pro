import readings from '../data/alawiseClassics.json';
import {MAMA_WORLD_INDEX,PROFILE_DISCIPLINE} from './mamaWorldPreparation';
import type {TrainingProfileId} from '../types/game';
export const ALAWISE_CLASSICS = readings;
export const CLASSICS_VERSION='alawise-classics-31-v1';
export type ClassicReading=typeof readings[number];
export function selectClassicReadings(profile: TrainingProfileId, branchIds: readonly string[] = [], rotation=0, limit=3):ClassicReading[]{
 const discipline=PROFILE_DISCIPLINE[profile]; if(!discipline)return [];
 const valid=new Set(MAMA_WORLD_INDEX.branches.map(b=>b.id));
 const branches=new Set(branchIds.filter(id=>valid.has(id)));
 const same=readings.filter(r=>r.disciplineIds.includes(discipline)||r.themeIds.some(id=>branches.has(id)));
 const exact=same.filter(r=>r.themeIds.some(id=>branches.has(id)));
 const indirect=same.filter(r=>!exact.includes(r));
 const rotate=(a:ClassicReading[])=>{if(!a.length)return a;const n=Math.max(0,Math.floor(Number(rotation)||0))%a.length;return [...a.slice(n),...a.slice(0,n)];};
 return [...rotate(exact),...rotate(indirect)].slice(0,Math.min(3,Math.max(1,limit)));
}
export function classicReadingPrompt(profile:TrainingProfileId,branchIds:readonly string[]=[],rotation=0):string{
 const chosen=selectClassicReadings(profile,branchIds,rotation);
 if(!chosen.length)return '';
 const projection=chosen.map(r=>({title:r.title,author:r.provenance.author,url:r.url,analogy:r.reason,question:r.question}));
 return '[LECTURAS ALAWISE · ORIENTACIÓN PROPIA · NO PROBATORIA]\n'+JSON.stringify(projection)+'\nSon referencias bibliográficas y analogías editoriales, no hechos observados ni citas textuales. Sugiere una lectura optativa cuando convenga; no inventes pasajes, no cambies pruebas, puntuaciones ni desenlace.\n[/LECTURAS ALAWISE]';
}
