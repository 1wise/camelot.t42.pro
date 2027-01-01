import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {mamaOfficeLinks,parseMamaStudentCycle} from '../src/engine/mamaLearningCycle';
const v=JSON.parse(readFileSync(new URL('./fixtures/mama-student-cycle.json',import.meta.url),'utf8'));
test('student cycle is read-only projection of the approved Go profile',()=>{
 const c=parseMamaStudentCycle(v);assert.equal(c.boardSize,9);assert.equal(c.board.intersections,81);assert.equal(c.cases.length,2);assert.equal(c.readings.length,1);assert.equal(c.cases[0].plannedEvidence.length,3);assert.equal(Object.hasOwn(c,'draft'),false);assert.equal(Object.hasOwn(c,'scenes'),false);
});
test('strictly rejects teacher, proof origins, private data and false board',()=>{
 assert.throws(()=>parseMamaStudentCycle({...v,schema:'t42-learning-cycle-v1',audience:'teacher'}));
 for(const key of ['solution','originId','rubric','teacherNotes','assistance','draft'])assert.throws(()=>parseMamaStudentCycle({...v,cases:[{...v.cases[0],[key]:'PRIVATE'}]}));
 assert.throws(()=>parseMamaStudentCycle({...v,boardProfile:{...v.boardProfile,saturationCeiling:1000}}));assert.throws(()=>parseMamaStudentCycle({...v,cases:[v.cases[0],v.cases[0]]}));
 assert.equal(parseMamaStudentCycle({...v,cases:[{...v.cases[0],url:'javascript:alert(1)'}]}).cases[0].url,undefined);
});
test('no session identifier or external state is added to links',()=>{
 assert.equal(mamaOfficeLinks('https://camelot.t42.pro').office,'https://camelot.t42.pro/mama-office/');
 assert.equal(mamaOfficeLinks('https://evil.example').office,'https://labyrinth.t42.pro/mama-office/');
 assert.equal(mamaOfficeLinks().bundledOffline,'/mama-catedra-offline.html');
});
test('integration preserves previous modal tabs and autonomous CSP',()=>{
 const s=readFileSync(new URL('../src/components/MamaCentralModal.tsx',import.meta.url),'utf8');
 for(const t of ['central','editor','tomo1','top144','catedra'])assert.match(s,new RegExp("tab === '"+t+"'"));
 assert.match(s,/\{tab === 'catedra' && <MamaCatedraTab preparation=\{preparation\} axes=\{playerAxes\} profile=\{trainingProfile\} onApplyPreparation=\{onApplyPreparation\} \/>\}/);
 const html=readFileSync(new URL('../public/mama-catedra-offline.html',import.meta.url),'utf8');assert.match(html,/connect-src 'none'/);assert.match(html,/05 · Mama Ask-Jeeves/);
});
