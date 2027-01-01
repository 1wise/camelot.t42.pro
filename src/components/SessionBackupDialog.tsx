import {useEffect,useRef,useState} from 'react';
import {Download,Upload,X} from 'lucide-react';
import type {GameState} from '../types/game';
import {buildSessionBackup,parseSessionBackup,MAX_BACKUP_BYTES,type ParsedBackup} from '../engine/sessionBackup';

export function SessionBackupDialog({state,onClose,onRestore,blocked}:{state:GameState;onClose:()=>void;onRestore:(backup:ParsedBackup)=>void;blocked:boolean}) {
  const [candidate,setCandidate]=useState<ParsedBackup|null>(null);
  const [message,setMessage]=useState('');
  const [reading,setReading]=useState(false);
  const [extras,setExtras]=useState(true);
  const input=useRef<HTMLInputElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal();return()=>{dialog.current?.close()};},[]);
  function save(){
    try{
      const backup=buildSessionBackup(state,extras?localStorage:undefined);
      const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
      if(blob.size>MAX_BACKUP_BYTES)throw Error('La partida supera el tamaño de recuperación admitido.');
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=`t42-partida-${state.sessionId}-${new Date().toISOString().slice(0,10)}.json`;
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setMessage('Descarga solicitada. Conserva el JSON en un lugar privado.');
    }catch(e){setMessage((e instanceof Error?e.message:'No se pudo preparar la descarga.')+(extras?' Puedes desmarcar el anexo para guardar sólo la saga.':''));}
  }
  async function select(file:File|undefined){
    if(!file)return;
    setCandidate(null);setMessage('');setReading(true);
    try{
      if(file.size>MAX_BACKUP_BYTES)throw Error('Archivo demasiado grande.');
      setCandidate(parseSessionBackup(await file.text()));
    }catch(e){setMessage(e instanceof Error?e.message:'No se pudo leer el archivo.');}
    finally{setReading(false);if(input.current)input.current.value='';}
  }
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();onClose();}} aria-labelledby="partidas-title" className="fixed inset-0 m-auto max-h-[90vh] w-[min(94vw,640px)] overflow-y-auto rounded-2xl border border-[#454d40] bg-[#141914] p-5 text-[#f3eddc] shadow-xl backdrop:bg-black/70">
    <div className="flex items-center justify-between gap-4">
      <h2 id="partidas-title" className="font-editorial text-2xl font-semibold">Tus partidas</h2>
      <button type="button" onClick={onClose} aria-label="Cerrar partidas" className="rounded border border-[#454d40] p-2"><X className="h-4 w-4"/></button>
    </div>
    <p className="mt-2 text-sm text-[#c6c8b6]">El navegador guarda el progreso automáticamente. Descarga una copia para recuperarla incluso si cambias de navegador. No es una copia de la VM, de las conexiones SSH ni de las credenciales de acceso.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <section className="rounded-xl border border-[#454d40] p-3">
        <h3 className="font-semibold">Guardar partida</h3>
        <p className="my-2 text-xs text-[#c6c8b6]">Cuaderno, jornada, mundo local, mesa activa del navegador y resultados Erudito asociados. Archivo privado.</p>
        <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={extras} onChange={e=>setExtras(e.target.checked)}/> Incluir mesa activa y Erudito</label>
        <button type="button" onClick={save} className="inline-flex items-center gap-2 rounded-lg bg-[#e1be7a] px-3 py-2 text-sm font-semibold text-[#141914]"><Download className="h-4 w-4"/>Guardar partida (.json)</button>
      </section>
      <section className="rounded-xl border border-[#454d40] p-3">
        <h3 className="font-semibold">Recuperar partida</h3>
        <p className="my-2 text-xs text-[#c6c8b6]">Abre una copia T42 o antiguo informe Beta. Revisa sus datos antes de sustituir la partida actual.</p>
        <button type="button" disabled={blocked||reading} onClick={()=>input.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#e1be7a] px-3 py-2 text-sm text-[#e1be7a] disabled:opacity-40"><Upload className="h-4 w-4"/>Elegir archivo (.json)</button>
        <input type="file" accept=".json,application/json" ref={input} className="hidden" onChange={e=>void select(e.target.files?.[0])}/>
      </section>
    </div>
    {blocked&&<p className="mt-3 text-sm text-[#e1be7a]">Espera a que terminen las consultas y la recreación. Si tienes SSH abierto, guarda tu trabajo y sal antes de recuperar otra partida.</p>}
    {candidate&&<section className="mt-4 space-y-2 rounded-xl border border-[#e1be7a]/60 p-3" aria-label="Vista previa de recuperación">
      <h3 className="font-semibold">Revisar copia antes de recuperar</h3>
      <p className="break-words text-xs">Sesión: {candidate.state.sessionId} · Jornada {candidate.state.expedition.dayNumber} · {candidate.state.trainingProfile||'perfil anterior'}</p>
      <p className="text-xs">{candidate.mesa?'Mesa incluida · expediente guardado. Se recuperará en modo individual.':candidate.legacy?'Copia antigua: no incluye la mesa ni el anexo Erudito.':'Sin mesa activa en esta copia.'} · {Object.keys(candidate.erudito.exams).length} exámenes incluidos.</p>
      <p className="text-xs text-[#e1be7a]">Sustituye la partida local actual. Guarda primero una copia si quieres conservarla y cierra las conexiones activas. La acreditación del servidor no se restaura desde un JSON.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={blocked} onClick={()=>{try{onRestore(candidate);}catch(e){setMessage(e instanceof Error?e.message:'No se pudo recuperar la copia.')}}} className="rounded-lg bg-[#a7dca4] px-3 py-2 text-sm font-semibold text-[#141914] disabled:opacity-40">Confirmar recuperación</button>
        <button type="button" onClick={()=>setCandidate(null)} className="rounded-lg border border-[#454d40] px-3 py-2 text-sm">Cancelar</button>
      </div>
    </section>}
    <p role="status" aria-live="polite" className="mt-3 text-xs text-[#e1be7a]">{message}</p>
  </dialog>;
}
