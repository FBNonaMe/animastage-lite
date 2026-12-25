import SeoHead from '../components/SeoHead';
import LandingSeoChrome from '../landing/LandingSeoChrome';
import OfficialProjectBlock from '../landing/OfficialProjectBlock';
import GooglePlayButton from '../landing/GooglePlayButton';
import { ANDROID_RELEASE, SITE_URL } from '../landing/officialProject';
import { buildOrganizationSchema, buildWebPageSchema } from '../landing/landingSchema';

const PAGE_URL = `${SITE_URL}/roadmap`;

const SEO = {
  title: 'Full Guide — Web Studio, Browser & Android | AnimaStage Lite',
  description:
    'Learn to import PMX and VMD files, navigate the camera, mark frames, save a project and export video on web and Android.',
  keywords:
    'AnimaStage web studio guide, MMD online tutorial, /app help, PMX browser upload, AnimaStage Android guide',
} as const;

interface RoadmapPageProps {
  onStart: () => void;
  onStartDemo: () => void;
  onStartDemoGallery?: () => void;
}

const guide = [
  ['web-open', 'Start a scene', 'Open the studio, choose Import and select a ZIP containing your PMX or PMD, textures and VMD files. Keep the original folder structure inside the archive. On desktop you can also drop a folder onto the viewport.'],
  ['web-studio-ui', 'Navigate the workspace', 'Use Scene to select a model. Expand Transform to enter position, rotation in degrees and scale. Solo hides other unlocked models. Show all brings them back. Open More or press Ctrl + K to search for tools. The pin button keeps favorites at the top.'],
  ['web-workflow', 'Review a motion', 'Choose the clip in Scene and enable VMD playback. Open Playback tools next to Timeline. Seek to a frame, then use Set in and Set out. Switch between Loop and Play once. Use the arrows to step a frame, or type a frame number and press Enter. Press M or use Add to create a marker. Edit its name and click its frame number to return.'],
  ['web-mobile-browser', 'Control the camera', 'Drag to orbit. Use two fingers to zoom or pan. Frame centers the model and Reset camera returns home. On desktop use F and Home. Open Camera for front, side and top views, sensitivity and saved camera views. Select the camera icon next to a saved view to recall it.'],
  ['android-install', 'Install on Android', 'Use the Google Play link below. The editor adapts to portrait and landscape. Use the Import button to choose files on your device.'],
  ['android-studio', 'Work on a small screen', 'The bottom row opens the same tools as the desktop rail. Close a panel with its X to reveal the full preview. Undo, Redo and Playback tools are also in the Project menu.'],
  ['android-workflow', 'Save and export', 'Save stores project edits, including markers and camera views. Keep the original assets. Import them before using Open project or Restore saved. Use FX for the look, select a frame format in the viewport and use Export for video. Preview speed and range are for review only.'],
  ['troubleshooting', 'If a model is missing or slow', 'Check visibility in Scene and use Frame. For missing textures, import the whole folder or ZIP. Choose Performance in Scene, turn off costly effects in FX and try one model at a time.'],
  ['roadmap', 'Version 1.5.1', 'This update brings one English workspace, playback ranges, named markers, precise transforms, pinned tools and saved camera views to web and Android.'],
] as const;

export default function RoadmapPage({ onStart, onStartDemo, onStartDemoGallery }: RoadmapPageProps) {
  return <LandingSeoChrome activePath="/roadmap">
    <SeoHead {...SEO} canonical={PAGE_URL} ogUrl={PAGE_URL}
      jsonLd={[buildWebPageSchema(SEO.title, SEO.description, PAGE_URL), buildOrganizationSchema()]}/>
    <main id="landing" className="max-w-3xl mx-auto px-5 py-14">
      <p className="text-xs uppercase tracking-widest text-cyan-300">AnimaStage Lite · Web and Android</p>
      <h1 className="font-display font-bold text-4xl text-white my-5">Studio guide</h1>
      <div className="flex gap-4 flex-wrap mb-10">
        <button onClick={onStart} className="rounded-xl px-5 py-3 bg-cyan-300 text-zinc-950 font-bold cursor-pointer">Open Studio</button>
        <button onClick={onStartDemoGallery ?? onStartDemo} className="px-3 text-cyan-300 cursor-pointer">Demo gallery</button>
      </div>
      <nav className="flex gap-3 flex-wrap mb-8">{guide.map(([id,title]) =>
        <a key={id} className="rounded-lg border border-white/10 p-2 text-sm text-zinc-300 hover:text-cyan-300" href={'#'+id}>{title}</a>)}</nav>
      {guide.map(([id,title,body])=><section key={id} id={id} className="scroll-mt-20 py-7 border-t border-white/10">
        <h2 className="font-bold text-xl text-white mb-3">{title}</h2>
        <p className="text-zinc-300 leading-7">{body}</p>
        {id==='android-install' && <div className="mt-4"><GooglePlayButton/><p className="text-xs mt-2 text-zinc-400">{ANDROID_RELEASE.minAndroid}</p></div>}
      </section>)}
    </main>
    <OfficialProjectBlock/>
  </LandingSeoChrome>;
}
