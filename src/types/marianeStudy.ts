// Public documentary projection only. No world facts, bodies or player identity.
export interface MarianeStudyCase {
  id: string;
  title: string;
  publisher: string;
  recordSha256: string;
}
export const ERUDITE_CRITERIA = [
  {id:'understand',label:'Comprensión',question:'He identificado el problema, los componentes afectados y sus límites.'},
  {id:'compare',label:'Contraste',question:'He cotejado el aviso con la documentación y las versiones pertinentes.'},
  {id:'patch',label:'Corrección',question:'He razonado una corrección o mitigación y sus posibles efectos secundarios.'},
  {id:'test',label:'Verificación',question:'He documentado una prueba reproducible en un entorno autorizado, incluida la regresión.'},
] as const;
export function studyCaseKey(c:MarianeStudyCase){
  return c.id+'@'+c.recordSha256;
}
export function studyCaseLink(c:MarianeStudyCase){
  return 'https://fox.malapinta.es/noc-observatorio.html?lang=es&ficha='+encodeURIComponent(c.id);
}
export function validStudyCase(x:unknown):x is MarianeStudyCase{
  if(!x||typeof x!=='object')return false;
  const c=x as Partial<MarianeStudyCase>;
  return typeof c.id==='string'&&c.id.length>0&&c.id.length<=180&&typeof c.title==='string'&&c.title.length>0&&c.title.length<=240&&typeof c.publisher==='string'&&c.publisher.length>0&&c.publisher.length<=180&&typeof c.recordSha256==='string'&&/^[a-f0-9]{64}$/.test(c.recordSha256);
}
