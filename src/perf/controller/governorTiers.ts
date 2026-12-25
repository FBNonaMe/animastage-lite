export interface LitePerfGovernorTier {
  /** DPR multiplier — 1.0 for all FX-only tiers; reduced only in last-resort tiers. */
  scale: number;
  /* Priority 2 — post-processing */
  allowGodRays: boolean;
  allowSsao: boolean;
  allowChromaticAberration: boolean;
  allowDof: boolean;
  /** Cap on bloom intensity (null = user value untouched). */
  bloomIntensityCap: number | null;
  /* Priority 3 — lighting */
  shadowScale: number;
  allowShadows: boolean;
  reflectionCap: number | null;
  /* Priority 4 — distant scene */
  allowWeather: boolean;
  allowParticles: boolean;
  /* Priority 5 — physics hint (consumed by adaptive physics) */
  reducePhysics: boolean;
}

/** Phone detection for the last-resort render-scale floor. */
function isPhoneDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const phone = /Android.+Mobile|iPhone|Mobile Safari/i.test(ua);
  const smallScreen =
    typeof screen !== 'undefined' && Math.min(screen.width, screen.height) < 768;
  return phone && smallScreen;
}

/** Hard floor for the adaptive render-scale multiplier — characters stay crisp. */
export function getMinGovernorRenderScale(): number {
  return isPhoneDevice() ? 0.85 : 0.9;
}

/** Back-compat export — absolute lowest scale any device may reach. */
export const MIN_GOVERNOR_RENDER_SCALE = 0.85;

const FULL: Omit<LitePerfGovernorTier, 'scale'> = {
  allowGodRays: true,
  allowSsao: true,
  allowChromaticAberration: true,
  allowDof: true,
  bloomIntensityCap: null,
  shadowScale: 1,
  allowShadows: true,
  reflectionCap: null,
  allowWeather: true,
  allowParticles: true,
  reducePhysics: false,
};

export const LITE_PERF_GOVERNOR_TIERS: LitePerfGovernorTier[] = [
  // T0 — full quality
  { scale: 1, ...FULL },
  // T1 — cheap post-FX wins: chromatic aberration + god rays
  { scale: 1, ...FULL, allowChromaticAberration: false, allowGodRays: false },
  // T2 — heavier post-FX: SSAO off, DOF off, bloom capped
  {
    scale: 1,
    ...FULL,
    allowChromaticAberration: false,
    allowGodRays: false,
    allowSsao: false,
    allowDof: false,
    bloomIntensityCap: 0.3,
  },
  // T3 — lighting: half shadow resolution, reflections trimmed
  {
    scale: 1,
    ...FULL,
    allowChromaticAberration: false,
    allowGodRays: false,
    allowSsao: false,
    allowDof: false,
    bloomIntensityCap: 0.3,
    shadowScale: 0.5,
    reflectionCap: 0.35,
  },
  // T4 — distant scene + physics: weather/particles off, shadows off, physics reduced
  {
    scale: 1,
    ...FULL,
    allowChromaticAberration: false,
    allowGodRays: false,
    allowSsao: false,
    allowDof: false,
    bloomIntensityCap: 0.25,
    shadowScale: 0.5,
    allowShadows: false,
    reflectionCap: 0.25,
    allowWeather: false,
    allowParticles: false,
    reducePhysics: true,
  },
  // T5 — LAST RESORT: first gentle render-scale step
  {
    scale: 0.95,
    ...FULL,
    allowChromaticAberration: false,
    allowGodRays: false,
    allowSsao: false,
    allowDof: false,
    bloomIntensityCap: 0.2,
    shadowScale: 0.5,
    allowShadows: false,
    reflectionCap: 0.2,
    allowWeather: false,
    allowParticles: false,
    reducePhysics: true,
  },
  // T6 — absolute floor (0.9 desktop/tablet, 0.85 phone)
  {
    scale: 0.9, // replaced at read time by getMinGovernorRenderScale()
    ...FULL,
    allowChromaticAberration: false,
    allowGodRays: false,
    allowSsao: false,
    allowDof: false,
    bloomIntensityCap: 0.2,
    shadowScale: 0.5,
    allowShadows: false,
    reflectionCap: 0.2,
    allowWeather: false,
    allowParticles: false,
    reducePhysics: true,
  },
];
