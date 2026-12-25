export const SITE_URL = 'https://animastage-lite.app';

export const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.webmmd.suite';

export const ANDROID_RELEASE = {
  version: '1.5.1',
  versionCode: 14,
  buildLabel: 'Android',
  minAndroid: 'Android 7.0+ (API 24)',
  orientation: 'Portrait and landscape',
  packageId: 'com.webmmd.suite',
  privacyPolicyUrl: `${SITE_URL}/privacy-policy.html`,
  playStore: {
    status: 'published' as const,
    url: GOOGLE_PLAY_URL,
  },
  /** Shared with web — shown on landing for both platforms. */
  whatsNew: [
    'One workspace for touch and desktop, with an empty scene on startup',
    'Loop any frame range or play it once at 0.25× to 2× speed',
    'Name markers, save camera views and pin tools in More',
    'Edit precise transforms and switch between VMD clips',
    'Import PMX directly or open a ZIP with textures and effects',
    'Frame the selected model, reset the camera and adjust orbit speed',
    'Lighter previews, queued texture loading and fewer duplicate reads',
    'Rotate between portrait and landscape on Android',
  ],
  highlights: [
    'Open, import, edit and export',
    'Shared web and Android editor',
    'PMX/PMD/VMD + GLB, frame markers, Scene Studio, Cinematic FX',
    'Director Workflow, Smart Pose, mocap 2.0, Path Tracer Lab',
    'Client-side only — files stay on your device, no account',
  ],
  requirements: [
    'Use either portrait or landscape in the app',
    'Install from Google Play',
    'Use a WebGL2-capable device with 4 GB+ RAM for heavy PMX',
    'Chrome-based WebView — best on Android 10+',
  ],
  installSteps: [
    'Open Google Play and search for AnimaStage Lite, or use the button on this page.',
    'Tap Install and wait for the download to finish.',
    'Launch the app to open the studio.',
    'Tap Import for models, Camera for saved views and More to search tools.',
  ],
} as const;

export function isPlayStorePublished(): boolean {
  return (
    ANDROID_RELEASE.playStore.status === 'published' &&
    ANDROID_RELEASE.playStore.url != null
  );
}

export function getGooglePlayUrl(): string {
  return ANDROID_RELEASE.playStore.url ?? GOOGLE_PLAY_URL;
}
