export function buildTimeline(clips) {
  let off = 0;
  return clips.map((c) => {
    const d = Math.max(0.1, c.end - c.start);
    const o = { c, off, d };
    off += d;
    return o;
  });
}

export const totalOf = (tl) => (tl.length ? tl[tl.length - 1].off + tl[tl.length - 1].d : 0);

export function locate(tl, t) {
  if (!tl.length) return null;
  for (let i = 0; i < tl.length; i++) {
    if (t < tl[i].off + tl[i].d || i === tl.length - 1) {
      return { i, seg: tl[i], local: Math.min(Math.max(t - tl[i].off, 0), tl[i].d) };
    }
  }
  return null;
}

export function renumber(clips) {
  return clips.map((c, i) => ({ ...c, rank: i + 1 }));
}
