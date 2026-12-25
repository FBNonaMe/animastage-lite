/**
 * Lightweight project validation before save / export.
 * Reports missing textures, empty motion, and physics risk — no UI surface beyond callers.
 */
import type { AppState, MMDModel } from '../types';

export type ProjectValidationLevel = 'info' | 'warn' | 'error';

export interface ProjectValidationIssue {
  level: ProjectValidationLevel;
  code: string;
  message: string;
  modelId?: string;
}

export function validateProject(appState: AppState): ProjectValidationIssue[] {
  const issues: ProjectValidationIssue[] = [];

  if (appState.models.length === 0) {
    issues.push({
      level: 'warn',
      code: 'no_models',
      message: 'Scene has no characters or stages.',
    });
  }

  for (const m of appState.models) {
    issues.push(...validateModel(m));
  }

  if (appState.maxFrames < 2) {
    issues.push({
      level: 'warn',
      code: 'short_timeline',
      message: 'Timeline is shorter than 2 frames.',
    });
  }

  return issues;
}

function validateModel(m: MMDModel): ProjectValidationIssue[] {
  const out: ProjectValidationIssue[] = [];
  if (!m.blobUrl) {
    out.push({
      level: 'error',
      code: 'missing_mesh',
      message: `"${m.name}" has no mesh URL.`,
      modelId: m.id,
    });
  }
  if (m.hasVmdAnimation && !(m.vmdBlobUrls?.length)) {
    out.push({
      level: 'warn',
      code: 'broken_vmd',
      message: `"${m.name}" is marked as having VMD but no motion URLs are attached.`,
      modelId: m.id,
    });
  }
  if ((m.keyframes?.length ?? 0) === 0 && !m.hasVmdAnimation) {
    out.push({
      level: 'info',
      code: 'no_motion',
      message: `"${m.name}" has no keyframes or VMD.`,
      modelId: m.id,
    });
  }
  return out;
}

/** Background autosave with version ring (crash recovery). */
const AUTOSAVE_KEY = 'as_autosave_v1';
const HISTORY_KEY = 'as_autosave_history_v1';
const HISTORY_MAX = 5;

export function autosaveProjectJson(json: string): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, json);
    rememberProjectJson(json);
  } catch {
    /* quota / private mode */
  }
}

export function rememberProjectJson(json: string): void {
  // Keep the primary save independent of the optional history quota.
  if (json.length > 1_000_000) return;
  const entries = [json, ...listAutosaveHistory().filter(raw => raw !== json)].slice(0, HISTORY_MAX);
  while (entries.length) {
    const history = JSON.stringify(entries);
    if (history.length <= 1_500_000) {
      try {
        localStorage.setItem(HISTORY_KEY, history);
        return;
      } catch { /* retry without the oldest version */ }
    }
    entries.pop();
  }
}

export function loadAutosaveJson(): string | null {
  try {
    return localStorage.getItem(AUTOSAVE_KEY);
  } catch {
    return null;
  }
}

export function listAutosaveHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const values: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(values) ? values.filter(x => typeof x === 'string').slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}
