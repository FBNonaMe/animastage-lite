import { useEffect, useRef } from 'react';
import { Camera, ChevronLeft, ChevronRight, Flag, Pause, Play, Repeat, RotateCcw, Trash2 } from 'lucide-react';
import type { AppState, CameraSnapshot } from '../types';
import { addMarker, clampFrame, defaultReview, rates, reviewBounds, type ReviewSettings } from './review';

export interface ReviewProps {
  state: AppState;
  onReview(settings: ReviewSettings): void;
  onCapture(): CameraSnapshot | null;
  onRecall(snapshot: CameraSnapshot): void;
  onPlay(): void;
  onSeek(frame: number): void;
}

export function NumberField({ label, value, min, max, step = 1, onCommit }: {
  label: string; value: number; min: number; max: number; step?: number; onCommit(n: number): void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) input.current.value = String(value);
  }, [value]);
  return <input type="number" aria-label={label} min={min} max={max} step={step}
    ref={input} defaultValue={value} onKeyDown={e => {
      if (e.key === 'Escape') e.currentTarget.value = String(value);
      if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
    }} onBlur={e => {
      const n = e.currentTarget.valueAsNumber;
      const v = Number.isFinite(n) ? Math.max(min, Math.min(max, step === 1 ? Math.round(n) : n)) : value;
      e.currentTarget.value = String(v);
      if (value !== v) onCommit(v);
    }}/>;
}

export function CameraViews({state, onReview, onCapture, onRecall}: ReviewProps) {
  const r = state.review ?? defaultReview;
  const { views } = r;
  return <>
    <h4>Saved views · {views.length} / 24</h4>
    <button disabled={views.length >= 24} onClick={() => {
      const camera = onCapture();
      if (camera) onReview({ ...r, views: [...views, { name: 'View ' + (views.length + 1), camera }] });
    }}><Camera/>Save camera view</button>
    {views.map((v, i) => <div className="us-entry" key={i}>
      <button title={'Recall ' + v.name} onClick={() => onRecall(v.camera)}><Camera/></button>
      <input type="text" aria-label={'View name ' + (i+1)} maxLength={48} value={v.name}
        onChange={e => onReview({ ...r, views: views.map(x => x === v ? { ...x, name: e.target.value } : x) })}/>
      <button title="Delete view" onClick={() => onReview({ ...r, views: views.filter(x => x !== v) })}><Trash2/></button>
    </div>)}
  </>;
}

export default function ReviewPanel(p: ReviewProps) {
  const { currentFrame: frame, maxFrames: max, isPlaying, review: r = defaultReview } = p.state;
  const { start, end } = reviewBounds(r, max);
  const patch = (changes: Partial<ReviewSettings>) => p.onReview({ ...r, ...changes });
  const setStart = (n: number) => patch({ inFrame: n, outFrame: n > end ? n : r.outFrame });
  const setEnd = (n: number) => patch({ inFrame: Math.min(n, start), outFrame: n });
  const prev = r.markers.filter(m => m.frame < frame).at(-1);
  const next = r.markers.find(m => m.frame > frame);
  const pad = (n: number) => String(n).padStart(2, '0');
  const jump = (n: number) => p.onSeek(clampFrame(n, max));
  return <div className="us-cast us-review">
    <div className="us-counter">
      <span>Frame {frame} / {max}</span>
      <strong>{pad(Math.floor(frame/1800))}:{pad(Math.floor(frame/30)%60)}:{pad(frame%30)}</strong>
    </div>
    <div className="us-row">
      <button title="Previous frame" disabled={frame === 0} onClick={() => jump(frame-1)}><ChevronLeft/></button>
      <button className="us-action" onClick={p.onPlay}>{isPlaying ? <><Pause/>Pause</> : <><Play/>Play</>}</button>
      <button title="Next frame" disabled={frame === max} onClick={() => jump(frame+1)}><ChevronRight/></button>
    </div>
    <div className="us-row">
      <label>Go to frame<NumberField label="Go to frame" value={frame} min={0} max={max} onCommit={jump}/></label>
      <label>Preview speed<select aria-label="Preview speed" value={r.rate} onChange={e=>patch({rate:+e.target.value})}>
        {rates.map(n => <option key={n} value={n}>{n}×</option>)}
      </select></label>
    </div>
    <h4>Playback range</h4>
    <div className="us-row">
      <NumberField label="In frame" min={0} max={max} value={start} onCommit={setStart}/>
      <NumberField label="Out frame" min={0} max={max} value={end} onCommit={setEnd}/>
    </div>
    <div className="us-row">
      <button onClick={()=>setStart(frame)}>Set in</button><button onClick={()=>setEnd(frame)}>Set out</button>
    </div>
    <div className="us-row">
      <button aria-pressed={r.loop} onClick={()=>patch({loop:!r.loop})}><Repeat/>{r.loop ? 'Loop' : 'Play once'}</button>
      <button onClick={()=>patch({inFrame:0,outFrame:null})}><RotateCcw/>Full range</button>
    </div>
    <h4>Markers · {r.markers.length}</h4>
    <div className="us-row">
      <button title="Previous marker" disabled={!prev} onClick={()=>prev && jump(prev.frame)}><ChevronLeft/></button>
      <button className="us-action" disabled={r.markers.length >= 256 || r.markers.some(m=>m.frame===frame)}
        onClick={()=>p.onReview(addMarker(r, frame))}><Flag/>Add</button>
      <button title="Next marker" disabled={!next} onClick={()=>next && jump(next.frame)}><ChevronRight/></button>
    </div>
    {r.markers.map(m => <div className="us-entry" key={m.frame}>
      <button title={'Jump to ' + m.name} onClick={()=>jump(m.frame)}>{m.frame}</button>
      <input type="text" aria-label={'Marker ' + m.frame} maxLength={48} value={m.name}
        onChange={e=>patch({markers:r.markers.map(x=>x===m ? {...x,name:e.target.value} : x)})}/>
      <button title="Delete marker" onClick={()=>patch({markers:r.markers.filter(x=>x!==m)})}><Trash2/></button>
    </div>)}
    <p>Press M to mark a frame. Speed and range apply to preview only.</p>
    <CameraViews {...p}/>
  </div>;
}
