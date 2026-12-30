import assert from 'node:assert/strict';
import { test } from 'node:test';
import crypto from 'node:crypto';
import { AlaWiseRagClient } from '../src/server/alawiseRagClient.ts';

const token = 'f'.repeat(64);
const version = 'test-v1';
const text = 'A synthetic edited fragment.';
const hit = { chunkId:'test:001',sourceId:'test',editionId:'1',language:'en',locator:'1',text,
  textSha256: crypto.createHash('sha256').update(text).digest('hex'),
  source:{ title:'A fictional work',author:'Test author',edition:'AlaWise edit',editionKind:'alawise',contextOnly:false } };
const reply = (hits: unknown[], corpusVersion=version) => new Response(JSON.stringify({schemaVersion:'1.0',corpusVersion,profileVersion:'profile-test',hits}));
test('AlaWise retrieval requires pinned version and valid edited text hash', async()=>{
  for(const fetcher of [
    async()=>reply([hit],'incorrect-version'),
    async()=>reply([{...hit,text:'changed'}]),
    async()=>reply([{...hit,source:{...hit.source,contextOnly:true}}]),
    async()=>reply([{...hit,source:{...hit.source,editionKind:'original'}}]),
    async()=>new Response('unauthorized',{status:401}),
    async()=>new Response('revoked',{status:409}),
    async()=>{throw Error('network unreachable')},
  ]){
    const r=await new AlaWiseRagClient({token,corpusVersion:version},true,fetcher).retrieve('data','puck_narrative');
    assert.equal(r.receipt.status,'unavailable'); assert.equal(r.promptBlock,'');
  }
});
test('Disabled, empty and invalid configuration are distinct',async()=>{
  const disabled=AlaWiseRagClient.fromEnvironment({});
  assert.equal((await disabled.retrieve('systems','mariane_analysis')).receipt.status,'disabled');
  assert.equal((await new AlaWiseRagClient(null,true).retrieve('systems','mariane_analysis')).receipt.status,'unavailable');
  const empty=new AlaWiseRagClient({token,corpusVersion:version},true,async()=>reply([]));
  assert.equal((await empty.retrieve('systems','mariane_analysis')).receipt.status,'empty');
});
