# Third-Party Notices

Copyright (C) 2026 FBNonaMe and the AnimaStage Lite contributors.

The original AnimaStage Lite code is licensed under the GNU General Public
License, version 3 only (`GPL-3.0-only`). It comes without warranty. See
[the license](https://github.com/FBNonaMe/animastage-lite/blob/main/LICENSE)
or `LICENSE.txt` in a built distribution.
[Source code and build instructions](https://github.com/FBNonaMe/animastage-lite)
are available in the project repository. To reproduce a release, use its tag.

The license covers the code the maintainers have authority to license. It
does not relicense dependencies, files in `vendor/` or `_pro_ref/`, model
and motion data, other third-party assets, or the separate AnimaStage Pro
project. Preserve upstream notices and any file-specific terms. Before
redistributing a build, check the components it actually contains and
provide corresponding source for the covered code, including modifications.

## Runtime dependencies

The dependency versions are pinned in `package-lock.json`. See the installed
packages for their complete license texts. The editor uses React and Three.js,
the MMD parser from three-stdlib (adapted at build time by
`vite-plugins/studioPmx.ts`), and [Ammo.js](https://github.com/kripken/ammo.js)
for Bullet physics under `public/ammo/`. The installation script adds
guards for orphaned curves to the Three.js and three-stdlib FBX loaders.

## reze-design

- **Project:** [AmyangXYZ/reze-design](https://github.com/AmyangXYZ/reze-design)
- **License:** GNU Affero General Public License v3.0 (AGPL-3.0)
- **Usage in AnimaStage:** Architectural reference only (Director workflow, effect registry patterns, timeline UX).
- **Policy:** Do **not** copy AGPL source code, WGSL shaders, or verbatim UI into this repository.
  Implement features as clean-room code following AnimaStage conventions.

## reze-engine

- **Project:** [AmyangXYZ/reze-engine](https://github.com/AmyangXYZ/reze-engine)
- **License:** MIT
- **Usage in AnimaStage:** Optional runtime dependency for future WebGPU / VMD / physics experiments.
- **Policy:** May be added as an npm dependency when wired behind a feature flag.
  Include MIT copyright notice in this file when the dependency is added to `package.json`.
- **Director flag:** `sceneDirector.rezeEngineEnabled` prefers WebGPU for Scene FX when the browser supports it.
  This is a clean-room integration path — not a copy of AGPL reze-design.

## AnimaStage original modules

Scene Studio 2.0, Visual Quality 2.0, AI Scene Director, Animation Library, and Director Workflow
are original AnimaStage implementations unless otherwise noted in source file headers.

## AnimaStage Standalone components

The Vite alias `@standalone` resolves to `vendor/animastage-standalone/`.
The production build includes optional modules through dynamic imports in
`src/render/animeNpr/animeNprRuntime.ts` and `src/pathTracer/oidn/OidnClient.ts`.
The StarRailNPRShader port retains its upstream GPL-3.0-or-later grant.
Copyright (C) 2023 Stalo. The Ray-MMD adapters retain the
[MIT notice](https://github.com/FBNonaMe/animastage-lite/blob/main/vendor/animastage-standalone/assets/effects-library/licenses/ray-mmd-MIT.txt).

See the [Standalone acknowledgements](https://github.com/FBNonaMe/animastage-lite/blob/main/vendor/animastage-standalone/THIRD_PARTY_NOTICES.standalone.md)
for provenance and project links. Web builds also include
`THIRD_PARTY_NOTICES.standalone.md` and `ray-mmd-MIT.txt`.

| Component | License | Notes |
|-----------|---------|-------|
| StarRailNPRShader (anime-npr) | GPL-3.0-or-later | Optional shader port loaded by the editor |
| Ray-MMD 1.5.2 archive | MIT | Source archive + WebGL adapters in effects-library |
| Ray-MMD 1.5.2 (color grading adapter) | MIT | Ported to `src/postfx/rayMmd/` — see standalone bundle `assets/effects-library/` |
| OIDN WASM | Intel OIDN license | Denoise helper for path tracer experiments |
| reze-engine NPR helpers | MIT | Deep Space theme helpers |
