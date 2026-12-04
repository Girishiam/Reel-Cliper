import { useCallback, useEffect, useRef, useState } from 'react';
import { drawFrame } from './draw.js';
import { buildTimeline, totalOf, locate } from './timeline.js';
import { pauseAll, seekVideo } from './videoPool.js';

/** Live preview: draws the project on a canvas, plays clips one after another. */
export function usePlayer(canvasRef, clips, settings, getVideo) {
  const st = useRef({ playing: false, t: 0, last: 0, active: -1, raf: 0 });
  const latest = useRef({});
  latest.current = { clips, settings, getVideo };
  const [ui, setUi] = useState({ playing: false, t: 0 });

  const draw = useCallback(() => {
    const { clips, settings, getVideo } = latest.current;
    const cv = canvasRef.current;
    if (!cv) return;
    const tl = buildTimeline(clips);
    drawFrame(cv.getContext('2d'), cv.width, locate(tl, st.current.t), settings, clips, getVideo);
  }, [canvasRef]);

  const stop = useCallback(() => {
    cancelAnimationFrame(st.current.raf);
    st.current.playing = false;
    st.current.active = -1;
    pauseAll();
    setUi((u) => ({ ...u, playing: false }));
  }, []);

  const seek = useCallback(async (t) => {
    stop();
    const { clips, getVideo } = latest.current;
    const tl = buildTimeline(clips);
    const total = totalOf(tl);
    st.current.t = Math.max(0, Math.min(t, total));
    const loc = locate(tl, st.current.t);
    if (loc) await seekVideo(getVideo(loc.seg.c), loc.seg.c.start + loc.local);
    draw();
    setUi({ playing: false, t: st.current.t });
  }, [stop, draw]);

  const loop = useCallback((ts) => {
    const s = st.current;
    if (!s.playing) return;
    const { clips, getVideo } = latest.current;
    const dt = Math.min(0.1, (ts - s.last) / 1000);
    s.last = ts;
    s.t += dt;
    const tl = buildTimeline(clips);
    const total = totalOf(tl);
    if (s.t >= total) {
      stop();
      seek(0);
      return;
    }
    const loc = locate(tl, s.t);
    const c = loc.seg.c;
    const v = getVideo(c);
    const want = c.start + loc.local;
    if (loc.i !== s.active) {
      pauseAll();
      s.active = loc.i;
      v.muted = !!c.mute;
      v.currentTime = want;
      v.play().catch(() => {});
    } else if (Math.abs(v.currentTime - want) > 0.35) {
      v.currentTime = want;
    }
    draw();
    setUi({ playing: true, t: s.t });
    s.raf = requestAnimationFrame(loop);
  }, [draw, stop, seek]);

  const toggle = useCallback(() => {
    const s = st.current;
    if (s.playing) return stop();
    const { clips } = latest.current;
    if (!clips.length) return;
    const total = totalOf(buildTimeline(clips));
    if (s.t >= total - 0.05) s.t = 0;
    s.playing = true;
    s.active = -1;
    s.last = performance.now();
    setUi((u) => ({ ...u, playing: true }));
    s.raf = requestAnimationFrame(loop);
  }, [loop, stop]);

  // settings changed -> just redraw (unless playing: the loop redraws)
  useEffect(() => {
    if (!st.current.playing) draw();
  }, [settings, draw]);

  // clips changed -> make sure the right frame is loaded
  useEffect(() => {
    if (st.current.playing) return;
    seek(st.current.t);
  }, [clips, seek]);

  // font finished loading -> redraw
  useEffect(() => {
    if (document.fonts && document.fonts.load) document.fonts.load('80px Anton').then(draw).catch(() => {});
  }, [draw]);

  useEffect(() => () => { cancelAnimationFrame(st.current.raf); pauseAll(); }, []);

  return { ui, toggle, seek, stop, redraw: draw };
}
