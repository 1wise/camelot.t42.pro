"""Private, read-only, purpose-limited FOX retrieval for the Labyrinth game."""
from __future__ import annotations
import hashlib,hmac,json,os,re
from pathlib import Path
from typing import Literal
from pydantic import BaseModel,ConfigDict
from . import rag,tag_engine

SCHEMA='fox-labyrinth-rag-v1'
PROFILES={'data':'datos','systems':'sistemas','monitor':'monitorizacion','penetration':'riesgos'}
QUERIES={
 'data': {'puck_narrative':'integridad datos origen contraste evidencia registros',
          'mariane_analysis':'integridad respaldo bases de datos verificación origen'},
 'systems': {'puck_narrative':'mantenimiento sistemas configuración permisos dependencia',
             'mariane_analysis':'linux mantenimiento actualizaciones permisos configuración respaldo'},
 'monitor': {'puck_narrative':'monitorizacion observación señal tiempo registro cotejo',
             'mariane_analysis':'monitorizacion registro disponibilidad detección observación alertas'},
 'penetration': {'puck_narrative':'riesgos prudencia hipótesis autorización consecuencia',
                 'mariane_analysis':'riesgos mitigación actualización gestión parches vulnerabilidad comprobación'},
}
class Request(BaseModel):
    model_config=ConfigDict(extra='forbid')
    profile:Literal['data','systems','monitor','penetration']
    purpose:Literal['puck_narrative','mariane_analysis']

def sha(s):return hashlib.sha256(s.encode('utf-8')).hexdigest()
def authorized(header,env=None):
    env=os.environ if env is None else env
    try:
        directory=env.get('CREDENTIALS_DIRECTORY')
        if not directory:return False
        token=(Path(directory)/'fox-rag-token').read_text(encoding='ascii').strip()
        if not re.fullmatch(r'[0-9a-f]{64}',token):return False
        return isinstance(header,str) and hmac.compare_digest(header,'Bearer '+token)
    except (OSError,ValueError,TypeError):return False

def retrieve(request,read_public):
    profile=request.profile;purpose=request.purpose
    is_puck=purpose=='puck_narrative'
    collection='atlas' if is_puck else 'observatorio'
    snapshot=None if is_puck else read_public()
    # The private request accepts enum values only: no player identity, messages,
    # private evidence or URLs leave the game. No inference or network requests.
    result=rag.pick(QUERIES[profile][purpose],PROFILES[profile],collection,'','gpt-oss' if is_puck else 'gemma',snapshot,k=3)
    hits=[];remaining=2100
    for e in result['entries']:
        if e['collection']!=collection:raise ValueError('collection boundary')
        text=e['text'][:min(remaining,700)]
        if not text:break
        remaining-=len(text)
        hits.append({'id':e['id'],'collection':collection,'status':e['status'],'title':e['title'],
                     'text':text,'textSha256':sha(text),'recordSha256':e['sha256'],
                     'source':e['source'],'publisher':e['publisher'],'date':e['date'],
                     'rights':e['rights'],'rightsEvidence':e['rightsEvidence']})
    context=json.dumps(hits,ensure_ascii=False,separators=(',',':'))
    return {'schemaVersion':SCHEMA,'profile':profile,'purpose':purpose,'collection':collection,
            'matches':result['matches'],'snapshotGeneratedAt':result['observatoryGeneratedAt'],
            'taxonomySha256':tag_engine.registry()[2],'contextJson':context,'contextSha256':sha(context)}
