/**
 * Pruebas de aceptación — Actualización Git 2026-12-28
 * Contratos verificados:
 *   - integracion/Maria/continuidad-v3-2026-12-28.md
 *   - integracion/Maria/alawise-api-candidate.md
 *   - integracion/Maria/v3.1-modelos-api.md (solo documentación de propuesta, sin activar APIs externas)
 *
 * NOTA HONESTA: todas estas pruebas corren contra servidores HTTP locales simulados y
 * material ficticio; NO sustituyen las pruebas reales en Camelot/Excalibur ni PTY real.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createT42ExpressApp } from '../server.ts';
import { AlaWiseRagClient } from '../src/server/alawiseRagClient.ts';
import {
  CONSOLE_VERB_ALIASES,
  completeConsoleInputPure,
  normalizeConsoleCommandVerb,
} from '../src/engine/consoleAliases.ts';
import type { Top144AlertsCatalog, Top144LinuxCatalog } from '../src/engine/foxTop144Matrix.ts';

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

async function fetchLocalTop144Codes(baseUrl: string): Promise<{
  datos: { m: string; a: string };
  sistemas: { m: string; a: string };
  monitorizacion: { m: string; a: string };
  analisis_riesgos: { m: string; a: string };
}> {
  const [linuxRes, alertsRes] = await Promise.all([
    fetch(`${baseUrl}/api/fox-guild/top144/linux.json`),
    fetch(`${baseUrl}/api/fox-guild/top144/alerts.json`),
  ]);
  const linux = (await linuxRes.json()) as Top144LinuxCatalog;
  const alerts = (await alertsRes.json()) as Top144AlertsCatalog;
  const pick = (disc: 'datos' | 'sistemas' | 'monitorizacion' | 'analisis_riesgos') => ({
    m: linux.piezas.find((p) => p.disciplina === disc)!.codigo,
    a: alerts.avisos.find((a) => a.disciplina === disc)!.codigo,
  });
  return {
    datos: pick('datos'),
    sistemas: pick('sistemas'),
    monitorizacion: pick('monitorizacion'),
    analisis_riesgos: pick('analisis_riesgos'),
  };
}

async function startMockLlmServer(handler: (reqBody: Record<string, unknown>) => Record<string, unknown>) {
  const receivedPrompts: Array<{ system: string; user: string }> = [];
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/v1/models')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', data: [] }));
      return;
    }
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<string, unknown>;
      const messages = Array.isArray(parsed.messages) ? (parsed.messages as Array<{ role?: string; content?: string }>) : [];
      receivedPrompts.push({
        system: messages.find((m) => m.role === 'system')?.content || '',
        user: messages.find((m) => m.role === 'user')?.content || '',
      });
      const contentObj = handler(parsed);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'mock-cmpl',
          choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(contentObj) } }],
          usage: { prompt_tokens: 120, completion_tokens: 90, total_tokens: 210 },
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}/v1`,
    receivedPrompts,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('1. Fox V19 (fox-formacion-v3.0): cotejo contra Atlas Top144, rechazo de discrepancias y limpieza de notas personales', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-foxv19-'));
  const app = await createT42ExpressApp({ privateStateDirOverride: tmpDir });
  const srv = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;

  try {
    const codes = await fetchLocalTop144Codes(base);
    const validFormacion = {
      schema: 'fox-formacion-v3.0',
      cohorte: 1,
      atlasRef: 'avatar-g1.16-81df00c',
      corpusVersion: 'alawise-beta3-v1',
      estado: 'defensa_completa_local',
      autorizacionServidor: false,
      folios: [
        { folio: 1, perfil: 'data', tipo: 'mantenimiento', codigo: codes.datos.m, sourceId: 'alawise-es-01' },
        { folio: 2, perfil: 'data', tipo: 'alerta', codigo: codes.datos.a, sourceId: 'alawise-es-02' },
        { folio: 3, perfil: 'sys', tipo: 'mantenimiento', codigo: codes.sistemas.m, sourceId: 'alawise-es-03' },
        { folio: 4, perfil: 'sys', tipo: 'alerta', codigo: codes.sistemas.a, sourceId: 'alawise-es-04' },
        { folio: 5, perfil: 'monitor', tipo: 'mantenimiento', codigo: codes.monitorizacion.m, sourceId: 'alawise-es-05' },
        { folio: 6, perfil: 'monitor', tipo: 'alerta', codigo: codes.monitorizacion.a, sourceId: 'alawise-es-06' },
        { folio: 7, perfil: 'risk_analysis', tipo: 'mantenimiento', codigo: codes.analisis_riesgos.m, sourceId: 'alawise-es-07' },
        { folio: 8, perfil: 'risk_analysis', tipo: 'alerta', codigo: codes.analisis_riesgos.a, sourceId: 'alawise-es-08' },
      ],
    };

    // Valid Fox V19 handoff + forbidden intimate fields that must be stripped
    const resOk = await fetch(`${base}/api/fox-handoff/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: 't42-fox-handoff-v2',
        sourceServer: 'fox.t42.pro',
        clave: 'F7-AABBCCDD-12341234',
        bookTitle: 'Cuaderno F7 ficticio',
        bookFullText: 'Texto ficticio de ocho folios.',
        extraData: {
          formacionV3: validFormacion,
          notasPersonales: 'Nota íntima que jamás debe conservarse',
          pausas: [1200, 3400],
          tiempos: { totalMs: 99000 },
        },
      }),
    });
    assert.equal(resOk.status, 201);
    const dataOk = (await resOk.json()) as Record<string, any>;
    assert.equal(dataOk.formacionValidation.present, true);
    assert.equal(dataOk.formacionValidation.valid, true);
    assert.equal(dataOk.formacionValidation.matchedFoliosCount, 8);
    assert.equal(dataOk.formacionValidation.grantsServerAuthorization, false);
    assert.equal(dataOk.summary.grantsServerAuthorization, false);
    assert.ok(dataOk.formacionValidation.strippedPrivateFields.includes('notasPersonales'));
    assert.ok(dataOk.formacionValidation.strippedPrivateFields.includes('pausas'));
    assert.ok(dataOk.formacionValidation.strippedPrivateFields.includes('tiempos'));

    // Readback confirms forbidden fields are absent from stored payload
    const getRes = await fetch(`${base}/api/fox-handoff/transfer/${dataOk.handoffId}`);
    assert.equal(getRes.status, 200);
    const stored = (await getRes.json()) as Record<string, any>;
    assert.equal(stored.payload.extraData.notasPersonales, undefined);
    assert.equal(stored.payload.extraData.pausas, undefined);
    assert.equal(stored.payload.extraData.tiempos, undefined);
    assert.equal(stored.payload.formacionValidation.valid, true);

    // Discrepancies (unknown code, wrong corpusVersion, tampered autorizacionServidor=true) must be flagged honestly
    const resBad = await fetch(`${base}/api/fox-handoff/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clave: 'F7-DEADBEEF-11112222',
        extraData: {
          formacionV3: {
            ...validFormacion,
            corpusVersion: 'alawise-beta-invented',
            autorizacionServidor: true,
            folios: [
              { folio: 1, perfil: 'data', tipo: 'mantenimiento', codigo: 'INVENTADO-999', sourceId: 'x' },
              ...validFormacion.folios.slice(1),
            ],
          },
        },
      }),
    });
    assert.equal(resBad.status, 201);
    const dataBad = (await resBad.json()) as Record<string, any>;
    assert.equal(dataBad.formacionValidation.present, true);
    assert.equal(dataBad.formacionValidation.valid, false);
    assert.equal(dataBad.formacionValidation.grantsServerAuthorization, false);
    assert.ok(dataBad.formacionValidation.discrepancies.length >= 3);
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('2. AlaWiseRagClient: validaciones estrictas (401/409/timeout/malformado/no-alawise/contextOnly/bad-sha256)', async () => {
  const token = 'a'.repeat(64);
  const corpusVersion = 'alawise-beta3-v1';
  const validText = 'Cautela editorial ficticia en lengua original: verificare prius quam iudicare.';
  const validSha = sha256(validText);

  const makeHit = (overrides: Record<string, unknown> = {}) => ({
    chunkId: 'chk-01',
    sourceId: 'src-01',
    editionId: 'ed-01',
    language: 'la',
    locator: 'cap.1 §2',
    text: validText,
    textSha256: validSha,
    source: {
      title: 'Tractatus Ficticius',
      author: 'Auctor Ficticius',
      edition: 'AlaWise Beta 3',
      editionKind: 'alawise',
      contextOnly: false,
    },
    ...overrides,
  });

  // Disabled client
  const disabled = new AlaWiseRagClient(null, false);
  assert.equal((await disabled.retrieve('data', 'puck_narrative')).receipt.status, 'disabled');

  // Success + static WireGuard URL
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> = {};
  const okClient = new AlaWiseRagClient(
    { token, corpusVersion },
    true,
    (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          schemaVersion: '1.0',
          corpusVersion,
          profileVersion: 'data-v1',
          hits: [makeHit()],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch,
  );
  const okRes = await okClient.retrieve('data', 'puck_narrative');
  assert.equal(capturedUrl, 'http://10.42.6.1:8787/api/v1/rag/retrieve');
  assert.equal(capturedBody.purpose, 'puck_narrative');
  assert.equal(okRes.receipt.status, 'retrieved');
  assert.equal(okRes.receipt.fragments, 1);
  assert.equal(okRes.receipt.profileVersion, 'data-v1');
  assert.ok(okRes.promptBlock.includes(validText));

  // Empty hits -> empty
  const emptyClient = new AlaWiseRagClient(
    { token, corpusVersion },
    true,
    (async () =>
      new Response(JSON.stringify({ schemaVersion: '1.0', corpusVersion, profileVersion: 'data-v1', hits: [] }), {
        status: 200,
      })) as typeof fetch,
  );
  assert.equal((await emptyClient.retrieve('data', 'mariane_analysis')).receipt.status, 'empty');

  // Error matrix: 401, 409, timeout, malformed JSON, wrong corpusVersion, non-alawise, contextOnly=true, bad SHA-256
  const failureFetchers: Array<[string, typeof fetch]> = [
    ['401', (async () => new Response('unauthorized', { status: 401 })) as typeof fetch],
    ['409', (async () => new Response('revoked', { status: 409 })) as typeof fetch],
    ['timeout', (async () => { throw new DOMException('aborted', 'TimeoutError'); }) as typeof fetch],
    ['malformed', (async () => new Response('{not-json', { status: 200 })) as typeof fetch],
    [
      'wrong_corpus',
      (async () =>
        new Response(JSON.stringify({ schemaVersion: '1.0', corpusVersion: 'other-v2', profileVersion: 'v1', hits: [makeHit()] }), {
          status: 200,
        })) as typeof fetch,
    ],
    [
      'non_alawise',
      (async () =>
        new Response(
          JSON.stringify({
            schemaVersion: '1.0',
            corpusVersion,
            profileVersion: 'v1',
            hits: [makeHit({ source: { title: 'T', author: 'A', edition: 'E', editionKind: 'third_party', contextOnly: false } })],
          }),
          { status: 200 },
        )) as typeof fetch,
    ],
    [
      'context_only',
      (async () =>
        new Response(
          JSON.stringify({
            schemaVersion: '1.0',
            corpusVersion,
            profileVersion: 'v1',
            hits: [makeHit({ source: { title: 'T', author: 'A', edition: 'E', editionKind: 'alawise', contextOnly: true } })],
          }),
          { status: 200 },
        )) as typeof fetch,
    ],
    [
      'bad_sha256',
      (async () =>
        new Response(
          JSON.stringify({
            schemaVersion: '1.0',
            corpusVersion,
            profileVersion: 'v1',
            hits: [makeHit({ textSha256: '0'.repeat(64) })],
          }),
          { status: 200 },
        )) as typeof fetch,
    ],
  ];

  for (const [label, fetcher] of failureFetchers) {
    const client = new AlaWiseRagClient({ token, corpusVersion }, true, fetcher);
    const res = await client.retrieve('systems', 'mariane_analysis');
    assert.equal(res.receipt.status, 'unavailable', `Expected unavailable for case ${label}`);
    assert.equal(res.promptBlock, '', `Expected empty promptBlock for case ${label}`);
  }
});

test('3. Integración AlaWise privada en Puck y Mariane (nunca Miniyo, bloqueo 403 pre-forja, cero fuga de fragmento crudo ni preguntas del jugador)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-alawise-int-'));
  const secretFragmentText = 'FRAGMENTO_EDITORIAL_FICTICIO_ALAWISE_NO_EXPONER_EN_HTTP_991827';
  const secretFragmentSha = sha256(secretFragmentText);
  const ragCalls: Array<{ purpose: string; profile: string; query: string }> = [];

  const mockAlaWise = new AlaWiseRagClient(
    { token: 'b'.repeat(64), corpusVersion: 'alawise-beta3-v1' },
    true,
    (async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}')) as { purpose: string; profile: string; query: string };
      ragCalls.push(body);
      return new Response(
        JSON.stringify({
          schemaVersion: '1.0',
          corpusVersion: 'alawise-beta3-v1',
          profileVersion: `${body.profile}-beta3`,
          hits: [
            {
              chunkId: `chk-${body.purpose}`,
              sourceId: 'src-fict-01',
              editionId: 'ed-fict-01',
              language: 'es',
              locator: 'folio 4',
              text: secretFragmentText,
              textSha256: secretFragmentSha,
              source: {
                title: 'Cuaderno de Cautela',
                author: 'Autor Ficticio',
                edition: 'AlaWise Beta 3',
                editionKind: 'alawise',
                contextOnly: false,
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch,
  );

  const puckMock = await startMockLlmServer(() => ({
    title: 'Caso verificado Puck',
    puckTrainingDrill: 'Coteja B17 y R17 antes de concluir.',
    visualPrompt: 'Quiet dark parchment archive room with lanterns, woodcut engraving, no text',
  }));
  const miniyoMock = await startMockLlmServer(() => ({
    miniyoMutation: 'Salas estables en /subroot.',
    rootTitle: 'Sala /subroot',
    rootEpigraph: 'El reloj no sustituye al testigo.',
    rootParagraph1: 'Primera nota de ambiente.',
    rootParagraph2: 'Segunda nota de ambiente.',
  }));
  const marianeMock = await startMockLlmServer(() => ({
    message: 'Cotejemos lo que ya has observado con rigor.',
    promptQuestion: '¿Qué origen independiente verificaremos ahora?',
    competingHypotheses: ['Hipótesis A verificable', 'Hipótesis B alternativa'],
    nextVerificationCheck: 'Revisar EXPEDIENTE.txt',
    unknowns: ['Faltan 3 orígenes independientes acreditados.'],
  }));

  const app = await createT42ExpressApp({
    privateStateDirOverride: tmpDir,
    alawiseRagClientOverride: mockAlaWise,
    localLlmBaseUrlsOverride: {
      local_gpt_oss: puckMock.baseUrl,
      local_deepseek: miniyoMock.baseUrl,
      local_gemma: marianeMock.baseUrl,
    },
    localLlmTimeoutMsOverride: 8000,
  });
  const srv = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;

  try {
    // 3A. Unaccredited session MUST fail 403 BEFORE invoking AlaWise or any local LLM
    const unauthRes = await fetch(`${base}/api/reinvent-scene-v3`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'sess_no_acreditada_99',
        trainingProfile: 'systems',
        engine: 'gemma_local',
        generateImage: false,
      }),
    });
    assert.equal(unauthRes.status, 403);
    assert.equal(ragCalls.length, 0);
    assert.equal(puckMock.receivedPrompts.length, 0);
    assert.equal(miniyoMock.receivedPrompts.length, 0);

    // 3B. Accredit session first, then forge with Puck + Miniyo.v2
    const accRes = await fetch(`${base}/api/world/accredit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'sess_alawise_ok_01', branch: 'sys' }),
    });
    assert.ok(accRes.ok);
    const accData = (await accRes.json()) as { worldToken: string };

    const forgeRes = await fetch(`${base}/api/reinvent-scene-v3`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-t42-world-token': accData.worldToken },
      body: JSON.stringify({
        sessionId: 'sess_alawise_ok_01',
        trainingProfile: 'systems',
        engine: 'gemma_local',
        generateImage: false,
        playerNote: 'PREGUNTA_PRIVADA_DEL_JUGADOR_777',
      }),
    });
    assert.equal(forgeRes.status, 200);
    const forgeRawText = await forgeRes.text();
    const forgeData = JSON.parse(forgeRawText) as Record<string, any>;

    // Puck received AlaWise context; Miniyo.v2 NEVER received it; HTTP response has ONLY receipt (zero raw fragment)
    assert.equal(forgeData.alawiseRag.status, 'retrieved');
    assert.equal(forgeData.alawiseRag.fragments, 1);
    assert.ok(!forgeRawText.includes(secretFragmentText), 'Raw AlaWise fragment must NEVER leak in HTTP forge response');
    assert.equal(puckMock.receivedPrompts.length, 1);
    assert.ok(puckMock.receivedPrompts[0].user.includes(secretFragmentText), 'Puck prompt must include AlaWise block');
    assert.equal(miniyoMock.receivedPrompts.length, 1);
    assert.ok(!miniyoMock.receivedPrompts[0].user.includes(secretFragmentText), 'Miniyo.v2 must NEVER receive AlaWise block');
    assert.equal(ragCalls.length, 1);
    assert.equal(ragCalls[0].purpose, 'puck_narrative');
    assert.ok(!ragCalls[0].query.includes('PREGUNTA_PRIVADA_DEL_JUGADOR_777'));

    // 3C. Mariane consultation uses mariane_analysis without sending player question to AlaWise and without leaking raw fragment
    const playerQuestion = 'MI_PREGUNTA_CONFIDENCIAL_JUGADOR_4242';
    const marRes = await fetch(`${base}/api/world/mariane-consult`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-t42-world-token': accData.worldToken },
      body: JSON.stringify({
        sessionId: 'sess_alawise_ok_01',
        question: playerQuestion,
        engine: 'gemma_local',
      }),
    });
    assert.equal(marRes.status, 200);
    const marRawText = await marRes.text();
    const marData = JSON.parse(marRawText) as Record<string, any>;
    assert.equal(marData.alawiseRag.status, 'retrieved');
    assert.equal(marData.alawiseRag.fragments, 1);
    assert.ok(!marRawText.includes(secretFragmentText), 'Raw AlaWise fragment must NEVER leak in HTTP Mariane response');
    assert.equal(marianeMock.receivedPrompts.length, 1);
    assert.ok(marianeMock.receivedPrompts[0].user.includes(secretFragmentText));
    assert.equal(ragCalls.length, 2);
    assert.equal(ragCalls[1].purpose, 'mariane_analysis');
    assert.ok(!ragCalls[1].query.includes(playerQuestion), 'Player question must NEVER be sent to AlaWise RAG');
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()));
    await puckMock.close();
    await miniyoMock.close();
    await marianeMock.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('4. Consola 4 idiomas (EN/ES/CA/FR): normaliza solo el verbo, preserva rutas/evidencias, TAB autocompleta y Shift+TAB sale del campo', () => {
  const expectedMappings: Array<[string, 'ls' | 'cd' | 'pwd' | 'cat']> = [
    ['list-directory', 'ls'],
    ['listar-directorio', 'ls'],
    ['llistar-directori', 'ls'],
    ['lister-repertoire', 'ls'],
    ['change-directory', 'cd'],
    ['cambiar-directorio', 'cd'],
    ['canviar-directori', 'cd'],
    ['changer-repertoire', 'cd'],
    ['print-working-directory', 'pwd'],
    ['mostrar-directorio-actual', 'pwd'],
    ['mostrar-directori-actual', 'pwd'],
    ['afficher-repertoire-courant', 'pwd'],
    ['read-file', 'cat'],
    ['leer-archivo', 'cat'],
    ['llegir-fitxer', 'cat'],
    ['lire-fichier', 'cat'],
  ];
  assert.equal(Object.keys(CONSOLE_VERB_ALIASES).length, 16);

  for (const [alias, unixVerb] of expectedMappings) {
    const sampleArg = 'Al_recibir_el_pie_cedo_el_turno/F31_prueba.txt';
    const norm = normalizeConsoleCommandVerb(`${alias} ${sampleArg}`);
    assert.equal(norm.normalizedVerb, unixVerb);
    assert.equal(norm.wasAliased, true);
    assert.equal(norm.normalizedCommand, `${unixVerb} ${sampleArg}`, `Argument/path must stay untranslated for ${alias}`);
  }

  // Native Unix verbs remain unchanged and paths/evidences are never translated
  const nativeNorm = normalizeConsoleCommandVerb('cat Mientras_yo_dormia/parte_0000_cron.txt');
  assert.equal(nativeNorm.wasAliased, false);
  assert.equal(nativeNorm.normalizedCommand, 'cat Mientras_yo_dormia/parte_0000_cron.txt');

  // TAB completion completes aliases and /subroot paths without executing
  const visibleEntries = [
    'EXPEDIENTE.txt',
    'Al_recibir_el_pie_completo_la_frase/',
    'Al_recibir_el_pie_cedo_el_turno/',
    'Mientras_yo_dormia/',
  ];
  const tabVerb = completeConsoleInputPure('listar-dir', visibleEntries);
  assert.equal(tabVerb.completed, 'listar-directorio ');
  const tabPath = completeConsoleInputPure('leer-archivo EXPE', visibleEntries);
  assert.equal(tabPath.completed, 'leer-archivo EXPEDIENTE.txt');
  const tabAmbiguous = completeConsoleInputPure('canviar-directori Al_rec', visibleEntries);
  assert.equal(tabAmbiguous.completed, 'canviar-directori Al_recibir_el_pie_c');
  assert.equal(tabAmbiguous.candidates.length, 2);

  // Verify shell.ts wires normalizeConsoleCommandVerb + completeConsoleInputPure
  const shellSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/shell.ts'), 'utf8');
  assert.ok(shellSrc.includes('normalizeConsoleCommandVerb'));
  assert.ok(shellSrc.includes('completeConsoleInputPure'));

  // Shift+TAB must NOT be trapped by TerminalWorkspace.tsx
  const terminalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TerminalWorkspace.tsx'), 'utf8');
  assert.ok(
    terminalSrc.includes("e.key === 'Tab' && !e.shiftKey"),
    'TerminalWorkspace must allow Shift+TAB to leave the console input field',
  );
});

test('5. Terminología pública de Mariane y documentación sincronizada (continuidad-v3-2026-12-28.md §5)', () => {
  const foxGuide = fs.readFileSync(path.resolve(process.cwd(), 'src/components/FoxGuidePanel.tsx'), 'utf8');
  const terminal = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TerminalWorkspace.tsx'), 'utf8');
  const overlay = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LabyrinthTransitionOverlay.tsx'), 'utf8');
  const edu = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DualRagEducationalSection.tsx'), 'utf8');

  assert.ok(foxGuide.includes('Mariane · Orientación formativa'));
  assert.ok(foxGuide.includes('Investigación humana'));
  assert.ok(foxGuide.includes('Cotejemos lo que ya has observado'));
  assert.ok(terminal.includes('Mariane · Orientación formativa'));
  assert.ok(overlay.includes('Mariane · Orientación formativa'));
  assert.ok(edu.includes('Mariane · Orientación formativa'));

  for (const [name, src] of [
    ['FoxGuidePanel', foxGuide],
    ['TerminalWorkspace', terminal],
    ['LabyrinthTransitionOverlay', overlay],
  ] as const) {
    assert.ok(!/data mining/i.test(src), `${name} must not expose internal "Data mining" jargon to players`);
  }

  // Verify 2026-12-28 contract docs exist in integracion/Maria/
  for (const doc of ['continuidad-v3-2026-12-28.md', 'alawise-api-candidate.md', 'v3.1-modelos-api.md']) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'integracion/Maria', doc)), `Missing synced doc ${doc}`);
  }
});
