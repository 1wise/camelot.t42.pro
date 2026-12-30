// Fox V19 -> Camelot V3: strict continuity, no personal notebook or timing data.
import crypto from 'node:crypto';
import { TOP144_DISCIPLINAS, TOP144_DISCIPLINE_TO_BRANCH, buildCohortQuartet,
  type Top144CatalogBundle, type Top144Disciplina } from '../engine/foxTop144Matrix.ts';
export const FOX_V19_ATLAS_REF='81df00ca87cc54decaca58a013abca5211271adc';
export const FOX_V19_ATLAS_HASH='2e9934b3c5772b9ef3dff697af8b17607a2f6f3b7d274f761cfc7b927ca13f4c';
export const FOX_V19_CORPUS='alawise-beta3-v1';
const sources=[
 ['the-emperors-new-clothes','the-purloined-letter','edipo-rey-oedipus-the-king','aesop-fables'],
 ['der-zauberlehrling','bremen-town-musicians','fables-de-la-fontaine','aesop-fables'],
 ['silver-blaze','through-the-looking-glass','aesop-fables','edipo-rey-oedipus-the-king'],
 ['fables-de-la-fontaine','edipo-rey-oedipus-the-king','the-emperors-new-clothes','aesop-fables'],
] as const;
type Pair={linuxCode:string;alertCode:string};
export interface FoxContinuity {
  schema:'t42-fox-continuity-v3';
  atlasRef:string;
  atlasHash:string;
  corpusVersion:string;
  cohort:number;
  pairs:Record<Top144Disciplina,Pair>;
  receiptSha256:string;
}
const sha=(x:unknown)=>crypto.createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
export function foxAtlasFingerprint(bundle:Top144CatalogBundle):string {
  const rows=[
    ...bundle.linux.piezas.map(x=>[x.codigo,x.disciplina,x.nombre]),
    ...bundle.alerts.avisos.map(x=>[x.codigo,x.disciplina,x.titulo,x.prioridadEditorial]),
  ].sort((a,b)=>a[0].localeCompare(b[0]));
  return sha(rows);
}
type Result={ok:true;continuity:FoxContinuity|null}|{ok:false;reason:string};
const bad=(reason:string):Result=>({ok:false,reason});
const isObj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
/** Never treat locally claimed defense or F7 key as VM authorization. */
export function resolveFoxContinuity(raw:unknown,key:unknown,bundle:Top144CatalogBundle|null,previous?:FoxContinuity|null):Result {
  if(raw===undefined) {
    if(previous&&(!bundle||foxAtlasFingerprint(bundle)!==previous.atlasHash))return bad('fox_atlas_revision_mismatch');
    return {ok:true,continuity:previous??null};
  }
  if(!isObj(raw)||raw.schema!=='fox-formacion-v3.0'||raw.estado!=='defensa_completa_local'||
    raw.autorizacionServidor!==false||raw.enfoque!=='discursos_y_analogias_no_evidencia'||
    !Array.isArray(raw.folios)||raw.folios.length!==8)return bad('fox_receipt_invalid');
  if(raw.atlasRef!==FOX_V19_ATLAS_REF||raw.corpusVersion!==FOX_V19_CORPUS||
    !bundle||foxAtlasFingerprint(bundle)!==FOX_V19_ATLAS_HASH)return bad('fox_atlas_revision_mismatch');
  const parsed=typeof key==='string'?/^F7-([A-F0-9]{8})-[1-4]{8}$/i.exec(key.trim()):null;
  if(!parsed)return bad('fox_key_incomplete');
  const seed=parseInt(parsed[1],16),cohort=seed%36+1,rot=(seed>>>8)%4;
  if(raw.cohorte!==cohort)return bad('fox_cohort_mismatch');
  const quartet=buildCohortQuartet(bundle,cohort);
  const pairs={} as Record<Top144Disciplina,Pair>;
  const folios=[];
  for(let n=0;n<8;n++){
    const turn=n<4?0:1,i=(n%4+rot)%4,disc=TOP144_DISCIPLINAS[i],branch=TOP144_DISCIPLINE_TO_BRANCH[disc];
    const pair=quartet.pairs[branch];
    const expected={folio:n+1,perfil:branch,tipo:turn?'alerta':'mantenimiento',
      codigo:turn?pair.alert.codigo:pair.linux.codigo,sourceId:sources[i][(cohort+i+turn)%4]};
    const f=raw.folios[n];
    if(!isObj(f)||Object.entries(expected).some(([k,v])=>f[k]!==v))return bad('fox_quartet_mismatch');
    pairs[disc]={linuxCode:pair.linux.codigo,alertCode:pair.alert.codigo};
    folios.push(expected);
  }
  const base={schema:'t42-fox-continuity-v3' as const,atlasRef:FOX_V19_ATLAS_REF,atlasHash:FOX_V19_ATLAS_HASH,corpusVersion:FOX_V19_CORPUS,cohort,pairs};
  const continuity={...base,receiptSha256:sha({...base,folios})};
  if(previous&&previous.receiptSha256!==continuity.receiptSha256)return bad('fox_world_continuity_conflict');
  return {ok:true,continuity};
}
/** Bounded projection to preserve Fox's structured folios through the legacy handoff sanitizer. */
export function projectFoxFormativeReceipt(raw:unknown):unknown {
  if(!isObj(raw)||!Array.isArray(raw.folios)||raw.folios.length!==8)return null;
  const safe=(x:unknown)=>typeof x==='string'&&x.length<=128?x:null;
  return {schema:safe(raw.schema),atlasRef:safe(raw.atlasRef),corpusVersion:safe(raw.corpusVersion),
    cohorte:Number.isInteger(raw.cohorte)?raw.cohorte:null,estado:safe(raw.estado),enfoque:safe(raw.enfoque),
    autorizacionServidor:raw.autorizacionServidor===false?false:null,
    folios:raw.folios.map(f=>isObj(f)?{folio:Number.isInteger(f.folio)?f.folio:null,perfil:safe(f.perfil),tipo:safe(f.tipo),codigo:safe(f.codigo),sourceId:safe(f.sourceId)}:null)};
}
