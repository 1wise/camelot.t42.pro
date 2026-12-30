import test from 'node:test';
import assert from 'node:assert/strict';
import { anecdoteProfile, composeMarianeAnecdote } from '../src/server/marianeAnecdote.ts';

const a = {
  receipt: { status: 'retrieved' },
  context: [
    {
      sourceId: 'alice',
      chunkId: 'alice:1',
      editionId: 'edition',
      title: 'Alice',
      author: 'Author',
      edition: 'Edition',
      language: 'en',
      locator: '1',
      textSha256: 'a'.repeat(64),
      text: 'One synthetic literary excerpt about observing two clocks before estimating the delay.',
    },
  ],
};
const f = {
  receipt: { status: 'retrieved', collection: 'observatorio', snapshotGeneratedAt: '2026-12-30T14:00:00Z' },
  context: [
    {
      id: 'ref',
      title: 'Clock advisory',
      publisher: 'Editor',
      source: 'https://example.org/advisory',
      rights: 'Reference',
      recordSha256: 'b'.repeat(64),
      textSha256: 'c'.repeat(64),
      text: 'Synthetic documentary reference about validating independent time measurements.',
    },
  ],
};
const readers = (x: any = a, y: any = f) =>
  ({ alawise: { retrieve: async () => x }, fox: { retrieve: async () => y } }) as any;
const valid = {
  anecdote: 'Dos relojes parecen coincidir hasta que una tercera referencia cambia la comparación.',
  interpretationA: 'El primer reloj puede estar atrasado.',
  interpretationB: 'El registro pudo anotarse tarde.',
  uncertainty: 'Falta una referencia comprobada.',
  question: '¿Qué medición sería independiente?',
};

test('discipline mapping only', () => {
  assert.equal(anecdoteProfile('sys'), 'systems');
  assert.equal(anecdoteProfile('risk_analysis'), 'penetration');
  assert.equal(anecdoteProfile('admin'), null);
  assert.equal(anecdoteProfile({}), null);
});

test('both source excerpts inform synthesis; only citations and original anecdote return', async () => {
  const r = await composeMarianeAnecdote('monitor', readers(), async (system, prompt) => {
    assert.ok(system.includes('Filtro HR'));
    assert.ok(system.includes('no tener una salida'));
    assert.ok(prompt.includes(a.context[0].text) && prompt.includes(f.context[0].text));
    return valid;
  });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.sources.alawise.chunkId, 'alice:1');
    assert.equal(r.sources.fox.id, 'ref');
    assert.ok(!JSON.stringify(r).includes(a.context[0].text));
    assert.ok(!JSON.stringify(r).includes(f.context[0].text));
  }
});

test('missing corpus or wrong role cannot call a model', async () => {
  for (const r of [
    readers({ receipt: { status: 'unavailable' } }),
    readers(a, { ...f, receipt: { ...f.receipt, collection: 'atlas' } }),
    readers(a, { receipt: { status: 'empty' } }),
  ]) {
    const d = await composeMarianeAnecdote('data', r, async () => {
      throw Error('Must not be called');
    });
    assert.equal(d.ok, false);
    assert.equal(d.reason, 'both_corpora_required');
  }
});

test('malformed, equivalent interpretations, or copied text are rejected', async () => {
  for (const output of [
    {},
    { ...valid, interpretationB: valid.interpretationA },
    { ...valid, question: 'command now' },
    { ...valid, anecdote: a.context[0].text },
  ]) {
    const d = await composeMarianeAnecdote('monitor', readers(), async () => output);
    assert.equal(d.ok, false);
  }
});

test('variant rotates pairs from both corpora without player data', async () => {
  const secondA = { ...a.context[0], chunkId: 'alice:2', text: 'Another literary example.' };
  const secondF = { ...f.context[0], id: 'ref2', text: 'Another documentary example.' };
  const d = await composeMarianeAnecdote(
    'systems',
    readers({ ...a, context: [a.context[0], secondA] }, { ...f, context: [f.context[0], secondF] }),
    async () => valid,
    3,
  );
  assert.ok(d.ok);
  if (d.ok) {
    assert.equal(d.sources.alawise.chunkId, 'alice:2');
    assert.equal(d.sources.fox.id, 'ref2');
  }
});
