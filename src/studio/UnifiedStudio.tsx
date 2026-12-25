import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Aperture, Pin, ListVideo, Boxes, Camera, ChevronDown, ChevronUp, CirclePlus, Clapperboard, Crosshair,
  Download, Eye, EyeOff, FolderOpen, Grid3X3, House, Layers, Menu, MoreHorizontal, Pause,
  Play, Plus, Redo2, Save, Scan, SkipBack, SlidersHorizontal, Sparkles, Trash2, Undo2, X,
} from 'lucide-react';
import type { AppState, ViewportFormat } from '../types';
import type { QualityMode } from '../product/scene/types';
import { getOrbitSpeed, setOrbitSpeed, type PreviewView } from '../camera/previewNavigation';
import { STUDIO_EDITOR_TAB_EVENT, STUDIO_PANEL_EVENT } from '../sceneDirector/panelNavigation';
import ReviewPanel, { CameraViews, NumberField, type ReviewProps } from './ReviewPanel';
import { addMarker, defaultReview } from './review';
import { STUDIO_TOOLS, STUDIO_GROUP_LABEL, matchStudioToolQuery } from './panels/studioTools';
import type { StudioPanelId } from './panels/panelIds';
import { isNativeApp } from '../utils/platform';
import { getFilesAsync } from '../utils/mmdFiles';
import { listAutosaveHistory } from '../stability/projectValidation';
import { parseSceneJson } from '../product/scene/codec';
import './unified.css';

type Transform = Partial<Pick<AppState['models'][number], 'positionX' | 'positionY' | 'positionZ' | 'rotationX' | 'rotationY' | 'rotationZ' | 'worldScale'>>;
interface Props extends ReviewProps {
  onTransform(id: string, patch: Transform): void;
  onRename(id: string, name: string): void;
  onSolo(id: string | null): void;
  onVmd(id: string, index: number): void;
  onVmdEnabled(id: string, enabled: boolean): void;
  locked: boolean;
  viewport: ReactNode;
  timeline: ReactNode;
  panels: Partial<Record<StudioPanelId, ReactNode>>;
  format: ViewportFormat;
  quality: QualityMode;
  grid: boolean;
  bones: boolean;
  busy: boolean;
  onGrid(): void;
  onBones(): void;
  onImport(files: File[], progress: (value: string) => void): Promise<void>;
  onFrame(view: PreviewView): void;
  onNew(): void;
  onSelect(id: string): void;
  onDelete(id: string): void;
  onVisible(id: string): void;
  onMode(mode: 'free' | 'mmd'): void;
  onFormat(format: ViewportFormat): void;
  onQuality(quality: QualityMode): void;
  onUndo(): void;
  onRedo(): void;
  onSave(): void;
  onOpen(): void;
  onRestore(): void;
  onRestoreVersion(raw: string): void;
  onExport(): void;
  onDemo(): void;
  onShare(): void;
  onShort(): void;
  onCreator(): void;
  hasSaved: boolean;
}

type Tool = StudioPanelId | 'project' | 'more' | 'cast' | 'review';
const primary = [
  ['cast', Boxes, 'Scene'],
  ['assets', FolderOpen, 'Assets'],
  ['animlib', Clapperboard, 'Motion'],
  ['camera', Camera, 'Camera'],
  ['fx', Sparkles, 'FX'],
  ['more', MoreHorizontal, 'More'],
] as const;

function ProjectHistory({ open }: { open: Props['onRestoreVersion'] }) {
  const [entries, setEntries] = useState<{ raw: string; title: string }[]>([]);
  return <details className="us-versions" onToggle={e => {
    if (!e.currentTarget.open) { setEntries([]); return; }
    setEntries(listAutosaveHistory().flatMap(raw => {
      try {
        const doc = parseSceneJson(raw);
        return [{raw, title: new Date(doc.savedAt).toLocaleString('en-US') + ' · ' +
          (doc.models[0]?.name ?? doc.name) + ' · frame ' + doc.settings.currentFrame}];
      } catch { return []; }
    }));
  }}>
    <summary>Previous saves</summary>
    {entries.length > 0 ? entries.map(({raw,title},i) =>
      <button key={i} onClick={()=>{
        if (confirm('Restore this save? Unsaved edits will be replaced.')) open(raw);
      }}>{title}</button>) :
      <p>No earlier saves on this device. Up to five small projects are kept when storage allows.</p>}
  </details>;
}

export default function UnifiedStudio(p: Props) {
  const { models, selectedObjectId, currentFrame, maxFrames, isPlaying } = p.state;
  const [panel, setPanel] = useState<Tool | null>(() => window.innerWidth >= 1000 ? 'cast' : null);
  const [timeline, setTimeline] = useState(false);
  const [speed, setSpeed] = useState(getOrbitSpeed);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [emptyHint, setEmptyHint] = useState(true);
  const [query, setQuery] = useState('');
  const [pins, setPins] = useState<string[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem('as_tool_pins') ?? '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  });
  const search = useRef<HTMLInputElement>(null);
  const latest = useRef(p);
  latest.current = p;
  const review = p.state.review ?? defaultReview;
  const [drop, setDrop] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const importing = useRef(false);
  const busy = !!progress || p.busy;
  const toggle = (id: Tool) => setPanel(prev => prev === id ? null : id);
  const frame = useRef(p.onFrame);
  frame.current = p.onFrame;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && !document.querySelector('[role=dialog]')) {
        e.preventDefault();
        setPanel('more');
        requestAnimationFrame(() => { search.current?.focus(); search.current?.select(); });
        return;
      }
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey ||
          (e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable=true]') ||
          document.querySelector('[role=dialog]')) return;
      if (e.code === 'KeyM') {
        const { state, onReview } = latest.current;
        onReview(addMarker(state.review ?? defaultReview, state.currentFrame));
        setPanel('review');
      }
      if (e.key === 'Escape') setPanel(null);
      if (e.code === 'KeyF' || e.code === 'Home') {
        e.preventDefault();
        frame.current(e.code === 'KeyF' ? 'front' : 'home');
      }
    };
    const open = (event: Event) => {
      const id = (event as CustomEvent<{ id: StudioPanelId }>).detail.id;
      if (id === 'timeline') setTimeline(true);
      else setPanel(id);
    };
    const tracks = () => { setTimeline(true); setPanel(null); };
    window.addEventListener('keydown', key);
    window.addEventListener(STUDIO_PANEL_EVENT, open);
    window.addEventListener(STUDIO_EDITOR_TAB_EVENT, tracks);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener(STUDIO_PANEL_EVENT, open);
      window.removeEventListener(STUDIO_EDITOR_TAB_EVENT, tracks);
    };
  }, []);
  useEffect(() => {
    const back = (event: Event) => {
      if (panel) setPanel(null);
      else if (timeline) setTimeline(false);
      else return;
      event.preventDefault();
    };
    window.addEventListener('animastage:back', back);
    return () => window.removeEventListener('animastage:back', back);
  }, [panel, timeline]);
  async function load(items: File[]) {
    if (!items.length || importing.current || p.busy) return;
    importing.current = true;
    setError('');
    setProgress('Reading files…');
    try {
      await p.onImport(items, setProgress);
      if (window.innerWidth < 900) setPanel(null);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setError(reason);
    } finally { setProgress(''); importing.current = false; }
  }
  const input = (dir: boolean) => <input type="file" hidden multiple ref={dir ? folder : files}
    data-import={dir ? 'directory' : 'files'}
    {...(dir ? { webkitdirectory: '' } : {})}
    accept={dir || isNativeApp() ? undefined : '.pmx,.pmd,.vmd,.zip,.png,.jpg,.jpeg,.tga,.bmp,.dds,.sph,.spa,.webp,.fx,.fxsub,.fbx,.glb,.gltf,.vrm,.obj,.mtl,.bin,.hdr,.cube'}
    onChange={e => { void load(Array.from(e.currentTarget.files ?? [])); e.currentTarget.value = ''; }}/>;
  const choose = () => files.current?.click();
  const add = 'Import';
  const focus = 'Frame';
  const home = 'Reset camera';
  const blank = 'Empty scene';
  const tools = 'Tools';
  const project = 'Project';
  const title = panel === 'review' ? 'Playback tools' : panel === 'project' ? project : panel === 'more' ? tools :
    primary.find(([id]) => id === panel)?.[2] ||
    STUDIO_TOOLS.find(tool => tool.id === panel)?.label || 'Inspector';
  const clear = () => {
    if (!confirm('Start an empty scene? Unsaved changes will be lost.')) return;
    p.onNew(); setPanel(null); setTimeline(false); setError(''); setEmptyHint(false);
  };
  const active = models.find(m => m.id === selectedObjectId);
  const results = [
    { id: 'review' as const, icon: ListVideo, label: 'Playback tools', group: 'edit' as const, short: 'Review', keywords: ['marker', 'loop', 'speed', 'views', 'range'] },
    { id: 'inspector' as const, icon: SlidersHorizontal, label: 'Inspector', group: 'edit' as const, short: 'Inspect', keywords: ['properties'] },
    ...STUDIO_TOOLS.filter(t => t.id !== 'inspector' && p.panels[t.id]),
  ].filter(t => matchStudioToolQuery(t, query))
    .sort((a,b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)));
  const toolsPanel = <div className="us-cast us-finder">
    <input type="search" ref={search} aria-label="Search tools" placeholder="Search tools   Ctrl + K" value={query}
      onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
        if (e.key === 'Enter' && results.length) setPanel(results[0].id);
        if (e.key === 'Escape') { if (query) setQuery(''); else setPanel(null); }
      }}/>
    {results.map(({id, icon: Icon, label, group}) => {
      const pinned = pins.includes(id);
      return <div className="us-entry" key={id}>
        <button onClick={()=>setPanel(id)}><Icon/>{label}<small>{STUDIO_GROUP_LABEL[group]}</small></button>
        <button title={(pinned ? 'Unpin ' : 'Pin ') + label} aria-pressed={pinned} onClick={()=>{
          const next = pinned ? pins.filter(x=>x!==id) : [...pins,id];
          setPins(next);
          try { localStorage.setItem('as_tool_pins', JSON.stringify(next)); } catch { /* session only */ }
        }}><Pin/></button>
      </div>;
    })}
    {!results.length && <p>No matching tools.</p>}
  </div>;
  const projectPanel = <div className="us-options">
    <button onClick={clear} disabled={busy}><Plus/>{blank}</button>
    <button onClick={p.onSave}><Save/>Save project</button>
    <button onClick={p.onOpen}><FolderOpen/>Open project</button>
    <button onClick={p.onRestore} disabled={!p.hasSaved}>Restore saved</button>
    <ProjectHistory open={p.onRestoreVersion}/>
    <button onClick={() => setPanel('review')}><ListVideo/>Playback tools</button>
    <div className="us-row"><button onClick={p.onUndo}><Undo2/>Undo</button><button onClick={p.onRedo}><Redo2/>Redo</button></div>
    <button onClick={p.onShare}>Share scene</button>
    <button onClick={p.onShort}>Create short</button>
    <button onClick={() => { setPanel(null); p.onCreator(); }}>Video wizard</button>
    <button onClick={p.onDemo}>Demo gallery</button>
    <p>Projects store edits and settings. Import the original models, textures and motions before opening a project.</p>
  </div>;
  const cast = <div className="us-cast">
    <div className="us-row"><button className="us-action" disabled={busy} onClick={choose}><Plus/>{add}</button>
      {!isNativeApp() && <button onClick={() => folder.current?.click()} disabled={busy}><FolderOpen/>Folder</button>}</div>
    <p>Select PMX or PMD with its textures. ZIP keeps the folder structure.</p>
    <h4>Objects · {models.length}</h4>
    {models.map(m => <div className="us-object" key={m.id} data-active={m.id === selectedObjectId}>
      <button title={m.name} onClick={() => p.onSelect(m.id)}>{m.name}</button>
      <button title="Visibility" onClick={() => p.onVisible(m.id)}>{m.visible ? <Eye/> : <EyeOff/>}</button>
      <button title="Remove" onClick={() => p.onDelete(m.id)}><Trash2/></button>
    </div>)}
    {active && <div className="us-selected" key={active.id}>
      <h4>Selected model</h4>
      <input aria-label="Model name" type="text" disabled={p.locked} value={active.name} maxLength={96}
        onChange={e=>p.onRename(active.id,e.target.value)}/>
      <p>{active.pmxBones?.length ?? 0} bones · {active.pmxMorphs?.length ?? 0} morphs · {active.pmxMaterials?.length ?? 0} materials</p>
      <div className="us-row"><button onClick={()=>p.onSolo(active.id)} disabled={p.locked}>Solo</button>
        <button onClick={()=>p.onSolo(null)}>Show all</button></div>
      {!!active.vmdBlobUrls?.length && <>
        <select aria-label="Active motion" disabled={p.locked} value={active.activeVmdIndex ?? 0}
          onChange={e=>p.onVmd(active.id,+e.target.value)}>
          {active.vmdBlobUrls.map((_,i)=><option key={i} value={i}>{active.vmdFileNames?.[i] ?? 'Motion ' + (i+1)}</option>)}
        </select>
        <button disabled={p.locked} aria-pressed={active.vmdPlaybackEnabled !== false}
          onClick={()=>p.onVmdEnabled(active.id,active.vmdPlaybackEnabled===false)}>VMD playback</button>
      </>}
      {!p.locked && <details><summary>Transform</summary>
        {(['position','rotation'] as const).map(kind=><div key={kind}>
          <p>{kind === 'position' ? 'Position' : 'Rotation (degrees)'}</p>
          <div className="us-row">{(['X','Y','Z'] as const).map(axis=>{
            const key = (kind + axis) as keyof Transform;
            return <label key={key}>{axis}<NumberField label={kind+' '+axis} min={-10000} max={10000} step={0.01}
              value={active[key] ?? 0} onCommit={value=>p.onTransform(active.id,{[key]:value})}/></label>;
          })}</div>
        </div>)}
        <label>Scale<NumberField label="Model scale" value={active.worldScale ?? 1} min={0.01} max={100} step={0.01}
          onCommit={worldScale=>p.onTransform(active.id,{worldScale})}/></label>
        <button onClick={()=>p.onTransform(active.id,{positionX:0,positionY:0,positionZ:0,rotationX:0,rotationY:0,rotationZ:0,worldScale:1})}>Reset transform</button>
      </details>}
      <button onClick={() => setPanel('inspector')}><SlidersHorizontal/>Model inspector</button>
    </div>}
    <button onClick={() => setPanel('scene')}><Layers/>Scene graph</button>
    <button onClick={() => setPanel('world')}><Aperture/>Environment</button>
    <h4>Preview</h4>
    <div className="us-row"><button aria-pressed={p.grid} onClick={p.onGrid}><Grid3X3/>Grid</button>
      <button aria-pressed={p.bones} onClick={p.onBones}>Bones</button></div>
    <select aria-label="Quality" value={p.quality} onChange={e => p.onQuality(e.target.value as QualityMode)}>
      <option value="performance">Performance</option>
      <option value="balanced">Balanced</option>
      <option value="quality">Quality</option>
    </select>
    <button onClick={clear} disabled={busy}><CirclePlus/>{blank}</button>
  </div>;
  return <section className="us" lang="en">
    {input(false)}{input(true)}
    <header className="us-top">
      <button aria-label={project} title={project} onClick={() => toggle('project')} aria-pressed={panel === 'project'}><Menu/></button>
      <strong>Anima<span>Stage</span></strong>
      <div className="us-history">
        <button title="Undo" onClick={p.onUndo}><Undo2/></button>
        <button title="Redo" onClick={p.onRedo}><Redo2/></button>
      </div>
      <div className="us-spacer"/>
      <button onClick={choose} disabled={busy} className="us-action"><Plus/>{add}</button>
      <button title="Save" onClick={p.onSave}><Save/></button>
      <button title="Export" onClick={p.onExport}><Download/><span className="us-wide">Export</span></button>
    </header>
    <div className="us-body">
      <nav className="us-rail">{primary.map(([id,Icon,en]) =>
        <button key={id} data-tool={id} aria-pressed={panel === id} onClick={() => toggle(id)}><Icon/>{en}</button>)}</nav>
      {panel && <aside className="us-panel">
        <div className="us-heading"><strong>{title}</strong><button title="Close" onClick={() => setPanel(null)}><X/></button></div>
        <div key={panel} className="us-scroll">
          {panel === 'project' ? projectPanel : panel === 'cast' ? cast : panel === 'more' ? toolsPanel : panel === 'review' ? <ReviewPanel {...p}/> : <>
            {panel === 'camera' && <div className="us-cast">
              <div className="us-row"><button onClick={() => p.onMode('free')} aria-pressed={p.state.cameraMode === 'free'}>Free</button>
                <button onClick={() => p.onMode('mmd')} aria-pressed={p.state.cameraMode === 'mmd'}>MMD</button></div>
              <div className="us-row">{(['front','side','top'] as const).map((v,i) =>
                <button key={v} onClick={() => p.onFrame(v)}>{['Front','Side','Top'][i]}</button>)}</div>
              <label>Sensitivity · {Math.round(speed*100)}%
                <input type="range" min="0.2" max="1.5" step="0.05" value={speed} onChange={e => {
                  const n = +e.target.value; setSpeed(n); setOrbitSpeed(n);
                }}/></label>
              <CameraViews {...p}/>
              <p>Drag to orbit. Use two fingers to pan and zoom. F frames the model. Home resets the camera.</p>
            </div>}
            {p.panels[panel]}
          </>}
        </div>
      </aside>}
      <main className="us-main">
        <div className="us-view" onDragOver={e=>{e.preventDefault();setDrop(true);}}
          onDragLeave={e=>{if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(false);}}
          onDrop={async e => { e.preventDefault(); setDrop(false);
            try { await load(await getFilesAsync(e.dataTransfer)); } catch { setError('Cannot read folder'); } }}>
          {p.viewport}
          <div className="us-cam">
            <button onClick={() => p.onFrame('front')} title={focus+' (F)'}><Crosshair/>{focus}</button>
            <button aria-label={home} title={home+' (Home)'} onClick={() => p.onFrame('home')}><House/></button>
            <select aria-label="Format" value={p.format} onChange={e=>p.onFormat(e.target.value as ViewportFormat)}>
              {['16:9','9:16','1:1','4:5','21:9'].map(f=><option key={f}>{f}</option>)}
            </select>
          </div>
          {emptyHint && !models.length && !busy && !drop && <div className="us-welcome">
            <button title="Dismiss" onClick={()=>setEmptyHint(false)}><X/></button>
            <Scan/><h2>{blank}</h2>
            <p>Add a model and textures, or a ZIP with the whole scene.</p>
            <button className="us-action" onClick={choose}><Plus/>{add} PMX / ZIP</button>
            <button onClick={p.onOpen}>Open project</button>
          </div>}
          {(progress || error || drop) && <div className="us-status" role="status">{drop ? 'Drop files' : progress || error}
            {error && <button onClick={()=>setError('')}><X/></button>}</div>}
        </div>
        <footer className="us-transport">
          <button onClick={()=>p.onSeek(0)} title="Start"><SkipBack/></button>
          <button className="us-action" onClick={p.onPlay} title={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause/> : <Play/>}</button>
          <div className="us-scrub">
          <input type="range" aria-label="Frame" min="0" max={maxFrames} value={currentFrame} onChange={e=>p.onSeek(+e.target.value)}/>
          {review.markers.map(m=><i key={m.frame} style={{left:100*m.frame/Math.max(1,maxFrames)+'%'}}/>)}
          </div>
          <output>{currentFrame} / {maxFrames}</output>
          <button title="Playback tools" aria-pressed={panel==='review'} onClick={()=>toggle('review')}><ListVideo/></button>
          <button aria-expanded={timeline} title="Timeline" onClick={()=>setTimeline(!timeline)}>
            <span className="us-wide">Timeline</span>{timeline ? <ChevronDown/> : <ChevronUp/>}</button>
        </footer>
        {timeline && <div className="us-timeline">{p.timeline}</div>}
      </main>
    </div>
  </section>;
}
