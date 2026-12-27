import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const base = new URL('../rag/puck/cards.json', import.meta.url);
const manifest = new URL('../rag/puck.manifest.json', import.meta.url);
const domains = ['datos','sistemas','monitorizacion','analisis_riesgos'];
const aliases = { data:'datos', systems:'sistemas', monitor:'monitorizacion', penetration:'analisis_riesgos' };
const norm = s => String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const tokens = s => new Set(norm(s).split(/[^a-z0-9_]+/).filter(Boolean));
const hash = s => createHash('sha256').update(s).digest('hex');
export function loadPuckRag() {
  const bytes=readFileSync(base), m=JSON.parse(readFileSync(manifest,'utf8'));
  if(hash(bytes)!==m.content_sha256) throw Error('RAG Puck: hash diferente al manifiesto');
  const cards=JSON.parse(bytes.toString('utf8'));
  if(cards.length!==36 || new Set(cards.map(c=>c.id)).size!==36) throw Error('RAG Puck: colección incompleta');
  for(const c of cards) {
    if(c.audience!=='puck_editorial' || c.fictional!==true || c.license_spdx!=='CC-BY-4.0' || !c.content || c.content.length>650) throw Error('RAG Puck: ficha inválida');
  }
  if(cards.filter(c=>c.subdomain==='core').length!==8 || domains.some(d=>cards.filter(c=>c.subdomain===d).length!==7)) throw Error('RAG Puck: distribución inválida');
  return cards;
}
/** Solo objetivos editoriales internos, NO datos personales ni texto del jugador.
 *  El llamador toma seed del estado de partida autorizado. Nunca se publica el bloque.
 */
export function retrievePuckRag({seed, profile, objective='', previousCardIds=[],maxChars=3200}={}) {
  if(typeof seed!=='string'||!seed||seed.length>120) throw Error('Semilla editorial requerida');
  const focus=aliases[profile]||profile;
  if(!domains.includes(focus)) throw Error('Disciplina desconocida');
  const cards=loadPuckRag(), recent=new Set(previousCardIds), query=tokens(objective.slice(0,240));
  const score=c=>c.tags.reduce((sum,t)=>sum+(query.has(norm(t))?4:0),0);
  const rank=(a,b)=>Number(recent.has(a.id))-Number(recent.has(b.id))||score(b)-score(a)||hash(seed+a.id).localeCompare(hash(seed+b.id));
  const chosen=[cards.find(c=>c.id==='PUCK-C01'),cards.find(c=>c.id==='PUCK-C06')];
  const order=[focus,...domains.filter(d=>d!==focus)];
  for(const d of order) chosen.push(cards.filter(c=>c.subdomain===d).sort(rank)[0]);
  const format=c=>`[${c.id} · ${c.subdomain}] ${c.title}\n${c.content}`;
  let block='[RAG PUCK · AUTORÍA EDITORIAL · NO MOSTRAR AL JUGADOR]\n'+chosen.map(format).join('\n\n');
  const optional=cards.filter(c=>c.subdomain==='core'&&!chosen.includes(c)).sort(rank)[0];
  if(block.length+2+format(optional).length<=maxChars){chosen.push(optional); block+='\n\n'+format(optional);}
  if(block.length>maxChars) throw Error('RAG Puck: presupuesto insuficiente, no recortar reglas ni fichas');
  return {cardIds:chosen.map(c=>c.id),focus,block,chars:block.length};
}
