# AnimaStage Lite

Build a MikuMikuDance (MMD) scene in a browser or on Android. Import a character, apply a motion, then loop just the frames you want to refine. The editor opens on an empty scene and processes model files locally. No account or API key is required for this workflow.

**[Open the studio](https://animastage-lite.app/app)** · [Google Play](https://play.google.com/store/apps/details?id=com.webmmd.suite) · [Web build 1.5.1](https://github.com/FBNonaMe/animastage-lite/raw/refs/heads/main/releases/v1.5.1/AnimaStage-Lite-v1.5.1-web.zip) · [Release notes](docs/releases/v1.5.1.md) · [Руководство на русском](STUDIO-1.5-RU.md)

[![AnimaStage Lite 1.5.1 timeline, with a character on a neon stage and keyframes under the viewport](store/assets/AnimaStage-Lite-1.5.1-Foldables-en-US/04-Outer-Timeline-2016x1260.png)](https://animastage-lite.app/app)

## Try a scene in three minutes

1. **Import a model.** Choose a PMX or PMD file and its textures, or open a ZIP with their original folder structure. On desktop you can also drop a folder onto the viewport.
2. **Add movement.** Select the character in **Scene**, import a VMD motion and press **Play**. Use **Frame** (`F`) to bring the character back into view.
3. **Review a cut.** Open **Playback tools**. Set the first and last frames, name a marker and switch between 0.25× and 2×. Save a camera view to compare poses from the same angle.
4. **Save your work.** Keep the source models, textures and motions with your `.animastage` file. Reimport those assets before opening the project. Choose **Export** for video. MP4 availability depends on the browser's encoder.

For the scene above, follow the [Nova sample walkthrough](store/assets/AnimaStage-Lite-1.5.1-source/README.md). It uses the included stage, character and silent 300-frame motion. Check the [content terms](#license-and-content) before redistributing assets.

## What's new in 1.5.1

| In the editor | What you can do |
| --- | --- |
| Shared desktop and touch workspace | Search **More** for a tool, pin it and reopen it in one tap. Press `Ctrl+K` to search on desktop. |
| Playback and camera | Step a single frame, loop a range, jump between named markers and recall saved views. |
| Scene editing | Enter exact transforms, switch VMD clips and recover an earlier saved edit. |
| PMX preview | Use lighter secondary motion on complex rigs. The simplified solver approximates hair and cloth movement and omits self-collisions. |

The [performance report](store/releases/AnimaStage-Lite-v1.5.1-QA-RU.md) covers a specific PMX model, two motion clips, desktop Chrome and an Android emulator. Rendering speed varies with the device, textures and rig.

## Run from source

Use Node.js 22.12+ or 24 LTS, npm and a browser with WebGL 2. For a smaller clone, fetch the latest revision only.

```sh
git clone --depth 1 https://github.com/FBNonaMe/animastage-lite.git
cd animastage-lite
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the local editor](http://127.0.0.1:3000/app). The home page is at `/` and shared scenes open at `/viewer`. For static hosting, serve `dist/` and send application routes to `index.html`. Serve static files directly.

```sh
npm run lint
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5199
```

The build copies license and attribution files to `dist/`. The install script patches the installed FBX loaders to handle orphaned animation curves. The `android/` directory is an older snapshot. Use [Google Play](https://play.google.com/store/apps/details?id=com.webmmd.suite) for the current Android app.

Optional cloud tools use separate services. Only enable them if you want to send data to the chosen provider. Vite exposes `VITE_*` values to the client. Keep private credentials out of deployed builds and pull requests.

## Project and community

[FBNonaMe](https://github.com/FBNonaMe) maintains Lite. The TypeScript and React editor supports both desktop and touch controls. Reports from both platforms help us test the importer, playback and rendering.

| Public measure | As of 30 December 2026 |
| --- | --- |
| [Google Play](https://play.google.com/store/apps/details?id=com.webmmd.suite) | 1,000+ downloads, the public store threshold |
| [GitHub release asset](https://api.github.com/repos/FBNonaMe/animastage-lite/releases/tags/v1.1.0FIX) | 105 downloads of `app-debug.apk` from `v1.1.0FIX` |

These counts cover different distribution channels and can include repeat downloads. Neither measures active users. There is no verified visitor count here for the [web studio](https://animastage-lite.app/app).

### Where to contribute

| Area | Start here |
| --- | --- |
| Editor layout and touch controls | [UnifiedStudio.tsx](src/studio/UnifiedStudio.tsx) |
| Looping, markers and saved views | [review.ts](src/studio/review.ts) |
| PMX parsing and physics | [PMX adapter](vite-plugins/studioPmx.ts) · [secondary motion](src/physics/pmxSecondaryMotion.ts) |
| Project files and recovery | [scene codec](src/product/scene/codec.ts) · [validation](src/stability/projectValidation.ts) |
| Regression tests | [scripts](scripts/) · [contributor guide](CONTRIBUTING.md) |

[Report a bug](https://github.com/FBNonaMe/animastage-lite/issues/new) · [Review pull requests](https://github.com/FBNonaMe/animastage-lite/pulls) · [Report a security issue privately](SECURITY.md)

## License and content

Copyright © 2026 FBNonaMe and the AnimaStage Lite contributors. The original Lite source code is free software under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`), distributed without warranty.

[Third-party notices](THIRD_PARTY_NOTICES.md) describe the licenses of bundled components. The code license grants no additional rights to models, motions, textures, audio, store artwork or other assets. Use material you have permission to share. [AnimaStage Pro](https://github.com/gtausa197-svg/AnimaStage-Pro) is a separate project.
