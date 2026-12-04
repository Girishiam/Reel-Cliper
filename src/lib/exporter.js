import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { drawFrame } from './draw.js';
import { buildTimeline, totalOf, locate } from './timeline.js';
import { seekVideo } from './videoPool.js';
import { getBlob } from './fileStore.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const canEncode = () => typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window;

async function buildAudio(tl, total, sr) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const dec = new Ctx({ sampleRate: sr });
  const off = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
  const cache = new Map(); // one decode per source file, even if it was split into many clips
  let any = false;
  for (const seg of tl) {
    if (seg.c.mute) continue;
    try {
      if (!cache.has(seg.c.fileId)) {
        const blob = getBlob(seg.c.fileId);
        cache.set(seg.c.fileId, blob.arrayBuffer().then((ab) => dec.decodeAudioData(ab)));
      }
      const buf = await cache.get(seg.c.fileId);
      const src = off.createBufferSource();
      src.buffer = buf;
      src.connect(off.destination);
      src.start(seg.off, seg.c.start, seg.d);
      any = true;
    } catch (e) {
      console.warn('No audio for', seg.c.name, e);
    }
  }
  try { dec.close(); } catch { /* ignore */ }
  return any ? off.startRendering() : null;
}

async function pickVideoCodec(W, H, fps, bitrate) {
  const tries = [
    { codec: 'avc1.640034', mux: 'avc', extra: { avc: { format: 'avc' } } },
    { codec: 'avc1.640032', mux: 'avc', extra: { avc: { format: 'avc' } } },
    { codec: 'avc1.4d0034', mux: 'avc', extra: { avc: { format: 'avc' } } },
    { codec: 'vp09.00.51.08', mux: 'vp9', extra: {} },
    { codec: 'vp8', mux: 'vp8', extra: {} }
  ];
  for (const t of tries) {
    try {
      const r = await VideoEncoder.isConfigSupported({ codec: t.codec, width: W, height: H, bitrate, framerate: fps, ...t.extra });
      if (r.supported) return t;
    } catch { /* try next */ }
  }
  return null;
}

async function pickAudioCodec(sr) {
  for (const t of [{ codec: 'mp4a.40.2', mux: 'aac' }, { codec: 'opus', mux: 'opus' }]) {
    try {
      const r = await AudioEncoder.isConfigSupported({ codec: t.codec, sampleRate: sr, numberOfChannels: 2, bitrate: 160000 });
      if (r.supported) return t;
    } catch { /* try next */ }
  }
  return null;
}

/**
 * Renders the whole project to an MP4 Blob (all in the browser).
 * onProgress(fraction 0..1, text). Throws Error('Cancelled.') if signal.cancelled becomes true.
 */
export async function exportVideo({ clips, settings, getVideo, onProgress, signal }) {
  const W = settings.res === '1080' ? 1080 : 720;
  const H = W === 1080 ? 1920 : 1280;
  const fps = settings.fps;
  const bitrate = Math.round((settings.mbps || 12) * 1e6 * (W / 1080));
  const tl = buildTimeline(clips);
  const total = totalOf(tl);
  const nFrames = Math.round(total * fps);
  let venc = null, aenc = null;
  try {
    onProgress(0, 'Preparing…');
    const vc = await pickVideoCodec(W, H, fps, bitrate);
    if (!vc) throw new Error('This browser has no usable video encoder. Try Chrome or Edge.');
    const SR = 48000;
    let audioBuf = null, ac = null;
    if ('AudioEncoder' in window) {
      onProgress(0, 'Reading audio…');
      audioBuf = await buildAudio(tl, total, SR);
      if (audioBuf) {
        ac = await pickAudioCodec(SR);
        if (!ac) audioBuf = null;
      }
    }
    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: vc.mux, width: W, height: H, frameRate: fps },
      ...(audioBuf ? { audio: { codec: ac.mux, numberOfChannels: 2, sampleRate: SR } } : {}),
      fastStart: 'in-memory'
    });
    let encErr = null;
    venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { encErr = e; } });
    venc.configure({ codec: vc.codec, width: W, height: H, bitrate, framerate: fps, latencyMode: 'quality', ...vc.extra });

    if (document.fonts && document.fonts.load) await document.fonts.load('80px Anton').catch(() => {});
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    const t0 = performance.now();
    for (let f = 0; f < nFrames; f++) {
      if (signal.cancelled) throw new Error('Cancelled.');
      if (encErr) throw encErr;
      const t = Math.min(f / fps, total - 1e-4);
      const loc = locate(tl, t);
      const c = loc.seg.c;
      const v = getVideo(c);
      await seekVideo(v, Math.min(c.start + loc.local, (v.duration || c.end) - 0.001));
      drawFrame(ctx, W, loc, settings, clips, getVideo);
      const frame = new VideoFrame(cv, { timestamp: Math.round((f * 1e6) / fps), duration: Math.round(1e6 / fps) });
      venc.encode(frame, { keyFrame: f % (fps * 2) === 0 });
      frame.close();
      while (venc.encodeQueueSize > 6) await sleep(2);
      if (f % 4 === 0) {
        const p = f / nFrames;
        const el = (performance.now() - t0) / 1000;
        const eta = p > 0.02 ? (el / p) * (1 - p) : 0;
        onProgress(p * 0.92, `Rendering video… ${Math.round(p * 100)}%${eta ? ` · about ${Math.ceil(eta)}s left` : ''}`);
        await sleep(0);
      }
    }
    await venc.flush();
    if (encErr) throw encErr;

    if (audioBuf) {
      onProgress(0.93, 'Encoding audio…');
      aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => { encErr = e; } });
      aenc.configure({ codec: ac.codec, sampleRate: SR, numberOfChannels: 2, bitrate: 160000 });
      const ch0 = audioBuf.getChannelData(0);
      const ch1 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : ch0;
      const CH = 4800;
      for (let i = 0; i < audioBuf.length; i += CH) {
        const n = Math.min(CH, audioBuf.length - i);
        const data = new Float32Array(n * 2);
        data.set(ch0.subarray(i, i + n), 0);
        data.set(ch1.subarray(i, i + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / SR) * 1e6), data });
        aenc.encode(ad);
        ad.close();
        while (aenc.encodeQueueSize > 30) await sleep(2);
      }
      await aenc.flush();
      if (encErr) throw encErr;
    }
    onProgress(0.98, 'Finishing file…');
    muxer.finalize();
    const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
    return {
      blob, W, H, fps,
      hasAudio: !!audioBuf,
      codec: vc.mux === 'avc' ? 'H.264 MP4' : `MP4 (${vc.mux.toUpperCase()})`
    };
  } finally {
    try { if (venc && venc.state !== 'closed') venc.close(); } catch { /* ignore */ }
    try { if (aenc && aenc.state !== 'closed') aenc.close(); } catch { /* ignore */ }
  }
}
