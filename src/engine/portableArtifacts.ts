/**
 * portableArtifacts.ts — Separación estricta de artefactos portables (W08 · Contrato v3.0-rc):
 *   1. Cuaderno completo (`t42-notebook-full-v1`): reanudación integral del jugador sin secretos ni tokens bearer.
 *   2. Recibo verificable (`t42-notebook-receipt-v1`): constancia compacta de expediente, revisión y evidencias acreditadas.
 *   3. Entrada mínima de Puck (`t42-puck-minimal-input-v1`): resumen ficticio acotado para narración sin libro íntegro,
 *      sin fechas reales, sin alias personal, sin historial de pausas/latencia y sin datos de terceros.
 */

export const FULL_NOTEBOOK_SCHEMA = 't42-notebook-full-v1' as const;
export const NOTEBOOK_RECEIPT_SCHEMA = 't42-notebook-receipt-v1' as const;
export const PUCK_MINIMAL_INPUT_SCHEMA = 't42-puck-minimal-input-v1' as const;

export type PortableArtifactKind = 'full_notebook' | 'receipt' | 'puck_minimal_input' | 'unknown';

export interface FullPortableNotebookV1 {
  schemaVersion: typeof FULL_NOTEBOOK_SCHEMA;
  exportedAt: string;
  sessionId: string;
  profileId: string;
  journeyRevision: number;
  expedienteId: string | null;
  manifestSha256: string | null;
  discoveredObservationIds: string[];
  accreditedEvidenceIds: string[];
  earnedGems: string[];
  livingBookSummary: {
    rewriteCount: number;
    entriesCount: number;
    tomeEntries: Array<{
      id: string;
      tome: number;
      location: string;
      action: string;
      stanza: string;
    }>;
  };
  /** Snapshot resumable seguro (siempre sin tokens bearer ni secretos). */
  resumableState: Record<string, unknown>;
}

export interface PortableReceiptV1 {
  schemaVersion: typeof NOTEBOOK_RECEIPT_SCHEMA;
  issuedAt: string;
  expedienteId: string;
  profileId: string;
  journeyRevision: number;
  manifestSha256: string | null;
  accreditedEvidenceIds: string[];
  accreditedOriginIds: string[];
  resolvedPillarsCount: number;
  /** Huella determinista sobre los campos canónicos del recibo (no criptográfica de sesión). */
  receiptDigest: string;
}

export interface PuckMinimalSceneInputV1 {
  schemaVersion: typeof PUCK_MINIMAL_INPUT_SCHEMA;
  profileId: string;
  journey: number;
  cwd: string;
  fictionalThemeHint: string;
  chaptersCount: number;
  teamRoleLabel: string | null;
  focusAction: string;
}

const SECRET_KEYS_RE =
  /^(worldToken|teamJoinToken|grant|sshGrant|authorization|bearer|apiKey|secret|privateKey|password|passphrase)$/i;

const EMAIL_OR_PHONE_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\+?\d[\d\s\-()]{7,}\d/gi;
const ISO_DATE_RE = /\b20\d{2}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?)?\b/g;

function stripSecretsDeep(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripSecretsDeep(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEYS_RE.test(k)) continue;
      out[k] = stripSecretsDeep(v, depth + 1);
    }
    return out;
  }
  return value;
}

function stableFnv1aHex(input: string): string {
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x01000193 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function detectPortableArtifactKind(raw: unknown): PortableArtifactKind {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'unknown';
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion === FULL_NOTEBOOK_SCHEMA) return 'full_notebook';
  if (obj.schemaVersion === NOTEBOOK_RECEIPT_SCHEMA) return 'receipt';
  if (obj.schemaVersion === PUCK_MINIMAL_INPUT_SCHEMA) return 'puck_minimal_input';
  return 'unknown';
}

export function exportFullPortableNotebook(params: {
  sessionId: string;
  profileId: string;
  journeyRevision: number;
  expedienteId?: string | null;
  manifestSha256?: string | null;
  discoveredObservationIds?: string[];
  accreditedEvidenceIds?: string[];
  earnedGems?: string[];
  livingBook?: {
    rewriteCount?: number;
    tomeEntries?: Array<{ id?: string; tome?: number; location?: string; action?: string; stanza?: string }>;
  };
  resumableState: Record<string, unknown>;
}): FullPortableNotebookV1 {
  const safeState = stripSecretsDeep(params.resumableState) as Record<string, unknown>;
  const entries = Array.isArray(params.livingBook?.tomeEntries)
    ? params.livingBook!.tomeEntries.slice(-60).map((e, idx) => ({
        id: String(e.id || `entry_${idx}`),
        tome: typeof e.tome === 'number' ? e.tome : 1,
        location: String(e.location || '/subroot').slice(0, 80),
        action: String(e.action || 'registro').slice(0, 80),
        stanza: String(e.stanza || '').slice(0, 320),
      }))
    : [];

  return {
    schemaVersion: FULL_NOTEBOOK_SCHEMA,
    exportedAt: new Date().toISOString(),
    sessionId: String(params.sessionId || '').trim(),
    profileId: String(params.profileId || 'systems').trim(),
    journeyRevision: Math.max(1, Math.floor(params.journeyRevision || 1)),
    expedienteId: params.expedienteId ? String(params.expedienteId).trim() : null,
    manifestSha256: params.manifestSha256 ? String(params.manifestSha256).trim() : null,
    discoveredObservationIds: Array.from(new Set((params.discoveredObservationIds || []).map(String))),
    accreditedEvidenceIds: Array.from(new Set((params.accreditedEvidenceIds || []).map(String))),
    earnedGems: Array.from(new Set((params.earnedGems || []).map(String))),
    livingBookSummary: {
      rewriteCount: Math.max(0, Math.floor(params.livingBook?.rewriteCount || 0)),
      entriesCount: entries.length,
      tomeEntries: entries,
    },
    resumableState: safeState,
  };
}

export function importFullPortableNotebook(
  rawJsonOrObject: string | Record<string, unknown>,
):
  | { ok: true; notebook: FullPortableNotebookV1 }
  | { ok: false; reason: 'invalid_json' | 'wrong_artifact_kind' | 'malformed_notebook'; message: string } {
  let parsed: unknown = rawJsonOrObject;
  if (typeof rawJsonOrObject === 'string') {
    try {
      parsed = JSON.parse(rawJsonOrObject);
    } catch {
      return { ok: false, reason: 'invalid_json', message: 'El archivo de cuaderno no contiene JSON válido.' };
    }
  }
  const kind = detectPortableArtifactKind(parsed);
  if (kind !== 'full_notebook') {
    return {
      ok: false,
      reason: 'wrong_artifact_kind',
      message:
        kind === 'receipt'
          ? 'Este archivo es un recibo de acreditación (t42-notebook-receipt-v1), no un cuaderno completo reanudable.'
          : kind === 'puck_minimal_input'
            ? 'Este archivo es una entrada mínima para Puck (t42-puck-minimal-input-v1), no un cuaderno completo.'
            : 'Formato de cuaderno no reconocido; se esperaba t42-notebook-full-v1.',
    };
  }
  const obj = parsed as Partial<FullPortableNotebookV1>;
  if (
    typeof obj.sessionId !== 'string' ||
    !obj.sessionId.trim() ||
    typeof obj.profileId !== 'string' ||
    typeof obj.journeyRevision !== 'number' ||
    !obj.resumableState ||
    typeof obj.resumableState !== 'object'
  ) {
    return {
      ok: false,
      reason: 'malformed_notebook',
      message: 'El cuaderno completo carece de campos obligatorios (sessionId, profileId, journeyRevision, resumableState).',
    };
  }
  return {
    ok: true,
    notebook: {
      schemaVersion: FULL_NOTEBOOK_SCHEMA,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      sessionId: obj.sessionId.trim(),
      profileId: obj.profileId.trim(),
      journeyRevision: Math.max(1, Math.floor(obj.journeyRevision)),
      expedienteId: typeof obj.expedienteId === 'string' ? obj.expedienteId : null,
      manifestSha256: typeof obj.manifestSha256 === 'string' ? obj.manifestSha256 : null,
      discoveredObservationIds: Array.isArray(obj.discoveredObservationIds)
        ? obj.discoveredObservationIds.map(String)
        : [],
      accreditedEvidenceIds: Array.isArray(obj.accreditedEvidenceIds)
        ? obj.accreditedEvidenceIds.map(String)
        : [],
      earnedGems: Array.isArray(obj.earnedGems) ? obj.earnedGems.map(String) : [],
      livingBookSummary: {
        rewriteCount: Math.max(0, Math.floor(obj.livingBookSummary?.rewriteCount || 0)),
        entriesCount: Array.isArray(obj.livingBookSummary?.tomeEntries)
          ? obj.livingBookSummary!.tomeEntries.length
          : 0,
        tomeEntries: Array.isArray(obj.livingBookSummary?.tomeEntries)
          ? obj.livingBookSummary!.tomeEntries.slice(-60)
          : [],
      },
      resumableState: stripSecretsDeep(obj.resumableState) as Record<string, unknown>,
    },
  };
}

export function exportPortableReceipt(params: {
  expedienteId: string;
  profileId: string;
  journeyRevision: number;
  manifestSha256?: string | null;
  accreditedEvidenceIds: string[];
  accreditedOriginIds: string[];
  resolvedPillarsCount?: number;
}): PortableReceiptV1 {
  const expedienteId = String(params.expedienteId || 'EXP-LOCAL').trim();
  const profileId = String(params.profileId || 'systems').trim();
  const journeyRevision = Math.max(1, Math.floor(params.journeyRevision || 1));
  const manifestSha256 = params.manifestSha256 ? String(params.manifestSha256).trim() : null;
  const accreditedEvidenceIds = Array.from(new Set(params.accreditedEvidenceIds.map(String))).sort();
  const accreditedOriginIds = Array.from(new Set(params.accreditedOriginIds.map(String))).sort();
  const resolvedPillarsCount = Math.max(0, Math.floor(params.resolvedPillarsCount || 0));

  const canonical = JSON.stringify({
    schemaVersion: NOTEBOOK_RECEIPT_SCHEMA,
    expedienteId,
    profileId,
    journeyRevision,
    manifestSha256,
    accreditedEvidenceIds,
    accreditedOriginIds,
    resolvedPillarsCount,
  });

  return {
    schemaVersion: NOTEBOOK_RECEIPT_SCHEMA,
    issuedAt: new Date().toISOString(),
    expedienteId,
    profileId,
    journeyRevision,
    manifestSha256,
    accreditedEvidenceIds,
    accreditedOriginIds,
    resolvedPillarsCount,
    receiptDigest: stableFnv1aHex(canonical),
  };
}

/**
 * Construye la entrada mínima segura para el narrador (Puck).
 * Nunca incluye: libro íntegro (`bookFullText`), fechas reales, alias personal del jugador,
 * historial de pausas/latencia ni datos personales de terceros.
 */
export function buildMinimalPuckSceneInput(params: {
  profileId: string;
  journey?: number;
  cwd?: string;
  bookTitle?: string | null;
  chaptersCount?: number;
  teamName?: string | null;
  lastAction?: string | null;
}): PuckMinimalSceneInputV1 {
  const sanitizeFictional = (raw: string | null | undefined, fallback: string, maxLen: number): string => {
    const clean = String(raw || '')
      .replace(EMAIL_OR_PHONE_RE, '[omitido]')
      .replace(ISO_DATE_RE, '[fecha-omitida]')
      .replace(/\s+/g, ' ')
      .trim();
    return (clean || fallback).slice(0, maxLen);
  };

  return {
    schemaVersion: PUCK_MINIMAL_INPUT_SCHEMA,
    profileId: String(params.profileId || 'systems').trim(),
    journey: Math.max(1, Math.floor(params.journey || 1)),
    cwd: String(params.cwd || '/subroot').startsWith('/subroot') ? String(params.cwd || '/subroot') : '/subroot',
    fictionalThemeHint: sanitizeFictional(params.bookTitle, 'Expediente ficticio de la pasarela', 120),
    chaptersCount: Math.max(0, Math.floor(params.chaptersCount || 0)),
    teamRoleLabel: params.teamName ? sanitizeFictional(params.teamName, '', 48) || null : null,
    focusAction: sanitizeFictional(params.lastAction, 'cotejo inicial en /subroot', 120),
  };
}
