/**
 * Adaptive performance governor — character-quality-first rewrite.
 *
 * Reduction priority (never sacrifice character sharpness early):
 *   1. Post-processing   (chromatic aberration, god rays, DOF, SSAO, heavy bloom)
 *   2. Lighting          (shadow resolution, reflections)
 *   3. Distant scene     (weather, particles)
 *   4. Physics           (substeps via adaptive tier)
 *   5. Render scale      (LAST — small steps, hard device floor)
 *
 * Render scale never drops below 0.9 (desktop/tablet) or 0.85 (phone).
 */
import { isModelLoadActive } from '../modelLoadProfile';
import { getPlaybackGovernorTierCap } from '../playbackPerfMode';

import { LITE_PERF_GOVERNOR_TIERS, type LitePerfGovernorTier, getMinGovernorRenderScale } from './governorTiers';
export * from './governorTiers';

const MAX_TIER = LITE_PERF_GOVERNOR_TIERS.length - 1;

/** Drop a tier only when clearly below 60 FPS; recover conservatively. */
const LOW_FPS = 54;
const HIGH_FPS = 66;
const COOLDOWN_MS = 1400;
/** Extra patience before entering the render-scale tiers (5+). */
const SCALE_TIER_ENTRY_COOLDOWN_MS = 3200;
const FIRST_SCALE_TIER = 5;

let autoEnabled = true;
let tier = 0;
let triangleFloorTier = 0;
let lastChangeMs = 0;

export function setPerfGovernorTriangleFloor(floor: number): void {
  triangleFloorTier = Math.max(0, Math.min(MAX_TIER, floor | 0));
  tier = Math.max(tier, triangleFloorTier);
}

export function tickPerfGovernor(fps: number, now: number, recordingActive = false): void {
  if (!autoEnabled || recordingActive || isModelLoadActive()) return;
  if (now - lastChangeMs < COOLDOWN_MS) return;

  const tierCap = getPlaybackGovernorTierCap();
  let newTier = tier;

  if (fps < LOW_FPS && tier < tierCap) {
    // Entering render-scale territory requires sustained stress — FX cuts get more time to help.
    if (tier + 1 >= FIRST_SCALE_TIER && now - lastChangeMs < SCALE_TIER_ENTRY_COOLDOWN_MS) {
      return;
    }
    newTier += 1;
  } else if (fps > HIGH_FPS && tier > triangleFloorTier) {
    newTier -= 1;
  }

  newTier = Math.min(newTier, tierCap);
  newTier = Math.max(newTier, triangleFloorTier);

  if (newTier !== tier) {
    tier = newTier;
    lastChangeMs = now;
  }
}

export function getPerfGovernorTier(): number {
  return tier;
}

/** Target render-scale multiplier — 1.0 unless FX/lighting/scene/physics cuts were insufficient. */
export function getPerfGovernorScale(): number {
  const raw = LITE_PERF_GOVERNOR_TIERS[tier]?.scale ?? 1;
  if (raw >= 0.999) return 1;
  const floor = getMinGovernorRenderScale();
  return Math.max(floor, raw >= 0.95 ? raw : floor);
}

export function getPerfGovernorFxGate(): LitePerfGovernorTier {
  return LITE_PERF_GOVERNOR_TIERS[tier] ?? LITE_PERF_GOVERNOR_TIERS[0]!;
}

export function isPerfGovernorAutoEnabled(): boolean {
  return autoEnabled;
}

export function setPerfGovernorAuto(enabled: boolean): void {
  autoEnabled = enabled;
  if (!enabled) {
    tier = 0;
    lastChangeMs = 0;
  }
}

export function togglePerfGovernorAuto(): boolean {
  setPerfGovernorAuto(!autoEnabled);
  return autoEnabled;
}

export function resetPerfGovernor(): void {
  tier = triangleFloorTier;
  lastChangeMs = 0;
}

export function getPerfGovernorBadgeLabel(): string {
  if (!autoEnabled) return 'Auto off';
  const pct = Math.round(getPerfGovernorScale() * 100);
  const gate = getPerfGovernorFxGate();
  const cuts: string[] = [];
  if (!gate.allowGodRays) cuts.push('rays');
  if (!gate.allowSsao) cuts.push('ssao');
  if (!gate.allowShadows) cuts.push('shadows');
  if (!gate.allowWeather) cuts.push('weather');
  return cuts.length ? `Auto ${pct}% −${cuts.join('/')}` : `Auto ${pct}%`;
}
