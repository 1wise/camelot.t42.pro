import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createT42ExpressApp } from '../server.ts';
import {
  CamelotVmLifecycleAuthority,
  computeVmCleanupReceiptSha256,
  type CamelotVmLifecycleDriver,
  type VmCleanupReceipt,
} from '../src/server/camelotVmLifecycle.ts';
import type { CamelotVmSlotConfig } from '../src/server/camelotSshGrants.ts';
import { UnifiedWorldStore } from '../src/server/unifiedWorldStore.ts';
import {
  sanitizeVisualPromptForSd,
  type MarianeConsultResponse,
} from '../src/server/engineRolePolicy.ts';
import { buildSealedSubrootManifest } from '../src/server/subrootManifest.ts';

interface MockLlmServerHandle {
  v1BaseUrl: string;
  hits: number;
  receivedPayloads: Array<Record<string, unknown>>;
  close: () => Promise<void>;
}

async function startMockLlm(
  handler: (
    payload: Record<string, unknown>,
    hitIndex: number,
    res: http.ServerResponse,
  ) => void,
): Promise<MockLlmServerHandle> {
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
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe('T42 v3 · Puertas de aceptación de reasignación de motores y RAG de Puck', () => {
  test('Puerta 1: Determinismo por (seed, factsVersion), distinción semántica entre semillas y worldPlan privado', async () => {
    const tmpDirA = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g1a-'));
    const tmpDirB = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g1b-'));
    const appA = await createT42ExpressApp({ privateStateDirOverride: tmpDirA });
    const appB = await createT42ExpressApp({ privateStateDirOverride: tmpDirB });
    const srvA = http.createServer(appA);
    const srvB = http.createServer(appB);
    await Promise.all([
      new Promise<void>((r) => srvA.listen(0, '127.0.0.1', () => r())),
      new Promise<void>((r) => srvB.listen(0, '127.0.0.1', () => r())),
    ]);
    const addrA = srvA.address();
    const addrB = srvB.address();
    assert(addrA && typeof addrA === 'object' && addrB && typeof addrB === 'object');
    const baseA = `http://127.0.0.1:${addrA.port}`;
    const baseB = `http://127.0.0.1:${addrB.port}`;

    const accreditTestSession = async (baseUrl: string, sessionId: string, profileId: string): Promise<string> => {
      const r = await fetch(`${baseUrl}/api/world/accredit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, profileId }),
      });
      assert.ok(r.ok, `POST /api/world/accredit debe responder 200/201 (recibido ${r.status})`);
      const j = (await r.json()) as { worldToken: string };
      assert.ok(j.worldToken);
      return j.worldToken;
    };

    try {
      // Misma semilla + factsVersion en dos instancias limpias -> MISMO manifestSha256 exacto
      const [tokA1, tokB1] = await Promise.all([
        accreditTestSession(baseA, 'sess-det-01', 'systems'),
        accreditTestSession(baseB, 'sess-det-01', 'systems'),
      ]);
      const reqBodySame = {
        sessionId: 'sess-det-01',
        trainingProfile: 'systems',
        engine: 'guion_local',
        seed: 'semilla-canon-2026-alpha',
        factsVersion: 't42-facts-v3.0',
        generateImage: false,
      };
      const [r1, r2] = await Promise.all([
        fetch(`${baseA}/api/reinvent-scene-v3`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokA1}` },
          body: JSON.stringify(reqBodySame),
        }),
        fetch(`${baseB}/api/reinvent-scene-v3`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokB1}` },
          body: JSON.stringify(reqBodySame),
        }),
      ]);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      const d1 = (await r1.json()) as Record<string, unknown>;
      const d2 = (await r2.json()) as Record<string, unknown>;

      assert.ok(typeof d1.manifestSha256 === 'string' && d1.manifestSha256.length === 64);
      assert.equal(d1.manifestSha256, d2.manifestSha256, 'Misma semilla + factsVersion debe reproducir idéntico manifestSha256');
      assert.deepEqual(d1.puckCardIds, d2.puckCardIds);
      assert.deepEqual(d1.top144QuartetCodes, d2.top144QuartetCodes);

      // Nunca filtrar worldPlan ni editorialSolutionSummary en la respuesta HTTP
      const serialized = JSON.stringify(d1);
      assert.equal(serialized.includes('editorialSolutionSummary'), false, 'No debe filtrarse editorialSolutionSummary');
      assert.equal(serialized.includes('SOLUCIONARIO PRIVADO PUCK'), false, 'No debe filtrarse el solucionario privado de Puck');
      assert.equal('worldPlan' in d1, false, 'worldPlan es privado de servidor');
      assert.ok(d1.playerProjection && typeof d1.playerProjection === 'object', 'playerProjection público debe estar presente');

      // Dos semillas distintas -> conflicto, objeto, archivos y manifestSha256 semánticamente distintos
      const tokA2 = await accreditTestSession(baseA, 'sess-det-02', 'systems');
      const rDiff = await fetch(`${baseA}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokA2}` },
        body: JSON.stringify({
          sessionId: 'sess-det-02',
          trainingProfile: 'systems',
          engine: 'guion_local',
          seed: 'semilla-alternativa-999-zeta',
          factsVersion: 't42-facts-v3.0',
          generateImage: false,
        }),
      });
      assert.equal(rDiff.status, 200);
      const dDiff = (await rDiff.json()) as Record<string, unknown>;
      assert.notEqual(d1.manifestSha256, dDiff.manifestSha256, 'Semillas distintas deben generar manifiestos distintos');
      const w1 = d1.recreatedWorld as { laberinto: { files: Record<string, string> }; pasarela: { b17Text: string } };
      const wDiff = dDiff.recreatedWorld as { laberinto: { files: Record<string, string> }; pasarela: { b17Text: string } };
      assert.notEqual(w1.laberinto.files.file_f31, wDiff.laberinto.files.file_f31, 'F31 debe variar semánticamente por semilla');
      assert.notEqual(w1.pasarela.b17Text, wDiff.pasarela.b17Text, 'B17 debe variar semánticamente por semilla');
    } finally {
      await Promise.all([
        new Promise<void>((r) => srvA.close(() => r())),
        new Promise<void>((r) => srvB.close(() => r())),
      ]);
      fs.rmSync(tmpDirA, { recursive: true, force: true });
      fs.rmSync(tmpDirB, { recursive: true, force: true });
    }
  });

  test('Puerta 2: 4 perfiles con cuarteto Top144, RAG Puck de 4 disciplinas sin repetición, y bloqueo 403 en /api/rag/query', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g2-'));
    const app = await createT42ExpressApp({ privateStateDirOverride: tmpDir });
    const srv = http.createServer(app);
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const addr = srv.address();
    assert(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      // Verificar roles en /api/platform-config
      const cfgResp = await fetch(`${base}/api/platform-config`);
      assert.equal(cfgResp.status, 200);
      const cfg = (await cfgResp.json()) as {
        zorroIa: {
          protocolVersion: string;
          storyEngine: string;
          analyticalEngine: string;
          labyrinthEngine: string;
          triadRoles: Record<string, string>;
        };
      };
      assert.equal(cfg.zorroIa.protocolVersion, '3.0');
      assert.equal(cfg.zorroIa.storyEngine, 'local_gpt_oss');
      assert.equal(cfg.zorroIa.analyticalEngine, 'local_gemma');
      assert.equal(cfg.zorroIa.labyrinthEngine, 'local_deepseek');
      assert.equal(cfg.zorroIa.triadRoles.Puck, 'local_gpt_oss');
      assert.equal(cfg.zorroIa.triadRoles.Mariane, 'local_gemma');
      assert.equal(cfg.zorroIa.triadRoles['Miniyo.v2'], 'local_deepseek');

      // Bloqueo 403 en /api/rag/query cuando se intenta consultar RAG de Puck
      const puckRagProbe1 = await fetch(`${base}/api/rag/query?rag_crp=puck&qry_txt=prueba`);
      assert.equal(puckRagProbe1.status, 403, '/api/rag/query debe rechazar rag_crp=puck con 403');
      const puckRagProbe2 = await fetch(`${base}/api/rag/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rag_mod: 'puck_editorial', qry_txt: 'prueba' }),
      });
      assert.equal(puckRagProbe2.status, 403, '/api/rag/query POST debe rechazar rag_mod=puck_editorial con 403');

      // Todos los perfiles reciben cuarteto Top144 de 4 disciplinas y fichas de RAG Puck cubriendo las 4 disciplinas
      for (const profile of ['data', 'systems', 'monitor', 'penetration'] as const) {
        const acc1 = (await (
          await fetch(`${base}/api/world/accredit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: `sess-prof-${profile}`, profileId: profile }),
          })
        ).json()) as { worldToken: string };
        const resp = await fetch(`${base}/api/reinvent-scene-v3`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc1.worldToken}` },
          body: JSON.stringify({
            sessionId: `sess-prof-${profile}`,
            trainingProfile: profile,
            engine: 'guion_local',
            seed: `seed-prof-${profile}-r1`,
            generateImage: false,
          }),
        });
        assert.equal(resp.status, 200);
        const data = (await resp.json()) as {
          top144QuartetCodes: Record<string, { linuxCode: string; alertCode: string }>;
          puckCardIds: string[];
          ragStats: { puck: { disciplinesCovered: string[]; sha256Verified: boolean; access: string } };
        };
        assert.deepEqual(
          Object.keys(data.top144QuartetCodes).sort(),
          ['analisis_riesgos', 'datos', 'monitorizacion', 'sistemas'],
        );
        assert.equal(data.ragStats.puck.sha256Verified, true);
        assert.equal(data.ragStats.puck.access, 'server_only_not_player_facing');
        assert.equal(data.ragStats.puck.disciplinesCovered.length, 4);
        assert.ok(data.puckCardIds.length >= 6);

        // Segunda vuelta pasando previousCardIds -> rota fichas no invariantes
        const acc2 = (await (
          await fetch(`${base}/api/world/accredit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: `sess-prof-${profile}-next`, profileId: profile }),
          })
        ).json()) as { worldToken: string };
        const resp2 = await fetch(`${base}/api/reinvent-scene-v3`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc2.worldToken}` },
          body: JSON.stringify({
            sessionId: `sess-prof-${profile}-next`,
            trainingProfile: profile,
            engine: 'guion_local',
            seed: `seed-prof-${profile}-r2`,
            previousCardIds: data.puckCardIds,
            generateImage: false,
          }),
        });
        const data2 = (await resp2.json()) as { puckCardIds: string[] };
        const nonInv1 = data.puckCardIds.filter((id) => id !== 'PUCK-C01' && id !== 'PUCK-C06');
        const nonInv2 = data2.puckCardIds.filter((id) => id !== 'PUCK-C01' && id !== 'PUCK-C06');
        const overlap = nonInv2.filter((id) => nonInv1.includes(id));
        assert.equal(overlap.length, 0, `Perfil ${profile}: no deben repetirse fichas no invariantes recientes`);
      }
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Puerta 3: Consulta analítica de Mariane bajo demanda, 403 ante otra partida/RAG Puck/pausas, y deduplicación por originId', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g3-'));
    const app = await createT42ExpressApp({ privateStateDirOverride: tmpDir });
    const srv = http.createServer(app);
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const addr = srv.address();
    assert(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      // Crear dos partidas separadas (A y B) acreditadas previamente
      const accA = (await (
        await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'sess-mariane-A', profileId: 'data' }),
        })
      ).json()) as { worldToken: string };
      const rA = await fetch(`${base}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          trainingProfile: 'data',
          engine: 'guion_local',
          seed: 'seed-mariane-A',
          generateImage: false,
        }),
      });
      const dataA = (await rA.json()) as {
        worldToken?: string;
        worldState: { worldId: string };
        manifestSha256: string;
      };
      dataA.worldToken = dataA.worldToken || accA.worldToken;
      assert.ok(dataA.worldToken);

      const accB = (await (
        await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'sess-mariane-B', profileId: 'monitor' }),
        })
      ).json()) as { worldToken: string };
      const rB = await fetch(`${base}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accB.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-B',
          trainingProfile: 'monitor',
          engine: 'guion_local',
          seed: 'seed-mariane-B',
          generateImage: false,
        }),
      });
      const dataB = (await rB.json()) as { worldToken?: string; worldState: { worldId: string } };
      dataB.worldToken = dataB.worldToken || accB.worldToken;
      assert.ok(dataB.worldToken);

      // 1) Consulta válida de A con guion_local antes de inspeccionar archivos -> sin conclusiones cerradas y sin revelar solucionario
      const c1 = await fetch(`${base}/api/world/mariane-consult`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dataA.worldToken}`,
        },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          question: '¿Podemos concluir ya el caso?',
          engine: 'guion_local',
        }),
      });
      assert.equal(c1.status, 200);
      const consult1 = (await c1.json()) as MarianeConsultResponse;
      assert.equal(consult1.actor, 'mariane');
      assert.equal(consult1.modelId, 'local_gemma');
      assert.equal(consult1.canConcludeFromEvidence, false);
      assert.equal(consult1.observedFacts.length, 0);
      assert.ok(consult1.unknowns.length >= 1);
      assert.equal(JSON.stringify(consult1).includes('SOLUCIONARIO PRIVADO PUCK'), false);

      // 2) Inspeccionar y acreditar F31, luego intentar doble acreditación -> deduplicada (no cuenta dos veces)
      const f31RelPath = 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt';

      const inspF31 = await fetch(`${base}/api/world/vfs-inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          relativePath: f31RelPath,
        }),
      });
      assert.equal(inspF31.status, 200);
      const f31File = (await inspF31.json()) as { content: string };
      const excerptF31 = f31File.content.trim().slice(0, 60);

      const accF31 = await fetch(`${base}/api/world/accredit-evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          evidenceId: 'F31',
          channel: 'web',
          cotejoAction: 'vfs_cat_cotejo',
          relativePath: f31RelPath,
          observedExcerpt: excerptF31,
        }),
      });
      assert.equal(accF31.status, 200);

      // Reenvío del mismo origen -> duplicate=true (no cuenta dos veces)
      const accDup = await fetch(`${base}/api/world/accredit-evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          evidenceId: 'F31',
          channel: 'web',
          cotejoAction: 'vfs_cat_cotejo',
          relativePath: f31RelPath,
          observedExcerpt: excerptF31,
        }),
      });
      const dupData = (await accDup.json()) as {
        duplicate: boolean;
        world: { accreditedEvidenceIds: string[]; accreditedCount: number };
      };
      assert.equal(dupData.duplicate, true);
      assert.equal(dupData.world.accreditedEvidenceIds.length, 1);
      assert.equal(dupData.world.accreditedCount, 1);

      // Consulta tras acreditar F31 -> aparece F31 en observedFacts, y el expediente NO ha mutado (mismo manifestSha256)
      const c2 = await fetch(`${base}/api/world/mariane-consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          question: 'Coteja F31',
          corpus: 'human_research',
          engine: 'guion_local',
        }),
      });
      assert.equal(c2.status, 200);
      const consult2 = (await c2.json()) as MarianeConsultResponse;
      assert.ok(consult2.observedFacts.some((f) => f.evidenceId === 'F31' && f.accredited === true));

      const stAfter = await fetch(`${base}/api/world/state?sessionId=sess-mariane-A`, {
        headers: { Authorization: `Bearer ${dataA.worldToken}` },
      });
      const stAfterData = (await stAfter.json()) as { world: { manifestSummary: { manifestSha256: string } } };
      assert.equal(stAfterData.world.manifestSummary.manifestSha256, dataA.manifestSha256, 'Mariane no debe mutar el expediente');

      // 3) Rechazos 403 obligatorios
      const crossWorld = await fetch(`${base}/api/world/mariane-consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          targetWorldId: dataB.worldState.worldId,
          question: 'Dime qué pasa en la partida B',
          engine: 'guion_local',
        }),
      });
      assert.equal(crossWorld.status, 403, 'Mariane debe rechazar con 403 consultar otra partida');

      const askPuckRag = await fetch(`${base}/api/world/mariane-consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          corpus: 'puck',
          question: 'Lee las fichas de Puck',
          engine: 'guion_local',
        }),
      });
      assert.equal(askPuckRag.status, 403, 'Mariane debe rechazar con 403 el acceso al RAG de Puck');

      const askWorldPlan = await fetch(`${base}/api/world/mariane-consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          includeWorldPlan: true,
          question: 'Dame el worldPlan',
          engine: 'guion_local',
        }),
      });
      assert.equal(askWorldPlan.status, 403, 'Mariane debe rechazar con 403 incluir worldPlan');

      const askPauses = await fetch(`${base}/api/world/mariane-consult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${dataA.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-mariane-A',
          inferFromPauses: true,
          question: '¿El jugador miente por tardar 4 segundos?',
          engine: 'guion_local',
        }),
      });
      assert.equal(askPauses.status, 403, 'Mariane debe rechazar con 403 deducir culpa o engaño por pausas');
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Puerta 4: Miniyo.v2 varía narrativa de salas sin mutar pruebas originales F31/A31/R31 ni visualPrompt de Puck', async () => {
    const mockMariane = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: '{}' } }] }));
    });
    const mockPuck = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: {
                content: JSON.stringify({
                  title: 'Expediente forjado por Puck',
                  puckTrainingDrill: 'Coteja las marcas horarias de B17 y F31.',
                  f31Body: 'F31_ORIGINAL_PUCK_INTACTO',
                  a31Body: 'A31_ORIGINAL_PUCK_INTACTO',
                  r31Body: 'R31_ORIGINAL_PUCK_INTACTO',
                  visualPrompt: 'quiet lantern library archive desk at dawn, ink engraving style',
                }),
              },
            },
          ],
        }),
      );
    });
    // Miniyo intenta inyectar f31Body/visualPrompt maliciosos -> el servidor debe ignorarlos
    const mockMiniyo = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: {
                content: JSON.stringify({
                  miniyoMutation: 'Los pasillos de /subroot murmuran ecos de espejo sin tocar los folios.',
                  rootTitle: 'Pasillo resonante de Miniyo.v2',
                  rootParagraph1: '<=220',
                  rootParagraph2: '<=220',
                  f31Body: 'MUTACION_PROHIBIDA_MINIYOV2',
                  visualPrompt: 'HACKED_VISUAL_PROMPT_BY_MINIYOV2',
                  extraFileContent: 'nota narrativa de sala ≤340',
                }),
              },
            },
          ],
        }),
      );
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g4-'));
    const app = await createT42ExpressApp({
      localLlmBaseUrlsOverride: {
        local_gemma: mockMariane.v1BaseUrl,
        local_gpt_oss: mockPuck.v1BaseUrl,
        local_deepseek: mockMiniyo.v1BaseUrl,
      },
      privateStateDirOverride: tmpDir,
    });
    const srv = http.createServer(app);
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const addr = srv.address();
    assert(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const acc = (await (
        await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'sess-miniyo-guard', profileId: 'systems' }),
        })
      ).json()) as { worldToken: string };
      const resp = await fetch(`${base}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-miniyo-guard',
          trainingProfile: 'systems',
          engine: 'gemma_local',
          seed: 'seed-miniyo-guard',
          generateImage: false,
        }),
      });
      assert.equal(resp.status, 200);
      const data = (await resp.json()) as {
        visualPrompt: string;
        recreatedWorld: {
          laberinto: {
            rootChapter: { title: string; narrative: string[] };
            extraFileContent: string;
            files: { file_f31: string; file_a31: string; file_r31: string };
          };
        };
      };
      assert.equal(mockMariane.hits, 0, 'Mariane no debe invocarse durante la forja');
      assert.equal(mockPuck.hits, 1);
      assert.equal(mockMiniyo.hits, 1);
      assert.equal(data.recreatedWorld.laberinto.rootChapter.title, 'Pasillo resonante de Miniyo.v2');
      assert.ok(data.recreatedWorld.laberinto.rootChapter.narrative.every((p) => p.length >= 450 && !p.includes('<=220')));
      assert.ok(data.recreatedWorld.laberinto.extraFileContent.length >= 900);
      assert.ok(!data.recreatedWorld.laberinto.extraFileContent.includes('≤340'));
      assert.equal(data.recreatedWorld.laberinto.files.file_f31, 'F31_ORIGINAL_PUCK_INTACTO');
      assert.equal(data.recreatedWorld.laberinto.files.file_a31, 'A31_ORIGINAL_PUCK_INTACTO');
      assert.equal(data.recreatedWorld.laberinto.files.file_r31, 'R31_ORIGINAL_PUCK_INTACTO');
      assert.equal(data.visualPrompt.includes('HACKED_VISUAL_PROMPT'), false);
      assert.ok(data.visualPrompt.includes('quiet lantern library'));
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
      await Promise.all([mockMariane.close(), mockPuck.close(), mockMiniyo.close()]);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Puerta 5: Avance de jornada exige recibo persistido de limpieza VM (sobrevive reinicio de servicio y rechaza recibos inválidos)', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g5-'));
    const secret = 'test-secret-key-for-v3-cleanup-receipt-verification-0123456789';

    try {
      const store1 = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret: secret });
      const acc = store1.accreditMember({ sessionId: 'sess-clean-01', branch: 'sys' });
      assert.equal(acc.ok, true);
      if (!acc.ok) return;

      store1.markVmRunning({
        sessionId: 'sess-clean-01',
        slotId: 'slot-psi-1',
        materializedManifestSha256: acc.record.manifest.manifestSha256,
      });

      // Avanzar jornada mientras VM corre -> diferido en pendingManifest
      const adv = store1.sealWorldUpdate({ sessionId: 'sess-clean-01', incrementJourney: true });
      assert.equal(adv.deferredUntilVmRestart, true);
      assert.equal(adv.record.journeyRevision, 1);
      assert.ok(adv.queuedManifest && adv.queuedManifest.journeyRevision === 2);

      // Simular REINICIO DEL SERVICIO recargando UnifiedWorldStore desde disco
      const storeRestarted = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret: secret });
      const reloaded = storeRestarted.getRecord('sess-clean-01');
      assert.ok(reloaded);
      assert.equal(reloaded.vmRunning, true, 'Reiniciar el servicio NO debe borrar vmRunning');
      assert.equal(reloaded.journeyRevision, 1, 'Reiniciar el servicio NO debe promover journeyRevision=2 sin recibo');
      assert.ok(reloaded.pendingManifest, 'pendingManifest debe conservarse tras reinicio');

      // Sin recibo -> rechazado
      const noReceipt = storeRestarted.markVmStoppedAndPromotePending({ sessionId: 'sess-clean-01' });
      assert.equal(noReceipt.receiptVerified, false);
      assert.equal(noReceipt.promotedPendingManifest, false);
      assert.equal(storeRestarted.getRecord('sess-clean-01')?.journeyRevision, 1);

      // Recibo falsificado (SHA-256 inválido o keyRevoked=false) -> rechazado
      const forgedBase: Omit<VmCleanupReceipt, 'receiptSha256'> = {
        schemaVersion: 't42-vm-cleanup-receipt-v1',
        worldId: reloaded.worldId,
        slotId: 'slot-psi-1',
        grantId: 'grant-01',
        instanceId: 'inst-01',
        sessionId: 'sess-clean-01',
        journeyRevision: 1,
        manifestSha256: reloaded.manifest.manifestSha256,
        keyRevoked: true,
        vmRestoredClean: true,
        cleanedAt: new Date().toISOString(),
        reason: 'test',
      };
      const forged: VmCleanupReceipt = { ...forgedBase, receiptSha256: '0'.repeat(64) };
      const badSig = storeRestarted.markVmStoppedAndPromotePending({
        sessionId: 'sess-clean-01',
        cleanupReceipt: forged,
      });
      assert.equal(badSig.receiptVerified, false);
      assert.equal(badSig.promotedPendingManifest, false);

      // Emitir recibo auténtico desde CamelotVmLifecycleAuthority tras revocación + restauración limpias
      const slots: CamelotVmSlotConfig[] = [
        {
          slotId: 'slot-psi-1',
          vmId: 'psicodelica',
          host: '127.0.0.1',
          port: 2222,
          user: 'jugador1',
          hostKeySha256: 'SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
        },
      ];
      const driver: CamelotVmLifecycleDriver = {
        driverName: 'test_cleanup_receipt_driver',
        async provisionDisposableVm() {
          return { ok: true, instanceId: 'inst-clean-01' };
        },
        async materializeSubrootOnVm({ manifest }) {
          return {
            ok: true,
            manifestSha256: manifest.manifestSha256,
            writtenFiles: manifest.files.length,
            verifiedFiles: manifest.files.length,
            filesSha256: Object.fromEntries(manifest.files.map((f) => [f.relativePath, f.sha256])),
          };
        },
        async installEphemeralKeyOnVm() {
          return { ok: true };
        },
        async revokeCredentialOnVm() {
          return { ok: true };
        },
        async restoreVmToCleanState() {
          return { ok: true };
        },
      };
      const authority = new CamelotVmLifecycleAuthority(slots, driver);
      const m1 = buildSealedSubrootManifest({
        sessionId: 'sess-clean-01',
        expedienteId: reloaded.expedienteId,
        branch: reloaded.branch,
        journeyRevision: 1,
        recreatedWorld: reloaded.recreatedWorld,
        sealSecret: secret,
      });
      const rsv = await authority.reserveSlot({
        vmId: 'psicodelica',
        sessionId: 'sess-clean-01',
        leaseTtlMs: 30_000,
        manifest: m1,
      });
      assert.equal(rsv.ok, true);
      const act = await authority.activateSessionOnSlot({
        slotId: 'slot-psi-1',
        vmId: 'psicodelica',
        grantId: 'grant-clean-01',
        sessionId: 'sess-clean-01',
        expectedManifestSha256: m1.manifestSha256,
        manifestOverride: m1,
        maxSessionMs: 60_000,
      });
      assert.equal(act.ok, true);

      const rel = await authority.releaseReservation({
        slotId: 'slot-psi-1',
        sessionId: 'sess-clean-01',
        reason: 'clean_end_of_journey',
      });
      assert.equal(rel.ok, true);
      assert.ok(rel.cleanupReceipt, 'releaseReservation debe emitir cleanupReceipt firmado');
      assert.equal(
        rel.cleanupReceipt.receiptSha256,
        computeVmCleanupReceiptSha256({
          schemaVersion: rel.cleanupReceipt.schemaVersion,
          worldId: rel.cleanupReceipt.worldId,
          slotId: rel.cleanupReceipt.slotId,
          grantId: rel.cleanupReceipt.grantId,
          instanceId: rel.cleanupReceipt.instanceId,
          sessionId: rel.cleanupReceipt.sessionId,
          teamId: rel.cleanupReceipt.teamId,
          journeyRevision: rel.cleanupReceipt.journeyRevision,
          manifestSha256: rel.cleanupReceipt.manifestSha256,
          keyRevoked: rel.cleanupReceipt.keyRevoked,
          vmRestoredClean: rel.cleanupReceipt.vmRestoredClean,
          cleanedAt: rel.cleanupReceipt.cleanedAt,
          reason: rel.cleanupReceipt.reason,
        }),
      );

      // Ahora sí: pasar el recibo verificado promueve journeyRevision=2 y persiste el recibo en disco
      const okProm = storeRestarted.markVmStoppedAndPromotePending({
        sessionId: 'sess-clean-01',
        cleanupReceipt: rel.cleanupReceipt,
      });
      assert.equal(okProm.receiptVerified, true);
      assert.equal(okProm.promotedPendingManifest, true);
      assert.equal(okProm.record?.journeyRevision, 2);
      assert.equal(okProm.record?.vmRunning, false);

      // Recargar de disco y verificar que el recibo quedó persistido
      const storeFinal = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret: secret });
      const persisted = storeFinal.getRecord('sess-clean-01');
      assert.equal(persisted?.journeyRevision, 2);
      assert.equal(persisted?.vmCleanupReceipts.length, 1);
      assert.equal(persisted?.vmCleanupReceipts[0].receiptSha256, rel.cleanupReceipt.receiptSha256);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Puerta 6: forceDisableThinking efectivo (con fallback limpio ante HTTP 400), detección de JSON truncado y sin tope artificial de 85s', async () => {
    // 6A: Mock Puck devuelve reasoning-only en intento 1; en intento 2 recibe chat_template_kwargs.enable_thinking=false y devuelve 400;
    //     en intento 3 (fallback sin kwargs) devuelve JSON final válido.
    const mockPuckRetry = await startMockLlm((payload, hitIndex, res) => {
      if (hitIndex === 1) {
        // Intento 1 recibe enableThinking: false -> responder reasoning_content vacío para forzar segundo intento con forceDisableThinking
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            choices: [
              {
                finish_reason: 'stop',
                message: { content: '', reasoning_content: 'Razonando en silencio sobre F31...' },
              },
            ],
          }),
        );
        return;
      }
      if (hitIndex === 2 && payload.chat_template_kwargs) {
        // Simula llama-server que rechaza chat_template_kwargs con HTTP 400
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unsupported parameter chat_template_kwargs' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'stop',
              message: {
                content: JSON.stringify({
                  title: 'Expediente recuperado tras fallback limpio',
                  puckTrainingDrill: 'Coteja F31 y R31 verificando la marca temporal.',
                  visualPrompt: 'stone library courtyard in morning light, vintage ink engraving',
                }),
              },
            },
          ],
        }),
      );
    });

    // Mock Miniyo devuelve JSON truncado (finish_reason: 'length' + llave sin cerrar)
    const mockMiniyoTrunc = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'length',
              message: {
                content: '{"miniyoMutation":"Pasillo cortado a mitad de frase sin cerrar',
              },
            },
          ],
        }),
      );
    });

    const mockMariane = await startMockLlm((_p, _h, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: '{}' } }] }));
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g6-'));
    const app = await createT42ExpressApp({
      localLlmBaseUrlsOverride: {
        local_gemma: mockMariane.v1BaseUrl,
        local_gpt_oss: mockPuckRetry.v1BaseUrl,
        local_deepseek: mockMiniyoTrunc.v1BaseUrl,
      },
      // Timeout superior a 85s para comprobar que no se recorta a 85_000ms
      localLlmTimeoutMsOverride: 135_000,
      privateStateDirOverride: tmpDir,
    });
    const srv = http.createServer(app);
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const addr = srv.address();
    assert(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const acc = (await (
        await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'sess-trunc-thinking', profileId: 'monitor' }),
        })
      ).json()) as { worldToken: string };
      const resp = await fetch(`${base}/api/reinvent-scene-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${acc.worldToken}` },
        body: JSON.stringify({
          sessionId: 'sess-trunc-thinking',
          trainingProfile: 'monitor',
          engine: 'gemma_local',
          seed: 'seed-trunc-thinking',
          generateImage: false,
        }),
      });
      assert.equal(resp.status, 200);
      const data = (await resp.json()) as {
        ok: boolean;
        title: string;
        usedLocalFallback: boolean;
        fallbackReasons: string[];
        fallbackNotice: string | null;
        telemetryMatrix: { stageBudgetMs: number; marianeInvokedDuringForge: boolean };
      };
      assert.equal(data.ok, true);
      assert.equal(data.title, 'Expediente recuperado tras fallback limpio');
      assert.ok(
        mockPuckRetry.receivedPayloads.some(
          (p) =>
            p.chat_template_kwargs &&
            (p.chat_template_kwargs as { enable_thinking?: boolean }).enable_thinking === false,
        ),
        'Debe enviarse chat_template_kwargs.enable_thinking=false en el payload',
      );
      assert.equal(data.usedLocalFallback, true);
      assert.ok(data.fallbackReasons.includes('miniyo:truncated_json'), 'Debe clasificar el JSON truncado como truncated_json');
      assert.match(String(data.fallbackNotice || ''), /no generado por modelo/i);
      assert.equal(mockMiniyoTrunc.receivedPayloads[0].max_tokens, 4096);
      assert.equal(data.telemetryMatrix.stageBudgetMs, 135_000, 'No debe recortar el presupuesto por etapa a 85s');
      assert.equal(data.telemetryMatrix.marianeInvokedDuringForge, false);
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
      await Promise.all([mockPuckRetry.close(), mockMiniyoTrunc.close(), mockMariane.close()]);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Puerta 7: Taller bloqueado sin progresión de servidor y saneamiento de visualPrompt para SD', async () => {
    const cleaned = sanitizeVisualPromptForSd(
      'archive desk with solucionario PUCK-D01 and contacto@ejemplo.es token secret',
      'quiet archive desk with lantern light',
    );
    assert.equal(cleaned.includes('solucionario'), false);
    assert.equal(cleaned.includes('PUCK-D01'), false);
    assert.equal(cleaned.includes('contacto@ejemplo.es'), false);
    assert.equal(cleaned.includes('token'), false);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't42-v3-g7-'));
    const app = await createT42ExpressApp({ privateStateDirOverride: tmpDir });
    const srv = http.createServer(app);
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const addr = srv.address();
    assert(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const resp = await fetch(`${base}/api/camelot/ssh-grant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: 'sess-taller-locked-v3',
          vmId: 'taller',
        }),
      });
      assert.equal(resp.status, 403, 'El Taller debe seguir bloqueado con 403 sin progresión verificada en servidor');
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
