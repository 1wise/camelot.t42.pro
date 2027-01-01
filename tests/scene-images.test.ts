import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameState, ReinventedSceneRecord, TrainingProfileId } from '../src/types/game';
import { sceneForProfile, selectSceneProfile, rememberScene, sceneStorageProjection } from '../src/engine/sceneMemory';
import { scenePrompt, sceneBackdrop, imageDataUrl } from '../src/server/sceneVisuals';
const profiles = ['data','systems','monitor','penetration'] as const;
const fixture = (profileId: TrainingProfileId): ReinventedSceneRecord => ({profileId,id:profileId,timestamp:'13:42',title:profileId,
  marianeStory:'Historia '+profileId,puckTrainingDrill:'drill',miniyoMutation:'mutation',hesitationMirror:'mirror',visualPrompt:'cue',
  imageUrl:'data:image/png;base64,'+profileId,imageEngineLabel:'SD',enginesUsed:[],totalTokens:0});
test('each tab restores its own image and scene, including results arriving on another tab',()=>{
  let state: Pick<GameState,'trainingProfile'|'reinventedScene'|'scenesByProfile'> = {trainingProfile:'data',reinventedScene:null};
  for (const p of profiles) state=rememberScene(state,fixture(p));
  for (const p of [...profiles,...profiles.slice().reverse()]) {
    state=selectSceneProfile(state,p);
    assert.deepEqual(state.reinventedScene,fixture(p));
  }
  const delayed={...fixture('monitor'),imageUrl:'data:image/png;base64,late'};
  state=rememberScene(state,delayed);
  assert.equal(state.reinventedScene?.profileId,'data');
  assert.equal(sceneForProfile(selectSceneProfile(state,'monitor'),'monitor')?.imageUrl,delayed.imageUrl);
});
test('old saves migrate; JSON projection avoids quotas without removing live images',()=>{
  const old={trainingProfile:'systems' as const,reinventedScene:fixture('systems')};
  const moved=selectSceneProfile(old,'data');
  assert.equal(moved.reinventedScene,null);
  const data=rememberScene(moved,fixture('data'));
  const saved=sceneStorageProjection(data);
  assert.equal(saved.scenesByProfile?.data?.imageUrl,undefined);
  assert.equal(saved.scenesByProfile?.systems?.imageUrl,undefined);
  assert.equal(data.reinventedScene?.imageUrl,fixture('data').imageUrl);
  assert.equal(selectSceneProfile(data,'systems').reinventedScene?.imageUrl,fixture('systems').imageUrl);
});
test('twelve different positive compositions, no chapel dominance, psychedelic styling only by level',()=>{
  const prompts=new Set(),frames=new Set();
  for(const p of profiles) for(let i=0;i<3;i++) {
    const lucid=scenePrompt(p,'a narrative cue',0,i);
    prompts.add(lucid.prompt);
    assert.match(lucid.negative,/chapel/);
    assert.doesNotMatch(lucid.prompt,/psychedelic/i);
    assert.match(scenePrompt(p,'a narrative cue',2,i).prompt,/psychedelic/i);
    frames.add(sceneBackdrop(p,i,{wall:'#111',accent:'#abc',secondary:'#ddd',mist:'#333'},450).join(''));
  }
  assert.equal(prompts.size,12);assert.equal(frames.size,12);
});
test('SD bare PNG and data URL decode identically; invalid or unsupported payload rejected',()=>{
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL2TAAAAABJRU5ErkJggg==';
  assert.equal(imageDataUrl(png),'data:image/png;base64,'+png);
  assert.equal(imageDataUrl('data:image/png;base64,'+png),'data:image/png;base64,'+png);
  for(const input of ['', 'undefined', 'data:image/svg+xml;base64,AAAA', 'AAAAAAAABBBBBBBB']) assert.equal(imageDataUrl(input),null);
});

test('HTTP scene-image endpoint: real request contract to stub SD, dimensions, variations, valid returned image and fallback', async()=>{
  const http=await import('node:http'), fs=await import('node:fs'), os=await import('node:os'), path=await import('node:path');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'scene-test-'));
  const payloads: any[]=[];
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL2TAAAAABJRU5ErkJggg==';
  let invalid=false;
  const sd=http.createServer(async(req,res)=>{
    const chunks=[];for await(const x of req)chunks.push(x);
    payloads.push(JSON.parse(Buffer.concat(chunks).toString()));
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({images: [invalid?'invalid':'data:image/png;base64,'+png]}));
  });
  const listen=async(s:any)=>{ await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+s.address().port; };
  const close=async(s:any)=>{s.closeAllConnections();await new Promise<void>(r=>s.close(r));};
  let appServer:any;
  try {
    process.env.LOCAL_IMAGE_URL=await listen(sd);
    process.env.T42_PRIVATE_STATE_DIR=tmp;
    const {createT42ExpressApp}=await import('../server.ts');
    appServer=http.createServer(await createT42ExpressApp({privateStateDirOverride:tmp}));
    const base=await listen(appServer);
    const run=async(profile:string,variation:number,deliriumLevel=0)=>{
      const res=await fetch(base+'/api/scene-image-v3',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({trainingProfile:profile,visualPrompt:'A fox examines a clue',variation,deliriumLevel,engine:'guion_local'})});
      assert.equal(res.status,200);return res.json() as Promise<any>;
    };
    for(const profile of profiles) {
      for(const variant of [0,1,2]) {
        const response=await run(profile,variant);
        assert.equal(response.profileId,profile);
        assert.equal(response.imageUrl,'data:image/png;base64,'+png);
        assert.match(response.imageEngineLabel,/Local SD/);
        const actual=payloads.at(-1);assert.equal(actual.width,576);assert.equal(actual.height,320);
        assert.equal(actual.prompt,scenePrompt(profile,'A fox examines a clue',0,variant).prompt);
        assert.match(actual.negative_prompt,/chapel/);
      }
    }
    invalid=true;
    const response=await run('monitor',1,2);
    assert.match(response.imageUrl,/^data:image\/svg\+xml;base64,/);
    assert.match(response.imageEngineLabel,/Psicodelia/);
  } finally {if(appServer)await close(appServer);await close(sd);fs.rmSync(tmp,{recursive:true,force:true});}
});
