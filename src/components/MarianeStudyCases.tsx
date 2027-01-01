import {useState} from 'react';
import {ERUDITE_CRITERIA,studyCaseKey,studyCaseLink,validStudyCase,type MarianeStudyCase} from '../types/marianeStudy';

const STORAGE='t42-erudito-autoevaluacion-v1';
type SelfReview=Record<string,string[]>;
function readReview():SelfReview{
  try{const d=JSON.parse(localStorage.getItem(STORAGE)||'{}');return d&&typeof d==='object'&&!Array.isArray(d)?d:{};}catch{return {};}
}
export function MarianeStudyCases({cases}:{cases?:MarianeStudyCase[]}){
  const [revision,setRevision]=useState(0);
  const rows=Array.isArray(cases)?cases.filter(validStudyCase).slice(0,2):[];
  if(!rows.length)return null;
  const review=readReview();
  return <details className="mt-2 rounded-lg border border-current/20 p-2 text-xs" aria-label="Refuerzo formativo de Mariane" data-review-revision={revision}>
    <summary className="cursor-pointer font-semibold">Refuerzo optativo · FOX Malapinta · Erudito</summary>
    <p className="mt-2 opacity-80">Estudia un caso real o prepara una propuesta de parche en un laboratorio autorizado. No son pruebas ni soluciones de la partida.</p>
    {rows.map(c=>{
      const key=studyCaseKey(c);
      const marked=Array.isArray(review[key])?review[key].filter(x=>ERUDITE_CRITERIA.some(y=>y.id===x)):[];
      const points=new Set(marked).size;
      return <section key={key} className="mt-3 border-t border-current/20 pt-2">
        <a href={studyCaseLink(c)} target="_blank" rel="noopener noreferrer" className="font-medium underline break-words">{c.title} ↗</a>
        <p className="opacity-80">{c.publisher} · {points}/4 puntos de Erudito (autoevaluación no acreditada)</p>
        <details className="mt-1"><summary className="cursor-pointer">Rúbrica de estudio y corrección</summary>
          {ERUDITE_CRITERIA.map(criterion=><label key={criterion.id} className="mt-1 flex items-start gap-2">
            <input type="checkbox" checked={marked.includes(criterion.id)} onChange={e=>{
              const latest=readReview(); const prior=Array.isArray(latest[key])?latest[key]:[];
              latest[key]=e.target.checked?[...new Set([...prior,criterion.id])]:prior.filter(x=>x!==criterion.id);
              try{localStorage.setItem(STORAGE,JSON.stringify(latest));setRevision(n=>n+1);}catch{/* storage unavailable: no claimed score */}
            }}/><span><strong>{criterion.label}:</strong> {criterion.question}</span>
          </label>)}
          <p className="mt-1 opacity-75">Un punto por criterio comprobado por ti. No cambia las gemas ni certifica competencias; un tutor puede revisar tu trabajo.</p>
        </details>
      </section>;
    })}
  </details>;
}
