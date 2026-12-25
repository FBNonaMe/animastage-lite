# AnimaStage Lite 1.5.1 · build 14

Use **AnimaStage-Lite-v1.5.1-14.aab** for Google Play. This build replaces build 13 for the automatic protection SDK check. The earlier files are retained for reference.

| Setting | Verified value |
| --- | --- |
| Package | com.webmmd.suite |
| Version name | 1.5.1 |
| Version code | 14 |
| Minimum | Android 7.0 (API 24) |
| Target | API 36 |
| Debuggable / test only | Both disabled |
| Upload certificate | Same as build 13 |

Android 6.0 devices are excluded from this update. The website archive contains the updated Android requirements.

Local checks passed for the signed release bundle, bundletool validation and manifest dump, strict JAR signature verification pinned to the preceding upload certificate, universal APK generation, APK signature verification and comparison of the shared web assets. Only the signed AAB is intended for Play Console. The local verification APK was generated with a debug identity.

For compatibility with streaming JAR readers, the distribution ZIP places META-INF/MANIFEST.MF and the signing metadata first. All 722 files, including the three signature-related files, are byte-for-byte identical to the Gradle output after decompression. Strict verification against the preceding build passed without warnings.

The Play Console checks for code availability, account status, automatic protection and acceptance have not been run. Nothing has been uploaded or published.
