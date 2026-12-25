import type { AnimaStageScene } from './types';
import { parseSceneJson } from './codec';
import {
  loadAutosaveJson,
  rememberProjectJson,
  validateProject,
} from '../../stability/projectValidation';
import type { AppState } from '../../types';

const STORAGE_KEY = 'as_saved_project_v2';

export function saveSceneToStorage(scene: AnimaStageScene): boolean {
  try {
    const json = JSON.stringify(scene);
    const prior = localStorage.getItem(STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, json);
    if (prior && prior !== json) rememberProjectJson(prior);
    // The legacy key remains readable. Duplicating a large scene can exceed the quota.
    return true;
  } catch {
    return false;
  }
}

/** Soft validation before persist — logs issues; never blocks save. */
export function validateAndSaveScene(
  scene: AnimaStageScene,
  appState?: Pick<AppState, 'models' | 'maxFrames'>
): boolean {
  if (appState) {
    const issues = validateProject(appState as AppState);
    const hard = issues.filter((i) => i.level === 'error');
    if (hard.length && typeof console !== 'undefined') {
      console.warn('[projectValidation]', hard.map((i) => i.message).join('; '));
    }
  }
  return saveSceneToStorage(scene);
}

export function loadSceneFromStorage(): AnimaStageScene | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem('as_saved_project') ??
      loadAutosaveJson();
    if (!raw) return null;
    return parseSceneJson(raw);
  } catch {
    return null;
  }
}

export function hasStoredScene(): boolean {
  return loadSceneFromStorage() !== null;
}
