import React, { useState } from 'react';
import { Num, Field } from './Fields.jsx';
import SuggestInput from './SuggestInput.jsx';

export default function ClipCard({ clip, index, count, url, onPatch, onMove, onDelete, onCut, onJump, onDropOn }) {
  const [over, setOver] = useState(false);
  const setStart = (n) => onPatch({ start: Math.max(0, Math.min(n, clip.dur - 0.2)) });
  const setEnd = (n) => onPatch({ end: Math.min(clip.dur, Math.max(n, clip.start + 0.2)) });
  return (
    <div
      className={'card' + (over ? ' over' : '')}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onDropOn(index, e); }}
    >
      <div className="cardTop">
        <div
          className="handle"
          draggable
          title="Drag to reorder"
          onDragStart={(e) => e.dataTransfer.setData('text/plain', String(index))}
        >⋮⋮</div>
        <div className="thumb">
          <video src={`${url}#t=${(clip.start + 0.05).toFixed(2)}`} muted playsInline preload="metadata" />
          <span className="badge">{clip.rank}</span>
        </div>
        <div className="fields">
          <div className="f2">
            <Field label="Rank #"><Num value={clip.rank} min={1} step={1} onChange={(n) => onPatch({ rank: Math.max(1, Math.round(n)) })} /></Field>
            <Field label="Label (shown in the list)">
              <SuggestInput value={clip.label} placeholder="Pick or type a title" onChange={(v) => onPatch({ label: v })} />
            </Field>
          </div>
          <div className="f3">
            <Field label="Start (s)"><Num value={clip.start} step={0.1} min={0} onChange={setStart} /></Field>
            <Field label={`End (s) / ${clip.dur.toFixed(1)}`}><Num value={clip.end} step={0.1} min={0.2} onChange={setEnd} /></Field>
            <label className="chk"><input type="checkbox" checked={!!clip.mute} onChange={(e) => onPatch({ mute: e.target.checked })} />mute</label>
          </div>
        </div>
      </div>
      <div className="cardBar">
        <span className="fname" title={clip.name}>{index + 1}. {clip.name} · {(clip.end - clip.start).toFixed(1)}s</span>
        <button onClick={onCut} title="Split this video into several rank clips">✂ Cut</button>
        <button onClick={onJump}>Jump</button>
        <button onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move up">↑</button>
        <button onClick={() => onMove(1)} disabled={index === count - 1} aria-label="Move down">↓</button>
        <button onClick={onDelete} aria-label="Delete">✕</button>
      </div>
    </div>
  );
}
