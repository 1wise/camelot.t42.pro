/**
 * maria-integration-v3rc.test.ts — Suite de aceptación del contrato
 * «Camelot · Integración María / Studio (v3.0-rc · 2026-12-27)».
 *
 * Verifica de forma automatizada y con fixtures estrictamente sintéticos
 * los 14 escenarios mínimos exigidos:
 *   M01–M04 (modelos, RAG Puck, validación estricta, Mariane bajo consulta, Miniyo.v2 resiliente)
 *   W01–W08 (partida única, idempotencia, single-flight, propiedad/403, PTY /subroot, teardown/aislamiento,
 *            reentrada/nueva jornada/no-mutación en caliente, artefactos portables sin secretos)
 *   U01     (higiene UI: sin copy heredado de tríada/3 motores, Mariane en standby, sin bearer en localStorage)
 *   R01     (salud honesta /api/health y /api/platform-config con version/buildId y 0 secretos)
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import type { ConnectConfig } from 'ssh2';
import WebSocket from 'ws';

import { createT42ExpressApp } from '../server.ts';
import { AlaWiseRagClient } from '../src/server/alawiseRagClient.ts';
import { FoxRagClient } from '../src/server/foxRagClient.ts';
import {
  buildMinimalPuckSceneInput,
  detectPortableArtifactKind,
  exportFullPortableNotebook,
  exportPortableReceipt,
  importFullPortableNotebook,
} from '../src/engine/portableArtifacts.ts';
import {
  buildDeterministicPuckWorldPlan,
  validatePuckDraftAgainstWorldPlan,
} from '../src/server/engineRolePolicy.ts';
import {
  computeOpenSshSha256Fingerprint,
  signCamelotSshGrant,
  type CamelotVmSlotConfig,
} from '../src/server/camelotSshGrants.ts';
import {
  CamelotVmLifecycleAuthority,
  computeVmCleanupReceiptSha256,
  type CamelotVmLifecycleDriver,
  type VmCleanupReceipt,
} from '../src/server/camelotVmLifecycle.ts';
import {
  attachHardenedCamelotWsGateway,
  type GatewaySshChannelLike,
  type GatewaySshClientLike,
} from '../src/server/camelotWsGateway.ts';
import { UnifiedWorldStore } from '../src/server/unifiedWorldStore.ts';

interface MockLlmHandle {
  v1BaseUrl: string;
  hits: number;
  receivedPayloads: Array<Record<string, unknown>>;
  close: () => Promise<void>;
}

async function startMockLlm(
  handler: (payload: Record<string, unknown>, hitIndex: number, res: http.ServerResponse) => void,
): Promise<MockLlmHandle> {
  const receivedPayloads: Array<Record<string, unknown>> = [];
  let hits = 0;

  const server = http.createServer((req, res) => {
    const url = req.url || '';
    if (req.method === 'GET' && (url.endsWith('/health') || url.endsWith('/models'))) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', data: [{ id: 'mock-model' }] }));
      return;
    }
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      hits += 1;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      } catch {
        parsed = {};
      }
      receivedPayloads.push(parsed);
      handler(parsed, hits, res);
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  return {
    v1BaseUrl: `http://127.0.0.1:${addr.port}/v1`,
    get hits() {
      return hits;
    },
    receivedPayloads,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

function buildValidPuckJson(): string {
  return JSON.stringify({
    title: 'Expediente del Lacre Invertido',
    puckTrainingDrill:
      'Contrasta B17 con R17 antes de valorar P22 y documenta cada lectura en el cuaderno.',
    caseHeading: 'Pasarela del Lacre Invertido · Verificación B17/R17/P22',
    notices: [
      'Comprueba B17 antes de P22.',
      'Conserva las lecturas sin editar originales.',
      'Coteja F31, A31 y R31 por separado.',
    ],
    firstLookCaption: 'Primera lectura de la pasarela antes de contrastar acuses.',
    secondLookCaption: 'Segunda lectura donde el sello de tiempo delata la alteración.',
    secondLookChangeNote: 'El sello de las 07:39 precede a la publicación P22 de las 07:42.',
    b17Summary: 'Borrador B17 con sello previo.',
    b17Body: 'Registro técnico B17 (07:36) previo a la publicación P22.',
    r17Summary: 'Acuse R17 recibido a las 07:39.',
    r17Body: 'Acuse R17 emitido a las 07:39 confirmando la copia de B17.',
    p22Summary: 'Publicación P22 emitida a las 07:42.',
    p22Body: 'Circular P22 difundida a las 07:42 con contradicción cronológica.',
    t02Summary: 'Ficha T-02 de contraste operativo.',
    t02Body: 'Ficha T-02 documenta la secuencia válida B17 -> R17 -> P22.',
    challengeTitle: 'Prueba de cotejo documental',
    challengePrompt: 'Comprueba la secuencia B17 -> R17 -> P22 y los tres archivos de /subroot.',
    selfInclusionQuestion: '¿Qué pista di por cierta antes de abrir el archivo original?',
    f31Body: 'Observación F31 verificable en el registro primario de /subroot.',
    a31Body: 'Observación A31 independiente en el registro auxiliar de /subroot.',
    r31Body: 'Observación R31 de contraste cronológico en /subroot.',
    parteFirewallTitle: 'Cortafuegos del parte',
    parteFirewallExcerpt: 'Regla del parte que bloquea saltos sin evidencia.',
    parteSigoTitle: 'Sigo el rastro',
    parteSigoExcerpt: 'Continuidad observada en el borde norte.',
    parteHeVueltoTitle: 'He vuelto al origen',
    parteHeVueltoExcerpt: 'Regreso al punto inicial para verificar fechas.',
    parteEspejoTitle: 'Espejo del archivo',
    parteEspejoExcerpt: 'Eco documental que no puede contarse doble.',
    obsB17Title: 'Lectura B17 y R17',
    obsB17Excerpt: 'B17 (07:36) y R17 (07:39) preceden a P22 (07:42).',
    obsParteTitle: 'Secuencia del parte',
    obsParteExcerpt: 'Cuatro registros ordenados sin alteración.',
    obsDarPieTitle: 'Cruce verificado',
    obsDarPieExcerpt: 'Evidencias F31, A31 y R31 independientes.',
    visualPrompt:
      'Quiet moss-covered limestone archive courtyard at dusk, warm lantern light, botanical ink engraving style, clean framing',
  });
}

function buildValidMiniyoJson(): string {
  return JSON.stringify({
    miniyoMutation: 'Miniyo.v2 ajusta la bruma en los pasillos de /subroot sin tocar F31, A31 ni R31.',
    rootTitle: 'Pasillo del Archivo de Musgo',
    rootEpigraph: 'El eco repite la voz, no el documento.',
    rootParagraph1: 'La galería principal de /subroot conserva las carpetas visibles bajo lámpara ámbar.',
    rootParagraph2: 'Ninguna prueba original cambia de huella cuando cambia la iluminación.',
    dormiaTitle: 'Sala en penumbra',
    dormiaNarrative: 'Un reloj de pared marca minutos pausados sobre carpetas selladas.',
    despertabaTitle: 'Umbral de lectura',
    despertabaNarrative: 'Las etiquetas de sala orientan el recorrido sin revelar la conclusión.',
    parteTitle: 'Galería del parte',
    parteNarrative: 'Cuatro atriles guardan el orden de los avisos.',
    pieCompletoTitle: 'Corredor de reflejos',
    pieCompletoNarrative: 'Los ecos del muro imitan comandos frecuentes.',
    pieCedoTitle: 'Bifurcación limpia',
    pieCedoNarrative: 'El paso hacia las tres pruebas independientes permanece despejado.',
    extraFileContent: 'Nota ambiental de /subroot: conserva las pruebas originales intactas.',
  });
}

class MockPtySubrootChannel extends EventEmitter implements GatewaySshChannelLike {
  public readonly writtenChunks: string[] = [];
  public closed = false;
  public stderr = new EventEmitter();
  private readonly visibleFiles: string[];

  constructor(visibleFiles: string[]) {
    super();
    this.visibleFiles = visibleFiles;
  }

  public write(data: string | Buffer): boolean {
    const text = typeof data === 'string' ? data : data.toString('utf8');
    this.writtenChunks.push(text);
    setImmediate(() => {
      if (this.closed) return;
      if (text.trim() === 'pwd') {
        this.emit('data', Buffer.from('/subroot\n', 'utf8'));
      } else if (text.trim() === 'ls') {
        this.emit('data', Buffer.from(`${this.visibleFiles.join('  ')}\n`, 'utf8'));
      } else {
        this.emit('data', Buffer.from(`angelito@psicodelica:/subroot$ ${text}`, 'utf8'));
      }
    });
    return true;
  }

  public setWindow(): void {
    // no-op
  }

  public close(): void {
    if (!this.closed) {
      this.closed = true;
      this.emit('close');
    }
  }
}

class MockPtySubrootSshClient extends EventEmitter implements GatewaySshClientLike {
  public lastConnectConfig: ConnectConfig | null = null;
  public channel: MockPtySubrootChannel | null = null;
  private readonly hostKey: Buffer;
  private readonly visibleFiles: string[];

  constructor(hostKey: Buffer, visibleFiles: string[]) {
    super();
    this.hostKey = hostKey;
    this.visibleFiles = visibleFiles;
  }

  public connect(config: ConnectConfig): void {
    this.lastConnectConfig = config;
    const verifier = config.hostVerifier as ((keyHash: Buffer) => boolean) | undefined;
    const verified = typeof verifier === 'function' ? verifier(this.hostKey) : true;
    if (!verified) {
      setImmediate(() => this.emit('error', new Error('Host key verification failed')));
      return;
    }
    setImmediate(() => this.emit('ready'));
  }

  public shell(
    _window: { term: string; cols: number; rows: number },
    cb: (err: Error | undefined, stream: GatewaySshChannelLike) => void,
  ): void {
    const ch = new MockPtySubrootChannel(this.visibleFiles);
    this.channel = ch;
    cb(undefined, ch);
  }

  public end(): void {
    this.channel?.close();
    setImmediate(() => this.emit('end'));
  }
}

async function startTestServer(localLlmBaseUrlsOverride?: {
  local_gemma?: string;
  local_gpt_oss?: string;
  local_deepseek?: string;
}, alawiseRagClientOverride?: AlaWiseRagClient, foxRagClientOverride?: FoxRagClient) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-maria-v3rc-'));
  const app = await createT42ExpressApp({
    privateStateDirOverride: tmpDir,
    ...(alawiseRagClientOverride ? { alawiseRagClientOverride } : {}),
    ...(foxRagClientOverride ? { foxRagClientOverride } : {}),
    ...(localLlmBaseUrlsOverride ? { localLlmBaseUrlsOverride } : {}),
  });
  const srv = http.createServer(app);
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
  const addr = srv.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    tmpDir,
    close: async () => {
      srv.closeAllConnections();
      await new Promise<void>((r) => srv.close(() => r()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

describe('Integración María / Studio · Contrato v3.0-rc (M01–M04, W01–W08, U01, R01)', () => {
  test('R01: /api/health y /api/platform-config informan estado honesto v3.0-rc sin secretos', async () => {
    const srv = await startTestServer();
    try {
      const [hRes, pRes] = await Promise.all([
        fetch(`${srv.baseUrl}/api/health`),
        fetch(`${srv.baseUrl}/api/platform-config`),
      ]);
      assert.equal(hRes.status, 200);
      assert.equal(pRes.status, 200);
      const health = (await hRes.json()) as Record<string, unknown>;
      const plat = (await pRes.json()) as Record<string, unknown>;

      assert.equal(health.ok, true);
      assert.equal(health.version, '3.0.0-rc.2');
      assert.equal(health.buildId, 't42-v3.0-rc.2-lectura-limpia-2026-12-30');
      assert.equal(health.storyEngine, 'local_gpt_oss');
      assert.equal(health.analyticalEngine, 'local_gemma');
      assert.equal(health.labyrinthEngine, 'local_deepseek');
      assert.equal(health.miniyoRagTier, 'otros');
      assert.equal(health.nativeSshImplemented, false);

      const puckRag = health.puckRag as Record<string, unknown>;
      assert.equal(puckRag.cardsCount, 36);
      assert.equal(puckRag.coreCount, 8);
      assert.equal(puckRag.disciplinesCount, 4);
      assert.equal(puckRag.sha256Verified, true);

      const top144 = health.top144Catalogs as Record<string, unknown>;
      assert.equal(top144.loaded, true);

      const alawiseCorpus = health.alawiseCorpus as Record<string, unknown>;
      assert.equal(alawiseCorpus.schema, 'alawise-openminds-rag-bundle-v1');
      assert.equal(alawiseCorpus.languagePolicy, 'original_edition_no_auto_translation');
      assert.equal(alawiseCorpus.autoTranslationEnabled, false);

      const alawiseRagApi = health.alawiseRagApi as Record<string, unknown>;
      assert.equal(typeof alawiseRagApi.enabled, 'boolean');
      assert.equal(typeof alawiseRagApi.configured, 'boolean');

      const foxRag = health.foxRag as Record<string, unknown>;
      assert.equal(foxRag.schemaVersion, 'fox-labyrinth-rag-v1');
      assert.equal(foxRag.access, 'server_only_loopback');

      const marianeAnecdotes = health.marianeAnecdotes as Record<string, unknown>;
      assert.equal(marianeAnecdotes.mode, 'hr_formative_cross_rag');
      assert.equal(marianeAnecdotes.evidenceAuthority, false);

      assert.equal(plat.storyEngine, 'local_gpt_oss');
      assert.equal(plat.miniyoRagTier, 'otros');
      assert.equal(plat.nativeSshImplemented, false);
      assert.equal(plat.buildId, 't42-v3.0-rc.2-lectura-limpia-2026-12-30');

      const serialized = JSON.stringify({ health, plat });
      assert.equal(/BEGIN OPENSSH PRIVATE KEY|BEGIN PRIVATE KEY|AIza[0-9A-Za-z_-]{20,}/.test(serialized), false);
    } finally {
      await srv.close();
    }
  });

  test('M01: Primera jornada forjada por Puck (:17005) con 0 llamadas a Mariane (:17001) y entrada ficticia mínima sin libro crudo ni PII', async () => {
    const marianeMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: '{}' }, finish_reason: 'stop' }] }));
    });
    const puckMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: buildValidPuckJson() }, finish_reason: 'stop' }],
          usage: { total_tokens: 420 },
        }),
      );
    });
    const miniyoMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: buildValidMiniyoJson() }, finish_reason: 'stop' }],
          usage: { total_tokens: 210 },
        }),
      );
    });

    const srv = await startTestServer({
      local_gemma: marianeMock.v1BaseUrl,
      local_gpt_oss: puckMock.v1BaseUrl,
      local_deepseek: miniyoMock.v1BaseUrl,
    });

    try {
      const secretBookSentinel = 'TEXTO_CONFIDENCIAL_LIBRO_COMPLETO_NO_ENVIAR_A_PUCK_9988';
      const piiEmailSentinel = 'viajero.sintetico@ejemplo.test';
      const piiDateSentinel = '2026-12-27T10:15:00Z';

      const accRes = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-m01-01', profileId: 'systems' }),
      });
      const acc = (await accRes.json()) as { worldToken: string };
      assert.ok(acc.worldToken);

      const res = await fetch(`${srv.baseUrl}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${acc.worldToken}`,
        },
        body: JSON.stringify({
          sessionId: 'sess-m01-01',
          trainingProfile: 'systems',
          engine: 'gemma_local',
          cwd: '/subroot',
          generateImage: false,
          foxBook: {
            bookTitle: 'Cuaderno de Prueba',
            bookFullText: secretBookSentinel,
            travelerAlias: `Jugador ${piiEmailSentinel} ${piiDateSentinel}`,
            teamMembers: ['persona1@privado.test'],
          },
          phase1Hesitations: {
            averagePauseMs: 9900,
            hesitationLog: ['pausa larga 14s sospechosa'],
          },
        }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as Record<string, unknown>;
      assert.equal(body.ok, true);
      assert.equal(body.storyEngine, 'local_gpt_oss');
      assert.equal(body.marianeInvokedDuringForge, false);
      assert.equal(puckMock.hits, 1, 'Puck (:17005) debe recibir exactamente 1 llamada');
      assert.equal(marianeMock.hits, 0, 'Mariane (:17001) NO debe ser invocada durante la forja');
      assert.equal(miniyoMock.hits, 1, 'Miniyo.v2 (:17003) aporta variación ambiental');

      const puckPromptSerialized = JSON.stringify(puckMock.receivedPayloads[0]);
      assert.equal(puckPromptSerialized.includes('[RAG EDITORIAL PUCK'), true, 'Puck debe recibir su RAG editorial real');
      assert.equal(puckPromptSerialized.includes(secretBookSentinel), false, 'Nunca enviar bookFullText crudo a Puck');
      assert.equal(puckPromptSerialized.includes(piiEmailSentinel), false, 'Nunca enviar email real a Puck');
      assert.equal(puckPromptSerialized.includes(piiDateSentinel), false, 'Nunca enviar fecha ISO real a Puck');
      assert.equal(puckPromptSerialized.includes('pausa larga 14s'), false, 'Nunca enviar historial de latencia/pausas a Puck');
    } finally {
      await srv.close();
      await Promise.all([marianeMock.close(), puckMock.close(), miniyoMock.close()]);
    }
  });

  test('M02: Mariane (:17001) solo se activa bajo consulta expresa y recibe únicamente hechos observados/acreditados (0 worldPlan)', async () => {
    const marianeMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  confirmedFacts: ['F31 acreditado en /subroot'],
                  openHypotheses: ['Falta verificar A31 y R31 en el mismo expediente'],
                  missingData: ['Abrir archivo A31', 'Abrir archivo R31'],
                  safeNextCheck: 'Inspeccionar el siguiente archivo visible en /subroot sin editarlo',
                }),
              },
              finish_reason: 'stop',
            },
          ],
        }),
      );
    });
    const srv = await startTestServer({ local_gemma: marianeMock.v1BaseUrl });

    try {
      const accRes = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-m02-01', profileId: 'data' }),
      });
      const acc = (await accRes.json()) as { worldToken: string };

      const forgeRes = await fetch(`${srv.baseUrl}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({ sessionId: 'sess-m02-01', trainingProfile: 'data', engine: 'guion_local', generateImage: false }),
      });
      assert.equal(forgeRes.status, 200);
      assert.equal(marianeMock.hits, 0);

      const inspectRes = await fetch(`${srv.baseUrl}/api/world/vfs-inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-m02-01',
          relativePath: 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
        }),
      });
      assert.equal(inspectRes.status, 200);
      const inspectJson = (await inspectRes.json()) as {
        file?: { content?: string; excerpt?: string };
        content?: string;
        excerpt?: string;
      };
      const rawContent = inspectJson.file?.content || inspectJson.content || inspectJson.excerpt || '';
      const observedExcerpt = rawContent.trim().slice(0, 48);
      assert.ok(observedExcerpt.length >= 12);

      const credRes = await fetch(`${srv.baseUrl}/api/world/accredit-evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-m02-01',
          evidenceId: 'F31',
          channel: 'web',
          cotejoAction: 'vfs_cat_cotejo',
          observedExcerpt,
        }),
      });
      assert.equal(credRes.status, 200);

      const consultRes = await fetch(`${srv.baseUrl}/api/world/mariane-consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-m02-01',
          engine: 'gemma_local',
          question: 'Coteja lo que ya hemos observado en /subroot',
        }),
      });
      assert.equal(consultRes.status, 200);
      const consult = (await consultRes.json()) as { ok: boolean; consultation: Record<string, unknown> };
      assert.equal(consult.ok, true);
      assert.equal(marianeMock.hits, 1, 'Mariane debe recibir exactamente 1 consulta analítica');

      const marianePrompt = JSON.stringify(marianeMock.receivedPayloads[0]);
      assert.equal(marianePrompt.includes('SOLUCIONARIO PRIVADO PUCK'), false, 'Mariane nunca ve solucionario de Puck');
      assert.equal(marianePrompt.includes('editorialSolutionSummary'), false, 'Mariane nunca ve worldPlan');
      assert.equal(marianePrompt.includes('F31'), true, 'Mariane recibe evidencia ya acreditada');
      assert.equal(marianePrompt.includes('R31'), false, 'Mariane no debe recibir pruebas aún no descubiertas');
    } finally {
      await srv.close();
      await marianeMock.close();
    }
  });

  test('M03: Puck truncado, solo reasoning o borrador semánticamente falso activa respaldo explícito Guion local sin corromper hechos', async () => {
    const built = buildDeterministicPuckWorldPlan({
      seed: 'm03-sem-seed',
      factsVersion: 't42-facts-v3.0',
      worldId: 'world-m03-01',
      expedienteId: 'EXP-M03-01',
      revision: 1,
      journey: 1,
      profileId: 'systems',
      puckCardIds: ['core-01', 'sys-01'],
      editionNumber: 1,
    });
    const plan = built.worldPlan;

    const badPauseDraft = JSON.parse(buildValidPuckJson()) as Record<string, unknown>;
    badPauseDraft.puckTrainingDrill = 'Su pausa de 12 segundos demuestra engaño culpable en la pasarela.';
    assert.equal(validatePuckDraftAgainstWorldPlan(badPauseDraft, plan).ok, false);

    const badChronologyDraft = JSON.parse(buildValidPuckJson()) as Record<string, unknown>;
    badChronologyDraft.b17Body = 'P22 ocurrió antes que B17 en este informe alterado.';
    assert.equal(validatePuckDraftAgainstWorldPlan(badChronologyDraft, plan).ok, false);

    const badOriginDraft = JSON.parse(buildValidPuckJson()) as Record<string, unknown>;
    badOriginDraft.f31Body = 'Evidencia respaldada por orig_inventado_999 fuera del expediente.';
    assert.equal(validatePuckDraftAgainstWorldPlan(badOriginDraft, plan).ok, false);

    const puckReasoningOnly = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '', reasoning_content: 'thinking forever...' }, finish_reason: 'length' }],
        }),
      );
    });
    const miniyoOk = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidMiniyoJson() }, finish_reason: 'stop' }] }));
    });
    const srv = await startTestServer({
      local_gpt_oss: puckReasoningOnly.v1BaseUrl,
      local_deepseek: miniyoOk.v1BaseUrl,
    });

    try {
      const accRes = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-m03-01', profileId: 'systems' }),
      });
      const acc = (await accRes.json()) as { worldToken: string };

      const res = await fetch(`${srv.baseUrl}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-m03-01',
          trainingProfile: 'systems',
          engine: 'gemma_local',
          generateImage: false,
        }),
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        ok: boolean;
        usedLocalFallback: boolean;
        fallbackReasons: string[];
        puckTrainingDrill: string;
        recreatedWorld: { laberinto: { files: { file_f31: string; file_a31: string; file_r31: string } } };
      };
      assert.equal(data.ok, true);
      assert.equal(data.usedLocalFallback, true);
      assert.ok(data.fallbackReasons.some((r) => r.startsWith('puck:')));
      assert.match(data.puckTrainingDrill, /Guion local/i);
      assert.ok(data.recreatedWorld.laberinto.files.file_f31.length > 10);
      assert.ok(data.recreatedWorld.laberinto.files.file_a31.length > 10);
      assert.ok(data.recreatedWorld.laberinto.files.file_r31.length > 10);
    } finally {
      await srv.close();
      await Promise.all([puckReasoningOnly.close(), miniyoOk.close()]);
    }
  });

  test('M04: Fallo de Miniyo.v2 mantiene el mundo disponible y preserva pruebas y visualPrompt originales', async () => {
    const puckOk = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidPuckJson() }, finish_reason: 'stop' }] }));
    });
    const miniyoDown = await startMockLlm((_p, _h, res) => {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'miniyo unavailable' }));
    });
    const srv = await startTestServer({
      local_gpt_oss: puckOk.v1BaseUrl,
      local_deepseek: miniyoDown.v1BaseUrl,
    });

    try {
      const accRes = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-m04-01', profileId: 'monitoring' }),
      });
      const acc = (await accRes.json()) as { worldToken: string };

      const res = await fetch(`${srv.baseUrl}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-m04-01',
          trainingProfile: 'monitoring',
          engine: 'gemma_local',
          generateImage: false,
        }),
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        ok: boolean;
        visualPrompt: string;
        fallbackReasons: string[];
        recreatedWorld: { laberinto: { files: { file_f31: string; file_a31: string; file_r31: string } } };
      };
      assert.equal(data.ok, true);
      assert.ok(data.fallbackReasons.some((r) => r.startsWith('miniyo:')));
      assert.match(data.visualPrompt, /limestone archive courtyard/i, 'visualPrompt de Puck intacto');
      assert.ok(data.recreatedWorld.laberinto.files.file_f31.includes('F31'));
    } finally {
      await srv.close();
      await Promise.all([puckOk.close(), miniyoDown.close()]);
    }
  });

  test('W01 & W02: Acreditación -> forja única con cuarteto Top144 sin evidenceId -> cambio Web a WS-SSH sin relanzar forja (0 llamadas)', async () => {
    const puckMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidPuckJson() }, finish_reason: 'stop' }] }));
    });
    const miniyoMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidMiniyoJson() }, finish_reason: 'stop' }] }));
    });
    const srv = await startTestServer({
      local_gpt_oss: puckMock.v1BaseUrl,
      local_deepseek: miniyoMock.v1BaseUrl,
    });

    try {
      const accRes = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w01-01', profileId: 'systems' }),
      });
      const acc = (await accRes.json()) as { worldToken: string };

      const f1 = await fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({ sessionId: 'sess-w01-01', trainingProfile: 'systems', engine: 'gemma_local', cwd: '/subroot' }),
      });
      assert.equal(f1.status, 202);
      const j1 = (await f1.json()) as { jobId: string; jobToken: string };
      assert.ok(j1.jobId && j1.jobToken);

      let completedPayload: Record<string, unknown> | null = null;
      for (let i = 0; i < 40; i += 1) {
        const stRes = await fetch(`${srv.baseUrl}/api/labyrinth-transition/status/${encodeURIComponent(j1.jobId)}`, {
          headers: { Authorization: `Bearer ${j1.jobToken}` },
        });
        assert.equal(stRes.status, 200);
        const st = (await stRes.json()) as { status: string; result?: Record<string, unknown> };
        if (st.status === 'completed' && st.result) {
          completedPayload = st.result;
          break;
        }
        await new Promise((r) => setTimeout(r, 40));
      }
      assert.ok(completedPayload, 'La primera forja debe completarse');
      assert.equal(puckMock.hits, 1);

      const wsRes = await fetch(`${srv.baseUrl}/api/world/state?sessionId=sess-w01-01`, {
        headers: { Authorization: `Bearer ${acc.worldToken}` },
      });
      const wsJson = (await wsRes.json()) as {
        world: {
          expedienteId: string;
          journeyRevision: number;
          manifestSummary: { manifestSha256: string; evidenceIds: string[] };
        };
      };

      const top144Res = await fetch(`${srv.baseUrl}/api/world/vfs-inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({ sessionId: 'sess-w01-01', relativePath: 'cuarteto_formativo_top144.txt' }),
      });
      assert.equal(top144Res.status, 200, 'Debe existir /subroot/cuarteto_formativo_top144.txt en el manifiesto sellado');
      const top144Json = (await top144Res.json()) as {
        file?: { evidenceId?: string | null; content?: string };
        evidenceId?: string | null;
        content?: string;
      };
      const top144EvidenceId = top144Json.file?.evidenceId ?? top144Json.evidenceId ?? null;
      const top144Text = top144Json.file?.content ?? top144Json.content ?? '';
      assert.equal(top144EvidenceId, null, 'El cuarteto Top144 es documento de consulta y NO una evidencia extra');
      assert.match(top144Text, /CUARTETO TOP-144/i);
      assert.equal(wsJson.world.manifestSummary.evidenceIds.includes('TOP144'), false);

      // W02: Re-solicitar /api/labyrinth-transition/forge al cambiar de modo -> 200 reusedSealedWorld con 0 llamadas a Puck
      const f2 = await fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({ sessionId: 'sess-w01-01', trainingProfile: 'systems', engine: 'gemma_local', cwd: '/subroot' }),
      });
      assert.equal(f2.status, 200);
      const j2 = (await f2.json()) as {
        ok: boolean;
        reusedSealedWorld: boolean;
        expedienteId: string;
        journeyRevision: number;
        manifestSha256: string;
      };
      assert.equal(j2.ok, true);
      assert.equal(j2.reusedSealedWorld, true);
      assert.equal(j2.expedienteId, wsJson.world.expedienteId);
      assert.equal(j2.journeyRevision, wsJson.world.journeyRevision);
      assert.equal(j2.manifestSha256, wsJson.world.manifestSummary.manifestSha256);
      assert.equal(puckMock.hits, 1, 'Cambiar de modo NO debe invocar de nuevo a Puck');
      assert.equal(miniyoMock.hits, 1, 'Cambiar de modo NO debe invocar de nuevo a Miniyo.v2');
    } finally {
      await srv.close();
      await Promise.all([puckMock.close(), miniyoMock.close()]);
    }
  });

  test('W03: Concurrencia / doble clic durante primera forja -> single-flight (1 solo jobId y 1 sola llamada a Puck)', async () => {
    const slowPuck = await startMockLlm((_p, _h, res) => {
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: buildValidPuckJson() }, finish_reason: 'stop' }] }));
      }, 220);
    });
    const fastMiniyo = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidMiniyoJson() }, finish_reason: 'stop' }] }));
    });
    const srv = await startTestServer({
      local_gpt_oss: slowPuck.v1BaseUrl,
      local_deepseek: fastMiniyo.v1BaseUrl,
    });

    try {
      const accRes = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w03-01', profileId: 'systems' }),
      });
      const acc = (await accRes.json()) as { worldToken: string };

      const [rA, rB] = await Promise.all([
        fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
          body: JSON.stringify({ sessionId: 'sess-w03-01', trainingProfile: 'systems', engine: 'gemma_local' }),
        }),
        fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
          body: JSON.stringify({ sessionId: 'sess-w03-01', trainingProfile: 'systems', engine: 'gemma_local' }),
        }),
      ]);
      assert.equal(rA.status, 202);
      assert.equal(rB.status, 202);
      const dA = (await rA.json()) as { jobId: string; jobToken: string; attachedToExistingJob?: boolean };
      const dB = (await rB.json()) as { jobId: string; jobToken: string; attachedToExistingJob?: boolean };
      assert.equal(dA.jobId, dB.jobId, 'Ambas peticiones concurrentes deben adjuntarse al mismo jobId');
      assert.equal(Boolean(dA.attachedToExistingJob || dB.attachedToExistingJob), true);

      for (let i = 0; i < 40; i += 1) {
        const stRes = await fetch(`${srv.baseUrl}/api/labyrinth-transition/status/${encodeURIComponent(dA.jobId)}`, {
          headers: { Authorization: `Bearer ${dA.jobToken}` },
        });
        const st = (await stRes.json()) as { status: string };
        if (st.status === 'completed') break;
        await new Promise((r) => setTimeout(r, 40));
      }
      assert.equal(slowPuck.hits, 1, 'Single-flight debe garantizar exactamente 1 llamada a Puck');
    } finally {
      await srv.close();
      await Promise.all([slowPuck.close(), fastMiniyo.close()]);
    }
  });

  test('W04: Peticiones no autenticadas o de otra sesión reciben 403 en estado, forja y polling con 0 llamadas a modelos', async () => {
    const puckMock = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidPuckJson() }, finish_reason: 'stop' }] }));
    });
    const srv = await startTestServer({
      local_gpt_oss: puckMock.v1BaseUrl,
      local_deepseek: puckMock.v1BaseUrl,
    });

    try {
      const accA = await fetch(`${srv.baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w04-owner', profileId: 'systems' }),
      });
      const tokA = ((await accA.json()) as { worldToken: string }).worldToken;

      const fStart = await fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokA}` },
        body: JSON.stringify({ sessionId: 'sess-w04-owner', trainingProfile: 'systems', engine: 'guion_local' }),
      });
      const fData = (await fStart.json()) as { jobId: string; jobToken: string };

      const intruderState = await fetch(`${srv.baseUrl}/api/world/state?sessionId=sess-w04-owner`);
      assert.equal(intruderState.status, 403);

      const intruderForge = await fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w04-owner', trainingProfile: 'systems', engine: 'gemma_local' }),
      });
      assert.equal(intruderForge.status, 403);

      const intruderPollNoToken = await fetch(`${srv.baseUrl}/api/labyrinth-transition/status/${encodeURIComponent(fData.jobId)}`);
      assert.equal(intruderPollNoToken.status, 403);
      const intruderPollBadToken = await fetch(`${srv.baseUrl}/api/labyrinth-transition/status/${encodeURIComponent(fData.jobId)}`, {
        headers: { Authorization: 'Bearer token-invalido-0000' },
      });
      assert.equal(intruderPollBadToken.status, 403);
      const pollBody = (await intruderPollBadToken.json()) as Record<string, unknown>;
      assert.equal('result' in pollBody, false);

      const intruderReinvent = await fetch(`${srv.baseUrl}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w04-owner', trainingProfile: 'systems', engine: 'gemma_local' }),
      });
      assert.equal(intruderReinvent.status, 403);

      // Bloqueante W04 endurecido: también rechazar con 403 cuando la partida TODAVÍA NO EXISTE (0 llamadas a modelos)
      const ghostForge = await fetch(`${srv.baseUrl}/api/labyrinth-transition/forge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w04-inexistente', trainingProfile: 'systems', engine: 'gemma_local' }),
      });
      assert.equal(ghostForge.status, 403);

      const ghostReinvent = await fetch(`${srv.baseUrl}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'sess-w04-inexistente', trainingProfile: 'systems', engine: 'gemma_local' }),
      });
      assert.equal(ghostReinvent.status, 403);

      assert.equal(puckMock.hits, 0, 'Rechazo 403 debe ocurrir antes de invocar cualquier modelo');
    } finally {
      await srv.close();
      await puckMock.close();
    }
  });

  test('W05 & W06: PTY aislada WS-SSH aterriza en /subroot sin usuario admin, recibo verificado, teardown + restore limpio y aislamiento entre 2 partidas', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-w0506-'));
    const grantSecret = 'maria-v3rc-test-hmac-secret-0123456789abcdef';
    const sealSecret = 'maria-v3rc-seal-secret-0123456789abcdef';
    const allowedOrigin = 'https://camelot.t42.pro';
    const hostKey = Buffer.from('ssh-ed25519-psicodelica-w0506-hostkey', 'utf8');
    const hostFp = computeOpenSshSha256Fingerprint(hostKey);

    const slot: CamelotVmSlotConfig = {
      slotId: 'psicodelica-slot-1',
      vmId: 'psicodelica',
      host: '10.42.90.11',
      port: 22,
      user: 'angelito',
      hostKeySha256: hostFp,
    };

    const store = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret });
    const accA = store.accreditMember({ sessionId: 'sess-w05-A', branch: 'sys' });
    const accB = store.accreditMember({ sessionId: 'sess-w06-B', branch: 'data' });
    assert.equal(accA.ok, true);
    assert.equal(accB.ok, true);
    if (!accA.ok || !accB.ok) return;
    const worldA = accA.record;
    const worldB = accB.record;
    assert.notEqual(worldA.worldId, worldB.worldId);
    assert.notEqual(worldA.expedienteId, worldB.expedienteId);

    const visibleFilesA = worldA.manifest.files.map((f) => f.relativePath);
    let revokeCount = 0;
    let restoreCount = 0;
    const driver: CamelotVmLifecycleDriver = {
      driverName: 'test_w0506_driver',
      async provisionDisposableVm() {
        return { ok: true, instanceId: 'inst-w05-01' };
      },
      async materializeSubrootOnVm({ manifest }) {
        const filesSha256: Record<string, string> = {};
        for (const f of manifest.files) {
          filesSha256[f.relativePath] = f.sha256;
        }
        return {
          ok: true,
          manifestSha256: manifest.manifestSha256,
          writtenFiles: manifest.files.length,
          verifiedFiles: manifest.files.length,
          filesSha256,
        };
      },
      async installEphemeralKeyOnVm() {
        return { ok: true };
      },
      async revokeCredentialOnVm() {
        revokeCount += 1;
        return { ok: true };
      },
      async restoreVmToCleanState() {
        restoreCount += 1;
        return { ok: true };
      },
    };

    const authority = new CamelotVmLifecycleAuthority([slot], driver);
    const rsv = await authority.reserveSlot({
      vmId: 'psicodelica',
      sessionId: 'sess-w05-A',
      leaseTtlMs: 30_000,
      manifest: worldA.manifest,
    });
    assert.equal(rsv.ok, true);

    let lastClient: MockPtySubrootSshClient | null = null;
    const httpSrv = http.createServer((_req, res) => {
      res.writeHead(404);
      res.end();
    });
    const gatewayHandle = attachHardenedCamelotWsGateway(httpSrv, {
      wsPath: '/ws/camelot-ssh',
      grantSecret,
      allowedOrigins: [allowedOrigin],
      slots: [slot],
      authority,
      createSshClient: () => {
        const c = new MockPtySubrootSshClient(hostKey, visibleFilesA);
        lastClient = c;
        return c;
      },
    });

    await new Promise<void>((r) => httpSrv.listen(0, '127.0.0.1', () => r()));
    const addr = httpSrv.address();
    assert(addr && typeof addr === 'object');

    try {
      const signed = signCamelotSshGrant({
        secret: grantSecret,
        sessionId: 'sess-w05-A',
        vmId: 'psicodelica',
        slotId: slot.slotId,
        allowedUser: 'angelito',
        expedienteId: worldA.expedienteId,
        journeyRevision: worldA.journeyRevision,
        manifestSha256: worldA.manifest.manifestSha256,
        ttlSeconds: 60,
      });

      const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/camelot-ssh`, {
        headers: { Origin: allowedOrigin },
      });

      const receivedFrames: Array<Record<string, unknown>> = [];
      await new Promise<void>((resolve, reject) => {
        ws.on('open', () => {
          ws.send(JSON.stringify({ type: 'connect', grant: signed.token, cols: 80, rows: 24 }));
        });
        ws.on('message', (raw) => {
          const msg = JSON.parse(String(raw)) as Record<string, unknown>;
          receivedFrames.push(msg);
          if (msg.type === 'status' && msg.state === 'connected') {
            const ch = lastClient?.channel ?? null;
            assert.equal(ch?.writtenChunks.length ?? 0, 0, 'No se debe simular un comando cd /subroot');
            ws.send(JSON.stringify({ type: 'input', data: 'pwd\n' }));
          } else if (msg.type === 'output' && String(msg.data || '').includes('/subroot')) {
            ws.close(1000, 'test_done');
          }
        });
        ws.on('close', () => resolve());
        ws.on('error', reject);
      });

      const connectedFrame = receivedFrames.find((f) => f.type === 'status' && f.state === 'connected');
      assert.ok(connectedFrame, 'La PTY debe quedar conectada');
      assert.equal(connectedFrame.initialCwdContract, '/subroot');
      assert.equal(connectedFrame.receiptVerified, true);
      assert.equal(connectedFrame.manifestSha256, worldA.manifest.manifestSha256);
      assert.equal((lastClient as MockPtySubrootSshClient | null)?.lastConnectConfig?.username, 'angelito');

      await new Promise((r) => setTimeout(r, 80));
      assert.equal(revokeCount, 1, 'Al cerrar debe revocarse la clave efímera');
      assert.equal(restoreCount, 1, 'Al cerrar debe restaurarse la VM a estado limpio');

      const persistedB = store.getRecord('sess-w06-B');
      assert.ok(persistedB);
      assert.equal(Object.keys(persistedB.accreditedEvidences).length, 0);
      assert.notEqual(persistedB.manifest.manifestSha256, worldA.manifest.manifestSha256);
    } finally {
      await gatewayHandle.close();
      httpSrv.closeAllConnections();
      await new Promise<void>((r) => httpSrv.close(() => r()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('W07: Reentrada conserva edición/progreso; nueva jornada avanza solo bajo avance autorizado y nunca muta disco mientras hay VM activa', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-w07-'));
    const sealSecret = 'maria-v3rc-w07-seal-secret-0123456789abcdef';
    try {
      const store = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret });
      const acc1 = store.accreditMember({ sessionId: 'sess-w07-01', branch: 'sys' });
      assert.equal(acc1.ok, true);
      if (!acc1.ok) return;
      const rev1 = acc1.record.journeyRevision;
      const sha1 = acc1.record.manifest.manifestSha256;

      // Reentrada idempotente autorizada con worldToken
      const reentry = store.accreditMember({
        sessionId: 'sess-w07-01',
        branch: 'sys',
        worldToken: acc1.worldToken,
      });
      assert.equal(reentry.ok, true);
      if (!reentry.ok) return;
      assert.equal(reentry.record.journeyRevision, rev1);
      assert.equal(reentry.record.manifest.manifestSha256, sha1);

      // Marcar VM corriendo -> nueva jornada queda diferida en pendingManifest
      store.markVmRunning({
        sessionId: 'sess-w07-01',
        slotId: 'psicodelica-slot-1',
        materializedManifestSha256: sha1,
      });

      const deferred = store.sealWorldUpdate({ sessionId: 'sess-w07-01', incrementJourney: true });
      assert.equal(deferred.deferredUntilVmRestart, true, 'No mutar disco mientras VM está corriendo');
      assert.equal(deferred.record.manifest.manifestSha256, sha1, 'El manifiesto activo en VM no cambia en caliente');
      assert.ok(deferred.queuedManifest && deferred.queuedManifest.journeyRevision === rev1 + 1);

      // Al detener VM con recibo criptográfico verificado -> se promueve el nuevo manifiesto
      const baseReceipt: Omit<VmCleanupReceipt, 'receiptSha256'> = {
        schemaVersion: 't42-vm-cleanup-receipt-v1',
        worldId: acc1.record.worldId,
        slotId: 'psicodelica-slot-1',
        grantId: 'grant-w07-01',
        instanceId: 'inst-w07-01',
        sessionId: 'sess-w07-01',
        journeyRevision: rev1,
        manifestSha256: sha1,
        keyRevoked: true,
        vmRestoredClean: true,
        cleanedAt: new Date().toISOString(),
        reason: 'session_completed',
      };
      const consolidated = store.markVmStoppedAndPromotePending({
        sessionId: 'sess-w07-01',
        cleanupReceipt: {
          ...baseReceipt,
          receiptSha256: computeVmCleanupReceiptSha256(baseReceipt),
        },
      });
      assert.equal(consolidated.receiptVerified, true);
      assert.equal(consolidated.promotedPendingManifest, true);
      assert.equal(consolidated.record?.journeyRevision, rev1 + 1);
      assert.equal(consolidated.record?.manifest.manifestSha256, deferred.queuedManifest.manifestSha256);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('W08: Separación estricta de los 3 artefactos portables (cuaderno completo sin secretos, recibo verificable, entrada mínima Puck)', () => {
    const fakeSha = crypto.createHash('sha256').update('w08').digest('hex');

    const full = exportFullPortableNotebook({
      sessionId: 'sess-w08-01',
      profileId: 'systems',
      journeyRevision: 2,
      expedienteId: 'EXP-W08-01',
      manifestSha256: fakeSha,
      discoveredObservationIds: ['obs_b17_r17'],
      accreditedEvidenceIds: ['F31'],
      earnedGems: ['obs'],
      livingBook: { rewriteCount: 3, tomeEntries: [{ id: 'e1', tome: 2, location: '/subroot', action: 'cat', stanza: 'Lectura inicial' }] },
      resumableState: {
        sessionId: 'sess-w08-01',
        cwd: '/subroot',
        worldToken: 'DEBE_ELIMINARSE_POR_SEGURIDAD',
        teamJoinToken: 'DEBE_ELIMINARSE_TAMBIEN',
        sshGrant: 'NO_PERSISTIR_GRANT',
      },
    });
    const receipt = exportPortableReceipt({
      expedienteId: 'EXP-W08-01',
      profileId: 'systems',
      journeyRevision: 2,
      manifestSha256: fakeSha,
      accreditedEvidenceIds: ['F31'],
      accreditedOriginIds: ['orig_cron_0000'],
      resolvedPillarsCount: 1,
    });
    const minimalPuck = buildMinimalPuckSceneInput({
      profileId: 'systems',
      journey: 2,
      cwd: '/subroot',
      bookTitle: 'Cuaderno Sintético',
      chaptersCount: 3,
      teamName: 'Equipo Delta',
      lastAction: 'correo privado@ejemplo.test en 2026-12-27T11:00:00Z',
    });

    assert.equal(detectPortableArtifactKind(full), 'full_notebook');
    assert.equal(detectPortableArtifactKind(receipt), 'receipt');
    assert.equal(detectPortableArtifactKind(minimalPuck), 'puck_minimal_input');

    const fullStr = JSON.stringify(full);
    assert.equal(fullStr.includes('worldToken'), false);
    assert.equal(fullStr.includes('teamJoinToken'), false);
    assert.equal(fullStr.includes('sshGrant'), false);
    assert.equal(fullStr.includes('DEBE_ELIMINARSE'), false);
    const importedOk = importFullPortableNotebook(JSON.stringify(full));
    assert.equal(importedOk.ok, true);

    const importedReceipt = importFullPortableNotebook(JSON.stringify(receipt));
    assert.equal(importedReceipt.ok, false);
    const importedMinimal = importFullPortableNotebook(JSON.stringify(minimalPuck));
    assert.equal(importedMinimal.ok, false);

    const minStr = JSON.stringify(minimalPuck);
    assert.equal(minStr.includes('privado@ejemplo.test'), false);
    assert.equal(minStr.includes('2026-12-27T11:00:00Z'), false);
  });

  test('U01: Higiene de UI y privacidad local (sin copy heredado de tríada/3 motores, Mariane en standby, sin bearer tokens en localStorage)', () => {
    const overlaySrc = fs.readFileSync(path.resolve('src/components/LabyrinthTransitionOverlay.tsx'), 'utf8');
    const foxPanelSrc = fs.readFileSync(path.resolve('src/components/FoxGuidePanel.tsx'), 'utf8');
    const introSrc = fs.readFileSync(path.resolve('src/components/IntroScreen.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

    assert.equal(overlaySrc.includes('Tríada local Excalibur'), false, 'Sin copy heredado Tríada local Excalibur');
    assert.equal(overlaySrc.includes('Reintentar 3 motores'), false, 'Sin copy heredado Reintentar 3 motores');
    assert.equal(overlaySrc.includes("'standby'"), true, 'Overlay soporta estado honesto standby para Mariane');
    assert.equal(overlaySrc.includes('En espera (bajo consulta)'), true);

    assert.equal(foxPanelSrc.includes('Tríada activa Excalibur'), false);
    assert.equal(foxPanelSrc.includes('Recrear todo (3 motores)'), false);
    assert.equal(introSrc.includes('Tomo II · Tríada Excalibur'), false);

    assert.equal(/localStorage\.setItem\([^)]*(worldToken|teamJoinToken|sshGrant|jobToken)/i.test(appSrc), false);
    assert.equal(appSrc.includes("mariane: 'standby'"), true);
    assert.equal(appSrc.includes('reusedSealedWorld'), true);
  });

  test('R02: FOX RAG (atlas/observatorio) + AlaWise + Anecdotario HR de Mariane con aislamiento de roles y sin fuga a Miniyo ni HTTP', async () => {
    const secret = 'PLAYER_SECRET_NEVER_SENT_TO_RAGS_2026';
    const alawiseText = 'SYNTHETIC ALAWISE EXCERPT FOR PUCK AND MARIANE ONLY';
    const alawiseRequests: Array<Record<string, unknown>> = [];
    const validHit = {
      chunkId: 'fixture:001',
      sourceId: 'fixture-src',
      editionId: 'fixture-ed',
      language: 'en',
      locator: 'cap. 1',
      text: alawiseText,
      textSha256: crypto.createHash('sha256').update(alawiseText, 'utf8').digest('hex'),
      source: {
        editionKind: 'alawise',
        contextOnly: false,
        title: 'Fixture Book',
        author: 'Fixture Author',
        edition: 'Fixture Ed.',
      },
    };
    const alawiseClient = new AlaWiseRagClient({ token: 'a'.repeat(64), corpusVersion: 'v1-test' }, true, async (_u, init) => {
      const reqBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      alawiseRequests.push(reqBody);
      return new Response(
        JSON.stringify({
          schemaVersion: '1.0',
          corpusVersion: 'v1-test',
          profileVersion: 'p1',
          hits: [
            validHit,
            { ...validHit, chunkId: 'original-blocked', source: { ...validHit.source, editionKind: 'original' } },
            { ...validHit, chunkId: 'context-only-blocked', source: { ...validHit.source, contextOnly: true } },
          ],
        }),
        { status: 200 },
      );
    });

    const foxRequests: Array<Record<string, unknown>> = [];
    const foxTextPuck = 'SYNTHETIC FOX ATLAS ONLY';
    const foxTextMariane = 'SYNTHETIC FOX DOCUMENT ONLY';
    const foxClient = new FoxRagClient('b'.repeat(64), true, async (url, init) => {
      assert.equal(url, 'http://127.0.0.1:8790/api/v1/labyrinth/rag');
      const input = JSON.parse(String(init?.body)) as { profile: string; purpose: string };
      foxRequests.push(input);
      const isPuck = input.purpose === 'puck_narrative';
      const collection = isPuck ? 'atlas' : 'observatorio';
      const text = isPuck ? foxTextPuck : foxTextMariane;
      const hits = [
        {
          id: isPuck ? 'CRIT-001' : 'a'.repeat(64),
          title: 'Fixture',
          text,
          textSha256: crypto.createHash('sha256').update(text).digest('hex'),
          recordSha256: 'c'.repeat(64),
          collection,
          status: isPuck ? 'fictional_training_concept' : 'syndicated_document_not_local_incident',
          source: 'https://example.org/reference',
          publisher: 'Test',
          rights: 'Fixture',
          rightsEvidence: null,
          date: '',
        },
      ];
      const contextJson = JSON.stringify(hits);
      return new Response(
        JSON.stringify({
          schemaVersion: 'fox-labyrinth-rag-v1',
          profile: input.profile,
          purpose: input.purpose,
          collection,
          snapshotGeneratedAt: isPuck ? null : '2026-12-30T14:30:00Z',
          taxonomySha256: 'd'.repeat(64),
          contextJson,
          contextSha256: crypto.createHash('sha256').update(contextJson).digest('hex'),
        }),
      );
    });

    const puck = await startMockLlm((_p, _i, res) =>
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidPuckJson() }, finish_reason: 'stop' }] })),
    );
    const miniyo = await startMockLlm((_p, _i, res) =>
      res.end(JSON.stringify({ choices: [{ message: { content: buildValidMiniyoJson() }, finish_reason: 'stop' }] })),
    );
    const mariane = await startMockLlm((p, _i, res) => {
      const payload = JSON.stringify(p);
      const content = payload.includes('Filtro HR formativo')
        ? {
            anecdote: 'Imagina dos relojes que no coinciden.',
            interpretationA: 'Una referencia puede estar desfasada.',
            interpretationB: 'El retraso puede venir del proceso.',
            uncertainty: 'No sabemos qué referencia es válida.',
            question: '¿Qué podríamos comparar primero?',
          }
        : { message: 'Coteja los registros.', unknowns: ['Falta cotejo'] };
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }] }));
    });

    const srv = await startTestServer(
      { local_gpt_oss: puck.v1BaseUrl, local_deepseek: miniyo.v1BaseUrl, local_gemma: mariane.v1BaseUrl },
      alawiseClient,
      foxClient,
    );
    try {
      const body = {
        sessionId: 'sess-fox-anecdote-001',
        trainingProfile: 'monitor',
        engine: 'gemma_local',
        generateImage: false,
        playerNote: secret,
      };
      const post = (endpoint: string, b: object, token?: string) =>
        fetch(srv.baseUrl + endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
          body: JSON.stringify(b),
        });

      const accRes = await post('/api/world/accredit', { sessionId: body.sessionId, profileId: body.trainingProfile });
      assert.equal(accRes.status, 201);
      const { worldToken } = (await accRes.json()) as { worldToken: string };

      const forged = await post('/api/reinvent-scene-v3', body, worldToken);
      assert.equal(forged.status, 200);
      const result = (await forged.json()) as any;
      assert.equal(result.ragStats.alawise.status, 'retrieved');
      assert.equal(result.ragStats.alawise.fragments, 1);
      assert.equal(result.ragStats.fox.status, 'retrieved');
      assert.deepEqual(foxRequests, [{ profile: 'monitor', purpose: 'puck_narrative' }]);
      assert.ok(JSON.stringify(puck.receivedPayloads).includes(foxTextPuck));
      assert.ok(!JSON.stringify(puck.receivedPayloads).includes(foxTextMariane));
      assert.ok(!JSON.stringify(miniyo.receivedPayloads).includes(foxTextPuck));
      assert.ok(!JSON.stringify(result).includes(foxTextPuck));
      assert.ok(JSON.stringify(puck.receivedPayloads).includes(alawiseText));
      assert.ok(!JSON.stringify(puck.receivedPayloads).includes('original-blocked'));
      assert.ok(!JSON.stringify(puck.receivedPayloads).includes('context-only-blocked'));

      const consulted = await post('/api/world/mariane-consult', { sessionId: body.sessionId, question: secret }, worldToken);
      assert.equal(consulted.status, 200);
      const answer = (await consulted.json()) as any;
      assert.equal(answer.alawiseRag.status, 'retrieved');
      assert.equal(answer.foxRag.status, 'retrieved');
      assert.ok(JSON.stringify(mariane.receivedPayloads).includes(foxTextMariane));
      assert.ok(!JSON.stringify(mariane.receivedPayloads).includes(foxTextPuck));
      assert.ok(!JSON.stringify(answer).includes(foxTextMariane));
      assert.deepEqual(foxRequests, [
        { profile: 'monitor', purpose: 'puck_narrative' },
        { profile: 'monitor', purpose: 'mariane_analysis' },
      ]);
      assert.ok(!JSON.stringify(foxRequests).includes(secret));
      assert.ok(JSON.stringify(mariane.receivedPayloads).includes(alawiseText));
      assert.ok(!JSON.stringify(answer).includes(alawiseText));
      assert.deepEqual(
        alawiseRequests.map((x) => x.purpose),
        ['puck_narrative', 'mariane_analysis'],
      );

      assert.equal((await post('/api/world/mariane-consult', { sessionId: body.sessionId, question: secret })).status, 403);
      assert.equal(alawiseRequests.length, 2);
      assert.equal(foxRequests.length, 2);

      const extra = await post('/api/phase2/mariane-step', { anecdoteOnly: true, branch: 'monitor', query: secret });
      assert.equal(extra.status, 400);
      assert.equal(mariane.hits, 1);

      const hr = await post('/api/phase2/mariane-step', { anecdoteOnly: true, branch: 'monitor' });
      assert.equal(hr.status, 200);
      const anecdote = (await hr.json()) as any;
      assert.equal(anecdote.ok, true);
      assert.equal(anecdote.classification, 'analogia_formativa_no_probatoria');
      assert.equal(anecdote.sources.alawise.chunkId, 'fixture:001');
      assert.equal(anecdote.sources.fox.id, 'a'.repeat(64));
      assert.ok(!JSON.stringify(anecdote).includes(alawiseText));
      assert.ok(!JSON.stringify(anecdote).includes(foxTextMariane));
      assert.ok(JSON.stringify(mariane.receivedPayloads.at(-1)).includes(alawiseText));
      assert.ok(JSON.stringify(mariane.receivedPayloads.at(-1)).includes(foxTextMariane));
      assert.ok(!JSON.stringify(mariane.receivedPayloads.at(-1)).includes(secret));
      assert.equal(foxRequests.length, 3);
      assert.equal(alawiseRequests.length, 3);
      assert.deepEqual(foxRequests.at(-1), { profile: 'monitor', purpose: 'mariane_analysis' });
    } finally {
      await srv.close();
      await Promise.all([puck.close(), miniyo.close(), mariane.close()]);
    }
  });
});
