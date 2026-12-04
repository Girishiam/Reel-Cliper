import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClipCard from './components/ClipCard.jsx';
import CutModal from './components/CutModal.jsx';
import { Num, Field } from './components/Fields.jsx';
import { usePlayer } from './lib/usePlayer.js';
import { buildTimeline, totalOf, renumber } from './lib/timeline.js';
import { getVideo as poolGet, dropVideo, probe } from './lib/videoPool.js';
import { addFile, getUrl, getFileInfo, removeFile, clearAll } from './lib/fileStore.js';
import { putFile, getFile, delFile, clearFiles } from './lib/db.js';
import { loadSettings, saveSettings, loadProject, saveProject, clearProject } from './lib/storage.js';
import { DEFAULT_SETTINGS } from './lib/defaults.js';
import { exportVideo, canEncode } from './lib/exporter.js';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const TABS = [['clips', 'Clips'], ['title', 'Title'], ['look', 'Look'], ['export', 'Export']];

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [clips, setClips] = useState([]);
  const [tab, setTab] = useState('clips');
  const [cutId, setCutId] = useState(null);
  const [note, setNote] = useState({ t: '', cls: '' });
  const [ex, setEx] = useState({ busy: false, p: 0, result: null });
  const [dragOn, setDragOn] = useState(false);
  const ready = useRef(false);
  const canvasRef = useRef(null);
  const fileInput = useRef(null);
  const cutInput = useRef(null);
  const signal = useRef({ cancelled: false });

  const getVideo = useCallback((c) => poolGet(c.id, getUrl(c.fileId)), []);
  const player = usePlayer(canvasRef, clips, settings, getVideo);
  const total = useMemo(() => totalOf(buildTimeline(clips)), [clips]);
  const set = (patch) => setSettings((s) => ({ ...s, ...patch }));
  const say = (t, cls = '') => setNote({ t, cls });

  /* ---- restore saved project (files come from IndexedDB, metadata from localStorage) ---- */
  useEffect(() => {
    (async () => {
      const p = loadProject();
      const okFiles = new Set();
      for (const f of p.files) {
        try {
          const blob = await getFile(f.fileId);
          if (blob) {
            addFile(f.fileId, { blob, url: URL.createObjectURL(blob), name: f.name, dur: f.dur });
            okFiles.add(f.fileId);
          }
        } catch { /* ignore */ }
      }
      setClips(p.clips.filter((c) => okFiles.has(c.fileId)));
      ready.current = true;
    })();
  }, []);

  useEffect(() => { saveSettings(settings); }, [settings]);
  useEffect(() => {
    if (!ready.current) return;
    const seen = new Set();
    const files = [];
    clips.forEach((c) => {
      if (!seen.has(c.fileId)) {
        seen.add(c.fileId);
        const f = getFileInfo(c.fileId);
        if (f) files.push({ fileId: c.fileId, name: f.name, dur: f.dur });
      }
    });
    saveProject({ clips, files });
  }, [clips]);

  /* ---- clips ---- */
  const addFiles = async (list, opts = {}) => {
    const added = [];
    for (const f of list) {
      if (!f.type.startsWith('video/') && !/\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name)) continue;
      const info = await probe(f);
      if (!info) { say(`Couldn't read “${f.name}” — this browser can't play that format.`, 'bad'); continue; }
      const fileId = uid();
      try { await putFile(fileId, f); } catch { say('Added, but this browser would not save the file for next time.', 'bad'); }
      addFile(fileId, { blob: f, url: URL.createObjectURL(f), name: f.name, dur: info.dur });
      added.push({ id: uid(), fileId, name: f.name, dur: info.dur, label: '', rank: 0, start: 0, end: +info.dur.toFixed(2), mute: false });
    }
    if (added.length) {
      setClips((cs) => renumber([...cs, ...added]));
      if (opts.cut) { player.stop(); setCutId(added[0].id); }
    }
  };
  const addRef = useRef(addFiles);
  addRef.current = addFiles;
  useEffect(() => {
    const over = (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDragOn(true); } };
    const leave = (e) => { if (!e.relatedTarget) setDragOn(false); };
    const drop = (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      setDragOn(false);
      addRef.current([...e.dataTransfer.files]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, []);
  const patchClip = (id, patch) => setClips((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const releaseFile = (fileId, rest) => {
    if (!rest.some((c) => c.fileId === fileId)) { removeFile(fileId); delFile(fileId).catch(() => {}); }
  };
  const removeClip = (id) => {
    player.stop();
    const c = clips.find((x) => x.id === id);
    const rest = clips.filter((x) => x.id !== id);
    dropVideo(id);
    if (c) releaseFile(c.fileId, rest);
    setClips(rest);
  };
  const moveClip = (i, d) => setClips((cs) => {
    const j = i + d;
    if (j < 0 || j >= cs.length) return cs;
    const a = [...cs];
    [a[i], a[j]] = [a[j], a[i]];
    return a;
  });
  const dropOn = (to, e) => {
    const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (Number.isNaN(from) || from === to) return;
    setClips((cs) => { const a = [...cs]; const [m] = a.splice(from, 1); a.splice(to, 0, m); return a; });
  };
  /* random order, but the best-ranked clip (#1) always plays last */
  const shuffleKeepBestLast = () => setClips((cs) => {
    if (cs.length < 2) return cs;
    const minR = Math.min(...cs.map((c) => (Number.isFinite(+c.rank) ? +c.rank : Infinity)));
    const best = cs.find((c) => +c.rank === minR);
    const rest = cs.filter((c) => c !== best);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return [...rest, best];
  });
  const sortCountdown = () => setClips((cs) => [...cs].sort((a, b) => b.rank - a.rank));
  const numberAsc = () => setClips((cs) => cs.map((c, i) => ({ ...c, rank: i + 1 })));
  const numberDesc = () => setClips((cs) => cs.map((c, i) => ({ ...c, rank: cs.length - i })));
  const trimAll = () => setClips((cs) => cs.map((c) => ({ ...c, end: +Math.min(c.dur, c.start + Math.max(0.5, settings.maxSec)).toFixed(2) })));
  const fullLength = () => setClips((cs) => cs.map((c) => ({ ...c, start: 0, end: +c.dur.toFixed(2) })));
  const clearProjectAll = async () => {
    if (!window.confirm('Remove all clips and saved files from this device?')) return;
    player.stop();
    clips.forEach((c) => dropVideo(c.id));
    clearAll();
    clearProject();
    try { await clearFiles(); } catch { /* ignore */ }
    setClips([]);
  };

  /* ---- cut / split ---- */
  const cutClip = clips.find((c) => c.id === cutId) || null;
  const splitInto = (c, bounds, labels = []) => {
    const pts = [c.start, ...bounds, c.end];
    const pieces = [];
    for (let i = 0; i < pts.length - 1; i++) {
      pieces.push({ ...c, id: i === 0 ? c.id : uid(), label: labels[i] || (i === 0 ? c.label : ''), start: +pts[i].toFixed(2), end: +pts[i + 1].toFixed(2) });
    }
    setClips((cs) => renumber(cs.flatMap((x) => (x.id === c.id ? pieces : [x]))));
  };
  const splitHere = (t) => {
    const c = cutClip;
    if (!c || t <= c.start + 0.2 || t >= c.end - 0.2) return false;
    const nid = uid();
    const a = { ...c, end: +t.toFixed(2) };
    const b = { ...c, id: nid, label: '', start: +t.toFixed(2) };
    setClips((cs) => renumber(cs.flatMap((x) => (x.id === c.id ? [a, b] : [x]))));
    setCutId(nid);
    return true;
  };
  const applyCuts = (times, labels = []) => {
    const c = cutClip;
    if (!c) return false;
    const b = [...new Set(times)].filter((t) => t > c.start + 0.2 && t < c.end - 0.2).sort((a, z) => a - z);
    if (!b.length) return false;
    splitInto(c, b, b.length + 1 === labels.length ? labels : []);
    return true;
  };
  const splitEqual = (n) => {
    const c = cutClip;
    if (!c) return false;
    n = Math.max(2, Math.min(100, n));
    const len = (c.end - c.start) / n;
    if (len < 0.3) return false;
    splitInto(c, Array.from({ length: n - 1 }, (_, i) => c.start + len * (i + 1)));
    return true;
  };
  const splitEvery = (s) => {
    const c = cutClip;
    if (!c) return false;
    s = Math.max(0.5, s);
    const b = [];
    for (let t = c.start + s; t < c.end - 0.3; t += s) b.push(t);
    if (!b.length) return false;
    splitInto(c, b);
    return true;
  };

  /* ---- export ---- */
  const doExport = async () => {
    if (!clips.length) { say('Add at least one clip first.', 'bad'); return; }
    if (!canEncode()) { say('This browser can’t encode video. Use Chrome or Edge (desktop or Android).', 'bad'); return; }
    player.stop();
    signal.current = { cancelled: false };
    if (ex.result) URL.revokeObjectURL(ex.result.url);
    setEx({ busy: true, p: 0, result: null });
    try {
      const r = await exportVideo({
        clips, settings, getVideo, signal: signal.current,
        onProgress: (p, t) => { setEx((e) => ({ ...e, p })); say(t); }
      });
      const url = URL.createObjectURL(r.blob);
      const base = settings.title.replace(/[*[\]]/g, '').replace(/\s*\n\s*/g, ' ').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'ranking';
      const name = `${base}_${r.W}x${r.H}.mp4`;
      setEx({ busy: false, p: 1, result: { url, name } });
      say(`Done — ${r.W}×${r.H}, ${r.fps} fps, ${(r.blob.size / 1048576).toFixed(1)} MB · ${r.codec}${r.hasAudio ? '' : ' · no audio'}`, 'ok');
      const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {
      console.error(e);
      setEx((x) => ({ ...x, busy: false }));
      say(e.message || String(e), 'bad');
    } finally {
      player.seek(0);
    }
  };

  const rc = settings.rankColors;
  const fmt = (n) => n.toFixed(1);

  return (
    <div className="app">
      <header className="top">
        <h1>Reel Clipper</h1>
      </header>

      <main className="layout">
        {/* ---------- preview / export ---------- */}
        <section className="stage">
          <div className="screen"><canvas ref={canvasRef} width={540} height={960} /></div>
          <div className="bar">
            <button onClick={player.toggle} disabled={!clips.length}>{player.ui.playing ? '❚❚ Pause' : '▶ Play'}</button>
            <input
              type="range" min={0} max={1000}
              value={total ? Math.round((player.ui.t / total) * 1000) : 0}
              onChange={(e) => player.seek((total * +e.target.value) / 1000)}
              aria-label="Seek"
            />
            <span className="time">{fmt(player.ui.t)} / {fmt(total)} s</span>
          </div>
          <div className="bar">
            <button className="pri grow" onClick={doExport} disabled={ex.busy || !clips.length}>
              {ex.busy ? 'Rendering…' : 'Render & download MP4'}
            </button>
            {ex.busy && <button onClick={() => { signal.current.cancelled = true; }}>Cancel</button>}
            {!ex.busy && ex.result && <a className="btn" href={ex.result.url} download={ex.result.name}>Download again</a>}
          </div>
          {ex.busy && <div className="prog"><i style={{ width: `${ex.p * 100}%` }} /></div>}
          <div className={'msg ' + note.cls}>{note.t}</div>
        </section>

        {/* ---------- controls ---------- */}
        <section className="panel">
          <nav className="tabs" role="tablist">
            {TABS.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
            ))}
          </nav>

          {tab === 'clips' && (
            <div className="box">
              <div className="adds">
                <button className="pri" onClick={() => fileInput.current.click()}>＋ Add clips</button>
                <button onClick={() => cutInput.current.click()}>✂ Cut a full video</button>
                <input ref={fileInput} type="file" accept="video/*" multiple hidden onChange={(e) => { addFiles([...e.target.files]); e.target.value = ''; }} />
                <input ref={cutInput} type="file" accept="video/*" hidden onChange={(e) => { addFiles([...e.target.files], { cut: true }); e.target.value = ''; }} />
              </div>
              <p className="hint tight">Add short clips from your computer, or cut one long video into clips. You can mix both. You can also drop files anywhere on the page.</p>

              {clips.map((c, i) => (
                <ClipCard
                  key={c.id} clip={c} index={i} count={clips.length} url={getUrl(c.fileId)}
                  onPatch={(p) => patchClip(c.id, p)}
                  onMove={(d) => moveClip(i, d)}
                  onDelete={() => removeClip(c.id)}
                  onCut={() => { player.stop(); setCutId(c.id); }}
                  onJump={() => player.seek(buildTimeline(clips)[i].off)}
                  onDropOn={dropOn}
                />
              ))}

              {!!clips.length && (
                <>
                  <label className="lbl">Play order (ranks stay with their clips)</label>
                  <div className="mini tightTop">
                    <button onClick={shuffleKeepBestLast} title="Random order, the clip ranked #1 plays last">🔀 Shuffle, #1 last</button>
                    <button onClick={sortCountdown} title="Highest rank number first, #1 last">Countdown N → 1</button>
                  </div>
                  <label className="lbl">Numbering (by current order)</label>
                  <div className="mini tightTop">
                    <button onClick={numberAsc} title="First clip = 1, second = 2 …">Number 1 → N</button>
                    <button onClick={numberDesc} title="First clip = N … last clip = 1">Number N → 1</button>
                  </div>
                  <div className="row c3 end">
                    <Field label="Max seconds per clip"><Num value={settings.maxSec} min={0.5} step={0.5} onChange={(n) => set({ maxSec: n })} /></Field>
                    <button onClick={trimAll}>Trim all</button>
                    <button onClick={fullLength}>Full length</button>
                  </div>
                  <div className="mini"><button className="danger" onClick={clearProjectAll}>Clear project &amp; saved files</button></div>
                </>
              )}
            </div>
          )}

          {tab === 'title' && (
            <div className="box">
              <Field label="Title  ·  *word* = colour 1  ·  [word] = colour 2">
                <textarea rows={3} value={settings.title} onChange={(e) => set({ title: e.target.value })} />
              </Field>
              <div className="row c4">
                <Field label="Colour 1"><input type="color" value={settings.c1} onChange={(e) => set({ c1: e.target.value })} /></Field>
                <Field label="Colour 2"><input type="color" value={settings.c2} onChange={(e) => set({ c2: e.target.value })} /></Field>
                <Field label="Font size"><Num value={settings.titleSize} min={30} max={220} onChange={(n) => set({ titleSize: n })} /></Field>
                <Field label="Bar height"><Num value={settings.titleH} min={80} max={600} onChange={(n) => set({ titleH: n })} /></Field>
              </div>
            </div>
          )}

          {tab === 'look' && (
            <div className="box">
              <div className="row c2">
                <Field label="Transition between clips">
                  <select value={settings.trans} onChange={(e) => set({ trans: e.target.value })}>
                    <option value="none">None (hard cut)</option>
                    <option value="zoom">Zoom punch</option>
                    <option value="flash">Flash</option>
                    <option value="fade">Fade from black</option>
                    <option value="slide">Slide in</option>
                  </select>
                </Field>
                <Field label="Length (s)"><Num value={settings.transDur} min={0.1} max={1} step={0.1} onChange={(n) => set({ transDur: Math.max(0.1, Math.min(1, n)) })} /></Field>
              </div>
              <div className="row c2">
                <Field label="Video fit">
                  <select value={settings.fit} onChange={(e) => set({ fit: e.target.value })}>
                    <option value="cover">Fill the screen (crop)</option>
                    <option value="contain">Fit (black bars)</option>
                    <option value="blur">Fit + blurred background</option>
                  </select>
                </Field>
                <Field label="Bottom space"><Num value={settings.bottomH} min={0} max={600} onChange={(n) => set({ bottomH: n })} /></Field>
              </div>
              <div className="row c3">
                <Field label="Rank list">
                  <select value={settings.listMode} onChange={(e) => set({ listMode: e.target.value })}>
                    <option value="full">Full list</option>
                    <option value="current">Current clip only</option>
                    <option value="none">Hidden</option>
                  </select>
                </Field>
                <Field label="Max rows at once"><Num value={settings.maxRows} min={3} max={20} step={1} onChange={(n) => set({ maxRows: Math.max(3, Math.min(20, Math.round(n))) })} /></Field>
                <label className="chk"><input type="checkbox" checked={settings.showNumbers} onChange={(e) => set({ showNumbers: e.target.checked })} />Show rank numbers</label>
              </div>
              <div className="row c2">
                <Field label="Clip text">
                  <select value={settings.labelMode} onChange={(e) => set({ labelMode: e.target.value })}>
                    <option value="keep">Stays after its clip plays</option>
                    <option value="playing">Only while its clip plays</option>
                  </select>
                </Field>
              </div>
              <div className="row c3">
                <Field label="Rank number size"><Num value={settings.numSize} min={30} max={200} onChange={(n) => set({ numSize: n })} /></Field>
                <Field label="Label size"><Num value={settings.labelSize} min={24} max={160} onChange={(n) => set({ labelSize: n })} /></Field>
                <Field label="List starts (px)"><Num value={settings.listTop} min={0} max={900} onChange={(n) => set({ listTop: n })} /></Field>
              </div>
              <Field label="Watermark / credit text"><input type="text" value={settings.wm} placeholder="@yourchannel" onChange={(e) => set({ wm: e.target.value })} /></Field>
              <label className="lbl">Rank colours (1, 2, 3 …)</label>
              <div className="rc">
                {rc.map((c, i) => (
                  <div key={i}>
                    <input type="color" value={c} onChange={(e) => set({ rankColors: rc.map((x, j) => (j === i ? e.target.value : x)) })} />
                    <span>{i + 1}</span>
                  </div>
                ))}
              </div>
              <div className="mini"><button onClick={() => setSettings(DEFAULT_SETTINGS)}>Reset to defaults</button></div>
            </div>
          )}

          {tab === 'export' && (
            <div className="box">
              <div className="row c3">
                <Field label="Resolution">
                  <select value={settings.res} onChange={(e) => set({ res: e.target.value })}>
                    <option value="1080">1080 × 1920 (Full HD)</option>
                    <option value="720">720 × 1280</option>
                  </select>
                </Field>
                <Field label="Frame rate">
                  <select value={settings.fps} onChange={(e) => set({ fps: +e.target.value })}>
                    <option value={24}>24</option><option value={30}>30</option><option value={60}>60</option>
                  </select>
                </Field>
                <Field label="Quality (Mbps)"><Num value={settings.mbps} min={2} max={40} onChange={(n) => set({ mbps: n })} /></Field>
              </div>
              {!canEncode() && <p className="msg bad">This browser can't encode video. Use Chrome or Edge.</p>}
              {ex.result && (
                <div className="result">
                  <video src={ex.result.url} controls playsInline />
                  <a className="btn pri" href={ex.result.url} download={ex.result.name}>Download {ex.result.name}</a>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {dragOn && <div className="dropVeil">Drop videos to add them</div>}

      {cutClip && (
        <CutModal
          clip={cutClip} url={getUrl(cutClip.fileId)}
          onClose={() => setCutId(null)}
          onSplitHere={splitHere} onSplitEqual={splitEqual} onSplitEvery={splitEvery} onApplyCuts={applyCuts}
          onPatch={(p) => patchClip(cutClip.id, p)}
        />
      )}
    </div>
  );
}
