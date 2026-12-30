# Contributing to AnimaStage Lite

Small reproductions are especially useful for animation bugs. A single motion and a simple rig can reveal a playback problem that is hard to spot in a full scene.

## Report a problem

Search the [issue tracker](https://github.com/FBNonaMe/animastage-lite/issues) first. For security concerns, use the [private reporting process](SECURITY.md).

- Give the app version or commit, OS, browser or Android WebView version, and device or GPU.
- Describe what you imported, the exact steps, what you expected and what happened. For playback bugs, include the affected frame range and whether looping was enabled.
- Try a fresh scene. For broken textures, include a short directory listing that preserves file name case and relative paths.
- Share a small sample you have permission to publish. Remove personal paths, tokens and private project data from logs and screenshots.

## Develop locally

Use Node.js 22.12+ or 24 LTS. Fork the [repository](https://github.com/FBNonaMe/animastage-lite/fork), clone your fork, then start from the latest `main`.

```sh
git switch -c fix/short-description
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the editor](http://127.0.0.1:3000/app). Basic editing needs no credentials. Keep local configuration, keystores, build products and private assets out of Git.

## Check a change

```sh
npm run lint
npm test
npm run build
```

The lint command runs the project's TypeScript check. The test command covers validation, autosave history, motion capture, physics and playback ranges. Add a focused regression check under `scripts/` when changing those paths.

For a change to the editor, launch the production preview.

```sh
npm run preview -- --host 127.0.0.1 --port 5199
```

In another terminal, run the browser checks from the repository root. Use a Python virtual environment if possible.

```sh
python -m pip install playwright Pillow
python -m playwright install chromium
python scripts/studio-review-check.py
```

The script generates its own fixtures and checks desktop, portrait and landscape layouts. Set `CHROMIUM_PATH` to an existing Chromium executable or `STUDIO_CASE` to `desktop`, `phone` or `landscape` for one layout. A mobile browser viewport cannot verify a native Android build. For WebView or file picker issues, record the installed app version, device and OS. The Android source directory is an older snapshot.

## Open a pull request

1. Keep the change focused. Describe the original behavior, the fix and any trade-offs. Link the relevant issue.
2. Include the checks you ran, their results and anything you could not verify. Add before and after captures for visible changes when possible.
3. Review `git diff --cached`. Exclude unrelated lockfile churn, APKs, signing files, private keys and environment files.
4. For third-party work, include the source, version and license in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Preserve copyright notices. Discuss large dependencies or bundled assets before adding them.

By contributing original code you agree to license that contribution under [GPL-3.0-only](LICENSE). Only submit work you have the right to contribute.
