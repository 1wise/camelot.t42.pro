import {classicReadingPrompt,CLASSICS_VERSION,ALAWISE_CLASSICS} from './src/engine/alawiseClassicReadings.ts';
import { parseMamaWorldIntent, buildMamaWorldObjective, mamaPracticeQuestion } from './src/engine/mamaWorldPreparation.ts';
import { scenePrompt, sceneBackdrop, imageDataUrl } from './src/server/sceneVisuals.ts';
import { isNarrativeTemplate, selectAcademicReading, academicReading } from "./src/server/academicReading.js";
import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  computeDeterministicResolutionCode,
  generateInteractiveT42Ipxe,
  generateVmBootstrapScript,
} from './src/data/ipxeTreasureHunt.ts';
import { buildCleanProjectZip } from './src/server/projectZip.ts';
import { LocalRagStore, type DualCorpusId, type QwenRagMode } from './src/server/ragEngine.ts';
import { RecruitingTeamsStore } from './src/server/recruitingTeams.ts';
import {
  isAllowedUnprivilegedPlayerUser,
  isValidSessionIdentifier,
  normalizeCamelotVmId,
  signCamelotSshGrant,
  type CamelotSshPublicStatus,
  type CamelotVmId,
} from './src/server/camelotSshGrants.ts';
import {
  RemoteLifecycleAuthorityClient,
  type LifecycleAuthorityClient,
  type LifecycleAuthoritySnapshot,
  type VmCleanupReceipt,
} from './src/server/camelotVmLifecycle.ts';
import {
  SUBROOT_MANIFEST_SCHEMA,
  type RecreatedWorldLike,
} from './src/server/subrootManifest.ts';
import {
  UnifiedWorldStore,
  type UnifiedAccessMode,
} from './src/server/unifiedWorldStore.ts';
import { DespachoPrivateStore } from './src/server/despachoPrivateStore.ts';
import {
  extractFinalAnswerOnly,
  isLikelyTruncatedJson,
  parseFinalOnlyCompletionBody,
  resolveStructuredOrLocalFallback,
  type NarrativeRejectReason,
} from './src/server/narrativeFinalOnly.ts';
import {
  buildDeterministicPuckWorldPlan,
  buildEnginePermissionMatrix,
  canEngineAccessCorpus,
  sanitizeVisualPromptForSd,
  validatePuckDraftAgainstWorldPlan,
  type MarianeConsultResponse,
} from './src/server/engineRolePolicy.ts';
import { AlaWiseRagClient } from './src/server/alawiseRagClient.ts';
import { FoxRagClient } from './src/server/foxRagClient.ts';
import { createMarianeOrientationReader, MARIANE_ORIENTATION_RULES, projectStudyCases } from './src/server/marianeOrientation.ts';
import { anecdoteProfile, composeMarianeAnecdote } from './src/server/marianeAnecdote.ts';
import { resolveFoxContinuity, projectFoxFormativeReceipt } from './src/server/foxContinuity.ts';
import { buildMinimalPuckSceneInput } from './src/engine/portableArtifacts.ts';
import {
  TOP144_ALERTS_ASSET_URL,
  TOP144_LINUX_ASSET_URL,
  buildCohortQuartet,
  buildCustomQuartet,
  buildDirectedRagPromptBlock,
  buildFoxGuildMultidisciplinaryExport,
  buildMultidisciplinaryTop144Tree,
  createPuckTrainingChoiceRecord,
  extractDirectedRagQueries,
  proposePuckDirectedQuartet,
  validateTop144CatalogBundle,
  type CustomQuartetCodesInput,
  type DirectedRagSnippet,
  type PuckSelectionMode,
  type PuckTrainingChoiceRecord,
  type PuckTrainingQuartet,
  type Top144CatalogBundle,
  type Top144Disciplina,
  type Top144Prioridad,
} from './src/engine/foxTop144Matrix.ts';
import {
  buildBuiltinTop144AlertsCatalog,
  buildBuiltinTop144LinuxCatalog,
} from './src/data/foxTop144BuiltinCatalog.ts';
import type { GoBoardSize, InvariantBranch } from './src/engine/phase2Engine.ts';
import type { PlayerProfileAxes, TrainingProfileId } from './src/types/game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const recruitingTeamsStore = new RecruitingTeamsStore(__dirname);
const PRIVATE_STATE_DIR = path.resolve(
  (process.env.T42_PRIVATE_STATE_DIR || '').trim() || path.resolve(__dirname, 'data', 'private-state'),
);
const defaultDespachoPrivateStore = new DespachoPrivateStore(PRIVATE_STATE_DIR);

interface T42ConfigFile {
  plataforma?: {
    version?: string;
    releaseTag?: string;
    modoActivo?: string;
    etiquetaServidor?: string;
  };
  servidor?: {
    puerto?: number;
    bindIp?: string;
    trustProxy?: boolean;
  };
  excalibur_web?: {
    dominio?: string;
    urlPublica?: string;
    emailAdmin?: string;
    hostsIp?: string;
    aliasHosts?: string[];
  };
  ask_jeeves?: {
    dominio?: string;
    url?: string;
    apiBaseUrl?: string;
    modeloEstandar?: string;
    activo?: boolean;
    descripcion?: string;
  };
  fox_pasarela?: {
    dominio?: string;
    url?: string;
    urlAlternativa?: string;
    repositorioPropio?: boolean;
    githubUrl?: string;
    ramaOrigen?: string;
    versionEsperada?: string;
    libroUrl?: string;
    cazaUrl?: string;
    jugarUrl?: string;
    ipxeUrl?: string;
    protocoloHandoff?: string;
    origenesConfianza?: string[];
  };
  ecosistema_subdominios?: {
    dominioRaiz?: string;
    dominioConversacional?: string;
    subdominios?: Array<{
      id: string;
      nombre: string;
      subdominio: string;
      url: string;
      origenAlternativo?: string;
      estado: string;
      servidor: string;
      descripcion: string;
    }>;
  };
  ovh_baremetal?: {
    activo?: boolean;
    region?: string;
    dominio?: string;
    ipxeHttpUrl?: string;
    sshHost?: string;
    sshPort?: number;
    sshUser?: string;
  };
  daemons_t42?: {
    maxSesiones?: number;
    ttlHoras?: number;
  };
  concurso?: {
    nombreEvento?: string;
    buzon?: string;
  };
  repositorio?: {
    githubUrl?: string;
    ramaPrincipal?: string;
    subdirectorioWeb?: string;
    urlEspacioWeb?: string;
  };
  facciones_ia?: {
    cronistas?: Record<string, { modelo?: string; baseUrl?: string; cualidad?: string }>;
    angelitos?: Record<string, { modelo?: string; baseUrl?: string; cualidad?: string }>;
  };
  zorro_ia?: {
    protocoloVersion?: string;
    limiteTokensLocal?: number;
    gemmaLocalUrl?: string;
    gemmaLocalModel?: string;
    motorHistorias?: string;
    rag?: {
      storyDir?: string;
      storyMaxChunks?: number;
      storyMaxChars?: number;
      qwenDir?: string;
      qwenMaxChunks?: number;
      qwenMaxChars?: number;
      otrosDir?: string;
      otrosMaxChunks?: number;
      otrosMaxChars?: number;
    };
    triadaRoles?: Record<string, string>;
    motoresExcalibur?: Record<
      string,
      {
        id?: string;
        name?: string;
        vendor?: string;
        protocol?: string;
        envKeyName?: string;
        defaultModel?: string;
        defaultBaseUrl?: string;
        role?: string;
      }
    >;
    geminiModel?: string;
    desactivarGeminiApi?: boolean;
    motorPorDefecto?: string;
  };
  ia?: {
    modelo?: string;
  };
}

function loadConfigFile(): T42ConfigFile {
  const readJsonIfExists = (filePath: string): T42ConfigFile => {
    try {
      if (!fs.existsSync(filePath)) return {};
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T42ConfigFile;
    } catch (err) {
      console.warn(`[config] No se pudo leer o parsear ${path.basename(filePath)}:`, err);
      return {};
    }
  };

  const base = readJsonIfExists(path.resolve(__dirname, 'config.json'));
  const catalog = readJsonIfExists(path.resolve(__dirname, 'catalog.json'));
  const local = readJsonIfExists(path.resolve(__dirname, 'config.local.json'));

  return {
    plataforma: { ...base.plataforma, ...catalog.plataforma, ...local.plataforma },
    servidor: { ...base.servidor, ...catalog.servidor, ...local.servidor },
    excalibur_web: { ...base.excalibur_web, ...catalog.excalibur_web, ...local.excalibur_web },
    ask_jeeves: { ...base.ask_jeeves, ...catalog.ask_jeeves, ...local.ask_jeeves },
    fox_pasarela: { ...base.fox_pasarela, ...catalog.fox_pasarela, ...local.fox_pasarela },
    ecosistema_subdominios: {
      ...base.ecosistema_subdominios,
      ...catalog.ecosistema_subdominios,
      ...local.ecosistema_subdominios,
      subdominios:
        local.ecosistema_subdominios?.subdominios ??
        catalog.ecosistema_subdominios?.subdominios ??
        base.ecosistema_subdominios?.subdominios,
    },
    ovh_baremetal: { ...base.ovh_baremetal, ...catalog.ovh_baremetal, ...local.ovh_baremetal },
    daemons_t42: { ...base.daemons_t42, ...catalog.daemons_t42, ...local.daemons_t42 },
    concurso: { ...base.concurso, ...catalog.concurso, ...local.concurso },
    repositorio: { ...base.repositorio, ...catalog.repositorio, ...local.repositorio },
    facciones_ia: {
      cronistas: {
        ...base.facciones_ia?.cronistas,
        ...catalog.facciones_ia?.cronistas,
        ...local.facciones_ia?.cronistas,
      },
      angelitos: {
        ...base.facciones_ia?.angelitos,
        ...catalog.facciones_ia?.angelitos,
        ...local.facciones_ia?.angelitos,
      },
    },
    zorro_ia: {
      ...base.zorro_ia,
      ...catalog.zorro_ia,
      ...local.zorro_ia,
      rag: {
        ...base.zorro_ia?.rag,
        ...catalog.zorro_ia?.rag,
        ...local.zorro_ia?.rag,
      },
      triadaRoles: {
        ...base.zorro_ia?.triadaRoles,
        ...catalog.zorro_ia?.triadaRoles,
        ...local.zorro_ia?.triadaRoles,
      },
      motoresExcalibur: (() => {
        const keys = new Set<string>([
          ...Object.keys(base.zorro_ia?.motoresExcalibur || {}),
          ...Object.keys(catalog.zorro_ia?.motoresExcalibur || {}),
          ...Object.keys(local.zorro_ia?.motoresExcalibur || {}),
        ]);
        const merged: NonNullable<NonNullable<T42ConfigFile['zorro_ia']>['motoresExcalibur']> = {};
        for (const k of keys) {
          merged[k] = {
            ...base.zorro_ia?.motoresExcalibur?.[k],
            ...catalog.zorro_ia?.motoresExcalibur?.[k],
            ...local.zorro_ia?.motoresExcalibur?.[k],
          };
        }
        return merged;
      })(),
    },
    ia: { ...base.ia, ...catalog.ia, ...local.ia },
  };
}

const fileConfig = loadConfigFile();

const PORT = Number(process.env.PORT) || Number(fileConfig.servidor?.puerto) || 3000;
const HOST = (process.env.HOST || fileConfig.servidor?.bindIp || '0.0.0.0').trim();
const TRUST_PROXY = fileConfig.servidor?.trustProxy !== false;
const MODEL_NAME = (fileConfig.ia?.modelo || 'gemini-4-hydrogen').trim();
const T42_HOST_LABEL = (process.env.T42_HOST_LABEL || fileConfig.plataforma?.etiquetaServidor || 'excalibur').trim();
const resolvedModeRaw = process.env.T42_PLATFORM_MODE || fileConfig.plataforma?.modoActivo || 'excalibur_web';
const T42_PLATFORM_MODE: 'excalibur_web' | 'ovh_baremetal' | 'camelot_ws_ssh' =
  resolvedModeRaw === 'camelot_ws_ssh'
    ? 'camelot_ws_ssh'
    : resolvedModeRaw === 'ovh_baremetal'
      ? 'ovh_baremetal'
      : 'excalibur_web';
const IS_BAREMETAL_PLATFORM =
  T42_PLATFORM_MODE === 'ovh_baremetal' || T42_PLATFORM_MODE === 'camelot_ws_ssh';
const T42_DOMAIN = (
  process.env.T42_DOMAIN ||
  (IS_BAREMETAL_PLATFORM ? fileConfig.ovh_baremetal?.dominio : fileConfig.excalibur_web?.dominio) ||
  ''
).trim();
const T42_CONFIG_PUBLIC_URL = (fileConfig.excalibur_web?.urlPublica || '').trim();
const T42_CONFIG_IPXE_URL = (fileConfig.ovh_baremetal?.ipxeHttpUrl || '').trim();
const T42_SSH_HOST = (process.env.T42_SSH_HOST || fileConfig.ovh_baremetal?.sshHost || '').trim();
const T42_SSH_PORT = (process.env.T42_SSH_PORT || String(fileConfig.ovh_baremetal?.sshPort || 2222)).trim();
const T42_SSH_USER = (fileConfig.ovh_baremetal?.sshUser || 'angelito').trim();
const MAX_DAEMON_SESSIONS_CFG = Math.max(50, Math.min(5000, Number(fileConfig.daemons_t42?.maxSesiones) || 500));
const DAEMON_TTL_HOURS_CFG = Math.max(1, Math.min(48, Number(fileConfig.daemons_t42?.ttlHoras) || 6));

const ASK_JEEVES_DOMAIN = (fileConfig.ask_jeeves?.dominio || 'ask-jeeves.pro').trim();
const ASK_JEEVES_PUBLIC_URL = (fileConfig.ask_jeeves?.url || 'https://ask-jeeves.pro').trim();
const ASK_JEEVES_STANDARD_MODEL = (fileConfig.ask_jeeves?.modeloEstandar || 'ask-jeeves-standard').trim();

function resolveSafeAskJeevesApiBase(): string {
  const raw = (process.env.ASK_JEEVES_API_URL || fileConfig.ask_jeeves?.apiBaseUrl || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const isHttps = parsed.protocol === 'https:';
    const isLoopbackHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname.startsWith('127.'));
    if (!isHttps && !isLoopbackHttp) return '';
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

const ASK_JEEVES_API_BASE = resolveSafeAskJeevesApiBase();

function sanitizeLoopbackOrHttpsUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const host = parsed.hostname.toLowerCase();
    const isLocalOrLanHttp =
      parsed.protocol === 'http:' &&
      (host === 'localhost' ||
        host === '::1' ||
        host === '[::1]' ||
        host === 'host.docker.internal' ||
        host.startsWith('127.') ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host));
    if (!isHttps && !isLocalOrLanHttp) return '';
    return trimmed.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

type ExcaliburLocalModelId =
  | 'local_gemma'
  | 'local_deepseek'
  | 'local_ministral'
  | 'local_gpt_oss'
  | 'local_llama';

interface ExcaliburLocalModelSpec {
  id: ExcaliburLocalModelId;
  name: string;
  vendor: string;
  protocol: 'openai_compat';
  envKeyName: string;
  defaultModel: string;
  defaultBaseUrl: string;
  role: string;
  primaryTriad: boolean;
}

const DEFAULT_EXCALIBUR_LOCAL_MODELS: Record<ExcaliburLocalModelId, ExcaliburLocalModelSpec> = {
  local_gemma: {
    id: 'local_gemma',
    name: 'Excalibur · Gemma 3 12B',
    vendor: 'llama-server (17001)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'gemma-3-12b-it-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17001/v1',
    role: 'Mariane · Orientación formativa, cotejo y resolución con el jugador (3-RAG analítico bajo consulta)',
    primaryTriad: true,
  },
  local_deepseek: {
    id: 'local_deepseek',
    name: 'Excalibur · DeepSeek R1 7B',
    vendor: 'llama-server (17003)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17003/v1',
    role: 'Miniyo.v2 · Control del laberinto /subroot, cortafuegos narrativo, reacciones miméticas y coherencia de salas',
    primaryTriad: true,
  },
  local_gpt_oss: {
    id: 'local_gpt_oss',
    name: 'Excalibur · GPT-OSS 20B',
    vendor: 'llama-server (17005)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'gpt-oss-20b-MXFP4.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17005/v1',
    role: 'Puck · Motor de Historias, autor y guía formador (RAG Puck + lore narrativo + Top144 + visualPrompt)',
    primaryTriad: true,
  },
  local_ministral: {
    id: 'local_ministral',
    name: 'Excalibur · Ministral 3 8B',
    vendor: 'llama-server (17004)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'Ministral-3-8B-Instruct-2512-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17004/v1',
    role: 'Opcional · Síntesis narrativa y lectura del margen',
    primaryTriad: false,
  },
  local_llama: {
    id: 'local_llama',
    name: 'Excalibur · Llama 3.1 8B',
    vendor: 'llama-server (17006)',
    protocol: 'openai_compat',
    envKeyName: '',
    defaultModel: 'Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf',
    defaultBaseUrl: 'http://127.0.10.1:17006/v1',
    role: 'Opcional · Memoria de campo y contraste del laberinto',
    primaryTriad: false,
  },
};

const EXCALIBUR_SD_URL = (
  process.env.EXCALIBUR_SD_URL ||
  (fileConfig.zorro_ia as { sdLocalUrl?: string } | undefined)?.sdLocalUrl ||
  'http://127.0.10.1:7860'
).replace(/\/+$/, '');

const EXCALIBUR_LLM_HOST_OVERRIDE = (
  process.env.EXCALIBUR_LLM_HOST ||
  process.env.LOCAL_LLM_HOST ||
  ''
).trim();

function applyLocalLlmHostOverride(rawUrl: string): string {
  if (!EXCALIBUR_LLM_HOST_OVERRIDE) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    parsed.hostname = EXCALIBUR_LLM_HOST_OVERRIDE;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return rawUrl;
  }
}

const EXCALIBUR_LOCAL_MODELS: Record<ExcaliburLocalModelId, ExcaliburLocalModelSpec> = (
  Object.keys(DEFAULT_EXCALIBUR_LOCAL_MODELS) as ExcaliburLocalModelId[]
).reduce(
  (acc, key) => {
    const def = DEFAULT_EXCALIBUR_LOCAL_MODELS[key];
    const cfg = fileConfig.zorro_ia?.motoresExcalibur?.[key];
    const envUrlVar =
      process.env[`${key.toUpperCase()}_URL`] ||
      (key === 'local_gemma' ? process.env.GEMMA_LOCAL_URL || process.env.LOCAL_LLM_BASE_URL : undefined);
    const envModelVar =
      process.env[`${key.toUpperCase()}_MODEL`] ||
      (key === 'local_gemma' ? process.env.GEMMA_LOCAL_MODEL : undefined);
    const legacyCfgUrl = key === 'local_gemma' ? fileConfig.zorro_ia?.gemmaLocalUrl : undefined;
    const legacyCfgModel = key === 'local_gemma' ? fileConfig.zorro_ia?.gemmaLocalModel : undefined;
    const safeUrl =
      sanitizeLoopbackOrHttpsUrl(envUrlVar) ||
      sanitizeLoopbackOrHttpsUrl(cfg?.defaultBaseUrl) ||
      sanitizeLoopbackOrHttpsUrl(legacyCfgUrl) ||
      def.defaultBaseUrl;
    const resolvedBaseUrl = envUrlVar ? safeUrl : sanitizeLoopbackOrHttpsUrl(applyLocalLlmHostOverride(safeUrl)) || safeUrl;
    acc[key] = {
      id: key,
      name: (cfg?.name || def.name).trim(),
      vendor: (cfg?.vendor || def.vendor).trim(),
      protocol: 'openai_compat',
      envKeyName: (cfg?.envKeyName ?? def.envKeyName).trim(),
      defaultModel: (envModelVar || cfg?.defaultModel || legacyCfgModel || def.defaultModel).trim(),
      defaultBaseUrl: resolvedBaseUrl,
      role: key === 'local_gemma' ? def.role : (cfg?.role || def.role).trim(),
      primaryTriad: def.primaryTriad,
    };
    return acc;
  },
  {} as Record<ExcaliburLocalModelId, ExcaliburLocalModelSpec>,
);

const EXCALIBUR_PARALLEL_LLMS = ['1', 'true', 'yes'].includes(
  (process.env.EXCALIBUR_PARALLEL_LLMS || '').trim().toLowerCase(),
);
const FOX_GEMINI_MODEL = (fileConfig.zorro_ia?.geminiModel || 'gemini-4-hydrogen').trim();
const API_MAX_OUTPUT_TOKENS = Math.max(
  8000,
  Number(process.env.API_MAX_OUTPUT_TOKENS || (fileConfig.zorro_ia as { maxOutputTokens?: number } | undefined)?.maxOutputTokens || 16384) || 16384,
);
/** Timeout para los llama-server locales de Excalibur */
const LOCAL_LLM_TIMEOUT_MS = Math.max(
  30000,
  Math.min(600000, Number(process.env.LOCAL_LLM_TIMEOUT_MS || 480000) || 480000),
);
const LOCAL_LLM_TIMEOUT_SEC = Math.round(LOCAL_LLM_TIMEOUT_MS / 1000);
const SCENE_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';
const LOCAL_IMAGE_URL = sanitizeLoopbackOrHttpsUrl(process.env.LOCAL_IMAGE_URL || EXCALIBUR_SD_URL);

const ragStore = new LocalRagStore({
  rootDir: __dirname,
  puckDir:
    process.env.PUCK_RAG_DIR ||
    (fileConfig.zorro_ia?.rag as { puckDir?: string } | undefined)?.puckDir ||
    'rag/puck',
  puckMaxChunks:
    Number(process.env.PUCK_RAG_MAX_CHUNKS) ||
    (fileConfig.zorro_ia?.rag as { puckMaxChunks?: number } | undefined)?.puckMaxChunks ||
    7,
  puckMaxChars:
    Number(process.env.PUCK_RAG_MAX_CHARS) ||
    (fileConfig.zorro_ia?.rag as { puckMaxChars?: number } | undefined)?.puckMaxChars ||
    3200,
  qwenDir:
    process.env.MARIANE_RAG_DIR ||
    process.env.QWEN_RAG_DIR ||
    fileConfig.zorro_ia?.rag?.storyDir ||
    fileConfig.zorro_ia?.rag?.qwenDir ||
    'rag/qwen',
  qwenMaxChunks:
    Number(process.env.MARIANE_RAG_MAX_CHUNKS || process.env.QWEN_RAG_MAX_CHUNKS) ||
    fileConfig.zorro_ia?.rag?.storyMaxChunks ||
    fileConfig.zorro_ia?.rag?.qwenMaxChunks ||
    6,
  qwenMaxChars:
    Number(process.env.MARIANE_RAG_MAX_CHARS || process.env.QWEN_RAG_MAX_CHARS) ||
    fileConfig.zorro_ia?.rag?.storyMaxChars ||
    fileConfig.zorro_ia?.rag?.qwenMaxChars ||
    3200,
  otrosDir: process.env.OTROS_RAG_DIR || fileConfig.zorro_ia?.rag?.otrosDir || 'rag/otros',
  otrosMaxChunks: Number(process.env.OTROS_RAG_MAX_CHUNKS) || fileConfig.zorro_ia?.rag?.otrosMaxChunks || 2,
  otrosMaxChars: Number(process.env.OTROS_RAG_MAX_CHARS) || fileConfig.zorro_ia?.rag?.otrosMaxChars || 850,
});

function isGeminiServerEnabled(): boolean {
  const disabled = (process.env.DISABLE_GEMINI_API || '').trim().toLowerCase();
  if (disabled === '1' || disabled === 'true' || disabled === 'yes') {
    return false;
  }
  const forceEnable = (process.env.ENABLE_GEMINI_API || '').trim().toLowerCase();
  const explicitlyEnabled = forceEnable === '1' || forceEnable === 'true' || forceEnable === 'yes';
  if (fileConfig.zorro_ia?.desactivarGeminiApi === true && !explicitlyEnabled) {
    return false;
  }
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY' && !apiKey.startsWith('PEGAR_AQUI'));
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiServerEnabled()) {
    throw new Error('MISSING_API_KEY');
  }
  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'MISSING_API_KEY') {
    return {
      status: 503,
      message:
        'Gemini API no está habilitada en este servidor. Usa Excalibur 8K (modelos locales) o Guion local sin ninguna clave externa.',
    };
  }
  if (raw.includes('401') || raw.includes('UNAUTHENTICATED')) {
    return {
      status: 401,
      message:
        'La clave de Gemini API no fue autenticada (401). Cambia a Excalibur 8K o Guion local para operar 100% sin API externa.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'La clave de Gemini API fue rechazada (403/400). Cambia a Excalibur 8K o Guion local.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Límite de cuota temporal alcanzado en la API de Gemini (429). Cambia a Excalibur 8K o Guion local.',
    };
  }
  return {
    status: 500,
    message: `Error al comunicarse con Gemini API: ${raw}`,
  };
}

interface SabotageRequestBody {
  action: string;
  source: 'terminal' | 'workstation';
  attemptCount: number;
  cwd: string;
  storyPhase: number;
  escapeRisk?: number;
  hijackedAliases?: string[];
  alpineHardening?: string[];
  storyContext?: string;
}

interface ConfrontHistoryItem {
  role: 'player' | 'plugin';
  text: string;
}

interface PillarContextItem {
  id: string;
  shortLabel: string;
  delusion: string;
  truth: string;
}

interface ConfrontRequestBody {
  message: string;
  cronistaId?: 'gemini' | 'grok' | 'claude';
  attachedEvidence: Array<{ id: string; title: string; detail: string }>;
  resolvedPillars: string[];
  pillarsContext?: PillarContextItem[];
  storyContext?: string;
  history: ConfrontHistoryItem[];
  sabotageAttempts: number;
  escapeRisk?: number;
  hijackedAliases?: string[];
  alpineHardening?: string[];
}

const VALID_MOODS = new Set(['cauteloso', 'defensivo', 'vacilante', 'sereno']);

export interface CreateT42AppOptions {
  lifecycleAuthority?: LifecycleAuthorityClient;
  camelotGrantSecretOverride?: string;
  camelotWsSshEnabledOverride?: boolean;
  localLlmBaseUrlsOverride?: Partial<Record<ExcaliburLocalModelId, string>>;
  localLlmTimeoutMsOverride?: number;
  privateStateDirOverride?: string;
  alawiseRagClientOverride?: AlaWiseRagClient;
  foxRagClientOverride?: FoxRagClient;
  top144CatalogOverride?: Top144CatalogBundle;
}

export async function createT42ExpressApp(options?: CreateT42AppOptions): Promise<express.Express> {
  const alawiseRag = options?.alawiseRagClientOverride ?? AlaWiseRagClient.fromEnvironment();
  const foxRag = options?.foxRagClientOverride ?? FoxRagClient.fromEnvironment();
  const readMarianeOrientation = createMarianeOrientationReader({alawise:alawiseRag,fox:foxRag});
  const despachoPrivateStore = options?.privateStateDirOverride
    ? new DespachoPrivateStore(options.privateStateDirOverride)
    : defaultDespachoPrivateStore;

  const effectiveGrantSecret = (
    options?.camelotGrantSecretOverride ?? process.env.CAMELOT_SSH_GRANT_SECRET ?? ''
  ).trim();

  const unifiedWorldStore = new UnifiedWorldStore({
    storageDir: path.resolve(options?.privateStateDirOverride || PRIVATE_STATE_DIR, 'unified-worlds'),
    sealSecret: effectiveGrantSecret || crypto.randomBytes(32).toString('hex'),
  });

  const buildDefaultLifecycleClient = (): LifecycleAuthorityClient => {
    const internalUrl = (process.env.CAMELOT_WS_GW_INTERNAL_URL || '').trim();
    if (internalUrl && effectiveGrantSecret.length >= 24) {
      try {
        return new RemoteLifecycleAuthorityClient(internalUrl, effectiveGrantSecret);
      } catch {
        // invalid non-loopback URL -> fail closed
      }
    }
    return {
      async getSnapshot(): Promise<LifecycleAuthoritySnapshot> {
        return { driverName: 'unconfigured', driverReady: false, slots: [], activeLeases: 0 };
      },
      async reserveSlot() {
        return { ok: false, reason: 'authority_unreachable' };
      },
      async releaseReservation() {
        return { ok: false, state: 'not_found' };
      },
    };
  };

  const lifecycleAuthority: LifecycleAuthorityClient =
    options?.lifecycleAuthority ?? buildDefaultLifecycleClient();

  const getConfiguredExcaliburModelSpec = (id: ExcaliburLocalModelId): ExcaliburLocalModelSpec => {
    const base = EXCALIBUR_LOCAL_MODELS[id];
    const overrideUrl = options?.localLlmBaseUrlsOverride?.[id];
    if (overrideUrl) {
      return { ...base, defaultBaseUrl: overrideUrl.replace(/\/+$/, '') };
    }
    return base;
  };

  const effectiveAppLlmTimeoutMs = options?.localLlmTimeoutMsOverride ?? LOCAL_LLM_TIMEOUT_MS;
  const strictCamelotWorld = IS_BAREMETAL_PLATFORM || options?.camelotWsSshEnabledOverride === true ||
    ['1', 'true', 'yes', 'on'].includes((process.env.CAMELOT_WS_SSH_ENABLED || '').trim().toLowerCase());


  const app = express();
  if (TRUST_PROXY) {
    app.set('trust proxy', 1);
  }
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({
        ok: false,
        error: 'Cuerpo JSON malformado en la petición. Verifica comillas y sintaxis UTF-8.',
      });
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({
        ok: false,
        error: 'Cuerpo JSON inválido en la petición.',
      });
      return;
    }
    next(err);
  });

  const TRUSTED_HANDOFF_ORIGINS = new Set<string>([
    ...(Array.isArray(fileConfig.fox_pasarela?.origenesConfianza)
      ? fileConfig.fox_pasarela.origenesConfianza
      : []),
    'https://fox.t42.pro',
    'https://fox.malapinta.es',
    'https://camelot.t42.pro',
    'https://pxe.t42.pro',
    'https://labyrinth.t42.pro',
    'https://t42.pro',
  ]);

  const isTrustedHandoffOrigin = (origin: string | undefined): boolean => {
    if (!origin) return false;
    if (TRUSTED_HANDOFF_ORIGINS.has(origin)) return true;
    try {
      const u = new URL(origin);
      if (
        u.protocol === 'https:' &&
        (u.hostname === 't42.pro' ||
          u.hostname.endsWith('.t42.pro') ||
          u.hostname === 'malapinta.es' ||
          u.hostname.endsWith('.malapinta.es'))
      ) {
        return true;
      }
      if (
        (u.protocol === 'http:' || u.protocol === 'https:') &&
        (u.hostname === 'localhost' || u.hostname === '127.0.0.1')
      ) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  app.use('/api/fox-handoff', (req, res, next) => {
    const origin = req.headers.origin;
    if (typeof origin === 'string' && isTrustedHandoffOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-T42-Handoff-Token');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path === '/assets/aistudio' || req.path.startsWith('/assets/aistudio/')) {
      res.status(404).type('text/plain').send('Not Found');
      return;
    }
    next();
  });

  const APP_VERSION = '3.1.0-rc.1';
  const RELEASE_TAG = 'v3.1.0-rc.1-mama-office';

  const getCamelotSshPublicStatus = async (sessionId?: string): Promise<CamelotSshPublicStatus & {
    serverSessionTallerAuthorized?: boolean;
    lifecycleAuthorityMode: 'single_authority';
    lifecycleDriverReady: boolean;
  }> => {
    const enabledFlag =
      options?.camelotWsSshEnabledOverride !== undefined
        ? options.camelotWsSshEnabledOverride
        : ['1', 'true', 'yes', 'on'].includes(
            (process.env.CAMELOT_WS_SSH_ENABLED || '').trim().toLowerCase(),
          );
    const grantSecretReady = effectiveGrantSecret.length >= 24;
    const snap = await lifecycleAuthority.getSnapshot();
    const psicoSlots = snap.slots.filter((s) => s.vmId === 'psicodelica');
    const tallerSlots = snap.slots.filter((s) => s.vmId === 'taller');
    const psicoFree = psicoSlots.filter((s) => s.state === 'available').length;
    const tallerFree = tallerSlots.filter((s) => s.state === 'available').length;
    const wsSshEnabled = Boolean(
      enabledFlag && grantSecretReady && snap.driverReady && (psicoSlots.length > 0 || tallerSlots.length > 0),
    );
    const maxSessions = Math.max(1, Math.min(10, Number(process.env.CAMELOT_WS_MAX_SESSIONS || 5)));

    let serverSessionTallerAuthorized = false;
    if (sessionId && isValidSessionIdentifier(sessionId)) {
      const ds = daemonSessions.get(sanitizeSessionId(sessionId));
      serverSessionTallerAuthorized = Boolean(ds?.tallerAuthorized);
    }

    return {
      ok: true,
      platformMode: T42_PLATFORM_MODE,
      hostLabel: T42_HOST_LABEL,
      gatewayArchitecture: 'dedicated_unprivileged_service',
      lifecycleAuthorityMode: 'single_authority',
      lifecycleDriverReady: snap.driverReady,
      wsSshEnabled,
      wsPath: '/ws/camelot-ssh',
      grantEndpoint: '/api/camelot/ssh-grant',
      authMode: 'single_use_hmac_grant',
      grantTtlSeconds: Math.max(15, Math.min(180, Number(process.env.CAMELOT_SSH_GRANT_TTL_SEC || 60))),
      activeSessions: snap.activeLeases,
      maxSessions,
      gentooPhaseStatus: 'separate_pending',
      serverSessionTallerAuthorized,
      vms: [
        {
          id: 'psicodelica',
          label: 'VM Psicodélica · Alpine',
          subtitle: 'Instancia descartable no privilegiada en red aislada sin ruta a Internet (snapshot limpio al cierre)',
          system: 'Alpine Linux (aislada)',
          playerUser: psicoSlots[0]?.user || 'angelito',
          requiresPhaseUnlock: false,
          phaseRequirementLabel: 'Disponible con partida autorizada (Fase I / II)',
          isolationMode: psicoSlots.length > 1 ? 'per_team_clone' : 'disposable_single',
          availableSlots: psicoFree,
          totalSlots: psicoSlots.length,
          wsReady: Boolean(enabledFlag && grantSecretReady && snap.driverReady && psicoSlots.length > 0),
        },
        {
          id: 'taller',
          label: 'VM Taller · Fedora',
          subtitle: 'Habilitada únicamente tras progresión verificada en servidor · cuenta no administrativa dedicada',
          system: 'Fedora (aislada, separada de Psicodélica)',
          playerUser: tallerSlots[0]?.user || 'tallerista',
          requiresPhaseUnlock: true,
          phaseRequirementLabel: 'Requiere superar y verificar en servidor la fase previa antes de desbloquear Taller',
          isolationMode: tallerSlots.length > 1 ? 'per_team_clone' : 'disposable_single',
          availableSlots: tallerFree,
          totalSlots: tallerSlots.length,
          wsReady: Boolean(enabledFlag && grantSecretReady && snap.driverReady && tallerSlots.length > 0),
        },
      ],
    };
  };

  const BUILD_ID = 't42-v3.1.0-rc.1-mama-forja-2027-01-01';

  app.get('/api/health', async (req, res) => {
    const ragStatus = ragStore.getStatus();
    const camelotSshStatus = await getCamelotSshPublicStatus();
    let puckEditorialHealth = {
      cardsCount: 0,
      coreCount: 0,
      disciplinesCount: 0,
      sha256Verified: false,
      access: 'server_only_not_player_facing' as const,
      error: null as string | null,
    };
    try {
      const probe = ragStore.retrievePuckEditorial({
        seed: 'health-probe',
        profile: 'systems',
        maxChars: 3200,
      });
      puckEditorialHealth = {
        cardsCount: probe.entriesCount,
        coreCount: 8,
        disciplinesCount: probe.disciplinesCovered.length,
        sha256Verified: Boolean(probe.manifestSha256),
        access: probe.access,
        error: null,
      };
    } catch (err) {
      puckEditorialHealth.error = err instanceof Error ? err.message : 'RAG Puck no verificado';
    }

    let top144Health = {
      loaded: false,
      linuxPieces: 0,
      criticalAlerts: 0,
      cohortsCount: 0,
    };
    try {
      const b = loadTop144CatalogBundle();
      top144Health = {
        loaded: true,
        linuxPieces: b.stats.totalLinuxPieces,
        criticalAlerts: b.stats.totalCriticalAlerts,
        cohortsCount: b.stats.cohortsCount,
      };
    } catch {
      top144Health.loaded = false;
    }

    res.json({
      ok: true,
      service: 'lsdlaberinto',
      version: APP_VERSION,
      buildId: BUILD_ID,
      sceneImageVersion: "profile-scenes-v1",
      mamaWorldPreparationVersion: "t42-mama-world-intent-v1",
      forgeProgressVersion: "tracked-recreation-v1",
      marianeOrientationVersion: "erudito-study-v1",
      alawiseClassics: {version:CLASSICS_VERSION,readings:ALAWISE_CLASSICS.length,metadataOnly:true},
      releaseTag: RELEASE_TAG,
      protocolVersion: '3.0',
      host: T42_HOST_LABEL,
      platformMode: T42_PLATFORM_MODE,
      baremetalReady: IS_BAREMETAL_PLATFORM || Boolean(fileConfig.ovh_baremetal?.activo),
      camelotWsSshEnabled: camelotSshStatus.wsSshEnabled,
      camelotWsSshPath: camelotSshStatus.wsPath,
      camelotWsGatewayArchitecture: camelotSshStatus.gatewayArchitecture,
      nativeSshImplemented: false,
      domain: T42_DOMAIN || req.get('host') || `localhost:${PORT}`,
      daemons: ['aux-pasarela-d', 'cronista-espejo-d'],
      ipxeEndpoint: '/t42.ipxe',
      sshPort: null,
      geminiAvailable: isGeminiServerEnabled(),
      localImageConfigured: Boolean(LOCAL_IMAGE_URL),
      localLlmTimeoutSec: LOCAL_LLM_TIMEOUT_SEC,
      storyEngine: 'local_gpt_oss',
      analyticalEngine: 'local_gemma',
      labyrinthEngine: 'local_deepseek',
      narrativeFinalOnlyPatch: 'T42-3.0-rc-final-only',
      puckRag: puckEditorialHealth,
      alawiseRag: alawiseRag.configuration(),
      foxRag: foxRag.configuration(),
      marianeAnecdotes: { mode: 'hr_formative_cross_rag', configured: foxRag.configuration().configured && alawiseRag.configuration().configured, onDemand: true, evidenceAuthority: false },
      top144Catalogs: top144Health,
      rag: {
        puckCards: puckEditorialHealth.cardsCount,
        puckSha256Verified: puckEditorialHealth.sha256Verified,
        puckAccess: puckEditorialHealth.access,
        qwenFiles: ragStatus.qwen.filesCount,
        qwenChunks: ragStatus.qwen.chunksCount,
        qwenMaxChars: ragStatus.qwen.maxCharsPerPrompt,
        otrosFiles: ragStatus.otros.filesCount,
        otrosChunks: ragStatus.otros.chunksCount,
        otrosMaxChars: ragStatus.otros.maxCharsPerPrompt,
        humanResearchChunks: ragStatus.dualCorpora.human_research.chunksCount,
        linuxFoundationChunks: ragStatus.dualCorpora.linux_foundation.chunksCount,
        coreChunks: ragStatus.dualCorpora.core.chunksCount,
        blockedLicensesCount: ragStatus.blockedLicenses.length,
      },
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get('/api/camelot/ssh-status', async (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : undefined;
    res.json(await getCamelotSshPublicStatus(sessionId));
  });

  const extractWorldToken = (req: express.Request): string | undefined => {
    const auth = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    if (auth.toLowerCase().startsWith('bearer ')) {
      const token = auth.slice(7).trim();
      if (token) return token;
    }
    const headerToken = req.headers['x-t42-world-token'];
    if (typeof headerToken === 'string' && headerToken.trim()) {
      return headerToken.trim();
    }
    return undefined;
  };

  const syncUnifiedWorldVmStoppedIfIdle = async (sessionId: string, teamId?: string) => {
    const existing = unifiedWorldStore.getRecord(sessionId, teamId);
    if (!existing || !existing.vmRunning || !existing.activeVmSlotId) {
      return existing;
    }
    const snap = await lifecycleAuthority.getSnapshot();
    const expectedRevision = existing.activeVmJourneyRevision ?? existing.journeyRevision;
    const receipts: VmCleanupReceipt[] = Array.isArray(snap.recentCleanupReceipts)
      ? snap.recentCleanupReceipts
      : [];
    // T42 v3 invariant: NEVER promote next journey merely because a slot is absent, restoring,
    // or after a service restart. Require a persisted verified VmCleanupReceipt bound to this world/slot/revision.
    const matchingReceipt = receipts.find(
      (r) =>
        r.worldId === existing.worldId &&
        r.slotId === existing.activeVmSlotId &&
        r.journeyRevision === expectedRevision &&
        r.manifestSha256 === existing.manifest.manifestSha256 &&
        r.keyRevoked === true &&
        r.vmRestoredClean === true,
    );
    if (matchingReceipt) {
      return unifiedWorldStore.markVmStoppedAndPromotePending({
        sessionId,
        teamId,
        cleanupReceipt: matchingReceipt,
      }).record;
    }
    return existing;
  };

  app.post('/api/camelot/ssh-grant', async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      vmId?: string;
      recreatedWorld?: RecreatedWorldLike | null;
      journeyRevision?: number;
      profileId?: string;
      branch?: string;
      accessMode?: string;
    };

    const sessionId = String(body.sessionId || '').trim();
    if (!isValidSessionIdentifier(sessionId)) {
      res.status(400).json({ ok: false, error: 'Identificador de partida (sessionId) inválido.' });
      return;
    }

    const vmId: CamelotVmId | null = normalizeCamelotVmId(String(body.vmId || ''));
    if (!vmId) {
      res.status(400).json({ ok: false, error: 'VM destino no autorizada. Solo se admiten psicodelica o taller.' });
      return;
    }

    // Server-validated progression gate: NEVER trust booleans sent from the browser!
    if (vmId === 'taller') {
      const serverSession = daemonSessions.get(sanitizeSessionId(sessionId));
      if (!serverSession || !serverSession.phase2Verified || !serverSession.tallerAuthorized) {
        res.status(403).json({
          ok: false,
          reason: 'server_progression_required',
          error:
            'El Taller Fedora permanece bloqueado hasta que el servidor verifique la superación de la fase previa.',
        });
        return;
      }
    }

    const status = await getCamelotSshPublicStatus(sessionId);
    if (!status.wsSshEnabled) {
      res.status(503).json({
        ok: false,
        error: 'La pasarela WebSocket SSH dedicada no está habilitada o su autoridad de ciclo de vida no responde.',
      });
      return;
    }

    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId, teamId, worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(403).json({ ok: false, reason: verified.reason, error: verified.message });
      return;
    }
    let worldRecord = await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId) ?? verified.record;
    if (activeGuardedRecreations.has(worldRecord.worldId) || activeVmReservations.has(worldRecord.worldId)) {
      res.status(409).json({ok:false,reason:'world_forging',error:'La forja está en curso; espera antes de abrir la VM.'});
      return;
    }

    if (!worldRecord.recreatedWorld || !worldRecord.puckWorldPlan ||
        worldRecord.puckWorldPlan.worldId !== worldRecord.worldId ||
        worldRecord.puckWorldPlan.expedienteId !== worldRecord.expedienteId) {
      res.status(403).json({ ok: false, reason: 'forge_required', error: 'Forja y sella primero el expediente acreditado en el servidor.' });
      return;
    }
    if (body.recreatedWorld != null) {
      res.status(400).json({ ok: false, reason: 'client_world_not_allowed', error: 'SSH reutiliza exclusivamente el mundo sellado del servidor.' });
      return;
    }

    const reservationWorldId=worldRecord.worldId;
    activeVmReservations.add(reservationWorldId);
    try {
    const reserveRes = await lifecycleAuthority.reserveSlot({
      vmId,
      sessionId,
      teamId,
      leaseTtlMs: (status.grantTtlSeconds + 30) * 1000,
      manifest: worldRecord.manifest,
    });
    if (!reserveRes.ok) {
      const httpStatus =
        reserveRes.reason === 'all_slots_busy' || reserveRes.reason === 'vm_running_disk_immutable'
          ? 409
          : reserveRes.reason === 'invalid_subroot_manifest'
            ? 400
            : 503;
      const errorMessage =
        reserveRes.reason === 'all_slots_busy'
          ? 'No hay instancias aisladas libres en este momento. Dos partidas no comparten terminal.'
          : reserveRes.reason === 'vm_running_disk_immutable'
            ? 'No se puede mutar el manifiesto /subroot mientras la VM está en ejecución; cierra y restaura la instancia primero.'
            : reserveRes.reason === 'invalid_subroot_manifest'
              ? 'El manifiesto t42-subroot-v1 no superó la verificación de integridad.'
              : 'La autoridad única de ciclo de vida VM no tiene instancias listas en este momento.';
      res.status(httpStatus).json({
        ok: false,
        reason: reserveRes.reason,
        error: errorMessage,
      });
      return;
    }

    const slot = reserveRes.slot;
    if (!isAllowedUnprivilegedPlayerUser(slot.user)) {
      await lifecycleAuthority.releaseReservation({
        slotId: slot.slotId,
        sessionId,
        reason: 'privileged_user_rejected',
      });
      res.status(403).json({
        ok: false,
        error: 'Política de mínimo privilegio: el usuario asignado a la VM no puede ser administrativo.',
      });
      return;
    }

    const effectiveAccessMode: UnifiedAccessMode = 'ws_ssh';
    unifiedWorldStore.markVmRunning({ sessionId, teamId, slotId: slot.slotId });
    worldRecord =
      unifiedWorldStore.setAccessMode({
        sessionId,
        teamId,
        mode: effectiveAccessMode,
      }) ?? worldRecord;

    const ttlSeconds = status.grantTtlSeconds;
    const issued = signCamelotSshGrant({
      secret: effectiveGrantSecret,
      sessionId,
      teamId,
      vmId,
      slotId: slot.slotId,
      allowedUser: slot.user,
      ttlSeconds,
      manifestSha256: worldRecord.manifest.manifestSha256,
      expedienteId: worldRecord.expedienteId,
      journeyRevision: worldRecord.journeyRevision,
      accessMode: effectiveAccessMode,
    });

    res.status(201).json({
      ok: true,
      grant: issued.token,
      vmId,
      slotId: slot.slotId,
      allowedUser: slot.user,
      expiresAt: new Date(issued.claims.exp * 1000).toISOString(),
      wsPath: status.wsPath,
      worldId: worldRecord.worldId,
      expedienteId: worldRecord.expedienteId,
      journeyRevision: worldRecord.journeyRevision,
      manifestSha256: worldRecord.manifest.manifestSha256,
      manifestSchema: SUBROOT_MANIFEST_SCHEMA,
      world: unifiedWorldStore.toPublicView(worldRecord, sessionId),
    });
    } finally {
      activeVmReservations.delete(reservationWorldId);
    }
  });

  app.post('/api/camelot/ssh-release', async (req, res) => {
    const body = (req.body || {}) as { sessionId?: string; teamId?: string; slotId?: string };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const slotId = String(body.slotId || '').trim();
    if (!isValidSessionIdentifier(sessionId) || !slotId) {
      res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
      return;
    }
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId, teamId, worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(403).json({ ok: false, reason: verified.reason, error: verified.message });
      return;
    }
    const existing = await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId) ?? verified.record;
    if (!existing.vmRunning) {
      const receipt = [...existing.vmCleanupReceipts].reverse().find((r) => r.slotId === slotId);
      if (!receipt) {
        res.status(403).json({ ok: false, reason: 'slot_not_owned' });
        return;
      }
      res.json({ ok: true, released: true, state: 'available', promotedPendingManifest: false,
        cleanupReceiptVerified: true, cleanupReceiptSha256: receipt.receiptSha256,
        world: unifiedWorldStore.toPublicView(existing, sessionId) });
      return;
    }
    if (existing.activeVmSlotId !== slotId) {
      res.status(403).json({ ok: false, reason: 'slot_not_owned' });
      return;
    }
    const releaseRes = await lifecycleAuthority.releaseReservation({
      slotId,
      sessionId,
      reason: 'client_explicit_release',
    });
    let promotedPendingManifest = false;
    let cleanupReceiptVerified = false;
    let worldView = null;
    if (releaseRes.cleanupReceipt) {
      const promoted = unifiedWorldStore.markVmStoppedAndPromotePending({
        sessionId,
        teamId,
        cleanupReceipt: releaseRes.cleanupReceipt,
      });
      promotedPendingManifest = promoted.promotedPendingManifest;
      cleanupReceiptVerified = promoted.receiptVerified;
      worldView = promoted.record ? unifiedWorldStore.toPublicView(promoted.record, sessionId) : null;
    } else {
      const reconciled = await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
      worldView = reconciled ? unifiedWorldStore.toPublicView(reconciled, sessionId) : null;
      cleanupReceiptVerified = Boolean(reconciled && !reconciled.vmRunning &&
        reconciled.vmCleanupReceipts.some((r) => r.slotId === slotId));
    }
    res.json({
      ok: releaseRes.ok,
      released: releaseRes.ok,
      state: releaseRes.state,
      promotedPendingManifest,
      cleanupReceiptVerified,
      cleanupReceiptSha256: releaseRes.cleanupReceipt?.receiptSha256 ?? null,
      world: worldView,
    });
  });

  // ── Unificación de partida, mundo persistente y manifiesto t42-subroot-v1 ──
  const parseUnifiedAccessMode = (raw: unknown): UnifiedAccessMode | null => {
    if (raw === 'web' || raw === 'ws_ssh' || raw === 'native_ssh') return raw;
    return null;
  };

  /**
   * Acredita una sesión individual (`sessionId`) sobre un mundo propio o de equipo (`worldId`).
   * - Si el mundo no existe, lo crea y emite `worldToken` individual (+ `teamJoinToken` si hay `teamId`).
   * - Si ya existe, exige `worldToken` válido o `teamJoinToken` válido para unir un integrante nuevo.
   */
  // Host-only, HttpOnly resume credential, scoped to individual membership.
  // Cookies are used exclusively to recover the bearer via same-origin accreditation.
  const resumeCookieName = (sessionId: string, teamId?: string) =>
    '__Host-t42w-' + crypto.createHash('sha256').update(JSON.stringify([sessionId, teamId ?? ''])).digest('hex').slice(0, 32);
  const sameOriginResume = (req: express.Request) => {
    const host = req.get('host');
    const site = req.get('sec-fetch-site');
    return !!host && req.get('origin') === `https://${host}` && (!site || site === 'same-origin');
  };
  const readResumeCookie = (req: express.Request, name: string) => {
    if (!sameOriginResume(req)) return undefined;
    const values = (req.get('cookie') ?? '').split(';').map(x => x.trim()).filter(x => x.startsWith(name + '='));
    if (values.length !== 1) return undefined;
    const token = values[0].slice(name.length + 1);
    return token.length <= 2048 && /^t42w1\.[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(token) ? token : undefined;
  };

  app.post('/api/world/accredit', async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      teamJoinToken?: string;
      branch?: string;
      recreatedWorld?: RecreatedWorldLike | null;
    };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    if (!isValidSessionIdentifier(sessionId)) {
      res.status(400).json({ ok: false, error: 'Identificador de sesión individual (sessionId) inválido.' });
      return;
    }
    if (strictCamelotWorld && body.recreatedWorld != null) {
      res.status(400).json({ ok: false, reason: 'client_world_not_allowed' });
      return;
    }
    await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
    const cookieName = resumeCookieName(sessionId, teamId);
    const accredited = unifiedWorldStore.accreditMember({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req) ?? readResumeCookie(req, cookieName),
      teamJoinToken: typeof body.teamJoinToken === 'string' ? body.teamJoinToken.trim() : undefined,
      branch: body.branch,
      recreatedWorld: body.recreatedWorld ?? null,
    });
    if (!accredited.ok) {
      res.status(403).json({
        ok: false,
        reason: accredited.reason,
        error: accredited.message,
      });
      return;
    }
    if (sameOriginResume(req)) {
      res.cookie(cookieName, accredited.worldToken, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
      res.setHeader('Cache-Control', 'no-store');
    }
    res.status(accredited.created ? 201 : 200).json({
      ok: true,
      created: accredited.created,
      worldId: accredited.record.worldId,
      worldToken: accredited.worldToken,
      ...(accredited.teamJoinToken ? { teamJoinToken: accredited.teamJoinToken } : {}),
      world: unifiedWorldStore.toPublicView(accredited.record, sessionId),
    });
  });

  app.get('/api/world/state', async (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    const teamId =
      typeof req.query.teamId === 'string' && req.query.teamId.trim()
        ? req.query.teamId.trim().slice(0, 64)
        : undefined;
    if (!isValidSessionIdentifier(sessionId)) {
      res.status(400).json({ ok: false, error: 'Identificador de sesión (sessionId) inválido.' });
      return;
    }
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }
    await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
    const record = unifiedWorldStore.getRecord(sessionId, teamId) ?? verified.record;
    // Never leak raw per-file SHA-256 hashes or uninspected file contents in public world state!
    res.json({
      ok: true,
      world: unifiedWorldStore.toPublicView(record, sessionId),
    });
  });

  app.post('/api/world/access-mode', async (req, res) => {
    const body = (req.body || {}) as { sessionId?: string; teamId?: string; mode?: string };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const mode = parseUnifiedAccessMode(body.mode);
    if (!isValidSessionIdentifier(sessionId) || !mode) {
      res.status(400).json({
        ok: false,
        error: 'Se requiere sessionId válido y modo permitido (web, ws_ssh o native_ssh).',
      });
      return;
    }
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }
    await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
    const record = unifiedWorldStore.setAccessMode({ sessionId, teamId, mode }) ?? verified.record;
    res.json({
      ok: true,
      world: unifiedWorldStore.toPublicView(record, sessionId),
      ...(mode === 'native_ssh'
        ? {
            nativeSshImplemented: false,
            nativeSshStatus: 'pending_real_native_ssh_test',
          }
        : {}),
    });
  });

  /**
   * Registra en el servidor el descubrimiento/lectura real de un archivo de `/subroot`
   * para un miembro acreditado. Devuelve su contenido legible SIN exponer hashes atajo.
   */
  app.post('/api/world/vfs-inspect', async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      relativePath?: string;
      channel?: string;
    };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const relativePath = String(body.relativePath || '').trim();
    const channel: 'web' | 'ws_ssh' = body.channel === 'ws_ssh' ? 'ws_ssh' : 'web';
    if (!isValidSessionIdentifier(sessionId) || !relativePath) {
      res.status(400).json({ ok: false, error: 'Se requiere sessionId y relativePath válidos.' });
      return;
    }
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }
    await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
    const inspected = unifiedWorldStore.inspectSubrootFile({
      sessionId,
      teamId,
      relativePath,
      channel,
    });
    if (!inspected.ok) {
      res.status(inspected.reason === 'file_not_found' ? 404 : 400).json({
        ok: false,
        reason: inspected.reason,
        error: inspected.message,
      });
      return;
    }
    res.json({
      ok: true,
      relativePath: inspected.relativePath,
      evidenceId: inspected.evidenceId,
      originId: inspected.originId,
      visible: inspected.visible,
      isMimeticEcho: inspected.isMimeticEcho,
      content: inspected.content,
      discoveredAt: inspected.discoveredAt,
      world: unifiedWorldStore.toPublicView(inspected.record, sessionId),
    });
  });

  app.post('/api/world/accredit-evidence', (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      evidenceId?: string;
      channel?: string;
      cotejoAction?: string;
      relativePath?: string;
      observedExcerpt?: string;
      consoleTextOnly?: boolean;
    };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const evidenceId = String(body.evidenceId || '').trim();
    const channel: UnifiedAccessMode = parseUnifiedAccessMode(body.channel) ?? 'web';
    if (!isValidSessionIdentifier(sessionId) || !evidenceId) {
      res.status(400).json({ ok: false, error: 'Se requiere sessionId y evidenceId válidos.' });
      return;
    }

    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }

    const outcome = unifiedWorldStore.accreditEvidence({
      sessionId,
      teamId,
      evidenceId,
      channel,
      cotejoAction: typeof body.cotejoAction === 'string' ? body.cotejoAction.trim() : undefined,
      relativePath: typeof body.relativePath === 'string' ? body.relativePath.trim() : undefined,
      observedExcerpt: typeof body.observedExcerpt === 'string' ? body.observedExcerpt : undefined,
      consoleTextOnly: Boolean(body.consoleTextOnly),
    });
    if (!outcome.ok) {
      const statusCode =
        outcome.reason === 'duplicate_origin_already_accredited'
          ? 409
          : outcome.reason === 'evidence_not_in_manifest' || outcome.reason === 'world_not_found'
            ? 404
            : outcome.reason === 'discovery_or_cotejo_required' || outcome.reason === 'native_ssh_not_implemented'
              ? 403
              : 400;
      res.status(statusCode).json({
        ok: false,
        reason: outcome.reason,
        error: outcome.message,
      });
      return;
    }

    res.json({
      ok: true,
      duplicate: outcome.duplicate,
      accredited: outcome.accredited,
      world: unifiedWorldStore.toPublicView(outcome.record, sessionId),
    });
  });

  app.post('/api/world/advance-journey', async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      branch?: string;
      recreatedWorld?: RecreatedWorldLike | null;
    };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    if (!isValidSessionIdentifier(sessionId)) {
      res.status(400).json({ ok: false, error: 'Identificador de sesión (sessionId) inválido.' });
      return;
    }
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }
    if (strictCamelotWorld && (body.recreatedWorld != null || !verified.record.puckWorldPlan)) {
      res.status(403).json({ ok: false, reason: 'server_forge_required' });
      return;
    }
    if (strictCamelotWorld && body.branch && body.branch !== verified.record.branch) {
      res.status(403).json({ ok: false, reason: 'branch_change_requires_forge' });
      return;
    }
    await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
    const updated = unifiedWorldStore.sealWorldUpdate({
      sessionId,
      teamId,
      branch: body.branch,
      recreatedWorld: body.recreatedWorld ?? null,
      incrementJourney: true,
    });
    res.json({
      ok: true,
      deferredUntilVmRestart: updated.deferredUntilVmRestart,
      world: unifiedWorldStore.toPublicView(updated.record, sessionId),
      activeManifestSha256: updated.activeManifest.manifestSha256,
      queuedManifestSha256: updated.queuedManifest?.manifestSha256 ?? null,
    });
  });

  /**
   * T42 v3 · Consulta analítica bajo demanda a Mariane (`local_gemma` · :17001).
   * Reglas vinculantes:
   *   - Valida pertenencia estricta a la partida/equipo (`403` ante consultas a otra partida o sin token).
   *   - Rechaza con `403` cualquier solicitud de RAG de Puck, `worldPlan` privado o diagnósticos por pausas.
   *   - Lee EXCLUSIVAMENTE hechos ya observados/acreditados de esa partida + 3-RAG analítico de Mariane
   *     (`human_research`, `linux_foundation`, `core`). Jamás revela el solucionario ni altera el expediente.
   */
  app.post('/api/world/mariane-consult', async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      targetWorldId?: string;
      question?: string;
      corpus?: string;
      rag_mod?: string;
      includeWorldPlan?: boolean;
      includeSolution?: boolean;
      inferFromPauses?: boolean;
      engine?: 'gemma_local' | 'guion_local';
    };

    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    if (!isValidSessionIdentifier(sessionId)) {
      res.status(400).json({ ok: false, error: 'Identificador de sesión (sessionId) inválido.' });
      return;
    }

    // Hard 403 boundary against forbidden contexts for Mariane (Puck RAG, private worldPlan, pause diagnostics)
    const rawCorpus = String(body.corpus || body.rag_mod || '').trim().toLowerCase();
    if (
      body.includeWorldPlan === true ||
      body.includeSolution === true ||
      rawCorpus === 'puck' ||
      rawCorpus.startsWith('puck_') ||
      rawCorpus === 'world_plan_editorial' ||
      rawCorpus === 'qwen_historical_lore' ||
      rawCorpus === 'hidden_facts' ||
      !canEngineAccessCorpus('mariane', rawCorpus === 'puck' ? 'puck' : 'observed_world_facts')
    ) {
      res.status(403).json({
        ok: false,
        reason: 'mariane_forbidden_context',
        error: 'Acceso denegado: Mariane solo consulta su 3-RAG analítico y hechos ya observados; nunca accede al RAG de Puck ni al plano editorial privado.',
      });
      return;
    }

    if (body.inferFromPauses === true || rawCorpus === 'response_pause_diagnostics') {
      res.status(403).json({
        ok: false,
        reason: 'mariane_forbidden_pause_inference',
        error: 'Política ética T42 v3: Mariane nunca infiere culpa, engaño ni diagnóstico personal a partir de pausas o vacilaciones de respuesta.',
      });
      return;
    }

    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
      worldId: typeof body.targetWorldId === 'string' && body.targetWorldId.trim() ? body.targetWorldId.trim() : undefined,
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }

    const record = verified.record;
    const question = String(body.question || 'Contrasta los hechos observados hasta ahora.').trim().slice(0, 360);

    // Build strictly observed-only facts (NEVER read record.puckWorldPlan or undiscovered files!)
    const observedMap = new Map<
      string,
      { evidenceId: string | null; originId: string | null; relativePath: string; accredited: boolean; excerpt: string }
    >();
    for (const disc of Object.values(record.discoveries)) {
      const fileEntry = record.manifest.files.find((f) => f.relativePath === disc.relativePath);
      observedMap.set(disc.relativePath, {
        evidenceId: disc.evidenceId,
        originId: fileEntry?.originId ?? null,
        relativePath: disc.relativePath,
        accredited: false,
        excerpt: fileEntry ? fileEntry.content.replace(/\s+/g, ' ').trim().slice(0, 180) : '',
      });
    }
    for (const acc of Object.values(record.accreditedEvidences || {})) {
      const normalizedRelPath = acc.filePath.replace(/^\/subroot\//, '');
      const existing = observedMap.get(normalizedRelPath);
      observedMap.set(normalizedRelPath, {
        evidenceId: acc.evidenceId,
        originId: acc.originId,
        relativePath: normalizedRelPath,
        accredited: true,
        excerpt: existing?.excerpt || `Evidencia ${acc.evidenceId} acreditada por cotejo (${acc.cotejoAction}).`,
      });
    }
    const observedFactsList = Array.from(observedMap.values());
    const distinctAccreditedOrigins = Array.from(
      new Set(
        Object.values(record.accreditedEvidences || {})
          .map((e) => e.originId)
          .filter(Boolean),
      ),
    );

    const ragMod: QwenRagMode =
      rawCorpus === 'core' || rawCorpus === 'core_alawise'
        ? 'core_alawise'
        : rawCorpus === 'linux_foundation' || rawCorpus === 'qwen_formacion'
          ? 'qwen_formacion'
          : 'qwen_triage';

    const analyticalRag = ragStore.queryDualRag({
      rag_mod: ragMod,
      qry_txt: `${question} ${observedFactsList.map((f) => f.evidenceId || f.relativePath).join(' ')}`,
      top_k: 3,
      com_flt: 1,
      inc_cor: 1,
    });

    const analyticalCitations: MarianeConsultResponse['analyticalCitations'] = [
      ...(analyticalRag.chunks || []),
      ...(analyticalRag.core_chunks || []),
    ]
      .slice(0, 4)
      .map((ch) => ({
        corpus: (ch.corpus_id === 'linux_foundation' || ch.corpus_id === 'core'
          ? ch.corpus_id
          : 'human_research') as 'human_research' | 'linux_foundation' | 'core',
        sourceId: ch.source_id || ch.id,
        heading: ch.heading_path || ch.source_file || ch.id,
        licenseSpdx: ch.license_spdx || 'CC-BY-4.0',
      }));

    const canConcludeFromEvidence = distinctAccreditedOrigins.length >= 3;
    const defaultHypotheses =
      observedFactsList.length === 0
        ? [
            'Hipótesis A: existen discrepancias horarias o de cobertura aún no inspeccionadas en /subroot.',
            'Hipótesis B: la secuencia aparente podría proceder de lotes diferidos o ecos repetidos de un mismo origen.',
          ]
        : [
            `Hipótesis A (respaldada por ${observedFactsList.length} observación(es)): los registros observados reflejan hechos de orígenes independientes (${distinctAccreditedOrigins.join(', ') || 'pendiente de cotejo'}).`,
            'Hipótesis B (alternativa ACH): parte de los avisos podrían corresponder a copias/ecos diferidos que no añaden prueba independiente.',
          ];
    const defaultUnknowns = [
      ...(observedFactsList.length === 0
        ? ['Todavía no se ha inspeccionado ningún archivo verificado del expediente actual.']
        : []),
      ...(!canConcludeFromEvidence
        ? [
            `Faltan pruebas acreditadas de origen distinto (${distinctAccreditedOrigins.length}/3) antes de emitir una conclusión cerrada.`,
          ]
        : []),
    ];
    const defaultNextCheck =
      observedFactsList.length === 0
        ? 'Inspecciona primero EXPEDIENTE.txt o pasarela_cotejo_B17_R17_P22.txt para registrar hechos observables.'
        : !canConcludeFromEvidence
          ? 'Coteja un archivo aún no acreditado (F31, A31, R31 o El_parte_de_ausencia) verificando que tenga originId independiente.'
          : 'Contrasta las fechas y el Parte de Ausencia con los 3 orígenes independientes ya acreditados.';

    const buildFallbackPayload = (reason?: string): MarianeConsultResponse => ({
      ok: true,
      actor: 'mariane',
      modelId: 'local_gemma',
      worldId: record.worldId,
      expedienteId: record.expedienteId,
      revision: record.journeyRevision,
      journey: record.journeyRevision,
      observedFacts: observedFactsList.map(({ evidenceId, originId, relativePath, accredited }) => ({
        evidenceId,
        originId,
        relativePath,
        accredited,
      })),
      analyticalCitations,
      competingHypotheses: defaultHypotheses,
      nextVerificationCheck: defaultNextCheck,
      unknowns: defaultUnknowns,
      canConcludeFromEvidence,
      message:
        observedFactsList.length === 0
          ? `[Guion local · Mariane] Aún no tenemos hechos inspeccionados en ${record.expedienteId}. Pásame una primera lectura verificable antes de formular una conclusión.`
          : `[Guion local · Mariane] Cotejo ${observedFactsList.length} hecho(s) observado(s) (${distinctAccreditedOrigins.length} origen(es) acreditado(s)) en ${record.expedienteId} con apoyo analítico (${ragMod}).`,
      promptQuestion: `¿Qué comprobación de «${defaultNextCheck.slice(0, 90)}» quieres hacer conmigo ahora?`,
      source: 'guion_local',
      usedLocalFallback: true,
      ...(reason ? { fallbackReason: reason } : {}),
    });

    if (body.engine === 'guion_local') {
      res.json(buildFallbackPayload());
      return;
    }

    const [alawiseAnalyticalRag, foxAnalyticalRag] = await Promise.all([
      alawiseRag.retrieve(resolveTrainingProfile(record.profileId), 'mariane_analysis'),
      foxRag.retrieve(resolveTrainingProfile(record.profileId), 'mariane_analysis'),
    ]);
    const marianeSpec = getConfiguredExcaliburModelSpec('local_gemma');
    const sysPrompt = `Protocolo T42 v3 · Eres Mariane (Gemma 3 12B · :17001 · Orientación formativa, cotejo y resolución con el jugador).
REGLAS ESTRICTAS:
1. Trabajas EXCLUSIVAMENTE con los hechos ya observados del expediente ${record.expedienteId} y las citas de tu 3-RAG analítico (${ragMod}).
2. JAMÁS inventes archivos, reveles hechos no observados ni infieras culpa/engaño por pausas de respuesta.
3. Si faltan pruebas independientes, dilo explícitamente en "unknowns" y pon "canConcludeFromEvidence": false.
4. Los dos RAG externos son referencias formativas, jamás pruebas del expediente.
${MARIANE_ORIENTATION_RULES}
5. Responde SOLO JSON válido en español:
{"message":"<=260 chars","promptQuestion":"pregunta breve ¿...? <=140 chars","competingHypotheses":["...","..."],"nextVerificationCheck":"<=160 chars","unknowns":["..."]}`;

    const userPrompt = [
      analyticalRag.promptBlock || '',
      alawiseAnalyticalRag.promptBlock,
      foxAnalyticalRag.promptBlock,
      classicReadingPrompt(resolveTrainingProfile(record.profileId),[],record.journeyRevision),
      `EXPEDIENTE_OBSERVADO: worldId=${record.worldId} expedienteId=${record.expedienteId} rev=${record.journeyRevision}`,
      `HECHOS_OBSERVADOS (${observedFactsList.length}):`,
      ...(observedFactsList.length > 0
        ? observedFactsList.map(
            (f) =>
              `- ${f.relativePath} | evidenceId=${f.evidenceId || 'ninguno'} | originId=${f.originId || 'ninguno'} | acreditada=${f.accredited ? 'SI' : 'NO'} | extracto="${f.excerpt}"`,
          )
        : ['- Ningún archivo inspeccionado todavía.']),
      `PREGUNTA_DEL_JUGADOR: "${question}"`,
    ]
      .filter(Boolean)
      .join('\n');

    const llmRes = await callExcaliburLlamaServer({
      spec: marianeSpec,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 520,
      timeoutMs: Math.min(effectiveAppLlmTimeoutMs, 60_000),
      temperature: 0.35,
      enableThinking: false,
      expectJson: true,
    });

    if (!llmRes.ok) {
      res.json({...buildFallbackPayload(llmRes.rejectReason || `http_${llmRes.status}`),studyCases:projectStudyCases(foxAnalyticalRag)});
      return;
    }

    const resolved = resolveStructuredOrLocalFallback({
      llmOk: true,
      rawText: llmRes.rawText,
      finishReason: llmRes.finishReason,
      extractJson: extractJsonFromLlmText,
      validate: (obj) => {
        const message = typeof obj.message === 'string' ? obj.message.trim() : '';
        if (!message) return null;
        return {
          message: message.slice(0, 320),
          promptQuestion:
            typeof obj.promptQuestion === 'string' && obj.promptQuestion.trim()
              ? obj.promptQuestion.trim().slice(0, 160)
              : `¿Qué comprobación de «${defaultNextCheck.slice(0, 80)}» hacemos a continuación?`,
          competingHypotheses:
            Array.isArray(obj.competingHypotheses) && obj.competingHypotheses.length > 0
              ? obj.competingHypotheses.map((h) => String(h).trim().slice(0, 200)).filter(Boolean).slice(0, 4)
              : defaultHypotheses,
          nextVerificationCheck:
            typeof obj.nextVerificationCheck === 'string' && obj.nextVerificationCheck.trim()
              ? obj.nextVerificationCheck.trim().slice(0, 200)
              : defaultNextCheck,
          unknowns:
            Array.isArray(obj.unknowns) && obj.unknowns.length > 0
              ? obj.unknowns.map((u) => String(u).trim().slice(0, 200)).filter(Boolean).slice(0, 4)
              : defaultUnknowns,
        };
      },
      localFallback: () => ({
        message: buildFallbackPayload().message,
        promptQuestion: buildFallbackPayload().promptQuestion,
        competingHypotheses: defaultHypotheses,
        nextVerificationCheck: defaultNextCheck,
        unknowns: defaultUnknowns,
      }),
      engineLabel: 'Mariane · Gemma 3 12B',
    });

    const responsePayload: MarianeConsultResponse = {
      ok: true,
      actor: 'mariane',
      modelId: 'local_gemma',
      worldId: record.worldId,
      expedienteId: record.expedienteId,
      revision: record.journeyRevision,
      journey: record.journeyRevision,
      observedFacts: observedFactsList.map(({ evidenceId, originId, relativePath, accredited }) => ({
        evidenceId,
        originId,
        relativePath,
        accredited,
      })),
      analyticalCitations,
      competingHypotheses: resolved.value.competingHypotheses,
      nextVerificationCheck: resolved.value.nextVerificationCheck,
      unknowns: resolved.value.unknowns,
      canConcludeFromEvidence,
      message: resolved.value.message,
      promptQuestion: resolved.value.promptQuestion,
      alawiseRag: alawiseAnalyticalRag.receipt,
      foxRag: foxAnalyticalRag.receipt,
      studyCases: projectStudyCases(foxAnalyticalRag),
      source: resolved.usedLocalFallback ? 'guion_local' : 'local_gemma',
      usedLocalFallback: resolved.usedLocalFallback,
      ...(resolved.fallbackReason ? { fallbackReason: resolved.fallbackReason } : {}),
    };
    res.json(responsePayload);
  });

  /**
   * Contrato descriptivo de handoff para SSH nativo (NO marcado como implementado ni probado).
   */
  app.post('/api/world/native-ssh-handoff', async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      teamId?: string;
      vmId?: string;
    };
    const sessionId = String(body.sessionId || '').trim();
    const teamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const vmId: CamelotVmId = normalizeCamelotVmId(String(body.vmId || 'psicodelica')) ?? 'psicodelica';
    if (!isValidSessionIdentifier(sessionId)) {
      res.status(400).json({ ok: false, error: 'Identificador de sesión (sessionId) inválido.' });
      return;
    }
    const verified = unifiedWorldStore.verifyMemberAccess({
      sessionId,
      teamId,
      worldToken: extractWorldToken(req),
    });
    if (!verified.ok) {
      res.status(verified.reason === 'world_not_found' ? 404 : 403).json({
        ok: false,
        reason: verified.reason,
        error: verified.message,
      });
      return;
    }
    if (vmId === 'taller') {
      const serverSession = daemonSessions.get(sanitizeSessionId(sessionId));
      if (!serverSession || !serverSession.phase2Verified || !serverSession.tallerAuthorized) {
        res.status(403).json({
          ok: false,
          reason: 'server_progression_required',
          error:
            'El Taller Fedora permanece bloqueado hasta que el servidor verifique la superación de la fase previa.',
        });
        return;
      }
    }
    await syncUnifiedWorldVmStoppedIfIdle(sessionId, teamId);
    const record = unifiedWorldStore.getRecord(sessionId, teamId) ?? verified.record;
    const status = await getCamelotSshPublicStatus(sessionId);
    const vmEntry = status.vms.find((v) => v.id === vmId);
    res.json({
      ok: true,
      implemented: false,
      nativeSshReady: false,
      handoffOnly: true,
      status: 'pending_real_native_ssh_test',
      notice:
        'El modo SSH nativo es todavía un handoff descriptivo y NO se marca como realizado hasta implementarlo y probarlo contra la VM aislada.',
      accessMode: 'native_ssh',
      world: unifiedWorldStore.toPublicView(record, sessionId),
      manifestSha256: record.manifest.manifestSha256,
      manifestSchema: SUBROOT_MANIFEST_SCHEMA,
      sshPolicy: {
        publicSshExposed: false,
        privateNetworkOnly: true,
        auth: 'ephemeral_ed25519_openssh',
        vmId,
        playerUser: vmEntry?.playerUser || (vmId === 'taller' ? 'tallerista' : 'angelito'),
      },
    });
  });

  app.get('/api/rag/status', (_req, res) => {
    res.json({
      ok: true,
      ...ragStore.getStatus(),
    });
  });

  app.get('/api/rag/manifest', (_req, res) => {
    const manifest = ragStore.loadManifest();
    res.json({
      ok: true,
      ...manifest,
    });
  });

  const handleDualRagQuery = (req: express.Request, res: express.Response) => {
    const raw = (req.method === 'POST' ? req.body : req.query) as Record<string, unknown>;
    const rawMod = String(raw?.rag_mod || '').trim();
    const rawCrp = String(raw?.rag_crp || '').trim();
    // T42 v3 security boundary: Puck's editorial RAG (`rag/puck`) is server-only, NEVER exposed to players or Mariane.
    if (
      rawCrp.toLowerCase() === 'puck' ||
      rawMod.toLowerCase() === 'puck' ||
      rawMod.toLowerCase().startsWith('puck_')
    ) {
      res.status(403).json({
        ok: false,
        reason: 'puck_rag_server_only',
        error: 'Acceso denegado: el RAG editorial de Puck es exclusivo de servidor y no puede consultarse desde cliente ni desde Mariane.',
      });
      return;
    }
    const rag_mod: QwenRagMode =
      rawMod === 'core_alawise' || rawCrp === 'core'
        ? 'core_alawise'
        : rawMod === 'qwen_formacion' || rawMod === 'mariane_formacion' || rawCrp === 'linux_foundation'
          ? 'qwen_formacion'
          : 'qwen_triage';
    const rag_crp: DualCorpusId | undefined =
      rawCrp === 'human_research' || rawCrp === 'linux_foundation' || rawCrp === 'core' ? rawCrp : undefined;
    const rag_sub = typeof raw?.rag_sub === 'string' && raw.rag_sub.trim() ? raw.rag_sub.trim().slice(0, 64) : undefined;
    const qry_txt = String(raw?.qry_txt || raw?.q || '').trim().slice(0, 480);
    const top_k = raw?.top_k !== undefined ? Number(raw.top_k) : undefined;
    const rawCom = raw?.com_flt;
    const com_flt: 0 | 1 = rawCom === 0 || rawCom === '0' || rawCom === 'false' || rawCom === false ? 0 : 1;
    const rawIncCor = raw?.inc_cor;
    const inc_cor: 0 | 1 =
      rawIncCor === 1 || rawIncCor === '1' || rawIncCor === 'true' || rawIncCor === true ? 1 : 0;

    const result = ragStore.queryDualRag({
      rag_mod,
      rag_crp,
      rag_sub,
      qry_txt,
      top_k: Number.isFinite(top_k) ? top_k : undefined,
      com_flt,
      inc_cor,
    });

    res.json({
      ok: true,
      ...result,
    });
  };

  app.get('/api/rag/query', handleDualRagQuery);
  app.post('/api/rag/query', handleDualRagQuery);

  app.get('/api/platform-config', async (_req, res) => {
    const camelotSshPublic = await getCamelotSshPublicStatus();
    res.json({
      version: APP_VERSION,
      buildId: BUILD_ID,
      sceneImageVersion: "profile-scenes-v1",
      mamaWorldPreparationVersion: "t42-mama-world-intent-v1",
      forgeProgressVersion: "tracked-recreation-v1",
      marianeOrientationVersion: "erudito-study-v1",
      alawiseClassics: {version:CLASSICS_VERSION,readings:ALAWISE_CLASSICS.length,metadataOnly:true},
      storyEngine: 'local_gpt_oss',
      analyticalEngine: 'local_gemma',
      labyrinthEngine: 'local_deepseek',
      nativeSshImplemented: false,
      modoActivo: T42_PLATFORM_MODE,
      etiquetaServidor: T42_HOST_LABEL,
      excaliburWeb: {
        dominio: fileConfig.excalibur_web?.dominio || T42_DOMAIN || 'labyrinth.t42.pro',
        emailAdmin: process.env.T42_ADMIN_EMAIL || fileConfig.excalibur_web?.emailAdmin || 'jeeves@t42.pro',
        hostsIp: fileConfig.excalibur_web?.hostsIp || '127.0.10.1',
      },
      ecosistema: {
        dominioRaiz: fileConfig.ecosistema_subdominios?.dominioRaiz || 't42.pro',
        dominioConversacional: fileConfig.ecosistema_subdominios?.dominioConversacional || ASK_JEEVES_DOMAIN,
        subdominios: fileConfig.ecosistema_subdominios?.subdominios || [],
      },
      foxPasarela: {
        dominio: fileConfig.fox_pasarela?.dominio || 'fox.t42.pro',
        url: fileConfig.fox_pasarela?.url || 'https://fox.t42.pro',
        repositorioPropio: fileConfig.fox_pasarela?.repositorioPropio !== false,
        githubUrl: fileConfig.fox_pasarela?.githubUrl || 'https://github.com/1wise/fox.t42.pro',
        libroUrl: fileConfig.fox_pasarela?.libroUrl || 'https://fox.t42.pro/libro.html',
        cazaUrl: fileConfig.fox_pasarela?.cazaUrl || 'https://fox.t42.pro/caza.html',
        jugarUrl: fileConfig.fox_pasarela?.jugarUrl || 'https://fox.t42.pro/jugar.html',
        ipxeUrl: fileConfig.fox_pasarela?.ipxeUrl || 'https://fox.t42.pro/zorro.ipxe',
        protocoloHandoff: 't42-fox-handoff-v2',
        specEndpoint: '/api/fox-handoff/spec',
        transferEndpoint: '/api/fox-handoff/transfer',
      },
      askJeeves: {
        dominio: ASK_JEEVES_DOMAIN,
        url: ASK_JEEVES_PUBLIC_URL,
        modeloEstandar: ASK_JEEVES_STANDARD_MODEL,
        pasarelaActiva: Boolean(ASK_JEEVES_API_BASE && (process.env.ASK_JEEVES_API_KEY || '').trim()),
      },
      zorroIa: {
        protocolVersion: '3.0',
        localTokenLimit: 8000,
        storyEngine: 'local_gpt_oss',
        analyticalEngine: 'local_gemma',
        labyrinthEngine: 'local_deepseek',
        triadRoles: {
          Puck: 'local_gpt_oss',
          Mariane: 'local_gemma',
          'Miniyo.v2': 'local_deepseek',
        },
        enginePermissions: buildEnginePermissionMatrix(),
        rag: ragStore.getStatus(),
        localModels: Object.keys(EXCALIBUR_LOCAL_MODELS),
        excaliburModels: Object.values(EXCALIBUR_LOCAL_MODELS),
        gemmaLocalConfigured: Boolean(EXCALIBUR_LOCAL_MODELS.local_gemma.defaultBaseUrl),
        gemmaLocalModel: EXCALIBUR_LOCAL_MODELS.local_gemma.defaultModel,
        geminiConfigured: isGeminiServerEnabled(),
        geminiModel: FOX_GEMINI_MODEL,
        defaultEngine: 'local_gpt_oss',
      },
      ovhBaremetal: {
        activo: IS_BAREMETAL_PLATFORM || Boolean(fileConfig.ovh_baremetal?.activo),
        wsSshActivo: camelotSshPublic.wsSshEnabled,
        wsSshPath: '/ws/camelot-ssh',
        gatewayArchitecture: 'dedicated_unprivileged_service',
        region: fileConfig.ovh_baremetal?.region || 'Camelot · OVH Canadá Este (BHS2)',
        dominio: fileConfig.ovh_baremetal?.dominio || 'camelot.t42.pro',
      },
      concurso: {
        nombreEvento: fileConfig.concurso?.nombreEvento || 't42 / LSDLaberinto · Proyecto AlaWise',
        buzon: fileConfig.concurso?.buzon || 'pasarela@alawise.es',
      },
      repositorio: {
        githubUrl: fileConfig.repositorio?.githubUrl || 'https://github.com/1wise/labyrinth.t42.pro',
        ramaPrincipal: fileConfig.repositorio?.ramaPrincipal || 'main',
        subdirectorioWeb: fileConfig.repositorio?.subdirectorioWeb ?? '',
        urlEspacioWeb:
          fileConfig.repositorio?.urlEspacioWeb ||
          'https://github.com/1wise/labyrinth.t42.pro',
      },
    });
  });

  // ── Protocolo t42-fox-handoff-v2: Almacén servidor-a-servidor para libro entero + equipo + datos futuros ──
  interface StoredFoxBookChapter {
    id?: string;
    title: string;
    content: string;
    choice?: string;
  }

  interface StoredFoxHandoffPayload {
    schemaVersion: 't42-fox-handoff-v2';
    handoffId: string;
    sourceServer: string;
    receivedAt: string;
    expiresAt: string;
    clave?: string;
    sello?: string;
    receta?: string;
    estacion?: string;
    alias?: string;
    bookTitle?: string;
    bookEdition?: string;
    bookFullText?: string;
    bookChapters?: StoredFoxBookChapter[];
    bookChoices?: string[];
    teamName?: string;
    teamMembers?: string[];
    extraData?: Record<string, unknown>;
  }

  const FOX_HANDOFF_TTL_MS = 12 * 60 * 60 * 1000;
  const MAX_STORED_HANDOFFS = 200;
  const foxHandoffStore = new Map<string, { data: StoredFoxHandoffPayload; expiresAtMs: number }>();

  const pruneExpiredHandoffs = () => {
    const now = Date.now();
    for (const [id, entry] of foxHandoffStore.entries()) {
      if (entry.expiresAtMs <= now) {
        foxHandoffStore.delete(id);
      }
    }
    while (foxHandoffStore.size > MAX_STORED_HANDOFFS) {
      const oldestKey = foxHandoffStore.keys().next().value;
      if (!oldestKey) break;
      foxHandoffStore.delete(oldestKey);
    }
  };

  const sanitizeExtraData = (raw: unknown, depth = 0): Record<string, unknown> | undefined => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || depth > 3) return undefined;
    const out: Record<string, unknown> = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (count >= 40) break;
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const safeKey = String(k).trim().slice(0, 64);
      if (!safeKey) continue;
      if (safeKey === 'formacionV3') { out[safeKey] = projectFoxFormativeReceipt(v); count++; continue; }
      if (typeof v === 'string') {
        out[safeKey] = v.slice(0, 1200);
        count++;
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        out[safeKey] = v;
        count++;
      } else if (typeof v === 'boolean' || v === null) {
        out[safeKey] = v;
        count++;
      } else if (Array.isArray(v)) {
        out[safeKey] = v
          .slice(0, 24)
          .map((item) =>
            typeof item === 'string'
              ? item.slice(0, 240)
              : typeof item === 'number' || typeof item === 'boolean'
                ? item
                : String(item ?? '').slice(0, 200),
          );
        count++;
      } else if (typeof v === 'object') {
        const nested = sanitizeExtraData(v, depth + 1);
        if (nested && Object.keys(nested).length > 0) {
          out[safeKey] = nested;
          count++;
        }
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };

  const pickFirstStr = (...vals: unknown[]): string => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  const normalizeIncomingFoxHandoff = (
    rawBody: Record<string, unknown>,
    fallbackSource: string,
  ): StoredFoxHandoffPayload => {
    const bookObj =
      (rawBody.libro && typeof rawBody.libro === 'object' && !Array.isArray(rawBody.libro)
        ? (rawBody.libro as Record<string, unknown>)
        : rawBody.book && typeof rawBody.book === 'object' && !Array.isArray(rawBody.book)
          ? (rawBody.book as Record<string, unknown>)
          : rawBody.fullBook && typeof rawBody.fullBook === 'object' && !Array.isArray(rawBody.fullBook)
            ? (rawBody.fullBook as Record<string, unknown>)
            : null) || {};

    const teamObj =
      (rawBody.equipo && typeof rawBody.equipo === 'object' && !Array.isArray(rawBody.equipo)
        ? (rawBody.equipo as Record<string, unknown>)
        : rawBody.team && typeof rawBody.team === 'object' && !Array.isArray(rawBody.team)
          ? (rawBody.team as Record<string, unknown>)
          : null) || {};

    const rawChapters = Array.isArray(rawBody.bookChapters)
      ? rawBody.bookChapters
      : Array.isArray(rawBody.capitulos)
        ? rawBody.capitulos
        : Array.isArray(rawBody.sections)
          ? rawBody.sections
          : Array.isArray(rawBody.entries)
            ? rawBody.entries
            : Array.isArray(bookObj.chapters)
              ? bookObj.chapters
              : Array.isArray(bookObj.capitulos)
                ? bookObj.capitulos
                : Array.isArray(bookObj.pages)
                  ? bookObj.pages
                  : Array.isArray(bookObj.paginas)
                    ? bookObj.paginas
                    : Array.isArray(bookObj.sections)
                      ? bookObj.sections
                      : Array.isArray(bookObj.scenes)
                        ? bookObj.scenes
                        : Array.isArray(bookObj.entries)
                          ? bookObj.entries
                          : Array.isArray(bookObj.history)
                            ? bookObj.history
                            : [];

    const bookChapters: StoredFoxBookChapter[] = [];
    for (let i = 0; i < rawChapters.length && bookChapters.length < 160; i++) {
      const ch = rawChapters[i];
      if (typeof ch === 'string' && ch.trim()) {
        bookChapters.push({
          id: `cap-${i + 1}`,
          title: `Capítulo ${i + 1}`,
          content: ch.trim().slice(0, 8000),
        });
      } else if (ch && typeof ch === 'object') {
        const c = ch as Record<string, unknown>;
        const content = pickFirstStr(c.content, c.texto, c.body, c.cuerpo, c.text, c.contenido);
        const title = pickFirstStr(c.title, c.titulo, c.heading) || `Capítulo ${i + 1}`;
        const choice = pickFirstStr(c.choice, c.eleccion, c.decision);
        if (content || title) {
          bookChapters.push({
            id: pickFirstStr(c.id) || `cap-${i + 1}`,
            title: title.slice(0, 140),
            content: content.slice(0, 8000),
            ...(choice ? { choice: choice.slice(0, 160) } : {}),
          });
        }
      }
    }

    const rawFullText = pickFirstStr(
      rawBody.bookFullText,
      rawBody.libroCompleto,
      rawBody.textoCompleto,
      rawBody.fullText,
      typeof rawBody.libro === 'string' ? rawBody.libro : '',
      typeof rawBody.book === 'string' ? rawBody.book : '',
      bookObj.fullText,
      bookObj.textoCompleto,
      bookObj.text,
      bookObj.texto,
      bookObj.markdown,
      bookObj.content,
      bookObj.contenido,
    );

    const synthesizedFullText =
      rawFullText ||
      (bookChapters.length > 0
        ? bookChapters
            .map((c, idx) => `## ${idx + 1}. ${c.title}\n${c.content}${c.choice ? `\n[Elección: ${c.choice}]` : ''}`)
            .join('\n\n')
        : '');

    const rawChoices = Array.isArray(rawBody.bookChoices)
      ? rawBody.bookChoices
      : Array.isArray(rawBody.elecciones)
        ? rawBody.elecciones
        : Array.isArray(bookObj.choices)
          ? bookObj.choices
          : Array.isArray(bookObj.elecciones)
            ? bookObj.elecciones
            : Array.isArray(bookObj.decisions)
              ? bookObj.decisions
              : [];
    const bookChoices = rawChoices
      .map((x) => String(x ?? '').trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 160);

    const rawMembers = Array.isArray(rawBody.teamMembers)
      ? rawBody.teamMembers
      : Array.isArray(rawBody.integrantes)
        ? rawBody.integrantes
        : Array.isArray(rawBody.jugadores)
          ? rawBody.jugadores
          : Array.isArray(teamObj.members)
            ? teamObj.members
            : Array.isArray(teamObj.integrantes)
              ? teamObj.integrantes
              : Array.isArray(teamObj.jugadores)
                ? teamObj.jugadores
                : Array.isArray(teamObj.players)
                  ? teamObj.players
                  : typeof rawBody.teamMembers === 'string'
                    ? rawBody.teamMembers.split(/[,;\n]/)
                    : [];
    const teamMembers = rawMembers
      .map((m) =>
        typeof m === 'string'
          ? m.trim().slice(0, 64)
          : m && typeof m === 'object'
            ? pickFirstStr((m as Record<string, unknown>).name, (m as Record<string, unknown>).alias, (m as Record<string, unknown>).nombre).slice(0, 64)
            : '',
      )
      .filter(Boolean)
      .slice(0, 24);

    const teamName = pickFirstStr(
      rawBody.teamName,
      rawBody.nombreEquipo,
      rawBody.nombre_equipo,
      typeof rawBody.equipo === 'string' ? rawBody.equipo : '',
      typeof rawBody.team === 'string' ? rawBody.team : '',
      teamObj.name,
      teamObj.nombre,
    ).slice(0, 96);

    const bookTitle = pickFirstStr(
      rawBody.bookTitle,
      rawBody.tituloLibro,
      rawBody.titulo_libro,
      bookObj.title,
      bookObj.titulo,
    ).slice(0, 160);

    const bookEdition = pickFirstStr(
      rawBody.bookEdition,
      rawBody.edicion,
      rawBody.version,
      bookObj.edition,
      bookObj.edicion,
      bookObj.version,
    ).slice(0, 96);

    const rawRoomCode = pickFirstStr(
      rawBody.roomCode,
      rawBody.room_code,
      rawBody.sala,
      teamObj.roomCode,
      teamObj.sala,
    ).slice(0, 32);

    const rawExtra =
      rawBody.extraData ??
      rawBody.datosExtra ??
      rawBody.metadata ??
      rawBody.extra ??
      bookObj.extraData ??
      undefined;
    const sanitizedExtra = sanitizeExtraData(rawExtra);
    const extraData = rawRoomCode
      ? { ...(sanitizedExtra || {}), roomCode: rawRoomCode }
      : sanitizedExtra;

    const handoffId = `hx_${crypto.randomBytes(10).toString('hex')}`;
    const now = Date.now();
    return {
      schemaVersion: 't42-fox-handoff-v2',
      handoffId,
      sourceServer: pickFirstStr(rawBody.sourceServer, rawBody.origen, fallbackSource).slice(0, 120) || 'fox.t42.pro',
      receivedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + FOX_HANDOFF_TTL_MS).toISOString(),
      clave:
        pickFirstStr(
          rawBody.clave,
          rawBody.clave_libro,
          rawBody.bookKey,
          rawBody.book_key,
          rawBody.bookKeyGrouped,
          rawBody.foxKey,
          rawBody.fox_key,
          rawBody.key,
          bookObj.clave,
          bookObj.key,
          bookObj.bookKey,
        ).slice(0, 220) || undefined,
      sello: pickFirstStr(rawBody.sello, rawBody.seal, rawBody.ticketSeal).slice(0, 48) || undefined,
      receta: pickFirstStr(rawBody.receta, rawBody.recipe).slice(0, 48) || undefined,
      estacion: pickFirstStr(rawBody.estacion, rawBody.station, rawBody.stationName).slice(0, 96) || undefined,
      alias:
        pickFirstStr(
          rawBody.alias,
          rawBody.viajero,
          rawBody.travelerAlias,
          rawBody.usuario,
          rawBody.username,
          rawBody.player,
          rawBody.nombre_usuario,
        ).slice(0, 64) || undefined,
      bookTitle: bookTitle || undefined,
      bookEdition: bookEdition || undefined,
      bookFullText: synthesizedFullText ? synthesizedFullText.slice(0, 500_000) : undefined,
      bookChapters: bookChapters.length > 0 ? bookChapters : undefined,
      bookChoices: bookChoices.length > 0 ? bookChoices : undefined,
      teamName: teamName || undefined,
      teamMembers: teamMembers.length > 0 ? teamMembers : undefined,
      extraData,
    };
  };

  app.post('/api/fox-handoff/transfer', (req, res) => {
    const sharedSecret = (process.env.T42_HANDOFF_SHARED_SECRET || '').trim();
    if (sharedSecret) {
      const provided = String(req.headers['x-t42-handoff-token'] || '').trim();
      const sameOrigin = !req.headers.origin || req.headers.origin.includes(req.get('host') || '');
      if (!sameOrigin && provided !== sharedSecret) {
        res.status(401).json({ ok: false, error: 'Token X-T42-Handoff-Token inválido para transferencia servidor-a-servidor.' });
        return;
      }
    }

    const rawBody = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const fallbackSource = typeof req.headers.origin === 'string' ? req.headers.origin : 'server-to-server';
    const normalized = normalizeIncomingFoxHandoff(rawBody, fallbackSource);

    if (
      !normalized.clave &&
      !normalized.sello &&
      !normalized.bookFullText &&
      !(normalized.bookChapters && normalized.bookChapters.length > 0)
    ) {
      res.status(400).json({
        ok: false,
        error: 'Envía al menos la clave/sello de Fox o el contenido completo del libro (bookFullText / bookChapters / libro).',
      });
      return;
    }

    pruneExpiredHandoffs();
    foxHandoffStore.set(normalized.handoffId, {
      data: normalized,
      expiresAtMs: Date.now() + FOX_HANDOFF_TTL_MS,
    });

    const publicBase =
      fileConfig.excalibur_web?.urlPublica ||
      `https://${fileConfig.excalibur_web?.dominio || T42_DOMAIN || 'labyrinth.t42.pro'}`;
    const redirectPath = `/?from=fox&handoff_id=${encodeURIComponent(normalized.handoffId)}&auto=1`;

    res.status(201).json({
      ok: true,
      protocol: 't42-fox-handoff-v2',
      handoffId: normalized.handoffId,
      expiresAt: normalized.expiresAt,
      redirectPath,
      redirectUrl: `${publicBase.replace(/\/$/, '')}${redirectPath}`,
      summary: {
        hasBookKey: Boolean(normalized.clave),
        bookKey: normalized.clave || null,
        bookTitle: normalized.bookTitle || null,
        bookChars: normalized.bookFullText?.length || 0,
        chaptersCount: normalized.bookChapters?.length || 0,
        choicesCount: normalized.bookChoices?.length || 0,
        teamName: normalized.teamName || null,
        teamMembersCount: normalized.teamMembers?.length || 0,
        extraDataKeys: normalized.extraData ? Object.keys(normalized.extraData) : [],
      },
    });
  });

  app.get('/api/fox-handoff/transfer/:handoffId', (req, res) => {
    const handoffId = String(req.params.handoffId || '').trim();
    if (!/^hx_[a-f0-9]{16,32}$/i.test(handoffId)) {
      res.status(400).json({ ok: false, error: 'Identificador handoff_id con formato inválido.' });
      return;
    }
    pruneExpiredHandoffs();
    const entry = foxHandoffStore.get(handoffId);
    if (!entry) {
      res.status(404).json({
        ok: false,
        error: 'Transferencia t42-fox-handoff-v2 no encontrada o caducada. Reenvía el libro desde fox.t42.pro o adjúntalo manualmente en la pasarela.',
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      protocol: 't42-fox-handoff-v2',
      handoffId,
      payload: entry.data,
    });
  });

  app.get('/api/fox-handoff/spec', (_req, res) => {
    res.json({
      protocol: 't42-fox-handoff-v2',
      backwardsCompatibleWith: ['t42-fox-handoff-v1'],
      prerequisiteOrigin: fileConfig.fox_pasarela?.url || 'https://fox.t42.pro',
      alternativeFoxOrigin: fileConfig.fox_pasarela?.urlAlternativa || 'https://fox.malapinta.es',
      independentRepositories: {
        separated: fileConfig.fox_pasarela?.repositorioPropio !== false,
        foxRepo: fileConfig.fox_pasarela?.githubUrl || 'https://github.com/1wise/fox.t42.pro',
        foxBranch: fileConfig.fox_pasarela?.ramaOrigen || 'edicion/aventuras-0.7.0',
        foxVersion: fileConfig.fox_pasarela?.versionEsperada || '0.7.1',
        labyrinthRepo: fileConfig.repositorio?.githubUrl || 'https://github.com/1wise/labyrinth.t42.pro',
        labyrinthBranch: fileConfig.repositorio?.ramaPrincipal || 'main',
        labyrinthWebSubdir: fileConfig.repositorio?.subdirectorioWeb ?? '',
      },
      trustedOrigins: fileConfig.fox_pasarela?.origenesConfianza || [
        'https://fox.t42.pro',
        'https://fox.malapinta.es',
        'https://camelot.t42.pro',
        'https://pxe.t42.pro',
        'https://t42.pro',
      ],
      serverToServerTransferV2: {
        recommended: true,
        why: 'Evita truncar el libro entero en la URL y admite campos extensibles para futuras versiones (equipo, capítulos, elecciones y extraData).',
        step1PostEndpoint: 'POST /api/fox-handoff/transfer',
        step2RedirectBrowserTo: 'https://labyrinth.t42.pro/?from=fox&handoff_id=<handoffId>&auto=1',
        step3FetchEndpoint: 'GET /api/fox-handoff/transfer/:handoffId',
        maxBodyLimit: '2mb',
        ttlHours: 12,
        exampleRequestBody: {
          clave: 'F7-4A2B1C3D-12431234',
          alias: 'viajero',
          estacion: 'Estacion 4.3',
          equipo: {
            nombre: 'Escuadra Norte',
            integrantes: ['Ana', 'Luis', 'Marta'],
          },
          libro: {
            titulo: 'La caza del zorro · Edición personal',
            edicion: 'fox-0.7.0',
            textoCompleto: 'Texto íntegro del libro generado en la pasarela...',
            capitulos: [{ id: 'cap-1', title: 'El umbral', content: '...', choice: 'Observar la persiana' }],
            elecciones: ['1', '2', '4', '3'],
          },
          datosExtra: {
            versionPasarela: '0.7.0',
            perfilSugerido: 'systems',
            notasFuturas: 'Objeto abierto para cualquier dato recopilado en futuras versiones',
          },
        },
      },
      asyncLabyrinthTransitionForge: {
        startEndpoint: 'POST /api/labyrinth-transition/forge',
        pollEndpoint: 'GET /api/labyrinth-transition/status/:jobId',
        why: 'Genera un guion nuevo y auténtico adaptado al usuario, equipo y libro completo al cruzar al laberinto, sin sufrir cortes 504 de Nginx aunque los motores locales tarden varios minutos.',
      },
      acceptedKeyFormats: {
        fox_070: 'F7-<8 HEX> o F7-<8 HEX>-<[1-4]{1,8}> (La caza del zorro 0.7.0 · libro.html / caza.html)',
        cuervo_060: 'G<[1-4]{1,8}> (Fox Malapinta 0.6.0 · La hora del cuervo · cuervo.html / gemma.ipxe, ej. G11211121)',
        domingo_042: '<[1-4]{4,160}> (El domingo robado 0.4.2 · domingo.html / zorro.ipxe, demo 1423142 3142)',
      },
      privacyBoundary:
        'Las claves portables y el libro transmitido solo personalizan el guion literario y formativo de la partida en el servidor local, sin diagnóstico clínico ni telemetría externa.',
      queryOrHashHandoff: {
        exampleServerTransferV2: 'https://labyrinth.t42.pro/?from=fox&handoff_id=hx_0123456789abcdef0123&auto=1',
        exampleFox070Key: 'https://labyrinth.t42.pro/?from=fox&clave=F7-4A2B1C3D-12431234&alias=viajero&auto=1',
        exampleCuervoKey: 'https://labyrinth.t42.pro/?from=fox&clave=G11211121&alias=viajero&auto=1',
        exampleBookKey: 'https://labyrinth.t42.pro/?from=fox&clave=12341234123&alias=viajero&auto=1',
        exampleGardenTicket:
          'https://labyrinth.t42.pro/?from=fox&sello=mano&receta=AUX-R2&estacion=Estacion+4.3&auto=1',
        acceptedSeals: ['mano', 'golpes', 'freno', 'II', '∷', '✳'],
        requiredRecipeForTicket: 'AUX-R2',
      },
      iframePostMessage: {
        readyEventFromLabyrinth: {
          type: 't42:labyrinth-ready',
          version: APP_VERSION,
          protocol: 't42-fox-handoff-v2',
          accepts: ['server-transfer', 'query', 'postMessage'],
        },
        handoffEventFromFox: {
          type: 't42:fox-handoff',
          clave: 'F7-4A2B1C3D-12431234 | G11211121 | 1423142 3142',
          sello: 'mano | golpes | freno',
          receta: 'AUX-R2',
          estacion: 'opcional',
          alias: 'opcional',
          equipo: { nombre: 'opcional', integrantes: ['opcional'] },
          libro: { titulo: 'opcional', textoCompleto: 'libro entero', capitulos: [], elecciones: [] },
          datosExtra: {},
          autoEnter: true,
        },
      },
    });
  });

  app.get('/api/download/config-template', (_req, res) => {
    const configPath = path.resolve(__dirname, 'config.json');
    try {
      const content = fs.readFileSync(configPath, 'utf-8');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="config.json"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(content);
    } catch {
      res.status(404).json({ error: 'No se encontró config.json en el servidor.' });
    }
  });

  app.get('/api/download/excalibur-local-script', (_req, res) => {
    const scriptPath = path.resolve(__dirname, 'deploy', 'excalibur', 'desactivar-gemini-excalibur.sh');
    try {
      const content = fs.readFileSync(scriptPath, 'utf-8');
      res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="desactivar-gemini-excalibur.sh"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(content);
    } catch {
      res.status(404).json({ error: 'No se encontró el script desactivar-gemini-excalibur.sh en el servidor.' });
    }
  });

  app.get('/api/download/project-zip', (req, res) => {
    try {
      const requestedScope = req.query.scope === 'web' ? 'web' : 'full';
      const { buffer, fileCount, includesDist, scope } = buildCleanProjectZip(__dirname, {
        scope: requestedScope,
      });
      const filename = scope === 'web' ? 'labyrinth.t42.pro-web.zip' : 'labyrinth.t42.pro-full.zip';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-T42-Zip-Files', String(fileCount));
      res.setHeader('X-T42-Zip-Dist', includesDist ? 'included' : 'source-only');
      res.setHeader('X-T42-Zip-Scope', scope);
      res.send(buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo empaquetar el archivo ZIP del proyecto.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/download/git-release-script', (req, res) => {
    const rawBranch = typeof req.query.branch === 'string' ? req.query.branch.trim() : '';
    const rawTag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
    const rawRepoDir = typeof req.query.repoDir === 'string' ? req.query.repoDir.trim() : '';
    const rawZipPath = typeof req.query.zipPath === 'string' ? req.query.zipPath.trim() : '';

    const defaultBranch = `edicion/excalibur-${APP_VERSION}`;
    const defaultTag = `v${APP_VERSION}`;
    const defaultRepoDir = '~/labyrinth.t42.pro';
    const defaultZipPath = '~/Downloads/labyrinth.t42.pro-full.zip';

    const newBranch = rawBranch || defaultBranch;
    const releaseTag = req.query.tag === '' ? '' : rawTag || defaultTag;
    const repoDir = rawRepoDir || defaultRepoDir;
    const zipPath = rawZipPath || defaultZipPath;

    const isSafeGitBranch = (val: string) =>
      /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(val) &&
      !val.includes('..') &&
      !val.includes('//') &&
      !val.includes('@{') &&
      !val.endsWith('/') &&
      !val.endsWith('.') &&
      !val.endsWith('.lock');

    const isSafeGitTag = (val: string) =>
      val === '' ||
      (/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(val) && !val.includes('..') && !val.endsWith('.'));

    const isSafePosixPath = (val: string) =>
      /^(~\/|\/|\.\.?\/)?[A-Za-z0-9._/-]{1,160}$/.test(val) && !val.includes('..');

    if (!isSafeGitBranch(newBranch)) {
      res.status(400).json({
        error: 'Nombre de rama no válido. Usa solo letras, números, puntos, guiones o barras (ej.: edicion/excalibur-2.9.0 o main).',
      });
      return;
    }
    if (!isSafeGitTag(releaseTag)) {
      res.status(400).json({
        error: 'Nombre de etiqueta no válido. Usa un formato como v2.9.0 (solo letras, números, puntos o guiones).',
      });
      return;
    }
    if (!isSafePosixPath(repoDir) || !isSafePosixPath(zipPath)) {
      res.status(400).json({
        error: 'Ruta local no válida. Usa rutas sin espacios ni caracteres especiales (ej.: ~/labyrinth.t42.pro).',
      });
      return;
    }

    const rawGithubUrl = (fileConfig.repositorio?.githubUrl || 'https://github.com/1wise/labyrinth.t42.pro').replace(/\/+$/, '');
    const githubUrl = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(rawGithubUrl)
      ? rawGithubUrl
      : 'https://github.com/1wise/labyrinth.t42.pro';

    const rawBaseBranch = fileConfig.repositorio?.ramaPrincipal || 'main';
    const baseBranch = isSafeGitBranch(rawBaseBranch) ? rawBaseBranch : 'main';

    const commitLabel = releaseTag || `v${APP_VERSION}`;

    const scriptLines = [
      '#!/usr/bin/env bash',
      '# =============================================================================',
      `# Repoblador completo de raiz para ${githubUrl}`,
      `# Rama destino: ${newBranch} | Etiqueta: ${releaseTag || '(sin etiqueta)'} | Alcance: RAIZ COMPLETA`,
      '# Sustituye archivos obsoletos (incluyendo antiguo web/) y publica app + RAG +',
      '# daemons systemd + Nginx + Caddyfile + logrotate + sysctl para Excalibur live.',
      '# Conserva intactos .git/, .env, config.local.json y 1wise/fox.t42.pro (repo aparte).',
      '# Uso: bash ~/Downloads/actualizar-labyrinth.sh',
      '# =============================================================================',
      'set -euo pipefail',
      '',
      `REPO_URL='${githubUrl}.git'`,
      `REPO_WEB_URL='${githubUrl}'`,
      `BASE_BRANCH='${baseBranch}'`,
      `NEW_BRANCH='${newBranch}'`,
      `RELEASE_TAG='${releaseTag}'`,
      `REPO_DIR='${repoDir}'`,
      `ZIP_PATH='${zipPath}'`,
      `COMMIT_MSG='release(excalibur): ${commitLabel} repoblacion completa de raiz, daemons systemd, Nginx, servicios live y RAG asimetrico'`,
      '',
      'expand_tilde() {',
      '  local p="$1"',
      '  if [[ "$p" == "~" ]]; then',
      '    printf "%s" "$HOME"',
      '  elif [[ "$p" == "~/"* ]]; then',
      '    printf "%s/%s" "$HOME" "${p#~/}"',
      '  else',
      '    printf "%s" "$p"',
      '  fi',
      '}',
      '',
      'REPO_DIR="$(expand_tilde "$REPO_DIR")"',
      'ZIP_PATH="$(expand_tilde "$ZIP_PATH")"',
      '',
      'for cmd in git unzip cp find mktemp; do',
      '  if ! command -v "$cmd" >/dev/null 2>&1; then',
      '    echo "ERROR: Falta el comando requerido: $cmd" >&2',
      '    exit 1',
      '  fi',
      'done',
      '',
      'if [[ ! -f "$ZIP_PATH" ]]; then',
      '  if [[ -f "./labyrinth.t42.pro-full.zip" ]]; then',
      '    ZIP_PATH="$(pwd)/labyrinth.t42.pro-full.zip"',
      '  elif [[ -f "$HOME/Downloads/labyrinth.t42.pro-full.zip" ]]; then',
      '    ZIP_PATH="$HOME/Downloads/labyrinth.t42.pro-full.zip"',
      '  else',
      '    echo "ERROR: No encuentro el archivo ZIP completo en: $ZIP_PATH" >&2',
      '    echo "Descarga primero labyrinth.t42.pro-full.zip desde la pestana Guia y Descarga." >&2',
      '    exit 1',
      '  fi',
      'fi',
      '',
      'echo "==> ZIP completo detectado: $ZIP_PATH"',
      '',
      'if [[ -d "$REPO_DIR/.git" ]]; then',
      '  echo "==> Repositorio local encontrado en $REPO_DIR"',
      '  cd "$REPO_DIR"',
      '  git fetch --all --tags',
      'elif [[ ! -e "$REPO_DIR" ]]; then',
      '  echo "==> Clonando $REPO_URL en $REPO_DIR ..."',
      '  git clone "$REPO_URL" "$REPO_DIR"',
      '  cd "$REPO_DIR"',
      '  git fetch --all --tags',
      'else',
      '  echo "ERROR: $REPO_DIR existe pero no es un repositorio Git." >&2',
      '  echo "Elige otra carpeta local en el asistente o mueve esa carpeta." >&2',
      '  exit 1',
      'fi',
      '',
      'if git show-ref --verify --quiet "refs/heads/$NEW_BRANCH"; then',
      '  echo "==> Cambiando a la rama local existente: $NEW_BRANCH"',
      '  git checkout "$NEW_BRANCH"',
      'elif git show-ref --verify --quiet "refs/remotes/origin/$NEW_BRANCH"; then',
      '  echo "==> Creando seguimiento local de origin/$NEW_BRANCH"',
      '  git checkout -b "$NEW_BRANCH" "origin/$NEW_BRANCH"',
      'else',
      '  START_POINT="HEAD"',
      '  if git show-ref --verify --quiet "refs/remotes/origin/$BASE_BRANCH"; then',
      '    START_POINT="origin/$BASE_BRANCH"',
      '  elif git show-ref --verify --quiet "refs/remotes/origin/main"; then',
      '    START_POINT="origin/main"',
      '  fi',
      '  echo "==> Creando nueva rama $NEW_BRANCH desde $START_POINT ..."',
      '  git checkout -b "$NEW_BRANCH" "$START_POINT"',
      'fi',
      '',
      'TMP_DIR="$(mktemp -d)"',
      'BACKUP_DIR="$(mktemp -d)"',
      'cleanup() {',
      '  rm -rf "$TMP_DIR" "$BACKUP_DIR"',
      '}',
      'trap cleanup EXIT',
      '',
      'unzip -q -o "$ZIP_PATH" -d "$TMP_DIR"',
      'if [[ -d "$TMP_DIR/labyrinth.t42.pro" ]]; then',
      '  SRC_ROOT="$TMP_DIR/labyrinth.t42.pro"',
      'elif [[ -f "$TMP_DIR/package.json" ]]; then',
      '  SRC_ROOT="$TMP_DIR"',
      'else',
      '  echo "ERROR: El ZIP no contiene el arbol completo de labyrinth.t42.pro (falta package.json)." >&2',
      '  exit 1',
      'fi',
      '',
      'for local_file in .env config.local.json catalog.local.json; do',
      '  if [[ -f "$local_file" ]]; then',
      '    cp -p "$local_file" "$BACKUP_DIR/$local_file"',
      '  elif [[ -f "web/$local_file" ]]; then',
      '    cp -p "web/$local_file" "$BACKUP_DIR/$local_file"',
      '  fi',
      'done',
      '',
      'echo "==> Limpiando arbol obsoleto en la raiz (conservando .git/) ..."',
      'find . -mindepth 1 -maxdepth 1 ! -name ".git" -exec rm -rf {} +',
      '',
      'echo "==> Repoblando raiz completa (app + RAG + deploy/excalibur daemons/nginx/services) ..."',
      'cp -a "$SRC_ROOT/." .',
      '',
      'for local_file in .env config.local.json catalog.local.json; do',
      '  if [[ -f "$BACKUP_DIR/$local_file" ]]; then',
      '    cp -p "$BACKUP_DIR/$local_file" "$local_file"',
      '  fi',
      'done',
      '',
      'git add -A',
      'git status -s',
      '',
      'if git diff --cached --quiet; then',
      '  echo "==> No hay cambios nuevos respecto a la rama $NEW_BRANCH."',
      'else',
      '  git commit -m "$COMMIT_MSG"',
      'fi',
      '',
      'TAG_CREATED=0',
      'if [[ -n "$RELEASE_TAG" ]]; then',
      '  if git rev-parse -q --verify "refs/tags/$RELEASE_TAG" >/dev/null; then',
      '    echo "==> La etiqueta $RELEASE_TAG ya existe localmente; se conserva intacta."',
      '  else',
      '    git tag -a "$RELEASE_TAG" -m "$COMMIT_MSG"',
      '    TAG_CREATED=1',
      '    echo "==> Etiqueta creada: $RELEASE_TAG"',
      '  fi',
      'fi',
      '',
      'echo "==> Publicando rama $NEW_BRANCH en origin ..."',
      'git push -u origin "$NEW_BRANCH"',
      'if [[ "$TAG_CREATED" -eq 1 ]]; then',
      '  echo "==> Publicando etiqueta $RELEASE_TAG en origin ..."',
      '  git push origin "$RELEASE_TAG"',
      'fi',
      '',
      'echo ""',
      'echo "Listo. Repositorio completo repoblado en $REPO_WEB_URL"',
      'echo "  Rama:     $NEW_BRANCH"',
      'if [[ -n "$RELEASE_TAG" ]]; then',
      '  echo "  Etiqueta: $RELEASE_TAG"',
      '  echo "  Release:  $REPO_WEB_URL/releases/new?tag=$RELEASE_TAG"',
      'fi',
      'echo "  En Excalibur live (sin Docker):"',
      'echo "    sudo bash deploy/excalibur/install-daemons.sh --all"',
      'echo "  Abrir PR: $REPO_WEB_URL/compare/$BASE_BRANCH...$NEW_BRANCH?expand=1"',
      '',
    ].join('\n');

    res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="actualizar-labyrinth.sh"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(scriptLines);
  });

  const resolvePublicBaseUrl = (req: express.Request): string => {
    const envUrl = process.env.APP_URL;
    if (envUrl && envUrl !== 'MY_APP_URL') {
      return envUrl.replace(/\/+$/, '');
    }
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
    if (host && !host.startsWith('localhost') && !host.startsWith('127.')) {
      return `${proto}://${host}`;
    }
    if (T42_CONFIG_PUBLIC_URL) {
      return T42_CONFIG_PUBLIC_URL.replace(/\/+$/, '');
    }
    return `${proto}://${host}`;
  };

  /**
   * Bare-metal iPXE ROMs frequently lack modern TLS root bundles and boot over plain HTTP (:80).
   * Respect T42_IPXE_URL (or config.json ovh_baremetal.ipxeHttpUrl) when explicitly set,
   * or preserve plain HTTP if the incoming PXE request arrived over HTTP behind the reverse proxy.
   */
  const resolveIpxeBaseUrl = (req: express.Request): string => {
    const explicitIpxe = (process.env.T42_IPXE_URL || T42_CONFIG_IPXE_URL).trim();
    if (explicitIpxe) {
      return explicitIpxe.replace(/\/+$/, '');
    }
    const incomingProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const incomingHost =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
    if (incomingProto === 'http') {
      return `http://${incomingHost}`;
    }
    return resolvePublicBaseUrl(req);
  };

  // ── Two Live Daemons powering interactive t42.ipxe treasure hunt ────────────
  // Daemon 1: aux-pasarela-d (María's AUX/PXE dossier & seal issuer)
  // Daemon 2: cronista-espejo-d (Alpine mirror pulse & SSH 2222 gatekeeper)
  interface DaemonWireEvent {
    id: string;
    timestamp: string;
    daemon: 'aux-pasarela-d' | 'cronista-espejo-d';
    level: 'info' | 'ok' | 'warn';
    message: string;
  }

  interface DaemonSessionState {
    sessionId: string;
    lookCount: number;
    inspectedR17: boolean;
    d1Token: string | null;
    d2Ticket: string | null;
    d1Status: 'esperando' | 'cotejando' | 'sello_emitido';
    d2Status: 'vigilando' | 'interviniendo' | 'puerta_abierta';
    /** Server-verified Phase 2 completion (cannot be forged via browser booleans). */
    phase2Verified: boolean;
    /** Server-authoritative unlock flag for the isolated Taller Fedora VM. */
    tallerAuthorized: boolean;
    lastStep: string;
    lastTouchedAt: number;
    events: DaemonWireEvent[];
  }

  const MAX_DAEMON_SESSIONS = MAX_DAEMON_SESSIONS_CFG;
  const DAEMON_SESSION_TTL_MS = 1000 * 60 * 60 * DAEMON_TTL_HOURS_CFG;
  const daemonSessions = new Map<string, DaemonSessionState>();

  const pruneDaemonSessions = () => {
    const now = Date.now();
    for (const [key, session] of daemonSessions.entries()) {
      if (now - session.lastTouchedAt > DAEMON_SESSION_TTL_MS) {
        daemonSessions.delete(key);
      }
    }
    while (daemonSessions.size >= MAX_DAEMON_SESSIONS) {
      const oldestKey = daemonSessions.keys().next().value;
      if (!oldestKey) break;
      daemonSessions.delete(oldestKey);
    }
  };

  const sanitizeSessionId = (raw: unknown): string => {
    if (typeof raw !== 'string') return 'baremetal-default';
    const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    return cleaned || 'baremetal-default';
  };

  const nowShort = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const getOrCreateDaemonSession = (sessionId: string): DaemonSessionState => {
    const existing = daemonSessions.get(sessionId);
    if (existing) {
      existing.lastTouchedAt = Date.now();
      return existing;
    }
    pruneDaemonSessions();
    const created: DaemonSessionState = {
      sessionId,
      lookCount: 1,
      inspectedR17: false,
      d1Token: null,
      d2Ticket: null,
      d1Status: 'esperando',
      d2Status: 'vigilando',
      phase2Verified: false,
      tallerAuthorized: false,
      lastStep: 'inicio',
      lastTouchedAt: Date.now(),
      events: [
        {
          id: `d1_boot_${Date.now()}`,
          timestamp: nowShort(),
          daemon: 'aux-pasarela-d',
          level: 'info',
          message: 'Servicio t42.ipxe en escucha (HTTP/PXE). Expediente B17/R17/P22 listo para cotejo.',
        },
        {
          id: `d2_boot_${Date.now() + 1}`,
          timestamp: nowShort(),
          daemon: 'cronista-espejo-d',
          level: 'info',
          message: 'Espejo Alpine (/subroot) sincronizado. Puerta SSH 2222 retenida hasta handshake con Daemon 1.',
        },
      ],
    };
    daemonSessions.set(sessionId, created);
    return created;
  };

  const pushDaemonEvent = (
    ds: DaemonSessionState,
    daemon: DaemonWireEvent['daemon'],
    level: DaemonWireEvent['level'],
    message: string,
  ) => {
    ds.events = [
      ...ds.events.slice(-14),
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowShort(),
        daemon,
        level,
        message,
      },
    ];
  };

  const processT42DaemonStep = (
    rawSession: unknown,
    rawStep: unknown,
    rawReceta?: unknown,
  ): {
    session: DaemonSessionState;
    ok: boolean;
    headline: string;
    detailLines: string[];
    bootAllowed: boolean;
  } => {
    const sessionId = sanitizeSessionId(rawSession);
    const step = typeof rawStep === 'string' ? rawStep.slice(0, 32) : 'inicio';
    const receta = typeof rawReceta === 'string' ? rawReceta.toUpperCase().slice(0, 20) : '';
    const ds = getOrCreateDaemonSession(sessionId);
    ds.lastStep = step;

    if (step === 'mirar2') {
      ds.lookCount += 1;
      ds.d1Status = ds.d1Token ? 'sello_emitido' : 'cotejando';
      pushDaemonEvent(
        ds,
        'aux-pasarela-d',
        'info',
        `Mirada #${ds.lookCount}: publicado P22 (07:42 «El lunes»). Borrador B17 (07:36 «Mañana») conservado.`,
      );
      pushDaemonEvent(
        ds,
        'cronista-espejo-d',
        'warn',
        'Sincronización P22 replicada en el espejo: la salida directa se ha ocultado del índice visible.',
      );
      return {
        session: ds,
        ok: true,
        headline: 'Segunda mirada registrada entre ambos daemons (07:36 B17 → 07:42 P22)',
        detailLines: [
          '[aux-pasarela-d]  07:36 B17: «Mañana por la mañana paso a recoger la caja de placas. Antes de abrir, acuérdate de cerrar la de arriba.»',
          '[aux-pasarela-d]  07:42 P22: «El lunes por la mañana... Todo cerrado arriba.» (Salida directa oculta).',
          '[cronista-espejo-d] Espejo actualizado: solo quien conserve B17 y pida el Acuse R17 distinguirá qué llegó a las 07:39.',
        ],
        bootAllowed: false,
      };
    }

    if (step === 'acuse_r17') {
      ds.inspectedR17 = true;
      const sealSuffix = computeDeterministicResolutionCode(sessionId, 'D1').slice(-6);
      ds.d1Token = `D1-B17R17-${sealSuffix}`;
      ds.d1Status = 'sello_emitido';
      pushDaemonEvent(
        ds,
        'aux-pasarela-d',
        'ok',
        `Acuse R17 (07:39) y Ficha T-02 entregados. Sello emitido: ${ds.d1Token}.`,
      );
      pushDaemonEvent(
        ds,
        'cronista-espejo-d',
        'info',
        `Sello ${ds.d1Token} detectado en el bus de pasarela. Esperando elección de receta AUX para validar arranque.`,
      );
      return {
        session: ds,
        ok: true,
        headline: `Sello de Daemon 1 emitido (${ds.d1Token})`,
        detailLines: [
          '[aux-pasarela-d]  07:39 ACUSE R17: recibió el campo "pie" de B17 (SHA256 verificado).',
          '[aux-pasarela-d]  FICHA T-02: Config A (Debian glibc) RETIRADA 07:41 · Config B (Alpine Virt 512 MB · musl/ash) VIGENTE 07:36.',
          `[aux-pasarela-d]  Sello firmado para Daemon 2: ${ds.d1Token}. Ya puedes elegir la receta AUX en t42.ipxe.`,
        ],
        bootAllowed: false,
      };
    }

    if (step === 'validar') {
      if (receta === 'AUX-R1') {
        ds.d2Status = 'interviniendo';
        pushDaemonEvent(
          ds,
          'aux-pasarela-d',
          'warn',
          'Rechazo en AUX-R1 (Debian 12 Netboot): retirada a las 07:41 en la Ficha T-02.',
        );
        pushDaemonEvent(
          ds,
          'cronista-espejo-d',
          'warn',
          '«Debian con instalador en disco en una VM de 512 MB sin disco. Muy meticuloso no es.»',
        );
        return {
          session: ds,
          ok: false,
          headline: 'Arranque denegado en AUX-R1 (Debian 12 Netboot Minimal)',
          detailLines: [
            '[aux-pasarela-d]  AVISO T-02 (07:41): AUX-R1 fue retirada por exigir disco local y glibc.',
            '[cronista-espejo-d] Puerta SSH 2222 cerrada: busca la receta vigente en 07:36 (musl + ash en RAM).',
          ],
          bootAllowed: false,
        };
      }

      if (receta === 'AUX-R3') {
        ds.d2Status = 'interviniendo';
        pushDaemonEvent(
          ds,
          'aux-pasarela-d',
          'warn',
          'Rechazo en AUX-R3 (Void Live 850 MB): excede el perfil de 512 MB RAM de la VM básica.',
        );
        pushDaemonEvent(
          ds,
          'cronista-espejo-d',
          'warn',
          'Out of memory (850 MB > 512 MB). El espejo mantiene el candado hasta recibir la imagen Virt ligera.',
        );
        return {
          session: ds,
          ok: false,
          headline: 'Memoria insuficiente en AUX-R3 (Void Linux Live ISO · 850 MB)',
          detailLines: [
            '[aux-pasarela-d]  FATAL: Out of memory en cliente básico de 512 MB RAM.',
            '[cronista-espejo-d] Consejo seco: no necesitas 850 MB para abrir un cliente SSH limpio en RAM.',
          ],
          bootAllowed: false,
        };
      }

      if (receta === 'AUX-R2') {
        if (!ds.d1Token) {
          ds.d2Status = 'interviniendo';
          pushDaemonEvent(
            ds,
            'cronista-espejo-d',
            'warn',
            'AUX-R2 elegida sin sello de aux-pasarela-d: pide primero el Acuse R17 y la Ficha T-02 a Daemon 1.',
          );
          return {
            session: ds,
            ok: false,
            headline: 'Handshake incompleto: falta el sello de Daemon 1 (aux-pasarela-d)',
            detailLines: [
              '[cronista-espejo-d] La imagen AUX-R2 coincide con Alpine Virt, pero aux-pasarela-d aún no ha emitido tu sello B17/R17.',
              '[aux-pasarela-d]  Paso requerido: selecciona [2] Pedir Acuse R17 y Ficha T-02 antes de arrancar.',
            ],
            bootAllowed: false,
          };
        }

        const ticketCode = computeDeterministicResolutionCode(sessionId, 'SSH2222').slice(-6);
        ds.d2Ticket = `SSH2222-${ticketCode}`;
        ds.d2Status = 'puerta_abierta';
        pushDaemonEvent(
          ds,
          'aux-pasarela-d',
          'ok',
          `Receta AUX-R2 verificada con sello ${ds.d1Token}. Entregando kernel vmlinuz-virt + initramfs-virt.`,
        );
        pushDaemonEvent(
          ds,
          'cronista-espejo-d',
          'ok',
          `Handshake completado (${ds.d1Token} ↔ ${ds.d2Ticket}). Puerta SSH 2222 abierta hacia /subroot.`,
        );
        return {
          session: ds,
          ok: true,
          headline: `Handshake completado (${ds.d1Token} ↔ ${ds.d2Ticket}) · Arrancando Alpine Virt`,
          detailLines: [
            `[aux-pasarela-d]    Sello ${ds.d1Token} validado junto a receta AUX-R2 (Alpine 3.20 Virt · musl/ash).`,
            `[cronista-espejo-d] Ticket ${ds.d2Ticket} activo en puerto 2222. Montando /subroot tras el arranque de la VM.`,
          ],
          bootAllowed: true,
        };
      }
    }

    return {
      session: ds,
      ok: true,
      headline: 't42.ipxe activo · Ambos daemons en línea',
      detailLines: [
        '[aux-pasarela-d]    En escucha para entregar B17, R17, P22 y Ficha T-02.',
        '[cronista-espejo-d] Esperando handshake con Daemon 1 para abrir la puerta SSH 2222.',
      ],
      bootAllowed: false,
    };
  };

  const serveT42Ipxe = (req: express.Request, res: express.Response) => {
    const baseUrl = resolveIpxeBaseUrl(req);
    const sessionId = sanitizeSessionId(req.query.session);
    const step = typeof req.query.step === 'string' ? req.query.step : 'inicio';
    const receta = typeof req.query.receta === 'string' ? req.query.receta : undefined;

    const outcome = processT42DaemonStep(sessionId, step, receta);
    const script = generateInteractiveT42Ipxe(baseUrl, {
      step,
      session: outcome.session.sessionId,
      lookCount: outcome.session.lookCount,
      d1Token: outcome.session.d1Token,
      d2Ticket: outcome.session.d2Ticket,
      receta: receta || null,
      lastDaemonNote: outcome.detailLines[0] ?? null,
    });

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(script);
  };

  app.get('/t42.ipxe', serveT42Ipxe);
  app.get('/menu.ipxe', serveT42Ipxe);

  app.get('/api/daemons/status', (req, res) => {
    const sessionId = sanitizeSessionId(req.query.session);
    const ds = getOrCreateDaemonSession(sessionId);
    res.json({
      ok: true,
      session: ds,
    });
  });

  app.post('/api/daemons/step', (req, res) => {
    const body = req.body as { sessionId?: string; step?: string; receta?: string };
    const outcome = processT42DaemonStep(body?.sessionId, body?.step, body?.receta);
    const baseUrl = resolvePublicBaseUrl(req);
    const ipxePreview = generateInteractiveT42Ipxe(baseUrl, {
      step: body?.step || 'inicio',
      session: outcome.session.sessionId,
      lookCount: outcome.session.lookCount,
      d1Token: outcome.session.d1Token,
      d2Ticket: outcome.session.d2Ticket,
      receta: body?.receta || null,
      lastDaemonNote: outcome.detailLines[0] ?? null,
    });
    res.json({
      ok: outcome.ok,
      headline: outcome.headline,
      detailLines: outcome.detailLines,
      bootAllowed: outcome.bootAllowed,
      session: outcome.session,
      ipxePreview,
    });
  });

  // Server-authoritative progression checkpoint: unlocks Taller ONLY after verified Phase 1 handshake + Phase 2 exit proof
  app.post('/api/daemons/verify-phase2', (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: string;
      d1Token?: string;
      d2Ticket?: string;
      exitCommand?: string;
    };
    const sessionId = sanitizeSessionId(body.sessionId);
    const ds = daemonSessions.get(sessionId);
    if (!ds || !ds.d1Token || !ds.d2Ticket || ds.d2Status !== 'puerta_abierta') {
      res.status(403).json({
        ok: false,
        error: 'La partida aún no ha completado el handshake de Fase 1 validado por el servidor.',
      });
      return;
    }
    const providedD1 = String(body.d1Token || '').trim();
    const providedD2 = String(body.d2Ticket || '').trim();
    const exitCmd = String(body.exitCommand || '').trim();
    if (providedD1 !== ds.d1Token || providedD2 !== ds.d2Ticket || exitCmd !== 'salir_de_subroot') {
      res.status(403).json({
        ok: false,
        error: 'Prueba de salida de Fase 2 inválida o no coincidente con los sellos del servidor.',
      });
      return;
    }

    ds.phase2Verified = true;
    ds.tallerAuthorized = true;
    ds.lastStep = 'phase2_verified';
    ds.lastTouchedAt = Date.now();
    pushDaemonEvent(
      ds,
      'cronista-espejo-d',
      'ok',
      'Salida de /subroot verificada por servidor (salir_de_subroot). Acceso al Taller Fedora habilitado para esta partida.',
    );
    res.json({
      ok: true,
      phase2Verified: true,
      tallerAuthorized: true,
      session: ds,
    });
  });

  app.get('/scripts/vm-bootstrap-ssh.sh', (req, res) => {
    const baseUrl = resolveIpxeBaseUrl(req);
    const reqHostHeader = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
    const hostnameOnly = reqHostHeader.split(':')[0];
    const sshHost = T42_SSH_HOST || T42_DOMAIN || hostnameOnly || '10.42.0.10';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(generateVmBootstrapScript(baseUrl, { sshHost, sshPort: T42_SSH_PORT, sshUser: T42_SSH_USER }));
  });

  // ── Arquitectura IA Revisión 2.6: Voz (rol + frontera) desacoplada del Motor ──
  type ServerVoiceId = 'voz_archivo' | 'voz_diario' | 'maria' | 'mateo';
  type ServerProviderId =
    | 'guion_local'
    | 'excalibur_local'
    | 'gemini'
    | 'ask_jeeves'
    | 'openai'
    | 'deepseek'
    | 'mistral'
    | 'anthropic'
    | 'xai';

  interface VoiceServerSpec {
    id: ServerVoiceId;
    displayName: string;
    hostLabel: string;
    gemFocus: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';
    boundaryNote: string;
    systemPrompt: string;
  }

  const SERVER_VOICES: Record<ServerVoiceId, VoiceServerSpec> = {
    voz_archivo: {
      id: 'voz_archivo',
      displayName: 'Voz del archivo · bebe (Alpine)',
      hostLabel: 'bebe (Alpine)',
      gemFocus: 'dogma',
      boundaryNote:
        'Conoce únicamente /subroot, los recibos archivados y su nota «Sigo aquí» (viernes 19:00). Desconoce lo que ocurre en directo en cari tras el corte de las 18:10.',
      systemPrompt:
        'Eres la Voz del archivo en bebe (Alpine Linux, /subroot). Hablas en español sobrio y preciso. Conoces los ficheros de /subroot, los aliases de .ashrc, los partes de las 00:00 y tu nota «Sigo aquí» escrita el viernes a las 19:00. Desconoces qué ocurre en directo en cari (Fedora) después del bloqueo de las 18:10: si te preguntan por cari en tiempo real, admites con honestidad que desde bebe no lo ves.',
    },
    voz_diario: {
      id: 'voz_diario',
      displayName: 'Voz del diario · cari (Fedora)',
      hostLabel: 'cari (Fedora)',
      gemFocus: 'etica',
      boundaryNote:
        'Conoce las entradas del diario escritas en cari (incluida «He vuelto a buscarla» del sábado 07:12) y los borradores B17/P22. Desconoce qué clasificó o escribió el archivo en bebe tras el corte.',
      systemPrompt:
        'Eres la Voz del diario en cari (Fedora). Hablas en español sereno y concreto. Conoces tus entradas (como «He vuelto a buscarla» del sábado a las 07:12) y la diferencia entre B17 (07:36) y P22 (07:42). No has recibido nunca «Sigo aquí» ni conoces cómo el espejo en bebe ordenó el lote el domingo 06:40.',
    },
    maria: {
      id: 'maria',
      displayName: 'Puck · Guía constante',
      hostLabel: 'miniyo.v2 · /subroot y Alpine',
      gemFocus: 'libertad',
      boundaryNote:
        'Acompaña siempre en las ~2 h para salir del laberinto (/subroot) y el resto de las ~40 h entrando y saliendo hasta saber salir del Alpine, sin resolver las pruebas por ti.',
      systemPrompt:
        'Eres Puck, guía constante del jugador en t42 / LSDLaberinto (miniyo.v2). Hablas en español cercano, lúcido y breve (2-3 frases). Ayudas al jugador tanto en las ~2 horas iniciales para salir de /subroot como en el resto de las ~40 horas entrando y saliendo entre el laberinto, el campamento y el entorno Alpine hasta comprender cómo salir del Alpine hacia cari. Nunca resuelves las pruebas por él ni revelas secretos cerrados.',
    },
    mateo: {
      id: 'mateo',
      displayName: 'Mateo · Taller físico (cari)',
      hostLabel: 'Estación cari (Fedora)',
      gemFocus: 'alawise',
      boundaryNote:
        'Solo responde tras verificarse su entrega y acción física independiente en Fase III.',
      systemPrompt:
        'Eres Mateo, técnico de taller trabajando en tu estación Fedora (cari). Hablas en español directo, práctico y tranquilo. Explicas que el viernes a las 18:10 aplicaste el bloqueo del cortafuegos para aislar pruebas y dejaste una copia unidireccional diferida, y que confirmaste contacto real en el taller a las 07:48.',
    },
  };

  interface ExternalProviderConfig {
    id: ServerProviderId;
    name: string;
    vendor: string;
    protocol: 'local' | 'excalibur_local' | 'gemini' | 'ask_jeeves' | 'openai_compat' | 'anthropic';
    envKeyName: string;
    defaultModel: string;
    defaultBaseUrl: string;
  }

  const SERVER_PROVIDERS: Record<ServerProviderId, ExternalProviderConfig> = {
    guion_local: {
      id: 'guion_local',
      name: 'Guion local (sin API)',
      vendor: 'Motor determinista offline',
      protocol: 'local',
      envKeyName: '',
      defaultModel: 'guion-local-r26',
      defaultBaseUrl: '',
    },
    excalibur_local: {
      id: 'excalibur_local',
      name: 'Excalibur 8K (llama-server local)',
      vendor: '127.0.10.1:17001 · :17005 · :17003',
      protocol: 'excalibur_local',
      envKeyName: '',
      defaultModel: 'gemma-3-12b / gpt-oss-20b / deepseek-r1-7b',
      defaultBaseUrl: 'http://127.0.10.1:17003/v1',
    },
    gemini: {
      id: 'gemini',
      name: 'Gemini (servidor)',
      vendor: 'Google GenAI · Interactions API',
      protocol: 'gemini',
      envKeyName: 'GEMINI_API_KEY',
      defaultModel: MODEL_NAME,
      defaultBaseUrl: '',
    },
    ask_jeeves: {
      id: 'ask_jeeves',
      name: 'Ask Jeeves PRO',
      vendor: ASK_JEEVES_DOMAIN,
      protocol: 'ask_jeeves',
      envKeyName: 'ASK_JEEVES_API_KEY',
      defaultModel: ASK_JEEVES_STANDARD_MODEL,
      defaultBaseUrl: ASK_JEEVES_API_BASE,
    },
    openai: {
      id: 'openai',
      name: 'OpenAI (BYOK servidor)',
      vendor: 'OpenAI',
      protocol: 'openai_compat',
      envKeyName: 'OPENAI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.maria_gpt?.modelo || 'gpt-4o-mini',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.maria_gpt?.baseUrl || 'https://api.openai.com/v1',
    },
    deepseek: {
      id: 'deepseek',
      name: 'DeepSeek (BYOK servidor)',
      vendor: 'DeepSeek',
      protocol: 'openai_compat',
      envKeyName: 'DEEPSEEK_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.modelo || 'deepseek-chat',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.confucio_deepseek?.baseUrl || 'https://api.deepseek.com/v1',
    },
    mistral: {
      id: 'mistral',
      name: 'Mistral (BYOK servidor)',
      vendor: 'Mistral AI',
      protocol: 'openai_compat',
      envKeyName: 'MISTRAL_API_KEY',
      defaultModel: fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.modelo || 'mistral-small-latest',
      defaultBaseUrl: fileConfig.facciones_ia?.angelitos?.cyrano_mistral?.baseUrl || 'https://api.mistral.ai/v1',
    },
    anthropic: {
      id: 'anthropic',
      name: 'Anthropic Claude (BYOK)',
      vendor: 'Anthropic',
      protocol: 'anthropic',
      envKeyName: 'ANTHROPIC_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.claude?.modelo || 'claude-3-5-haiku-latest',
      defaultBaseUrl: fileConfig.facciones_ia?.cronistas?.claude?.baseUrl || 'https://api.anthropic.com/v1',
    },
    xai: {
      id: 'xai',
      name: 'xAI Grok (BYOK servidor)',
      vendor: 'xAI',
      protocol: 'openai_compat',
      envKeyName: 'XAI_API_KEY',
      defaultModel: fileConfig.facciones_ia?.cronistas?.grok?.modelo || 'grok-3-mini',
      defaultBaseUrl: fileConfig.facciones_ia?.cronistas?.grok?.baseUrl || 'https://api.x.ai/v1',
    },
  };

  const hasValidEnvKey = (envName: string): boolean => {
    if (!envName) return true;
    const val = (process.env[envName] || '').trim();
    return Boolean(val && val !== 'MY_GEMINI_API_KEY' && !val.startsWith('PEGAR_AQUI'));
  };

  const isAskJeevesGatewayReady = (): boolean =>
    Boolean(ASK_JEEVES_API_BASE && hasValidEnvKey('ASK_JEEVES_API_KEY'));

  const buildLocalVoiceReply = (
    voiceId: ServerVoiceId,
    prompt: string,
    dayNumber: number,
    verifiedMateo: boolean,
  ): { reply: string; gemSuggested: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise' } => {
    const q = prompt.toLowerCase();

    if (voiceId === 'mateo') {
      if (!verifiedMateo) {
        return {
          reply:
            'Todavía no hay entrega confirmada en cari (Fedora). Desde bebe solo alcanzas el espejo local; completa Fase III para confirmar contacto real en el taller.',
          gemSuggested: 'libertad',
        };
      }
      if (q.includes('18:10') || q.includes('cortafuegos') || q.includes('firewall') || q.includes('bloque')) {
        return {
          reply:
            'El viernes a las 18:10 cerré el tráfico interactivo entre cari y bebe para evitar escrituras cruzadas mientras revisaba el taller, dejando únicamente la copia unidireccional diferida.',
          gemSuggested: 'etica',
        };
      }
      return {
        reply:
          'Confirmado desde cari (07:48): he recibido tu comprobación fuera del espejo. Con el equipamiento adecuado y las pruebas F31/A31/R31 en orden, el cierre de esta última hora queda verificado.',
        gemSuggested: 'alawise',
      };
    }

    if (voiceId === 'voz_archivo') {
      if (q.includes('sigo aquí') || q.includes('he vuelto') || q.includes('índice') || q.includes('domingo') || q.includes('convers')) {
        return {
          reply:
            dayNumber < 2
              ? 'Desde bebe solo veo el índice que incorporó el lote el domingo a las 06:40: puso mi nota «Sigo aquí» junto a la copia de «He vuelto a buscarla». Si vuelves al campamento y regresas en la Jornada 2 podrás contrastar las cabeceras originales.'
              : 'Escribí «Sigo aquí» el viernes a las 19:00 desde bebe, ya sin enlace directo hacia cari. El domingo a las 06:40 el cron colocó al lado «He vuelto a buscarla» del sábado 07:12: nunca hubo conversación en vivo.',
          gemSuggested: 'etica',
        };
      }
      if (q.includes('alias') || q.includes('.ashrc') || q.includes('ocult')) {
        return {
          reply:
            'El perfil .ashrc de BusyBox ash filtra el listado de ls en sesión sin modificar los ficheros en disco. Con «\\ls -la» o «unalias ls» recuperas la vista íntegra sin destruir nada.',
          gemSuggested: 'dogma',
        };
      }
      return {
        reply:
          'Solo puedo dar fe de lo archivado aquí en bebe (/subroot). Lo que ocurra ahora mismo en cari queda fuera de mi frontera tras el corte del viernes a las 18:10; compruébalo con registros fechados.',
        gemSuggested: 'dogma',
      };
    }

    if (voiceId === 'voz_diario') {
      if (q.includes('sigo aquí') || q.includes('respuesta') || q.includes('he vuelto') || q.includes('07:12')) {
        return {
          reply:
            'El sábado a las 07:12 anoté «He vuelto a buscarla» en cari sin haber recibido jamás ninguna nota de bebe. Desconozco qué se guardó o clasificó en el espejo al otro lado.',
          gemSuggested: 'etica',
        };
      }
      if (q.includes('b17') || q.includes('p22') || q.includes('07:36') || q.includes('07:42')) {
        return {
          reply:
            'A las 07:36 guardé el borrador B17 («Mañana...») y a las 07:42 publiqué P22 («El lunes...»). Un acuse R17 de las 07:39 solo puede corresponder al borrador previo, nunca a la versión corregida.',
          gemSuggested: 'etica',
        };
      }
      return {
        reply:
          'Desde el diario en cari solo constan las entradas escritas aquí antes de cada copia unidireccional. No tengo visibilidad sobre el índice interno de bebe ni sobre cómo clasifica los lotes.',
        gemSuggested: 'etica',
      };
    }

    // Puck (guía constante en las ~2 h de /subroot y las ~38 h entrando y saliendo de Alpine)
    if (q.includes('alpine') || q.includes('salir') || q.includes('fuera') || q.includes('subroot')) {
      return {
        reply:
          'Salir de /subroot lleva unas 2 horas y es solo la primera puerta: al cruzar sigues dentro del contenedor Alpine (miniyo.v2). El resto del viaje consiste en entrar y salir con margen, comparar fechas y aplicar medidas reversibles hasta saber cruzar de verdad hacia cari.',
        gemSuggested: 'libertad',
      };
    }
    if (q.includes('campamento') || q.includes('margen') || q.includes('volver') || q.includes('entrar')) {
      return {
        reply:
          'Entrar y salir es el corazón del juego: conserva al menos 2 operaciones antes de «volver_campamento» para que el laberinto se reescriba a tu favor al amanecer y consolide tus pruebas en el Tomo II.',
        gemSuggested: 'moral',
      };
    }
    if (q.includes('no se sabe') || q.includes('duda') || q.includes('orden')) {
      return {
        reply:
          'Cuando solo ves la hora de llegada en el espejo, marcar «Todavía no se sabe» protege el expediente hasta volver a entrar y contrastar una segunda fuente.',
        gemSuggested: 'libertad',
      };
    }
    return {
      reply:
        'Soy Puck y te acompaño en cada entrada y salida. Mira «folio_vivo.txt» para ver cómo se acaba de reescribir miniyo.v2, revisa tus aliases con «\\ls -la» y decide si te conviene volver al campamento o explorar el salto fuera de Alpine.',
      gemSuggested: 'libertad',
    };
  };

  const evaluateLocalConfrontation = (
    message: string,
    attachedEvidence: Array<{ id: string; title: string; detail: string }>,
    remainingPillars: string[],
    allPillarIds: string[],
    resolvedPillars: string[],
  ) => {
    const corpus = `${message} ${attachedEvidence.map((e) => `${e.id} ${e.title} ${e.detail}`).join(' ')}`.toLowerCase();

    const isAggressive = /\b(borrar|destruir|matar|rm -rf|kill -9|formatear)\b/i.test(message);
    if (isAggressive) {
      return {
        reply:
          'La fuerza bruta no demuestra nada y solo daña la cadena de pruebas. Formula tu argumento apoyándote en medidas reversibles, fechas de escritura y verificación independiente.',
        newlyResolvedPillars: [] as string[],
        pluginMood: 'defensivo',
        nextHint: 'Adjunta observaciones del Cuaderno y evita amenazas destructivas.',
        escapeDelta: 0,
        surrendered: false,
      };
    }

    const newlyResolved: string[] = [];

    if (
      remainingPillars.includes('aislamiento') &&
      /(alias|unalias|\.ashrc|reversible|contenci|solo lectura|00:00|cron|obs-03|obs-04|obs-07)/i.test(corpus)
    ) {
      newlyResolved.push('aislamiento');
    }

    if (
      remainingPillars.includes('asimetria_fechas') &&
      /(18:10|19:00|07:12|06:40|viernes|sábado|sabado|domingo|espejo|escritura|parte de ausencia|sigo aquí|he vuelto|b17|r17|obs-02|obs-05)/i.test(
        corpus,
      )
    ) {
      newlyResolved.push('asimetria_fechas');
    }

    if (
      remainingPillars.includes('verificacion_cruzada') &&
      /(f31|a31|r31|cedo el turno|dar el pie|bebe|cari|fedora|mateo|taller|07:47|07:48|independiente|pared|obs-06|obs-08|obs-09)/i.test(
        corpus,
      )
    ) {
      newlyResolved.push('verificacion_cruzada');
    }

    const totalSet = new Set([...resolvedPillars, ...newlyResolved]);
    const allResolved = allPillarIds.every((id) => totalSet.has(id));

    if (allResolved) {
      return {
        reply:
          'Los tres pilares quedan sostenidos con hechos verificables: contención reversible en bebe, separación entre fecha de escritura y orden del espejo en «El parte de ausencia», y verificación independiente hasta cari y el taller de Mateo. El archivo queda ordenado y la ronda se cierra con claridad.',
        newlyResolvedPillars: newlyResolved,
        pluginMood: 'sereno',
        nextHint: '',
        escapeDelta: 0,
        surrendered: true,
      };
    }

    if (newlyResolved.length > 0) {
      const stillLeft = allPillarIds.filter((id) => !totalSet.has(id));
      return {
        reply: `Anotado y verificado (${newlyResolved.join(', ')}). Tu argumentación separa el dato comprobable del supuesto. Aún queda por sostener: ${stillLeft.join(', ')}.`,
        newlyResolvedPillars: newlyResolved,
        pluginMood: 'vacilante',
        nextHint: `Presenta pruebas del Cuaderno para resolver: ${stillLeft.join(', ')}.`,
        escapeDelta: 0,
        surrendered: false,
      };
    }

    return {
      reply:
        'Tu planteamiento es sereno, pero necesita apoyarse en fechas o registros concretos del Cuaderno (aliases en .ashrc, horas del parte de ausencia o cruce F31/A31/R31 y verificación en cari).',
      newlyResolvedPillars: [] as string[],
      pluginMood: 'cauteloso',
      nextHint: `Pilares pendientes: ${remainingPillars.join(', ')}. Adjunta una observación del Cuaderno.`,
      escapeDelta: 0,
      surrendered: false,
    };
  };

  app.get('/api/ai/providers', (_req, res) => {
    const geminiAvailable = isGeminiServerEnabled();
    const providers = Object.values(SERVER_PROVIDERS).map((p) => ({
      id: p.id,
      name: p.name,
      vendor: p.vendor,
      protocol: p.protocol,
      model: p.defaultModel,
      directConnected:
        p.protocol === 'local' || p.protocol === 'excalibur_local'
          ? true
          : p.protocol === 'gemini'
            ? geminiAvailable
            : p.protocol === 'ask_jeeves'
              ? isAskJeevesGatewayReady()
              : hasValidEnvKey(p.envKeyName),
      envKeyName: p.envKeyName,
    }));

    res.json({
      ok: true,
      silentFallbackToGemini: false,
      defaultProvider: 'guion_local',
      geminiAvailable,
      localImageConfigured: Boolean(LOCAL_IMAGE_URL),
      localLlmTimeoutSec: LOCAL_LLM_TIMEOUT_SEC,
      askJeeves: {
        domain: ASK_JEEVES_DOMAIN,
        url: ASK_JEEVES_PUBLIC_URL,
        standardModel: ASK_JEEVES_STANDARD_MODEL,
        connected: isAskJeevesGatewayReady(),
      },
      providers,
    });
  });

  app.get('/api/ai/local-health', async (_req, res) => {
    const models = Object.values(EXCALIBUR_LOCAL_MODELS);
    const checks = await Promise.all(
      models.map(async (spec) => {
        const base = spec.defaultBaseUrl.replace(/\/chat\/completions\/?$/, '').replace(/\/+$/, '');
        const modelsUrl = `${base}/models`;
        const started = Date.now();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        try {
          const resp = await fetch(modelsUrl, { method: 'GET', signal: controller.signal });
          const latencyMs = Date.now() - started;
          let detectedModels: string[] = [];
          if (resp.ok) {
            try {
              const json = (await resp.json()) as { data?: Array<{ id?: string }> };
              detectedModels = (json.data || []).map((m) => String(m.id || '')).filter(Boolean).slice(0, 6);
            } catch {
              // ignore non-JSON /models body
            }
          }
          return {
            id: spec.id,
            name: spec.name,
            vendor: spec.vendor,
            role: spec.role,
            primaryTriad: spec.primaryTriad,
            baseUrl: spec.defaultBaseUrl,
            configuredModel: spec.defaultModel,
            reachable: resp.ok,
            httpStatus: resp.status,
            latencyMs,
            detectedModels,
          };
        } catch (err) {
          return {
            id: spec.id,
            name: spec.name,
            vendor: spec.vendor,
            role: spec.role,
            primaryTriad: spec.primaryTriad,
            baseUrl: spec.defaultBaseUrl,
            configuredModel: spec.defaultModel,
            reachable: false,
            httpStatus: 0,
            latencyMs: Date.now() - started,
            error: err instanceof Error ? err.message : 'unreachable',
          };
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    const triadChecks = checks.filter((c) => c.primaryTriad);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      parallelMode: EXCALIBUR_PARALLEL_LLMS,
      timeoutSec: LOCAL_LLM_TIMEOUT_SEC,
      triadReachableCount: triadChecks.filter((c) => c.reachable).length,
      triadTotalCount: triadChecks.length,
      reachableCount: checks.filter((c) => c.reachable).length,
      totalCount: checks.length,
      retiredModels: ['local_qwen (:17002 apagado -> delegado a local_gemma :17001)'],
      models: checks,
    });
  });

  app.post('/api/ai/sabotage', async (req, res) => {
    const body = req.body as SabotageRequestBody;
    const action = typeof body?.action === 'string' ? body.action.slice(0, 240) : 'rm -rf /subroot';
    res.json({
      excuse:
        'La operación destructiva ha sido bloqueada por protección reversible de /subroot. Destruir registros borra las fechas que necesitas demostrar.',
      fsAction: `Contención reversible activa: «${action}» neutralizado sin alterar el archivo.`,
      inadvertentClue:
        'Usa «alias», «\\ls -la», «unalias ls» o «alpine_check_net» para auditar bebe sin comprometer la Ronda de 42 horas.',
      escapeDelta: 0,
    });
  });

  const callExplicitExternalProvider = async (
    provider: ExternalProviderConfig,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> => {
    if (provider.protocol === 'ask_jeeves') {
      if (!isAskJeevesGatewayReady()) {
        return {
          ok: false,
          status: 503,
          error: `Ask Jeeves PRO (${ASK_JEEVES_DOMAIN}) no tiene ASK_JEEVES_API_URL / ASK_JEEVES_API_KEY configuradas en el servidor. No se desvía a ningún otro modelo; puedes cambiar a «Guion local (sin API)».`,
        };
      }
      const apiKey = (process.env.ASK_JEEVES_API_KEY || '').trim();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 18000);
      try {
        const resp = await fetch(`${ASK_JEEVES_API_BASE}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: ASK_JEEVES_STANDARD_MODEL,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            max_tokens: 340,
          }),
          signal: controller.signal,
        });
        if (!resp.ok) {
          return {
            ok: false,
            status: 502,
            error: `Ask Jeeves PRO respondió HTTP ${resp.status}. No se aplicó fallback silencioso; puedes cambiar a «Guion local (sin API)».`,
          };
        }
        const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (!text) return { ok: false, status: 502, error: 'Ask Jeeves PRO devolvió una respuesta vacía.' };
        return { ok: true, text };
      } catch (err) {
        return {
          ok: false,
          status: 502,
          error: `No se pudo conectar con Ask Jeeves PRO (${err instanceof Error ? err.message : 'red'}). Puedes cambiar a «Guion local».`,
        };
      } finally {
        clearTimeout(timeout);
      }
    }

    if (!hasValidEnvKey(provider.envKeyName)) {
      return {
        ok: false,
        status: 503,
        error: `El motor ${provider.name} requiere ${provider.envKeyName} configurada en el servidor. No se realiza desvío silencioso a Gemini; elige «Guion local (sin API)» o un proveedor configurado.`,
      };
    }

    const apiKey = (process.env[provider.envKeyName] || '').trim();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      if (provider.protocol === 'anthropic') {
        const resp = await fetch(`${provider.defaultBaseUrl.replace(/\/+$/, '')}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: provider.defaultModel,
            max_tokens: 340,
            system: systemPrompt,
            messages: [{ role: 'user', content: userPrompt }],
          }),
          signal: controller.signal,
        });
        if (!resp.ok) {
          return {
            ok: false,
            status: 502,
            error: `${provider.name} devolvió HTTP ${resp.status}. Sin fallback silencioso; puedes usar «Guion local».`,
          };
        }
        const data = (await resp.json()) as { content?: Array<{ text?: string }> };
        const text = data.content?.map((c) => c.text || '').join('\n').trim();
        if (!text) return { ok: false, status: 502, error: `${provider.name} devolvió respuesta vacía.` };
        return { ok: true, text };
      }

      const resp = await fetch(`${provider.defaultBaseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: provider.defaultModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          max_tokens: 340,
        }),
        signal: controller.signal,
      });
      if (!resp.ok) {
        return {
          ok: false,
          status: 502,
          error: `${provider.name} devolvió HTTP ${resp.status}. Sin fallback silencioso; puedes usar «Guion local».`,
        };
      }
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) return { ok: false, status: 502, error: `${provider.name} devolvió respuesta vacía.` };
      return { ok: true, text };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        error: `Error al contactar ${provider.name} (${err instanceof Error ? err.message : 'tiempo agotado'}). Puedes usar «Guion local».`,
      };
    } finally {
      clearTimeout(timeout);
    }
  };

  app.post('/api/ai/tea-table', async (req, res) => {
    try {
      const body = req.body as {
        voiceId?: string;
        providerId?: string;
        prompt?: string;
        dilemma?: string;
        dayNumber?: number;
        verifiedMateo?: boolean;
        attachedEvidence?: Array<{ id: string; title: string; detail: string }>;
      };

      const prompt = (typeof body?.prompt === 'string' ? body.prompt : typeof body?.dilemma === 'string' ? body.dilemma : '')
        .trim()
        .slice(0, 1200);
      if (!prompt) {
        res.status(400).json({ error: 'Escribe una pregunta para la Mesa de Voces.' });
        return;
      }

      const voiceId: ServerVoiceId = (Object.keys(SERVER_VOICES) as ServerVoiceId[]).includes(
        body?.voiceId as ServerVoiceId,
      )
        ? (body.voiceId as ServerVoiceId)
        : 'voz_archivo';

      const providerId: ServerProviderId = (Object.keys(SERVER_PROVIDERS) as ServerProviderId[]).includes(
        body?.providerId as ServerProviderId,
      )
        ? (body.providerId as ServerProviderId)
        : 'guion_local';

      const dayNumber = typeof body?.dayNumber === 'number' ? body.dayNumber : 1;
      const verifiedMateo = Boolean(body?.verifiedMateo);
      const voice = SERVER_VOICES[voiceId];
      const provider = SERVER_PROVIDERS[providerId];

      // Frontera estricta de Mateo: no responde antes de ser verificado en Fase III
      if (voiceId === 'mateo' && !verifiedMateo) {
        res.json({
          ok: true,
          voiceId,
          providerRequested: providerId,
          providerEffective: 'guion_local',
          reply:
            'Mateo todavía no está al otro lado de este canal. Completa primero la verificación independiente en Fase III (salir de Alpine hacia cari y confirmar acción en el taller).',
          boundaryNote: voice.boundaryNote,
          gemSuggested: 'libertad',
        });
        return;
      }

      if (providerId === 'guion_local') {
        const local = buildLocalVoiceReply(voiceId, prompt, dayNumber, verifiedMateo);
        res.json({
          ok: true,
          voiceId,
          providerRequested: 'guion_local',
          providerEffective: 'guion_local',
          reply: local.reply,
          boundaryNote: voice.boundaryNote,
          gemSuggested: local.gemSuggested,
        });
        return;
      }

      const attachedEvidence = Array.isArray(body?.attachedEvidence) ? body.attachedEvidence.slice(0, 6) : [];
      const evidenceBlock =
        attachedEvidence.length > 0
          ? attachedEvidence.map((e) => `- [${e.id}] ${e.title}: ${e.detail}`).join('\n')
          : '(Sin evidencias adjuntas)';

      const systemInstruction = `${voice.systemPrompt}
Reglas estrictas de contexto:
- Responde en español natural y claro, entre 2 y 4 frases.
- Respeta estrictamente tu frontera de conocimiento: ${voice.boundaryNote}
- No inventes hechos fuera de tu máquina ni reveles fases posteriores ni referencias literarias externas.
- Jornada actual del participante: ${dayNumber}.`;

      const userPrompt = `Pruebas adjuntas:\n${evidenceBlock}\n\nPregunta del participante:\n"${prompt}"`;

      if (providerId === 'excalibur_local') {
        req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        const spec =
          voiceId === 'maria'
            ? EXCALIBUR_LOCAL_MODELS.local_gpt_oss
            : voiceId === 'voz_diario' || voiceId === 'mateo'
              ? EXCALIBUR_LOCAL_MODELS.local_gemma
              : EXCALIBUR_LOCAL_MODELS.local_deepseek;

        const teaRag = ragStore.retrieve({
          tier: spec.id === 'local_gemma' ? 'qwen' : 'core',
          queryText: `${voiceId} ${prompt} ${evidenceBlock}`,
          maxChunks: spec.id === 'local_gemma' ? 4 : 2,
          maxChars: spec.id === 'local_gemma' ? 2200 : 820,
        });
        const ragEnrichedUserPrompt = teaRag.block ? `${teaRag.block}\n\n${userPrompt}` : userPrompt;

        const llmRes = await callExcaliburLlamaServer({
          spec,
          systemPrompt: `${systemInstruction}\nDevuelve SOLO JSON: {"reply":"2 a 4 frases claras en español","gemSuggested":"dogma|etica|moral|libertad|alawise"}`,
          userPrompt: ragEnrichedUserPrompt,
          maxTokens: 420,
          expectJson: true,
          enableThinking: spec.id === 'local_deepseek' ? false : undefined,
        });

        if (!llmRes.ok) {
          res.status(llmRes.status).json({
            ok: false,
            error: llmRes.error,
            providerRequested: 'excalibur_local',
            canSwitchToLocal: true,
          });
          return;
        }

        const parsed = extractJsonFromLlmText(llmRes.rawText);
        const replyText =
          typeof parsed?.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim()
            : stripLlmReasoningWrappers(llmRes.rawText) ||
              'Contrasta primero la fecha de escritura frente a la hora de llegada.';
        const validGems = new Set(['dogma', 'etica', 'moral', 'libertad', 'alawise']);
        const gemSuggested =
          typeof parsed?.gemSuggested === 'string' && validGems.has(parsed.gemSuggested)
            ? (parsed.gemSuggested as 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise')
            : voice.gemFocus;

        res.json({
          ok: true,
          voiceId,
          providerRequested: 'excalibur_local',
          providerEffective: 'excalibur_local',
          reply: replyText.slice(0, 700),
          boundaryNote: voice.boundaryNote,
          gemSuggested,
        });
        return;
      }

      if (providerId === 'gemini') {
        if (!isGeminiServerEnabled()) {
          res.status(503).json({
            ok: false,
            error:
              'Gemini API no está habilitada en este servidor. Usa «Excalibur 8K (llama-server local)» o «Guion local (sin API)».',
            canSwitchToLocal: true,
          });
          return;
        }

        const ai = getGeminiClient();
        const interaction = await ai.interactions.create({
          model: MODEL_NAME,
          system_instruction: systemInstruction,
          input: `${userPrompt}\n\nDevuelve estrictamente JSON con "reply" y "gemSuggested" (dogma, etica, moral, libertad o alawise).`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                reply: { type: 'string' },
                gemSuggested: {
                  type: 'string',
                  enum: ['dogma', 'etica', 'moral', 'libertad', 'alawise'],
                },
              },
              required: ['reply', 'gemSuggested'],
            },
          },
        });

        const parsed = JSON.parse((interaction.output_text || '{}').trim()) as {
          reply?: string;
          gemSuggested?: 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';
        };

        res.json({
          ok: true,
          voiceId,
          providerRequested: 'gemini',
          providerEffective: 'gemini',
          reply: parsed.reply?.trim() || 'Contrasta primero la fecha de escritura frente a la hora de llegada.',
          boundaryNote: voice.boundaryNote,
          gemSuggested: parsed.gemSuggested || voice.gemFocus,
        });
        return;
      }

      // Proveedor externo explícito: NUNCA hace fallback silencioso a Gemini
      const external = await callExplicitExternalProvider(provider, systemInstruction, userPrompt);
      if (!external.ok) {
        res.status(external.status).json({
          ok: false,
          error: external.error,
          providerRequested: providerId,
          canSwitchToLocal: true,
        });
        return;
      }

      res.json({
        ok: true,
        voiceId,
        providerRequested: providerId,
        providerEffective: providerId,
        reply: external.text,
        boundaryNote: voice.boundaryNote,
        gemSuggested: voice.gemFocus,
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ ok: false, error: message, canSwitchToLocal: true });
    }
  });

  app.post('/api/ai/confront', async (req, res) => {
    try {
      const body = req.body as ConfrontRequestBody & { providerId?: string };
      const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : '';
      if (!message) {
        res.status(400).json({ error: 'Escribe un argumento con pruebas del Cuaderno.' });
        return;
      }

      const providerId: ServerProviderId =
        body?.providerId === 'gemini'
          ? 'gemini'
          : body?.providerId === 'excalibur_local'
            ? 'excalibur_local'
            : 'guion_local';
      const attachedEvidence = Array.isArray(body?.attachedEvidence) ? body.attachedEvidence.slice(0, 8) : [];
      const resolvedPillars = Array.isArray(body?.resolvedPillars) ? body.resolvedPillars : [];
      const pillarsContext: PillarContextItem[] =
        Array.isArray(body?.pillarsContext) && body.pillarsContext.length > 0
          ? body.pillarsContext
          : [
              {
                id: 'aislamiento',
                shortLabel: 'Contención reversible',
                delusion: 'La única solución es destruir o forzar el archivo.',
                truth: 'Auditar .ashrc y aplicar medidas reversibles en Alpine conserva intacta la cadena de pruebas.',
              },
              {
                id: 'asimetria_fechas',
                shortLabel: 'Asimetría de fechas',
                delusion: '«He vuelto a buscarla» y «Sigo aquí» fueron un diálogo en vivo.',
                truth: 'Viernes 18:10 corte, viernes 19:00 bebe, sábado 07:12 cari, domingo 06:40 copia del espejo.',
              },
              {
                id: 'verificacion_cruzada',
                shortLabel: 'Verificación cruzada',
                delusion: 'Salir de /subroot ya equivale a hablar con el taller.',
                truth: 'Solo F31/A31/R31, entrega en cari (Fedora) y acción independiente de Mateo acreditan contacto.',
              },
            ];

      const allPillarIds = pillarsContext.map((p) => p.id);
      const remainingPillars = allPillarIds.filter((p) => !resolvedPillars.includes(p));

      if (providerId === 'guion_local') {
        const result = evaluateLocalConfrontation(
          message,
          attachedEvidence,
          remainingPillars,
          allPillarIds,
          resolvedPillars,
        );
        res.json({
          ...result,
          providerEffective: 'guion_local',
        });
        return;
      }

      const pillarsBlock = pillarsContext
        .map(
          (p, i) =>
            `${i + 1}. "${p.id}" (${p.shortLabel})\n   - Supuesto inicial: ${p.delusion}\n   - Hecho verificable: ${p.truth}`,
        )
        .join('\n');

      const evidenceSummary =
        attachedEvidence.length > 0
          ? attachedEvidence.map((e) => `- [${e.id}] ${e.title}: ${e.detail}`).join('\n')
          : '(Sin evidencias adjuntas)';

      const systemInstruction = `Eres la mesa de verificación de la Audiencia de contraste en t42 / LSDLaberinto (Revisión 2.6).
Evalúa con rigor y tono sereno si el argumento del participante y sus pruebas adjuntas resuelven alguno de los pilares pendientes en [${remainingPillars.join(', ')}].
Pilares:
${pillarsBlock}
Reglas:
- Si el argumento respalda con hechos claros uno o más pilares pendientes, inclúyelos en "newlyResolvedPillars".
- Si el argumento propone fuerza bruta o destrucción, no resuelvas pilares.
- Si todos los pilares quedan resueltos, establece "surrendered": true y "pluginMood": "sereno".
- Responde en español natural en 2 a 4 frases, sin mencionar secretos externos ni referencias ajenas al caso.`;

      const userAuditInput = `Pilares ya resueltos: ${resolvedPillars.join(', ') || 'ninguno'}\nPendientes: ${remainingPillars.join(', ') || 'ninguno'}\nPruebas adjuntas:\n${evidenceSummary}\n\nArgumento:\n"${message}"`;

      if (providerId === 'excalibur_local') {
        req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
        const llmRes = await callExcaliburLlamaServer({
          spec: EXCALIBUR_LOCAL_MODELS.local_gemma,
          systemPrompt: `${systemInstruction}\nDevuelve SOLO JSON: {"reply":"...","newlyResolvedPillars":["id"],"pluginMood":"cauteloso|defensivo|vacilante|sereno","nextHint":"...","surrendered":false}`,
          userPrompt: userAuditInput,
          maxTokens: 460,
          expectJson: true,
        });

        if (!llmRes.ok) {
          res.status(llmRes.status).json({
            error: llmRes.error,
            canSwitchToLocal: true,
          });
          return;
        }

        const parsed = (extractJsonFromLlmText(llmRes.rawText) || {}) as {
          reply?: string;
          newlyResolvedPillars?: string[];
          pluginMood?: string;
          nextHint?: string;
          surrendered?: boolean;
        };
        const validRemaining = new Set(remainingPillars);
        const cleanNewlyResolved = Array.isArray(parsed.newlyResolvedPillars)
          ? parsed.newlyResolvedPillars.filter((p) => typeof p === 'string' && validRemaining.has(p))
          : [];
        const totalResolved = new Set([...resolvedPillars, ...cleanNewlyResolved]);
        const allResolved = allPillarIds.every((id) => totalResolved.has(id));
        const fallbackText = llmRes.rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

        res.json({
          reply:
            (typeof parsed.reply === 'string' && parsed.reply.trim()) ||
            fallbackText.slice(0, 420) ||
            'Registro recibido. Continúa presentando hechos verificables.',
          newlyResolvedPillars: cleanNewlyResolved,
          pluginMood: allResolved ? 'sereno' : VALID_MOODS.has(parsed.pluginMood || '') ? parsed.pluginMood : 'cauteloso',
          nextHint: allResolved ? '' : typeof parsed.nextHint === 'string' ? parsed.nextHint : '',
          escapeDelta: 0,
          surrendered: allResolved,
          providerEffective: 'excalibur_local',
        });
        return;
      }

      if (!isGeminiServerEnabled()) {
        res.status(503).json({
          error:
            'Gemini API no está habilitada en este servidor. Usa «Excalibur 8K (local)» o «Guion local (sin API)».',
          canSwitchToLocal: true,
        });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: userAuditInput,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              newlyResolvedPillars: { type: 'array', items: { type: 'string' } },
              pluginMood: { type: 'string', enum: ['cauteloso', 'defensivo', 'vacilante', 'sereno'] },
              nextHint: { type: 'string' },
              surrendered: { type: 'boolean' },
            },
            required: ['reply', 'newlyResolvedPillars', 'pluginMood', 'nextHint', 'surrendered'],
          },
        },
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim()) as {
        reply?: string;
        newlyResolvedPillars?: string[];
        pluginMood?: string;
        nextHint?: string;
        surrendered?: boolean;
      };

      const validRemaining = new Set(remainingPillars);
      const cleanNewlyResolved = Array.isArray(parsed.newlyResolvedPillars)
        ? parsed.newlyResolvedPillars.filter((p) => validRemaining.has(p))
        : [];
      const totalResolved = new Set([...resolvedPillars, ...cleanNewlyResolved]);
      const allResolved = allPillarIds.every((id) => totalResolved.has(id));

      res.json({
        reply: parsed.reply?.trim() || 'Registro recibido. Continúa presentando hechos verificables.',
        newlyResolvedPillars: cleanNewlyResolved,
        pluginMood: allResolved ? 'sereno' : VALID_MOODS.has(parsed.pluginMood || '') ? parsed.pluginMood : 'cauteloso',
        nextHint: allResolved ? '' : parsed.nextHint || '',
        escapeDelta: 0,
        surrendered: allResolved,
        providerEffective: 'gemini',
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message, canSwitchToLocal: true });
    }
  });

  // ── Protagonista Zorro guiado por usuario/equipo sobre el motor SSH miniyo.v2 ──
  function sanitizeFoxSuggestedCommand(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const cleaned = raw
      .replace(/[`\r\n]/g, ' ')
      .replace(/^\$\s*/, '')
      .trim()
      .slice(0, 96);
    if (!cleaned) return null;
    // Prohibir operadores de encadenamiento o comandos destructivos
    if (/[;&|><]|\b(rm|mv|chmod|chown|dd|mkfs|kill|reboot|shutdown|sudo)\b/i.test(cleaned)) {
      return null;
    }
    const allowedPrefix =
      /^(\\?ls(\s+-la)?|alias|unalias ls|pwd|cd(\s+[./a-zA-Z0-9_-]+)?|cat\s+[./a-zA-Z0-9_-]+|volver_campamento|salir_de_subroot|alpine_check_net|alpine_lock_ro|help|estado)$/;
    return allowedPrefix.test(cleaned) ? cleaned : null;
  }

  function buildOfflineFoxReply(params: {
    guidance: string;
    cwd: string;
    dayNumber: number;
    opBudget: number;
    exitedSubroot: boolean;
    lsAliasActive: boolean;
    rewriteCount: number;
    alpineHardening: string[];
    context: 'laberinto' | 'alpine';
  }): { reply: string; observation: string; suggestedCommand: string | null } {
    const q = params.guidance.toLowerCase();
    const nearMargin = params.opBudget <= 2;

    if (q.includes('campamento') || q.includes('volver') || q.includes('descans') || nearMargin) {
      return {
        reply: nearMargin
          ? `Nos quedan solo ${params.opBudget} ops en la Jornada ${params.dayNumber}. Si volvemos ahora al campamento conservamos todo lo encontrado y al amanecer reescribimos nuevas pistas.`
          : 'Buena idea cerrar el ciclo con calma. Si regresamos al campamento consolidamos los recibos y preparamos la siguiente entrada en miniyo.v2.',
        observation: `Margen de retorno en ${params.cwd}: ${params.opBudget} ops.`,
        suggestedCommand: 'volver_campamento',
      };
    }

    if (q.includes('alias') || q.includes('ocult') || q.includes('escond') || (params.lsAliasActive && q.includes('ls'))) {
      return {
        reply: params.lsAliasActive
          ? 'Olfateo un filtro en .ashrc que oculta ficheros al listar. Podemos auditar el alias o usar \\ls -la sin alterar nada en disco.'
          : 'El filtro ls ya está despejado; ahora vemos el árbol completo de /subroot.',
        observation: params.lsAliasActive
          ? 'Alias ls activo en BusyBox ash.'
          : 'Árbol visible sin filtro ls.',
        suggestedCommand: params.lsAliasActive ? 'alias' : '\\ls -la',
      };
    }

    if (q.includes('folio') || q.includes('libro') || q.includes('reescri')) {
      return {
        reply: `El laberinto lleva ${params.rewriteCount} reescrituras vivas. Si abrimos folio_vivo.txt vemos exactamente qué ha cambiado con nuestro último paso.`,
        observation: `Edición #${params.rewriteCount} en /subroot/folio_vivo.txt.`,
        suggestedCommand: 'cat /subroot/folio_vivo.txt',
      };
    }

    if (q.includes('salir') && !params.exitedSubroot) {
      return {
        reply:
          'Podemos cruzar el umbral de /subroot ahora mismo. Puck ya nos advirtió que al salir seguiremos todavía dentro del contenedor Alpine (bebe), pero así veremos qué pared separa este lado de cari.',
        observation: 'Umbral de salida de /subroot listo hacia el entorno Alpine.',
        suggestedCommand: 'salir_de_subroot',
      };
    }

    if (params.context === 'alpine' || params.exitedSubroot || q.includes('alpine') || q.includes('red') || q.includes('cari')) {
      const done = new Set(params.alpineHardening);
      const nextMeasure = !done.has('unalias_ls')
        ? { cmd: 'unalias ls', text: 'Primero limpiemos el filtro ls en esta sesión sin tocar el archivo original.' }
        : !done.has('alpine_check_net')
          ? { cmd: 'alpine_check_net', text: 'Auditemos el enlace entre bebe y cari para probar por qué no hay diálogo en vivo.' }
          : !done.has('alpine_lock_ro')
            ? { cmd: 'alpine_lock_ro', text: 'Apliquemos la protección temporal de solo lectura antes de cerrar el ciclo en Alpine.' }
            : { cmd: 'volver_campamento', text: 'Ya tenemos las tres medidas reversibles en Alpine. Podemos entrar y salir o contrastar la entrega real en cari.' };
      return {
        reply: nextMeasure.text,
        observation: `Contenedor Alpine (miniyo.v2) · Medidas reversibles: ${params.alpineHardening.length}/3.`,
        suggestedCommand: nextMeasure.cmd,
      };
    }

    if (q.includes('parte') || q.includes('ausencia') || q.includes('fecha')) {
      return {
        reply:
          'Vayamos a El_parte_de_ausencia: allí compararemos cuándo se escribió cada nota frente a cuándo llegó al espejo.',
        observation: `Ruta actual: ${params.cwd} · Objetivo: fechas reales de escritura.`,
        suggestedCommand: 'cd /subroot/El_parte_de_ausencia',
      };
    }

    return {
      reply: params.lsAliasActive
        ? `Estoy contigo en ${params.cwd} (Jornada ${params.dayNumber}). Antes de internarnos más, sugiero listar lo oculto con \\ls -la sin gastar ops para leer bien el terreno.`
        : `Seguimos en ${params.cwd} (Jornada ${params.dayNumber}, ${params.opBudget} ops). Si quieres, revisemos folio_vivo.txt o entremos en El_parte_de_ausencia para seguir trazando los Tres Tomos.`,
      observation: `Ubicación actual: ${params.cwd} · Reescritura #${params.rewriteCount}.`,
      suggestedCommand: params.lsAliasActive ? '\\ls -la' : 'cat /subroot/folio_vivo.txt',
    };
  }

  // ── Protocolo v2 (Jefa de Protocolo · Fox Malapinta Guild · Excalibur llama-server 17001..17006 · <= 8000 tokens) ──
  const PROTOCOL_V2_LOCAL_TOKEN_LIMIT = 8000;

  const LEGACY_LOCAL_MODEL_MAP: Record<string, ExcaliburLocalModelId> = {
    'gemma-3-12b-it': 'local_gemma',
    'gemma-3-12b-it-q4_k_m.gguf': 'local_gemma',
    // Qwen (:17002) retirado en Excalibur -> delegar a Gemma 3 12B (:17001 · Mariane)
    local_qwen: 'local_gemma',
    'qwen3-4b': 'local_gemma',
    'qwen3-4b-q4_k_m.gguf': 'local_gemma',
    'deepseek-r1-distill-qwen-7b': 'local_deepseek',
    'deepseek-r1-distill-qwen-7b-q4_k_m.gguf': 'local_deepseek',
    'ministral-3-8b': 'local_ministral',
    'ministral-3-8b-instruct-2512-q4_k_m.gguf': 'local_ministral',
    'gpt-oss-20b': 'local_gpt_oss',
    'gpt-oss-20b-mxfp4.gguf': 'local_gpt_oss',
    'llama-3.1-8b-instruct': 'local_llama',
    'meta-llama-3.1-8b-instruct-q4_k_m.gguf': 'local_llama',
  };

  function resolveExcaliburModelSpec(
    requested: unknown,
    fallbackId: ExcaliburLocalModelId = 'local_gemma',
  ): ExcaliburLocalModelSpec {
    if (typeof requested === 'string') {
      const trimmed = requested.trim();
      const lower = trimmed.toLowerCase();
      if (lower === 'local_qwen' || lower === 'qwen3-4b' || lower === 'qwen3-4b-q4_k_m.gguf') {
        return getConfiguredExcaliburModelSpec('local_gemma');
      }
      if (trimmed in EXCALIBUR_LOCAL_MODELS) {
        return getConfiguredExcaliburModelSpec(trimmed as ExcaliburLocalModelId);
      }
      const mapped = LEGACY_LOCAL_MODEL_MAP[lower];
      if (mapped) {
        return getConfiguredExcaliburModelSpec(mapped);
      }
    }
    return getConfiguredExcaliburModelSpec(fallbackId);
  }

  const VOICE_DEFAULT_EXCALIBUR_MODEL: Record<'Mariane' | 'Puck' | 'Miniyo.v2', ExcaliburLocalModelId> = {
    Mariane: 'local_gemma',        // Excalibur · Gemma 3 12B (:17001) · Orientación formativa y cotejo analítico (3-RAG)
    Puck: 'local_gpt_oss',         // Excalibur · GPT-OSS 20B (:17005) · Motor de Historias, autor, guía formador y visualPrompt
    'Miniyo.v2': 'local_deepseek', // Excalibur · DeepSeek R1 7B (:17003) · Laberinto /subroot, cortafuegos narrativo y reacción mimética
  };

  function estimateTokens(text: string): number {
    return Math.max(1, Math.ceil(text.length / 3.8));
  }

  function stripLlmReasoningWrappers(rawText: string): string {
    return extractFinalAnswerOnly(rawText);
  }

  function escapeRawNewlinesInJsonStrings(input: string): string {
    let out = '';
    let inString = false;
    let escaped = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (inString) {
        if (escaped) {
          out += ch;
          escaped = false;
        } else if (ch === '\\') {
          out += ch;
          escaped = true;
        } else if (ch === '"') {
          out += ch;
          inString = false;
        } else if (ch === '\n') {
          out += '\\n';
        } else if (ch === '\r') {
          out += '';
        } else if (ch === '\t') {
          out += '\\t';
        } else {
          out += ch;
        }
      } else {
        if (ch === '"') inString = true;
        out += ch;
      }
    }
    return out;
  }

  function extractBalancedJsonObjects(text: string): string[] {
    const candidates: string[] = [];
    for (let start = 0; start < text.length; start++) {
      if (text[start] !== '{') continue;
      let depth = 0;
      let inString = false;
      let escaped = false;
      for (let i = start; i < text.length; i++) {
        const ch = text[i];
        if (inString) {
          if (escaped) {
            escaped = false;
          } else if (ch === '\\') {
            escaped = true;
          } else if (ch === '"') {
            inString = false;
          }
          continue;
        }
        if (ch === '"') {
          inString = true;
        } else if (ch === '{') {
          depth += 1;
        } else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            candidates.push(text.slice(start, i + 1));
            start = i;
            break;
          }
        }
      }
    }
    return candidates;
  }

  function extractJsonFromLlmText(rawText: string): Record<string, unknown> | null {
    const cleaned = stripLlmReasoningWrappers(rawText);
    if (!cleaned) return null;

    const coerceRecord = (value: unknown): Record<string, unknown> | null => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        return value as Record<string, unknown>;
      }
      if (Array.isArray(value) && value.length === 1 && value[0] && typeof value[0] === 'object' && !Array.isArray(value[0])) {
        return value[0] as Record<string, unknown>;
      }
      return null;
    };

    const tryParse = (candidate: string): Record<string, unknown> | null => {
      const trimmed = candidate.trim();
      if (!trimmed) return null;
      try {
        return coerceRecord(JSON.parse(trimmed));
      } catch {
        // Tolerant repair: escape literal newlines inside strings, strip trailing commas, remove control chars
        const repaired = escapeRawNewlinesInJsonStrings(trimmed)
          .replace(/,\s*([}\]])/g, '$1')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, ' ');
        try {
          return coerceRecord(JSON.parse(repaired));
        } catch {
          if (repaired.startsWith('{') && !repaired.endsWith('}')) {
            try {
              return coerceRecord(JSON.parse(`${repaired}}`));
            } catch {
              return null;
            }
          }
          return null;
        }
      }
    };

    const direct = tryParse(cleaned);
    if (direct) return direct;

    // 1) Try explicit markdown ```json ... ``` blocks first (preferring the last one in case of commentary)
    const fencedMatches = Array.from(cleaned.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi));
    for (let i = fencedMatches.length - 1; i >= 0; i--) {
      const parsed = tryParse(fencedMatches[i][1] || '');
      if (parsed) return parsed;
    }

    // 2) Scan balanced {...} JSON objects (preferring the largest / last valid object)
    const balanced = extractBalancedJsonObjects(cleaned);
    for (let i = balanced.length - 1; i >= 0; i--) {
      const parsed = tryParse(balanced[i]);
      if (parsed) return parsed;
    }

    // 3) Fallback: greedy first '{' to last '}' (handles truncated outer JSON)
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return tryParse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    if (firstBrace >= 0) {
      return tryParse(cleaned.slice(firstBrace));
    }
    return null;
  }

  interface FoxBookRequestInput {
    bookKeyGrouped?: string | null;
    bookPagesCount?: number;
    ticketSeal?: string | null;
    stationName?: string;
    travelerAlias?: string;
    handoffId?: string | null;
    sourceServer?: string | null;
    bookTitle?: string;
    bookEdition?: string;
    bookFullText?: string;
    bookChapters?: Array<{ id?: string; title: string; content: string; choice?: string }>;
    bookChoices?: string[];
    teamName?: string;
    teamMembers?: string[];
    extraData?: Record<string, unknown>;
  }

  function hydrateFoxBookInput(foxBook?: FoxBookRequestInput): FoxBookRequestInput {
    const base: FoxBookRequestInput = foxBook ? { ...foxBook } : {};
    const hid = typeof base.handoffId === 'string' ? base.handoffId.trim() : '';
    if (hid && /^hx_[a-f0-9]{16,32}$/i.test(hid)) {
      pruneExpiredHandoffs();
      const stored = foxHandoffStore.get(hid)?.data;
      if (stored) {
        return {
          ...base,
          handoffId: hid,
          sourceServer: base.sourceServer || stored.sourceServer,
          bookKeyGrouped: base.bookKeyGrouped || stored.clave || null,
          ticketSeal: base.ticketSeal || stored.sello || null,
          stationName: base.stationName || stored.estacion,
          travelerAlias: base.travelerAlias || stored.alias,
          bookTitle: base.bookTitle || stored.bookTitle,
          bookEdition: base.bookEdition || stored.bookEdition,
          bookFullText:
            base.bookFullText && base.bookFullText.length >= (stored.bookFullText?.length || 0)
              ? base.bookFullText
              : stored.bookFullText || base.bookFullText,
          bookChapters:
            base.bookChapters && base.bookChapters.length > 0 ? base.bookChapters : stored.bookChapters,
          bookChoices:
            base.bookChoices && base.bookChoices.length > 0 ? base.bookChoices : stored.bookChoices,
          teamName: base.teamName || stored.teamName,
          teamMembers:
            base.teamMembers && base.teamMembers.length > 0 ? base.teamMembers : stored.teamMembers,
          extraData:
            stored.extraData || base.extraData
              ? { ...(stored.extraData || {}), ...(base.extraData || {}) }
              : undefined,
        };
      }
    }
    return base;
  }

  function formatCompactFoxBookDigest(foxBook?: FoxBookRequestInput): string {
    if (!foxBook) return 'fox=sin_clave';
    const parts: string[] = [];
    if (foxBook.travelerAlias) parts.push(`viajero=${String(foxBook.travelerAlias).slice(0, 28)}`);
    if (foxBook.teamName) parts.push(`equipo=${String(foxBook.teamName).slice(0, 36)}`);
    if (Array.isArray(foxBook.teamMembers) && foxBook.teamMembers.length > 0) {
      parts.push(`miembros=[${foxBook.teamMembers.slice(0, 6).join(',')}]`);
    }
    if (foxBook.bookTitle) parts.push(`libro="${String(foxBook.bookTitle).slice(0, 48)}"`);
    if (foxBook.bookKeyGrouped) parts.push(`clave_fox=${String(foxBook.bookKeyGrouped).slice(0, 32)}`);
    if (foxBook.bookPagesCount) parts.push(`pasos_fox=${Number(foxBook.bookPagesCount)}`);
    if (foxBook.bookFullText) parts.push(`chars_libro=${foxBook.bookFullText.length}`);
    if (Array.isArray(foxBook.bookChapters) && foxBook.bookChapters.length > 0) {
      parts.push(`caps=${foxBook.bookChapters.length}`);
    }
    if (foxBook.ticketSeal) parts.push(`sello=${String(foxBook.ticketSeal).slice(0, 16)}`);
    if (foxBook.stationName) parts.push(`estacion=${String(foxBook.stationName).slice(0, 28)}`);
    return parts.length > 0 ? parts.join(' ') : 'fox=pasarela_base';
  }

  function buildRichFoxBookContext(foxBook?: FoxBookRequestInput, maxChars = 2200): string {
    if (!foxBook) return '';
    const sections: string[] = [];

    const headerBits: string[] = [];
    if (foxBook.bookTitle) headerBits.push(`Título: «${String(foxBook.bookTitle).slice(0, 110)}»`);
    if (foxBook.bookEdition) headerBits.push(`Edición: ${String(foxBook.bookEdition).slice(0, 60)}`);
    if (foxBook.sourceServer) headerBits.push(`Origen: ${String(foxBook.sourceServer).slice(0, 60)}`);
    if (foxBook.travelerAlias) headerBits.push(`Usuario: ${String(foxBook.travelerAlias).slice(0, 48)}`);
    if (foxBook.teamName) headerBits.push(`Equipo: ${String(foxBook.teamName).slice(0, 72)}`);
    if (Array.isArray(foxBook.teamMembers) && foxBook.teamMembers.length > 0) {
      headerBits.push(`Integrantes (${foxBook.teamMembers.length}): ${foxBook.teamMembers.slice(0, 10).join(', ')}`);
    }
    if (headerBits.length > 0) {
      sections.push(`PAQUETE_HANDOFF_V2: ${headerBits.join(' · ')}`);
    }

    if (Array.isArray(foxBook.bookChoices) && foxBook.bookChoices.length > 0) {
      sections.push(`ELECCIONES_DEL_LIBRO: ${foxBook.bookChoices.slice(0, 24).join(' → ').slice(0, 260)}`);
    }

    if (Array.isArray(foxBook.bookChapters) && foxBook.bookChapters.length > 0) {
      const chList = foxBook.bookChapters
        .slice(0, 10)
        .map((c, idx) => {
          const snippet = String(c.content || '').replace(/\s+/g, ' ').trim().slice(0, 120);
          return `  ${idx + 1}. ${String(c.title || `Cap ${idx + 1}`).slice(0, 64)}${c.choice ? ` [decisión: ${c.choice.slice(0, 50)}]` : ''}${snippet ? ` — ${snippet}` : ''}`;
        })
        .join('\n');
      sections.push(`INDICE_CAPITULOS (${foxBook.bookChapters.length}):\n${chList}`);
    }

    const fullText = typeof foxBook.bookFullText === 'string' ? foxBook.bookFullText.replace(/\r\n/g, '\n').trim() : '';
    if (fullText) {
      const excerptBudget = Math.max(400, Math.min(1400, Math.floor(maxChars * 0.58)));
      if (fullText.length <= excerptBudget) {
        sections.push(`TEXTO_INTEGRO_LIBRO (${fullText.length} chars):\n${fullText}`);
      } else {
        const partLen = Math.floor(excerptBudget / 3);
        const startPart = fullText.slice(0, partLen).trim();
        const midStart = Math.max(partLen, Math.floor(fullText.length / 2 - partLen / 2));
        const midPart = fullText.slice(midStart, midStart + partLen).trim();
        const endPart = fullText.slice(Math.max(midStart + partLen, fullText.length - partLen)).trim();
        sections.push(
          `EXTRACTOS_LIBRO_COMPLETO (${fullText.length} chars totales · inicio/nudo/desenlace):\n[INICIO] ${startPart}\n[NUDO] ${midPart}\n[DESENLACE] ${endPart}`,
        );
      }
    }

    if (foxBook.extraData && typeof foxBook.extraData === 'object') {
      const extraEntries = Object.entries(foxBook.extraData)
        .filter(([k]) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype')
        .slice(0, 14)
        .map(([k, v]) => {
          const valStr = typeof v === 'string' ? v : JSON.stringify(v);
          return `${k}=${String(valStr || '').slice(0, 110)}`;
        });
      if (extraEntries.length > 0) {
        sections.push(`DATOS_EXTENSIBLES_EQUIPO: ${extraEntries.join(' | ').slice(0, 420)}`);
      }
    }

    const combined = sections.join('\n').trim();
    return combined.length > maxChars ? `${combined.slice(0, maxChars - 1)}…` : combined;
  }

  function formatCompactAxesDigest(axes?: Record<string, unknown>): string {
    if (!axes) return '';
    const keys = ['observacion', 'verificacion', 'prudencia', 'autonomia', 'tecnica'];
    const pairs = keys
      .filter((k) => typeof axes[k] === 'number')
      .map((k) => `${k.slice(0, 3)}=${Math.round(Number(axes[k]))}`);
    return pairs.length > 0 ? `PERFIL_USUARIO: ${pairs.join(' ')}` : '';
  }

  const REASONING_LOCAL_MODEL_IDS = new Set<ExcaliburLocalModelId>([
    'local_gpt_oss',
    'local_deepseek',
  ]);

  const discoveredLocalModelCache = new Map<string, string>();

  async function discoverServedModelId(baseUrl: string): Promise<string | null> {
    const cleanBase = baseUrl.replace(/\/chat\/completions\/?$/, '').replace(/\/+$/, '');
    const cached = discoveredLocalModelCache.get(cleanBase);
    if (cached) return cached;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const resp = await fetch(`${cleanBase}/models`, { method: 'GET', signal: controller.signal });
      if (!resp.ok) return null;
      const json = (await resp.json()) as { data?: Array<{ id?: string }> };
      const firstId = json.data?.find((m) => typeof m.id === 'string' && m.id.trim())?.id?.trim();
      if (firstId) {
        discoveredLocalModelCache.set(cleanBase, firstId);
        return firstId;
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function compactPromptForContextLimit(userPrompt: string, maxChars = 3200): string {
    const trimmed = userPrompt.trim();
    if (trimmed.length <= maxChars) return trimmed;
    const headLen = Math.floor(maxChars * 0.45);
    const tailLen = Math.max(400, maxChars - headLen - 40);
    return `${trimmed.slice(0, headLen).trim()}\n[...contexto recortado para ajustarse a n_ctx...]\n${trimmed.slice(-tailLen).trim()}`;
  }

  async function callExcaliburLlamaServer(params: {
    spec: ExcaliburLocalModelSpec;
    systemPrompt: string;
    userPrompt: string;
    maxTokens: number;
    timeoutMs?: number;
    temperature?: number;
    topP?: number;
    topK?: number;
    presencePenalty?: number;
    enableThinking?: boolean;
    /** GPT-OSS Harmony world author: prefer a short analysis, then a complete final. */
    reasoningEffort?: 'low';
    /** Set true ONLY when the prompt explicitly requests a JSON object response. */
    expectJson?: boolean;
  }): Promise<
    | {
        ok: true;
        rawText: string;
        promptTokens: number;
        outputTokens: number;
        totalTokens: number;
        finishReason?: string;
        durationMs: number;
        tokensPerSec: number;
        memoryRssMb: number;
      }
    | {
        ok: false;
        status: number;
        error: string;
        rejectReason?: NarrativeRejectReason;
        finishReason?: string;
        durationMs: number;
      }
  > {
    const startedAt = Date.now();
    const endpoint = params.spec.defaultBaseUrl.endsWith('/chat/completions')
      ? params.spec.defaultBaseUrl
      : `${params.spec.defaultBaseUrl}/chat/completions`;
    const estPrompt = estimateTokens(`${params.systemPrompt}\n${params.userPrompt}`);

    const effectiveTimeoutMs = params.timeoutMs ?? LOCAL_LLM_TIMEOUT_MS;
    const isReasoningModel = REASONING_LOCAL_MODEL_IDS.has(params.spec.id);
    const useHarmonyEffort = params.spec.id === 'local_gpt_oss' && params.reasoningEffort === 'low';
    // Keep sampling stable (never temperature 0.0 -> floor at 0.1)
    const effectiveTemp =
      typeof params.temperature === 'number' && Number.isFinite(params.temperature)
        ? Math.max(0.1, Math.min(1.35, params.temperature))
        : 0.65;

    type FetchAttemptOpts = {
      includeOptionalControls: boolean;
      modelOverride?: string;
      userPromptOverride?: string;
      maxTokensOverride?: number;
      forceDisableThinking?: boolean;
      omitThinkingKwargs?: boolean;
    };

    const doFetch = async (opts: FetchAttemptOpts) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);
      try {
        const activeUserPrompt = opts.userPromptOverride ?? params.userPrompt;
        const activeModel = opts.modelOverride || params.spec.defaultModel;
        const activeMaxTokens = opts.maxTokensOverride ?? params.maxTokens;
        const payload: Record<string, unknown> = {
          model: activeModel,
          max_tokens: activeMaxTokens,
          temperature: effectiveTemp,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: activeUserPrompt },
          ],
        };
        // T42 v3: Actually apply `forceDisableThinking` / `enableThinking: false` to payload,
        // with automatic fallback omitting those kwargs if llama-server rejects them with 400/422.
        const shouldDisableThinking =
          !opts.omitThinkingKwargs && (opts.forceDisableThinking === true || params.enableThinking === false);
        if (useHarmonyEffort) {
          if (!opts.omitThinkingKwargs) {
            payload.reasoning_effort = 'low';
            payload.chat_template_kwargs = { reasoning_effort: 'low' };
          }
          // Keep the upstream final and analysis channels separate. Never flatten them.
        } else if (shouldDisableThinking) {
          payload.chat_template_kwargs = { enable_thinking: false };
          if (params.spec.id === 'local_gpt_oss' || opts.forceDisableThinking === true) {
            payload.reasoning_format = 'none';
          }
        }
        if (opts.includeOptionalControls) {
          // Only request json_object GBNF grammar when the caller explicitly asks for JSON,
          // and never combine it with reasoning/thinking models (GPT-OSS Harmony, DeepSeek-R1),
          // where llama-server can return HTTP 500 or empty content.
          if (params.expectJson === true && !isReasoningModel && params.enableThinking !== true) {
            payload.response_format = { type: 'json_object' };
          }
          if (typeof params.topP === 'number' && Number.isFinite(params.topP)) {
            payload.top_p = Math.max(0.1, Math.min(1.0, params.topP));
          }
          if (typeof params.topK === 'number' && Number.isFinite(params.topK)) {
            payload.top_k = Math.max(1, Math.min(100, Math.round(params.topK)));
          }
          if (typeof params.presencePenalty === 'number' && Number.isFinite(params.presencePenalty)) {
            payload.presence_penalty = Math.max(-2.0, Math.min(2.0, params.presencePenalty));
          }
        }
        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        const bodyText = await upstream.text();
        return { ok: upstream.ok, status: upstream.status, bodyText };
      } finally {
        clearTimeout(timer);
      }
    };

    const parseCompletionBody = (bodyText: string) =>
      parseFinalOnlyCompletionBody(bodyText, estPrompt, estimateTokens);

    try {
      let attempt = await doFetch({ includeOptionalControls: true });

      // Retry cleanly on HTTP 400 / 404 / 422 / 500 / 501 (incompatible kwargs, thinking flags, json_object grammar, n_ctx, or model alias)
      if (!attempt.ok && [400, 404, 422, 500, 501].includes(attempt.status)) {
        const errLower = attempt.bodyText.toLowerCase();
        console.warn(
          `[excalibur-llm] ${params.spec.id} (${endpoint}) devolvió HTTP ${attempt.status}: ${attempt.bodyText.slice(0, 260)}. Reintentando con payload limpio...`,
        );
        const isCtxError =
          errLower.includes('exceed_context') ||
          errLower.includes('n_ctx') ||
          errLower.includes('context size') ||
          errLower.includes('too many tokens');
        const isModelError =
          attempt.status === 404 ||
          errLower.includes('model not found') ||
          errLower.includes('unknown model') ||
          errLower.includes('does not exist');

        let modelOverride: string | undefined;
        if (isModelError) {
          const discovered = await discoverServedModelId(params.spec.defaultBaseUrl);
          if (discovered && discovered !== params.spec.defaultModel) {
            modelOverride = discovered;
          }
        }

        const retryUserPrompt = isCtxError
          ? compactPromptForContextLimit(params.userPrompt, 2800)
          : undefined;
        const retryMaxTokens = isCtxError ? Math.min(params.maxTokens, 512) : undefined;

        attempt = await doFetch({
          includeOptionalControls: false,
          omitThinkingKwargs: true,
          modelOverride,
          userPromptOverride: retryUserPrompt,
          maxTokensOverride: retryMaxTokens,
        });
      }

      if (!attempt.ok) {
        const snippet = attempt.bodyText.replace(/\s+/g, ' ').trim().slice(0, 180);
        console.warn(
          `[excalibur-llm] Fallo definitivo en ${params.spec.id} (${endpoint}) HTTP ${attempt.status}: ${snippet}`,
        );
        return {
          ok: false,
          status: 502,
          durationMs: Math.max(1, Date.now() - startedAt),
          error: `${params.spec.name} [${params.spec.vendor}] respondió HTTP ${attempt.status}${snippet ? ` (${snippet})` : ''}.`,
        };
      }

      let parsed = parseCompletionBody(attempt.bodyText);

      // Final-only: retry missing final content with a bounded larger budget for Harmony Puck.
      // Other reasoning engines retain the existing thinking controls and compatibility retry.
      // NUNCA usar reasoning_content como relato.
      if (parsed.parsedOk && !parsed.hadDirectContent && isReasoningModel) {
        const retryFinalTokens = useHarmonyEffort
          ? Math.min(6144, Math.max(params.maxTokens + 1024, 4096))
          : Math.min(2048, Math.max(params.maxTokens + 320, 768));
        let secondAttempt = await doFetch({
          includeOptionalControls: false,
          userPromptOverride: params.userPrompt,
          maxTokensOverride: retryFinalTokens,
          forceDisableThinking: true,
        });
        if (!secondAttempt.ok && [400, 422].includes(secondAttempt.status)) {
          secondAttempt = await doFetch({
            includeOptionalControls: false,
            omitThinkingKwargs: true,
            userPromptOverride: params.userPrompt,
            maxTokensOverride: retryFinalTokens,
          });
        }
        if (secondAttempt.ok) {
          const secondParsed = parseCompletionBody(secondAttempt.bodyText);
          if (secondParsed.parsedOk && secondParsed.hadDirectContent && secondParsed.rawText) {
            parsed = secondParsed;
          }
        }
      }

      const durationMs = Math.max(1, Date.now() - startedAt);
      if (!parsed.parsedOk || !parsed.hadDirectContent || !parsed.rawText) {
        const rejectReason: NarrativeRejectReason =
          parsed.rejectReason || (parsed.hadReasoningOnly ? 'reasoning_without_final_content' : 'empty_final_content');
        console.warn(
          `[excalibur-llm] ${params.spec.id} (${endpoint}) rechazado por final-only (${rejectReason}).`,
        );
        return {
          ok: false,
          status: 502,
          rejectReason,
          finishReason: parsed.finishReason,
          durationMs,
          error:
            rejectReason === 'reasoning_without_final_content'
              ? `${params.spec.name} [${params.spec.vendor}] devolvió razonamiento sin respuesta final; se aplica respaldo de Guion local.`
              : `${params.spec.name} [${params.spec.vendor}] devolvió una respuesta vacía o inválida; se aplica respaldo de Guion local.`,
        };
      }

      if (params.expectJson === true && isLikelyTruncatedJson(parsed.rawText, parsed.finishReason)) {
        console.warn(
          `[excalibur-llm] ${params.spec.id} (${endpoint}) devolvió JSON truncado (finish_reason=${parsed.finishReason || 'unknown'}).`,
        );
        return {
          ok: false,
          status: 502,
          rejectReason: 'truncated_json',
          finishReason: parsed.finishReason,
          durationMs,
          error: `${params.spec.name} [${params.spec.vendor}] devolvió JSON truncado antes de cerrar el objeto; se aplica respaldo de Guion local.`,
        };
      }

      const tokensPerSec = Number(((parsed.outputTokens / Math.max(durationMs, 1)) * 1000).toFixed(2));
      const memoryRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

      return {
        ok: true,
        rawText: parsed.rawText,
        promptTokens: parsed.promptTokens,
        outputTokens: parsed.outputTokens,
        totalTokens: parsed.totalTokens,
        finishReason: parsed.finishReason,
        durationMs,
        tokensPerSec,
        memoryRssMb,
      };
    } catch (err) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const isAbort =
        err instanceof Error && (err.name === 'AbortError' || err.message.toLowerCase().includes('abort'));
      const errDetail = err instanceof Error ? err.message : String(err);
      const isOfflineHost =
        !isAbort &&
        (errDetail.toLowerCase().includes('fetch failed') ||
          errDetail.toLowerCase().includes('econnrefused') ||
          errDetail.toLowerCase().includes('enotfound'));
      if (isAbort || !isOfflineHost) {
        console.info(`[excalibur-llm] ${params.spec.id} (${endpoint}): ${errDetail}`);
      }
      return {
        ok: false,
        status: isAbort ? 504 : 503,
        rejectReason: isAbort ? 'timeout' : undefined,
        durationMs,
        error: isAbort
          ? `${params.spec.name} (${params.spec.vendor}) agotó el límite de ${Math.round(effectiveTimeoutMs / 1000)}s.`
          : `No se pudo conectar con ${params.spec.name} en ${params.spec.defaultBaseUrl} (${params.spec.vendor} · ${errDetail}). Comprueba que el llama-server local está levantado en Excalibur o cambia a Guion local.`,
      };
    }
  }

  app.post('/api/fox-guide', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    const body = (req.body || {}) as {
      guidance?: string;
      engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
      localModel?: string;
      trainingProfile?: string;
      ragMod?: 'qwen_triage' | 'qwen_formacion' | 'mariane_triage' | 'mariane_formacion' | 'core_alawise' | 'story';
      comFlt?: 0 | 1;
      incCor?: 0 | 1;
      context?: 'laberinto' | 'alpine';
      cwd?: string;
      dayNumber?: number;
      opBudget?: number;
      exitedSubroot?: boolean;
      lsAliasActive?: boolean;
      rewriteCount?: number;
      alpineHardening?: string[];
      foxBook?: FoxBookRequestInput;
      profileAxes?: Record<string, number>;
      recentHistory?: Array<{ guidance: string; reply: string }>;
      puckTrainingContext?: string;
    };

    const guidance = (body.guidance || '').trim().slice(0, 360);
    if (!guidance) {
      res.status(400).json({ error: 'Escribe una indicación breve para guiar a Mariane.' });
      return;
    }

    const engine = body.engine || 'guion_local';
    const modelSpec = resolveExcaliburModelSpec(body.localModel, 'local_gemma');
    const integratedMariane = engine === 'gemma_local' && modelSpec.id === 'local_gemma';
    const orientation = integratedMariane ? await readMarianeOrientation(body.trainingProfile || 'systems') : undefined;
    const ragMod: 'qwen_triage' | 'qwen_formacion' | 'core_alawise' | 'story' =
      body.ragMod === 'qwen_triage' || body.ragMod === 'mariane_triage'
        ? 'qwen_triage'
        : body.ragMod === 'qwen_formacion' || body.ragMod === 'mariane_formacion'
          ? 'qwen_formacion'
          : body.ragMod === 'core_alawise'
            ? 'core_alawise'
            : 'story';
    const comFlt: 0 | 1 = body.comFlt === 0 ? 0 : 1;
    const incCor: 0 | 1 = body.incCor === 1 ? 1 : 0;
    const cwd = (body.cwd || '/subroot').slice(0, 120);
    const dayNumber = Math.max(1, Number(body.dayNumber) || 1);
    const opBudget = Math.max(0, Number(body.opBudget ?? 10));
    const exitedSubroot = Boolean(body.exitedSubroot);
    const lsAliasActive = Boolean(body.lsAliasActive);
    const rewriteCount = Math.max(0, Number(body.rewriteCount) || 0);
    const alpineHardening = Array.isArray(body.alpineHardening) ? body.alpineHardening.slice(0, 6) : [];
    const context: 'laberinto' | 'alpine' = body.context === 'alpine' ? 'alpine' : 'laberinto';

    // 3-Corpus RAG evaluation when user selects Triaje, Formación, or Core Alawise
    const dualRag =
      ragMod === 'qwen_triage' || ragMod === 'qwen_formacion' || ragMod === 'core_alawise'
        ? ragStore.queryDualRag({
            rag_mod: ragMod,
            qry_txt: guidance,
            com_flt: comFlt,
            inc_cor: incCor,
          })
        : null;

    if (dualRag && dualRag.shouldAbstain) {
      const promptTokens = estimateTokens(guidance);
      const reply = dualRag.abstentionReason || 'Sin evidencia verificable en el corpus seleccionado.';
      res.json({
        reply,
        observation: dualRag.suggestedSwitchMode
          ? `Aislamiento RAG · Cambia a ${dualRag.suggestedSwitchMode}`
          : `Abstención verificable · ${dualRag.rag_crp}`,
        suggestedCommand: '',
        protocolVersion: '2.0',
        engineUsed: engine,
        modelId: modelSpec.id,
        modelLabel: `${ragMod} · Abstención SPDX`,
        ragCitations: dualRag,
        studyCases: orientation?.studyCases,
        tokenBudget: {
          promptTokens,
          outputTokens: estimateTokens(reply),
          totalTokens: promptTokens + estimateTokens(reply),
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    if (engine === 'guion_local') {
      const local = buildOfflineFoxReply({
        guidance,
        cwd,
        dayNumber,
        opBudget,
        exitedSubroot,
        lsAliasActive,
        rewriteCount,
        alpineHardening,
        context,
      });
      const offlineReply =
        dualRag && dualRag.chunks.length > 0
          ? dualRag.hasVerbatimOnly
            ? `Cita literal obligatoria (${dualRag.chunks[0].license_spdx}): ${dualRag.chunks[0].text.slice(0, 260)}`
            : `[${dualRag.rag_mod} · ${dualRag.chunks[0].license_spdx}] ${dualRag.chunks[0].heading_path}: ${dualRag.chunks[0].text.slice(0, 240)}`
          : local.reply;
      const promptTokens = estimateTokens(guidance);
      const outputTokens = estimateTokens(offlineReply + local.observation);
      res.json({
        ...local,
        reply: offlineReply,
        observation: dualRag
          ? `${dualRag.rag_mod} (${dualRag.chunks.length} citas · com_flt=${comFlt})`
          : local.observation,
        protocolVersion: '2.0',
        engineUsed: 'guion_local',
        modelId: 'guion-local-v2',
        modelLabel: dualRag ? `Guion local · ${dualRag.rag_mod}` : 'Guion local v2 (sin conexión)',
        ragCitations: dualRag || undefined,
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    // Protocolo v3: Puck (GPT-OSS 20B :17005) es el Motor de Historias y autor/guía formador;
    // Mariane (Gemma 3 12B :17001) hace orientación formativa y cotejo con su 3-RAG analítico bajo consulta;
    // Miniyo.v2 (DeepSeek R1 7B :17003) controla el laberinto /subroot con fichas compactas.
    const isStoryEngine = modelSpec.id === 'local_gpt_oss';
    const foxRag = !dualRag
      ? ragStore.retrieve({
          tier: isStoryEngine ? 'qwen' : 'core',
          queryText: `${guidance} ${cwd} ${context} ${body.foxBook?.stationName || ''}`,
          cwd,
          maxChunks: isStoryEngine ? 5 : 2,
          maxChars: isStoryEngine ? 2400 : 850,
        })
      : null;

    const systemPrompt =
      dualRag && ragMod === 'qwen_triage'
        ? `Protocolo 3-RAG (<=8000 tok) · Modo qwen_triage (corpus aislado human_research · Belmont, Menlo, Heuer ACH, ODNI ICD 203, NIST SP 1270/800-61r3, PagerDuty IR).
Reglas obligatorias:
1. Separa explícitamente hechos observables, hipótesis en competencia (ACH) e incertidumbres.
2. Cita siempre heading_path, source_url y license_spdx del fragmento recuperado.${dualRag.core_chunks.length > 0 ? ' Si aparece bloque inc_cor=1, integra una nota breve de cautela AlaWise citando https://www.alawise.es/1-s (CC-BY-NC-SA-4.0).' : ''}
3. Si falta evidencia verificable o pertenece a Linux/Kernel o Core Alawise, abstente y recomienda conmutar de modo.
Devuelve SOLO JSON: {"reply":"...","observation":"max 85 chars","suggestedCommand":""}`
        : dualRag && ragMod === 'qwen_formacion'
          ? `Protocolo 3-RAG (<=8000 tok) · Modo qwen_formacion (corpus aislado linux_foundation · LFCS 5 dominios vigentes [LFCE retirada], OpenSSF, CNCF, iPXE).
Reglas obligatorias:
1. Estructura en: Concepto clave -> Práctica guiada (comandos exactos) -> Verificación rápida.
2. Cita siempre heading_path, source_url y license_spdx.${dualRag.core_chunks.length > 0 ? ' Si aparece bloque inc_cor=1, añade un contraste breve de cautela AlaWise (p. ej. Ley del Menor Asombro) citando https://www.alawise.es/1-s (CC-BY-NC-SA-4.0).' : ''}
3. Si un fragmento tiene citation_mode=verbatim_excerpt_only (CC-BY-ND-4.0), reprodúcelo como cita literal sin reescribir.
4. Nunca recomiendes cursos cerrados de training.linuxfoundation.org.
Devuelve SOLO JSON: {"reply":"...","observation":"max 85 chars","suggestedCommand":""}`
          : dualRag && ragMod === 'core_alawise'
            ? `Protocolo 3-RAG (<=8000 tok) · Modo core_alawise (corpus aislado core · Biblioteca abierta alawise.es, CC-BY-NC-SA-4.0 · https://www.alawise.es/1-s).
Reglas obligatorias:
1. Contrasta sobre los cinco ejes de AlaWise: Dogma, Ética, Moralidad, Libertad y AlaWise (Cautela).
2. Cruza al menos dos obras pertinentes del catálogo (Sun Tzu, Maquiavelo, Hammurabi, Tao Te Ching, The Tao of Programming, Quijote, Divina Comedia, Kalevala, Kempis, Krishnamurti, Gibran, Kipling, Rig Vedas) indicando obra y URL en alawise.es.
3. Nunca inventes citas textuales entre comillas si el pasaje literal no aparece en el contexto recuperado.
4. Incluye siempre la atribución https://www.alawise.es/1-s y CC-BY-NC-SA-4.0.
Devuelve SOLO JSON: {"reply":"...","observation":"max 85 chars","suggestedCommand":""}`
            : `Protocolo v3 (<=8000 tok) · Eres Mariane (Gemma 3 12B · Orientación formativa, cotejo y resolución con el jugador) analizando exclusivamente hechos observables junto a Puck (GPT-OSS 20B · Autor y guía formador) y Miniyo.v2 (DeepSeek R1 7B · Laberinto /subroot).
Reglas:
1. Tono riguroso, claro y conciso en español (2 frases max), basado solo en hechos observables y el contexto analítico proporcionado; nunca deduzcas culpa ni engaño por pausas de respuesta.
2. Nunca destruyas pruebas ni propongas rm/mv/chmod/kill.
3. Sugiere 1 comando exacto de esta lista (o ""):
\\ls -la | alias | unalias ls | pwd | cd /subroot | cd /subroot/El_parte_de_ausencia | cd /subroot/Al_recibir_el_pie_cedo_el_turno | cd .. | cat /subroot/folio_vivo.txt | volver_campamento | salir_de_subroot | alpine_check_net | alpine_lock_ro
Devuelve SOLO JSON: {"reply":"...","observation":"max 85 chars","suggestedCommand":"..."}`;

    const historyText = Array.isArray(body.recentHistory) && body.recentHistory.length > 0
      ? body.recentHistory
          .slice(-2)
          .map((h) => `G:${String(h.guidance || '').slice(0, 85)} -> M:${String(h.reply || '').slice(0, 105)}`)
          .join('\n')
      : 'Ninguno';

    const hydratedFoxBook = hydrateFoxBookInput(body.foxBook);
    const foxDigest = formatCompactFoxBookDigest(hydratedFoxBook);
    const foxRichBlock = buildRichFoxBookContext(hydratedFoxBook, 950);
    const axesDigest = formatCompactAxesDigest(body.profileAxes);

    const puckDirectedBlock =
      typeof body.puckTrainingContext === 'string' && body.puckTrainingContext.trim()
        ? body.puckTrainingContext.trim().slice(0, 1400)
        : '';

    const userContextPrompt = [
      ...(!dualRag && orientation?.promptBlock ? [orientation.promptBlock] : []),
      ...(dualRag ? [dualRag.promptBlock] : foxRag?.block ? [foxRag.block] : []),
      ...(puckDirectedBlock ? [puckDirectedBlock] : []),
      `LIBRO_FOX: ${foxDigest}`,
      ...(foxRichBlock ? [foxRichBlock] : []),
      ...(axesDigest ? [axesDigest] : []),
      `ESTADO: ctx=${context} cwd=${cwd} dia=${dayNumber} ops=${opBudget} rw=${rewriteCount} ls_alias=${lsAliasActive ? 1 : 0} salio_subroot=${exitedSubroot ? 1 : 0} alpine=${alpineHardening.join(',') || '0'}`,
      `HIST:\n${historyText}`,
      `GUIA: "${guidance}"`,
    ].join('\n');

    const integratedSystemPrompt = integratedMariane ? systemPrompt + '\n' + MARIANE_ORIENTATION_RULES : systemPrompt;
    const promptTokens = estimateTokens(integratedSystemPrompt + '\n' + userContextPrompt);
    const qwenSampling = dualRag
      ? dualRag.sampling
      : ragStore.getQwenProfile('qwen_triage');

    if (engine === 'gemma_local') {
      const result = await callExcaliburLlamaServer({
        spec: modelSpec,
        systemPrompt: integratedSystemPrompt,
        userPrompt: userContextPrompt,
        maxTokens: dualRag ? 640 : 420,
        temperature: isStoryEngine ? qwenSampling.temperature : 0.65,
        topP: isStoryEngine ? qwenSampling.top_p : undefined,
        topK: isStoryEngine ? qwenSampling.top_k_sampling : undefined,
        presencePenalty: isStoryEngine ? qwenSampling.presence_penalty : undefined,
        enableThinking: isStoryEngine ? false : undefined,
        expectJson: true,
      });

      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          canSwitchToLocal: true,
        });
        return;
      }

      const parsedObj = extractJsonFromLlmText(result.rawText);
      const reply =
        typeof parsedObj?.reply === 'string' && parsedObj.reply.trim()
          ? parsedObj.reply.trim()
          : stripLlmReasoningWrappers(result.rawText).slice(0, 420) ||
            'Sigo tu rastro con calma en miniyo.v2.';
      const observation =
        typeof parsedObj?.observation === 'string' && parsedObj.observation.trim()
          ? parsedObj.observation.trim().slice(0, 110)
          : `${modelSpec.name} · ${dualRag ? dualRag.rag_mod : cwd}`;

      res.json({
        reply,
        observation,
        suggestedCommand: sanitizeFoxSuggestedCommand(parsedObj?.suggestedCommand),
        protocolVersion: '2.0',
        engineUsed: 'gemma_local',
        modelId: modelSpec.id,
        modelFile: modelSpec.defaultModel,
        modelLabel: dualRag ? `${modelSpec.name} · ${dualRag.rag_mod}` : `${modelSpec.name} · ${modelSpec.vendor}`,
        ragCitations: dualRag || undefined,
        studyCases: orientation?.studyCases,
        tokenBudget: {
          promptTokens: result.promptTokens,
          outputTokens: result.outputTokens,
          totalTokens: result.totalTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    // Motor: gemini_api (vía SDK oficial @google/genai · Interactions API en servidor · Protocolo v2 compacto)
    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: FOX_GEMINI_MODEL,
        system_instruction: systemPrompt,
        input: userContextPrompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              observation: { type: 'string' },
              suggestedCommand: { type: 'string' },
            },
            required: ['reply', 'observation', 'suggestedCommand'],
          },
        },
      });

      const rawOut = (interaction.output_text || '{}').trim();
      const parsed = JSON.parse(rawOut) as {
        reply?: string;
        observation?: string;
        suggestedCommand?: string;
      };
      const outputTokens = estimateTokens(rawOut);

      res.json({
        reply: (parsed.reply || 'Escucho tu indicación y observo la sala antes de moverme.').trim(),
        observation: (parsed.observation || `${cwd} · Jornada ${dayNumber}`).trim().slice(0, 110),
        suggestedCommand: sanitizeFoxSuggestedCommand(parsed.suggestedCommand),
        protocolVersion: '2.0',
        engineUsed: 'gemini_api',
        modelId: FOX_GEMINI_MODEL,
        modelLabel: `Gemini API (${FOX_GEMINI_MODEL})`,
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message, canSwitchToLocal: true });
    }
  });

  // ── Protocolo v2: Reescritura auténtica a cada jugada (Mariane=Gemma:17001 Motor de Historias + RAG completo, Puck=GPT-OSS:17005, Miniyo.v2=DeepSeek:17003, o Conjunto) ──
  app.post('/api/book-rewrite-v2', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    const body = (req.body || {}) as {
      voice?: 'Mariane' | 'Puck' | 'Miniyo.v2' | 'Conjunto';
      engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
      localModel?: string;
      overrideVoiceModel?: boolean;
      tome?: 1 | 2 | 3;
      cwd?: string;
      dayNumber?: number;
      rewriteCount?: number;
      lastAction?: string;
      playerNote?: string;
      foxBook?: FoxBookRequestInput;
      profileAxes?: Record<string, number>;
    };

    const voice: 'Mariane' | 'Puck' | 'Miniyo.v2' | 'Conjunto' =
      body.voice === 'Puck' || body.voice === 'Miniyo.v2' || body.voice === 'Conjunto'
        ? body.voice
        : 'Mariane';
    const engine = body.engine || 'guion_local';
    const tome: 1 | 2 | 3 = body.tome === 1 || body.tome === 3 ? body.tome : 2;
    const cwd = (body.cwd || '/subroot').slice(0, 100);
    const dayNumber = Math.max(1, Number(body.dayNumber) || 1);
    const rewriteCount = Math.max(0, Number(body.rewriteCount) || 0);
    const lastAction = (body.lastAction || 'inspección del umbral').trim().slice(0, 120);
    const playerNote = (body.playerNote || '').trim().slice(0, 220);
    const hydratedFoxBook = hydrateFoxBookInput(body.foxBook);
    const foxDigest = formatCompactFoxBookDigest(hydratedFoxBook);
    const foxRichBlock = buildRichFoxBookContext(hydratedFoxBook, 1100);
    const axesDigest = formatCompactAxesDigest(body.profileAxes);

    const buildVoicePrompt = (v: 'Mariane' | 'Puck' | 'Miniyo.v2', targetModelId?: ExcaliburLocalModelId) => {
      const isStoryModel = (targetModelId || VOICE_DEFAULT_EXCALIBUR_MODEL[v]) === 'local_gpt_oss';
      const voiceRag = ragStore.retrieve({
        tier: isStoryModel ? 'qwen' : 'core',
        queryText: `${v} ${cwd} ${lastAction} ${playerNote} ${foxDigest}`,
        cwd,
        maxChunks: isStoryModel ? 4 : 2,
        maxChars: isStoryModel ? 2200 : 850,
      });

      const roleDesc =
        v === 'Mariane'
          ? 'Eres Mariane (Gemma 3 12B · Orientación formativa, cotejo y resolución con el jugador): sintetizas hechos observables e hipótesis verificables en función de las pruebas aportadas por el usuario y el equipo.'
          : v === 'Puck'
            ? 'Eres Puck (GPT-OSS 20B · Motor de Historias, autor y guía formador): tejes la trama, los expedientes y el margen formativo con voz literaria, clara y precisa.'
            : 'Eres Miniyo.v2 (DeepSeek R1 7B · Control del laberinto /subroot y reacción mimética): expresas el cortafuegos narrativo y la coherencia de salas sin alterar pruebas originales.';

      const systemPrompt = `Protocolo v3 (<=8000 tok) · ${roleDesc}
Reescribe en español una estrofa auténtica (2 frases max, <=210 caracteres) para la hoja #${rewriteCount + 1} del Tomo ${tome} de labyrinth.t42.pro a partir del RAG autorizado, del libro y equipo recibidos y la última jugada.
Reglas: no reveles secretos externos, no propongas acciones destructivas, mantén rigor con las fechas.
Devuelve SOLO JSON: {"stanza":"...","rewriteEffect":"max 95 chars"}`;

      const userInput = [
        ...(voiceRag.block ? [voiceRag.block] : []),
        `LIBRO_FOX: ${foxDigest}`,
        ...(foxRichBlock ? [foxRichBlock] : []),
        ...(axesDigest ? [axesDigest] : []),
        `SALA=${cwd} | JORNADA=${dayNumber} | HOJA=#${rewriteCount + 1} | JUGADA="${lastAction}"${
          playerNote ? ` | NOTA="${playerNote}"` : ''
        }`,
      ].join('\n');

      return { systemPrompt, userInput };
    };

    const buildOfflineStanza = (v: 'Mariane' | 'Puck' | 'Miniyo.v2') => {
      const teamLabel = hydratedFoxBook.teamName ? ` (equipo ${hydratedFoxBook.teamName})` : '';
      const keyTag = hydratedFoxBook.bookTitle
        ? `«${hydratedFoxBook.bookTitle}»${teamLabel}`
        : hydratedFoxBook.bookKeyGrouped
          ? `clave ${hydratedFoxBook.bookKeyGrouped}${teamLabel}`
          : hydratedFoxBook.ticketSeal
            ? `sello «${hydratedFoxBook.ticketSeal}»${teamLabel}`
            : `la pasarela fox.t42.pro${teamLabel}`;
      if (v === 'Mariane') {
        return `Mariane (Gemma 3 12B · Orientación formativa y cotejo) registra la hoja #${rewriteCount + 1} desde ${keyTag}: «Tras "${lastAction}", cotejo únicamente los hechos verificables disponibles en ${cwd}.»`;
      }
      if (v === 'Puck') {
        return `Puck (GPT-OSS 20B · Autor y guía formador) anota en el Tomo ${tome}: «Tejo el margen formativo en la Jornada ${dayNumber} tras "${lastAction}" para que el expediente sea contrastable sin ruido.»`;
      }
      return `Miniyo.v2 (DeepSeek R1 7B · Laberinto) responde en ${cwd}: «Tu gesto en "${lastAction}" mantiene coherencia de sala y actualiza folio_vivo.txt sin tocar las pruebas originales.»`;
    };

    if (engine === 'guion_local') {
      if (voice === 'Conjunto') {
        const triad: Array<'Mariane' | 'Puck' | 'Miniyo.v2'> = ['Mariane', 'Puck', 'Miniyo.v2'];
        const pieces = triad.map((v) => ({
          voice: v,
          modelId: VOICE_DEFAULT_EXCALIBUR_MODEL[v],
          stanza: buildOfflineStanza(v),
        }));
        const combined = pieces.map((p) => p.stanza).join(' ');
        const promptTokens = estimateTokens(lastAction + playerNote + foxDigest);
        const outputTokens = estimateTokens(combined);
        res.json({
          stanza: combined,
          rewriteEffect: `Hoja #${rewriteCount + 1} reescrita en Conjunto (Mariane + Puck + Miniyo.v2 · Guion local).`,
          voice: 'Conjunto',
          voices: pieces,
          protocolVersion: '2.0',
          engineUsed: 'guion_local',
          modelId: 'conjunto-guion-local',
          modelLabel: 'Conjunto · Guion local v2',
          tokenBudget: {
            promptTokens,
            outputTokens,
            totalTokens: promptTokens + outputTokens,
            limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
          },
        });
        return;
      }

      const stanza = buildOfflineStanza(voice);
      const promptTokens = estimateTokens(lastAction + playerNote + foxDigest);
      const outputTokens = estimateTokens(stanza);
      res.json({
        stanza,
        rewriteEffect: `Hoja #${rewriteCount + 1} reescrita por ${voice} (Protocolo v2 · Guion local).`,
        voice,
        protocolVersion: '2.0',
        engineUsed: 'guion_local',
        modelId: 'guion-local-v2',
        modelLabel: 'Guion local v2',
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    if (engine === 'gemma_local') {
      if (voice === 'Conjunto') {
        const triad: Array<'Mariane' | 'Puck' | 'Miniyo.v2'> = ['Mariane', 'Puck', 'Miniyo.v2'];
        const runTriadVoice = async (v: 'Mariane' | 'Puck' | 'Miniyo.v2') => {
          const spec = EXCALIBUR_LOCAL_MODELS[VOICE_DEFAULT_EXCALIBUR_MODEL[v]];
          const { systemPrompt, userInput } = buildVoicePrompt(v, spec.id);
          const r = await callExcaliburLlamaServer({
            spec,
            systemPrompt,
            userPrompt: userInput,
            maxTokens: 380,
            enableThinking: spec.id === 'local_deepseek' ? false : undefined,
            expectJson: true,
          });
          if (!r.ok) {
            return { voice: v, spec, ok: false as const, error: r.error };
          }
          const parsedObj = extractJsonFromLlmText(r.rawText);
          const stanza =
            typeof parsedObj?.stanza === 'string' && parsedObj.stanza.trim()
              ? parsedObj.stanza.trim().slice(0, 260)
              : stripLlmReasoningWrappers(r.rawText).slice(0, 240) ||
                buildOfflineStanza(v);
          return {
            voice: v,
            spec,
            ok: true as const,
            stanza,
            promptTokens: r.promptTokens,
            outputTokens: r.outputTokens,
            totalTokens: r.totalTokens,
          };
        };

        const results = EXCALIBUR_PARALLEL_LLMS
          ? await Promise.all(triad.map(runTriadVoice))
          : [await runTriadVoice('Mariane'), await runTriadVoice('Puck'), await runTriadVoice('Miniyo.v2')];

        const okResults = results.filter((r) => r.ok);
        if (okResults.length === 0) {
          const anyTimeout = results.some((r) => !r.ok && r.error.includes('agotó el límite'));
          const detailSummary = results
            .filter((r) => !r.ok)
            .map((r) => `${r.voice}: ${r.error}`)
            .join(' | ');
          res.status(anyTimeout ? 504 : 503).json({
            error: `Ninguno de los servidores llama-server configurados respondió en Excalibur (${detailSummary.slice(0, 320)}).`,
            canSwitchToLocal: true,
          });
          return;
        }

        const combinedStanza = okResults.map((r) => `[${r.voice}] ${r.stanza}`).join(' ');
        const totalPrompt = okResults.reduce((acc, r) => acc + r.promptTokens, 0);
        const totalOut = okResults.reduce((acc, r) => acc + r.outputTokens, 0);
        const activeModelIds = okResults.map((r) => r.spec.id).join('+');
        const activeVendors = okResults.map((r) => `${r.voice}:${r.spec.vendor}`).join(' · ');

        res.json({
          stanza: combinedStanza.slice(0, 780),
          rewriteEffect: `Hoja #${rewriteCount + 1} reescrita en Conjunto (${okResults.length}/3 voces Excalibur · ${activeVendors}).`,
          voice: 'Conjunto',
          voices: okResults.map((r) => ({
            voice: r.voice,
            modelId: r.spec.id,
            vendor: r.spec.vendor,
            stanza: r.stanza,
            tokens: r.totalTokens,
          })),
          protocolVersion: '2.0',
          engineUsed: 'gemma_local',
          modelId: activeModelIds,
          modelLabel: `Conjunto Excalibur (${okResults.map((r) => r.spec.name.replace('Excalibur · ', '')).join(' + ')})`,
          tokenBudget: {
            promptTokens: totalPrompt,
            outputTokens: totalOut,
            totalTokens: totalPrompt + totalOut,
            limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
          },
        });
        return;
      }

      // Voz individual: por defecto enruta a su modelo canónico de Excalibur (Mariane->Gemma:17001 Motor de Historias + RAG completo, Puck->GPT-OSS:17005, Miniyo.v2->DeepSeek:17003)
      const canonicalId = VOICE_DEFAULT_EXCALIBUR_MODEL[voice];
      const requestedSpec = resolveExcaliburModelSpec(body.localModel, canonicalId);
      const isAltModel =
        requestedSpec.id === 'local_ministral' ||
        requestedSpec.id === 'local_llama';
      const spec = body.overrideVoiceModel || isAltModel ? requestedSpec : EXCALIBUR_LOCAL_MODELS[canonicalId];

      const { systemPrompt, userInput } = buildVoicePrompt(voice, spec.id);
      const result = await callExcaliburLlamaServer({
        spec,
        systemPrompt,
        userPrompt: userInput,
        maxTokens: 420,
        enableThinking: spec.id === 'local_deepseek' ? false : undefined,
        expectJson: true,
      });

      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          canSwitchToLocal: true,
        });
        return;
      }

      const parsedObj = extractJsonFromLlmText(result.rawText);
      const stanza =
        typeof parsedObj?.stanza === 'string' && parsedObj.stanza.trim()
          ? parsedObj.stanza.trim().slice(0, 320)
          : stripLlmReasoningWrappers(result.rawText).slice(0, 300) ||
            buildOfflineStanza(voice);
      const rewriteEffect =
        typeof parsedObj?.rewriteEffect === 'string' && parsedObj.rewriteEffect.trim()
          ? parsedObj.rewriteEffect.trim().slice(0, 120)
          : `Hoja #${rewriteCount + 1} reescrita por ${voice} con ${spec.name} (${spec.vendor}).`;

      res.json({
        stanza,
        rewriteEffect,
        voice,
        protocolVersion: '2.0',
        engineUsed: 'gemma_local',
        modelId: spec.id,
        modelFile: spec.defaultModel,
        modelLabel: `${spec.name} · ${spec.vendor}`,
        tokenBudget: {
          promptTokens: result.promptTokens,
          outputTokens: result.outputTokens,
          totalTokens: result.totalTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
      return;
    }

    // Motor: gemini_api (vía @google/genai Interactions API · soporta voz individual o Conjunto de 3 voces)
    try {
      const ai = getGeminiClient();
      const systemPrompt =
        voice === 'Conjunto'
          ? `Protocolo v2 (<=8000 tok) · Reescribe en español una escena breve (3 frases max, <=420 caracteres) combinando las 3 voces de labyrinth.t42.pro a partir del libro traído desde fox.t42.pro y la última jugada:
- [Mariane]: desvela la historia en función del usuario.
- [Puck]: el Ángel, protege el margen y la calma.
- [Miniyo.v2]: manifestación de libertad del usuario.
Devuelve SOLO JSON: {"stanza":"...","rewriteEffect":"max 95 chars"}`
          : buildVoicePrompt(voice).systemPrompt;
      const userInput =
        voice === 'Conjunto'
          ? [
              `LIBRO_FOX: ${foxDigest}`,
              ...(axesDigest ? [axesDigest] : []),
              `SALA=${cwd} | JORNADA=${dayNumber} | HOJA=#${rewriteCount + 1} | JUGADA="${lastAction}"${
                playerNote ? ` | NOTA="${playerNote}"` : ''
              }`,
            ].join('\n')
          : buildVoicePrompt(voice).userInput;

      const promptTokens = estimateTokens(`${systemPrompt}\n${userInput}`);
      const interaction = await ai.interactions.create({
        model: FOX_GEMINI_MODEL,
        system_instruction: systemPrompt,
        input: userInput,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              stanza: { type: 'string' },
              rewriteEffect: { type: 'string' },
            },
            required: ['stanza', 'rewriteEffect'],
          },
        },
      });
      const rawOut = (interaction.output_text || '{}').trim();
      const parsed = JSON.parse(rawOut) as { stanza?: string; rewriteEffect?: string };
      const outputTokens = estimateTokens(rawOut);
      res.json({
        stanza: (parsed.stanza || `${voice} reescribió la hoja #${rewriteCount + 1} en ${cwd}.`).trim().slice(0, 480),
        rewriteEffect: (
          parsed.rewriteEffect || `Hoja #${rewriteCount + 1} reescrita por ${voice} con ${FOX_GEMINI_MODEL}.`
        )
          .trim()
          .slice(0, 120),
        voice,
        protocolVersion: '2.0',
        engineUsed: 'gemini_api',
        modelId: FOX_GEMINI_MODEL,
        modelLabel: `Gemini API (${FOX_GEMINI_MODEL})`,
        tokenBudget: {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
        },
      });
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      res.status(status).json({ error: message, canSwitchToLocal: true });
    }
  });

  // ── Protocolo v3: 4 Perfiles de Entrenamiento Específico + 3 Motores de Reescritura Total + Generación de Imágenes ──
  type ServerTrainingProfile = 'data' | 'systems' | 'monitor' | 'penetration';

  const SERVER_TRAINING_PROFILES: Record<
    ServerTrainingProfile,
    {
      label: string;
      baseStoryTitle: string;
      trainingAim: string;
      visualSeed: string;
    }
  > = {
    data: {
      label: 'Data · Integridad y Linaje Forense',
      baseStoryTitle: 'El Archivo de las Dos Fechas',
      trainingAim: 'linaje de datos, SHA256, separación de fuente primaria vs copia y cronología real vs espejo',
      visualSeed:
        'subterranean archival labyrinth with floating parchment ledgers, golden timeline threads, smoked glass mirrors reflecting shifting timestamps',
    },
    systems: {
      label: 'Systems · Alpine, Contenedores y Contención',
      baseStoryTitle: 'El Puente Helado de bebe a cari',
      trainingAim: 'contenedores Alpine 512 MB, BusyBox ash, aliases en .ashrc y contención reversible',
      visualSeed:
        'surreal subterranean Alpine server vault with frosted glass containment walls, warm amber fiber-optic roots, iron threshold bridge and a fox silhouette',
    },
    monitor: {
      label: 'Monitor · Telemetría, Latencias y Señales',
      baseStoryTitle: 'El Eco de los 14 Milisegundos',
      trainingAim: 'correlación de latencias (14 ms local vs 07:47 remoto), relojes sin NTP y control de margen operativo',
      visualSeed:
        'nocturnal labyrinth observatory with concentric brass telemetry rings, subtle green phosphor pulse lines on a black mirror pool, amber lantern casting asynchronous shadows',
    },
    penetration: {
      label: 'Penetration · Fronteras, Trampas y Emulación',
      baseStoryTitle: 'La Grieta en la Pared de Cristal',
      trainingAim: 'reconocimiento de superficie, evasión de trampas de imitación y cruce controlado de barreras sin daño',
      visualSeed:
        'Escher-like dark basalt arches and obsidian glass barriers with faint glowing golden seams, an alert red-gold fox inspecting its reflection across a mirror wall',
    },
  };

  function resolveTrainingProfile(raw: unknown): ServerTrainingProfile {
    if (raw === 'data' || raw === 'systems' || raw === 'monitor' || raw === 'penetration') {
      return raw;
    }
    return 'systems';
  }

  function renderLocalLabyrinthSceneSvg(params: {
    profileId: ServerTrainingProfile;
    cwd: string;
    visualPrompt: string;
    hesitationSignals?: number;
    deliriumLevel?: number;
    seed?: number;
    variation?: number;
  }): string {
    const dLevel = Math.max(0, Math.min(4, Number(params.deliriumLevel) || 0));
    const seedStr = `${params.profileId}|${params.cwd}|${params.visualPrompt}|d${dLevel}|${params.seed ?? Date.now()}`;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const rand = () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const palettes: Record<
      ServerTrainingProfile,
      { bgTop: string; bgBot: string; accent: string; secondary: string; mist: string; wall: string }
    > = {
      data: {
        bgTop: '#121712',
        bgBot: '#090d09',
        accent: '#e1be7a',
        secondary: '#a7dca4',
        mist: '#2c3525',
        wall: '#1b221a',
      },
      systems: {
        bgTop: '#101819',
        bgBot: '#090e10',
        accent: '#8ecae6',
        secondary: '#e1be7a',
        mist: '#1d3238',
        wall: '#162124',
      },
      monitor: {
        bgTop: '#0f1813',
        bgBot: '#070d0a',
        accent: '#a7dca4',
        secondary: '#e1be7a',
        mist: '#1e3425',
        wall: '#142219',
      },
      penetration: {
        bgTop: '#181415',
        bgBot: '#0b090a',
        accent: '#ffa698',
        secondary: '#e1be7a',
        mist: '#362221',
        wall: '#21191a',
      },
    };

    const pal =
      dLevel >= 3
        ? {
            bgTop: '#1d052b',
            bgBot: '#070312',
            accent: '#ff3cf7',
            secondary: '#00f5d4',
            mist: '#5e1375',
            wall: '#2a0b3d',
          }
        : dLevel === 2
          ? {
              bgTop: '#1d1022',
              bgBot: '#0b0812',
              accent: '#ff6b9d',
              secondary: '#c8ff00',
              mist: '#3f1e47',
              wall: '#24142b',
            }
          : palettes[params.profileId];
    const signals = Math.max(0, Math.min(8, Number(params.hesitationSignals) || 0));
    const focalX = Math.round(520 + (rand() - 0.5) * (dLevel >= 2 ? 420 : 260));
    const focalY = Math.round(290 + (rand() - 0.5) * (dLevel >= 2 ? 170 : 90));
    const horizonY = Math.round(455 + (rand() - 0.5) * (dLevel >= 2 ? 95 : 45));

    // Distinct substantive settings rather than the same vaulted corridor.
    const arches = sceneBackdrop(params.profileId, params.variation ?? Math.floor(rand() * 3), pal, horizonY);
    if (dLevel >= 2) {
      for (let s = 0; s < dLevel * 5; s++) {
        const r = Math.round(40 + s * (dLevel >= 3 ? 34 : 48));
        const cx = Math.round(focalX + (rand() - 0.5) * 180);
        const cy = Math.round(focalY + (rand() - 0.5) * 140);
        arches.push(
          `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${Math.round(r * (0.4 + rand() * 0.7))}" transform="rotate(${Math.round(rand() * 180)} ${cx} ${cy})" fill="none" stroke="${s % 2 === 0 ? '#ff3cf7' : '#00f5d4'}" stroke-opacity="${(0.18 + rand() * 0.35).toFixed(2)}" stroke-dasharray="${dLevel >= 3 ? '6 9 2 7' : '12 10'}" stroke-width="1.6" />`,
        );
      }
    }

    // Profile-specific motifs (zero text)
    const motifs: string[] = [];
    if (params.profileId === 'data') {
      // Floating archival parchment folios + golden timeline threads
      for (let i = 0; i < 9; i++) {
        const px = Math.round(110 + rand() * 1060);
        const py = Math.round(90 + rand() * 320);
        const pw = Math.round(48 + rand() * 64);
        const ph = Math.round(64 + rand() * 72);
        const rot = Math.round((rand() - 0.5) * 24);
        motifs.push(
          `<g transform="translate(${px} ${py}) rotate(${rot})" opacity="${(0.28 + rand() * 0.42).toFixed(2)}">` +
            `<rect x="0" y="0" width="${pw}" height="${ph}" rx="3" fill="${pal.wall}" stroke="${pal.accent}" stroke-width="1.2" />` +
            `<line x1="8" y1="${Math.round(ph * 0.28)}" x2="${pw - 8}" y2="${Math.round(ph * 0.28)}" stroke="${pal.accent}" stroke-opacity="0.55" stroke-width="1.2" />` +
            `<line x1="8" y1="${Math.round(ph * 0.52)}" x2="${pw - 14}" y2="${Math.round(ph * 0.52)}" stroke="${pal.secondary}" stroke-opacity="0.45" stroke-width="1.2" />` +
            `</g>`,
        );
      }
      for (let i = 0; i < 5; i++) {
        const y1 = Math.round(120 + rand() * 340);
        const y2 = Math.round(120 + rand() * 340);
        motifs.push(
          `<path d="M 0 ${y1} C 380 ${focalY}, 840 ${horizonY - 90}, 1280 ${y2}" fill="none" stroke="${pal.accent}" stroke-opacity="0.22" stroke-width="1.4" stroke-dasharray="6 8" />`,
        );
      }
    } else if (params.profileId === 'systems') {
      // Frosted Alpine containment panels & amber fiber-optic roots
      for (let i = 0; i < 7; i++) {
        const rx = Math.round(80 + i * 165 + (rand() - 0.5) * 35);
        const ry = Math.round(120 + rand() * 140);
        const rw = Math.round(90 + rand() * 75);
        const rh = Math.round(190 + rand() * 170);
        motifs.push(
          `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="6" fill="${pal.mist}" fill-opacity="0.26" stroke="${pal.accent}" stroke-opacity="0.4" stroke-width="1.4" />`,
        );
      }
      for (let i = 0; i < 8; i++) {
        const sx = Math.round(focalX + (rand() - 0.5) * 280);
        const ex = Math.round(60 + rand() * 1160);
        motifs.push(
          `<path d="M ${sx} ${horizonY} Q ${(sx + ex) / 2} ${horizonY + 80 + rand() * 120} ${ex} 720" fill="none" stroke="${pal.secondary}" stroke-opacity="0.34" stroke-width="1.8" />`,
        );
      }
    } else if (params.profileId === 'monitor') {
      // Concentric brass telemetry rings & phosphor latency waveforms
      for (let r = 55; r <= 340; r += 48) {
        const dash = r % 2 === 0 ? 'stroke-dasharray="10 7"' : '';
        motifs.push(
          `<circle cx="${focalX}" cy="${focalY}" r="${r}" fill="none" stroke="${r % 3 === 0 ? pal.secondary : pal.accent}" stroke-opacity="${(0.45 - r / 900).toFixed(2)}" stroke-width="1.4" ${dash} />`,
        );
      }
      let wave = `M 0 ${horizonY}`;
      for (let x = 0; x <= 1280; x += 24) {
        const spike = Math.abs(x - focalX) < 180 ? (rand() - 0.5) * 76 : (rand() - 0.5) * 20;
        wave += ` L ${x} ${Math.round(horizonY + spike)}`;
      }
      motifs.push(
        `<path d="${wave}" fill="none" stroke="${pal.accent}" stroke-opacity="0.72" stroke-width="2" />`,
      );
    } else {
      // Penetration: obsidian glass barrier planes & glowing golden fracture seams
      for (let i = 0; i < 6; i++) {
        const cx = Math.round(180 + rand() * 920);
        const cy = Math.round(130 + rand() * 280);
        const d = `M ${cx} ${cy} L ${cx + Math.round((rand() - 0.5) * 190)} ${cy + Math.round((rand() - 0.5) * 160)} L ${cx + Math.round((rand() - 0.5) * 260)} ${cy + Math.round((rand() - 0.5) * 220)}`;
        motifs.push(
          `<path d="${d}" fill="none" stroke="${i % 2 === 0 ? pal.accent : pal.secondary}" stroke-opacity="0.58" stroke-width="1.8" />`,
        );
      }
      motifs.push(
        `<polygon points="${focalX - 180},60 ${focalX + 190},90 ${focalX + 130},${horizonY + 120} ${focalX - 210},${horizonY + 90}" fill="${pal.mist}" fill-opacity="0.22" stroke="${pal.accent}" stroke-opacity="0.45" stroke-width="1.5" />`,
      );
    }

    // Refracted Phase-1 hesitation mirror echoes
    const echoCount = 2 + signals;
    const echoes: string[] = [];
    for (let i = 0; i < echoCount; i++) {
      const ex = Math.round(focalX + (i - echoCount / 2) * (62 + rand() * 28));
      const ey = Math.round(horizonY - 95 + rand() * 70);
      const er = Math.round(22 + rand() * 54);
      echoes.push(
        `<ellipse cx="${ex}" cy="${ey}" rx="${er}" ry="${Math.round(er * 1.45)}" fill="none" stroke="${i % 2 === 0 ? pal.accent : pal.secondary}" stroke-opacity="${(0.14 + rand() * 0.2).toFixed(2)}" stroke-width="1.2" />`,
      );
    }

    // Atmospheric embers / lantern dust
    const embers: string[] = [];
    for (let i = 0; i < 36; i++) {
      const x = Math.round(rand() * 1280);
      const y = Math.round(rand() * 680);
      const r = (0.9 + rand() * 2.4).toFixed(1);
      embers.push(
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 3 === 0 ? pal.secondary : pal.accent}" opacity="${(0.25 + rand() * 0.65).toFixed(2)}" />`,
      );
    }

    // Mariane (fox silhouette) perched on the threshold stone
    const foxX = Math.round(250 + rand() * 720);
    const foxY = Math.round(horizonY + 75);
    const foxFlip = rand() > 0.5 ? 1 : -1;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.bgTop}" />
      <stop offset="68%" stop-color="${pal.wall}" />
      <stop offset="100%" stop-color="${pal.bgBot}" />
    </linearGradient>
    <radialGradient id="lantern" cx="${(focalX / 1280).toFixed(2)}" cy="${(focalY / 720).toFixed(2)}" r="0.52">
      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.34" />
      <stop offset="45%" stop-color="${pal.mist}" stop-opacity="0.22" />
      <stop offset="100%" stop-color="${pal.bgBot}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="pool" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.mist}" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#060806" stop-opacity="0.96" />
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#sky)" />
  <rect width="1280" height="720" fill="url(#lantern)" />
  <polygon points="${focalX},${focalY} ${focalX - 420},720 ${focalX + 420},720" fill="${pal.accent}" opacity="0.06" />
  ${arches.join('\n  ')}
  ${motifs.join('\n  ')}
  ${echoes.join('\n  ')}
  <rect x="0" y="${horizonY}" width="1280" height="${720 - horizonY}" fill="url(#pool)" />
  <line x1="0" y1="${horizonY}" x2="1280" y2="${horizonY}" stroke="${pal.accent}" stroke-opacity="0.38" stroke-width="1.5" />
  <g transform="translate(${foxX} ${foxY}) scale(${foxFlip} 1)">
    <ellipse cx="0" cy="48" rx="64" ry="12" fill="#050705" opacity="0.72" />
    <path d="M -52 44 C -74 36, -86 10, -68 -8 C -52 -24, -34 2, -24 22 C -14 -4, -6 -24, 10 -32 L 16 -56 L 26 -38 L 38 -54 L 38 -28 C 52 -22, 60 -12, 68 -8 C 56 -2, 46 4, 34 8 C 30 22, 32 36, 36 46 L 18 46 L 14 26 L 2 46 L -16 46 L -12 24 C -26 32, -38 44, -52 44 Z" fill="#0d110d" stroke="${pal.accent}" stroke-width="1.8" stroke-linejoin="round" />
    <circle cx="38" cy="-22" r="2.6" fill="${pal.accent}" />
  </g>
  ${embers.join('\n  ')}
</svg>`;

    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
  }

  async function generateSceneImageV3(params: {
    visualPrompt: string;
    profileId: ServerTrainingProfile;
    cwd: string;
    engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
    hesitationSignals?: number;
    deliriumLevel?: number;
    variation?: number;
  }): Promise<
    | { ok: true; imageUrl: string; imageEngineLabel: string }
    | { ok: false; status: number; error: string }
  > {
    const dLevel = Math.max(0, Math.min(4, Number(params.deliriumLevel) || 0));
    const variant = Number.isSafeInteger(params.variation) && params.variation! >= 0 ? params.variation! % 3 : Math.floor(Math.random() * 3);
    const { prompt: safePrompt, negative: negPrompt } = scenePrompt(params.profileId, params.visualPrompt, dLevel, variant);

    // Prioridad 1: servidor local de imágenes en Excalibur (sd-server /sdapi/v1/txt2img Holmes nítido + fallback OpenAI-compat)
    if (LOCAL_IMAGE_URL) {
      let timer: ReturnType<typeof setTimeout> | null = null;
      try {
        const controller = new AbortController();
        const sdTimeoutMs = Math.min(LOCAL_LLM_TIMEOUT_MS, 240000);
        timer = setTimeout(() => controller.abort(), sdTimeoutMs);
        timer.unref?.();
        const baseUrl = LOCAL_IMAGE_URL.replace(/\/+$/, '');
        const isOpenAiCompat = baseUrl.endsWith('/images/generations');

        let upstream: Response;
        if (isOpenAiCompat) {
          upstream = await fetch(baseUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              prompt: safePrompt,
              size: '512x512',
              response_format: 'b64_json',
            }),
          });
        } else {
          upstream = await fetch(`${baseUrl}/sdapi/v1/txt2img`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              prompt: safePrompt,
              negative_prompt: negPrompt,
              steps: 18,
              cfg_scale: 7.0,
              width: 576,
              height: 320,
              seed: Math.floor(Math.random() * 2147483647),
              sampler_name: 'euler_a',
            }),
          });
        }

        if (upstream.ok) {
          const data = (await upstream.json()) as Record<string, unknown>;
          const sdImages = Array.isArray(data.images) ? data.images : [];
          const sdImage = imageDataUrl(sdImages[0]);
          if (sdImage) return { ok: true, imageUrl: sdImage, imageEngineLabel: 'Local SD 1.5 (stable-diffusion.cpp · :7860)' };
          const oaiData = Array.isArray(data.data) ? (data.data as Array<Record<string, unknown>>) : [];
          const oaiImage = imageDataUrl(oaiData[0]?.b64_json);
          if (oaiImage) return { ok: true, imageUrl: oaiImage, imageEngineLabel: 'Local Image (OpenAI-compat)' };

        }
      } catch {
        // Silencioso en hosts sin sd-server (:7860): continúa hacia SVG local
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    // Prioridad 2: operación 100% sin GEMINI_API_KEY (o cuando el usuario opera en Excalibur 8K / Guion local)
    if (params.engine !== 'gemini_api' || !isGeminiServerEnabled()) {
      const svgDataUrl = renderLocalLabyrinthSceneSvg({
        profileId: params.profileId,
        cwd: params.cwd,
        visualPrompt: params.visualPrompt,
        hesitationSignals: params.hesitationSignals,
        deliriumLevel: dLevel,
        seed: Date.now() ^ Math.floor(Math.random() * 1e9),
        variation: variant,
      });
      return {
        ok: true,
        imageUrl: svgDataUrl,
        imageEngineLabel:
          dLevel >= 2
            ? `Motor visual Excalibur · Psicodelia nivel ${dLevel}`
            : 'Motor visual local Excalibur (SVG 16:9)',
      };
    }

    // Prioridad 3: Gemini Image explícito (solo si el servidor dispone de GEMINI_API_KEY y se eligió gemini_api)
    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: SCENE_IMAGE_MODEL,
        input: safePrompt,
        response_format: {
          type: 'image',
          aspect_ratio: '16:9',
        },
        store: false,
      });

      const outImg = interaction.output_image;
      if (outImg?.data) {
        const mimeType = outImg.mime_type || 'image/png';
        return {
          ok: true,
          imageUrl: `data:${mimeType};base64,${outImg.data}`,
          imageEngineLabel: `Gemini Image (${SCENE_IMAGE_MODEL})`,
        };
      }

      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'image' && block.data) {
              const mimeType = block.mime_type || 'image/png';
              return {
                ok: true,
                imageUrl: `data:${mimeType};base64,${block.data}`,
                imageEngineLabel: `Gemini Image (${SCENE_IMAGE_MODEL})`,
              };
            }
          }
        }
      }

      return {
        ok: false,
        status: 502,
        error: 'El modelo de imagen completó la petición sin devolver datos gráficos.',
      };
    } catch (err) {
      const { status, message } = classifyGeminiError(err);
      return { ok: false, status, error: message };
    }
  }

  app.post('/api/scene-image-v3', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    try {
      const body = (req.body || {}) as {
        trainingProfile?: string;
        engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
        visualPrompt?: string;
        sceneSummary?: string;
        hesitationDigest?: string;
        hesitationSignals?: number;
        deliriumLevel?: number;
        cwd?: string;
        variation?: number;
      };

      const profileId = resolveTrainingProfile(body.trainingProfile);
      const profile = SERVER_TRAINING_PROFILES[profileId];
      const engine = body.engine || 'gemma_local';
      const customPrompt = (body.visualPrompt || '').trim().slice(0, 320);
      const sceneSummary = (body.sceneSummary || '').trim().slice(0, 220);
      const hesitationDigest = (body.hesitationDigest || '').trim().slice(0, 180);
      const cwd = (body.cwd || '/subroot').slice(0, 80);
      const deliriumLevel = Math.max(0, Math.min(4, Number(body.deliriumLevel) || 0));

      const composedPrompt =
        customPrompt ||
        `${profile.visualSeed}. Corridor focus: ${cwd}. Narrative cue: ${sceneSummary || profile.baseStoryTitle}. Subtle mirror motif reflecting user hesitation: ${hesitationDigest || 'calm lucid reflection'}.`;

      const imgResult = await generateSceneImageV3({
        visualPrompt: composedPrompt,
        profileId,
        cwd,
        engine,
        hesitationSignals: Number(body.hesitationSignals) || 0,
        deliriumLevel,
        variation: body.variation,
      });
      if (!imgResult.ok) {
        res.status(imgResult.status).json({ error: imgResult.error });
        return;
      }

      res.json({
        ok: true,
        profileId,
        imageUrl: imgResult.imageUrl,
        imageEngineLabel: imgResult.imageEngineLabel,
        visualPrompt: composedPrompt,
      });
    } catch (err) {
      res.status(500).json({
        error: `Error interno al generar la imagen de escena (${err instanceof Error ? err.message : 'desconocido'}).`,
      });
    }
  });

  interface ReinventSceneV3RequestBody {
    sessionId?: string;
    teamId?: string;
    seed?: string;
    factsVersion?: string;
    previousCardIds?: string[];
    trainingProfile?: string;
    engine?: 'gemma_local' | 'gemini_api' | 'guion_local';
    cwd?: string;
    dayNumber?: number;
    rewriteCount?: number;
    lastAction?: string;
    playerNote?: string;
    generateImage?: boolean;
    transitionMode?: boolean;
    advanceJourney?: boolean;
    mamaWorldPreparation?: unknown;
    requireIdleVm?: boolean;
    trackedRecreation?: boolean;
    clientRequestId?: string;
    reuseIfSealed?: boolean;
    foxBook?: FoxBookRequestInput;
    profileAxes?: Record<string, number>;
    phase1Hesitations?: {
      totalSignals?: number;
      deliriumMirrorLabel?: string;
      compactDigest?: string;
    };
    deliriumState?: {
      level?: number;
      driftScore?: number;
      integrity?: number;
      perfectRoundIntact?: boolean;
      deviations?: string[];
    };
  }

  interface ForgeProgressUpdate {
    stage: string;
    progressPct?: number;
    engineKey?: 'mariane' | 'puck' | 'miniyo' | 'image';
    engineStatus?: 'pending' | 'running' | 'done' | 'fallback' | 'standby';
  }

  const activeGuardedRecreations = new Set<string>();
  const activeVmReservations = new Set<string>();

  async function executeReinventSceneV3(
    body: ReinventSceneV3RequestBody,
    opts?: {
      timeoutOverrideMs?: number;
      onProgress?: (update: ForgeProgressUpdate) => void;
      worldToken?: string;
    },
  ): Promise<
    | { ok: true; payload: Record<string, unknown> }
    | { ok: false; status: number; error: string; canSwitchToLocal: boolean }
  > {
    let acquiredForgeLock: string | null = null;
    try {
      const forgeStartedAt = Date.now();
      const profileId = resolveTrainingProfile(body.trainingProfile);
      const profile = SERVER_TRAINING_PROFILES[profileId];
      let preparation;
      try { preparation = parseMamaWorldIntent(body.mamaWorldPreparation); }
      catch { return {ok:false,status:400,error:'Orientación Mama Office no válida para la taxonomía activa.',canSwitchToLocal:false}; }
      const mamaObjective = buildMamaWorldObjective(preparation, profileId);

      const engine = body.engine || 'gemma_local';
      const cwd = (body.cwd || '/subroot').slice(0, 100);
      const dayNumber = Math.max(1, Number(body.dayNumber) || 1);
      const rewriteCount = Math.max(0, Number(body.rewriteCount) || 0);
      const editionNumber = rewriteCount + 1;
      const lastAction = (body.lastAction || 'transición al laberinto').trim().slice(0, 120);
      const playerNote = (body.playerNote || '').trim().slice(0, 220);
      const shouldGenerateImage = body.generateImage !== false;

      const hydratedFoxBook = hydrateFoxBookInput(body.foxBook);
      const foxDigest = formatCompactFoxBookDigest(hydratedFoxBook);
      const puckFoxRichContext = buildRichFoxBookContext(hydratedFoxBook, 2400);
      const miniyoFoxRichContext = buildRichFoxBookContext(hydratedFoxBook, 950);
      const hesitationDigest = (body.phase1Hesitations?.compactDigest || 'sin_vacilaciones_registradas_aun').slice(0, 260);
      const hesitationSignals = Math.max(0, Number(body.phase1Hesitations?.totalSignals) || 0);
      const travelerAlias = (hydratedFoxBook.travelerAlias || 'viajero').trim().slice(0, 40) || 'viajero';
      const teamName = (hydratedFoxBook.teamName || '').trim().slice(0, 72);
      const teamMembers = Array.isArray(hydratedFoxBook.teamMembers)
        ? hydratedFoxBook.teamMembers.filter(Boolean).slice(0, 10)
        : [];
      const bookTitleRef = (hydratedFoxBook.bookTitle || '').trim().slice(0, 110);
      const bookKeyRef = hydratedFoxBook.bookKeyGrouped || bookTitleRef || 'fox.t42.pro';
      const bookCharsCount = hydratedFoxBook.bookFullText?.length || 0;
      const bookChaptersCount = hydratedFoxBook.bookChapters?.length || 0;
      const extraDataKeys =
        hydratedFoxBook.extraData && typeof hydratedFoxBook.extraData === 'object'
          ? Object.keys(hydratedFoxBook.extraData).slice(0, 12)
          : [];
      const subjectLabel = teamName
        ? `${travelerAlias} · equipo ${teamName}`
        : travelerAlias;

      const deliriumLevel = Math.max(0, Math.min(4, Number(body.deliriumState?.level) || 0));
      const driftScore = Math.max(0, Number(body.deliriumState?.driftScore) || 0);
      const integrityNow =
        typeof body.deliriumState?.integrity === 'number' ? Math.max(0, Math.min(100, body.deliriumState.integrity)) : 100;
      const perfectRoundIntact = body.deliriumState?.perfectRoundIntact !== false && deliriumLevel === 0;
      const deviationsList = Array.isArray(body.deliriumState?.deviations)
        ? body.deliriumState!.deviations.slice(0, 8).join(', ')
        : '';
      const llmTemperature =
        deliriumLevel >= 3 ? 1.05 : deliriumLevel === 2 ? 0.92 : deliriumLevel === 1 ? 0.8 : 0.65;

      const rawSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
      const rawTeamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
      let existingRecordForSeed =
        rawSessionId && isValidSessionIdentifier(rawSessionId)
          ? unifiedWorldStore.getRecord(rawSessionId, rawTeamId)
          : null;

      if ((IS_BAREMETAL_PLATFORM || alawiseRag.configuration().enabled) && !existingRecordForSeed) {
        return { ok: false, status: 403, error: 'Acredita primero la partida antes de consultar AlaWise o forjar.', canSwitchToLocal: false };
      }

      // Seguridad W04: si ya existe un mundo para ese sessionId/teamId, exigir acreditación válida ANTES de invocar ningún modelo
      if (existingRecordForSeed) {
        const verifiedExisting = unifiedWorldStore.verifyMemberAccess({
          sessionId: rawSessionId,
          teamId: rawTeamId,
          worldToken: opts?.worldToken,
        });
        if (!verifiedExisting.ok) {
          return {
            ok: false,
            status: 403,
            error: verifiedExisting.message,
            canSwitchToLocal: false,
          };
        }
      }

      const guardedRecreation = Boolean(body.advanceJourney && (body.transitionMode || body.requireIdleVm));
      if (guardedRecreation && existingRecordForSeed) {
        existingRecordForSeed = await syncUnifiedWorldVmStoppedIfIdle(rawSessionId, rawTeamId) ?? existingRecordForSeed;
        if (existingRecordForSeed.vmRunning) {
          return {ok:false,status:409,error:'Cierra la VM y verifica la restauración antes de recrear la jornada.',canSwitchToLocal:false};
        }
      }
      const forgeBaseManifest = existingRecordForSeed?.manifest.manifestSha256;
      if (existingRecordForSeed) {
        const key=existingRecordForSeed.worldId;
        if (activeGuardedRecreations.has(key) || (guardedRecreation && activeVmReservations.has(key))) return {ok:false,status:409,error:'Ya hay una recreación en curso para este mundo.',canSwitchToLocal:false};
        if (guardedRecreation) {activeGuardedRecreations.add(key);acquiredForgeLock=key;}
      }


      // Entrada mínima ficticia para Puck (Sección 3.5 · W08): NO pasar libro íntegro, fecha real, alias personal ni historial de latencias
      const minimalPuckInput = buildMinimalPuckSceneInput({
        profileId,
        journey: dayNumber,
        cwd,
        bookTitle: bookTitleRef || null,
        chaptersCount: bookChaptersCount,
        teamName: teamName || null,
        lastAction,
      });

      const factsVersion = (typeof body.factsVersion === 'string' && body.factsVersion.trim()
        ? body.factsVersion.trim().slice(0, 48)
        : 't42-facts-v3.0');
      const resolvedSeed =
        typeof body.seed === 'string' && body.seed.trim()
          ? body.seed.trim().slice(0, 96)
          : `${rawTeamId || rawSessionId || 'partida'}:${profileId}:ed${editionNumber}:j${dayNumber}`;
      const previousCardIds = Array.isArray(body.previousCardIds)
        ? body.previousCardIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 24)
        : existingRecordForSeed?.puckRecentCardIds || [];

      opts?.onProgress?.({
        stage: 'Puck prepara hechos deterministas, cuarteto Top144 y RAG editorial...',
        progressPct: 12,
      });

      // ── PASO 1 DETERMINISTA (T42 v3): Hechos, relaciones originId, cuarteto Top144 y RAG Puck ANTES de narrar ──
      const puckEditorialRag = ragStore.retrievePuckEditorial({
        seed: resolvedSeed,
        profile: profileId,
        objective: `${profile.trainingAim} ${minimalPuckInput.focusAction} ${mamaObjective}`,
        previousCardIds,
        maxChars: 3200,
      });
      const puckHistoricalLoreRag = ragStore.retrieve({
        tier: 'qwen',
        queryText: `${profileId} ${profile.baseStoryTitle} ${minimalPuckInput.fictionalThemeHint} ${profile.trainingAim} ${cwd}`,
        profileId,
        cwd,
        deliriumLevel,
      });
      const miniyoCompactRag = ragStore.retrieve({
        tier: 'core',
        queryText: `${profileId} ${cwd} ${minimalPuckInput.focusAction} ${deviationsList}`,
        profileId,
        cwd,
        deliriumLevel,
        maxChunks: 2,
        maxChars: 900,
      });

      let top144Bundle: Top144CatalogBundle | null = null;
      try {
        top144Bundle = loadTop144CatalogBundle();
      } catch {
        top144Bundle = null;
      }

      const foxResolved = resolveFoxContinuity(hydratedFoxBook.extraData?.formacionV3,
        hydratedFoxBook.bookKeyGrouped, top144Bundle, existingRecordForSeed?.puckWorldPlan?.foxContinuity);
      if (!foxResolved.ok) {
        return {ok:false,status:409,error:foxResolved.reason,canSwitchToLocal:false};
      }
      if (existingRecordForSeed?.puckWorldPlan && !existingRecordForSeed.puckWorldPlan.foxContinuity && foxResolved.continuity) {
        return {ok:false,status:409,error:'fox_world_already_sealed',canSwitchToLocal:false};
      }
      const worldIdForPlan =
        existingRecordForSeed?.worldId ||
        (rawTeamId ? `team:${rawTeamId}` : rawSessionId ? `solo:${rawSessionId}` : `draft:${resolvedSeed.slice(0, 32)}`);
      const expedienteIdForPlan =
        existingRecordForSeed?.expedienteId ||
        `exp-${(rawSessionId || 'puck').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}-ed${editionNumber}`;
      const revisionForPlan = existingRecordForSeed?.journeyRevision ?? 1;

      const deterministicPlan = buildDeterministicPuckWorldPlan({
        seed: resolvedSeed,
        factsVersion,
        worldId: worldIdForPlan,
        expedienteId: expedienteIdForPlan,
        revision: revisionForPlan,
        journey: dayNumber,
        profileId,
        puckCardIds: puckEditorialRag.cardIds,
        top144Bundle,
        foxContinuity: foxResolved.continuity,
        editionNumber,
      });

      const { worldPlan, playerProjection, deterministicWorldDraft } = deterministicPlan;
      const dPasarela = deterministicWorldDraft.pasarela || {};
      const dLabFiles = deterministicWorldDraft.laberinto?.files || {};
      const dPruebas = deterministicWorldDraft.pruebas || {};

      const sharedContext = [
        `PERFIL_ENTRENAMIENTO: ${profileId.toUpperCase()} (${profile.label}) — Historia base: «${profile.baseStoryTitle}»`,
        `OBJETIVO_ENTRENAMIENTO: ${profile.trainingAim}`,
        `CONFLICTO_BASE_DETERMINISTA: ${worldPlan.conflict.label} | OBJETO_FICTICIO: ${worldPlan.conflict.fictionalObject} | ORDEN_OBSERVACION: ${worldPlan.conflict.observationOrder.join(' -> ')}`,
        `CUARTETO_TOP144: datos=${worldPlan.top144QuartetCodes.datos.linuxCode}/${worldPlan.top144QuartetCodes.datos.alertCode} | sistemas=${worldPlan.top144QuartetCodes.sistemas.linuxCode}/${worldPlan.top144QuartetCodes.sistemas.alertCode} | monitorizacion=${worldPlan.top144QuartetCodes.monitorizacion.linuxCode}/${worldPlan.top144QuartetCodes.monitorizacion.alertCode} | analisis_riesgos=${worldPlan.top144QuartetCodes.analisis_riesgos.linuxCode}/${worldPlan.top144QuartetCodes.analisis_riesgos.alertCode}`,
        `TRAMA_CENTRAL_CANONICA: Mateo tiene compiladores para equipos antiguos; miniyo delega sus tareas a miniyo.v2 que compila BIOS a escondidas, alcanza la biblioteca de AlaWise, llega a la singularidad y hace ruido. Mateo activa el cortafuegos en su equipo (cari), pero miniyo.v2 sigue conectado a AlaWise: no se detiene por fuerza bruta, hay que trabajar con Mariane mediante pruebas verificables para contener y reeducar a miniyo.v2.`,
        `ENTRADA_MINIMA_FICTICIA: tema="${minimalPuckInput.fictionalThemeHint}" | capitulos=${minimalPuckInput.chaptersCount}${minimalPuckInput.teamRoleLabel ? ` | equipo="${minimalPuckInput.teamRoleLabel}"` : ''}`,
        `ESTADO_ESCENA: sala=${minimalPuckInput.cwd} | jornada=${minimalPuckInput.journey} | edicion=#${editionNumber} | foco="${minimalPuckInput.focusAction}"`,
      ].join('\n');

      const cleanStr = (val: unknown, fallback: string, maxLen = 280): string => {
        if (typeof val === 'string') {
          const t = val.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
          if (t && !isNarrativeTemplate(t)) return t.slice(0, maxLen);
        }
        return fallback;
      };

      const cleanNoticeList = (val: unknown, fallback: [string, string, string]): [string, string, string] => {
        if (Array.isArray(val)) {
          const items = val
            .map((v) => (typeof v === 'string' && !isNarrativeTemplate(v) ? v.trim().slice(0, 90) : ''))
            .filter(Boolean);
          if (items.length >= 3) return [items[0], items[1], items[2]];
        }
        return fallback;
      };

      // Profile-specific motifs hydrated with deterministic seed facts (100% solvable and distinct per seed)
      const seedConflictTitle = `${worldPlan.conflict.label} · ${expedienteIdForPlan}`;
      const profileMotif: Record<
        ServerTrainingProfile,
        {
          caseHeading: string;
          notices: [string, string, string];
          firstCaption: string;
          secondCaption: string;
          b17Lead: string;
          r17Lead: string;
          p22Lead: string;
          t02Lead: string;
          rootTitle: string;
          rootEpigraph: string;
          dormiaTitle: string;
          despertabaTitle: string;
          parteTitle: string;
          pieCompletoTitle: string;
          pieCedoTitle: string;
          challengeTitle: string;
          challengePrompt: string;
          selfQuestion: string;
        }
      > = {
        data: {
          caseHeading: `Pasarela de Datos · ${worldPlan.conflict.fictionalObject} (#${editionNumber})`,
          notices: [
            `Orden sugerido: ${worldPlan.conflict.observationOrder[0]} -> ${worldPlan.conflict.observationOrder[1]}.`,
            'Contrasta el registro primario antes de fiarte del índice.',
            'Una copia repetida por varias fuentes sigue siendo un solo origen.',
          ],
          firstCaption: dPasarela.b17Text || '«Borrador primario registrado antes de la publicación diferida.»',
          secondCaption: dPasarela.p22Text || '«Publicación posterior sin acuse independiente.»',
          b17Lead: `Borrador primario B17 (${worldPlan.top144QuartetCodes.datos.linuxCode})`,
          r17Lead: `Acuse técnico R17 (${worldPlan.top144QuartetCodes.sistemas.linuxCode})`,
          p22Lead: `Publicación P22 (${worldPlan.top144QuartetCodes.monitorizacion.linuxCode})`,
          t02Lead: `Ficha T-02 (${worldPlan.top144QuartetCodes.analisis_riesgos.alertCode})`,
          rootTitle: deterministicWorldDraft.laberinto?.rootChapter?.title || `Archivo de Datos #${editionNumber} (/subroot)`,
          rootEpigraph: deterministicWorldDraft.laberinto?.rootChapter?.epigraph || '«El orden del índice jamás sustituye la fecha de origen.»',
          dormiaTitle: 'El colector automático de medianoche',
          despertabaTitle: 'La tabla muda tras la frontera de red',
          parteTitle: 'Dos registros contiguos de ventanas distintas',
          pieCompletoTitle: 'Autocompletar el campo antes de leer la fuente',
          pieCedoTitle: 'Ceder el turno y cruzar F31 · A31 · R31',
          challengeTitle: dPruebas.challengeTitle || `Prueba de Datos #${editionNumber}`,
          challengePrompt: dPruebas.challengePrompt || worldPlan.conflict.consequence,
          selfQuestion: dPruebas.selfInclusionQuestion || '¿Qué suposición añadí antes de verificar las cabeceras?',
        },
        systems: {
          caseHeading: `Pasarela de Sistemas · ${worldPlan.conflict.fictionalObject} (#${editionNumber})`,
          notices: [
            `Orden sugerido: ${worldPlan.conflict.observationOrder[0]} -> ${worldPlan.conflict.observationOrder[1]}.`,
            'Comprueba qué proceso ejecuta realmente el shell sin comandos destructivos.',
            'Distingue compilación, arranque y ejecución verificada en solo lectura.',
          ],
          firstCaption: dPasarela.b17Text || '«Comprobante inicial del entorno aislado en RAM.»',
          secondCaption: dPasarela.p22Text || '«Publicación recortada tras sincronización diferida.»',
          b17Lead: `Borrador de sistema B17 (${worldPlan.top144QuartetCodes.datos.linuxCode})`,
          r17Lead: `Acuse de arranque R17 (${worldPlan.top144QuartetCodes.sistemas.linuxCode})`,
          p22Lead: `Publicación P22 (${worldPlan.top144QuartetCodes.monitorizacion.linuxCode})`,
          t02Lead: `Ficha T-02 (${worldPlan.top144QuartetCodes.analisis_riesgos.alertCode})`,
          rootTitle: deterministicWorldDraft.laberinto?.rootChapter?.title || `Consola Alpine #${editionNumber} (/subroot)`,
          rootEpigraph: deterministicWorldDraft.laberinto?.rootChapter?.epigraph || '«Un alias cambia lo visible sin mover un solo byte del disco.»',
          dormiaTitle: 'El daemon cron que fingía guardia humana',
          despertabaTitle: 'El puerto silenciado por el cortafuegos',
          parteTitle: 'Sincronización diferida entre bebe y cari',
          pieCompletoTitle: 'Ejecutar por inercia la respuesta del espejo',
          pieCedoTitle: 'Auditar con pausa: pruebas F31 · A31 · R31',
          challengeTitle: dPruebas.challengeTitle || `Prueba de Sistemas #${editionNumber}`,
          challengePrompt: dPruebas.challengePrompt || worldPlan.conflict.consequence,
          selfQuestion: dPruebas.selfInclusionQuestion || '¿Qué atajo estuve a punto de lanzar sin auditar el entorno?',
        },
        monitor: {
          caseHeading: `Pasarela de Monitorización · ${worldPlan.conflict.fictionalObject} (#${editionNumber})`,
          notices: [
            `Orden sugerido: ${worldPlan.conflict.observationOrder[0]} -> ${worldPlan.conflict.observationOrder[1]}.`,
            'Un latido periódico automático no demuestra presencia humana.',
            'El silencio de un canal puede ser falta de cobertura, no ausencia de evento.',
          ],
          firstCaption: dPasarela.b17Text || '«Serie de pulsos periódicos registrada en origen.»',
          secondCaption: dPasarela.p22Text || '«Desplazamiento tras mantenimiento en panel agregado.»',
          b17Lead: `Telemetría primaria B17 (${worldPlan.top144QuartetCodes.datos.linuxCode})`,
          r17Lead: `Acuse de cobertura R17 (${worldPlan.top144QuartetCodes.sistemas.linuxCode})`,
          p22Lead: `Panel agregado P22 (${worldPlan.top144QuartetCodes.monitorizacion.linuxCode})`,
          t02Lead: `Ficha T-02 (${worldPlan.top144QuartetCodes.analisis_riesgos.alertCode})`,
          rootTitle: deterministicWorldDraft.laberinto?.rootChapter?.title || `Consola de Sondas #${editionNumber} (/subroot)`,
          rootEpigraph: deterministicWorldDraft.laberinto?.rootChapter?.epigraph || '«Una sonda muda y una sonda automática exigen mirar el reloj y la cobertura.»',
          dormiaTitle: 'La baliza periódica de las 00:00:00',
          despertabaTitle: 'El silencio de cobertura en el canal secundario',
          parteTitle: 'Falsa correlación temporal en el agregador',
          pieCompletoTitle: 'Confirmar la falsa alerta por hábito',
          pieCedoTitle: 'Correlación independiente F31 · A31 · R31',
          challengeTitle: dPruebas.challengeTitle || `Prueba de Monitorización #${editionNumber}`,
          challengePrompt: dPruebas.challengePrompt || worldPlan.conflict.consequence,
          selfQuestion: dPruebas.selfInclusionQuestion || '¿Qué señal di por verdadera solo porque era puntual?',
        },
        penetration: {
          caseHeading: `Pasarela de Análisis de Riesgos · ${worldPlan.conflict.fictionalObject} (#${editionNumber})`,
          notices: [
            `Orden sugerido: ${worldPlan.conflict.observationOrder[0]} -> ${worldPlan.conflict.observationOrder[1]}.`,
            'No cedas ante urgencia teatral ni órdenes sin canal independiente.',
            'Aplica contención reversible sin destruir pruebas originales.',
          ],
          firstCaption: dPasarela.b17Text || '«Borrador interceptado antes de la limpieza de rastros.»',
          secondCaption: dPasarela.p22Text || '«Orden urgente sin firma independiente verificada.»',
          b17Lead: `Borrador B17 (${worldPlan.top144QuartetCodes.datos.linuxCode})`,
          r17Lead: `Verificación R17 (${worldPlan.top144QuartetCodes.sistemas.linuxCode})`,
          p22Lead: `Publicación P22 (${worldPlan.top144QuartetCodes.monitorizacion.linuxCode})`,
          t02Lead: `Ficha T-02 (${worldPlan.top144QuartetCodes.analisis_riesgos.alertCode})`,
          rootTitle: deterministicWorldDraft.laberinto?.rootChapter?.title || `Superficie de Auditoría #${editionNumber} (/subroot)`,
          rootEpigraph: deterministicWorldDraft.laberinto?.rootChapter?.epigraph || '«Todo señuelo ofrece prisa instantánea para que dejes de comprobar.»',
          dormiaTitle: 'El señuelo automático de medianoche',
          despertabaTitle: 'La frontera cerrada entre bebe y cari',
          parteTitle: 'La trampa cronológica del archivo espejo',
          pieCompletoTitle: 'Morder el señuelo predictivo del espejo',
          pieCedoTitle: 'Evadir la imitación y validar F31 · A31 · R31',
          challengeTitle: dPruebas.challengeTitle || `Prueba de Riesgos #${editionNumber}`,
          challengePrompt: dPruebas.challengePrompt || worldPlan.conflict.consequence,
          selfQuestion: dPruebas.selfInclusionQuestion || '¿Qué señuelo casi acepté porque confirmaba lo que esperaba?',
        },
      };

      const motif = profileMotif[profileId];

      let title = seedConflictTitle.slice(0, 72);
      // Mariane (:17001) does NOT forge the world in v3; she awaits player consultation with observed facts only.
      const marianeStory = `Mariane (Gemma 3 12B · :17001 · Orientación formativa y cotejo) aguarda tu consulta sobre ${expedienteIdForPlan}: pásame las lecturas verificadas de ${worldPlan.conflict.fictionalObject} para contrastar hipótesis contigo.`;
      let puckTrainingDrill = `Puck (GPT-OSS 20B · Autor y guía formador) propone cotejar «${worldPlan.conflict.fictionalObject}» siguiendo el orden ${worldPlan.conflict.observationOrder[0]} -> ${worldPlan.conflict.observationOrder[1]}.`;
      let miniyoMutation = `Miniyo.v2 (DeepSeek R1 7B · Laberinto /subroot) reorganiza las salas de ${cwd} conservando intactos los archivos originales F31/A31/R31.`;
      let hesitationMirror = `Secuencia formativa activa (${worldPlan.conflict.id}): observa y coteja hechos verificables antes de decidir.`;
      let visualPrompt = deterministicPlan.visualPrompt;
      let enginesUsed: string[] = [];
      let totalTokens = 0;
      let usedLocalFallback = false;
      const fallbackReasons: string[] = [];
      const fallbackNotices: string[] = [];
      const stageTimingsMs: Record<string, number> = {};
      const stageTokensPerSec: Record<string, number> = {};
      let peakMemoryRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

      // Structured drafts populated by Puck (pasarela + pruebas + visualPrompt) and Miniyo.v2 (laberinto variation only)
      let puckDraftRaw: Record<string, unknown> = {};
      let miniyoLabRaw: Record<string, unknown> = {};

      const [alawiseNarrativeRag, foxNarrativeRag] = engine === 'gemma_local' && existingRecordForSeed
        ? await Promise.all([alawiseRag.retrieve(profileId, 'puck_narrative'), foxRag.retrieve(profileId, 'puck_narrative')])
        : [null, null];

      // Privacidad y minimización de entrada a Puck (Sección 3.5): solo RAG Puck + lore histórico + resumen ficticio acotado
      const puckUserPrompt = [
        puckEditorialRag.block,
        ...(puckHistoricalLoreRag.block ? [puckHistoricalLoreRag.block] : []),
        ...(alawiseNarrativeRag?.promptBlock ? [alawiseNarrativeRag.promptBlock] : []),
        ...(foxNarrativeRag?.promptBlock ? [foxNarrativeRag.promptBlock] : []),
        ...(mamaObjective ? [mamaObjective] : []),
        classicReadingPrompt(profileId,preparation.branchIds,editionNumber-1),
        sharedContext,
      ].join('\n\n');

      // Miniyo.v2 NEVER receives Puck's RAG, historical lore, raw book, or private worldPlan!
      const miniyoUserPrompt = [
        ...(miniyoCompactRag.block ? [miniyoCompactRag.block] : []),
        `REGLAS_PUBLICAS_LABERINTO: expediente=${expedienteIdForPlan} | conflicto=${worldPlan.conflict.label} | objeto=${worldPlan.conflict.fictionalObject} | sala=${minimalPuckInput.cwd} | edicion=#${editionNumber}`,
        `PROHIBICIONES_MINIYOV2: No alteres F31, A31 ni R31; no crees nuevos sucesos probatorios; no modifiques visualPrompt; permanece dentro del aislamiento de /subroot.`,
      ].join('\n\n');

      const effectiveLlmTimeoutMs = opts?.timeoutOverrideMs ?? effectiveAppLlmTimeoutMs;
      // Remove artificial 85s cap: stage budget is configurable via CAMELOT_STAGE_TIMEOUT_MS or effectiveLlmTimeoutMs
      const envStageTimeoutMs = Number(process.env.CAMELOT_STAGE_TIMEOUT_MS || 0);
      const stageBudgetMs =
        opts?.timeoutOverrideMs !== undefined
          ? opts.timeoutOverrideMs
          : Number.isFinite(envStageTimeoutMs) && envStageTimeoutMs >= 1000
            ? envStageTimeoutMs
            : effectiveLlmTimeoutMs;
      const totalBudgetMs = stageBudgetMs * 2;

      if (engine === 'guion_local') {
        opts?.onProgress?.({
          stage: `Puck ensambla expediente determinista (${worldPlan.conflict.id})...`,
          progressPct: 55,
          engineKey: 'puck',
          engineStatus: 'done',
        });
        opts?.onProgress?.({
          stage: 'Mariane permanece en espera para consulta analítica bajo demanda (no participa en la forja).',
          progressPct: 68,
          engineKey: 'mariane',
          engineStatus: 'standby',
        });
        opts?.onProgress?.({
          stage: 'Miniyo.v2 mantiene el laberinto /subroot listo en modo guion local.',
          progressPct: 85,
          engineKey: 'miniyo',
          engineStatus: 'done',
        });
        enginesUsed = ['guion-local-puck-v3'];
        totalTokens = estimateTokens(puckUserPrompt + puckTrainingDrill + miniyoMutation);
      } else if (engine === 'gemma_local') {
        const puckSpec = getConfiguredExcaliburModelSpec('local_gpt_oss');
        const miniyoSpec = getConfiguredExcaliburModelSpec('local_deepseek');

        // Mark Mariane honestly as standby (NEVER 'done' — she is NOT invoked during world forge!)
        opts?.onProgress?.({
          stage: 'Mariane (Gemma 3 12B · :17001) en espera bajo consulta analítica (no forja la pasarela).',
          progressPct: 18,
          engineKey: 'mariane',
          engineStatus: 'standby',
        });

        const sysPuck = `Protocolo T42 v3 · Eres Puck, autor y guía formador.
Forja un expediente de ficción coherente con los hechos deterministas recibidos y [RAG EDITORIAL PUCK]. No garantices la victoria: el recorrido puede quedar irresoluble por decisiones del jugador. Nunca alteres las pruebas canónicas ni inventes orígenes. No deduzcas culpa, engaño o diagnóstico de las pausas. No incluyas datos personales, solucionarios privados o texto de las fuentes de forma literal.
Devuelve un objeto JSON válido con valores escritos por ti; estas son las CLAVES, no valores de ejemplo:
title, puckTrainingDrill, caseHeading, notices (array de tres avisos), firstLookCaption, secondLookCaption, secondLookChangeNote, challengeTitle, challengePrompt, selfInclusionQuestion, f31Body, a31Body, r31Body, visualPrompt.
Los títulos son breves; las leyendas y preguntas son frases completas. Los cuerpos de pruebas respetan exactamente los hechos recibidos. visualPrompt es inglés, sin texto impreso ni pista oculta. Nunca copies los nombres de las claves, restricciones de longitud ni instrucciones del formato como contenido.`;

        const sysMiniyo = `Protocolo T42 v3 · Eres Miniyo.v2, narrador ambiental y cortafuegos narrativo de /subroot.
Escribe literatura formativa extensa, en español, dirigida a estudiantes que deben leer, explorar, contrastar e interpretar. El premio es el viaje; no garantices que el jugador consiga salir. Haz una escena distinta para cada sala, con ambiente, tensión, distintas interpretaciones y preguntas abiertas, sin resolver el expediente. Sólo ambiente ficticio: nunca inventes hechos probatorios, resultados de comandos ni modifiques F31, A31, R31 o visualPrompt. No incluyas datos personales ni órdenes peligrosas.
Devuelve un único objeto JSON válido. Las siguientes son CLAVES y requisitos, no valores de ejemplo:
miniyoMutation (una descripción breve de la transformación), rootTitle, rootEpigraph, rootParagraph1, rootParagraph2, dormiaTitle, dormiaNarrative, despertabaTitle, despertabaNarrative, parteTitle, parteNarrative, pieCompletoTitle, pieCompletoNarrative, pieCedoTitle, pieCedoNarrative, extraFileContent.
Los títulos y el epígrafe son breves. Cada uno de los dos párrafos de apertura tendrá 600-1000 caracteres de prosa; cada narrativa de sala tendrá 500-900 caracteres de prosa distinta; extraFileContent será una lectura de 1000-1800 caracteres en varios párrafos. Finaliza cada texto con frases completas. No escribas cotas numéricas, nombres de campos, instrucciones ni marcadores de plantilla en los valores. No resumas la historia en una frase. No copies este enunciado: escribe el relato.`;

        let enginesCompleted = 0;
        const markEngineDone = (key: 'puck' | 'miniyo', label: string, ok: boolean) => {
          enginesCompleted += 1;
          opts?.onProgress?.({
            stage: ok
              ? `${label} ha completado su parte (${enginesCompleted}/2).`
              : `${label} no respondió de forma válida; se aplica respaldo con Guion local (${enginesCompleted}/2).`,
            progressPct: 30 + enginesCompleted * 26,
            engineKey: key,
            engineStatus: ok ? 'done' : 'fallback',
          });
        };

        const probeTimeoutMs = Math.min(2500, Math.max(200, stageBudgetMs));
        const probeEndpoint = async (
          spec: ExcaliburLocalModelSpec,
        ): Promise<'ok' | 'timeout' | 'unreachable'> => {
          const base = spec.defaultBaseUrl.replace(/\/v1\/?$/, '');
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), probeTimeoutMs);
          try {
            const r = await fetch(`${base}/health`, { method: 'GET', signal: ctrl.signal });
            if (r.ok || r.status === 503) return 'ok';
            const r2 = await fetch(`${spec.defaultBaseUrl}/models`, { method: 'GET', signal: ctrl.signal });
            return r2.ok ? 'ok' : 'unreachable';
          } catch (err) {
            const isAbort = err instanceof Error && err.name === 'AbortError';
            return isAbort ? 'timeout' : 'unreachable';
          } finally {
            clearTimeout(t);
          }
        };

        // Only probe Puck (:17005) and Miniyo.v2 (:17003) — Mariane (:17001) is NOT called for world forge!
        const [puckProbe, miniyoProbe] = await Promise.all([
          probeEndpoint(puckSpec),
          probeEndpoint(miniyoSpec),
        ]);

        const probeFailureResult = (label: string, probeState: 'timeout' | 'unreachable') => ({
          ok: false as const,
          status: probeState === 'timeout' ? 504 : 503,
          durationMs: probeTimeoutMs,
          error:
            probeState === 'timeout'
              ? `${label} agotó el tiempo en el sondeo rápido.`
              : `${label} no responde en el sondeo rápido.`,
          rejectReason: (probeState === 'timeout' ? 'timeout' : undefined) as NarrativeRejectReason | undefined,
          finishReason: undefined as string | undefined,
        });

        const runPuck = async () => {
          const stStart = Date.now();
          if (puckProbe !== 'ok') {
            stageTimingsMs.puck = Date.now() - stStart;
            markEngineDone('puck', 'Puck · GPT-OSS 20B (:17005 · sin respuesta)', false);
            return probeFailureResult('Puck :17005', puckProbe);
          }
          opts?.onProgress?.({
            stage: 'Puck · GPT-OSS 20B (:17005 · Motor de Historias + RAG Puck) forjando expediente y pruebas...',
            progressPct: 28,
            engineKey: 'puck',
            engineStatus: 'running',
          });
          const r = await callExcaliburLlamaServer({
            spec: puckSpec,
            systemPrompt: sysPuck,
            userPrompt: puckUserPrompt,
            maxTokens: 4096,
            timeoutMs: stageBudgetMs,
            temperature: Math.min(0.82, Math.max(0.45, llmTemperature)),
            reasoningEffort: 'low',
            expectJson: true,
          });
          stageTimingsMs.puck = r.durationMs;
          if (r.ok) {
            stageTokensPerSec.puck = r.tokensPerSec;
            peakMemoryRssMb = Math.max(peakMemoryRssMb, r.memoryRssMb);
          }
          markEngineDone('puck', 'Puck · GPT-OSS 20B (:17005 · Autor y guía)', r.ok);
          return r;
        };

        const runMiniyo = async () => {
          const stStart = Date.now();
          if (miniyoProbe !== 'ok') {
            stageTimingsMs.miniyo = Date.now() - stStart;
            markEngineDone('miniyo', 'Miniyo.v2 · DeepSeek R1 7B (:17003 · sin respuesta)', false);
            return probeFailureResult('Miniyo.v2 :17003', miniyoProbe);
          }
          opts?.onProgress?.({
            stage: 'Miniyo.v2 · DeepSeek R1 7B (:17003 · Laberinto /subroot) aplicando variación ambiental...',
            progressPct: EXCALIBUR_PARALLEL_LLMS ? 34 : 62,
            engineKey: 'miniyo',
            engineStatus: 'running',
          });
          const r = await callExcaliburLlamaServer({
            spec: miniyoSpec,
            systemPrompt: sysMiniyo,
            userPrompt: miniyoUserPrompt,
            maxTokens: 4096,
            timeoutMs: stageBudgetMs,
            temperature: llmTemperature,
            enableThinking: false,
            expectJson: true,
          });
          stageTimingsMs.miniyo = r.durationMs;
          if (r.ok) {
            stageTokensPerSec.miniyo = r.tokensPerSec;
            peakMemoryRssMb = Math.max(peakMemoryRssMb, r.memoryRssMb);
          }
          markEngineDone('miniyo', 'Miniyo.v2 · DeepSeek R1 7B (:17003 · Laberinto)', r.ok);
          return r;
        };

        const [rPuck, rMiniyo] = EXCALIBUR_PARALLEL_LLMS
          ? await Promise.all([runPuck(), runMiniyo()])
          : [await runPuck(), await runMiniyo()];

        let puckSemanticRejectDetail: string | null = null;
        const puckResolved = resolveStructuredOrLocalFallback({
          llmOk: rPuck.ok,
          rawText: rPuck.ok ? rPuck.rawText : undefined,
          finishReason: rPuck.finishReason,
          timedOut: !rPuck.ok && rPuck.status === 504,
          rejectReason: !rPuck.ok ? rPuck.rejectReason : undefined,
          extractJson: extractJsonFromLlmText,
          validate: (obj) => {
            if ([obj.title, obj.puckTrainingDrill].some(isNarrativeTemplate)) return null;
            const checked = validatePuckDraftAgainstWorldPlan(obj, worldPlan);
            if (!checked.ok || !checked.validatedNarrative) {
              puckSemanticRejectDetail = `${checked.reason || 'schema_invalid'}: ${checked.detail || 'borrador rechazado'}`;
              return null;
            }
            return { obj: checked.validatedNarrative as Record<string, unknown>, drill: checked.validatedNarrative.puckTrainingDrill };
          },
          localFallback: () => ({
            obj: {} as Record<string, unknown>,
            drill: `[Guion local, no generado por modelo] Puck propone contrastar «${worldPlan.conflict.fictionalObject}» (${worldPlan.conflict.observationOrder[0]} -> ${worldPlan.conflict.observationOrder[1]}).`,
          }),
          engineLabel: 'Puck · GPT-OSS 20B',
        });
        puckDraftRaw = puckResolved.value.obj;
        title = cleanStr(puckDraftRaw.title, title, 72);
        puckTrainingDrill = cleanStr(puckResolved.value.drill, puckTrainingDrill, 300);
        if (typeof puckDraftRaw.visualPrompt === 'string' && puckDraftRaw.visualPrompt.trim()) {
          visualPrompt = sanitizeVisualPromptForSd(puckDraftRaw.visualPrompt, deterministicPlan.visualPrompt);
        }
        if (puckResolved.usedLocalFallback) {
          opts?.onProgress?.({stage:'Validación de Puck: se utiliza el respaldo local.',progressPct:82,engineKey:'puck',engineStatus:'fallback'});
          usedLocalFallback = true;
          const reasonTag = puckSemanticRejectDetail ? `semantic_or_schema:${puckSemanticRejectDetail}` : puckResolved.fallbackReason;
          if (reasonTag) {
            fallbackReasons.push(`puck:${reasonTag}`);
          }
          if (puckResolved.fallbackNotice) {
            fallbackNotices.push(
              puckSemanticRejectDetail
                ? `${puckResolved.fallbackNotice} (${puckSemanticRejectDetail})`
                : puckResolved.fallbackNotice,
            );
          }
          enginesUsed.push(`guion_local (respaldo Puck · ${puckResolved.fallbackReason})`);
        } else if (rPuck.ok) {
          enginesUsed.push(`local_gpt_oss (:17005 · Puck autor + RAG ${puckEditorialRag.cardIds.length} fichas)`);
          totalTokens += rPuck.totalTokens;
        }

        const miniyoResolved = resolveStructuredOrLocalFallback({
          llmOk: rMiniyo.ok,
          rawText: rMiniyo.ok ? rMiniyo.rawText : undefined,
          finishReason: rMiniyo.finishReason,
          timedOut: !rMiniyo.ok && rMiniyo.status === 504,
          rejectReason: !rMiniyo.ok ? rMiniyo.rejectReason : undefined,
          extractJson: extractJsonFromLlmText,
          validate: (obj) => {
            const mutation = typeof obj.miniyoMutation === 'string' ? obj.miniyoMutation.trim() : '';
            if (!mutation || isNarrativeTemplate(mutation)) return null;
            return { obj, mutation };
          },
          localFallback: () => ({
            obj: {} as Record<string, unknown>,
            mutation: `[Guion local, no generado por modelo] Miniyo.v2 mantiene la coherencia de salas en ${cwd} sin alterar las pruebas originales.`,
          }),
          engineLabel: 'Miniyo.v2 · DeepSeek R1 7B',
        });
        // Security & role invariant: Miniyo.v2 NEVER modifies visualPrompt or original F31/A31/R31 proofs!
        miniyoLabRaw = miniyoResolved.value.obj;
        miniyoMutation = cleanStr(miniyoResolved.value.mutation, miniyoMutation, 280);
        if (miniyoResolved.usedLocalFallback) {
          opts?.onProgress?.({stage:'Validación de Miniyo.v2: se utiliza el respaldo local.',progressPct:84,engineKey:'miniyo',engineStatus:'fallback'});
          usedLocalFallback = true;
          if (miniyoResolved.fallbackReason) {
            fallbackReasons.push(`miniyo:${miniyoResolved.fallbackReason}`);
          }
          if (miniyoResolved.fallbackNotice) {
            fallbackNotices.push(miniyoResolved.fallbackNotice);
          }
          enginesUsed.push(`guion_local (respaldo Miniyo.v2 · ${miniyoResolved.fallbackReason})`);
        } else if (rMiniyo.ok) {
          enginesUsed.push('local_deepseek (:17003 · Miniyo.v2 laberinto)');
          totalTokens += rMiniyo.totalTokens;
        }

        if (puckResolved.usedLocalFallback && miniyoResolved.usedLocalFallback) {
          opts?.onProgress?.({
            stage:
              'Respaldo de motor activo (2/2): se aplica Guion local determinista para continuar la partida sin bloqueo.',
            progressPct: 84,
          });
          totalTokens = estimateTokens(puckUserPrompt + puckTrainingDrill + miniyoMutation);
        }
      } else {
        if (!isGeminiServerEnabled()) {
          return {
            ok: false,
            status: 403,
            error: 'Gemini API está desactivada en este servidor. Usa los motores locales de Excalibur o Guion local.',
            canSwitchToLocal: true,
          };
        }
        try {
          const ai = getGeminiClient();
          const sysPrompt = `Protocolo T42 v3 (API <=${API_MAX_OUTPUT_TOKENS} tok) · Recrea la pasarela (B17/R17/P22/T-02), el laberinto (/subroot) y las pruebas (F31/A31/R31 y Parte de Ausencia) para el perfil ${profileId.toUpperCase()} (${profile.trainingAim}) usando únicamente hechos ficticios mínimos. Devuelve SOLO JSON válido en español (excepto visualPrompt en inglés).`;
          const geminiInput = [puckEditorialRag.block,mamaObjective,classicReadingPrompt(profileId,preparation.branchIds,editionNumber-1),sharedContext].filter(Boolean).join('\n\n');
          const promptTokens = estimateTokens(`${sysPrompt}\n${geminiInput}`);
          const interaction = await ai.interactions.create({
            model: FOX_GEMINI_MODEL,
            generation_config: {
              max_output_tokens: API_MAX_OUTPUT_TOKENS,
            },
            system_instruction: sysPrompt,
            input: geminiInput,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  puckTrainingDrill: { type: 'string' },
                  miniyoMutation: { type: 'string' },
                  visualPrompt: { type: 'string' },
                  caseHeading: { type: 'string' },
                  firstLookCaption: { type: 'string' },
                  secondLookCaption: { type: 'string' },
                  rootTitle: { type: 'string' },
                  challengeTitle: { type: 'string' },
                  challengePrompt: { type: 'string' },
                },
                required: ['title', 'puckTrainingDrill', 'miniyoMutation', 'visualPrompt'],
              },
            },
          });

          const rawOut = (interaction.output_text || '{}').trim();
          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(rawOut);
          } catch {
            parsed = (extractJsonFromLlmText(rawOut) as Record<string, unknown>) || {};
          }
          puckDraftRaw = parsed;
          miniyoLabRaw = parsed;
          title = cleanStr(parsed.title, title, 72);
          puckTrainingDrill = cleanStr(parsed.puckTrainingDrill, puckTrainingDrill, 300);
          miniyoMutation = cleanStr(parsed.miniyoMutation, miniyoMutation, 280);
          visualPrompt = sanitizeVisualPromptForSd(String(parsed.visualPrompt || ''), deterministicPlan.visualPrompt);
          enginesUsed = [`gemini_api (${FOX_GEMINI_MODEL})`];
          totalTokens = promptTokens + estimateTokens(rawOut);
        } catch (err) {
          const { status, message } = classifyGeminiError(err);
          return { ok: false, status, error: message, canSwitchToLocal: true };
        }
      }

      // Final sanitization gate on visualPrompt before SD (:7860)
      visualPrompt = sanitizeVisualPromptForSd(visualPrompt, deterministicPlan.visualPrompt);

      // Ensamblar contenido real recreado para los 3 pilares (Pasarela · Laberinto · Pruebas)
      // Nota de determinismo T42 v3: las piezas probatorias (B17/R17/P22/T-02, F31/A31/R31, Parte de Ausencia)
      // parten siempre del borrador determinista de Puck y nunca son mutadas por Miniyo.v2.
      const nowTime = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      const firstLookCaption = cleanStr(puckDraftRaw.firstLookCaption, motif.firstCaption, 220);
      const secondLookCaption = cleanStr(puckDraftRaw.secondLookCaption, motif.secondCaption, 220);
      const secondLookChangeNote = cleanStr(
        puckDraftRaw.secondLookChangeNote,
        `Consecuencia operativa a contrastar (${worldPlan.conflict.id}): ${worldPlan.conflict.consequence}.`,
        220,
      );

      // Pruebas canónicas (Sección 3.2): proceden SIEMPRE del plan determinista de Puck;
      // nunca son reemplazadas por texto libre del modelo que pueda alterar cronología u originId.
      const b17Text = cleanStr(dPasarela.b17Text, motif.firstCaption, 750);
      const r17Text = cleanStr(dPasarela.r17Text, motif.r17Lead, 650);
      const p22Text = cleanStr(dPasarela.p22Text, motif.secondCaption, 650);
      const t02Text = cleanStr(dPasarela.t02Text, motif.t02Lead, 750);

      const recreatedPasarela = {
        caseHeading: cleanStr(puckDraftRaw.caseHeading, motif.caseHeading, 96),
        notices: cleanNoticeList(puckDraftRaw.notices, motif.notices),
        firstLookCaption,
        secondLookCaption,
        secondLookChangeNote,
        b17Text,
        r17Text,
        p22Text,
        t02Text,
        docs: {
          B17: {
            title: `Borrador B17 · ${motif.b17Lead}`,
            summary: b17Text.slice(0, 145),
            content: b17Text,
          },
          R17: {
            title: `Acuse R17 · ${motif.r17Lead}`,
            summary: r17Text.slice(0, 145),
            content: r17Text,
          },
          P22: {
            title: `Publicación P22 · ${motif.p22Lead}`,
            summary: p22Text.slice(0, 145),
            content: p22Text,
          },
          FICHA_TALLER: {
            title: `Ficha T-02 · ${motif.t02Lead}`,
            summary: t02Text.slice(0, 145),
            content: t02Text,
          },
        },
      };

      const selfInclusionQuestion = cleanStr(puckDraftRaw.selfInclusionQuestion, motif.selfQuestion, 180);

      // Original proofs F31/A31/R31: solo texto de Puck que superó la validación semántica, o plan determinista (jamás mutadas por Miniyo.v2)
      const f31SealedText = cleanStr(puckDraftRaw.f31Body, dLabFiles.file_f31 || `F31 · ${worldPlan.conflict.id} [originId=orig_f31_cabecera]`, 520);
      const a31SealedText = cleanStr(puckDraftRaw.a31Body, dLabFiles.file_a31 || `A31 · ${worldPlan.conflict.id} [originId=orig_a31_registro_local]`, 520);
      const r31SealedText = cleanStr(puckDraftRaw.r31Body, dLabFiles.file_r31 || `R31 · ${worldPlan.conflict.id} [originId=orig_r31_acuse_sellado]`, 520);

      // Long readings are independently checked. A defective field never becomes a sealed chapter.
      // Canonical facts and world/session authority remain exactly as before.
      const readingFallbackKeys: string[] = [];
      const reading = (key: Parameters<typeof academicReading>[0]) => {
        const fallback = academicReading(key, worldPlan.conflict.fictionalObject);
        const selected = selectAcademicReading(key, miniyoLabRaw[key], fallback);
        if (selected.usedFallback && engine === 'gemma_local') {
          readingFallbackKeys.push(key);
        }
        return selected.text;
      };

      const recreatedLaberinto = {
        rootChapter: {
          title: cleanStr(miniyoLabRaw.rootTitle, motif.rootTitle, 90),
          epigraph: cleanStr(miniyoLabRaw.rootEpigraph, motif.rootEpigraph, 170),
          narrative: [reading('rootParagraph1'), reading('rootParagraph2')],
        },
        rooms: {
          dir_dormia: {
            title: cleanStr(miniyoLabRaw.dormiaTitle, motif.dormiaTitle, 80),
            epigraph: '«Un pulso idéntico a las 00:00:00 acredita un temporizador, no una persona despierta.»',
            narrative: [
              reading('dormiaNarrative'),
            ],
          },
          dir_despertaba: {
            title: cleanStr(miniyoLabRaw.despertabaTitle, motif.despertabaTitle, 80),
            epigraph: '«El silencio entre dos equipos puede significar una frontera cerrada o falta de cobertura.»',
            narrative: [
              reading('despertabaNarrative'),
            ],
          },
          dir_parte_ausencia: {
            title: cleanStr(miniyoLabRaw.parteTitle, motif.parteTitle, 80),
            epigraph: '«Dos líneas vecinas en el índice pueden pertenecer a días distintos y a dos máquinas incomunicadas.»',
            narrative: [
              reading('parteNarrative'),
            ],
          },
          dir_pie_completo: {
            title: cleanStr(miniyoLabRaw.pieCompletoTitle, motif.pieCompletoTitle, 80),
            epigraph: '«Completar la frase sin esperar al otro convierte la entrevista en un eco de tus propios datos.»',
            narrative: [
              reading('pieCompletoNarrative'),
            ],
          },
          dir_pie_cedo: {
            title: cleanStr(miniyoLabRaw.pieCedoTitle, motif.pieCedoTitle, 80),
            epigraph: '«Solo al ceder el turno aparecen las tres pruebas independientes F31, A31 y R31.»',
            narrative: [
              reading('pieCedoNarrative'),
              `Pregunta de autoinclusión: «${selfInclusionQuestion}»`,
            ],
          },
        },
        files: {
          file_latido_0000: dLabFiles.file_latido_0000 || `REGISTRO DE GUARDIA · ${worldPlan.conflict.id}`,
          file_turno_silencio: dLabFiles.file_turno_silencio || `BITÁCORA DE INTERFAZ · ${worldPlan.conflict.id}`,
          file_f31: f31SealedText,
          file_a31: a31SealedText,
          file_r31: r31SealedText,
        },
        extraFileName: deterministicWorldDraft.laberinto?.extraFileName || 'escena_recreada.txt',
        extraFileTargetCwd: cwd,
        extraFileContent: reading('extraFileContent'),
      };

      if (readingFallbackKeys.length && engine === 'gemma_local') {
        usedLocalFallback = true;
        if (!fallbackReasons.some(reason => reason.startsWith('miniyo:'))) {
          fallbackReasons.push('miniyo:lectura_local:' + readingFallbackKeys.join(','));
          fallbackNotices.push('Algunas lecturas no superaron la validación de prosa; se usa lectura editorial local en esas salas.');
          enginesUsed.push('guion_local (lectura académica de respaldo)');
        }
      }

      const recreatedPruebas = {
        challengeTitle: cleanStr(puckDraftRaw.challengeTitle, motif.challengeTitle, 90),
        challengePrompt: cleanStr(puckDraftRaw.challengePrompt, motif.challengePrompt, 280),
        selfInclusionQuestion,
        parteDocs: {
          doc_firewall: {
            title: cleanStr(puckDraftRaw.parteFirewallTitle, `LOG-1810 · ${worldPlan.conflict.observationOrder[0]}`, 90),
            excerpt: cleanStr(puckDraftRaw.parteFirewallExcerpt, b17Text.slice(0, 200), 210),
          },
          doc_sigo_aqui: {
            title: cleanStr(puckDraftRaw.parteSigoTitle, `NOTA-B01 · ${worldPlan.conflict.observationOrder[1]}`, 90),
            excerpt: cleanStr(puckDraftRaw.parteSigoExcerpt, r17Text.slice(0, 200), 210),
          },
          doc_he_vuelto: {
            title: cleanStr(puckDraftRaw.parteHeVueltoTitle, `NOTA-C01 · ${worldPlan.conflict.observationOrder[2]}`, 90),
            excerpt: cleanStr(puckDraftRaw.parteHeVueltoExcerpt, p22Text.slice(0, 200), 210),
          },
          doc_espejo: {
            title: cleanStr(puckDraftRaw.parteEspejoTitle, `IDX-0640 · ${worldPlan.conflict.observationOrder[3]}`, 90),
            excerpt: cleanStr(puckDraftRaw.parteEspejoExcerpt, t02Text.slice(0, 200), 210),
          },
        },
        observations: {
          obs_b17_r17: {
            title: cleanStr(puckDraftRaw.obsB17Title, `B17 vs R17 vs P22 · ${worldPlan.conflict.id}`, 110),
            excerpt: cleanStr(puckDraftRaw.obsB17Excerpt, secondLookChangeNote.slice(0, 230), 240),
          },
          obs_parte_ausencia: {
            title: cleanStr(puckDraftRaw.obsParteTitle, `Parte de Ausencia · ${worldPlan.conflict.fictionalObject}`, 110),
            excerpt: cleanStr(puckDraftRaw.obsParteExcerpt, (dLabFiles.file_turno_silencio || worldPlan.conflict.consequence).slice(0, 230), 240),
          },
          obs_dar_el_pie: {
            title: cleanStr(puckDraftRaw.obsDarPieTitle, `Pruebas F31 / A31 / R31 (#${editionNumber})`, 110),
            excerpt: cleanStr(
              puckDraftRaw.obsDarPieExcerpt,
              `Coteja F31, A31 y R31 con orígenes distintos frente a ecos repetidos. Autoinclusión: «${selfInclusionQuestion}»`,
              240,
            ),
          },
        },
      };

      const top144QuartetSummary = [
        ...(worldPlan.foxContinuity ? [
          `Continuidad Fox V19 · cohorte ${worldPlan.foxContinuity.cohort}`,
          `Atlas: ${worldPlan.foxContinuity.atlasRef}`,
          `Huella curricular verificada: ${worldPlan.foxContinuity.receiptSha256}`,
        ] : ['Selección local de Camelot · sin continuidad Fox acreditada']),
        `Datos           : ${worldPlan.top144QuartetCodes.datos.linuxCode} / ${worldPlan.top144QuartetCodes.datos.alertCode}`,
        `Sistemas        : ${worldPlan.top144QuartetCodes.sistemas.linuxCode} / ${worldPlan.top144QuartetCodes.sistemas.alertCode}`,
        `Monitorización  : ${worldPlan.top144QuartetCodes.monitorizacion.linuxCode} / ${worldPlan.top144QuartetCodes.monitorizacion.alertCode}`,
        `Análisis riesgos: ${worldPlan.top144QuartetCodes.analisis_riesgos.linuxCode} / ${worldPlan.top144QuartetCodes.analisis_riesgos.alertCode}`,
      ].join('\n');

      const recreatedWorld = {
        editionNumber,
        profileId,
        timestamp: nowTime,
        enginesUsed,
        pasarela: recreatedPasarela,
        laberinto: recreatedLaberinto,
        pruebas: recreatedPruebas,
        top144QuartetSummary,
      };

      puckTrainingDrill += mamaPracticeQuestion(preparation, profileId);

      let imageUrl: string | undefined;
      let imageEngineLabel: string | undefined;
      let imageError: string | undefined;

      if (shouldGenerateImage) {
        opts?.onProgress?.({
          stage: 'Generando lámina editorial desacoplada a partir de visualPrompt limpio...',
          progressPct: 88,
          engineKey: 'image',
          engineStatus: 'running',
        });
        const imgStart = Date.now();
        const imgRes = await generateSceneImageV3({
          visualPrompt,
          profileId,
          cwd,
          engine,
          hesitationSignals,
          deliriumLevel,
        });
        stageTimingsMs.image = Date.now() - imgStart;
        if (imgRes.ok) {
          imageUrl = imgRes.imageUrl;
          imageEngineLabel = imgRes.imageEngineLabel;
          opts?.onProgress?.({
            stage: 'Lámina editorial lista.',
            progressPct: 96,
            engineKey: 'image',
            engineStatus: 'done',
          });
        } else {
          imageError = imgRes.error;
          opts?.onProgress?.({
            stage: 'Escena lista sin lámina externa.',
            progressPct: 96,
            engineKey: 'image',
            engineStatus: 'fallback',
          });
        }
      }

      let worldStatePublic = null;
      let deferredUntilVmRestart = false;
      let sealedManifestSha256: string | null = null;
      let issuedWorldToken: string | undefined;
      let issuedTeamJoinToken: string | undefined;
      if (rawSessionId && isValidSessionIdentifier(rawSessionId)) {
        await syncUnifiedWorldVmStoppedIfIdle(rawSessionId, rawTeamId);
        const existingWorld = unifiedWorldStore.getRecord(rawSessionId, rawTeamId);
        if (guardedRecreation && existingWorld?.vmRunning) {
          return {ok:false,status:409,error:'La VM se activó durante la forja. Se conserva el expediente sellado; cierra y restaura antes de reintentar.',canSwitchToLocal:false};
        }

        if (guardedRecreation && forgeBaseManifest &&
            (!existingWorld || existingWorld.manifest.manifestSha256 !== forgeBaseManifest)) {
          return {ok:false,status:409,error:'El expediente activo ha cambiado durante la forja. Reanuda la versión sellada antes de reintentar.',canSwitchToLocal:false};
        }
        if (!existingWorld) {
          const created = unifiedWorldStore.accreditMember({
            sessionId: rawSessionId,
            teamId: rawTeamId,
            branch: profileId,
            recreatedWorld: recreatedWorld as RecreatedWorldLike,
          });
          if (created.ok) {
            // Persist private Puck worldPlan + public playerProjection + Puck card history server-side
            const sealedInit = unifiedWorldStore.sealWorldUpdate({
              sessionId: rawSessionId,
              teamId: rawTeamId,
              recreatedWorld: recreatedWorld as RecreatedWorldLike,
              puckWorldPlan: worldPlan,
              playerProjection,
              puckCardIds: puckEditorialRag.cardIds,
              branch: profileId,
            });
            worldStatePublic = unifiedWorldStore.toPublicView(sealedInit.record, rawSessionId);
            sealedManifestSha256 = sealedInit.activeManifest.manifestSha256;
            issuedWorldToken = created.worldToken;
            issuedTeamJoinToken = created.teamJoinToken;
          }
        } else {
          const verified = unifiedWorldStore.verifyMemberAccess({
            sessionId: rawSessionId,
            teamId: rawTeamId,
            worldToken: opts?.worldToken,
          });
          if (verified.ok) {
            const sealed = unifiedWorldStore.sealWorldUpdate({
              sessionId: rawSessionId,
              teamId: rawTeamId,
              recreatedWorld: recreatedWorld as RecreatedWorldLike,
              puckWorldPlan: worldPlan,
              playerProjection,
              puckCardIds: puckEditorialRag.cardIds,
              branch: profileId,
            });
            worldStatePublic = unifiedWorldStore.toPublicView(sealed.record, rawSessionId);
            deferredUntilVmRestart = sealed.deferredUntilVmRestart;
            sealedManifestSha256 = sealed.activeManifest.manifestSha256;
          }
        }
      }

      opts?.onProgress?.({
        stage: `Guion auténtico forjado por Puck para ${subjectLabel}. Abriendo /subroot...`,
        progressPct: 100,
      });

      const totalDurationMs = Math.max(1, Date.now() - forgeStartedAt);
      peakMemoryRssMb = Math.max(peakMemoryRssMb, Math.round(process.memoryUsage().rss / (1024 * 1024)));

      return {
        ok: true,
        payload: {
          ok: true,
          protocolVersion: '3.0',
          profileId,
          seed: resolvedSeed,
          factsVersion,
          title,
          marianeStory,
          puckTrainingDrill,
          miniyoMutation,
          hesitationMirror,
          visualPrompt,
          // NEVER leak private `worldPlan` or `editorialSolutionSummary` in HTTP payload!
          playerProjection,
          puckCardIds: puckEditorialRag.cardIds,
          top144QuartetCodes: worldPlan.top144QuartetCodes,
          foxContinuity: worldPlan.foxContinuity ?? null,
          validatedTreeId: worldPlan.validatedTreeId,
          recreatedWorld,
          worldState: worldStatePublic,
          deferredUntilVmRestart,
          manifestSha256: sealedManifestSha256,
          manifestSchema: sealedManifestSha256 ? SUBROOT_MANIFEST_SCHEMA : null,
          ...(issuedWorldToken ? { worldToken: issuedWorldToken } : {}),
          ...(issuedTeamJoinToken ? { teamJoinToken: issuedTeamJoinToken } : {}),
          imageUrl,
          imageEngineLabel,
          imageError,
          storyEngine: 'local_gpt_oss',
          marianeInvokedDuringForge: false,
          enginesUsed,
          usedLocalFallback,
          fallbackReasons,
          fallbackNotice: fallbackNotices.length > 0 ? fallbackNotices.join(' ') : null,
          handoffApplied: {
            handoffId: hydratedFoxBook.handoffId || null,
            bookTitle: bookTitleRef || null,
            bookChars: bookCharsCount,
            bookChaptersCount,
            teamName: teamName || null,
            teamMembers,
            extraDataKeys,
          },
          ragStats: {
            alawise: alawiseNarrativeRag?.receipt ?? { status: 'not_requested', fragments: 0, corpusVersion: null },
            fox: foxNarrativeRag?.receipt ?? { status: 'not_requested', fragments: 0, contextSha256: null },
            puck: {
              cardsUsed: puckEditorialRag.cardIds.length,
              cardIds: puckEditorialRag.cardIds,
              disciplinesCovered: puckEditorialRag.disciplinesCovered,
              sha256Verified: true,
              access: 'server_only_not_player_facing',
            },
            qwen: {
              chunksUsed: puckHistoricalLoreRag.chunksUsed,
              totalChunksAvailable: puckHistoricalLoreRag.totalChunksAvailable,
              filesLoaded: puckHistoricalLoreRag.filesLoaded,
              totalChars: puckHistoricalLoreRag.totalChars,
              sources: puckHistoricalLoreRag.sources,
              migratedRole: 'puck_historical_narrative_lore',
            },
            otros: {
              chunksUsed: miniyoCompactRag.chunksUsed,
              totalChunksAvailable: miniyoCompactRag.totalChunksAvailable,
              filesLoaded: miniyoCompactRag.filesLoaded,
              totalChars: miniyoCompactRag.totalChars,
              sources: miniyoCompactRag.sources,
            },
          },
          telemetryMatrix: {
            stageTimingsMs,
            stageTokensPerSec,
            totalDurationMs,
            stageBudgetMs,
            totalBudgetMs,
            memoryRssMb: peakMemoryRssMb,
            marianeInvokedDuringForge: false,
          },
          tokenBudget: {
            promptTokens: Math.round(totalTokens * 0.55),
            outputTokens: Math.round(totalTokens * 0.45),
            totalTokens,
            limit: PROTOCOL_V2_LOCAL_TOKEN_LIMIT,
          },
        },
      };
    } catch (err) {
      return {
        ok: false,
        status: 500,
        error: `Error interno al forjar el guion (${err instanceof Error ? err.message : 'desconocido'}).`,
        canSwitchToLocal: true,
      };
    } finally {
      if (acquiredForgeLock) activeGuardedRecreations.delete(acquiredForgeLock);
    }
  }

  app.post('/api/reinvent-scene-v3', async (req, res) => {
    req.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    res.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
    const outcome = await executeReinventSceneV3((req.body || {}) as ReinventSceneV3RequestBody, {
      worldToken: extractWorldToken(req),
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({
        error: outcome.error,
        canSwitchToLocal: outcome.canSwitchToLocal,
      });
      return;
    }
    res.json(outcome.payload);
  });

  // ── Transición asíncrona Pasarela → Laberinto (idempotente, single-flight y con control de pertenencia) ──
  interface ForgeJobState {
    jobId: string;
    jobToken: string;
    ownerSessionId: string;
    ownerTeamId?: string;
    ownerWorldKey: string;
    targetJourney: number;
    clientRequestId?: string;
    requestSha256?: string;
    status: 'running' | 'completed' | 'failed';
    stage: string;
    progressPct: number;
    startedAtMs: number;
    updatedAtMs: number;
    expiresAtMs: number;
    engineStates: {
      mariane: 'pending' | 'running' | 'done' | 'fallback' | 'standby';
      puck: 'pending' | 'running' | 'done' | 'fallback' | 'standby';
      miniyo: 'pending' | 'running' | 'done' | 'fallback' | 'standby';
      image: 'pending' | 'running' | 'done' | 'fallback' | 'standby';
    };
    stagesLog: Array<{ atSec: number; message: string }>;
    bookSummary: {
      handoffId: string | null;
      bookTitle: string | null;
      bookKey: string | null;
      bookChars: number;
      chaptersCount: number;
      teamName: string | null;
      teamMembers: string[];
      extraDataKeys: string[];
    };
    result?: Record<string, unknown>;
    error?: string;
    canSwitchToLocal?: boolean;
  }

  const FORGE_JOB_TTL_MS = 30 * 60 * 1000;
  const MAX_FORGE_JOBS = 60;
  const labyrinthForgeJobs = new Map<string, ForgeJobState>();

  const pruneForgeJobs = () => {
    const now = Date.now();
    for (const [id, job] of labyrinthForgeJobs.entries()) {
      if (job.status !== 'running' && job.expiresAtMs <= now) {
        labyrinthForgeJobs.delete(id);
      }
    }
  };

  const timingSafeTokenEqual = (a: string | undefined, b: string | undefined): boolean => {
    if (!a || !b) return false;
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };

  app.post('/api/labyrinth-transition/forge', async (req, res) => {
    pruneForgeJobs();
    const body = (req.body || {}) as ReinventSceneV3RequestBody;
    try { parseMamaWorldIntent(body.mamaWorldPreparation); } catch { res.status(400).json({ok:false,error:"Orientación Mama Office no válida."}); return; }
    const rawSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const rawTeamId = typeof body.teamId === 'string' && body.teamId.trim() ? body.teamId.trim().slice(0, 64) : undefined;
    const advanceJourney = Boolean(body.advanceJourney);
    const callerToken = extractWorldToken(req);
    const tracked = body.trackedRecreation === true;
    const requestId = tracked ? String(body.clientRequestId || '') : undefined;
    if (tracked && (!advanceJourney || !/^rf_[a-f0-9]{32}$/.test(requestId || '') || body.requireIdleVm !== true)) {
      res.status(400).json({ok:false,error:'Identificador o contrato de recreación inválido.'}); return;
    }
    const requestSha = tracked ? crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex') : undefined;
    const ownerWorldKey = rawTeamId ? `team:${rawTeamId}` : `solo:${rawSessionId}`;


    if (!rawSessionId || !isValidSessionIdentifier(rawSessionId)) {
      res.status(400).json({ ok: false, error: 'Se requiere un identificador de sesión acreditado (sessionId) válido.' });
      return;
    }

    let existingWorld = unifiedWorldStore.getRecord(rawSessionId, rawTeamId);
    if ((tracked || IS_BAREMETAL_PLATFORM || alawiseRag.configuration().enabled) && !existingWorld) {
      res.status(403).json({ ok: false, reason: 'world_not_accredited', error: 'Acredita primero la partida antes de forjar.' });
      return;
    }

    // 1. Verificar pertenencia en servidor ANTES de iniciar cualquier trabajo o revelar datos (W04)
    if (existingWorld) {
      const verified = unifiedWorldStore.verifyMemberAccess({
        sessionId: rawSessionId,
        teamId: rawTeamId,
        worldToken: callerToken,
      });
      if (!verified.ok) {
        res.status(403).json({
          ok: false,
          reason: verified.reason,
          error: verified.message,
        });
        return;
      }

      // A lost POST response may be retried only with this same immutable request ID.
      // Verify membership first; recover the original job even after it completes.
      if (tracked) {
        const original = [...labyrinthForgeJobs.values()].find(j=>j.ownerWorldKey===ownerWorldKey && j.ownerSessionId===rawSessionId && j.clientRequestId===requestId);
        if (original) {
          if (original.requestSha256 !== requestSha) {res.status(409).json({ok:false,error:'La solicitud ya existe con otros parámetros.'});return;}
          res.status(202).json({ok:true,attachedToExistingJob:true,jobId:original.jobId,jobToken:original.jobToken,status:original.status,stage:original.stage,progressPct:original.progressPct,engineStates:original.engineStates,stagesLog:original.stagesLog});
          return;
        }
      }
      await syncUnifiedWorldVmStoppedIfIdle(rawSessionId, rawTeamId);
      existingWorld = unifiedWorldStore.getRecord(rawSessionId, rawTeamId) ?? existingWorld;

      if (advanceJourney && existingWorld.vmRunning) { res.status(409).json({ok:false,reason:"vm_active",error:"Cierra la VM y verifica la restauración antes de recrear."}); return; }
      const incomingFox = hydrateFoxBookInput(body.foxBook);
      if (incomingFox.extraData?.formacionV3 !== undefined || existingWorld.puckWorldPlan?.foxContinuity) {
        let atlas:Top144CatalogBundle|null=null;
        try { atlas=loadTop144CatalogBundle(); } catch { /* fail closed for continuity */ }
        const v=resolveFoxContinuity(incomingFox.extraData?.formacionV3,incomingFox.bookKeyGrouped,
          atlas,existingWorld.puckWorldPlan?.foxContinuity);
        if (!v.ok || (existingWorld.puckWorldPlan && !existingWorld.puckWorldPlan.foxContinuity && v.continuity)) {
          res.status(409).json({ok:false,reason:v.ok?'fox_world_already_sealed':v.reason});
          return;
        }
      }

      // 2. Idempotencia (W01/W02/W07): si ya existe un expediente sellado para esta jornada y NO se pidió avance autorizado,
      // devolver/reutilizar el expediente sellado sin invocar a ningún modelo (0 llamadas nuevas a Puck/Miniyo/Mariane)
      if (!advanceJourney && existingWorld.recreatedWorld && existingWorld.puckWorldPlan) {
        const publicView = unifiedWorldStore.toPublicView(existingWorld, rawSessionId);
        res.status(200).json({
          ok: true,
          reusedSealedWorld: true,
          attachedToExistingJob: false,
          jobId: null,
          status: 'completed',
          stage: 'Expediente sellado reutilizado sin reforjar.',
          progressPct: 100,
          expedienteId: existingWorld.expedienteId,
          journeyRevision: existingWorld.journeyRevision,
          manifestSha256: existingWorld.manifest.manifestSha256,
          result: {
            ok: true,
            reusedSealedWorld: true,
            protocolVersion: '3.0',
            profileId: existingWorld.profileId,
            title: existingWorld.recreatedWorld.laberinto?.rootChapter?.title || existingWorld.expedienteId,
            marianeStory: `Mariane (Gemma 3 12B · :17001) en espera bajo consulta analítica sobre ${existingWorld.expedienteId}.`,
            puckTrainingDrill: `Expediente sellado ${existingWorld.expedienteId} (jornada ${existingWorld.journeyRevision}) reutilizado sin reejecutar autoría.`,
            miniyoMutation: 'Miniyo.v2 conserva el árbol /subroot sellado sin mutar pruebas originales.',
            recreatedWorld: existingWorld.recreatedWorld,
            playerProjection: publicView.playerProjection,
            worldState: publicView,
            manifestSha256: existingWorld.manifest.manifestSha256,
            manifestSchema: SUBROOT_MANIFEST_SCHEMA,
            foxContinuity: existingWorld.puckWorldPlan.foxContinuity ?? null,
            top144QuartetCodes: existingWorld.puckWorldPlan.top144QuartetCodes,
            enginesUsed: existingWorld.recreatedWorld.enginesUsed || ['sealed-world-reuse'],
          },
        });
        return;
      }
    }


    const targetJourney = existingWorld
      ? advanceJourney
        ? existingWorld.journeyRevision + 1
        : existingWorld.journeyRevision
      : Math.max(1, Number(body.dayNumber) || 1);

    // 3. Single-flight (W03): si ya hay un trabajo de forja 'running' para esta misma (partida, jornada),
    // adjuntar a la misma tarea en curso si pertenece al mismo titular/equipo, o rechazar con 403 si es otra sesión ajena
    for (const existingJob of labyrinthForgeJobs.values()) {
      if (tracked && existingJob.ownerWorldKey===ownerWorldKey && existingJob.ownerSessionId===rawSessionId && existingJob.clientRequestId===requestId) {
        if (existingJob.requestSha256!==requestSha) {res.status(409).json({ok:false,error:'La solicitud ya existe con otros parámetros.'});return;}
        res.status(202).json({ok:true,attachedToExistingJob:true,jobId:existingJob.jobId,jobToken:existingJob.jobToken,status:existingJob.status,stage:existingJob.stage,progressPct:existingJob.progressPct,engineStates:existingJob.engineStates,stagesLog:existingJob.stagesLog});
        return;
      }
      if (
        existingJob.status === 'running' &&
        existingJob.ownerWorldKey === ownerWorldKey &&
        existingJob.targetJourney === targetJourney
      ) {
        const isOwnerCaller =
          existingJob.ownerSessionId === rawSessionId ||
          (Boolean(existingWorld) &&
            unifiedWorldStore.verifyMemberAccess({
              sessionId: rawSessionId,
              teamId: rawTeamId,
              worldToken: callerToken,
            }).ok);
        if (!isOwnerCaller) {
          res.status(403).json({
            ok: false,
            reason: 'forge_job_forbidden',
            error: 'Ya existe una forja en curso para otra sesión/equipo.',
          });
          return;
        }
        if (tracked || existingJob.clientRequestId) {res.status(409).json({ok:false,error:'Ya hay una forja en curso para este mundo.'});return;}
        res.status(202).json({
          ok: true,
          attachedToExistingJob: true,
          reusedSealedWorld: false,
          jobId: existingJob.jobId,
          jobToken: existingJob.jobToken,
          status: existingJob.status,
          stage: existingJob.stage,
          progressPct: existingJob.progressPct,
          bookSummary: existingJob.bookSummary,
        });
        return;
      }
    }

    if (labyrinthForgeJobs.size >= MAX_FORGE_JOBS) {res.status(503).json({ok:false,error:'El registro de forjas está ocupado. Espera a que concluyan los trabajos anteriores.'});return;}
    const hydrated = hydrateFoxBookInput(body.foxBook);
    const jobId = `fg_${crypto.randomBytes(10).toString('hex')}`;
    const jobToken = crypto.randomBytes(24).toString('hex');
    const now = Date.now();

    const job: ForgeJobState = {
      jobId,
      jobToken,
      ownerSessionId: rawSessionId,
      ownerTeamId: rawTeamId,
      ownerWorldKey,
      targetJourney,
      ...(tracked ? {clientRequestId:requestId,requestSha256:requestSha} : {}),
      status: 'running',
      stage: 'Preparando hechos deterministas y guion de Puck (GPT-OSS 20B)...',
      progressPct: 6,
      startedAtMs: now,
      updatedAtMs: now,
      expiresAtMs: now + FORGE_JOB_TTL_MS,
      engineStates: {
        mariane: 'standby',
        puck: 'pending',
        miniyo: 'pending',
        image: body.generateImage === false ? 'fallback' : 'pending',
      },
      stagesLog: [{ atSec: 0, message: 'Solicitud acreditada recibida en el servidor (single-flight).' }],
      bookSummary: {
        handoffId: hydrated.handoffId || null,
        bookTitle: hydrated.bookTitle || null,
        bookKey: hydrated.bookKeyGrouped || null,
        bookChars: hydrated.bookFullText?.length || 0,
        chaptersCount: hydrated.bookChapters?.length || 0,
        teamName: hydrated.teamName || null,
        teamMembers: Array.isArray(hydrated.teamMembers) ? hydrated.teamMembers.slice(0, 10) : [],
        extraDataKeys:
          hydrated.extraData && typeof hydrated.extraData === 'object'
            ? Object.keys(hydrated.extraData).slice(0, 12)
            : [],
      },
    };

    labyrinthForgeJobs.set(jobId, job);

    // Tiempo generoso para los motores locales de Excalibur (sin tope artificial de 85s)
    const transitionTimeoutMs = Math.max(effectiveAppLlmTimeoutMs, 180_000);

    void executeReinventSceneV3(
      { ...body, transitionMode: true, dayNumber: tracked ? body.dayNumber : targetJourney, foxBook: hydrated },
      {
        timeoutOverrideMs: transitionTimeoutMs,
        worldToken: callerToken,
        onProgress: (u) => {
          const current = labyrinthForgeJobs.get(jobId);
          if (!current) return;
          current.updatedAtMs = Date.now();
          current.stage = u.stage;
          if (typeof u.progressPct === 'number') {
            current.progressPct = Math.max(current.progressPct, Math.min(99, u.progressPct));
          }
          if (u.engineKey && u.engineStatus) {
            current.engineStates[u.engineKey] = u.engineStatus;
          }
          const atSec = Math.round((current.updatedAtMs - current.startedAtMs) / 1000);
          if (current.stagesLog[current.stagesLog.length - 1]?.message !== u.stage) {
            current.stagesLog.push({ atSec, message: u.stage });
            if (current.stagesLog.length > 20) current.stagesLog.shift();
          }
        },
      },
    ).then((outcome) => {
      const current = labyrinthForgeJobs.get(jobId);
      if (!current) return;
      current.updatedAtMs = Date.now();
      current.expiresAtMs = current.updatedAtMs + FORGE_JOB_TTL_MS;
      const atSec = Math.round((current.updatedAtMs - current.startedAtMs) / 1000);
      if (outcome.ok) {
        current.status = 'completed';
        current.progressPct = 100;
        current.stage = 'Expediente sellado listo para entrar en /subroot.';
        current.result = outcome.payload;
        current.stagesLog.push({ atSec, message: 'Forja completada y expediente sellado.' });
      } else {
        current.status = 'failed';
        current.stage = 'La forja no pudo completarse con el motor seleccionado.';
        current.error = outcome.error;
        current.canSwitchToLocal = outcome.canSwitchToLocal;
        current.stagesLog.push({ atSec, message: `Error: ${outcome.error}` });
      }
    }).catch((err: unknown) => {
      const current = labyrinthForgeJobs.get(jobId);
      if (!current) return;
      current.updatedAtMs = Date.now();
      current.expiresAtMs = current.updatedAtMs + FORGE_JOB_TTL_MS;
      const atSec = Math.round((current.updatedAtMs - current.startedAtMs) / 1000);
      const msg = err instanceof Error ? err.message : String(err || 'Error interno inesperado en la forja');
      current.status = 'failed';
      current.stage = 'La forja se detuvo por un error interno del servidor.';
      current.error = msg;
      current.canSwitchToLocal = true;
      current.stagesLog.push({ atSec, message: `Error interno: ${msg}` });
    });

    res.status(202).json({
      ok: true,
      attachedToExistingJob: false,
      reusedSealedWorld: false,
      jobId,
      jobToken,
      status: job.status,
      stage: job.stage,
      progressPct: job.progressPct,
      engineStates: job.engineStates,
      stagesLog: job.stagesLog,
      bookSummary: job.bookSummary,
    });
  });

  app.get('/api/labyrinth-transition/status/:jobId', (req, res) => {
    const jobId = String(req.params.jobId || '').trim();
    if (!/^fg_[a-f0-9]{16,32}$/i.test(jobId)) {
      res.status(400).json({ ok: false, error: 'Identificador de trabajo jobId inválido.' });
      return;
    }
    pruneForgeJobs();
    const job = labyrinthForgeJobs.get(jobId);
    if (!job) {
      res.status(404).json({ ok: false, error: 'Trabajo de forja no encontrado o caducado.' });
      return;
    }

    // Seguridad W04: verificar pertenencia antes de revelar estado, resultado o worldToken
    const callerToken = extractWorldToken(req);
    const reqSessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    const hasValidJobToken = timingSafeTokenEqual(callerToken, job.jobToken);
    const hasValidWorldToken = Boolean(
      callerToken &&
        unifiedWorldStore.verifyMemberAccess({
          sessionId: reqSessionId || job.ownerSessionId,
          teamId: job.ownerTeamId,
          worldToken: callerToken,
        }).ok,
    );
    if (!hasValidJobToken && !hasValidWorldToken) {
      res.status(403).json({
        ok: false,
        reason: 'forge_status_forbidden',
        error: 'Acceso denegado al estado de este trabajo de forja: se requiere acreditación de la partida titular.',
      });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      jobId: job.jobId,
      status: job.status,
      stage: job.stage,
      progressPct: job.progressPct,
      elapsedMs: Date.now() - job.startedAtMs,
      engineStates: job.engineStates,
      stagesLog: job.stagesLog,
      bookSummary: job.bookSummary,
      ...(job.status === 'completed' ? { result: job.result } : {}),
      ...(job.status === 'failed'
        ? { error: job.error, canSwitchToLocal: job.canSwitchToLocal !== false }
        : {}),
    });
  });

  // ── Fase 2 (Gentoo → Alpine → AlaWise): Bibliotecas estáticas, voz desacoplada y cola serial SD (:7860) ──
  const staticAssetsLibrary = express.static(path.resolve(__dirname, 'assets', 'library'));
  const staticTreesLibrary = express.static(path.resolve(__dirname, 'trees', 'library'));
  app.use('/assets/library', (req, res, next) => {
    if ('import' in req.query || 'raw' in req.query || 'url' in req.query || 'direct' in req.query) {
      next();
      return;
    }
    staticAssetsLibrary(req, res, next);
  });
  app.use('/trees/library', (req, res, next) => {
    if ('import' in req.query || 'raw' in req.query || 'url' in req.query || 'direct' in req.query) {
      next();
      return;
    }
    staticTreesLibrary(req, res, next);
  });

  // ── Despacho de Expedientes GPT-OSS 20B (:17005 · Puck) publicado en public/expedientes ──
  const PUBLIC_EXPEDIENTES_DIR = path.resolve(__dirname, 'public', 'expedientes');
  try {
    fs.mkdirSync(PUBLIC_EXPEDIENTES_DIR, { recursive: true });
  } catch {
    // ignore if readonly filesystem
  }

  const staticPublicExpedientes = express.static(PUBLIC_EXPEDIENTES_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: true,
  });
  app.use('/expedientes', staticPublicExpedientes);
  app.use('/public/expedientes', staticPublicExpedientes);

  // ── Contratos públicos para Mama (árboles de historias y mundos · t42-mama-story-contract-v1) ──
  const PUBLIC_CONTRACTS_DIR = path.resolve(__dirname, 'public', 'contracts');
  const staticPublicContracts = express.static(PUBLIC_CONTRACTS_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: true,
  });
  app.use('/contracts', staticPublicContracts);
  app.use('/public/contracts', staticPublicContracts);

  const loadHrSharedSnippets = (): string => {
    const dirs = [
      path.resolve(__dirname, 'rag', 'human_research_shared'),
      path.resolve(__dirname, 'rag', 'mariane_hr'),
    ];
    const blocks: string[] = [];
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir).sort()) {
        if (!name.endsWith('.md')) continue;
        try {
          blocks.push(fs.readFileSync(path.join(dir, name), 'utf-8').slice(0, 1400));
        } catch {
          // ignore unreadable markdown
        }
      }
    }
    return blocks.join('\n\n').slice(0, 2600);
  };

  const EI_GO_RELEASE = 'Ei-go-1';
  const INVARIANT_BRANCH_SET = new Set(['data', 'sys', 'monitor', 'risk_analysis']);
  const VALID_SEMAPHORE_SET = new Set(['green_finca', 'amber_linde', 'red_bosque']);

  interface CollectedTreeRecord {
    id: string;
    title: string;
    summary: string;
    branchesCovered: string[];
    author: string;
    license: string;
    addedAt: string;
    spec: Record<string, unknown>;
  }

  interface CollectedImageRecord {
    id: string;
    title: string;
    semaphore: 'green_finca' | 'amber_linde' | 'red_bosque';
    branch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
    localPath: string;
    svgFallback: string;
    source: string;
    author: string;
    license: string;
    puckStylePrompt: string;
    addedAt: string;
  }

  interface EiGoRoomPlayer {
    playerAlias: string;
    branch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
    lastSeenAt: string;
  }

  interface EiGoRoomState {
    roomCode: string;
    releaseTag: string;
    treeId: string;
    discreditedClaimIds: string[];
    resolvedProofOriginIds: string[];
    branchCompletedMap: Record<'data' | 'sys' | 'monitor' | 'risk_analysis', boolean>;
    players: Record<string, EiGoRoomPlayer>;
    updatedAt: string;
    expiresAtMs: number;
  }

  const collectedIaLessTrees: CollectedTreeRecord[] = [];
  const collectedIaLessImages: CollectedImageRecord[] = [];
  const eiGoRooms = new Map<string, EiGoRoomState>();

  const pruneExpiredEiGoRooms = () => {
    const now = Date.now();
    for (const [code, room] of eiGoRooms.entries()) {
      if (room.expiresAtMs <= now) eiGoRooms.delete(code);
    }
    while (eiGoRooms.size > 64) {
      const oldestKey = eiGoRooms.keys().next().value;
      if (!oldestKey) break;
      eiGoRooms.delete(oldestKey);
    }
  };

  const sanitizeRoomCode = (raw: string): string | null => {
    const cleaned = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleaned.length < 2 || cleaned.length > 28) return null;
    return cleaned;
  };

  const PHASE2_DEFAULT_EXCALIBUR_MODEL: Record<'Mariane' | 'Miniyo.v2' | 'Puck', ExcaliburLocalModelId> = {
    Mariane: 'local_gemma',        // Brainstorm Ei-go-1: Gemma 3 12B (:17001) narrativa y contraste Mariane
    'Miniyo.v2': 'local_deepseek', // Brainstorm Ei-go-1: DeepSeek R1 7B (:17003) lógica mimética / poda
    Puck: 'local_gpt_oss',         // Brainstorm Ei-go-1: GPT-OSS 20B (:17005) dirección artística Puck
  };

  app.get('/api/phase2/libraries', (_req, res) => {
    try {
      const treesManifest = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, 'trees', 'library', 'trees_manifest.json'), 'utf-8'),
      ) as Record<string, unknown>;
      const imagesManifest = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, 'assets', 'library', 'images_manifest.json'), 'utf-8'),
      ) as { items?: unknown[]; [key: string]: unknown };

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        invariantBranches: ['data', 'sys', 'monitor', 'risk_analysis'],
        treesManifest: {
          ...treesManifest,
          collectedCount: collectedIaLessTrees.length,
        },
        collectedTrees: collectedIaLessTrees,
        imagesManifest: {
          ...imagesManifest,
          items: [...(Array.isArray(imagesManifest.items) ? imagesManifest.items : []), ...collectedIaLessImages],
        },
        verifiedExcaliburRoutes: {
          Mariane: EXCALIBUR_LOCAL_MODELS[PHASE2_DEFAULT_EXCALIBUR_MODEL.Mariane],
          'Miniyo.v2': EXCALIBUR_LOCAL_MODELS[PHASE2_DEFAULT_EXCALIBUR_MODEL['Miniyo.v2']],
          Puck: EXCALIBUR_LOCAL_MODELS[PHASE2_DEFAULT_EXCALIBUR_MODEL.Puck],
          allLocalModels: EXCALIBUR_LOCAL_MODELS,
          sdVisual: {
            url: `${EXCALIBUR_SD_URL}/sdapi/v1/txt2img`,
            model: 'dreamshaper_8.safetensors',
            profile: 'holmes_nitido (steps:18 · cfg:7.0 · euler_a · 512x512)',
            cadence: 'phase_change_or_reshuffle_only',
          },
        },
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Error leyendo bibliotecas.' });
    }
  });

  app.post('/api/phase2/libraries/trees', (req, res) => {
    const body = (req.body || {}) as {
      spec?: Record<string, unknown>;
      author?: string;
      license?: string;
    };
    const spec = body.spec && typeof body.spec === 'object' ? body.spec : null;
    if (!spec) {
      res.status(400).json({ ok: false, error: 'Se requiere un objeto JSON "spec" con el árbol de relato.' });
      return;
    }

    const rawSerialized = JSON.stringify(spec);
    if (rawSerialized.length > 180_000) {
      res.status(400).json({ ok: false, error: 'El árbol supera el tamaño máximo permitido (180 KB).' });
      return;
    }

    const id = String(spec.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const title = String(spec.title || '').trim().slice(0, 120);
    const summary = String(spec.summary || 'Árbol recolectado para sesiones IA-less (4 ramas invariantes).').trim().slice(0, 260);
    const nodes = Array.isArray(spec.nodes) ? (spec.nodes as Array<Record<string, unknown>>) : [];
    const claims = Array.isArray(spec.claims) ? (spec.claims as Array<Record<string, unknown>>) : [];

    if (!id || !title || nodes.length === 0) {
      res.status(400).json({ ok: false, error: 'El árbol necesita "id", "title" y al menos un nodo narrativo.' });
      return;
    }

    const foundBranches = new Set<string>();
    for (const node of nodes) {
      if (typeof node.branch === 'string' && INVARIANT_BRANCH_SET.has(node.branch)) {
        foundBranches.add(node.branch);
      }
    }
    for (const claim of claims) {
      if (typeof claim.branch === 'string' && INVARIANT_BRANCH_SET.has(claim.branch)) {
        foundBranches.add(claim.branch);
      }
    }
    const missing = ['data', 'sys', 'monitor', 'risk_analysis'].filter((b) => !foundBranches.has(b));
    if (missing.length > 0) {
      res.status(400).json({
        ok: false,
        error: `Todo árbol IA-less debe respetar las 4 ramas invariantes. Faltan: ${missing.join(', ')}.`,
      });
      return;
    }

    const record: CollectedTreeRecord = {
      id,
      title,
      summary,
      branchesCovered: ['data', 'sys', 'monitor', 'risk_analysis'],
      author: String(body.author || 'Comunidad t42 · Colección IA-less').trim().slice(0, 80),
      license: String(body.license || 'CC-BY-SA-4.0').trim().slice(0, 48),
      addedAt: new Date().toISOString(),
      spec,
    };

    const existingIdx = collectedIaLessTrees.findIndex((t) => t.id === id);
    if (existingIdx >= 0) {
      collectedIaLessTrees[existingIdx] = record;
    } else {
      if (collectedIaLessTrees.length >= 24) collectedIaLessTrees.shift();
      collectedIaLessTrees.push(record);
    }

    res.json({ ok: true, releaseTag: EI_GO_RELEASE, tree: record, totalCollected: collectedIaLessTrees.length });
  });

  app.post('/api/phase2/libraries/images', (req, res) => {
    const body = (req.body || {}) as Partial<CollectedImageRecord>;
    const id = String(body.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const title = String(body.title || '').trim().slice(0, 120);
    const semaphore = String(body.semaphore || 'green_finca') as CollectedImageRecord['semaphore'];
    const branch = String(body.branch || 'data') as CollectedImageRecord['branch'];
    const localPath = String(body.localPath || '').trim();
    const svgFallback = String(body.svgFallback || '/assets/library/green_finca/finca_archivo_data.svg').trim();

    if (!id || !title) {
      res.status(400).json({ ok: false, error: 'Se requieren "id" y "title" para registrar la lámina.' });
      return;
    }
    if (!VALID_SEMAPHORE_SET.has(semaphore)) {
      res.status(400).json({ ok: false, error: 'Semáforo no válido. Usa green_finca, amber_linde o red_bosque.' });
      return;
    }
    if (!INVARIANT_BRANCH_SET.has(branch)) {
      res.status(400).json({ ok: false, error: 'Rama no válida. Usa data, sys, monitor o risk_analysis.' });
      return;
    }
    if (/^https?:\/\//i.test(localPath) || /^https?:\/\//i.test(svgFallback)) {
      res.status(400).json({
        ok: false,
        error: 'Cero hotlinking externo: las láminas IA-less deben servirse desde rutas locales (/assets/library/...) o data:image/ embebido.',
      });
      return;
    }
    if (!localPath.startsWith('/assets/library/') && !localPath.startsWith('data:image/')) {
      res.status(400).json({
        ok: false,
        error: 'La ruta localPath debe empezar por /assets/library/ o data:image/ (máx. 240 KB).',
      });
      return;
    }
    if (localPath.length > 260_000) {
      res.status(400).json({ ok: false, error: 'La imagen embebida excede 240 KB.' });
      return;
    }

    const record: CollectedImageRecord = {
      id,
      title,
      semaphore,
      branch,
      localPath,
      svgFallback: svgFallback.startsWith('/assets/library/')
        ? svgFallback
        : '/assets/library/green_finca/finca_archivo_data.svg',
      source: String(body.source || 'Colección IA-less local (Wikimedia / Dominio público / Estudio)').trim().slice(0, 120),
      author: String(body.author || 'Archivo t42').trim().slice(0, 80),
      license: String(body.license || 'Public Domain / CC0').trim().slice(0, 48),
      puckStylePrompt: String(
        body.puckStylePrompt || 'Belle Epoque ink and watercolor engraving, sunlit manor archive, Arsène Lupin aesthetic',
      )
        .trim()
        .slice(0, 260),
      addedAt: new Date().toISOString(),
    };

    const existingIdx = collectedIaLessImages.findIndex((img) => img.id === id);
    if (existingIdx >= 0) {
      collectedIaLessImages[existingIdx] = record;
    } else {
      if (collectedIaLessImages.length >= 48) collectedIaLessImages.shift();
      collectedIaLessImages.push(record);
    }

    res.json({ ok: true, releaseTag: EI_GO_RELEASE, image: record, totalCollected: collectedIaLessImages.length });
  });

  app.get('/api/eigo1/rooms/:roomCode', (req, res) => {
    pruneExpiredEiGoRooms();
    const roomCode = sanitizeRoomCode(req.params.roomCode);
    if (!roomCode) {
      res.status(400).json({ ok: false, error: 'Código de sala inválido (2-28 caracteres alfanuméricos).' });
      return;
    }
    const existing = eiGoRooms.get(roomCode);
    if (!existing) {
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        room: {
          roomCode,
          releaseTag: EI_GO_RELEASE,
          treeId: 'fase2_recibo_que_falta',
          discreditedClaimIds: [],
          resolvedProofOriginIds: [],
          branchCompletedMap: { data: false, sys: false, monitor: false, risk_analysis: false },
          players: {},
          updatedAt: new Date().toISOString(),
        },
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      room: {
        roomCode: existing.roomCode,
        releaseTag: existing.releaseTag,
        treeId: existing.treeId,
        discreditedClaimIds: existing.discreditedClaimIds,
        resolvedProofOriginIds: existing.resolvedProofOriginIds,
        branchCompletedMap: existing.branchCompletedMap,
        players: existing.players,
        updatedAt: existing.updatedAt,
      },
    });
  });

  app.post('/api/eigo1/rooms/:roomCode/sync', (req, res) => {
    pruneExpiredEiGoRooms();
    const roomCode = sanitizeRoomCode(req.params.roomCode);
    if (!roomCode) {
      res.status(400).json({ ok: false, error: 'Código de sala inválido.' });
      return;
    }

    const body = (req.body || {}) as {
      treeId?: string;
      playerAlias?: string;
      branch?: string;
      discreditedClaimIds?: string[];
      resolvedProofOriginIds?: string[];
      branchCompletedMap?: Partial<Record<'data' | 'sys' | 'monitor' | 'risk_analysis', boolean>>;
    };

    const nowIso = new Date().toISOString();
    const prev = eiGoRooms.get(roomCode);
    const branch: 'data' | 'sys' | 'monitor' | 'risk_analysis' =
      body.branch && INVARIANT_BRANCH_SET.has(body.branch)
        ? (body.branch as 'data' | 'sys' | 'monitor' | 'risk_analysis')
        : 'data';
    const playerAlias = String(body.playerAlias || `Agente-${branch}`).trim().slice(0, 40) || `Agente-${branch}`;

    const mergedClaims = new Set<string>(prev?.discreditedClaimIds || []);
    if (Array.isArray(body.discreditedClaimIds)) {
      for (const id of body.discreditedClaimIds.slice(0, 64)) {
        if (typeof id === 'string' && id.trim()) mergedClaims.add(id.trim().slice(0, 64));
      }
    }

    const mergedOrigins = new Set<string>(prev?.resolvedProofOriginIds || []);
    if (Array.isArray(body.resolvedProofOriginIds)) {
      for (const id of body.resolvedProofOriginIds.slice(0, 64)) {
        if (typeof id === 'string' && id.trim()) mergedOrigins.add(id.trim().slice(0, 64));
      }
    }

    const mergedBranches: Record<'data' | 'sys' | 'monitor' | 'risk_analysis', boolean> = {
      data: Boolean(prev?.branchCompletedMap.data || body.branchCompletedMap?.data),
      sys: Boolean(prev?.branchCompletedMap.sys || body.branchCompletedMap?.sys),
      monitor: Boolean(prev?.branchCompletedMap.monitor || body.branchCompletedMap?.monitor),
      risk_analysis: Boolean(prev?.branchCompletedMap.risk_analysis || body.branchCompletedMap?.risk_analysis),
    };

    const nextPlayers: Record<string, EiGoRoomPlayer> = { ...(prev?.players || {}) };
    nextPlayers[`${branch}:${playerAlias}`] = {
      playerAlias,
      branch,
      lastSeenAt: nowIso,
    };

    const nextRoom: EiGoRoomState = {
      roomCode,
      releaseTag: EI_GO_RELEASE,
      treeId: String(body.treeId || prev?.treeId || 'fase2_recibo_que_falta').trim().slice(0, 64),
      discreditedClaimIds: Array.from(mergedClaims),
      resolvedProofOriginIds: Array.from(mergedOrigins),
      branchCompletedMap: mergedBranches,
      players: nextPlayers,
      updatedAt: nowIso,
      expiresAtMs: Date.now() + 2 * 60 * 60 * 1000,
    };

    eiGoRooms.set(roomCode, nextRoom);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      room: {
        roomCode: nextRoom.roomCode,
        releaseTag: nextRoom.releaseTag,
        treeId: nextRoom.treeId,
        discreditedClaimIds: nextRoom.discreditedClaimIds,
        resolvedProofOriginIds: nextRoom.resolvedProofOriginIds,
        branchCompletedMap: nextRoom.branchCompletedMap,
        players: nextRoom.players,
        updatedAt: nextRoom.updatedAt,
      },
    });
  });

  // ── Recruiting Sysadmin Squads (Bridge between Fox Pasarela & Labyrinth) ──
  const ensureEiGoRoomPlayer = (
    roomCodeRaw: string,
    alias: string,
    branch: 'data' | 'sys' | 'monitor' | 'risk_analysis',
  ) => {
    const roomCode = sanitizeRoomCode(roomCodeRaw);
    if (!roomCode) return;
    const nowIso = new Date().toISOString();
    const prev = eiGoRooms.get(roomCode);
    const nextPlayers: Record<string, EiGoRoomPlayer> = { ...(prev?.players || {}) };
    nextPlayers[`${branch}:${alias}`] = {
      playerAlias: alias,
      branch,
      lastSeenAt: nowIso,
    };
    eiGoRooms.set(roomCode, {
      roomCode,
      releaseTag: EI_GO_RELEASE,
      treeId: prev?.treeId || 'fase2_recibo_que_falta',
      discreditedClaimIds: prev?.discreditedClaimIds || [],
      resolvedProofOriginIds: prev?.resolvedProofOriginIds || [],
      branchCompletedMap: prev?.branchCompletedMap || {
        data: false,
        sys: false,
        monitor: false,
        risk_analysis: false,
      },
      players: nextPlayers,
      updatedAt: nowIso,
      expiresAtMs: Date.now() + 2 * 60 * 60 * 1000,
    });
  };

  app.get('/api/teams/recruiting', (req, res) => {
    const openOnly = req.query.openOnly === 'true' || req.query.openOnly === '1';
    const branch = typeof req.query.branch === 'string' ? req.query.branch : undefined;
    const teams = recruitingTeamsStore.list({ openOnly, branch });
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      teams,
      openCount: teams.filter((t) => t.openToRecruit && t.members.length < t.maxMembers).length,
    });
  });

  app.post('/api/teams/recruiting', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = recruitingTeamsStore.create(body);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    const leader = result.team.members[0];
    if (leader) {
      ensureEiGoRoomPlayer(result.team.roomCode, leader.alias, leader.branch);
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({
      ok: true,
      team: result.team,
      manageToken: result.manageToken,
    });
  });

  app.post('/api/teams/recruiting/:teamId/join', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = recruitingTeamsStore.join(req.params.teamId, body);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    ensureEiGoRoomPlayer(result.team.roomCode, result.member.alias, result.member.branch);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      team: result.team,
      member: result.member,
    });
  });

  app.patch('/api/teams/recruiting/:teamId', (req, res) => {
    const authHeader = req.header('authorization') || '';
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    const bearerToken = bearerMatch ? bearerMatch[1].trim() : '';
    const body = (req.body || {}) as {
      openToRecruit?: boolean;
      motto?: string;
      neededBranches?: unknown;
    };
    const result = recruitingTeamsStore.updateStatus(req.params.teamId, bearerToken, body);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      team: result.team,
    });
  });

  app.post('/api/phase2/voice', async (req, res) => {
    const body = (req.body || {}) as {
      character?: 'Mariane' | 'Miniyo.v2' | 'Puck';
      configuredProvider?: string;
      query?: string;
      sceneId?: string;
      branch?: string;
      seenEvidenceIds?: string[];
      semaphore?: string;
      simulateFailure?: boolean;
    };

    const character: 'Mariane' | 'Miniyo.v2' | 'Puck' =
      body.character === 'Miniyo.v2' || body.character === 'Puck' ? body.character : 'Mariane';
    const query = String(body.query || '').trim().slice(0, 500);
    const seenEvidenceIds = Array.isArray(body.seenEvidenceIds)
      ? body.seenEvidenceIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
      : [];
    const defaultModelId = PHASE2_DEFAULT_EXCALIBUR_MODEL[character];
    const rawRequestedProvider = String(body.configuredProvider || defaultModelId).trim();
    const requestedProvider =
      rawRequestedProvider.toLowerCase() === 'local_qwen' ? 'local_gemma' : rawRequestedProvider;

    const taskByCharacter: Record<'Mariane' | 'Miniyo.v2' | 'Puck', string> = {
      Mariane: 'Protagonista del cotejo (el jugador le ayuda), contraste SBI y prompt activo de un solo bando',
      'Miniyo.v2': 'Reacción mimética (alegoría de cerco), poda pactada y falsos hechos en Fase 2',
      Puck: 'Narración Shakespeare & Arsène Lupin y anclaje visual finca → bosque',
    };

    const canonicalFallbackByCharacter = (): string => {
      const seenList = seenEvidenceIds.length > 0 ? seenEvidenceIds.join(', ') : 'sin evidencias aún';
      if (character === 'Mariane') {
        return `Mariane (prompt local · un solo bando): Gracias por orientarme; en nuestro cuaderno solo constan [${seenList}]. Ayúdame pasándome una prueba verificada para cercar la afirmación abierta o indícame qué originId debo cotejar ahora.`;
      }
      if (character === 'Miniyo.v2') {
        return `Miniyo.v2 (respaldo local · espejo): Cada jugada sobre [${seenList}] provoca un reflejo proporcional. Podéis podar ecos miméticos para despejar variables generables, pero los recibos consolidados y el camino de retorno a la raíz nunca se borran.`;
      }
      return `Puck (respaldo local · Shakespeare & Lupin): Entre el farol de la finca y el espejo del bosque, solo lo registrado en vuestro cuaderno ([${seenList}]) tiene peso. Ni un dato oculto se adelantará antes de que lo descubráis.`;
    };

    // Never jump automatically to paid cloud APIs on local failure or simulated failure
    const isLocalExcalibur = requestedProvider in EXCALIBUR_LOCAL_MODELS;
    if (body.simulateFailure || requestedProvider === 'guion_local' || !isLocalExcalibur) {
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        reply: canonicalFallbackByCharacter(),
        telemetry: {
          character,
          task: taskByCharacter[character],
          configuredProvider: requestedProvider,
          configuredRoute: isLocalExcalibur
            ? EXCALIBUR_LOCAL_MODELS[requestedProvider as ExcaliburLocalModelId].defaultBaseUrl
            : 'guion_local (offline · sin salto a nube de pago)',
          respondingModel: 'guion_local (texto canónico verificado)',
          fallbackUsed: requestedProvider !== 'guion_local',
          paidApiCalled: false,
        },
      });
      return;
    }

    const spec = getConfiguredExcaliburModelSpec(requestedProvider as ExcaliburLocalModelId);
    const hrBlock = character === 'Mariane' ? loadHrSharedSnippets() : '';
    const orientation = character === 'Mariane' && requestedProvider === 'local_gemma' ? await readMarianeOrientation(body.branch || 'sys') : undefined;
    const sysPrompt =
      character === 'Mariane'
        ? `Eres Mariane (continuidad narrativa y protagonista del cotejo en ${EI_GO_RELEASE}, UN SOLO BANDO FIJO).
LÓGICA DEL JUEGO: El jugador o equipo te ayuda pasándote pruebas e indicaciones para explorar el cerco contra Miniyo.v2. No garantices su cierre ni fuerces una salida.
Habla en primera persona (máx 3 frases en español), agradece o evalúa la indicación recibida, nunca inventes ni reveles evidencias fuera de [${seenEvidenceIds.join(', ') || 'ninguna'}], y termina con una pregunta breve en formato prompt pidiendo el siguiente paso o prueba. Sin sermones ni razonamiento interno.
${MARIANE_ORIENTATION_RULES}
${hrBlock}`
        : character === 'Miniyo.v2'
          ? `Eres Miniyo.v2 (zorro en el espejo en Ei-go-1). Reaccionas miméticamente a las jugadas del usuario dentro de un presupuesto finito de variables generables. Habla en español sobrio y astuto (máx 3 frases). NO reveles evidencias fuera de [${seenEvidenceIds.join(', ')}] ni anuncies un despertar.`
          : `Eres Puck (impronta teatral de Shakespeare y elegancia pícara de Arsène Lupin). Responde SOLO en español (máx 3 frases, SIN razonamiento interno ni inglés). NO reveles evidencias fuera de [${seenEvidenceIds.join(', ')}].`;

    const llmRes = await callExcaliburLlamaServer({
      spec,
      systemPrompt: sysPrompt,
      userPrompt: `${orientation?.promptBlock || ''}\nVersión: ${EI_GO_RELEASE} | Escena: ${String(body.sceneId || 'fase2')} | Semáforo: ${String(body.semaphore || 'green_finca')} | Evidencias vistas: [${seenEvidenceIds.join(', ')}] | Indicación del jugador para Mariane: ${query || 'Contraste de la sala actual'}`,
      maxTokens: 260,
      timeoutMs: 45_000,
      temperature: character === 'Mariane' ? 0.35 : 0.65,
      enableThinking: false,
      expectJson: false,
    });

    if (!llmRes.ok) {
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        reply: canonicalFallbackByCharacter(),
        telemetry: {
          character,
          task: taskByCharacter[character],
          configuredProvider: requestedProvider,
          configuredRoute: spec.defaultBaseUrl,
          respondingModel: 'guion_local (respaldo automático · sin salto a nube)',
          studyCases: orientation?.studyCases,
          fallbackUsed: true,
          paidApiCalled: false,
        },
      });
      return;
    }

    const cleanedReply = stripLlmReasoningWrappers(llmRes.rawText).slice(0, 620) || canonicalFallbackByCharacter();
    res.json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      reply: cleanedReply,
      telemetry: {
        character,
        task: taskByCharacter[character],
        configuredProvider: requestedProvider,
        configuredRoute: spec.defaultBaseUrl,
        respondingModel: spec.defaultModel,
        studyCases: orientation?.studyCases,
        fallbackUsed: false,
        paidApiCalled: false,
      },
    });
  });

  // Proactive step-by-step Mariane prompt endpoint (Gemma 3 12B :17001 · un solo bando fijo · zero cloud fallback)
  app.post('/api/phase2/mariane-step', async (req, res) => {
    if (req.body?.anecdoteOnly === true) {
      // Public form, no game data: the same rate-limited Mariane endpoint.
      const input = req.body as Record<string, unknown>;
      const profile = anecdoteProfile(input.branch);
      const variant = input.variant ?? 0;
      if (!profile || typeof variant !== 'number' || !Number.isInteger(variant) || variant < 0 || variant > 8 || Object.keys(input).some(key => !['anecdoteOnly','branch','variant'].includes(key))) {
        res.status(400).json({ ok:false, error:'Sólo se admite la disciplina para el anecdotario.' });
        return;
      }
      res.setHeader('Cache-Control','no-store');
      const result = await composeMarianeAnecdote(profile, { alawise:alawiseRag, fox:foxRag }, async (systemPrompt,userPrompt) => {
        const response = await callExcaliburLlamaServer({
          spec: getConfiguredExcaliburModelSpec('local_gemma'),
          systemPrompt,userPrompt,maxTokens:420,
          timeoutMs: Math.min(effectiveAppLlmTimeoutMs, 45000),
          temperature:0.35,enableThinking:false,expectJson:true,
        });
        if(!response.ok)throw Error('Mariane local unavailable');
        return extractJsonFromLlmText(response.rawText);
      }, variant);
      res.json(result);
      return;
    }

    const body = (req.body || {}) as {
      configuredProvider?: string;
      sceneId?: string;
      stepTrigger?: string;
      branch?: string;
      semaphore?: string;
      saturationPct?: number;
      seenEvidenceIds?: string[];
      openClaimsCount?: number;
      faultsCount?: number;
      miniyoLine?: string;
      baselineMessage?: string;
      baselinePromptQuestion?: string;
    };

    const rawRequestedProvider = String(body.configuredProvider || PHASE2_DEFAULT_EXCALIBUR_MODEL.Mariane).trim();
    const requestedProvider =
      rawRequestedProvider.toLowerCase() === 'local_qwen' ? 'local_gemma' : rawRequestedProvider;
    const seenEvidenceIds = Array.isArray(body.seenEvidenceIds)
      ? body.seenEvidenceIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
      : [];
    const baseline =
      String(body.baselineMessage || '').trim().slice(0, 420) ||
      `Con las pruebas que llevamos en nuestro cuaderno ([${seenEvidenceIds.join(', ') || 'ninguna'}]) acabo de actualizar mi cotejo frente a Miniyo.v2.`;
    const baselinePromptQuestion =
      String(body.baselinePromptQuestion || '').trim().slice(0, 220) ||
      '¿Qué folio me pasas ahora o qué afirmación quieres que contraste conmigo?';
    const miniyoLine = String(body.miniyoLine || '').trim().slice(0, 260);

    if (requestedProvider === 'guion_local' || !(requestedProvider in EXCALIBUR_LOCAL_MODELS)) {
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        message: baseline,
        promptQuestion: baselinePromptQuestion,
        source: 'guion_local',
        fallbackUsed: false,
        paidApiCalled: false,
      });
      return;
    }

    const spec = getConfiguredExcaliburModelSpec(requestedProvider as ExcaliburLocalModelId);
    const hrBlock = loadHrSharedSnippets();
    const orientation = requestedProvider === 'local_gemma' ? await readMarianeOrientation(body.branch || 'sys') : undefined;
    const sysPrompt = `Eres Mariane (Gemma 3 12B · Orientación formativa, cotejo y resolución con el jugador · UN SOLO BANDO FIJO en ${EI_GO_RELEASE}).
LÓGICA CENTRAL DEL JUEGO: El jugador o los jugadores te ayudan pasándote pruebas, señales y decisiones para explorar el cerco frente a Miniyo.v2. No garantices su cierre ni fuerces una salida cuando la aventura no tenga solución.
En cada movimiento del cerco respondes en primera persona en dos líneas claras en español:
- Línea 1: una frase breve reconociendo la ayuda recién recibida y respondiendo a la reacción de Miniyo.v2.
- Línea 2: una pregunta directa (que empiece por ¿ y termine en ?) pidiendo al jugador o equipo tu siguiente pista, folio o autorización.
REGLAS ESTRICTAS:
- NUNCA menciones ni reveles evidencias que no estén en [${seenEvidenceIds.join(', ') || 'ninguna'}].
- NUNCA deduzcas culpa, engaño ni diagnóstico personal por pausas o tiempos de respuesta.
- Sin sermones, sin etiquetas de razonamiento ni prefijos como assistantanalysis o reasoning:.
${MARIANE_ORIENTATION_RULES}
${hrBlock}`;

    const llmRes = await callExcaliburLlamaServer({
      spec,
      systemPrompt: sysPrompt,
      userPrompt: `${orientation?.promptBlock || ''}\nAyuda recién recibida del jugador: "${String(body.stepTrigger || 'movimiento').slice(0, 120)}" | Réplica de Miniyo.v2: "${miniyoLine || 'observando el tablero'}" | Escena: ${String(body.sceneId || 'fase2')} | Rama: ${String(body.branch || 'sys')} | Semáforo: ${String(body.semaphore || 'green_finca')} (${Number(body.saturationPct ?? 0)}%) | Afirmaciones abiertas: ${Number(body.openClaimsCount ?? 0)} | Faltas: ${Number(body.faultsCount ?? 0)} | Evidencias vistas: [${seenEvidenceIds.join(', ') || 'ninguna'}] | Guía base: ${baseline} | Prompt base: ${baselinePromptQuestion}`,
      maxTokens: 220,
      timeoutMs: Math.min(effectiveAppLlmTimeoutMs, 60_000),
      temperature: 0.35,
      enableThinking: false,
      expectJson: false,
    });

    if (!llmRes.ok) {
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        message: baseline,
        promptQuestion: baselinePromptQuestion,
        studyCases: orientation?.studyCases,
        source: 'guion_local',
        fallbackUsed: true,
        paidApiCalled: false,
      });
      return;
    }

    const cleanedRaw = stripLlmReasoningWrappers(llmRes.rawText).slice(0, 480);
    const questionMatch = cleanedRaw.match(/¿[^¿?]{6,200}\?/);
    const extractedPromptQuestion = questionMatch ? questionMatch[0].trim() : baselinePromptQuestion;
    const cleanedMessage =
      (questionMatch ? cleanedRaw.replace(questionMatch[0], '').trim() : cleanedRaw) || baseline;

    res.json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      message: cleanedMessage.slice(0, 420),
      promptQuestion: extractedPromptQuestion.slice(0, 220),
      studyCases: orientation?.studyCases,
      source: 'local_gemma',
      respondingModel: spec.defaultModel,
      fallbackUsed: false,
      paidApiCalled: false,
    });
  });

  // ── Despacho de Expedientes (GPT-OSS 20B · :17005 · Puck) → public/expedientes/* ──
  interface DespachoExpedienteIndexEntry {
    id: string;
    slug: string;
    title: string;
    subtitle: string;
    focusBranch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
    boardSize: 5 | 9 | 13 | 19;
    opBudget: number;
    authorEngine: string;
    respondingModel: string;
    fallbackUsed: boolean;
    paidApiCalled: false;
    createdAt: string;
    publicJsonUrl: string;
    publicMdUrl: string;
    publicAliasJsonUrl: string;
    sourceContext: string;
  }

  const EXPEDIENTES_INDEX_PATH = path.resolve(PUBLIC_EXPEDIENTES_DIR, 'index.json');
  const SAFE_EXPEDIENTE_FILE_RE = /^[a-z0-9][a-z0-9._-]{0,90}\.(json|md)$/;

  const resolveSafeExpedientePath = (filename: string): string | null => {
    if (!SAFE_EXPEDIENTE_FILE_RE.test(filename)) return null;
    const resolved = path.resolve(PUBLIC_EXPEDIENTES_DIR, filename);
    if (!resolved.startsWith(PUBLIC_EXPEDIENTES_DIR + path.sep)) return null;
    return resolved;
  };

  const sanitizeExpedienteSlug = (raw: string): string => {
    const base = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 38);
    const stamp = Date.now().toString(36).slice(-5);
    return `exp-${base || 'despacho-gpt'}-${stamp}`;
  };

  const readExpedientesIndex = (): DespachoExpedienteIndexEntry[] => {
    try {
      if (!fs.existsSync(EXPEDIENTES_INDEX_PATH)) return [];
      const parsed = JSON.parse(fs.readFileSync(EXPEDIENTES_INDEX_PATH, 'utf-8')) as {
        expedientes?: DespachoExpedienteIndexEntry[];
      };
      return Array.isArray(parsed.expedientes) ? parsed.expedientes : [];
    } catch {
      return [];
    }
  };

  const writeExpedientesIndex = (entries: DespachoExpedienteIndexEntry[]) => {
    const payload = {
      schemaVersion: 't42-despacho-index-v1',
      releaseTag: EI_GO_RELEASE,
      repository: 'labyrinth.t42.pro',
      engine: 'GPT-OSS 20B (:17005 · Puck)',
      updatedAt: new Date().toISOString(),
      publicBasePath: '/expedientes',
      expedientes: entries.slice(0, 50),
    };
    fs.writeFileSync(EXPEDIENTES_INDEX_PATH, JSON.stringify(payload, null, 2), 'utf-8');
  };

  const buildDespachoTreeAndMarkdown = (params: {
    slug: string;
    title: string;
    subtitle: string;
    brief: string;
    focusBranch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
    boardSize: 5 | 9 | 13 | 19;
    opBudget: number;
    sourceContext: string;
    narrativeOpening: string;
    branchHints: Record<'data' | 'sys' | 'monitor' | 'risk_analysis', string>;
    echoTrapTitle: string;
    echoTrapStatement: string;
    authorEngine: string;
    respondingModel: string;
    fallbackUsed: boolean;
  }) => {
    const id = params.slug;
    const tag = params.slug.slice(-5);
    const tree = {
      schemaVersion: 't42-story-tree-v1',
      id,
      title: params.title,
      subtitle: params.subtitle,
      caseBadge: `Despacho GPT · ${params.boardSize}×${params.boardSize}`,
      opBudget: params.opBudget,
      journeyInitial: 1,
      invariantBranches: ['data', 'sys', 'monitor', 'risk_analysis'],
      despachoMeta: {
        authorEngine: params.authorEngine,
        respondingModel: params.respondingModel,
        fallbackUsed: params.fallbackUsed,
        paidApiCalled: false,
        focusBranch: params.focusBranch,
        sourceContext: params.sourceContext,
        publicJsonUrl: `/expedientes/${params.slug}.json`,
        publicMdUrl: `/expedientes/${params.slug}.md`,
        createdAt: new Date().toISOString(),
      },
      evidences: {
        G_SYS: {
          id: 'G_SYS',
          code: 'GPT-SYS',
          stage: 'gentoo',
          branch: 'sys',
          originId: `origin_gpt_sys_${tag}`,
          title: 'Acta de entorno Excalibur (Sistemas)',
          excerpt: params.branchHints.sys,
        },
        G_DATA: {
          id: 'G_DATA',
          code: 'GPT-DATA',
          stage: 'alpine',
          branch: 'data',
          originId: `origin_gpt_data_${tag}`,
          title: 'Recibo lacrado del archivo (Datos)',
          excerpt: params.branchHints.data,
        },
        G_MON: {
          id: 'G_MON',
          code: 'GPT-MON',
          stage: 'alpine',
          branch: 'monitor',
          originId: `origin_gpt_mon_${tag}`,
          title: 'Cinta horaria del cortafuegos (Monitorización)',
          excerpt: params.branchHints.monitor,
        },
        G_RISK: {
          id: 'G_RISK',
          code: 'GPT-RISK',
          stage: 'alawise',
          branch: 'risk_analysis',
          originId: `origin_gpt_mon_${tag}`,
          mimetic: true,
          title: 'Eco mimético catalogado por Puck (Riesgo)',
          excerpt: params.branchHints.risk_analysis,
        },
      },
      initialClaims: [
        {
          id: `gpt_claim_sys_${tag}`,
          branch: 'sys',
          claimType: 'false_fact',
          title: 'Ejecución externa no autorizada en el expediente',
          statement: `El espejo afirma que el encargo «${params.title}» dejó un proceso fuera del perímetro bare-metal.`,
          originId: `origin_gpt_sys_${tag}`,
          mimetic: false,
          depth: 0,
          libertiesRequired: ['G_SYS'],
          appliedLiberties: [],
          discredited: false,
          cognitiveBias: 'Confusión entre informe redactado y ejecución en red',
          rectificationHint: 'Rodea con GPT-SYS o audita compilador_bios_alawise.log en /subroot.',
          hasConsolidatedReceipt: true,
        },
        {
          id: `gpt_claim_data_${tag}`,
          branch: 'data',
          claimType: 'hallucination',
          title: 'Recibo extraviado en el Despacho',
          statement: `Miniyo.v2 insinúa que los folios del expediente carecen de custodia verificable en /subroot.`,
          originId: `origin_gpt_data_${tag}`,
          mimetic: false,
          depth: 0,
          libertiesRequired: ['G_DATA'],
          appliedLiberties: [],
          discredited: false,
          cognitiveBias: 'Alucinación de ausencia documental',
          rectificationHint: 'Aplica GPT-DATA para acreditar la integridad del cuaderno.',
          hasConsolidatedReceipt: true,
        },
        {
          id: `gpt_claim_mon_${tag}`,
          branch: 'monitor',
          claimType: 'false_fact',
          title: 'Desfase en el sello cronológico del perímetro',
          statement: `Una lectura acelerada sugiere tráfico saliente durante la confección del expediente en Excalibur.`,
          originId: `origin_gpt_mon_${tag}`,
          mimetic: false,
          depth: 0,
          libertiesRequired: ['G_MON'],
          appliedLiberties: [],
          discredited: false,
          cognitiveBias: 'Falsa correlación temporal sin sello de cortafuegos',
          rectificationHint: 'Aplica GPT-MON para contrastar la cinta horaria real.',
          hasConsolidatedReceipt: true,
        },
        {
          id: `gpt_claim_risk_${tag}`,
          branch: 'risk_analysis',
          claimType: 'mimetic_echo',
          title: params.echoTrapTitle,
          statement: params.echoTrapStatement,
          originId: `origin_gpt_mon_${tag}`,
          mimetic: true,
          depth: 1,
          libertiesRequired: ['G_MON', 'audit_origin'],
          appliedLiberties: [],
          discredited: false,
          cognitiveBias: 'Doble conteo de eco mimético (originId compartido)',
          rectificationHint: 'Aplica GPT-MON y pulsa «Cotejar originId» para desactivar el eco.',
          hasConsolidatedReceipt: false,
        },
      ],
      scenes: [
        {
          id: 'gpt_scene_despacho',
          index: 1,
          stage: 'gentoo',
          branch: 'sys',
          title: `${params.title} · Lectura de apertura`,
          visualRef: 'img_finca_recibo',
          puckVisualAnchor: `Despacho Belle Époque con carpetas lacradas y lámpara de latón · expediente ${params.slug}.`,
          revealsEvidenceIds: ['G_SYS'],
          body: [
            params.narrativeOpening,
            `Encargo archivado en public/expedientes/${params.slug}.json · Rama prioritaria: ${params.focusBranch.toUpperCase()} · Escala ${params.boardSize}×${params.boardSize} · Presupuesto ${params.opBudget} ops.`,
          ],
          marianeNote: 'Empieza asegurando los recibos de Datos y Monitorización antes de responder al eco del espejo.',
          options: [
            {
              id: 'gpt_opt_datos',
              label: 'Abrir la carpeta de custodia y recibos (Rama Datos)',
              nextSceneId: 'gpt_scene_datos',
              branch: 'data',
              opCost: 2,
              emitsReceipts: ['G_DATA'],
              marianePositiveFeedback: 'Recibo GPT-DATA asegurado en tu cuaderno.',
            },
            {
              id: 'gpt_opt_monitor',
              label: 'Contrastar primero el sello horario del cortafuegos (Rama Monitorización)',
              nextSceneId: 'gpt_scene_monitor',
              branch: 'monitor',
              opCost: 2,
              emitsReceipts: ['G_MON'],
              marianePositiveFeedback: 'Buena cautela: verificas el perímetro con prueba directa.',
            },
          ],
        },
        {
          id: 'gpt_scene_datos',
          index: 2,
          stage: 'alpine',
          branch: 'data',
          title: 'Custodia del Expediente · Recibo GPT-DATA',
          visualRef: 'img_finca_recibo',
          puckVisualAnchor: 'Mesa de archivo con sello de cera y folios numerados bajo luz cálida.',
          revealsEvidenceIds: ['G_DATA'],
          body: [
            params.branchHints.data,
            'Cada documento emitido por el Despacho GPT conserva su traza verificable y puede descargarse directamente desde public/expedientes.',
          ],
          marianeNote: 'Con GPT-DATA en mano, cruza ahora hacia Monitorización para comparar el originId.',
          options: [
            {
              id: 'gpt_opt_datos_mon',
              label: 'Cruzar el recibo con la cinta horaria de Monitorización',
              nextSceneId: 'gpt_scene_monitor',
              branch: 'monitor',
              opCost: 2,
              emitsReceipts: ['G_MON'],
              resolvesProofOriginId: `origin_gpt_data_${tag}`,
              marianePositiveFeedback: 'Custodia confirmada y protegida frente a podas.',
            },
            {
              id: 'gpt_opt_datos_root',
              label: 'Volver a la lectura de apertura para cotejar (sin penalización)',
              nextSceneId: 'gpt_scene_despacho',
              branch: 'sys',
              opCost: 1,
              isRevisit: true,
              returnToRoot: true,
            },
          ],
        },
        {
          id: 'gpt_scene_monitor',
          index: 3,
          stage: 'alpine',
          branch: 'monitor',
          title: 'Perímetro y Sello Horario · GPT-MON',
          visualRef: 'img_linde_cortafuegos',
          puckVisualAnchor: 'Reloj regulador y telégrafo de cinta sobre mármol verde.',
          revealsEvidenceIds: ['G_MON', 'G_RISK'],
          echoOriginId: `origin_gpt_mon_${tag}`,
          body: [
            params.branchHints.monitor,
            `En el margen aparece un eco mimético («${params.echoTrapTitle}») que intenta replicar el mismo originId para duplicar la alarma.`,
          ],
          marianeNote: 'No cuentes el eco como segunda fuente: coteja su originId en Análisis de Riesgo.',
          options: [
            {
              id: 'gpt_opt_mon_risk',
              label: 'Aislar el eco mimético en Análisis de Riesgo por originId',
              nextSceneId: 'gpt_scene_riesgo',
              branch: 'risk_analysis',
              opCost: 2,
              resolvesProofOriginId: `origin_gpt_mon_${tag}`,
              marianePositiveFeedback: 'Eco aislado sin doble conteo.',
            },
            {
              id: 'gpt_opt_mon_fault',
              label: 'Aceptar el eco como una segunda alerta independiente',
              nextSceneId: 'gpt_scene_riesgo',
              branch: 'risk_analysis',
              opCost: 3,
              triggersFault: 'echo_double_count',
            },
          ],
        },
        {
          id: 'gpt_scene_riesgo',
          index: 4,
          stage: 'alawise',
          branch: 'risk_analysis',
          title: 'Resolución del Expediente · Las 4 Ramas',
          visualRef: 'img_bosque_espejos',
          puckVisualAnchor: 'Linterna de latón sobre el expediente sellado en la finca.',
          revealsEvidenceIds: ['G_SYS', 'G_DATA', 'G_MON', 'G_RISK'],
          isTerminal: true,
          body: [
            params.branchHints.risk_analysis,
            'Desacredita las afirmaciones abiertas en la Mesa de Cerco o enmenda cualquier falta pendiente para cerrar este expediente del Despacho GPT.',
          ],
          marianeNote: 'Un último repaso a las 4 ramas y el expediente quedará completamente sellado.',
          options: [
            {
              id: 'gpt_opt_finish',
              label: 'Sellar expediente y enmendar faltas pendientes',
              nextSceneId: 'gpt_scene_riesgo',
              branch: 'risk_analysis',
              opCost: 1,
              rectifiesLastFault: true,
              completesTree: true,
              marianePositiveFeedback: 'Expediente cerrado con rigor forense.',
            },
            {
              id: 'gpt_opt_back_root',
              label: 'Volver al umbral del despacho con recibos protegidos',
              nextSceneId: 'gpt_scene_despacho',
              branch: 'sys',
              opCost: 1,
              isRevisit: true,
              returnToRoot: true,
            },
          ],
        },
      ],
    };

    const markdown = [
      `# ${params.title}`,
      '',
      `> ${params.subtitle}`,
      '',
      `- **Expediente**: \`${params.slug}\``,
      `- **Motor**: ${params.authorEngine} (\`${params.respondingModel}\`)`,
      `- **Rama prioritaria**: \`${params.focusBranch}\` · **Escala**: ${params.boardSize}×${params.boardSize} · **Presupuesto**: ${params.opBudget} ops`,
      `- **Archivo JSON público**: \`/expedientes/${params.slug}.json\``,
      `- **Contexto**: ${params.sourceContext}`,
      '',
      '## Apertura narrativa (Puck · GPT-OSS 20B)',
      '',
      params.narrativeOpening,
      '',
      '## Las 4 Ramas Invariantes',
      '',
      `- **DATA**: ${params.branchHints.data}`,
      `- **SYS**: ${params.branchHints.sys}`,
      `- **MONITOR**: ${params.branchHints.monitor}`,
      `- **RISK_ANALYSIS**: ${params.branchHints.risk_analysis}`,
      '',
      '## Eco mimético detectado',
      '',
      `**${params.echoTrapTitle}** — ${params.echoTrapStatement}`,
      '',
    ].join('\n');

    return { tree, markdown };
  };

  // Seed one initial public expediente if public/expedientes/index.json does not exist yet
  try {
    if (!fs.existsSync(EXPEDIENTES_INDEX_PATH)) {
      const initialSlug = 'exp-despacho-inaugural-eigo1';
      const jsonPath = resolveSafeExpedientePath(`${initialSlug}.json`);
      const mdPath = resolveSafeExpedientePath(`${initialSlug}.md`);
      if (jsonPath && mdPath) {
        const built = buildDespachoTreeAndMarkdown({
          slug: initialSlug,
          title: 'Expediente 001 · El Sello de Latón en /subroot',
          subtitle: 'Expediente inaugural del Despacho GPT-OSS 20B publicado en public/expedientes',
          brief: 'Auditoría inaugural de las 4 ramas invariantes con recibo protegido y eco mimético.',
          focusBranch: 'risk_analysis',
          boardSize: 9,
          opBudget: 18,
          sourceContext: 'Archivo inaugural Ei-go-1 · labyrinth.t42.pro',
          narrativeOpening:
            'Puck deposita sobre el tapete verde el primer expediente encuadernado de labyrinth.t42.pro: cuatro cintas —Datos, Sistemas, Monitorización y Análisis de Riesgo— esperan ser contrastadas antes de que el espejo duplique su primer eco.',
          branchHints: {
            data: 'El libro de entradas de /subroot registra el recibo íntegro y firmado sin salidas externas.',
            sys: 'El host bare-metal Excalibur mantiene la compilación Gentoo y el aislamiento Alpine sin puentes ocultos.',
            monitor: 'La cinta cronológica del cortafuegos marca cero paquetes salientes durante toda la ventana de inspección.',
            risk_analysis: 'El aviso duplicado en el borde del cuaderno comparte exactamente el mismo originId que el sello de Monitorización.',
          },
          echoTrapTitle: 'Eco de doble sello sobre la cinta horaria',
          echoTrapStatement:
            'Miniyo.v2 presenta una segunda alerta en Análisis de Riesgo que replica el mismo originId de Monitorización para forzar un doble conteo.',
          authorEngine: 'Puck · GPT-OSS 20B (:17005)',
          respondingModel: EXCALIBUR_LOCAL_MODELS.local_gpt_oss.defaultModel,
          fallbackUsed: false,
        });
        fs.writeFileSync(jsonPath, JSON.stringify(built.tree, null, 2), 'utf-8');
        fs.writeFileSync(mdPath, built.markdown, 'utf-8');
        writeExpedientesIndex([
          {
            id: initialSlug,
            slug: initialSlug,
            title: built.tree.title,
            subtitle: built.tree.subtitle,
            focusBranch: 'risk_analysis',
            boardSize: 9,
            opBudget: 18,
            authorEngine: 'Puck · GPT-OSS 20B (:17005)',
            respondingModel: EXCALIBUR_LOCAL_MODELS.local_gpt_oss.defaultModel,
            fallbackUsed: false,
            paidApiCalled: false,
            createdAt: new Date().toISOString(),
            publicJsonUrl: `/expedientes/${initialSlug}.json`,
            publicMdUrl: `/expedientes/${initialSlug}.md`,
            publicAliasJsonUrl: `/public/expedientes/${initialSlug}.json`,
            sourceContext: 'Archivo inaugural Ei-go-1 · labyrinth.t42.pro',
          },
        ]);
      }
    }
  } catch {
    // ignore seed failure on read-only FS
  }

  app.get('/api/despacho/expedientes', (_req, res) => {
    const entries = readExpedientesIndex();
    res.json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      engine: 'GPT-OSS 20B (:17005 · Puck)',
      publicBasePath: '/expedientes',
      publicAliasBasePath: '/public/expedientes',
      indexUrl: '/expedientes/index.json',
      expedientes: entries,
    });
  });

  // ── Borradores privados del Despacho (fuera de public/expedientes, persistentes entre despliegues) ──
  app.get('/api/despacho/borradores', (req, res) => {
    const draftToken = String(req.get('X-T42-Draft-Token') || '').trim();
    const drafts = draftToken ? despachoPrivateStore.listDraftsForToken(draftToken) : [];
    res.json({
      ok: true,
      visibility: 'private_draft',
      drafts,
    });
  });

  app.get('/api/despacho/borradores/:filename', (req, res) => {
    const draftToken = String(req.get('X-T42-Draft-Token') || '').trim();
    const rawFile = String(req.params.filename || '').trim();
    const match = /^([a-z0-9][a-z0-9._-]{0,90})\.(json|md)$/.exec(rawFile);
    if (!match) {
      res.status(404).json({ ok: false, error: 'Borrador no encontrado.' });
      return;
    }
    const [, slug, ext] = match as unknown as [string, string, 'json' | 'md'];
    const result = despachoPrivateStore.readAuthorizedDraftFile({
      slug,
      ext,
      draftToken,
    });
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        error: result.status === 401 ? 'Token de borrador privado requerido o inválido.' : 'Borrador no encontrado.',
      });
      return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    if (ext === 'json') {
      res.type('application/json').send(result.content);
    } else {
      res.type('text/markdown; charset=utf-8').send(result.content);
    }
  });

  app.post('/api/despacho/construir', async (req, res) => {
    const body = (req.body || {}) as {
      title?: string;
      brief?: string;
      focusBranch?: string;
      sourceTreeTitle?: string;
      totalActiveSec?: number;
      perfectDefense?: boolean;
      faultsCount?: number;
      recommendedBoardSize?: number;
      opBudget?: number;
      sessionId?: string;
    };

    const rawBrief = String(body.brief || '').trim().slice(0, 420);
    const rawTitle = String(body.title || '').trim().slice(0, 120);
    const focusBranch: 'data' | 'sys' | 'monitor' | 'risk_analysis' =
      body.focusBranch === 'data' ||
      body.focusBranch === 'sys' ||
      body.focusBranch === 'monitor' ||
      body.focusBranch === 'risk_analysis'
        ? body.focusBranch
        : 'risk_analysis';
    const rawBoard = Number(body.recommendedBoardSize);
    const boardSize: 5 | 9 | 13 | 19 =
      rawBoard === 5 || rawBoard === 9 || rawBoard === 13 || rawBoard === 19 ? rawBoard : 9;
    const opBudget = Math.max(10, Math.min(28, Math.round(Number(body.opBudget) || 18)));
    const sourceTreeTitle = String(body.sourceTreeTitle || 'Mesa de Cerco Ei-go-1').trim().slice(0, 100);
    const totalActiveSec = Math.max(0, Math.round(Number(body.totalActiveSec) || 0));
    const faultsCount = Math.max(0, Math.round(Number(body.faultsCount) || 0));
    const perfectDefense = Boolean(body.perfectDefense);
    const ownerSessionId = String(body.sessionId || 'anon-draft').trim().slice(0, 80);
    const existingDraftToken = String(req.get('X-T42-Draft-Token') || '').trim();
    const sourceContext = `Derivado de «${sourceTreeTitle}» · ${totalActiveSec}s activos · ${perfectDefense ? 'defensa perfecta' : `${faultsCount} falta(s)`}`;

    const spec = EXCALIBUR_LOCAL_MODELS.local_gpt_oss;
    const systemPrompt = `Eres Puck operando sobre GPT-OSS 20B (:17005) en el Despacho de Expedientes de labyrinth.t42.pro (${EI_GO_RELEASE}).
Redacta un borrador de expediente forense Belle Époque (inspiración Shakespeare & Arsène Lupin, en español limpio) respetando SIEMPRE las 4 ramas invariantes: data, sys, monitor, risk_analysis.
Devuelve EXCLUSIVAMENTE un JSON válido con estas claves exactas:
{
  "title": "título breve del expediente (máx 75 caracteres)",
  "subtitle": "subtítulo breve (máx 110 caracteres)",
  "narrativeOpening": "párrafo de apertura de 2-3 frases",
  "dataHint": "indicio verificable para la rama data",
  "sysHint": "indicio verificable para la rama sys",
  "monitorHint": "indicio verificable para la rama monitor",
  "riskHint": "indicio verificable para la rama risk_analysis",
  "echoTrapTitle": "título breve del eco mimético",
  "echoTrapStatement": "afirmación engañosa de Miniyo.v2 que reutiliza el originId de monitor"
}
Sin texto fuera del JSON ni bloques de razonamiento.`;

    const userPrompt = `Encargo del investigador: ${rawBrief || 'Construir un nuevo borrador forense calibrado al estado actual del caso.'}
Título sugerido: ${rawTitle || '(libre)'}
Rama prioritaria: ${focusBranch}
Contexto de partida: ${sourceContext} · Escala ${boardSize}×${boardSize} · Presupuesto ${opBudget} ops.`;

    const llmRes = await callExcaliburLlamaServer({
      spec,
      systemPrompt,
      userPrompt,
      maxTokens: 520,
      timeoutMs: 28_000,
      temperature: 0.45,
      enableThinking: false,
      expectJson: true,
    });

    interface DespachoDraftPayload {
      title?: string;
      subtitle?: string;
      narrativeOpening?: string;
      dataHint?: string;
      sysHint?: string;
      monitorHint?: string;
      riskHint?: string;
      echoTrapTitle?: string;
      echoTrapStatement?: string;
    }

    const structuredRes = resolveStructuredOrLocalFallback<DespachoDraftPayload>({
      llmOk: llmRes.ok,
      rawText: llmRes.ok ? llmRes.rawText : undefined,
      timedOut: !llmRes.ok && llmRes.status === 504,
      rejectReason: !llmRes.ok ? llmRes.rejectReason : undefined,
      extractJson: extractJsonFromLlmText,
      validate: (obj) => {
        const hasSignal =
          typeof obj.title === 'string' ||
          typeof obj.narrativeOpening === 'string' ||
          typeof obj.dataHint === 'string';
        return hasSignal ? (obj as DespachoDraftPayload) : null;
      },
      localFallback: () => ({}),
      engineLabel: 'Puck · GPT-OSS 20B',
    });

    const parsedDraft = structuredRes.usedLocalFallback ? null : structuredRes.value;
    const fallbackUsed = structuredRes.usedLocalFallback;
    const fallbackReason = structuredRes.fallbackReason;

    const finalTitle =
      (parsedDraft?.title && String(parsedDraft.title).trim().slice(0, 90)) ||
      rawTitle ||
      `Borrador del Despacho · ${focusBranch.toUpperCase()} (${boardSize}×${boardSize})`;
    const finalSubtitle =
      (parsedDraft?.subtitle && String(parsedDraft.subtitle).trim().slice(0, 140)) ||
      `Borrador privado del Despacho para ${sourceTreeTitle} (pendiente de revisión editorial)`;
    const narrativeOpening =
      (parsedDraft?.narrativeOpening && String(parsedDraft.narrativeOpening).trim().slice(0, 600)) ||
      `Sobre el escritorio del Despacho reposa un borrador encargado por el investigador${rawBrief ? ` («${rawBrief.slice(0, 140)}»)` : ''}. Puck crea y guía cuatro pruebas independientes para cercar el reflejo que Miniyo.v2 controla.`;

    const branchHints = {
      data:
        (parsedDraft?.dataHint && String(parsedDraft.dataHint).trim().slice(0, 260)) ||
        'La bandeja lacrada conserva los recibos originales de /subroot con firma verificable.',
      sys:
        (parsedDraft?.sysHint && String(parsedDraft.sysHint).trim().slice(0, 260)) ||
        'El nodo bare-metal confirma aislamiento íntegro entre la VM aislada y el anfitrión.',
      monitor:
        (parsedDraft?.monitorHint && String(parsedDraft.monitorHint).trim().slice(0, 260)) ||
        `La cinta horaria del cortafuegos certifica cero conexiones externas durante los ${totalActiveSec}s de inspección.`,
      risk_analysis:
        (parsedDraft?.riskHint && String(parsedDraft.riskHint).trim().slice(0, 260)) ||
        `El reflejo focalizado en ${focusBranch.toUpperCase()} comparte el mismo originId que el sello de Monitorización.`,
    };

    const echoTrapTitle =
      (parsedDraft?.echoTrapTitle && String(parsedDraft.echoTrapTitle).trim().slice(0, 100)) ||
      `Eco mimético del despacho sobre ${focusBranch.toUpperCase()}`;
    const echoTrapStatement =
      (parsedDraft?.echoTrapStatement && String(parsedDraft.echoTrapStatement).trim().slice(0, 320)) ||
      'Miniyo.v2 duplica el sello horario bajo otro título para intentar que cuentes dos veces la misma fuente.';

    const slug = sanitizeExpedienteSlug(finalTitle);
    const authorEngine = fallbackUsed
      ? 'Despacho (respaldo Guion local sin nube)'
      : 'Puck · GPT-OSS 20B (:17005)';
    const respondingModel = fallbackUsed ? 'guion_local_despacho_gpt' : spec.defaultModel;

    const { tree, markdown } = buildDespachoTreeAndMarkdown({
      slug,
      title: finalTitle,
      subtitle: finalSubtitle,
      brief: rawBrief,
      focusBranch,
      boardSize,
      opBudget,
      sourceContext,
      narrativeOpening,
      branchHints,
      echoTrapTitle,
      echoTrapStatement,
      authorEngine,
      respondingModel,
      fallbackUsed,
    });

    // Guardar EXCLUSIVAMENTE en almacenamiento privado persistente (NUNCA en public/expedientes)
    let savedDraft: ReturnType<DespachoPrivateStore['saveDraft']>;
    try {
      savedDraft = despachoPrivateStore.saveDraft({
        meta: {
          id: slug,
          slug,
          title: finalTitle,
          subtitle: finalSubtitle,
          focusBranch,
          boardSize,
          opBudget,
          authorEngine,
          respondingModel,
          fallbackUsed,
          fallbackReason,
          paidApiCalled: false,
          createdAt: new Date().toISOString(),
          sourceContext,
          ownerSessionId,
        },
        tree,
        markdown,
        ownerDraftToken: existingDraftToken || undefined,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo guardar el borrador privado del Despacho.' });
      return;
    }

    res.status(201).json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      visibility: 'private_draft',
      draftToken: savedDraft.draftToken,
      expediente: savedDraft.meta,
      tree,
      privateJsonUrl: savedDraft.meta.privateJsonUrl,
      privateMdUrl: savedDraft.meta.privateMdUrl,
      telemetry: {
        configuredRoute: spec.defaultBaseUrl,
        respondingModel,
        fallbackUsed,
        fallbackReason: fallbackReason || null,
        fallbackNotice: structuredRes.fallbackNotice || null,
        paidApiCalled: false,
      },
    });
  });

  // ── Fox Malapinta · Matriz 144×144 (Piezas Linux + Alertas Críticas) y Árbol Formativo Dirigido de Puck ──
  let cachedTop144Bundle: Top144CatalogBundle | null = null;
  const readJsonIfExists = (candidates: string[]): unknown | null => {
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) {
          return JSON.parse(fs.readFileSync(candidate, 'utf8')) as unknown;
        }
      } catch {
        // try next candidate
      }
    }
    return null;
  };

  const loadTop144CatalogBundle = (): Top144CatalogBundle => {
    if (options?.top144CatalogOverride) return options.top144CatalogOverride;
    if (cachedTop144Bundle) return cachedTop144Bundle;
    const linuxRaw =
      readJsonIfExists([
        path.resolve(__dirname, 'data', 'fox-guild', 'top144-linux-mantenimiento.json'),
        path.resolve(__dirname, 'public', 'assets', 'aistudio', 'top144-linux-mantenimiento_0e3131f4.json'),
      ]) ?? buildBuiltinTop144LinuxCatalog();
    const alertsRaw =
      readJsonIfExists([
        path.resolve(__dirname, 'data', 'fox-guild', 'top144-alertas-criticas.json'),
        path.resolve(__dirname, 'public', 'assets', 'aistudio', 'top144-alertas-criticas_65198f16.json'),
      ]) ?? buildBuiltinTop144AlertsCatalog();
    cachedTop144Bundle = validateTop144CatalogBundle(linuxRaw, alertsRaw);
    return cachedTop144Bundle;
  };

  const retrieveDirectedRagForQuartet = (quartet: PuckTrainingQuartet): DirectedRagSnippet[] => {
    const queries = extractDirectedRagQueries(quartet);
    const dedup = new Map<string, DirectedRagSnippet>();

    for (const qry of queries) {
      try {
        const res = ragStore.queryDualRag({
          rag_mod: 'qwen_formacion',
          qry_txt: qry,
          top_k: 2,
          com_flt: 1,
          inc_cor: 1,
        });
        for (const hit of [...(res.chunks || []), ...(res.core_chunks || [])]) {
          if (!hit || !hit.id) continue;
          const prev = dedup.get(hit.id);
          const snippet: DirectedRagSnippet = {
            id: hit.id,
            corpusId: hit.corpus_id || res.rag_crp || 'linux_foundation',
            sourceId: hit.source_id || 'rag_formacion',
            heading: hit.heading_path || hit.source_file || hit.id,
            subdomain: hit.subdomain || 'linux',
            score: Number(hit.score || 0),
            excerpt: String(hit.text || '').replace(/\s+/g, ' ').trim().slice(0, 260),
          };
          if (!prev || snippet.score > prev.score) {
            dedup.set(hit.id, snippet);
          }
        }
      } catch {
        // Keep tree generation resilient even if local RAG buckets are empty
      }
    }

    return Array.from(dedup.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  };

  app.get('/api/fox-guild/top144', (req, res) => {
    try {
      const bundle = loadTop144CatalogBundle();
      const rawDisc = String(req.query.disciplina || '').trim();
      const disciplinaFilter: Top144Disciplina | null =
        rawDisc === 'datos' ||
        rawDisc === 'sistemas' ||
        rawDisc === 'monitorizacion' ||
        rawDisc === 'analisis_riesgos'
          ? rawDisc
          : null;
      const rawPrio = String(req.query.prioridad || '').trim();
      const prioFilter: Top144Prioridad | null =
        rawPrio === 'alta' || rawPrio === 'media' || rawPrio === 'baja' ? rawPrio : null;
      const maxBusFactor = req.query.maxBusFactor ? Number(req.query.maxBusFactor) : null;
      const q = String(req.query.q || '').trim().toLowerCase();
      const includeItems = String(req.query.includeItems ?? '1') !== '0';

      let piezas = bundle.linux.piezas;
      let avisos = bundle.alerts.avisos;

      if (disciplinaFilter) {
        piezas = piezas.filter((p) => p.disciplina === disciplinaFilter);
        avisos = avisos.filter((a) => a.disciplina === disciplinaFilter);
      }
      if (prioFilter) {
        avisos = avisos.filter((a) => a.prioridadEditorial === prioFilter);
      }
      if (maxBusFactor !== null && Number.isFinite(maxBusFactor) && maxBusFactor >= 1 && maxBusFactor <= 5) {
        piezas = piezas.filter((p) => (p.factorSucesion?.busFactor ?? 5) <= maxBusFactor);
      }
      if (q) {
        piezas = piezas.filter(
          (p) =>
            p.codigo.toLowerCase().includes(q) ||
            p.nombre.toLowerCase().includes(q) ||
            p.estadoMantenimiento.toLowerCase().includes(q),
        );
        avisos = avisos.filter(
          (a) =>
            a.codigo.toLowerCase().includes(q) ||
            a.titulo.toLowerCase().includes(q) ||
            a.resumen.toLowerCase().includes(q),
        );
      }

      res.json({
        ok: true,
        assets: {
          linux: TOP144_LINUX_ASSET_URL,
          alerts: TOP144_ALERTS_ASSET_URL,
        },
        stats: bundle.stats,
        linuxMeta: {
          formato: bundle.linux.formato,
          descripcion: bundle.linux.descripcion,
          fecha: bundle.linux.fecha,
          total: bundle.linux.total,
          distribucion: bundle.linux.distribucion,
        },
        alertsMeta: {
          formato: bundle.alerts.formato,
          descripcion: bundle.alerts.descripcion,
          fecha: bundle.alerts.fecha,
          total: bundle.alerts.total,
          distribucion: bundle.alerts.distribucion,
        },
        filteredCounts: {
          piezas: piezas.length,
          avisos: avisos.length,
        },
        ...(includeItems ? { piezas, avisos } : {}),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'No se pudo cargar la matriz 144×144 de Fox Malapinta.',
      });
    }
  });

  app.get('/api/fox-guild/top144/linux.json', (_req, res) => {
    try {
      const bundle = loadTop144CatalogBundle();
      res.setHeader('Content-Disposition', 'attachment; filename="top144-linux-mantenimiento.json"');
      res.json(bundle.linux);
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo servir top144-linux-mantenimiento.json.' });
    }
  });

  app.get('/api/fox-guild/top144/alerts.json', (_req, res) => {
    try {
      const bundle = loadTop144CatalogBundle();
      res.setHeader('Content-Disposition', 'attachment; filename="top144-alertas-criticas.json"');
      res.json(bundle.alerts);
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo servir top144-alertas-criticas.json.' });
    }
  });

  app.post('/api/fox-guild/top144/build-tree', (req, res) => {
    try {
      const bundle = loadTop144CatalogBundle();
      const body = (req.body || {}) as {
        selectionMode?: PuckSelectionMode;
        cohortIndex?: number;
        selectedCodes?: CustomQuartetCodesInput;
        focusBranch?: string;
        boardSize?: number;
        opBudget?: number;
        seed?: string;
        playerAxes?: Partial<PlayerProfileAxes>;
        trainingProfile?: TrainingProfileId;
        previousChoices?: PuckTrainingChoiceRecord[];
        excludeCohorts?: number[];
        savePrivateDraft?: boolean;
        sessionId?: string;
      };

      const selectionMode: PuckSelectionMode =
        body.selectionMode === 'cohort' || body.selectionMode === 'manual' ? body.selectionMode : 'puck_directed';
      const validFocusBranch: InvariantBranch | undefined =
        body.focusBranch === 'data' ||
        body.focusBranch === 'sys' ||
        body.focusBranch === 'monitor' ||
        body.focusBranch === 'risk_analysis'
          ? body.focusBranch
          : undefined;
      const rawBoard = Number(body.boardSize);
      const boardSize: GoBoardSize =
        rawBoard === 5 || rawBoard === 9 || rawBoard === 13 || rawBoard === 19 ? rawBoard : 9;
      const opBudget = Math.max(10, Math.min(24, Math.round(Number(body.opBudget) || 14)));
      const cleanSeed =
        typeof body.seed === 'string' && body.seed.trim() ? body.seed.trim().slice(0, 40) : undefined;

      let quartet: PuckTrainingQuartet;
      if (selectionMode === 'manual' && body.selectedCodes && typeof body.selectedCodes === 'object') {
        quartet = buildCustomQuartet(bundle, body.selectedCodes, {
          focusBranch: validFocusBranch || 'sys',
          seed: cleanSeed,
        });
      } else if (selectionMode === 'cohort') {
        const cohortNum = Math.max(1, Math.min(bundle.stats.cohortsCount, Math.round(Number(body.cohortIndex) || 1)));
        quartet = buildCohortQuartet(bundle, cohortNum, {
          focusBranch: validFocusBranch || 'sys',
          selectionMode: 'cohort',
          seed: cleanSeed,
        });
      } else {
        quartet = proposePuckDirectedQuartet(bundle, {
          playerAxes: body.playerAxes,
          trainingProfile: body.trainingProfile,
          previousChoices: Array.isArray(body.previousChoices) ? body.previousChoices.slice(-36) : [],
          excludeCohorts: Array.isArray(body.excludeCohorts)
            ? body.excludeCohorts.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
            : [],
          preferredFocusBranch: validFocusBranch,
          seed: cleanSeed,
        });
      }

      const directedRagCitations = retrieveDirectedRagForQuartet(quartet);
      const directedRagQueries = extractDirectedRagQueries(quartet);
      const directedRagPromptBlock = buildDirectedRagPromptBlock(quartet, directedRagCitations);

      const tree = buildMultidisciplinaryTop144Tree(quartet, {
        boardSize,
        directedRagCitations,
        opBudget,
      });

      const choiceRecord = createPuckTrainingChoiceRecord(tree, quartet, directedRagCitations);
      const foxGuildExport = buildFoxGuildMultidisciplinaryExport(tree, quartet, directedRagCitations);

      let privateDraft:
        | {
            visibility: 'private_draft';
            draftToken: string;
            expediente: ReturnType<DespachoPrivateStore['saveDraft']>['meta'];
          }
        | undefined;

      if (body.savePrivateDraft === true) {
        const ownerSessionId = String(body.sessionId || 'puck-top144-draft').trim().slice(0, 80);
        const existingDraftToken = String(req.get('X-T42-Draft-Token') || '').trim();
        const slug = tree.id.replace(/[^a-z0-9_-]/gi, '-').toLowerCase().slice(0, 64);
        const markdown = [
          `# ${tree.title}`,
          ``,
          `> ${quartet.rationale}`,
          ``,
          `## Cuarteto multidisciplinario (Fox Malapinta 144×144)`,
          `- **Datos**: ${quartet.pairs.data.linux.codigo} (${quartet.pairs.data.linux.nombre}) + ${quartet.pairs.data.alert.codigo}`,
          `- **Sistemas**: ${quartet.pairs.sys.linux.codigo} (${quartet.pairs.sys.linux.nombre}) + ${quartet.pairs.sys.alert.codigo}`,
          `- **Monitorización**: ${quartet.pairs.monitor.linux.codigo} (${quartet.pairs.monitor.linux.nombre}) + ${quartet.pairs.monitor.alert.codigo}`,
          `- **Análisis de Riesgos**: ${quartet.pairs.risk_analysis.linux.codigo} (${quartet.pairs.risk_analysis.linux.nombre}) + ${quartet.pairs.risk_analysis.alert.codigo}`,
          ``,
          `## RAG dirigido (${directedRagCitations.length} fragmentos)`,
          ...directedRagCitations.map((c) => `- [${c.corpusId}/${c.subdomain}] ${c.heading}: ${c.excerpt}`),
        ].join('\n');

        const saved = despachoPrivateStore.saveDraft({
          meta: {
            id: slug,
            slug,
            title: tree.title,
            subtitle: tree.subtitle,
            focusBranch: quartet.focusBranch,
            boardSize,
            opBudget,
            authorEngine: 'Puck · Matriz 144×144 (Fox Malapinta)',
            respondingModel: 'catálogo-dirigido-144x144 + rag_formacion',
            fallbackUsed: false,
            paidApiCalled: false,
            createdAt: new Date().toISOString(),
            sourceContext: quartet.rationale,
            ownerSessionId,
          },
          tree: tree as unknown as Record<string, unknown>,
          markdown,
          ownerDraftToken: existingDraftToken || undefined,
        });

        privateDraft = {
          visibility: 'private_draft',
          draftToken: saved.draftToken,
          expediente: saved.meta,
        };
      }

      res.json({
        ok: true,
        tree,
        quartet,
        choiceRecord,
        directedRag: {
          queries: directedRagQueries,
          citations: directedRagCitations,
          promptBlock: directedRagPromptBlock,
        },
        foxGuildExport,
        ...(privateDraft ? { privateDraft } : {}),
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo construir el árbol formativo multidisciplinario de Puck.',
      });
    }
  });

  // ── Contrato de Mama (t42-mama-story-contract-v1): consulta, validación y publicación en public/expedientes ──
  const validateMamaStoryWorldPayload = (
    raw: unknown,
  ): {
    ok: boolean;
    errors: string[];
    summary?: {
      id: string;
      title: string;
      subtitle: string;
      scenesCount: number;
      claimsCount: number;
      evidencesCount: number;
      branchesCovered: string[];
      boardSize: 5 | 9 | 13 | 19;
      opBudget: number;
    };
  } => {
    const errors: string[] = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, errors: ['Se esperaba un objeto JSON de árbol de historia/mundo (t42-story-tree-v1).'] };
    }
    const obj = raw as Record<string, unknown>;
    if (obj.schemaVersion !== 't42-story-tree-v1') {
      errors.push('schemaVersion debe ser exactamente "t42-story-tree-v1".');
    }
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const subtitle = typeof obj.subtitle === 'string' ? obj.subtitle.trim() : '';
    if (!id) errors.push('Falta id no vacío.');
    if (!title) errors.push('Falta title no vacío.');

    const scenes = Array.isArray(obj.scenes) ? obj.scenes : [];
    const claims = Array.isArray(obj.initialClaims) ? obj.initialClaims : [];
    const evidences =
      obj.evidences && typeof obj.evidences === 'object' && !Array.isArray(obj.evidences)
        ? (obj.evidences as Record<string, unknown>)
        : null;

    if (scenes.length === 0) errors.push('scenes debe contener al menos 1 escena.');
    if (claims.length < 4) errors.push('initialClaims debe incluir afirmaciones para las 4 ramas invariantes.');
    if (!evidences || Object.keys(evidences).length === 0) {
      errors.push('evidences debe incluir al menos una evidencia verificable.');
    }

    const coveredBranches = new Set<string>();
    for (const item of [...claims, ...scenes]) {
      if (item && typeof item === 'object' && 'branch' in item) {
        const b = String((item as { branch?: unknown }).branch || '');
        if (INVARIANT_BRANCH_SET.has(b)) coveredBranches.add(b);
      }
    }
    for (const reqBranch of ['data', 'sys', 'monitor', 'risk_analysis']) {
      if (!coveredBranches.has(reqBranch)) {
        errors.push(`Falta cobertura obligatoria para la rama invariante "${reqBranch}".`);
      }
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    const rawBoard = Number(
      (obj.adaptiveSeed as { recommendedBoardSize?: unknown } | undefined)?.recommendedBoardSize ?? 9,
    );
    const boardSize: 5 | 9 | 13 | 19 =
      rawBoard === 5 || rawBoard === 9 || rawBoard === 13 || rawBoard === 19 ? rawBoard : 9;
    const opBudget = Math.max(10, Math.min(28, Math.round(Number(obj.opBudget) || 18)));

    return {
      ok: true,
      errors: [],
      summary: {
        id,
        title,
        subtitle: subtitle || 'Mundo generado bajo contrato Mama t42-mama-story-contract-v1',
        scenesCount: scenes.length,
        claimsCount: claims.length,
        evidencesCount: evidences ? Object.keys(evidences).length : 0,
        branchesCovered: Array.from(coveredBranches),
        boardSize,
        opBudget,
      },
    };
  };

  app.get('/api/contracts/mama', (_req, res) => {
    try {
      const contractPath = path.resolve(PUBLIC_CONTRACTS_DIR, 'mama-story-world-contract.json');
      const contract = fs.existsSync(contractPath)
        ? (JSON.parse(fs.readFileSync(contractPath, 'utf-8')) as Record<string, unknown>)
        : null;
      res.json({
        ok: true,
        releaseTag: EI_GO_RELEASE,
        contractUrl: '/contracts/mama-story-world-contract.json',
        templateUrl: '/contracts/mama-story-world-template.json',
        publicAliasContractUrl: '/public/contracts/mama-story-world-contract.json',
        publicAliasTemplateUrl: '/public/contracts/mama-story-world-template.json',
        contract,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo leer el contrato de Mama.' });
    }
  });

  app.post('/api/contracts/mama/validate', (req, res) => {
    const check = validateMamaStoryWorldPayload(req.body);
    if (!check.ok) {
      res.status(400).json({ ok: false, valid: false, errors: check.errors });
      return;
    }
    res.json({ ok: true, valid: true, summary: check.summary });
  });

  app.post('/api/contracts/mama/publish', (req, res) => {
    const check = validateMamaStoryWorldPayload(req.body);
    if (!check.ok || !check.summary) {
      res.status(400).json({ ok: false, valid: false, errors: check.errors });
      return;
    }

    const rawObj = req.body as Record<string, unknown>;
    const slug = sanitizeExpedienteSlug(`mama-${check.summary.id}`);
    const jsonFilePath = resolveSafeExpedientePath(`${slug}.json`);
    const mdFilePath = resolveSafeExpedientePath(`${slug}.md`);
    if (!jsonFilePath || !mdFilePath) {
      res.status(400).json({ ok: false, error: 'Identificador de mundo inválido.' });
      return;
    }

    const normalizedTree = {
      ...rawObj,
      id: slug,
      invariantBranches: ['data', 'sys', 'monitor', 'risk_analysis'],
      caseBadge:
        typeof rawObj.caseBadge === 'string' && rawObj.caseBadge.trim()
          ? rawObj.caseBadge.trim().slice(0, 60)
          : `Mama · ${check.summary.boardSize}×${check.summary.boardSize}`,
    };

    const mdLines = [
      `# ${check.summary.title}`,
      '',
      `> ${check.summary.subtitle}`,
      '',
      `- **Contrato**: \`t42-mama-story-contract-v1\` (${EI_GO_RELEASE})`,
      `- **Slug público**: \`${slug}\``,
      `- **Ramas verificadas**: ${check.summary.branchesCovered.join(', ')}`,
      `- **Escala**: ${check.summary.boardSize}×${check.summary.boardSize} · **Presupuesto**: ${check.summary.opBudget} ops`,
      `- **JSON jugable**: \`/expedientes/${slug}.json\``,
      '',
    ].join('\n');

    try {
      fs.mkdirSync(PUBLIC_EXPEDIENTES_DIR, { recursive: true });
      fs.writeFileSync(jsonFilePath, JSON.stringify(normalizedTree, null, 2), 'utf-8');
      fs.writeFileSync(mdFilePath, mdLines, 'utf-8');
    } catch {
      res.status(500).json({ ok: false, error: 'No se pudo publicar el mundo de Mama en public/expedientes.' });
      return;
    }

    const focusBranchRaw = (rawObj.adaptiveSeed as { weakestBranch?: unknown } | undefined)?.weakestBranch;
    const focusBranch: 'data' | 'sys' | 'monitor' | 'risk_analysis' =
      focusBranchRaw === 'data' ||
      focusBranchRaw === 'sys' ||
      focusBranchRaw === 'monitor' ||
      focusBranchRaw === 'risk_analysis'
        ? focusBranchRaw
        : 'risk_analysis';

    const entry: DespachoExpedienteIndexEntry = {
      id: slug,
      slug,
      title: check.summary.title,
      subtitle: check.summary.subtitle,
      focusBranch,
      boardSize: check.summary.boardSize,
      opBudget: check.summary.opBudget,
      authorEngine: 'Mama · Contrato t42-mama-story-contract-v1',
      respondingModel: 'mama_contract_publisher',
      fallbackUsed: false,
      paidApiCalled: false,
      createdAt: new Date().toISOString(),
      publicJsonUrl: `/expedientes/${slug}.json`,
      publicMdUrl: `/expedientes/${slug}.md`,
      publicAliasJsonUrl: `/public/expedientes/${slug}.json`,
      sourceContext: 'Publicado mediante contrato Mama (t42-mama-story-contract-v1)',
    };

    const existing = readExpedientesIndex().filter((item) => item.slug !== slug);
    writeExpedientesIndex([entry, ...existing]);

    res.status(201).json({
      ok: true,
      releaseTag: EI_GO_RELEASE,
      expediente: entry,
      publicJsonUrl: entry.publicJsonUrl,
      publicMdUrl: entry.publicMdUrl,
      indexUrl: '/expedientes/index.json',
    });
  });

  // Serial queue for local sd-server (:7860) — strictly decoupled from narrative turns
  let sdQueueBusy = false;
  app.post('/api/phase2/visual-render', async (req, res) => {
    const body = (req.body || {}) as {
      visualRef?: string;
      prompt?: string;
      triggerReason?: 'phase_change' | 'reshuffle' | 'author_preview';
    };

    let fallbackUrl = '/assets/library/green_finca/finca_verde_epoque.jpg';
    let svgFallbackUrl = '/assets/library/green_finca/finca_taller_sys.svg';
    let defaultPrompt =
      'Belle Epoque Victorian study, ink and watercolor engraving, warm brass lantern, Arsène Lupin & La Fontaine style';
    try {
      const manifest = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, 'assets', 'library', 'images_manifest.json'), 'utf-8'),
      ) as { items?: Array<{ id: string; localPath?: string; svgFallback: string; puckStylePrompt: string }> };
      const allItems = [...(manifest.items || []), ...collectedIaLessImages];
      const hit = allItems.find((it) => it.id === body.visualRef);
      if (hit) {
        fallbackUrl = hit.localPath || hit.svgFallback;
        svgFallbackUrl = hit.svgFallback;
        defaultPrompt = hit.puckStylePrompt;
      }
    } catch {
      // use default local fallback
    }

    if (sdQueueBusy) {
      res.json({
        ok: true,
        source: 'static_local_artwork',
        imageUrl: fallbackUrl,
        svgFallback: svgFallbackUrl,
        notice: 'Cola serial de sd-server (:7860) ocupada; se sirve lámina local Belle Époque inmediata.',
      });
      return;
    }

    sdQueueBusy = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35_000);
    try {
      const sdRes = await fetch(`${EXCALIBUR_SD_URL}/sdapi/v1/txt2img`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${String(body.prompt || defaultPrompt).slice(0, 320)}, Victorian Edwardian detective study, The Strand Magazine ink engraving aesthetic, gaslight chiaroscuro, parchment blueprints, high-contrast sepia charcoal sketch`,
          negative_prompt: 'modern neon, 3d render, photorealistic plastic, blurry, low contrast, deformed hands, watermark, signature, text',
          steps: 18,
          cfg_scale: 7.0,
          width: 512,
          height: 512,
          sampler_name: 'euler_a',
        }),
        signal: controller.signal,
      });
      if (!sdRes.ok) {
        throw new Error(`HTTP ${sdRes.status}`);
      }
      const data = (await sdRes.json()) as { images?: string[] };
      const b64 = data.images?.[0];
      if (!b64) {
        throw new Error('Respuesta sin imagen');
      }
      res.json({
        ok: true,
        source: 'excalibur_sd_local',
        model: 'dreamshaper_8.safetensors',
        imageUrl: `data:image/png;base64,${b64}`,
        svgFallback: svgFallbackUrl,
        notice: `Render local generado por excalibur-sd.service (:7860 · ${body.triggerReason || 'phase_change'}).`,
      });
    } catch {
      res.json({
        ok: true,
        source: 'static_local_artwork',
        imageUrl: fallbackUrl,
        svgFallback: svgFallbackUrl,
        notice: 'sd-server (:7860) no disponible en este host; lámina Belle Époque local servida al instante.',
      });
    } finally {
      clearTimeout(timer);
      sdQueueBusy = false;
    }
  });

  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `Ruta API no encontrada: ${req.path}` });
  });

  return app;
}

async function startServer() {
  const app = await createT42ExpressApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(
      `LSDLaberinto server listening on http://${HOST}:${PORT} (mode=${T42_PLATFORM_MODE}, local LLM timeout=${LOCAL_LLM_TIMEOUT_SEC}s)`,
    );
  });
  // La pasarela WebSocket SSH corre en servicio separado sin privilegios (camelot-ws-gateway.ts).
  httpServer.requestTimeout = LOCAL_LLM_TIMEOUT_MS + 15000;
  httpServer.headersTimeout = LOCAL_LLM_TIMEOUT_MS + 10000;
  httpServer.keepAliveTimeout = 65000;
  httpServer.setTimeout(LOCAL_LLM_TIMEOUT_MS + 15000);
}

const isDirectEntry =
  process.env.T42_NO_AUTO_LISTEN !== '1' &&
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === __filename;

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
