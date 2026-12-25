import assert from 'node:assert/strict';
import { addMarker, advancePreview, defaultReview, normalizeReview, reviewBounds } from '../src/studio/review.ts';
import { parseSceneJson } from '../src/product/scene/codec.ts';

const range = { ...defaultReview, inFrame: 12, outFrame: 42, rate: 2 };
assert.deepEqual(advancePreview(41, 1, 120, range), { frame: 12, stopped: false });
assert.deepEqual(advancePreview(12, 31 * 7, 120, range), { frame: 12, stopped: false });
assert.deepEqual(advancePreview(41.5, 2, 120, { ...range, loop: false }), { frame: 42, stopped: true });
assert.deepEqual(advancePreview(1, 0.25, 120, range), { frame: 12.5, stopped: false });
assert.deepEqual(advancePreview(120, 1, 120, defaultReview), { frame: 0, stopped: false });
assert.deepEqual(reviewBounds(range, 10), { start: 10, end: 10 });
assert.deepEqual(advancePreview(10, 100, 10, range), { frame: 10, stopped: false });
const marked = addMarker(addMarker(addMarker(defaultReview, 56), 2), 56);
assert.deepEqual(marked.markers.map(m => m.frame), [2, 56]);
const normalized = normalizeReview({ ...range, rate: -4, inFrame: -1, outFrame: 999,
  markers: [...marked.markers, {frame:NaN, name:'broken'}],
  views: [{name: 'incomplete', camera: null!}] }, 35);
assert.deepEqual(normalized.markers.map(m => m.frame), [2, 35]);
assert.equal(normalized.views.length, 0);
assert.equal(normalized.rate, 1);
assert.deepEqual(reviewBounds(normalized, 35), { start: 0, end: 35 });
assert.throws(() => parseSceneJson('{"format":"animastage","version":2}'));
assert.throws(() => parseSceneJson('{}'));
console.log('Playback ranges, invalid project rejection, review settings and marker checks passed.');
