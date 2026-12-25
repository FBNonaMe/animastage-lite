import { clampFrame, normalizeReview } from '../../studio/review';
import type { AppState } from '../../types';
import type { AnimaStageScene } from './types';
import { qualityModeToPatch } from './qualityMode';
import { getCameraTemplateId } from '../templates/cameraPresets';
import { DEFAULT_SCENE_COMPOSER, normalizeSceneComposerLights } from '../../sceneComposer';

export interface RestoreSceneOptions {
  viewerSafe?: boolean;
}

/**
 * Restore scene document into AppState via public state shape only.
 * Does not touch VMD evaluation, physics stepping, or render loop.
 */
export function deserializeScene(
  prev: AppState,
  scene: AnimaStageScene,
  options?: RestoreSceneOptions
): AppState {
  const viewerSafe = options?.viewerSafe ?? false;
  const qPatch = qualityModeToPatch(scene.settings.quality, viewerSafe);
  const storedComposer = scene.studio?.sceneComposer;
  const sceneComposer = storedComposer
    ? {
        ...DEFAULT_SCENE_COMPOSER,
        ...storedComposer,
        lights: normalizeSceneComposerLights(storedComposer.lights),
        effectLevels: {
          ...DEFAULT_SCENE_COMPOSER.effectLevels,
          ...storedComposer.effectLevels,
        },
      }
    : prev.sceneComposer;

  const maxFrames = Number.isFinite(scene.settings.maxFrames) ? Math.max(1, Math.round(scene.settings.maxFrames)) : 120;
  const available = new Set(scene.models);
  const models = prev.models.map((m, i) => {
    const saved = [...available].find(x => x.id === m.id) ??
      (m.modelFileName ? [...available].find(x => x.modelFileName === m.modelFileName) : undefined) ??
      (!scene.models[i]?.modelFileName && available.has(scene.models[i]) ? scene.models[i] : undefined);
    if (!saved) return m;
    available.delete(saved);
    const [px, py, pz] = saved.position;
    const [rotationX, rotationY, rotationZ] = saved.rotation ?? [0, 0, 0];
    const motion = scene.motions?.find(x => x.modelId === saved.id);
    const index = motion?.vmd ? m.vmdFileNames?.indexOf(motion.vmd) ?? -1 : -1;
    return {
      ...m,
      name: saved.name,
      visible: saved.visible ?? m.visible,
      rotationX, rotationY, rotationZ,
      worldScale: saved.scale ?? 1,
      activeVmdIndex: index >= 0 ? index : m.activeVmdIndex,
      vmdPlaybackEnabled: motion?.enabled ?? m.vmdPlaybackEnabled,
      motionSpeed: motion?.speed ?? m.motionSpeed,
      motionLoop: motion?.loop ?? m.motionLoop,
      motionOffsetFrames: motion?.timeOffset ?? m.motionOffsetFrames,
      keyframes: saved.keyframes,
      morphs: saved.morphs,
      bones: saved.bones,
      activeTemplateId: saved.activeTemplateId,
      positionX: px,
      positionY: py,
      positionZ: pz,
      clipDirty: true,
    };
  });
  const objects = prev.objects.map(o => {
    const m = models.find(x => x.id === o.id);
    return m ? { ...o, name: m.name, visible: m.visible } : o;
  });
  const cameraLinked = !!prev.cameraVmdBlobUrl && !!scene.camera.cameraVmdFileName &&
    scene.camera.cameraVmdFileName === prev.cameraVmdFileName;

  return {
    ...prev,
    maxFrames, objects,
    review: normalizeReview(scene.settings.review, maxFrames),
    currentFrame: clampFrame(scene.settings.currentFrame, maxFrames),
    cameraMode: scene.camera.mode,
    cameraKeyframes: scene.camera.keyframes,
    cameraVmdFileName: cameraLinked ? prev.cameraVmdFileName : null,
    cameraVmdBlobUrl: cameraLinked ? prev.cameraVmdBlobUrl : null,
    hasCameraVmd: cameraLinked,
    visualFx: {
      ...scene.fx.visualFx,
      bloomEnabled: viewerSafe ? false : scene.fx.bloom,
      dofEnabled: viewerSafe ? false : scene.fx.dof,
      ...(viewerSafe ? qPatch.visualFxPatch : {}),
    },
    characterQuality: viewerSafe ? 'standard' : scene.settings.characterQuality,
    physicsMode: viewerSafe ? 'playtime' : scene.settings.physicsMode,
    mmdLite: { ...scene.settings.mmdLite },
    rtxModeEnabled: viewerSafe ? false : scene.fx.rtxModeEnabled,
    models,
    isPlaying: viewerSafe,
    exportMetadata: scene.exportMetadata ?? prev.exportMetadata ?? null,
    sceneStudio: scene.studio?.sceneStudio ?? prev.sceneStudio,
    sceneDirector: scene.studio?.sceneDirector ?? prev.sceneDirector,
    sceneComposer,
    dynamicSky: scene.studio?.dynamicSky ?? prev.dynamicSky,
    sceneBackground: scene.studio?.sceneBackground ?? prev.sceneBackground,
    sceneHdr: scene.studio?.sceneHdr ?? prev.sceneHdr,
  };
}

export function getCameraTemplateForScene(scene: AnimaStageScene): string | null {
  return getCameraTemplateId(scene.camera.preset);
}
