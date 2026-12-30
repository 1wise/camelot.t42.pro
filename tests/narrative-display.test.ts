import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildVfsForPhase, resolveNode } from '../src/engine/vfs';
import { isStandaloneNarrativeMarker, displayNarrativeParagraphs } from '../src/engine/narrativeMarkers';
import { isNarrativeTemplate } from '../src/server/academicReading.ts';
import type { RecreatedWorldContent } from '../src/types/game';

test('Marcadores residuales no se presentan, incluso en una partida previa', () => {
  const valid1 = 'La primera galería contiene libros que invitan a leer despacio.';
  const valid2 = 'La segunda lectura conserva las desigualdades técnicas: carga <=200 unidades.';
  const initial = ['<=220', valid1, '< = 200\n' + valid2];
  const world = {
    editionNumber: 2,
    profileId: 'systems',
    laberinto: {
      rootChapter: { title: '<=75', epigraph: '≤130', narrative: initial },
      rooms: { dir_dormia: { title: 'Guardia', epigraph: 'Un reloj', narrative: ['&lt;=200', valid1] } },
      files: { file_f31: 'Cota técnica <=200' },
    },
  } as unknown as RecreatedWorldContent;
  const before = JSON.stringify(world);
  const root = buildVfsForPhase(1, undefined, world, 0);
  assert.deepEqual(root.chapter?.narrative, [valid1, valid2]);
  assert.notEqual(root.chapter?.title, '<=75');
  assert.notEqual(root.chapter?.epigraph, '≤130');
  assert.deepEqual(resolveNode(root, '/subroot/El_administrador_que_nunca_dormia')?.chapter?.narrative, [valid1]);
  assert.equal(JSON.stringify(world), before, 'No se alteran datos persistidos ni pruebas');
});

test('Representaciones Unicode y HTML de instrucciones no pasan validación', () => {
  for (const marker of [
    '<=200',
    '≤220',
    '< = 220',
    '＜＝２００',
    '&lt;=200',
    '&#60;=220',
    'nota narrativa de sala ≤340',
    '<=\u200b220',
  ]) {
    assert.equal(isStandaloneNarrativeMarker(marker), true, marker);
    assert.equal(isNarrativeTemplate(marker), true, marker);
  }
  assert.deepEqual(displayNarrativeParagraphs(['<=200', '≤220'], ['Lectura de respaldo.']), ['Lectura de respaldo.']);
  assert.equal(isStandaloneNarrativeMarker('El número de registros es <=200.'), false);
});
