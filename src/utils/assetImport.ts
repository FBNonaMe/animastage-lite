import { isMobileRuntime } from './platform';
import JSZip from 'jszip';
import { isStylePackBundle } from '../stylePacks/validate';
import {
  inferAssetKindFromName,
  sortByAssetKind,
} from './assetModelKind';
import {
  buildFileMapFromFiles,
  classifyVmdFiles,
  createAssetBundleLoadingManager,
  getFileRelativePath,
  processVmdFiles,
  type ProcessedMMDFiles,
  type ProcessedVmdFiles,
} from './mmdFiles';

export const ASSET_TEX_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'bmp',
  'tga',
  'webp',
  'gif',
  'ktx',
  'ktx2',
  'dds',
  'tif',
  'tiff',
  'exr',
  'spa',
  'sph',
]);

/** Character + map mesh formats (mmd_rtx ingest). */
export const ASSET_MODEL_EXTS = new Set(['pmx', 'pmd', 'fbx', 'glb', 'gltf', 'obj', 'vrm']);

/** MMD characters — load into MMDModelWrapper. */
export const MMD_CHARACTER_EXTS = new Set(['pmx', 'pmd']);

/** Generic 3D assets — FBX / GLB / GLTF / VRM / OBJ (+ sidecar textures). */
export const GENERIC_MODEL_EXTS = new Set(['fbx', 'glb', 'gltf', 'vrm', 'obj']);

/** @deprecated use GENERIC_MODEL_EXTS */
export const FBX_CHARACTER_EXTS = new Set(['fbx']);

export interface AssetBundleStats {
  total: number;
  models: number;
  mmdCharacters: number;
  genericModels: number;
  textures: number;
  mtls: number;
  vmds: number;
  hdrs: number;
}

export interface IngestedAssetBundle {
  all: File[];
  models: File[];
  mmdCharacters: File[];
  genericModels: File[];
  textures: File[];
  mtls: File[];
  hdrs: File[];
  vmds: File[];
  stats: AssetBundleStats;
}

export type ProcessedImportResult =
  | {
      kind: 'characters';
      models: ProcessedMMDFiles[];
      hdrFiles: File[];
      stats: AssetBundleStats;
      skippedFormats: string[];
    }
  | { kind: 'vmd_only'; vmd: ProcessedVmdFiles }
  | { kind: 'hdr_only'; hdrFiles: File[] }
  | { kind: 'style_pack' };

function fileRelPath(file: File): string {
  const rel = getFileRelativePath(file);
  return rel.replace(/\\/g, '/').toLowerCase();
}

/** Extension from relative path or filename — handles nested ZIP paths and .PMX casing. */
export function getAssetExtension(file: File): string {
  const paths = [fileRelPath(file), file.name.trim()].map((p) =>
    p.replace(/\\/g, '/').trim().toLowerCase()
  );
  for (const path of paths) {
    if (!path) continue;
    if (path.endsWith('.pmx')) return 'pmx';
    if (path.endsWith('.pmd')) return 'pmd';
    if (path.endsWith('.fbx')) return 'fbx';
    if (path.endsWith('.glb')) return 'glb';
    if (path.endsWith('.gltf')) return 'gltf';
    if (path.endsWith('.obj')) return 'obj';
    if (path.endsWith('.vrm')) return 'vrm';
    if (path.endsWith('.vmd')) return 'vmd';
    if (path.endsWith('.hdr')) return 'hdr';
    if (path.endsWith('.zip')) return 'zip';
    const base = path.split('/').pop() ?? path;
    const dot = base.lastIndexOf('.');
    if (dot > 0) return base.slice(dot + 1);
  }
  return '';
}

function isZipEntryJunk(relPath: string): boolean {
  const rel = relPath.replace(/\\/g, '/');
  const parts = rel.split('/').filter(Boolean);
  if (parts.length === 0) return true;
  if (parts.some((p) => p === '__MACOSX' || p === '.DS_Store')) return true;
  if (parts.some((p) => p.startsWith('._'))) return true;
  return false;
}

async function looksLikeZipArchive(file: File): Promise<boolean> {
  if (/\.zip$/i.test(file.name) || /\.zip$/i.test(fileRelPath(file))) return true;
  try {
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    return head[0] === 0x50 && head[1] === 0x4b;
  } catch {
    return false;
  }
}

function genericModelFormat(file: File): 'fbx' | 'gltf' | 'obj' {
  const ext = getAssetExtension(file);
  if (ext === 'fbx') return 'fbx';
  if (ext === 'obj') return 'obj';
  return 'gltf';
}

function modelSortKey(file: File): string {
  const depth = fileRelPath(file).split('/').length;
  return `${String(depth).padStart(4, '0')}:${file.name.toLowerCase()}`;
}

// Bound the entire import, including nested archives. Read sequentially so dozens
// of large images never decompress at the same time on Android.
function archiveBudget() {
  return { bytes: (isMobileRuntime() ? 384 : 1024) * 1024 ** 2, entries: 5000 };
}

export async function extractZipToFiles(file: File, budget = archiveBudget()): Promise<File[]> {
  if (file.size > budget.bytes) throw new Error('ZIP too large. Select the model and its textures separately.');
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer(), {
      decodeFileName: bytes => {
        const raw = Array.isArray(bytes) ? Uint8Array.from(bytes, Number) : new Uint8Array(bytes);
        try { return new TextDecoder('utf-8', { fatal: true }).decode(raw); }
        catch { return new TextDecoder('shift_jis').decode(raw); }
      },
    });
  } catch {
    throw new Error('Cannot open ZIP. Check the archive and remove password protection.');
  }
  const out: File[] = [];
  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir || isZipEntryJunk(path)) continue;
    const rel = path.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!rel) continue;
    const limitError = () => new Error('ZIP exceeds the memory budget. Select fewer files or one model folder.');
    if (--budget.entries < 0) throw limitError();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    await new Promise<void>((resolve, reject) => {
      const stream = (entry as JSZip.JSZipObject & {
        internalStream(type: 'uint8array'): JSZip.JSZipStreamHelper<Uint8Array>;
      }).internalStream('uint8array');
      stream.on('data', chunk => {
        budget.bytes -= chunk.byteLength;
        if (budget.bytes < 0) {
          stream.pause();
          reject(limitError());
        } else chunks.push(chunk as Uint8Array<ArrayBuffer>);
      });
      stream.on('error', reject);
      stream.on('end', resolve);
      stream.resume();
    });
    const item = new File(chunks, rel.split('/').pop() || rel, {type:'application/octet-stream'});
    Object.defineProperty(item, '_mmdRelativePath', { value: rel });
    out.push(item);
  }
  return out;
}

/** Expand top-level and nested .zip archives; leave other files as-is. */
async function expandAllArchives(
  files: File[],
  onProgress?: (message: string) => void
): Promise<File[]> {
  const all: File[] = [];
  const queue = [...files];
  const budget = archiveBudget();

  while (queue.length > 0) {
    const file = queue.shift()!;
    if (getAssetExtension(file) === 'zip' || (!getAssetExtension(file) && await looksLikeZipArchive(file))) {
      onProgress?.(`Extracting ${file.name}…`);
      const extracted = await extractZipToFiles(file, budget);
      if (extracted.length === 0) {
        throw new Error(
          `"${file.name}" is empty or contains no usable files. Ensure the archive includes a .pmx or .pmd model.`
        );
      }
      queue.push(...extracted);
      continue;
    }
    all.push(file);
  }

  return all;
}

/**
 * Classify dropped / folder / zip files (ported from mmd_rtx ingestAssetBundle).
 */
export async function ingestAssetBundle(
  files: File[],
  onProgress?: (message: string) => void
): Promise<IngestedAssetBundle> {
  const all = await expandAllArchives(files, onProgress);

  const models: File[] = [];
  const textures: File[] = [];
  const mtls: File[] = [];
  const hdrs: File[] = [];
  const vmds: File[] = [];

  for (const f of all) {
    const ext = getAssetExtension(f);
    if (ASSET_MODEL_EXTS.has(ext)) models.push(f);
    else if (ext === 'mtl') mtls.push(f);
    else if (ASSET_TEX_EXTS.has(ext)) textures.push(f);
    else if (ext === 'vmd') vmds.push(f);
    else if (ext === 'hdr') hdrs.push(f);
  }

  models.sort((a, b) => modelSortKey(a).localeCompare(modelSortKey(b)));

  const seenModel = new Set<string>();
  const uniqueModels = models.filter((f) => {
    const key = fileRelPath(f) || f.name.toLowerCase();
    if (seenModel.has(key)) return false;
    seenModel.add(key);
    return true;
  });

  const mmdCharacters = uniqueModels.filter((f) => MMD_CHARACTER_EXTS.has(getAssetExtension(f)));
  const genericModels = uniqueModels.filter((f) => GENERIC_MODEL_EXTS.has(getAssetExtension(f)));

  return {
    all,
    models: uniqueModels,
    mmdCharacters,
    genericModels,
    textures,
    mtls,
    hdrs,
    vmds,
    stats: {
      total: all.length,
      models: uniqueModels.length,
      mmdCharacters: mmdCharacters.length,
      genericModels: genericModels.length,
      textures: textures.length,
      mtls: mtls.length,
      vmds: vmds.length,
      hdrs: hdrs.length,
    },
  };
}


function vmdUrlsForFiles(
  motionFiles: File[],
  fileMap: Record<string, string>
): { vmdBlobUrls: string[]; vmdFileNames: string[] } {
  return {
    vmdBlobUrls: motionFiles.map((f) => `${fileMap[f.name.toLowerCase()]}#${f.name}`),
    vmdFileNames: motionFiles.map((f) => f.name),
  };
}

function distributeMotionVmds(
  modelCount: number,
  motionFiles: File[],
  fileMap: Record<string, string>
): { vmdBlobUrls: string[]; vmdFileNames: string[] }[] {
  const slots = Array.from({ length: modelCount }, () => ({
    vmdBlobUrls: [] as string[],
    vmdFileNames: [] as string[],
  }));
  if (modelCount === 0) return slots;
  if (modelCount === 1) {
    const one = vmdUrlsForFiles(motionFiles, fileMap);
    slots[0] = one;
    return slots;
  }
  // One shared dance for the whole cast — assign to every character.
  if (motionFiles.length === 1) {
    const shared = vmdUrlsForFiles(motionFiles, fileMap);
    for (let i = 0; i < modelCount; i++) slots[i] = { ...shared };
    return slots;
  }
  motionFiles.forEach((file, i) => {
    const slot = i % modelCount;
    slots[slot].vmdBlobUrls.push(`${fileMap[file.name.toLowerCase()]}#${file.name}`);
    slots[slot].vmdFileNames.push(file.name);
  });
  return slots;
}

/**
 * Full import: zip extract, format split, multi-PMX, shared textures/VMDs.
 */
export async function processImportedAssets(
  files: File[],
  onProgress?: (message: string) => void
): Promise<ProcessedImportResult | { error: string }> {
  if (files.length === 0) {
    return { error: 'No files provided.' };
  }

  const bundle = await ingestAssetBundle(files, onProgress);
  const { mmdCharacters, genericModels, models, hdrs, vmds, all, stats } = bundle;
  const characterCount = mmdCharacters.length + genericModels.length;

  if (!characterCount && !vmds.length && !hdrs.length && isStylePackBundle(all)) {
    return { kind: 'style_pack' };
  }

  if (characterCount === 0 && vmds.length === 0 && hdrs.length === 0) {
    const nonCharacter = models.filter(
      (f) =>
        !MMD_CHARACTER_EXTS.has(getAssetExtension(f)) &&
        !GENERIC_MODEL_EXTS.has(getAssetExtension(f))
    );
    if (nonCharacter.length > 0) {
      return {
        error:
          'Found unsupported mesh format. Use .pmx/.pmd/.fbx/.glb/.gltf/.vrm/.obj with textures in the same folder/ZIP.',
      };
    }
    const extHint = [...new Set(all.map(getAssetExtension).filter(Boolean))].slice(0, 10);
    const hint =
      extHint.length > 0
        ? ` Found ${stats.total} file(s) — types: ${extHint.join(', ')}.`
        : stats.total > 0
          ? ` Found ${stats.total} file(s) but none are .pmx/.pmd/.fbx/.glb/.gltf/.vrm/.obj.`
          : '';
    return {
      error: `Please drop at least one model file (.pmd, .pmx, .fbx, .glb, .gltf, .vrm, or .obj) with textures.${hint}`,
    };
  }

  if (characterCount === 0 && vmds.length > 0) {
    const vmd = await processVmdFiles(vmds);
    if ('error' in vmd) return vmd;
    return { kind: 'vmd_only', vmd };
  }

  if (characterCount === 0 && hdrs.length > 0) {
    return { kind: 'hdr_only', hdrFiles: hdrs };
  }

  // Reject invalid headers before allocating any object URLs or changing the scene.
  for (const model of mmdCharacters) {
    const header = new Uint8Array(await model.slice(0, 17).arrayBuffer());
    const pmx = getAssetExtension(model) === 'pmx';
    const magic = String.fromCharCode(...header.slice(0, pmx ? 4 : 3));
    if (model.size < 64 || magic !== (pmx ? 'PMX ' : 'Pmd')) {
      return { error: `${model.name} — invalid or incomplete MMD file.` };
    }
    if (pmx && (header[8] !== 8 || header[9] > 1 || header[10] > 4 ||
        header.slice(11).some(n => ![1, 2, 4].includes(n)))) {
      return { error: `${model.name} — unsupported PMX header.` };
    }
  }
  const fileMap = buildFileMapFromFiles(all);
  const urlFor = (file: File) => fileMap[fileRelPath(file)] ?? fileMap[file.name.toLowerCase()];
  const { motionVmds: motionSources, cameraVmd } = await classifyVmdFiles(vmds);

  const manager = createAssetBundleLoadingManager(fileMap);
  const vmdPerMmd = distributeMotionVmds(mmdCharacters.length, motionSources, fileMap);

  const cameraVmdBlobUrl = cameraVmd
    ? `${fileMap[cameraVmd.name.toLowerCase()]}#${cameraVmd.name}`
    : null;

  const processedMmd: ProcessedMMDFiles[] = mmdCharacters.map((modelFile, index) => {
    const { vmdBlobUrls, vmdFileNames } = vmdPerMmd[index] ?? {
      vmdBlobUrls: [],
      vmdFileNames: [],
    };
    const attachCamera = index === 0;
    return {
      name: modelFile.name.replace(/\.[^/.]+$/, ''),
      blobUrl: `${urlFor(modelFile)}#${modelFile.name}`,
      modelFileName: modelFile.name,
      modelFormat: 'mmd' as const,
      modelByteSize: modelFile.size,
      contentFingerprint: fileRelPath(modelFile) + ':' + modelFile.size,
      assetKind: inferAssetKindFromName(modelFile.name),
      manager,
      fileMap,
      vmdBlobUrls,
      vmdFileNames,
      cameraVmdBlobUrl: attachCamera ? cameraVmdBlobUrl : null,
      cameraVmdFileName: attachCamera ? (cameraVmd?.name ?? null) : null,
      hasCameraVmd: attachCamera && Boolean(cameraVmd),
    };
  });

  const processedGeneric: ProcessedMMDFiles[] = genericModels.map((modelFile) => ({
    name: modelFile.name.replace(/\.[^/.]+$/, ''),
    blobUrl: `${urlFor(modelFile)}#${modelFile.name}`,
    modelFileName: modelFile.name,
    modelByteSize: modelFile.size,
    contentFingerprint: `${modelFile.name.toLowerCase()}:${modelFile.size}`,
    modelFormat: genericModelFormat(modelFile),
    assetKind: inferAssetKindFromName(modelFile.name),
    manager,
    fileMap,
    vmdBlobUrls: [],
    vmdFileNames: [],
    cameraVmdBlobUrl: null,
    cameraVmdFileName: null,
    hasCameraVmd: false,
  }));

  const processed = sortByAssetKind([...processedMmd, ...processedGeneric]);

  if (genericModels.length > 0 && motionSources.length > 0 && mmdCharacters.length === 0) {
    console.warn(
      '[Import] .vmd motions apply to MMD (.pmx/.pmd) models only — FBX/GLTF use embedded animations.'
    );
  }

  if (stats.textures > 0 && genericModels.length > 0) {
    console.info(
      `[Import] Bundle: ${genericModels.length} model(s), ${stats.textures} texture(s), ${stats.mtls} MTL — sidecar files linked via folder map.`
    );
  }

  const skippedFormats = models
    .filter(
      (f) =>
        !MMD_CHARACTER_EXTS.has(getAssetExtension(f)) &&
        !GENERIC_MODEL_EXTS.has(getAssetExtension(f))
    )
    .map((f) => f.name);

  return {
    kind: 'characters',
    models: processed,
    hdrFiles: hdrs,
    stats,
    skippedFormats,
  };
}
