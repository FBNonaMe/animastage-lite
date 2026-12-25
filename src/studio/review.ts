import type { CameraSnapshot } from '../types';

export const rates = [0.25, 0.5, 1, 1.5, 2];
export interface ReviewSettings {
  rate: number;
  loop: boolean;
  inFrame: number;
  outFrame: number | null;
  markers: { frame: number; name: string }[];
  views: { name: string; camera: CameraSnapshot }[];
}

export const defaultReview: ReviewSettings = {
  rate: 1, loop: true, inFrame: 0, outFrame: null, markers: [], views: [],
};

export function clampFrame(frame: number, max: number) {
  return Number.isFinite(frame) ? Math.min(max, Math.max(0, Math.round(frame))) : 0;
}

export function reviewBounds(review: ReviewSettings, max: number) {
  const end = clampFrame(review.outFrame ?? max, max);
  return { start: Math.min(clampFrame(review.inFrame, max), end), end };
}

export function advancePreview(frame: number, step: number, max: number, review: ReviewSettings) {
  const { start, end } = reviewBounds(review, max);
  const next = (frame < start || frame >= end + 1 ? start : frame) + step * review.rate;
  if (!review.loop && next >= end) return { frame: end, stopped: true };
  return { frame: start + (next - start) % (end - start + 1), stopped: false };
}

function validCamera(camera?: CameraSnapshot) {
  return camera && [camera.position, camera.target, camera.rotation].every(x =>
    Array.isArray(x) && x.length === 3 && x.every(n => Number.isFinite(n) && Math.abs(n) < 1e7))
    && Number.isFinite(camera.fov) && camera.fov > 0 && camera.fov < 180;
}

export function normalizeReview(value: ReviewSettings | undefined, max: number): ReviewSettings {
  if (!value) return defaultReview;
  const { start, end } = reviewBounds(value, max);
  const markers = new Map<number, string>();
  if (Array.isArray(value.markers)) {
    for (const m of value.markers.slice(0, 256)) {
      if (Number.isFinite(m?.frame) && typeof m.name === 'string') {
        markers.set(clampFrame(m.frame, max), m.name.slice(0, 48));
      }
    }
  }
  return {
    rate: rates.includes(value.rate) ? value.rate : 1,
    loop: value.loop !== false,
    inFrame: start, outFrame: value.outFrame == null ? null : end,
    markers: Array.from(markers, ([frame, name]) => ({ frame, name })).sort((a, b) => a.frame - b.frame),
    views: Array.isArray(value.views) ? value.views.slice(0, 24)
      .filter(v => validCamera(v?.camera) && typeof v.name === 'string')
      .map(v => ({ name: v.name.slice(0, 48), camera: v.camera })) : [],
  };
}

export function addMarker(r: ReviewSettings, frame: number) {
  if (r.markers.length >= 256 || r.markers.some(m => m.frame === frame)) return r;
  const markers = [...r.markers, { frame, name: 'Mark ' + frame }].sort((a, b) => a.frame - b.frame);
  return { ...r, markers };
}
