# AnimaStage Lite 1.5.1 · build 13

Package `com.webmmd.suite`. Android min SDK 23, target SDK 36.

## English release notes

- One English workspace for desktop, portrait and landscape.
- Search and pin tools in More. Press Ctrl+K or Cmd+K to search.
- Step by frame, add named markers and preview a range once or in a loop at five speeds.
- Save camera views and edit position, rotation and scale.
- Solo a model, switch VMD clips and restore previous saves.
- Improved startup, project recovery and handling of damaged imports.

## Google Play upload

Use **AnimaStage-Lite-v1.5.1-13.aab** (19,864,592 bytes). This file is signed with the existing upload key. No key or signing configuration was changed. No upload was performed.

- Upload certificate SHA-256 `B9:19:39:6D:00:9A:9A:9B:39:AE:0B:CF:A7:AA:A7:34:96:48:BD:C2:A3:77:87:64:68:2F:31:DB:25:13:0B:C7`
- Signed bundle SHA-256 `cb2fb6971609130e2e1fdfed510ff67e8694fde57f1adccd5542b0dea773faa5`
- All 719 payload entries match the verified unsigned input. The signature matches the certificates from versions 1.2.3 (6), 1.3.0 (7), 1.4.0 (9) and 1.4.0 (10).
- JDK 21 jarsigner in strict mode passed with the previous build 10 certificate as the trust anchor. The upload certificate is self-signed and valid through 2053-10-09. The JAR signature has no external timestamp.
- bundletool 1.17.1 validated the signed bundle. The base manifest has the expected version and package with debuggable and testOnly off. The universal APK generated locally from the signed bundle passed apksigner verification. This diagnostic APK uses a debug identity and is excluded from the release folder.
- These are local checks. Play Console confirms availability of version code 13, the registered upload certificate and release eligibility.

## Files

- `AnimaStage-Lite-v1.5.1-13-web.zip` contains the static website. Extract to the site root. Keep the third-party notices and vendor licenses. Use the included routing files or configure the host to serve index.html for application routes.
- `AnimaStage-Lite-v1.5.1-13-debug.apk` is for testing only. Use a separate test device or emulator. Android can reject installation over a store build with a different signing identity.
- `AnimaStage-Lite-v1.5.1-13-unsigned.aab` is the original build input retained for reproducibility. Use the signed AAB above for Play Console.
- `AnimaStage-Lite-v1.5.1-13-SHA256.txt` lists checksums of the signed AAB, unsigned input, debug APK and website.

## Project files

Save stores scene edits in an .animastage document. Keep original model, texture, motion and background files. Import the matching assets before opening a saved project. On Android, Save uses Documents/mmd-exports and the system share sheet. Previous saves can display up to five small versions when device storage permits. Keep separate copies of important work.

## Scope of verification

TypeScript, production web build, playback range and project validation tests, secondary motion, sparse morphs and visibility, wave 1 and 3, and mocap 2 checks. Browser tests used local PMX/PMD, ZIP, texture and VMD fixtures, a Russian browser locale and legacy interface preferences. Covered desktop, portrait and landscape. Static-site test loaded seven routes from the extracted web ZIP. The debug APK and unsigned release AAB were built in an isolated staging project and compared with the website. The installed Android Gradle plugin reports a compile SDK 36 compatibility warning. No Play Console check, store upload, physical phone benchmark or production rollout was performed.

## Android 16 emulator

During initial emulator boot, Android terminated the first app process because the Google Play Services fonts provider died. Android System UI also stalled in the file picker. After the system recovered, the app displayed the empty English editor. The Android picker loaded a test ZIP with a textured PMX and a separate VMD. The animated preview moved, Playback tools showed the advancing frame, and Save wrote a readable .animastage file to Documents/mmd-exports and opened the share sheet. The saved file referenced StudioReview13.vmd and frame 70 of 120. A second cold start after boot succeeded. The model in this device check was a small synthetic fixture without rigid bodies. Physics checks were separate. This run does not establish performance with complex characters on physical hardware.

All 272 shared application files matched byte for byte in the Android APK, AAB and website. APK verification succeeded. The release AAB was verified unsigned. See the adjacent SHA256 file for package checksums.
