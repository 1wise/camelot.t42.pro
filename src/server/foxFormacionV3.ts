/**
 * Validación de continuidad Fox V19 (`fox-formacion-v3.0`) en servidor.
 *
 * Contrato `integracion/Maria/continuidad-v3-2026-12-28.md`:
 * - Fox transfiere el libro ficticio + ficha formativa (`schema: "fox-formacion-v3.0"`,
 *   cohorte 1..36, atlasRef, corpusVersion, 8 folios con disciplina/tipo/código/sourceId,
 *   `autorizacionServidor: false`).
 * - No transfiere notas personales, pausas, tiempos ni perfiles íntimos (se descartan).
 * - La autoridad del juego coteja la ficha contra el Atlas Top144 y la edición del corpus
 *   vigentes antes de aceptar continuidad; las discrepancias se señalan sin convertirse en
 *   una nueva verdad ni otorgar identidad, competencia o permiso de VM.
 */
import {
  TOP144_DISCIPLINAS,
  type Top144CatalogBundle,
  type Top144Disciplina,
} from '../engine/foxTop144Matrix.ts';

export const FOX_FORMACION_V3_SCHEMA = 'fox-formacion-v3.0' as const;
export const DEFAULT_EXPECTED_CORPUS_VERSION = 'alawise-beta3-v1';

const FORBIDDEN_INTIMATE_KEYS = new Set([
  'notaspersonales',
  'personalnotes',
  'pausas',
  'pauses',
  'tiempos',
  'timings',
  'latencias',
  'latencies',
  'perfilintimo',
  'intimateprofile',
  'diagnostico',
  'diagnosis',
  'respuestapausas',
  'responsepauses',
]);

const PROFILE_TO_DISCIPLINE: Record<string, Top144Disciplina> = {
  data: 'datos',
  datos: 'datos',
  sys: 'sistemas',
  systems: 'sistemas',
  sistemas: 'sistemas',
  monitor: 'monitorizacion',
  monitorizacion: 'monitorizacion',
  risk_analysis: 'analisis_riesgos',
  penetration: 'analisis_riesgos',
  analisis_riesgos: 'analisis_riesgos',
};

export interface FoxFormacionV3FolioSummary {
  folio: number;
  disciplina: Top144Disciplina;
  tipo: 'mantenimiento' | 'alerta';
  codigo: string;
  sourceId: string | null;
  matchedInAtlas: boolean;
}

export interface FoxFormacionV3Validation {
  present: boolean;
  valid: boolean;
  schema: string | null;
  cohorte: number | null;
  atlasRef: string | null;
  corpusVersion: string | null;
  expectedCorpusVersion: string;
  estado: string | null;
  matchedFoliosCount: number;
  expectedFoliosCount: 8;
  disciplinesCovered: Top144Disciplina[];
  folios: FoxFormacionV3FolioSummary[];
  strippedPrivateFields: string[];
  discrepancies: string[];
  grantsServerAuthorization: false;
}

/**
 * Elimina recursivamente campos de notas personales, pausas, tiempos o perfiles íntimos
 * de `extraData` conforme a `continuidad-v3-2026-12-28.md` §2.
 */
export function stripForbiddenFoxPersonalFields(
  input: Record<string, unknown> | undefined,
): { cleaned: Record<string, unknown> | undefined; strippedKeys: string[] } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { cleaned: input, strippedKeys: [] };
  }
  const strippedKeys: string[] = [];
  const walk = (obj: Record<string, unknown>, prefix = ''): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      const normalizedKey = k.toLowerCase().replace(/[\s_-]+/g, '');
      const fullPath = prefix ? `${prefix}.${k}` : k;
      if (FORBIDDEN_INTIMATE_KEYS.has(normalizedKey)) {
        strippedKeys.push(fullPath);
        continue;
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out[k] = walk(v as Record<string, unknown>, fullPath);
      } else {
        out[k] = v;
      }
    }
    return out;
  };
  return { cleaned: walk(input), strippedKeys };
}

/**
 * Coteja `extraData.formacionV3` contra el catálogo Top144 Atlas y la edición vigente del corpus.
 * Nunca muta el catálogo ni concede autorización de servidor/VM (`grantsServerAuthorization: false`).
 */
export function validateFoxFormacionV3(params: {
  extraData: Record<string, unknown> | undefined;
  top144Bundle: Top144CatalogBundle | null;
  expectedCorpusVersion?: string;
  strippedPrivateFields?: string[];
}): FoxFormacionV3Validation {
  const expectedCorpusVersion = (params.expectedCorpusVersion || DEFAULT_EXPECTED_CORPUS_VERSION).trim();
  const strippedPrivateFields = params.strippedPrivateFields || [];
  const raw = params.extraData?.formacionV3;

  if (raw === undefined || raw === null) {
    return {
      present: false,
      valid: false,
      schema: null,
      cohorte: null,
      atlasRef: null,
      corpusVersion: null,
      expectedCorpusVersion,
      estado: null,
      matchedFoliosCount: 0,
      expectedFoliosCount: 8,
      disciplinesCovered: [],
      folios: [],
      strippedPrivateFields,
      discrepancies: [],
      grantsServerAuthorization: false,
    };
  }

  const discrepancies: string[] = [];
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      present: true,
      valid: false,
      schema: null,
      cohorte: null,
      atlasRef: null,
      corpusVersion: null,
      expectedCorpusVersion,
      estado: null,
      matchedFoliosCount: 0,
      expectedFoliosCount: 8,
      disciplinesCovered: [],
      folios: [],
      strippedPrivateFields,
      discrepancies: ['formacionV3 debe ser un objeto estructurado.'],
      grantsServerAuthorization: false,
    };
  }

  const rec = raw as Record<string, unknown>;
  const schema = typeof rec.schema === 'string' ? rec.schema.trim() : null;
  if (schema !== FOX_FORMACION_V3_SCHEMA) {
    discrepancies.push(`Esquema inválido: se esperaba "${FOX_FORMACION_V3_SCHEMA}", recibido "${schema || 'vacío'}".`);
  }

  const cohorteNum = typeof rec.cohorte === 'number' ? rec.cohorte : Number(rec.cohorte);
  const cohorte = Number.isInteger(cohorteNum) && cohorteNum >= 1 && cohorteNum <= 36 ? cohorteNum : null;
  if (cohorte === null) {
    discrepancies.push(`Cohorte inválida: debe ser un entero entre 1 y 36 (recibido: ${String(rec.cohorte ?? 'vacío')}).`);
  }

  const atlasRef = typeof rec.atlasRef === 'string' && rec.atlasRef.trim() ? rec.atlasRef.trim().slice(0, 120) : null;
  if (!atlasRef) {
    discrepancies.push('Falta atlasRef en la ficha formativa.');
  }

  const corpusVersion =
    typeof rec.corpusVersion === 'string' && rec.corpusVersion.trim()
      ? rec.corpusVersion.trim().slice(0, 80)
      : null;
  if (!corpusVersion) {
    discrepancies.push('Falta corpusVersion en la ficha formativa.');
  } else if (corpusVersion !== expectedCorpusVersion) {
    discrepancies.push(
      `Discrepancia de corpusVersion: recibido "${corpusVersion}", edición vigente "${expectedCorpusVersion}".`,
    );
  }

  const estado = typeof rec.estado === 'string' && rec.estado.trim() ? rec.estado.trim().slice(0, 80) : null;

  if (rec.autorizacionServidor !== false) {
    discrepancies.push(
      'autorizacionServidor debe ser explícitamente false: las claves del libro nunca otorgan permiso de servidor ni VM.',
    );
  }

  if (!params.top144Bundle) {
    discrepancies.push('Catálogo Atlas Top144 no disponible en el servidor para cotejo.');
  }

  const rawFolios = Array.isArray(rec.folios) ? rec.folios : [];
  if (rawFolios.length !== 8) {
    discrepancies.push(`Se esperan exactamente 8 folios formativos (4 disciplinas × mantenimiento/alerta), recibidos ${rawFolios.length}.`);
  }

  const slotSeen = new Set<string>();
  const disciplinesCoveredSet = new Set<Top144Disciplina>();
  const folios: FoxFormacionV3FolioSummary[] = [];
  let matchedFoliosCount = 0;

  for (let i = 0; i < rawFolios.length && i < 16; i++) {
    const item = rawFolios[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      discrepancies.push(`Folio #${i + 1}: estructura inválida.`);
      continue;
    }
    const f = item as Record<string, unknown>;
    const folioIdx = Number.isInteger(Number(f.folio)) ? Number(f.folio) : i + 1;
    const rawPerfil = String(f.perfil ?? f.disciplina ?? '').trim().toLowerCase();
    const disciplina = PROFILE_TO_DISCIPLINE[rawPerfil];
    const rawTipo = String(f.tipo ?? '').trim().toLowerCase();
    const tipo = rawTipo === 'mantenimiento' || rawTipo === 'alerta' ? rawTipo : null;
    const codigo = typeof f.codigo === 'string' ? f.codigo.trim().slice(0, 64) : '';
    const sourceId = typeof f.sourceId === 'string' && f.sourceId.trim() ? f.sourceId.trim().slice(0, 120) : null;

    if (!disciplina) {
      discrepancies.push(`Folio #${folioIdx}: disciplina/perfil desconocido ("${rawPerfil || 'vacío'}").`);
      continue;
    }
    if (!tipo) {
      discrepancies.push(`Folio #${folioIdx}: tipo inválido ("${rawTipo || 'vacío'}"); se esperaba mantenimiento o alerta.`);
      continue;
    }
    if (!codigo) {
      discrepancies.push(`Folio #${folioIdx} (${disciplina}/${tipo}): falta código del Atlas.`);
      continue;
    }

    const slotKey = `${disciplina}:${tipo}`;
    if (slotSeen.has(slotKey)) {
      discrepancies.push(`Folio #${folioIdx}: par disciplina/tipo duplicado (${slotKey}).`);
    } else {
      slotSeen.add(slotKey);
    }
    disciplinesCoveredSet.add(disciplina);

    let matchedInAtlas = false;
    if (params.top144Bundle) {
      const bucket = params.top144Bundle.byDiscipline[disciplina];
      if (tipo === 'mantenimiento') {
        matchedInAtlas = bucket.pieces.some((p) => p.codigo === codigo);
      } else {
        matchedInAtlas = bucket.alerts.some((a) => a.codigo === codigo);
      }
      if (!matchedInAtlas) {
        discrepancies.push(
          `Folio #${folioIdx}: código "${codigo}" no existe en el Atlas Top144 vigente para ${disciplina}/${tipo}.`,
        );
      } else {
        matchedFoliosCount += 1;
      }
    }

    folios.push({
      folio: folioIdx,
      disciplina,
      tipo,
      codigo,
      sourceId,
      matchedInAtlas,
    });
  }

  // Verify complete coverage of all 4 disciplines × {mantenimiento, alerta}
  for (const disc of TOP144_DISCIPLINAS) {
    if (!slotSeen.has(`${disc}:mantenimiento`)) {
      discrepancies.push(`Falta folio de mantenimiento para la disciplina "${disc}".`);
    }
    if (!slotSeen.has(`${disc}:alerta`)) {
      discrepancies.push(`Falta folio de alerta para la disciplina "${disc}".`);
    }
  }

  return {
    present: true,
    valid: discrepancies.length === 0 && matchedFoliosCount === 8,
    schema,
    cohorte,
    atlasRef,
    corpusVersion,
    expectedCorpusVersion,
    estado,
    matchedFoliosCount,
    expectedFoliosCount: 8,
    disciplinesCovered: Array.from(disciplinesCoveredSet),
    folios,
    strippedPrivateFields,
    discrepancies,
    grantsServerAuthorization: false,
  };
}
