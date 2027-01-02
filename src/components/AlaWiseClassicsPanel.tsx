import React, {useMemo,useState} from 'react';
import {BookOpen,ExternalLink} from 'lucide-react';
import {ALAWISE_CLASSICS,selectClassicReadings} from '../engine/alawiseClassicReadings';
import {PROFILE_DISCIPLINE} from '../engine/mamaWorldPreparation';
import type {TrainingProfileId} from '../types/game';
const disciplines=[['all','Todos'],['datos','Datos'],['sistemas','Sistemas'],['monitorizacion','Monitorización'],['analisis_riesgos','Análisis de riesgos']] as const;
export function AlaWiseClassicsPanel({profile,branchIds=[],dark=false}:{profile?:TrainingProfileId;branchIds?:string[];dark?:boolean}){
 const [discipline,setDiscipline]=useState<string>('all');
 const [query,setQuery]=useState('');
 const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
 const recommended=useMemo(()=>new Set(profile?selectClassicReadings(profile,branchIds).map(r=>r.id):[]),[profile,branchIds]);
 const visible=ALAWISE_CLASSICS.filter(r=>(discipline==='all'||r.disciplineIds.includes(discipline))&&normalize(r.title+' '+r.provenance.author+' '+r.reason).includes(normalize(query.trim())));
 const colors=dark?'border-[#3C4C40] bg-[#151E19] text-[#E8E6E1]':'border-[#DDD3C0] bg-[#FCFAF5] text-stone-800';
 const input=dark?'border-[#45564A] bg-[#111519] text-[#E8E6E1]':'border-[#C9B99B] bg-white text-stone-800';
 return <section className={'rounded-xl border p-4 space-y-3 '+colors} aria-label="Biblioteca AlaWise: clásicos" data-alawise-classics="31">
  <h3 className="flex gap-2 items-center text-xl font-serif font-bold"><BookOpen className="h-5 w-5"/> Biblioteca AlaWise · 31 clásicos</h3>
  <p className="text-sm leading-relaxed">Lecturas optativas vinculadas al árbol formativo. Abre las obras en AlaWise y reflexiona con tus propias palabras. Nunca sustituyen las evidencias del juego.</p>
  {profile&&<p className="text-xs opacity-80">Recomendaciones para tu disciplina: {disciplines.find(d=>d[0]===PROFILE_DISCIPLINE[profile])?.[1]||'Lectura transversal'}.</p>}
  <div className="flex flex-wrap gap-2"><input className={'min-w-40 flex-1 rounded border px-3 py-2 text-sm '+input} type="search" aria-label="Buscar clásicos" placeholder="Título, autor, tema…" value={query} onChange={e=>setQuery(e.target.value)}/>
  <select className={'rounded border px-3 py-2 text-sm '+input} aria-label="Disciplina de lectura" value={discipline} onChange={e=>setDiscipline(e.target.value)}>{disciplines.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
  <p className="text-xs opacity-80">{visible.length} de {ALAWISE_CLASSICS.length} lecturas</p>
  <div className="max-h-[26rem] overflow-y-auto space-y-2 pr-1">{visible.map(r=><article key={r.id} className={'rounded-lg border p-3 '+input}>
   <div className="flex flex-wrap gap-2 items-center"><strong>{r.title}</strong>{recommended.has(r.id)&&<span className="rounded bg-emerald-800 px-2 py-0.5 text-[10px] text-white">Recomendada</span>}</div>
   <p className="text-xs opacity-80">{r.provenance.author} · Clásico aprobado</p><p className="mt-2 text-sm leading-relaxed">{r.reason}</p><p className="mt-1 text-sm">Pregunta: {r.question}</p>
   <a className="mt-2 inline-flex items-center gap-1 text-sm underline" href={r.url} target="_blank" rel="noopener noreferrer">Leer en AlaWise <ExternalLink className="h-3 w-3"/></a>
  </article>)}{!visible.length&&<p className="p-3 text-sm">No hay coincidencias; prueba otro término.</p>}</div>
  <a href="https://alawise.es/chatwise/" target="_blank" rel="noopener noreferrer" className="text-sm underline">Conversar en ChatWise ↗</a>
 </section>;
}
