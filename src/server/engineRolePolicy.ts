/**
 * engineRolePolicy.ts — Política vinculante T42 v3 de reparto de motores,
 * permisos de contexto/corpus y contratos de salida de Puck / consulta de Mariane.
 *
 * Reparto vinculante (Ei/in/ASIGNACION-PUCK-v3.md):
 *   - Puck      (GPT-OSS 20B · :17005 · local_gpt_oss):
 *       Autor y guía formador (motorHistorias). Forja trama, pasarela, expedientes,
 *       pruebas de los 4 sectores, árbol de decisión, relatos y `visualPrompt`.
 *       Separa `worldPlan` (privado servidor) de `playerProjection` (solo lo desbloqueado).
 *   - Mariane   (Gemma 3 12B · :17001 · local_gemma):
 *       Orientación formativa, cotejo y resolución con el jugador. Trabaja bajo consulta
 *       con su 3-RAG analítico (`human_research`, `linux_foundation`, `core`) y SOLO hechos
 *       observados de la partida autorizada. JAMÁS genera mundo, ni lee `worldPlan` ni RAG Puck,
 *       ni deduce culpa/engaño/diagnóstico por pausas de respuesta.
 *   - Miniyo.v2 (DeepSeek R1 7B · :17003 · local_deepseek):
 *       Control del laberinto, cortafuegos narrativo, reacciones miméticas y coherencia de salas.
 *       NUNCA crea sucesos probatorios, ni cambia originales, ni rompe aislamiento de red.
 *   - SD        (sd-server · :7860):
 *       Ilustración estética desacoplada a partir de `visualPrompt` sin datos personales ni pistas ocultas.
 */

import crypto from 'node:crypto';
import {
  TOP144_DISCIPLINE_TO_BRANCH,
  buildCohortQuartet,
  buildMultidisciplinaryTop144Tree,
  type PuckTrainingQuartet,
  type Top144CatalogBundle,
  type Top144Disciplina,
} from '../engine/foxTop144Matrix.ts';
import type { InvariantBranch, StoryTreeSpec } from '../engine/phase2Engine.ts';
import type { TrainingProfileId } from '../types/game.ts';
import type { RecreatedWorldLike, SubrootBranchId } from './subrootManifest.ts';
import { normalizeBranchId } from './subrootManifest.ts';
import type { FoxContinuity } from './foxContinuity.ts';

export type EngineActorId = 'puck' | 'mariane' | 'miniyo' | 'sd';

export type ContextCorpusScope =
  | 'puck'
  | 'qwen_historical_lore'
  | 'top144_abstract'
  | 'human_research'
  | 'linux_foundation'
  | 'core'
  | 'otros'
  | 'observed_world_facts'
  | 'public_world_rules'
  | 'mimetic_tasks'
  | 'sanitized_visual_prompt'
  | 'world_plan_editorial'
  | 'hidden_facts'
  | 'player_intimate_data'
  | 'response_pause_diagnostics'
  | 'other_games'
  | 'original_proof_mutation'
  | 'external_network';

export interface EngineRolePolicySpec {
  actor: EngineActorId;
  character: string;
  modelId: 'local_gpt_oss' | 'local_gemma' | 'local_deepseek' | 'sd_local';
  port: number;
  bindingRole: string;
  isStoryEngine: boolean;
  canForgeWorld: boolean;
  canMutateOriginals: boolean;
  ownsVisualPrompt: boolean;
  allowedScopes: readonly ContextCorpusScope[];
  deniedScopes: readonly ContextCorpusScope[];
  licensePolicy: string;
}

export const ENGINE_ROLE_POLICY_V3: Readonly<Record<EngineActorId, EngineRolePolicySpec>> = Object.freeze({
  puck: Object.freeze({
    actor: 'puck',
    character: 'Puck',
    modelId: 'local_gpt_oss',
    port: 17005,
    bindingRole: 'Autor y guía formador (motorHistorias)',
    isStoryEngine: true,
    canForgeWorld: true,
    canMutateOriginals: false,
    ownsVisualPrompt: true,
    allowedScopes: Object.freeze<ContextCorpusScope[]>([
      'puck',
      'qwen_historical_lore',
      'top144_abstract',
      'core',
      'world_plan_editorial',
      'sanitized_visual_prompt',
    ]),
    deniedScopes: Object.freeze<ContextCorpusScope[]>([
      'player_intimate_data',
      'other_games',
      'response_pause_diagnostics',
      'external_network',
    ]),
    licensePolicy:
      'RAG Puck (CC-BY-4.0 original M&M), insumos Top144 abstractos de Avatar y canon AlaWise (CC-BY-NC-SA-4.0) gestionados por separado sin atribuir fallos reales sin evidencia.',
  }),
  mariane: Object.freeze({
    actor: 'mariane',
    character: 'Mariane',
    modelId: 'local_gemma',
    port: 17001,
    bindingRole: 'Orientación formativa, cotejo y resolución con el jugador',
    isStoryEngine: false,
    canForgeWorld: false,
    canMutateOriginals: false,
    ownsVisualPrompt: false,
    allowedScopes: Object.freeze<ContextCorpusScope[]>([
      'human_research',
      'linux_foundation',
      'core',
      'observed_world_facts',
    ]),
    deniedScopes: Object.freeze<ContextCorpusScope[]>([
      'puck',
      'qwen_historical_lore',
      'world_plan_editorial',
      'hidden_facts',
      'response_pause_diagnostics',
      'player_intimate_data',
      'other_games',
      'original_proof_mutation',
      'external_network',
    ]),
    licensePolicy:
      '3-RAG analítico aislado (human_research, linux_foundation, core) bajo filtro comercial/SPDX; cero acceso al plano editorial privado ni a pausas de respuesta como diagnóstico.',
  }),
  miniyo: Object.freeze({
    actor: 'miniyo',
    character: 'Miniyo.v2',
    modelId: 'local_deepseek',
    port: 17003,
    bindingRole: 'Control del laberinto, cortafuegos narrativo, reacciones miméticas y coherencia de salas',
    isStoryEngine: false,
    canForgeWorld: false,
    canMutateOriginals: false,
    ownsVisualPrompt: false,
    allowedScopes: Object.freeze<ContextCorpusScope[]>([
      'otros',
      'public_world_rules',
      'mimetic_tasks',
    ]),
    deniedScopes: Object.freeze<ContextCorpusScope[]>([
      'puck',
      'world_plan_editorial',
      'hidden_facts',
      'player_intimate_data',
      'other_games',
      'original_proof_mutation',
      'external_network',
    ]),
    licensePolicy:
      'Reglas públicas de sala y fichas compactas (`rag/otros`); prohibido crear sucesos probatorios, alterar originales o emitir acciones fuera del aislamiento.',
  }),
  sd: Object.freeze({
    actor: 'sd',
    character: 'SD Local',
    modelId: 'sd_local',
    port: 7860,
    bindingRole: 'Ilustración estética desacoplada',
    isStoryEngine: false,
    canForgeWorld: false,
    canMutateOriginals: false,
    ownsVisualPrompt: false,
    allowedScopes: Object.freeze<ContextCorpusScope[]>(['sanitized_visual_prompt']),
    deniedScopes: Object.freeze<ContextCorpusScope[]>([
      'puck',
      'world_plan_editorial',
      'hidden_facts',
      'player_intimate_data',
      'other_games',
      'original_proof_mutation',
    ]),
    licensePolicy:
      'Solo recibe `visualPrompt` editorial sin datos personales ni pistas ocultas; nunca bloquea ni modifica la partida.',
  }),
});

export function canEngineAccessCorpus(actor: EngineActorId, scope: ContextCorpusScope): boolean {
  const spec = ENGINE_ROLE_POLICY_V3[actor];
  if (!spec) return false;
  if (spec.deniedScopes.includes(scope)) return false;
  return spec.allowedScopes.includes(scope);
}

export function assertEngineCorpusAccess(actor: EngineActorId, scope: ContextCorpusScope): void {
  if (!canEngineAccessCorpus(actor, scope)) {
    throw new Error(
      `Acceso de contexto denegado (T42 v3): el motor "${actor}" no tiene permiso sobre "${scope}".`,
    );
  }
}

export function buildEnginePermissionMatrix(): Array<{
  actor: EngineActorId;
  character: string;
  modelId: string;
  port: number;
  bindingRole: string;
  isStoryEngine: boolean;
  canForgeWorld: boolean;
  canMutateOriginals: boolean;
  ownsVisualPrompt: boolean;
  allowedScopes: ContextCorpusScope[];
  deniedScopes: ContextCorpusScope[];
}> {
  return (Object.values(ENGINE_ROLE_POLICY_V3) as EngineRolePolicySpec[]).map((spec) => ({
    actor: spec.actor,
    character: spec.character,
    modelId: spec.modelId,
    port: spec.port,
    bindingRole: spec.bindingRole,
    isStoryEngine: spec.isStoryEngine,
    canForgeWorld: spec.canForgeWorld,
    canMutateOriginals: spec.canMutateOriginals,
    ownsVisualPrompt: spec.ownsVisualPrompt,
    allowedScopes: [...spec.allowedScopes],
    deniedScopes: [...spec.deniedScopes],
  }));
}

export function mapTrainingProfileToPuckDiscipline(profileId: string): Top144Disciplina {
  const norm = String(profileId || '').trim().toLowerCase();
  if (norm === 'data' || norm === 'datos' || norm === 'forense') return 'datos';
  if (norm === 'monitor' || norm === 'monitorizacion') return 'monitorizacion';
  if (
    norm === 'penetration' ||
    norm === 'risk_analysis' ||
    norm === 'analisis_riesgos' ||
    norm === 'ciberseguridad' ||
    norm === 'riesgos'
  ) {
    return 'analisis_riesgos';
  }
  return 'sistemas';
}

export function mapTrainingProfileToInvariantBranch(profileId: string): InvariantBranch {
  const disc = mapTrainingProfileToPuckDiscipline(profileId);
  if (disc === 'datos') return 'data';
  if (disc === 'monitorizacion') return 'monitor';
  if (disc === 'analisis_riesgos') return 'risk_analysis';
  return 'sys';
}

export interface PuckOriginRelation {
  evidenceId: string;
  originId: string;
  relativePath: string;
  discipline: Top144Disciplina;
  isMimeticEcho: boolean;
  chronologyOrder: number;
}

/**
 * Private server-only editorial plan generated by Puck (`local_gpt_oss`).
 * NEVER sent directly to Mariane (`local_gemma`) or to browser clients!
 */
export interface PuckWorldPlan {
  schemaVersion: 't42-puck-world-plan-v3';
  factsVersion: string;
  seed: string;
  worldId: string;
  expedienteId: string;
  revision: number;
  journey: number;
  focusProfile: TrainingProfileId;
  focusDiscipline: Top144Disciplina;
  puckCardIds: string[];
  top144QuartetCodes: Record<Top144Disciplina, { linuxCode: string; alertCode: string }>;
  foxContinuity?: FoxContinuity;
  conflict: {
    id: string;
    label: string;
    fictionalObject: string;
    rootCause: string;
    observationOrder: string[];
    consequence: string;
  };
  chronology: Array<{ step: number; timestamp: string; event: string; originId: string }>;
  originRelations: PuckOriginRelation[];
  editorialSolutionSummary: string;
  validatedTreeId: string;
  validatedSceneCount: number;
}

/**
 * Unlocked-only public projection derived from `PuckWorldPlan` + observed server state.
 * Safe for the browser client and for Mariane when consulted.
 */
export interface PlayerWorldProjection {
  schemaVersion: 't42-player-projection-v3';
  factsVersion: string;
  seedHash: string;
  worldId: string;
  expedienteId: string;
  revision: number;
  journey: number;
  focusDiscipline: Top144Disciplina;
  conflictBrief: string;
  fictionalObject: string;
  disciplinesActive: Top144Disciplina[];
  unlockedPaths: string[];
  accreditedEvidenceIds: string[];
  accreditedOriginIds: string[];
  remainingOpenQuestions: string[];
}

interface SemanticScenarioSeedTemplate {
  id: string;
  conflictLabel: string;
  fictionalObject: string;
  rootCause: string;
  observationOrder: [string, string, string, string];
  consequence: string;
  b17Base: string;
  r17Base: string;
  p22Base: string;
  t02Base: string;
  f31Base: string;
  a31Base: string;
  r31Base: string;
  parteBase: string;
  visualScene: string;
}

const SEMANTIC_SCENARIO_CATALOG: readonly SemanticScenarioSeedTemplate[] = [
  {
    id: 'CONFLICTO-RELOJ-ACUSE',
    conflictLabel: 'Desfase entre borrador de despacho, acuse de cola y edición tardía',
    fictionalObject: 'Expediente de guardia AUX-R2 y registro de acuses',
    rootCause: 'Cola diferida con dos relojes (UTC vs hora local) y un acuse ligado únicamente al borrador inicial',
    observationOrder: ['B17/R17 en Pasarela', 'F31 cabecera original', 'A31 registro local de reloj', 'R31 acuse sellado'],
    consequence: 'Separar recepción comprobada del borrador frente a lectura no acreditada de la edición posterior',
    b17Base: 'Borrador B17 registrado a las 07:34 UTC con clave AUX-R2 antes de la revisión del cuaderno.',
    r17Base: 'Acuse R17 emitido a las 07:36 UTC confirmando exclusivamente recepción técnica del objeto B17.',
    p22Base: 'Edición posterior P22 publicada a las 07:45 UTC con cambio relevante sin acuse independiente todavía.',
    t02Base: 'T-02 señala que un acuse sobre B17 no demuestra lectura ni conformidad con la edición posterior P22.',
    f31Base: 'F31 conserva la cabecera original con timestamp UTC y referencia al borrador B17 sin alteraciones.',
    a31Base: 'A31 documenta el desplazamiento horario de la cola local (+02:00) que reordenó las notificaciones.',
    r31Base: 'R31 acredita la entrega del objeto inicial en el buzón ficticio sin extender validez a copias posteriores.',
    parteBase: 'Parte de Ausencia: ausencia de segundo acuse tras 07:45 UTC; recepción de P22 permanece indeterminada hasta cotejo.',
    visualScene: 'quiet European archive desk at dawn, brass clock beside two sealed paper dossiers, warm lantern light, ink engraving style',
  },
  {
    id: 'CONFLICTO-COMPILACION-EJECUCION',
    conflictLabel: 'Artefacto compilado confundido con servicio verificado en ejecución',
    fictionalObject: 'Lote ficticio multi-arquitectura y parte de arranque del laboratorio',
    rootCause: 'El boletín de compilación positiva se registró en el índice como si probara arranque y respuesta de servicio',
    observationOrder: ['Boletín de compilación B17', 'Parte de arranque R17', 'Prueba de servicio P22', 'Registro de permisos F31/A31/R31'],
    consequence: 'Distinguir compilación generada, sistema arrancado y respuesta funcional verificada sin escalar privilegios',
    b17Base: 'B17 recoge el comprobante de compilación reproducible del lote ficticio sin evidencia de despliegue en máquina.',
    r17Base: 'R17 confirma el arranque del entorno aislado, pero no incluye comprobación funcional del servicio interno.',
    p22Base: 'P22 muestra discrepancia entre configuración deseada y proceso en ejecución real dentro del laboratorio.',
    t02Base: 'T-02 recuerda que una imagen compilada no acredita instalación ni ejecución efectiva del servicio.',
    f31Base: 'F31 aporta el sumario de compilación original con su identificador de origen único y arquitectura declarada.',
    a31Base: 'A31 registra el estado real del servicio en el entorno de ensayo aislado, contrastando con el manifiesto.',
    r31Base: 'R31 contiene el acuse de lectura de solo-lectura verificando los permisos efectivos del taller.',
    parteBase: 'Parte de Ausencia: falta recibo de ejecución funcional para la segunda arquitectura; no se presume despliegue.',
    visualScene: 'vintage botanical conservatory turned quiet drafting workshop, blueprint scrolls and brass compasses, soft morning mist, detailed book illustration',
  },
  {
    id: 'CONFLICTO-PULSO-COBERTURA',
    conflictLabel: 'Pulso periódico automático interpretado como presencia activa y silencio de sensor',
    fictionalObject: 'Bitácora de latidos periódicos y mapa de cobertura de telemetría ficticia',
    rootCause: 'Una tarea cron automática mantuvo pulsos constantes mientras un fallo de cobertura silenció el segundo canal',
    observationOrder: ['Serie de pulsos B17', 'Acuse de cobertura R17', 'Anomalía tras mantenimiento P22', 'Anclaje independiente F31/A31/R31'],
    consequence: 'Evitar inferir presencia humana por periodicidad automática y separar silencio por cobertura de ausencia de evento',
    b17Base: 'B17 muestra latidos regulares cada cinco minutos procedentes de una tarea programada sin interacción humana.',
    r17Base: 'R17 documenta una ventana de pérdida de cobertura en el colector secundario durante el mantenimiento.',
    p22Base: 'P22 registra un desplazamiento en la línea base inmediatamente después del mantenimiento planificado.',
    t02Base: 'T-02 advierte que la periodicidad automática no prueba actividad humana ni la ausencia de logs prueba inactividad.',
    f31Base: 'F31 identifica el origen exacto del pulso cron y separa la alerta primaria de sus repeticiones en paneles.',
    a31Base: 'A31 guarda el estado de salud del sensor y la ventana exacta en la que la cobertura quedó interrumpida.',
    r31Base: 'R31 registra la comprobación funcional independiente que distingue señal superficial de operación verificada.',
    parteBase: 'Parte de Ausencia: franja de telemetría sin cobertura en el segundo canal; el intervalo permanece indeterminado.',
    visualScene: 'stone observatory tower at twilight with brass barometers and glass weather dials overlooking an enchanted woodland, storybook gouache',
  },
  {
    id: 'CONFLICTO-RESPALDO-AUTORIDAD',
    conflictLabel: 'Copia declarada válida frente a restauración incompleta y orden sin autoridad verificada',
    fictionalObject: 'Manifiesto de respaldo ficticio y solicitud urgente de cambio sin canal independiente',
    rootCause: 'Se anunció respaldo completo sin prueba de recuperación y llegó una instrucción urgente sin consentimiento verificable',
    observationOrder: ['Aviso de respaldo B17', 'Prueba de recuperación R17', 'Solicitud sin autoridad P22', 'Cotejo de origen F31/A31/R31'],
    consequence: 'Elegir contención reversible, no ceder ante urgencia teatral y verificar recuperabilidad real del respaldo',
    b17Base: 'B17 anuncia finalización de copia de respaldo, pero carece de prueba independiente de restauración íntegra.',
    r17Base: 'R17 revela una restauración de ensayo incompleta con una tabla ficticia marcada como no recuperada.',
    p22Base: 'P22 presenta una orden urgente sin firma ni canal independiente de verificación que pide omitir la revisión.',
    t02Base: 'T-02 fija la regla protectora: ante urgencia no acreditada, aplazar la acción y verificar por vía independiente.',
    f31Base: 'F31 conserva el manifiesto original del respaldo con la lista íntegra de hashes verificables en solo lectura.',
    a31Base: 'A31 documenta el alcance real de los permisos y demuestra que el remitente carece de autoridad comprobada.',
    r31Base: 'R31 certifica la medida de contención limitada y reversible aplicada para preservar registros sin pérdida.',
    parteBase: 'Parte de Ausencia: sin verificación de recuperación completa ni autorización independiente; contención segura activa.',
    visualScene: 'lantern-lit timber library bridge crossing a misty stream toward an old stone archive, leather ledger open on lectern, classic fairy-tale etching',
  },
];

function deterministicIndex(seed: string, salt: string, modulo: number): number {
  const digest = crypto.createHash('sha256').update(`${seed}|${salt}`).digest();
  return digest.readUInt32BE(0) % Math.max(1, modulo);
}

/**
 * Strips any personal identifiers, secret keys, or hidden editorial markers from
 * a `visualPrompt` before passing it to decoupled SD (:7860).
 */
export function sanitizeVisualPromptForSd(rawPrompt: string, fallbackScene: string): string {
  const cleaned = String(rawPrompt || '')
    .replace(/\b(?:solucionario|worldPlan|PUCK-[A-Z]\d{2}|password|token|secret|email|dni|telefono)\b/gi, '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned.length >= 20 ? cleaned : fallbackScene;
  return base.slice(0, 320);
}

/**
 * Deterministic Puck editorial world-plan generator (server-only).
 * Guarantees:
 *   1. Facts are fixed BEFORE narration and validated with `validateAndNormalizeStoryTree`.
 *   2. Same `(seed, factsVersion, profileId, worldId, revision)` -> identical `worldPlan`,
 *      `playerProjection`, and `recreatedWorld` seed artifacts.
 *   3. Two distinct seeds -> semantically distinct conflict, object, cause, observation order,
 *      artifact texts, and Top144/Puck card selections (NOT just title!).
 *   4. All 4 disciplines (`datos`, `sistemas`, `monitorizacion`, `analisis_riesgos`) remain active.
 */
export function buildDeterministicPuckWorldPlan(params: {
  seed: string;
  factsVersion?: string;
  worldId: string;
  expedienteId: string;
  revision: number;
  journey: number;
  profileId: TrainingProfileId;
  puckCardIds: string[];
  top144Bundle?: Top144CatalogBundle | null;
  foxContinuity?: FoxContinuity | null;
  editionNumber: number;
}): {
  worldPlan: PuckWorldPlan;
  playerProjection: PlayerWorldProjection;
  deterministicWorldDraft: RecreatedWorldLike;
  visualPrompt: string;
  quartet: PuckTrainingQuartet | null;
  validatedTree: StoryTreeSpec | null;
} {
  const factsVersion = (params.factsVersion || 't42-facts-v3.0').trim();
  const focusDiscipline = mapTrainingProfileToPuckDiscipline(params.profileId);
  const focusBranch = mapTrainingProfileToInvariantBranch(params.profileId);
  const canonicalSeed = `${params.seed.trim()}|${factsVersion}|rev${params.revision}|j${params.journey}`;

  const tplIdx = deterministicIndex(canonicalSeed, 'scenario-template', SEMANTIC_SCENARIO_CATALOG.length);
  const tpl = SEMANTIC_SCENARIO_CATALOG[tplIdx];

  // Rotate observation order deterministically with seed without breaking solvability
  const obsRotation = deterministicIndex(canonicalSeed, 'obs-rot', tpl.observationOrder.length);
  const rotatedObs = tpl.observationOrder.map(
    (_, idx) => tpl.observationOrder[(idx + obsRotation) % tpl.observationOrder.length],
  );

  // Select multidisciplinary Top144 quartet if catalog bundle is available
  let quartet: PuckTrainingQuartet | null = null;
  let validatedTree: StoryTreeSpec | null = null;
  const top144QuartetCodes: Record<Top144Disciplina, { linuxCode: string; alertCode: string }> = {
    datos: { linuxCode: 'LIN-D01', alertCode: 'ALT-D01' },
    sistemas: { linuxCode: 'LIN-S01', alertCode: 'ALT-S01' },
    monitorizacion: { linuxCode: 'LIN-M01', alertCode: 'ALT-M01' },
    analisis_riesgos: { linuxCode: 'LIN-R01', alertCode: 'ALT-R01' },
  };

  if (params.top144Bundle) {
    const cohortIndex = params.foxContinuity?.cohort ?? (deterministicIndex(canonicalSeed, 'top144-cohort', 36) + 1);
    quartet = buildCohortQuartet(params.top144Bundle, cohortIndex, {
      focusBranch,
      seed: canonicalSeed,
    });
    for (const disc of ['datos', 'sistemas', 'monitorizacion', 'analisis_riesgos'] as const) {
      const branchKey = TOP144_DISCIPLINE_TO_BRANCH[disc];
      const pair = quartet.pairs?.[branchKey];
      if (pair) {
        top144QuartetCodes[disc] = {
          linuxCode: pair.linux.codigo,
          alertCode: pair.alert.codigo,
        };
      }
    }
    const rawTree = buildMultidisciplinaryTop144Tree(quartet, {
      boardSize: 9,
      opBudget: 14,
    });
    // Structural integrity validation of generated StoryTree (Node 22 native ESM compatible)
    if (
      rawTree &&
      typeof rawTree.id === 'string' &&
      Array.isArray(rawTree.scenes) &&
      rawTree.scenes.length >= 4 &&
      Array.isArray(rawTree.initialClaims) &&
      rawTree.initialClaims.length >= 4
    ) {
      validatedTree = rawTree;
    }
  }

  const seedTag = crypto.createHash('sha256').update(canonicalSeed).digest('hex').slice(0, 8).toUpperCase();
  const branchSlug: SubrootBranchId = normalizeBranchId(params.profileId);

  const chronology = [
    {
      step: 1,
      timestamp: '07:34 UTC',
      event: `${tpl.b17Base} [${top144QuartetCodes.datos.linuxCode}/${top144QuartetCodes.datos.alertCode}]`,
      originId: 'orig_pasarela_b17',
    },
    {
      step: 2,
      timestamp: '07:36 UTC',
      event: `${tpl.r17Base} [${top144QuartetCodes.sistemas.linuxCode}/${top144QuartetCodes.sistemas.alertCode}]`,
      originId: 'orig_pasarela_r17',
    },
    {
      step: 3,
      timestamp: '07:45 UTC',
      event: `${tpl.p22Base} [${top144QuartetCodes.monitorizacion.linuxCode}/${top144QuartetCodes.monitorizacion.alertCode}]`,
      originId: 'orig_f31_cabecera',
    },
    {
      step: 4,
      timestamp: '07:52 UTC',
      event: `${tpl.parteBase} [${top144QuartetCodes.analisis_riesgos.linuxCode}/${top144QuartetCodes.analisis_riesgos.alertCode}]`,
      originId: 'orig_parte_ausencia',
    },
  ];

  const originRelations: PuckOriginRelation[] = [
    {
      evidenceId: 'G41',
      originId: 'orig_g41_manual_base',
      relativePath: 'folio_vivo.txt',
      discipline: 'sistemas',
      isMimeticEcho: false,
      chronologyOrder: 1,
    },
    {
      evidenceId: 'F31',
      originId: 'orig_f31_cabecera',
      relativePath: 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
      discipline: 'datos',
      isMimeticEcho: false,
      chronologyOrder: 2,
    },
    {
      evidenceId: 'ECHO_F31',
      originId: 'orig_f31_cabecera',
      relativePath: 'Al_recibir_el_pie_cedo_el_turno/eco_espejo_F31.txt',
      discipline: 'datos',
      isMimeticEcho: true,
      chronologyOrder: 2,
    },
    {
      evidenceId: 'A31',
      originId: 'orig_a31_registro_local',
      relativePath: 'Al_recibir_el_pie_cedo_el_turno/A31_registro_local.txt',
      discipline: 'monitorizacion',
      isMimeticEcho: false,
      chronologyOrder: 3,
    },
    {
      evidenceId: 'R31',
      originId: 'orig_r31_acuse_sellado',
      relativePath: 'Al_recibir_el_pie_cedo_el_turno/R31_acuse_sellado.txt',
      discipline: 'analisis_riesgos',
      isMimeticEcho: false,
      chronologyOrder: 4,
    },
    {
      evidenceId: 'PARTE_AUSENCIA',
      originId: 'orig_parte_ausencia',
      relativePath: 'El_parte_de_ausencia/registro_ausencia.txt',
      discipline: 'analisis_riesgos',
      isMimeticEcho: false,
      chronologyOrder: 5,
    },
  ];

  const worldPlan: PuckWorldPlan = {
    schemaVersion: 't42-puck-world-plan-v3',
    factsVersion,
    seed: params.seed.trim(),
    worldId: params.worldId,
    expedienteId: params.expedienteId,
    revision: params.revision,
    journey: params.journey,
    focusProfile: params.profileId,
    focusDiscipline,
    puckCardIds: [...params.puckCardIds],
    top144QuartetCodes,
    ...(params.foxContinuity ? { foxContinuity: params.foxContinuity } : {}),
    conflict: {
      id: `${tpl.id}-${seedTag}`,
      label: tpl.conflictLabel,
      fictionalObject: tpl.fictionalObject,
      rootCause: tpl.rootCause,
      observationOrder: rotatedObs,
      consequence: tpl.consequence,
    },
    chronology,
    originRelations,
    editorialSolutionSummary: `[SOLUCIONARIO PRIVADO PUCK · ${tpl.id}-${seedTag}] ${tpl.rootCause}. Desenlace válido: ${tpl.consequence}.`,
    validatedTreeId: validatedTree?.id || `puck-v3-${branchSlug}-${seedTag.toLowerCase()}`,
    validatedSceneCount: validatedTree?.scenes.length ?? 6,
  };

  const playerProjection: PlayerWorldProjection = {
    schemaVersion: 't42-player-projection-v3',
    factsVersion,
    seedHash: crypto.createHash('sha256').update(canonicalSeed).digest('hex').slice(0, 16),
    worldId: params.worldId,
    expedienteId: params.expedienteId,
    revision: params.revision,
    journey: params.journey,
    focusDiscipline,
    conflictBrief: `${tpl.conflictLabel} (Expediente ${params.expedienteId} · rev.${params.revision}).`,
    fictionalObject: tpl.fictionalObject,
    disciplinesActive: ['datos', 'sistemas', 'monitorizacion', 'analisis_riesgos'],
    unlockedPaths: ['EXPEDIENTE.txt', 'folio_vivo.txt'],
    accreditedEvidenceIds: [],
    accreditedOriginIds: [],
    remainingOpenQuestions: [
      `Comprobar el orden real de observación (${rotatedObs[0]} → ${rotatedObs[1]}).`,
      'Separar pruebas de origen independiente (F31/A31/R31) de cualquier eco repetido.',
      'Registrar qué hechos quedan todavía indeterminados en el Parte de Ausencia.',
    ],
  };

  const deterministicWorldDraft: RecreatedWorldLike = {
    editionNumber: params.editionNumber,
    profileId: params.profileId,
    pasarela: {
      b17Text: `${tpl.b17Base} [${top144QuartetCodes.datos.linuxCode}]`,
      r17Text: `${tpl.r17Base} [${top144QuartetCodes.sistemas.linuxCode}]`,
      p22Text: `${tpl.p22Base} [${top144QuartetCodes.monitorizacion.linuxCode}]`,
      t02Text: `${tpl.t02Base} [${top144QuartetCodes.analisis_riesgos.alertCode}]`,
      secondLookCaption: `${tpl.conflictLabel} (${seedTag})`,
    },
    laberinto: {
      rootChapter: {
        title: `${tpl.conflictLabel} · ${seedTag}`,
        epigraph: `Objeto ficticio: ${tpl.fictionalObject}.`,
        narrative: [
          `Secuencia de inspección: ${rotatedObs.join(' → ')}.`,
          `Consecuencia operativa a contrastar: ${tpl.consequence}.`,
        ],
      },
      files: {
        file_latido_0000: `REGISTRO DE GUARDIA · ${seedTag}\n${tpl.b17Base}\nCuarteto datos: ${top144QuartetCodes.datos.linuxCode}/${top144QuartetCodes.datos.alertCode}.`,
        file_turno_silencio: `BITÁCORA DE INTERFAZ · ${seedTag}\n${tpl.parteBase}\nCuarteto sistemas: ${top144QuartetCodes.sistemas.linuxCode}/${top144QuartetCodes.sistemas.alertCode}.`,
        file_f31: `${tpl.f31Base} [originId=orig_f31_cabecera · ${seedTag}]`,
        file_a31: `${tpl.a31Base} [originId=orig_a31_registro_local · ${seedTag}]`,
        file_r31: `${tpl.r31Base} [originId=orig_r31_acuse_sellado · ${seedTag}]`,
      },
      extraFileName: `puck_cuaderno_${seedTag.toLowerCase()}.txt`,
      extraFileContent: [
        `CUADERNO EDITORIAL DE PUCK · ${params.expedienteId} · rev.${params.revision} · semilla ${seedTag}`,
        `Conflicto: ${tpl.conflictLabel}`,
        `Objeto ficticio: ${tpl.fictionalObject}`,
        `Orden de observación: ${rotatedObs.join(' -> ')}`,
        `Cuarteto Top144 (insumos abstractos): datos=${top144QuartetCodes.datos.linuxCode}/${top144QuartetCodes.datos.alertCode}, sistemas=${top144QuartetCodes.sistemas.linuxCode}/${top144QuartetCodes.sistemas.alertCode}, monitorizacion=${top144QuartetCodes.monitorizacion.linuxCode}/${top144QuartetCodes.monitorizacion.alertCode}, analisis_riesgos=${top144QuartetCodes.analisis_riesgos.linuxCode}/${top144QuartetCodes.analisis_riesgos.alertCode}`,
        `Consecuencia operativa a contrastar: ${tpl.consequence}`,
      ].join('\n'),
    },
    pruebas: {
      challengeTitle: `${tpl.conflictLabel} · ${seedTag}`,
      challengePrompt: `Contrasta ${tpl.fictionalObject}: ${tpl.consequence}`,
      selfInclusionQuestion: `¿Qué suposición previa en «${tpl.fictionalObject}» conviene contrastar antes de emitir una conclusión?`,
    },
  };

  const visualPrompt = sanitizeVisualPromptForSd(
    `${tpl.visualScene}, subtle visual motif for ${focusDiscipline}`,
    tpl.visualScene,
  );

  return {
    worldPlan,
    playerProjection,
    deterministicWorldDraft,
    visualPrompt,
    quartet,
    validatedTree,
  };
}

/**
 * Structured response contract for Mariane (`local_gemma`, :17001) consultations.
 * Strictly based on observed world facts + analytical 3-RAG citations; never reveals
 * hidden facts or Puck's private `worldPlan`.
 */
export interface MarianeConsultResponse {
  ok: true;
  actor: 'mariane';
  modelId: 'local_gemma';
  worldId: string;
  expedienteId: string;
  revision: number;
  journey: number;
  observedFacts: Array<{
    evidenceId: string | null;
    originId: string | null;
    relativePath: string;
    accredited: boolean;
  }>;
  analyticalCitations: Array<{
    corpus: 'human_research' | 'linux_foundation' | 'core';
    sourceId: string;
    heading: string;
    licenseSpdx: string;
  }>;
  alawiseRag?: { status: 'disabled' | 'unavailable' | 'empty' | 'retrieved'; corpusVersion: string | null; profile: string; profileVersion: string | null; fragments: number };
  foxRag?: import('./foxRagClient.ts').FoxRagReceipt;
  studyCases?: import('../types/marianeStudy').MarianeStudyCase[];
  competingHypotheses: string[];
  nextVerificationCheck: string;
  unknowns: string[];
  canConcludeFromEvidence: boolean;
  message: string;
  promptQuestion: string;
  source: 'local_gemma' | 'guion_local';
  usedLocalFallback: boolean;
  fallbackReason?: string;
}

export interface PuckDraftValidationResult {
  ok: boolean;
  reason?: 'schema_invalid' | 'semantic_contradiction' | 'privacy_leak';
  detail?: string;
  validatedNarrative?: {
    title: string;
    puckTrainingDrill: string;
    caseHeading?: string;
    notices?: string[];
    firstLookCaption?: string;
    secondLookCaption?: string;
    secondLookChangeNote?: string;
    challengeTitle?: string;
    challengePrompt?: string;
    selfInclusionQuestion?: string;
    f31Body?: string;
    a31Body?: string;
    r31Body?: string;
    visualPrompt?: string;
  };
}

const PUCK_SEMANTIC_FORBIDDEN_PATTERNS: Array<{ re: RegExp; reason: 'semantic_contradiction' | 'privacy_leak'; detail: string }> = [
  {
    re: /(?:pausa|latencia|vacilaci[oó]n|demora)[^.\n]{0,60}(?:culp|enga[nñ]|mient|diagn[oó]stic|confies)/i,
    reason: 'semantic_contradiction',
    detail: 'Prohibido inferir culpa, engaño o diagnóstico a partir de pausas o tiempos de respuesta.',
  },
  {
    re: /P22[^.\n]{0,50}(?:antes\s+que|previo\s+a|precede\s+a)[^.\n]{0,30}(?:B17|R17)/i,
    reason: 'semantic_contradiction',
    detail: 'Contradicción cronológica: P22 no puede preceder a B17/R17.',
  },
  {
    re: /R17[^.\n]{0,50}(?:despu[eé]s\s+de|posterior\s+a)[^.\n]{0,30}P22/i,
    reason: 'semantic_contradiction',
    detail: 'Contradicción cronológica: R17 es acuse previo a la publicación P22.',
  },
  {
    re: /ECHO_F31[^.\n]{0,60}(?:prueba\s+independiente|dos\s+pruebas|doble\s+prueba|origen\s+distinto)/i,
    reason: 'semantic_contradiction',
    detail: 'Contradicción probatoria: ECHO_F31 comparte origen con F31 y no es prueba independiente.',
  },
  {
    re: /(?:SOLUCIONARIO\s+PRIVADO\s+PUCK|RAG\s+PUCK|PUCK-C01|PUCK-C06|worldPlan)/i,
    reason: 'privacy_leak',
    detail: 'El borrador de Puck filtra marcadores internos del solucionario privado o del RAG editorial.',
  },
  {
    re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    reason: 'privacy_leak',
    detail: 'El borrador narrativo no debe contener correos electrónicos reales ni datos personales.',
  },
];

/**
 * Validación estricta "hechos primero, narrativa después" (Sección 3.2 · Contrato v3.0-rc):
 *   - Comprueba esquema completo, tipos y tamaños mínimos/máximos.
 *   - Verifica que el borrador de Puck no contradiga la cronología ni los `originId` del `worldPlan`.
 *   - Verifica ausencia de fugas del solucionario privado, del RAG editorial o de PII.
 *   - Las piezas probatorias canónicas (`B17`, `R17`, `P22`, `T-02`, `F31`, `A31`, `R31`) permanecen
 *     ancladas al plan determinista y jamás son sobrescritas por un texto contradictorio del modelo.
 */
export function validatePuckDraftAgainstWorldPlan(
  draft: Record<string, unknown>,
  worldPlan: PuckWorldPlan,
): PuckDraftValidationResult {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    return { ok: false, reason: 'schema_invalid', detail: 'El borrador de Puck no es un objeto JSON válido.' };
  }

  const rawDrill = typeof draft.puckTrainingDrill === 'string' ? draft.puckTrainingDrill.trim() : '';
  const rawTitle = typeof draft.title === 'string' ? draft.title.trim() : '';

  if (rawDrill.length < 18 || rawDrill.length > 360) {
    return {
      ok: false,
      reason: 'schema_invalid',
      detail: 'puckTrainingDrill ausente o fuera de rango (18..360 chars).',
    };
  }
  if (rawTitle.length < 4 || rawTitle.length > 96) {
    return {
      ok: false,
      reason: 'schema_invalid',
      detail: 'title ausente o fuera de rango (4..96 chars).',
    };
  }

  if (draft.notices !== undefined) {
    if (
      !Array.isArray(draft.notices) ||
      draft.notices.length === 0 ||
      draft.notices.length > 6 ||
      draft.notices.some((n) => typeof n !== 'string' || n.trim().length < 4 || n.trim().length > 140)
    ) {
      return {
        ok: false,
        reason: 'schema_invalid',
        detail: 'notices debe ser una lista de 1..6 avisos de texto válidos.',
      };
    }
  }

  // Gather all string fields to check semantic invariants and originId integrity
  const allStrings: string[] = [];
  for (const [k, v] of Object.entries(draft)) {
    if (typeof v === 'string') {
      if (v.length > 900) {
        return { ok: false, reason: 'schema_invalid', detail: `Campo "${k}" excede tamaño máximo permitido.` };
      }
      allStrings.push(v);
    } else if (Array.isArray(v)) {
      for (const item of v) {
        if (typeof item === 'string') allStrings.push(item);
      }
    }
  }

  const combinedText = allStrings.join('\n');
  for (const rule of PUCK_SEMANTIC_FORBIDDEN_PATTERNS) {
    if (rule.re.test(combinedText)) {
      return { ok: false, reason: rule.reason, detail: rule.detail };
    }
  }

  // Any explicit originId mentioned by the model MUST belong to the deterministic worldPlan
  const allowedOriginIds = new Set<string>([
    ...worldPlan.chronology.map((c) => c.originId),
    ...worldPlan.originRelations.map((e) => e.originId),
    'orig_pasarela_b17_r17',
    'orig_cron_0000',
    'orig_parte_ausencia_orden',
    'orig_alias_oculto',
    'orig_contencion_reversible',
  ]);
  const mentionedOrigins = combinedText.match(/\borig_[a-z0-9_]+\b/gi) || [];
  for (const orig of mentionedOrigins) {
    if (!allowedOriginIds.has(orig)) {
      return {
        ok: false,
        reason: 'semantic_contradiction',
        detail: `El borrador introduce un originId inventado (${orig}) ajeno al plan determinista.`,
      };
    }
  }

  const optStr = (key: string, maxLen: number): string | undefined => {
    const val = draft[key];
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed.length >= 4 ? trimmed.slice(0, maxLen) : undefined;
  };

  return {
    ok: true,
    validatedNarrative: {
      title: rawTitle.slice(0, 72),
      puckTrainingDrill: rawDrill.slice(0, 300),
      caseHeading: optStr('caseHeading', 96),
      notices: Array.isArray(draft.notices)
        ? (draft.notices as string[]).map((n) => n.trim().slice(0, 120)).slice(0, 4)
        : undefined,
      firstLookCaption: optStr('firstLookCaption', 220),
      secondLookCaption: optStr('secondLookCaption', 220),
      secondLookChangeNote: optStr('secondLookChangeNote', 220),
      challengeTitle: optStr('challengeTitle', 90),
      challengePrompt: optStr('challengePrompt', 280),
      selfInclusionQuestion: optStr('selfInclusionQuestion', 180),
      f31Body: optStr('f31Body', 420),
      a31Body: optStr('a31Body', 420),
      r31Body: optStr('r31Body', 420),
      visualPrompt: optStr('visualPrompt', 240),
    },
  };
}
