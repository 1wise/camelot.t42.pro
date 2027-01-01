import type { GameState, ReinventedSceneRecord, TrainingProfileId } from '../types/game';

type SceneState = Pick<GameState, 'trainingProfile' | 'reinventedScene' | 'scenesByProfile'>;

/** One current illustration/scene per discipline. The active slot remains compatible with older saves. */
export function sceneForProfile(state: SceneState, profile: TrainingProfileId): ReinventedSceneRecord | null {
  const scene = state.reinventedScene?.profileId === profile
    ? state.reinventedScene : state.scenesByProfile?.[profile];
  return scene?.profileId === profile ? scene : null;
}

export function selectSceneProfile(state: SceneState, profile: TrainingProfileId): SceneState {
  const scenesByProfile = { ...state.scenesByProfile };
  if (state.reinventedScene) scenesByProfile[state.reinventedScene.profileId] = state.reinventedScene;
  return { trainingProfile: profile, scenesByProfile, reinventedScene: sceneForProfile(state, profile) };
}

export function rememberScene(state: SceneState, scene: ReinventedSceneRecord): SceneState {
  const scenesByProfile = { ...state.scenesByProfile };
  if (state.reinventedScene) scenesByProfile[state.reinventedScene.profileId] = state.reinventedScene;
  scenesByProfile[scene.profileId] = scene;
  return { trainingProfile: state.trainingProfile, scenesByProfile,
    reinventedScene: state.trainingProfile === scene.profileId ? scene : state.reinventedScene };
}

/** Strip large inline images from JSON saves only; never from the live scene cache. */
export function sceneStorageProjection(state: SceneState): SceneState {
  const strip = (scene: ReinventedSceneRecord): ReinventedSceneRecord =>
    scene.imageUrl?.startsWith('data:image/') ? { ...scene, imageUrl: undefined, imageEngineLabel: undefined } : scene;
  const scenesByProfile: SceneState['scenesByProfile'] = {};
  for (const key of ['data','systems','monitor','penetration'] as const) {
    const scene = sceneForProfile(state, key);
    if (scene) scenesByProfile[key] = strip(scene);
  }
  return { trainingProfile: state.trainingProfile, scenesByProfile,
    reinventedScene: scenesByProfile[state.trainingProfile] ?? null };
}
