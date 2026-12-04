import React, { useEffect, useRef, useState } from 'react';
import { Num, Field } from './Fields.jsx';

export default function CutModal({ clip, url, onClose, onSplitHere, onSplitEqual, onSplitEvery, onPatch }) {
  const vref = useRef(null);
  const [now, setNow] = useState(0);
  const [n, setN] = useState(5);
  const [every, setEvery] = useState(5);
  const [note, setNote] = useState('');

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
          <Field label="Equal parts"><Num value={n} min={2} max={30} step={1} onChange={setN} /></Field>
          <button onClick={() => { const ok = onSplitEqual(Math.round(n)); flash(ok ? `Split into ${Math.round(n)} equal parts.` : 'Parts would be too short.'); }}>Split evenly</button>
          <Field label="Every … seconds"><Num value={every} min={0.5} step={0.5} onChange={setEvery} /></Field>
          <button onClick={() => { const ok = onSplitEvery(every); flash(ok ? 'Split.' : 'This piece is shorter than that.'); }}>Split every N s</button>
        </div>
      </div>
    </div>
  );
}
