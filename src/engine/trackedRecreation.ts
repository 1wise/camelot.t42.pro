import type { ForgeEngineStatus } from '../components/LabyrinthTransitionOverlay';

export type ForgeEngines={puck:ForgeEngineStatus;miniyo:ForgeEngineStatus;mariane:ForgeEngineStatus;image:ForgeEngineStatus};
export interface TrackedForgeProgress {
 stage:string; progressPct:number; engineStates:ForgeEngines;
 stagesLog:Array<{atSec:number;message:string}>; indeterminate:boolean;
}
export const initialTrackedProgress=():TrackedForgeProgress=>({
 stage:'Acreditando la partida y solicitando la forja…',progressPct:0,indeterminate:true,
 engineStates:{puck:'pending',miniyo:'pending',mariane:'standby',image:'standby'},stagesLog:[]
});
type Wire<T> = {ok?:boolean;jobId?:string;jobToken?:string;status?:'running'|'completed'|'failed';stage?:string;progressPct?:number;engineStates?:Partial<ForgeEngines>;stagesLog?:TrackedForgeProgress['stagesLog'];result?:T;error?:string};
type Outcome<T>={ok:boolean;data:T|null;rawError:string|null};
type Fetcher=typeof fetch;
const validEngine=new Set<ForgeEngineStatus>(['pending','running','done','fallback','standby']);
const maxReconnects=12;

function progressFrom<T>(state:TrackedForgeProgress,wire:Wire<T>):TrackedForgeProgress{
 const incoming=wire.engineStates||{};
 const engineStates={...state.engineStates};
 for(const k of ['puck','miniyo','mariane','image'] as const){
   if(validEngine.has(incoming[k] as ForgeEngineStatus))engineStates[k]=incoming[k]!;
 }
 return {...state,stage:typeof wire.stage==='string'?wire.stage:state.stage,
  progressPct:wire.status==='completed'?100:typeof wire.progressPct==='number'&&Number.isFinite(wire.progressPct)?Math.max(state.progressPct,Math.min(99,Math.max(0,wire.progressPct))):state.progressPct,
  engineStates,stagesLog:Array.isArray(wire.stagesLog)?wire.stagesLog.slice(-20):state.stagesLog,indeterminate:false};
}
const isTemporary=(status:number)=>[0,408,429,502,503,504].includes(status);
async function jsonRequest<T>(fetcher:Fetcher,url:string,options:RequestInit):Promise<{status:number;data:Wire<T>|null}>{
 try{const res=await fetcher(url,{...options,signal:options.signal??AbortSignal.timeout(15000)});let data:Wire<T>|null=null;
  try{data=await res.json() as Wire<T>}catch{/* a proxy can return HTML */}
  return {status:res.status,data};
 }catch{return {status:0,data:null}}
}

/** Start once with a request nonce. Poll with its returned credential; never retry a new mutation after job acceptance. */
export async function trackRecreation<T>(
 payload:Record<string,unknown>,token:string|undefined,onProgress:(p:TrackedForgeProgress)=>void,
 options:{fetcher?:Fetcher;sleep?:(ms:number)=>Promise<void>;requestId?:string}={}
):Promise<Outcome<T>>{
 const fetcher=options.fetcher??fetch;
 const sleep=options.sleep??((ms)=>new Promise<void>(r=>setTimeout(r,ms)));
 const requestId=options.requestId??'rf_'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 const body=JSON.stringify({...payload,advanceJourney:true,requireIdleVm:true,trackedRecreation:true,clientRequestId:requestId});
 let state=initialTrackedProgress();onProgress(state);
 if(!token)return {ok:false,data:null,rawError:'La partida no está acreditada para iniciar la forja.'};
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+token};
 // Re-send only the same nonce and identical payload, never a new job ID.
 let job:Wire<T>|null=null;
 for(let attempt=0;attempt<3;attempt++){
  const r=await jsonRequest<T>(fetcher,'/api/labyrinth-transition/forge',{method:'POST',headers,body,cache:'no-store'});
  if(r.status===202 && r.data?.jobId&&r.data.jobToken){job=r.data;break;}
  if(!isTemporary(r.status))return {ok:false,data:null,rawError:r.data?.error||'El servidor no autorizó la forja.'};
  onProgress({...state,stage:'Conexión interrumpida; comprobando la misma solicitud…',indeterminate:true});
  await sleep(1000*(attempt+1));
 }
 if(!job)return {ok:false,data:null,rawError:'No se confirmó el inicio. Antes de otra forja, recupera el expediente sellado.'};
 state=progressFrom(state,job);onProgress(state);
 const path='/api/labyrinth-transition/status/'+encodeURIComponent(job.jobId!)+'?sessionId='+encodeURIComponent(String(payload.sessionId||''));
 let reconnects=0;
 for(;;){
  const r=await jsonRequest<T>(fetcher,path,{headers:{Authorization:'Bearer '+job.jobToken!},cache:'no-store'});
  if(r.status===404 || r.status===403)return {ok:false,data:null,rawError:'Se perdió el acceso al trabajo de forja. No se ha enviado otra recreación; recupera el expediente antes de reintentar.'};
  if(r.status===200&&r.data?.status){
   reconnects=0;state=progressFrom(state,r.data);onProgress(state);
   if(r.data.status==='completed')return r.data.result?{ok:true,data:r.data.result,rawError:null}:{ok:false,data:null,rawError:'Trabajo completado sin resultado confirmado.'};
   if(r.data.status==='failed')return {ok:false,data:null,rawError:r.data.error||'La forja no pudo completarse.'};
  }else if(!isTemporary(r.status)&&r.status!==200){
   return {ok:false,data:null,rawError:r.data?.error||'No se pudo confirmar el estado.'};
  }else{
   reconnects++;
   onProgress({...state,stage:'Reconectando con la misma forja; no se ha reiniciado…',indeterminate:true});
   if(reconnects>=maxReconnects)return {ok:false,data:null,rawError:'El estado sigue sin confirmarse. Recupera el expediente sellado antes de volver a forjar.'};
  }
  await sleep(reconnects?5000:2000);
 }
}
