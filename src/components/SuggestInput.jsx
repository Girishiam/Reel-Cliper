import React, { useState } from 'react';
import { DEFAULT_SUGGESTIONS, useSuggestions } from '../lib/suggestions.js';

/** Text input that shows tappable title suggestions while it is focused. */
export default function SuggestInput({ value, onChange, placeholder, inputRef, onFocus, onKeyDown }) {
  const [open, setOpen] = useState(false);
  const { custom, add, remove } = useSuggestions();
  const q = value.trim().toLowerCase();
  const all = [
    ...custom.map((t) => ({ t, mine: true })),
    ...DEFAULT_SUGGESTIONS.filter((d) => !custom.includes(d)).map((t) => ({ t, mine: false }))
  ];
  const list = all.filter((x) => !q || x.t.toLowerCase().includes(q));
  const canSave = !!q && !all.some((x) => x.t.toLowerCase() === q);

  return (
    <div className="sug">
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        ref={inputRef}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => { setOpen(true); if (onFocus) onFocus(); }}
        onBlur={() => setTimeout(() => setOpen(false), 220)}
        onKeyDown={onKeyDown}
      />
      {open && (list.length > 0 || canSave) && (
        <div className="sugPanel" onMouseDown={(e) => e.preventDefault()}>
          {canSave && <button className="chipBtn save" onClick={() => add(value.trim())}>+ Save “{value.trim()}”</button>}
          {list.map((x) => (
            <span className="chip" key={x.t}>
              <button onClick={() => { onChange(x.t); setOpen(false); }}>{x.t}</button>
              {x.mine && <button onClick={() => remove(x.t)} aria-label={`Remove ${x.t}`}>✕</button>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
