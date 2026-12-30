import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNarrativeTemplate, academicReading, selectAcademicReading } from '../src/server/academicReading.ts';

test('No se publica la plantilla observada en la captura', () => {
  for (const value of ['<=75', '<=220', 'nota narrativa de sala ≤340', '2 frases <=220', 'aviso1 <=75']) {
    assert.equal(isNarrativeTemplate(value), true);
  }
});

test('Lecturas completas y sustanciales en cada sala, sin recortar ni sellar instrucciones', () => {
  const keys = [
    'rootParagraph1',
    'rootParagraph2',
    'dormiaNarrative',
    'despertabaNarrative',
    'parteNarrative',
    'pieCompletoNarrative',
    'pieCedoNarrative',
    'extraFileContent',
  ] as const;
  for (const key of keys) {
    const fallback = academicReading(key, 'archivo del espejo');
    assert.equal(selectAcademicReading(key, '<=220', fallback).text, fallback);
    assert.equal(selectAcademicReading(key, 'Una frase.', fallback).usedFallback, true);
    assert.equal(selectAcademicReading(key, fallback, fallback).usedFallback, false, key);
    assert.equal(selectAcademicReading(key, fallback + ' texto sin cerrar', fallback).usedFallback, true);
    assert.equal(selectAcademicReading(key, fallback, fallback).text, fallback);
  }
});
