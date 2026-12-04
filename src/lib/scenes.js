import { seekVideo } from './videoPool.js';

const SW = 48, SH = 27;

function diff(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i += 4) {
    s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return s / ((a.length / 4) * 3);
}

/**
 * Finds hard cuts between `start` and `end` (seconds) of a video URL.
 * Samples small frames, then refines each candidate at a finer step.
 * sens: 1 (only obvious cuts) … 10 (very sensitive). Returns cut times in seconds.
 */
export async function detectScenes(url, start, end, { sens = 5, onProgress, signal } = {}) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = url;
  await new Promise((res) => { v.onloadedmetadata = res; v.onerror = res; });
  const cv = document.createElement('canvas');
  cv.width = SW;
  cv.height = SH;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const grab = async (t) => {
    await seekVideo(v, Math.min(t, (v.duration || end) - 0.01));
    ctx.drawImage(v, 0, 0, SW, SH);
    return ctx.getImageData(0, 0, SW, SH).data;
  };

  const absMin = 34 - sens * 2.2;       // 31.8 … 12
  const ratio = 3.1 - sens * 0.18;      // 2.9 … 1.3
  const minLen = 0.8;
  const step = 0.2;
  const times = [], diffs = [];
  let prev = null;
  try {
    const n = Math.floor((end - start) / step);
    for (let i = 0; i <= n; i++) {
      if (signal && signal.cancelled) throw new Error('Cancelled');
      const t = start + i * step;
      const cur = await grab(t);
      times.push(t);
      diffs.push(prev ? diff(prev, cur) : 0);
      prev = cur;
      if (i % 3 === 0) onProgress && onProgress((i / n) * 0.85);
    }
    /* candidates: strong jump compared with the neighbours */
    const cands = [];
    for (let i = 1; i < diffs.length; i++) {
      let sum = 0, cnt = 0;
      for (let j = Math.max(1, i - 4); j <= Math.min(diffs.length - 1, i + 4); j++) if (j !== i) { sum += diffs[j]; cnt++; }
      const ctxAvg = cnt ? sum / cnt : 0;
      if (diffs[i] > absMin && diffs[i] > ctxAvg * ratio) cands.push({ i, score: diffs[i] });
    }
    /* refine each candidate between its two samples */
    const cuts = [];
    let k = 0;
    for (const c of cands) {
      if (signal && signal.cancelled) throw new Error('Cancelled');
      const t0 = times[c.i - 1], t1 = times[c.i];
      const sub = 8;
      let best = t1, bestD = -1, last = await grab(t0);
      for (let s = 1; s <= sub; s++) {
        const t = t0 + ((t1 - t0) * s) / sub;
        const cur = await grab(t);
        const d = diff(last, cur);
        if (d > bestD) { bestD = d; best = t; }
        last = cur;
      }
      cuts.push({ t: best, score: c.score });
      onProgress && onProgress(0.85 + (++k / cands.length) * 0.15);
    }
    /* enforce a minimum scene length (keep the stronger cut) */
    const out = [];
    for (const c of cuts) {
      if (c.t - start < 0.5 || end - c.t < 0.5) continue;
      const last = out[out.length - 1];
      if (last && c.t - last.t < minLen) { if (c.score > last.score) out[out.length - 1] = c; }
      else out.push(c);
    }
    return out.map((c) => +c.t.toFixed(2));
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}
