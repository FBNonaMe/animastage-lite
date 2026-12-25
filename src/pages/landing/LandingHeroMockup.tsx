/** Hero frame — real Studio screenshot with light chrome. */
const STUDIO_SHOT = '/images/studio-workspace.png';

export default function LandingHeroMockup() {
  return (
    <div className="relative w-full max-w-[720px] mx-auto lg:mx-0">
      <div className="absolute -inset-4 bg-gradient-to-r from-cyan-500/20 via-amber-500/10 to-violet-500/15 blur-3xl rounded-full pointer-events-none landing-glow-pulse" />

      <div className="relative rounded-2xl border border-white/10 bg-zinc-900/60 backdrop-blur-xl shadow-2xl shadow-black/60 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/5 bg-zinc-950/80">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-[10px] font-mono text-zinc-500">AnimaStage Lite — Studio</span>
          <span className="ml-auto text-[9px] font-bold uppercase tracking-wide text-cyan-400/90 bg-cyan-500/10 border border-cyan-500/25 rounded px-2 py-0.5">
            v1.5.1
          </span>
        </div>

        <div className="relative aspect-[1376/810] bg-[#0d0e11] overflow-hidden">
          <img
            src={STUDIO_SHOT}
            alt="AnimaStage Lite workspace with playback controls and camera views"
            className="absolute inset-0 w-full h-full object-contain"
            loading="eager"
            decoding="async"
          />

        </div>
      </div>
    </div>
  );
}
