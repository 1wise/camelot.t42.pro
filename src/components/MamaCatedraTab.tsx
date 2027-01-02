import {AlaWiseClassicsPanel} from './AlaWiseClassicsPanel';
import {MamaWorldPreparationPanel} from './MamaWorldPreparationPanel';
import type { MamaWorldIntent } from '../engine/mamaWorldPreparation';
import type { PlayerProfileAxes, TrainingProfileId } from '../types/game';
import React, {useRef,useState} from 'react';
import {BookOpen,Compass,Download,ExternalLink,FileJson,GraduationCap,Trash2} from 'lucide-react';
import {mamaOfficeLinks,parseMamaStudentCycle,type MamaStudentCycle} from '../engine/mamaLearningCycle';

const button='inline-flex items-center gap-2 rounded-lg border border-[#C9B99B] bg-[#FAF7F0] px-3.5 py-2 font-semibold text-stone-800 transition hover:bg-amber-50';
const box='rounded-xl border border-[#DDD3C0] bg-[#FCFAF5] p-4';
const body='mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800';

export function MamaCatedraTab({preparation,axes,profile,onApplyPreparation}:{preparation?:MamaWorldIntent;axes?:PlayerProfileAxes;profile?:TrainingProfileId;onApplyPreparation?:(intent:MamaWorldIntent)=>void} = {}){
 const links=mamaOfficeLinks(typeof window==='undefined'?undefined:window.location.origin);
 const input=useRef<HTMLInputElement>(null);
 const [cycle,setCycle]=useState<MamaStudentCycle|null>(null);
 const [error,setError]=useState('');
 async function importCycle(event:React.ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  try{if(file.size>8*1024*1024)throw new Error('El archivo excede 8 MiB.');const next=parseMamaStudentCycle(JSON.parse(await file.text()));setCycle(next);setError('');}
  catch(e){setError(e instanceof Error?e.message:'No se pudo abrir el ciclo.');}
 }
 return <div className="space-y-4" data-mama-catedra="v0.4.2">
  <section className="rounded-xl border border-[#C9B99B] bg-[#F3EDE0] p-5">
   <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-900"><GraduationCap className="h-5 w-5"/> FOX · Cátedra · Mama Office</div>
   <h3 className="mt-2 font-serif text-2xl font-bold">Mama Ask-Jeeves</h3>
   <p className={body}>Despacho de profesorado: ciclos formativos, casos FOX y lecturas AlaWise. El profesor elige y revisa; los modelos propios o globales son opcionales. El ciclo es independiente de las partidas y no tiene reloj ni contador de sesiones.</p>
   <div className="mt-4 flex flex-wrap gap-2">
    <a href={links.office} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 font-semibold text-amber-50 hover:bg-stone-700"><ExternalLink className="h-4 w-4"/>Abrir despacho docente</a>
    <a href={links.map} target="_blank" rel="noopener noreferrer" className={button}><Compass className="h-4 w-4"/>Mapa formativo y guía</a>
    <a href={links.bundledOffline} download="Mama-Office-Catedra.html" className={button}><Download className="h-4 w-4"/>Descargar edición autónoma</a>
   </div>
   <p className="mt-3 text-xs leading-relaxed text-stone-600">El despacho online se abre en otra pestaña: no recibe la sesión, el expediente activo, las notas ni las claves del juego. La descarga funciona sin red ni modelo.</p>
  </section>
  <MamaWorldPreparationPanel current={preparation} axes={axes} profile={profile} onApply={onApplyPreparation}/>
  <AlaWiseClassicsPanel profile={profile} branchIds={preparation?.branchIds}/>
  <section className={box}>
    <h3 className="flex items-center gap-2 font-serif text-lg font-bold"><BookOpen className="h-4 w-4"/> Lectura de un ciclo docente</h3>
    <p className={body}>Importa el JSON de alumnado generado en Mama Ask-Jeeves. Puedes consultar sus preguntas, casos y lecturas sin salir del despacho del juego. No se modifican el estado de la partida, la autoridad de evidencias ni el registro Go.</p>
    <input ref={input} type="file" accept=".json,application/json" onChange={importCycle} className="hidden"/>
    <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={()=>input.current?.click()} className={button}><FileJson className="h-4 w-4"/>Importar ciclo alumnado JSON</button>{cycle&&<button type="button" className={button} onClick={()=>{setCycle(null);setError('')}}><Trash2 className="h-4 w-4"/>Cerrar ciclo</button>}</div>
    {error&&<p role="alert" className="mt-3 rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm text-rose-900">{error}</p>}
    {cycle&&<div className="mt-4 space-y-3">
     <h4 className="font-serif text-xl font-bold">{cycle.title}</h4><p className="text-xs text-stone-600">{cycle.level} · Go {cycle.boardSize}×{cycle.boardSize} · referencia de capacidad {cycle.board.saturationCeiling} variables / {cycle.board.maxMimeticEchoes} ecos · lectura, no partida</p>
     {([['Objetivos',cycle.objectives],['Preguntas de reflexión',cycle.questions],['Práctica',cycle.practice],['Bibliografía docente',cycle.bibliography]] as const).map(([title,value])=>value&&<article key={title} className={box}><h5 className="font-semibold">{title}</h5><p className={body}>{value}</p></article>)}
     <article className={box}><h5 className="font-semibold">Ramas de estudio ({cycle.branches.length})</h5>{cycle.branches.map(b=><p key={b.id} className={body}><strong>{b.label}</strong> · {b.obligation}{b.source&&<> · <a className="underline" href={b.source} target="_blank" rel="noopener noreferrer">Fuente</a></>}</p>)}</article>
     {cycle.cases.map(c=><article className={box} key={c.id}><h5 className="font-semibold">{c.id} · {c.title}</h5><p className="text-xs text-stone-600">Caso conceptual, no incidente atribuido</p><p className={body}>{c.scenario}</p><p className={body}><b>Evidencia que se presenta:</b> {c.evidence}</p><p className={body}><b>Pregunta:</b> {c.question}</p>{c.plannedEvidence.length>0&&<ul className="ml-5 mt-2 list-disc text-sm">{c.plannedEvidence.map((p,i)=><li key={i} className="whitespace-pre-wrap break-words">{p}</li>)}</ul>}{c.url&&<a className="text-sm underline" href={c.url} target="_blank" rel="noopener noreferrer">Ficha original</a>}</article>)}
     {cycle.readings.map(r=><article key={r.id} className={box}><h5 className="font-semibold">{r.title}</h5><p className="text-xs text-stone-600">{r.rightsStatus}</p><p className={body}>{r.use}</p><p className={body}>{r.question}</p>{r.url&&<a href={r.url} target="_blank" rel="noopener noreferrer" className="underline text-sm">Lectura</a>}</article>)}
    </div>}
  </section>
 </div>
}
