import assert from 'node:assert/strict';
import { test } from 'node:test';
import crypto from 'node:crypto';
import { FoxRagClient } from '../src/server/foxRagClient.ts';

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const token = 'a'.repeat(64);
const atlas = {
  id: 'LINUX-001',
  collection: 'atlas',
  status: 'fictional_training_concept',
  title: 'Ficción formativa',
  text: 'Contexto ficticio.',
  textSha256: sha('Contexto ficticio.'),
  recordSha256: 'b'.repeat(64),
  source: 'https://fox.ask-jeeves.pro/ficha-linux-001.html',
  publisher: 'Avatar',
  rights: 'CC BY 4.0',
  rightsEvidence: 'https://creativecommons.org/licenses/by/4.0/',
  date: '',
};
const obs = {
  ...atlas,
  id: 'c'.repeat(64),
  collection: 'observatorio',
  status: 'syndicated_document_not_local_incident',
  title: 'Documento externo',
  source: 'https://example.org/advisory',
  publisher: 'Editor',
};

function reply(hits: unknown[], purpose = 'puck_narrative', over: Record<string, unknown> = {}) {
  const contextJson = JSON.stringify(hits);
  return new Response(
    JSON.stringify({
      schemaVersion: 'fox-labyrinth-rag-v1',
      profile: 'monitor',
      purpose,
      collection: purpose === 'puck_narrative' ? 'atlas' : 'observatorio',
      snapshotGeneratedAt: purpose === 'puck_narrative' ? null : '2026-12-30T14:30:00Z',
      taxonomySha256: 'c'.repeat(64),
      contextJson,
      contextSha256: sha(contextJson),
      ...over,
    }),
  );
}

test('fixed private request, no player text, and role-limited receipt', async () => {
  const client = new FoxRagClient(token, true, async (url, opts) => {
    assert.equal(url, 'http://127.0.0.1:8790/api/v1/labyrinth/rag');
    assert.equal(opts?.redirect, 'error');
    assert.deepEqual(JSON.parse(String(opts?.body)), { profile: 'monitor', purpose: 'puck_narrative' });
    assert.equal((opts?.headers as Record<string, string>).Authorization, 'Bearer ' + token);
    return reply([atlas]);
  });
  const r = await client.retrieve('monitor', 'puck_narrative');
  assert.equal(r.receipt.status, 'retrieved');
  assert.equal(r.receipt.fragments, 1);
  assert.ok(r.promptBlock.includes(atlas.text));
  assert.ok(!JSON.stringify(r.receipt).includes(atlas.text));
  assert.equal(r.receipt.references, undefined);
});

test('Mariane has public provenance only and cannot use Atlas', async () => {
  const r = await new FoxRagClient(token, true, async () => reply([obs], 'mariane_analysis')).retrieve(
    'monitor',
    'mariane_analysis',
  );
  assert.equal(r.receipt.status, 'retrieved');
  assert.equal(r.receipt.references?.[0].source, obs.source);
  assert.ok(r.promptBlock.includes('no son hechos observados'));
  assert.equal(
    (await new FoxRagClient(token, true, async () => reply([atlas], 'mariane_analysis')).retrieve('monitor', 'mariane_analysis'))
      .receipt.status,
    'unavailable',
  );
});

test('invalid role, integrity, response size and unavailable fall back without leakage', async () => {
  for (const fetcher of [
    async () => reply([obs]),
    async () => reply([{ ...atlas, text: 'tampered' }]),
    async () => reply([atlas], 'puck_narrative', { contextSha256: '0'.repeat(64) }),
    async () => reply([atlas, atlas]),
    async () => reply([atlas], 'puck_narrative', { snapshotGeneratedAt: '2026-12-30T14:30:00Z' }),
    async () => new Response('a'.repeat(33000)),
    async () => new Response('denied', { status: 401 }),
    async () => {
      throw Error('down');
    },
  ]) {
    const r = await new FoxRagClient(token, true, fetcher).retrieve('monitor', 'puck_narrative');
    assert.equal(r.receipt.status, 'unavailable');
    assert.equal(r.promptBlock, '');
  }
  assert.equal((await new FoxRagClient(null).retrieve('monitor', 'puck_narrative')).receipt.status, 'disabled');
  assert.equal((await new FoxRagClient(token, true, async () => reply([])).retrieve('monitor', 'puck_narrative')).receipt.status, 'empty');
});
