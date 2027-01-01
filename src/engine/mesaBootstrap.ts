import {mesaStorageKeys} from './sessionBackup';
import type {GameState} from '../types/game';
import {BUILTIN_STORY_TREES,createPhase2Session,generateOriginalDossier,mintOriginalDossierSeed,type Phase2SessionState,type StoryTreeSpec,type PlayMode,type InvariantBranch} from './phase2Engine';

export function loadSavedCaseSessions(sessionId?:string): Record<string, Phase2SessionState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(mesaStorageKeys(sessionId).cases);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Phase2SessionState>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadSavedExtraTrees(sessionId?:string): Record<string, StoryTreeSpec> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(mesaStorageKeys(sessionId).trees);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoryTreeSpec>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadActiveTreeId(sessionId?:string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(mesaStorageKeys(sessionId).active);
  } catch {
    return null;
  }
}

export interface InitialPhase2Bootstrap {
  initialExtraTrees: Record<string, StoryTreeSpec>;
  initialSession: Phase2SessionState;
}

export function bootstrapInitialPhase2State(params: {
  initialTreeId?: string;
  initialMode: PlayMode;
  initialRoomCode: string;
  initialBranch: InvariantBranch;
  labState?: GameState;
}): InitialPhase2Bootstrap {
  const savedSessions = loadSavedCaseSessions(params.labState?.sessionId);
  const savedTrees = loadSavedExtraTrees(params.labState?.sessionId);
  const mergedTrees: Record<string, StoryTreeSpec> = { ...savedTrees };

  // Rehydrate any embedded activeTreeSnapshot so restored sessions never lose their original dossier
  for (const s of Object.values(savedSessions)) {
    if (s?.activeTreeSnapshot?.id && !mergedTrees[s.activeTreeSnapshot.id]) {
      mergedTrees[s.activeTreeSnapshot.id] = s.activeTreeSnapshot;
    }
  }

  const preferredTreeId = params.initialTreeId || loadActiveTreeId(params.labState?.sessionId) || undefined;
  if (preferredTreeId) {
    const existingSaved = savedSessions[preferredTreeId];
    if (existingSaved && existingSaved.schemaVersion === 't42-phase2-save-v1' && Array.isArray(existingSaved.claims)) {
      if (existingSaved.activeTreeSnapshot?.id) {
        mergedTrees[existingSaved.activeTreeSnapshot.id] = existingSaved.activeTreeSnapshot;
      }
      return {
        initialExtraTrees: mergedTrees,
        initialSession: {
          ...existingSaved,
          playMode: params.initialMode,
          roomCode: params.initialRoomCode || existingSaved.roomCode,
          assignedBranch: params.initialBranch || existingSaved.assignedBranch,
          marianeFeed: Array.isArray(existingSaved.marianeFeed) ? existingSaved.marianeFeed : [],
        },
      };
    }
    if (BUILTIN_STORY_TREES[preferredTreeId] || mergedTrees[preferredTreeId]) {
      return {
        initialExtraTrees: mergedTrees,
        initialSession: createPhase2Session({
          treeId: preferredTreeId,
          boardSize: 9,
          playMode: params.initialMode,
          roomCode: params.initialRoomCode,
          assignedBranch: params.initialBranch,
          phase1Outcome: params.labState
            ? { seenEvidenceIds: params.labState.expedition.independentProofsRead }
            : undefined,
          extraTrees: mergedTrees,
        }),
      };
    }
  }

  // First fresh visit: mint Jornada 1 original seeded dossier (Fact-First -> StoryTree)
  const freshSeed = mintOriginalDossierSeed(1);
  const generated = generateOriginalDossier({
    seed: freshSeed,
    journeyNumber: 1,
    boardSize: 9,
  });
  mergedTrees[generated.tree.id] = generated.tree;

  return {
    initialExtraTrees: mergedTrees,
    initialSession: createPhase2Session({
      treeId: generated.tree.id,
      boardSize: 9,
      playMode: params.initialMode,
      roomCode: params.initialRoomCode,
      assignedBranch: params.initialBranch,
      journeyNumber: 1,
      extraTrees: mergedTrees,
    }),
  };
}

