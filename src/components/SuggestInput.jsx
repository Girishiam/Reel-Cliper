import React, { useState } from 'react';
import { DEFAULT_SUGGESTIONS, useSuggestions } from '../lib/suggestions.js';

/** Text input that shows tappable title suggestions while it is focused. */
export default function SuggestInput({ value, onChange, placeholder, inputRef, onFocus, onKeyDown }) {
  const [open, setOpen] = useState(false);
  const [sq, setSq] = useState('');
  const { custom, add, remove } = useSuggestions();
  const q = (sq || value).trim().toLowerCase();
  const all = [
    ...custom.map((t) => ({ t, mine: true })),
    ...DEFAULT_SUGGESTIONS.filter((d) => !custom.includes(d)).map((t) => ({ t, mine: false }))
  ];
  const list = all.filter((x) => !q || x.t.toLowerCase().includes(q));
  const typed = value.trim().toLowerCase();
  const canSave = !!typed && !all.some((x) => x.t.toLowerCase() === typed);

  return (
    <div className="sug" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setSq(''); } }}>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        ref={inputRef}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => { setOpen(true); if (onFocus) onFocus(); }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <div className="sugPanel" onMouseDown={(e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }}>
          <input
            className="sugSearch"
            type="search"
            value={sq}
            placeholder="Search titles"
            onChange={(e) => setSq(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setSq(''); setOpen(false); } e.stopPropagation(); }}
          />
          {canSave && <button className="chipBtn save" onClick={() => add(value.trim())}>+ Save “{value.trim()}”</button>}
          {list.length === 0 && <span className="sugNone">No match</span>}
          {list.map((x) => (
            <span className="chip" key={x.t}>
              <button onClick={() => { onChange(x.t); setOpen(false); setSq(''); }}>{x.t}</button>
              {x.mine && <button onClick={() => remove(x.t)} aria-label={`Remove ${x.t}`}>✕</button>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
