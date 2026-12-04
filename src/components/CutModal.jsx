import React, { useEffect, useRef, useState } from 'react';
import { Num, Field } from './Fields.jsx';
import { detectScenes } from '../lib/scenes.js';
import SuggestInput from './SuggestInput.jsx';

export default function CutModal({ clip, url, onClose, onSplitHere, onSplitEqual, onSplitEvery, onApplyCuts, onPatch }) {
  const vref = useRef(null);
  const [now, setNow] = useState(0);
  const [n, setN] = useState(5);
  const [every, setEvery] = useState(5);
  const [note, setNote] = useState('');
  const [sens, setSens] = useState(5);
  const [marks, setMarks] = useState([]);
  const [scan, setScan] = useState(null); // null | progress 0..1
  const [titles, setTitles] = useState({}); // scene start time -> title
  const inputs = useRef([]);
  const sig = useRef({ cancelled: false });

  useEffect(() => {
    const v = vref.current;
    if (!v) return;
    const seekToStart = () => { v.currentTime = clip.start; };
    if (v.readyState >= 1) seekToStart();
    else v.addEventListener('loadedmetadata', seekToStart, { once: true });
    // only when the modal opens for a new source file
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const flash = (t) => { setNote(t); setTimeout(() => setNote(''), 2600); };
  const t = () => vref.current.currentTime;
  const seekTo = (x) => { vref.current.currentTime = x; };
  const find = async () => {
    sig.current = { cancelled: false };
    setScan(0);
    try {
      const found = await detectScenes(url, clip.start, clip.end, { sens, signal: sig.current, onProgress: setScan });
      setMarks(found);
      flash(found.length ? `Found ${found.length} cut point${found.length > 1 ? 's' : ''}. Remove or add any, then split.` : 'No cuts found. Try a higher sensitivity.');
    } catch (e) {
      if (e.message !== 'Cancelled') flash('Scene detection failed for this video.');
    }
    setScan(null);
  };
  const addMark = () => {
    const x = +t().toFixed(2);
    if (x <= clip.start + 0.2 || x >= clip.end - 0.2) return flash('Move the video to a point inside this piece first.');
    setMarks((m) => [...m, x].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 0.1));
  };

  return (
    <div className="modal on" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mbox">
        <div className="mhead"><b className="fname">Cut: {clip.name}</b><button onClick={onClose}>Done ✕</button></div>
        <video ref={vref} src={url} controls playsInline onTimeUpdate={() => setNow(t())} onSeeked={() => setNow(t())} />
        <div className="hint">
          {note || `This piece: ${clip.start.toFixed(2)}s → ${clip.end.toFixed(2)}s of ${clip.dur.toFixed(1)}s · now at ${now.toFixed(2)}s`}
        </div>
        <div className="mrow">
          <button className="pri" onClick={() => { const ok = onSplitHere(t()); flash(ok ? 'Split. Now editing the second part.' : 'Move the video to a point inside this piece first.'); }}>
            ✂ Split here
          </button>
          <button onClick={() => { const x = t(); if (x < clip.end - 0.2) onPatch({ start: +x.toFixed(2) }); }}>Set start = now</button>
          <button onClick={() => { const x = t(); if (x > clip.start + 0.2) onPatch({ end: +x.toFixed(2) }); }}>Set end = now</button>
        </div>
        <div className="mrow">
          <Field label="Scene sensitivity (1–10)"><Num value={sens} min={1} max={10} step={1} onChange={(n) => setSens(Math.max(1, Math.min(10, Math.round(n))))} /></Field>
          {scan === null
            ? <button className="pri" onClick={find}>Auto-detect scenes</button>
            : <button onClick={() => { sig.current.cancelled = true; }}>Cancel ({Math.round(scan * 100)}%)</button>}
        </div>
        {(marks.length > 0 || scan !== null) && (
          <div className="marks">
            {marks.map((m) => (
              <span className="chip" key={m}>
                <button onClick={() => seekTo(m)} title="Jump to this cut">{m.toFixed(2)}s</button>
                <button onClick={() => setMarks((x) => x.filter((v) => v !== m))} aria-label="Remove cut">✕</button>
              </span>
            ))}
          </div>
        )}
        {marks.length > 0 && (
          <div className="scenes">
            {[clip.start, ...marks].map((a, i, arr) => {
              const b = i + 1 < arr.length ? arr[i + 1] : clip.end;
              const key = a.toFixed(2);
              return (
                <div className="scene" key={key}>
                  <span className="no">{i + 1}</span>
                  <button onClick={() => seekTo(a)} title="Jump to this scene">{a.toFixed(1)}–{b.toFixed(1)}s</button>
                  <SuggestInput
                    placeholder="Pick or type a title" value={titles[key] || ''}
                    inputRef={(el) => { inputs.current[i] = el; }}
                    onFocus={() => seekTo(a)}
                    onChange={(v) => setTitles((t) => ({ ...t, [key]: v }))}
                    onKeyDown={(e) => { if (e.key === 'Enter' && inputs.current[i + 1]) inputs.current[i + 1].focus(); }}
                  />
                </div>
              );
            })}
          </div>
        )}
        {marks.length > 0 && (
          <div className="mrow">
            <button className="pri" onClick={() => {
              const labels = [clip.start, ...marks].map((a) => titles[a.toFixed(2)] || '');
              const ok = onApplyCuts(marks, labels);
              if (ok) { setMarks([]); setTitles({}); flash(`Split into ${marks.length + 1} clips.`); }
            }}>
              Split at {marks.length} cut point{marks.length > 1 ? 's' : ''}
            </button>
            <button onClick={addMark}>+ Add cut at current time</button>
            <button onClick={() => setMarks([])}>Clear</button>
          </div>
        )}
        <div className="mrow">
          <Field label="Equal parts"><Num value={n} min={2} max={100} step={1} onChange={setN} /></Field>
          <button onClick={() => { const ok = onSplitEqual(Math.round(n)); flash(ok ? `Split into ${Math.round(n)} equal parts.` : 'Parts would be too short.'); }}>Split evenly</button>
          <Field label="Every … seconds"><Num value={every} min={0.5} step={0.5} onChange={setEvery} /></Field>
          <button onClick={() => { const ok = onSplitEvery(every); flash(ok ? 'Split.' : 'This piece is shorter than that.'); }}>Split every N s</button>
        </div>
      </div>
    </div>
  );
}
