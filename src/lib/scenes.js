import { seekVideo } from './videoPool.js';

const SW = 48, SH = 27;
const BINS = 8;

/** 2x2 spatial colour histogram (robust to motion, reacts to real scene changes). */
function histogram(data) {
  const h = new Float32Array(4 * 3 * BINS);
  const cnt = [0, 0, 0, 0];
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const blk = (y < 14 ? 0 : 2) + (x < 24 ? 0 : 1);
      const p = (y * SW + x) * 4;
      cnt[blk]++;
      h[(blk * 3 + 0) * BINS + (data[p] >> 5)]++;
      h[(blk * 3 + 1) * BINS + (data[p + 1] >> 5)]++;
      h[(blk * 3 + 2) * BINS + (data[p + 2] >> 5)]++;
    }
  }
  for (let b = 0; b < 4; b++) {
    for (let k = 0; k < 3 * BINS; k++) h[b * 3 * BINS + k] /= cnt[b] * 4;
  }
  return h;
}

/** 0 (identical) … 2 (nothing in common) */
function dist(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / 3;
}

/**
 * Finds hard cuts between `start` and `end` (seconds) of a video URL.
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
    return histogram(ctx.getImageData(0, 0, SW, SH).data);
  };

  const T = 0.8 - sens * 0.05;   // 0.75 … 0.30
  const minLen = 0.8;
  const step = 0.2;
  const times = [], score = [];
  let prev = null;
  try {
    const n = Math.floor((end - start) / step);
    for (let i = 0; i <= n; i++) {
      if (signal && signal.cancelled) throw new Error('Cancelled');
      const t = start + i * step;
      const cur = await grab(t);
      times.push(t);
      score.push(prev ? dist(prev, cur) : 0);
      prev = cur;
      if (i % 3 === 0) onProgress && onProgress((i / n) * 0.85);
    }
    /* candidates: local peaks above the threshold */
    const cands = [];
    for (let i = 1; i < score.length; i++) {
      const l = score[i - 1], r = i + 1 < score.length ? score[i + 1] : 0;
      if (score[i] >= T && score[i] >= l && score[i] >= r) cands.push({ i, score: score[i] });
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
        const d = dist(last, cur);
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
