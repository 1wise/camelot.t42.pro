import { useState, useRef } from 'react';
import type { PlayerProfileAxes, TrainingProfileId } from '../types/game';
import { MAMA_WORLD_INDEX as index, AXES, AXIS_LABELS, PRESETS, PRESET_LABELS, freeWorldIntent,
  parseMamaWorldIntent, tagsForBranches, linkedBranches, recommendAxis, complementaryDiscipline,
  type MamaWorldIntent, type WorldPreset, type Axis } from '../engine/mamaWorldPreparation';

const labels=index.labels as Record<string,string>;
const colors:Record<string,string>={datos:'#28724d',sistemas:'#92670d',monitorizacion:'#275a92',analisis_riesgos:'#9b4037'};
const classes:Record<string,string>={datos:'md:col-start-2 md:row-start-1',analisis_riesgos:'md:col-start-1 md:row-start-2',sistemas:'md:col-start-3 md:row-start-2',monitorizacion:'md:col-start-2 md:row-start-3'};
const control='rounded border border-stone-400 bg-white px-3 py-2 text-sm';
const maps=new Map(index.branches.map(b=>[b.id,b]));

export function MamaWorldPreparationPanel({current,axes,profile='systems',onApply}:{
 current?:MamaWorldIntent; axes?:PlayerProfileAxes;profile?:TrainingProfileId;onApply?:(intent:MamaWorldIntent)=>void;
}){
 const [draft,setDraft]=useState<MamaWorldIntent>(()=>{try{return parseMamaWorldIntent(current)}catch{return freeWorldIntent()}});
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const upload=useRef<HTMLInputElement>(null);
 const tagOptions=tagsForBranches(draft.branchIds);
 const neighbors=linkedBranches(draft.branchIds);
 const enabled=draft.preset!=='free';
 function update(preset:WorldPreset){
  const axis=preset==='strengths'||preset==='practice'?recommendAxis(axes,preset):null;
  setDraft(preset==='free'?freeWorldIntent():{...draft,preset,axis});setNotice('');setError('');
 }
 function toggleBranch(id:string){
  const next=draft.branchIds.includes(id)?draft.branchIds.filter(x=>x!==id):[...draft.branchIds,id];
  if(next.length>4){setError('Selecciona hasta cuatro focos; el resto puede prepararse en otra jornada.');return;}
  const allowed=new Set(tagsForBranches(next));
  setDraft({...draft,branchIds:next,tagIds:draft.tagIds.filter(t=>allowed.has(t))});setError('');setNotice('');
 }
 function toggleTag(id:string){
  const next=draft.tagIds.includes(id)?draft.tagIds.filter(x=>x!==id):[...draft.tagIds,id];
  if(next.length>8){setError('Selecciona hasta ocho etiquetas temáticas por propuesta.');return;}
  setDraft({...draft,tagIds:next});setError('');setNotice('');
 }
 function apply(exportFile=false){
  try{
   const next=parseMamaWorldIntent(draft);
   if(exportFile){
    const url=URL.createObjectURL(new Blob([JSON.stringify(next,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='mama-world-intent.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setNotice('Propuesta exportada sin análisis personal, soluciones ni notas.');
   }else{onApply?.(next);setNotice('Orientación seleccionada para la próxima forja. La partida actual no cambia.');}
   setError('');
  }catch(e){setError(e instanceof Error?e.message:'Propuesta inválida.')}
 }
 return <section className="rounded-xl border border-[#C9B99B] bg-[#FCFAF5] p-4 text-stone-800" data-mama-world-preparation="v1">
  <p className="text-xs font-semibold uppercase tracking-widest text-amber-900">Mesa de preparación · Mechanical Intelligence {index.taxonomyVersion}</p>
  <h3 className="mt-1 font-serif text-xl font-bold">Preparar el próximo mundo</h3>
  <p className="mt-2 text-sm">El docente prepara oportunidades de práctica; el jugador toma sus propias decisiones. Las recomendaciones son formativas, no diagnósticas. No se modifica el mundo activo.</p>
  {axes&&<div className="mt-3 rounded border border-stone-300 bg-white p-3"><h4 className="text-sm font-bold">Señales del cuaderno · sólo en el despacho</h4><div className="mt-1 flex flex-wrap gap-3 text-xs">{AXES.map(a=><span key={a}>{AXIS_LABELS[a]}: {Number.isFinite(axes[a])?Math.round(axes[a]):'sin dato'}</span>)}</div><p className="mt-1 text-xs">No son rasgos de personalidad ni calificaciones clínicas. La orientación exportada contiene sólo el eje elegido, no estos valores.</p></div>}
  <div className="mt-3 flex flex-wrap gap-2">{PRESETS.map(p=><button type="button" aria-pressed={draft.preset===p} key={p} onClick={()=>update(p)} className={control+(draft.preset===p?' ring-2 ring-amber-700 font-semibold':'')}>{PRESET_LABELS[p]}</button>)}</div>
  {enabled&&<div className="mt-3 space-y-2">
   <label className="text-sm font-semibold">Eje a ejercitar <select className={control} value={draft.axis??''} onChange={e=>setDraft({...draft,axis:(e.target.value||null) as Axis|null})}><option value="">Sin eje específico</option>{AXES.map(a=><option key={a} value={a}>{AXIS_LABELS[a]}</option>)}</select></label>
   {(draft.preset==='strengths'||draft.preset==='practice')&&<p className="text-xs">Sugerencia basada exclusivamente en los cinco ejes de la partida; puede cambiarse o ignorarse. Una puntuación menor no prueba una dificultad personal.</p>}
   {draft.preset==='contrast'&&<p className="text-sm font-semibold">Disciplina complementaria: {index.disciplines.find(d=>d.id===complementaryDiscipline(profile))?.label}.</p>}
  </div>}
  <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-3">
   {index.disciplines.map(d=><details key={d.id} open={enabled&&(draft.branchIds.some(id=>maps.get(id)?.discipline===d.id)||(draft.preset==='contrast'&&d.id===complementaryDiscipline(profile)))} className={'rounded-lg border bg-white p-3 '+classes[d.id]} style={{borderColor:colors[d.id]}}>
    <summary className="cursor-pointer font-bold" style={{color:colors[d.id]}}>{d.label} · 12 ramas</summary>
    {index.branches.filter(b=>b.discipline===d.id).map(b=><label key={b.id} className="mt-2 flex items-start gap-2 text-xs"><input disabled={!enabled} type="checkbox" checked={draft.branchIds.includes(b.id)} onChange={()=>toggleBranch(b.id)}/><span>{b.label}{b.layer==='hardware'?' · HW':''}</span></label>)}
   </details>)}
   <div className="rounded-lg border border-stone-300 bg-[#F3EDE0] p-3 text-center md:col-start-2 md:row-start-2">
    <strong>Mama Office</strong><p className="mt-2 text-xs">48 ramas · 67 conexiones · 180 etiquetas activas</p>
    <p className="mt-2 text-xs">{draft.branchIds.length} focos | {draft.tagIds.length} etiquetas</p>
    {draft.branchIds.map(id=><p key={id} className="mt-1 text-xs" style={{color:colors[maps.get(id)!.discipline]}}>{maps.get(id)?.label}</p>)}
   </div>
  </div>
  {!!neighbors.length&&<div className="mt-3 rounded border border-stone-300 p-3"><h4 className="text-sm font-bold">Conexiones y lectura transversal</h4><div className="mt-2 flex flex-wrap gap-2">{neighbors.map(id=><button disabled={!enabled} key={id} onClick={()=>toggleBranch(id)} type="button" className="rounded-full border border-stone-400 px-2 py-1 text-xs" style={{color:colors[maps.get(id)!.discipline]}}>+ {maps.get(id)?.label}</button>)}</div></div>}
  {!!tagOptions.length&&<div className="mt-3 rounded border border-stone-300 p-3"><h4 className="text-sm font-bold">Nube de etiquetas vinculadas</h4><div className="mt-2 flex flex-wrap gap-2">{tagOptions.map(t=><button type="button" aria-pressed={draft.tagIds.includes(t)} onClick={()=>toggleTag(t)} key={t} className={'rounded-full border px-2 py-1 text-xs '+(draft.tagIds.includes(t)?'border-amber-800 bg-amber-100 font-bold':'border-stone-300')}>{labels[t]}</button>)}</div></div>}
  <p className="mt-3 text-xs">La selección orienta la próxima forja; todavía no sustituye una rama de un expediente sellado. Se preservan las cuatro disciplinas, las pruebas acreditadas y el desenlace libre.</p>
  <div className="mt-3 flex flex-wrap gap-2">
   {onApply&&<button type="button" onClick={()=>apply()} className="rounded bg-stone-900 px-3 py-2 text-sm font-semibold text-white">Usar en próxima forja</button>}
   <button type="button" onClick={()=>apply(true)} className={control}>Exportar orientación</button>
   <button type="button" onClick={()=>upload.current?.click()} className={control}>Importar orientación</button>
   <button type="button" onClick={()=>{setDraft(freeWorldIntent());setError('');setNotice('')}} className={control}>Restaurar libre</button>
   <input ref={upload} type="file" accept=".json,application/json" className="hidden" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{if(f.size>16384)throw new Error('Archivo demasiado grande.');setDraft(parseMamaWorldIntent(JSON.parse(await f.text())));setError('');setNotice('Orientación importada; revisa y confirma.')}catch(err){setError(err instanceof Error?err.message:'Archivo inválido.')}}}/>
  </div>
  {notice&&<p role="status" className="mt-2 text-sm text-green-900">{notice}</p>}
  {error&&<p role="alert" className="mt-2 text-sm text-red-900">{error}</p>}
 </section>;
}
