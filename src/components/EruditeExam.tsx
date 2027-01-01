import {useState} from 'react';
import {examFor,gradeExam} from '../engine/eruditeExam';
import type {TrainingProfileId} from '../types/game';
const STORAGE='t42-erudito-examen-v1';
function savedAnswers(checkpoint:string,questions:ReturnType<typeof examFor>):Record<string,number>|null{
  try{
    const r=JSON.parse(localStorage.getItem(STORAGE+':'+checkpoint)||'null');
    if(!r||typeof r!=='object'||!questions.every(q=>Number.isInteger(r[q.id])&&r[q.id]>=0&&r[q.id]<q.options.length))return null;
    return r;
  }catch{return null;}
}
export function EruditeExam({profile,journey,checkpoint}:{profile:TrainingProfileId;journey:number;checkpoint:string}){
  const questions=examFor(profile,journey);
  const [submitted,setSubmitted]=useState(()=>savedAnswers(checkpoint,questions));
  const [answers,setAnswers]=useState<Record<string,number>>(()=>submitted||{});
  const result=submitted?gradeExam(questions,submitted):null;
  return <details className="rounded-xl border border-[#454d40] bg-[#101510] p-3 text-xs text-[#f3eddc]">
    <summary className="cursor-pointer font-semibold text-[#e1be7a]">Examen entre jornadas · Erudito {result?'· '+result.filter(x=>x.correct).length+'/5':''}</summary>
    <p className="mt-2 text-[#c6c8b6]">Cinco preguntas de fundamentos y contraste. Responde de memoria antes de releer: sin cronómetro, sin obligación de completar y sin consecuencias para la partida.</p>
    {questions.map((q,i)=><fieldset className="mt-3 border-t border-[#343c30] pt-2" key={q.id} disabled={Boolean(submitted)}>
      <legend className="font-medium">{i+1}. {q.prompt}</legend>
      {q.options.map((o,j)=><label key={j} className="mt-1 flex items-start gap-2"><input type="radio" name={checkpoint+q.id} checked={answers[q.id]===j} onChange={()=>setAnswers(a=>({...a,[q.id]:j}))}/>{o}</label>)}
      {result&&<p className={result[i].correct?'mt-1 text-[#a7dca4]':'mt-1 text-[#e1be7a]'}>{result[i].correct?'Correcto':'Para repasar'} · {result[i].feedback}</p>}
    </fieldset>)}
    {!submitted?<button type="button" className="mt-3 rounded border border-[#a7dca4] px-3 py-1 text-[#a7dca4] disabled:opacity-40" disabled={!questions.every(q=>Number.isInteger(answers[q.id]))} onClick={()=>{
      const prior=savedAnswers(checkpoint,questions);const final=prior||{...answers};
      try{if(!prior)localStorage.setItem(STORAGE+':'+checkpoint,JSON.stringify(final));}catch{/* result remains this session only */}
      setAnswers(final);setSubmitted(final);
    }}>Corregir examen</button>:<p className="mt-3 font-semibold text-[#a7dca4]">{result!.filter(x=>x.correct).length}/5 puntos de Erudito · resultado local, no acreditación. Repasa lo marcado antes de la siguiente jornada.</p>}
  </details>;
}
