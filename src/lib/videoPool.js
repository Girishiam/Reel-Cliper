const pool = new Map();
let host = null;

function ensureHost() {
  if (!host) {
    host = document.createElement('div');
    host.style.cssText =
      'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;z-index:-1';
    document.body.appendChild(host);
  }
  return host;
}

export function getVideo(id, url) {
  let v = pool.get(id);
  if (!v || v.dataset.src !== url) {
    if (v) v.remove();
    v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    v.src = url;
    v.dataset.src = url;
    ensureHost().appendChild(v);
    pool.set(id, v);
  }
  return v;
}

export function dropVideo(id) {
  const v = pool.get(id);
  if (v) {
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
    pool.delete(id);
  }
}

export function pauseAll() {
  pool.forEach((v) => {
    try { v.pause(); } catch { /* ignore */ }
  });
}

const once = (el, ev, ms) =>
  new Promise((res) => {
    const done = () => { el.removeEventListener(ev, done); res(); };
    el.addEventListener(ev, done);
    setTimeout(done, ms);
  });

export async function seekVideo(v, t) {
  if (v.readyState < 1) await once(v, 'loadedmetadata', 4000);
  if (Math.abs(v.currentTime - t) < 0.001) {
    if (v.readyState < 2) await once(v, 'loadeddata', 2500);
    return;
  }
  await new Promise((res) => {
    const done = () => { v.removeEventListener('seeked', done); res(); };
    v.addEventListener('seeked', done);
    v.currentTime = t;
    setTimeout(done, 2500);
  });
}

/** Reads duration / size of a video Blob. Resolves null if the browser can't decode it. */
export function probe(blob) {
  return new Promise((res) => {
    const url = URL.createObjectURL(blob);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => {
      const out = isFinite(v.duration) && v.videoWidth ? { dur: v.duration, w: v.videoWidth, h: v.videoHeight } : null;
      URL.revokeObjectURL(url);
      res(out);
    };
    v.onerror = () => { URL.revokeObjectURL(url); res(null); };
    v.src = url;
  });
}
