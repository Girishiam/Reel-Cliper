import { FONT, LABEL_FONT } from './defaults.js';

export function parseTitle(str, c1, c2) {
  return str.split('\n').map((line) => {
    const segs = [];
    const re = /\*([^*]+)\*|\[([^\]]+)\]|([^*[]+)/g;
    let m;
    while ((m = re.exec(line))) {
      if (m[1]) segs.push({ t: m[1], c: c1 });
      else if (m[2]) segs.push({ t: m[2], c: c2 });
      else segs.push({ t: m[3], c: '#fff' });
    }
    return segs;
  });
}

/**
 * Draws one frame on a 1080x1920 logical canvas, scaled to width W.
 * loc = { i, seg:{c}, local } (from timeline.locate) or null.
 */
export function drawFrame(ctx, W, loc, k, clips, getVideo) {
  const s = W / 1080;
  const LW = 1080, LH = 1920;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, LW, LH);
  const y0 = k.titleH, y1 = LH - k.bottomH, ah = Math.max(50, y1 - y0);

  /* video */
  if (loc) {
    const v = getVideo(loc.seg.c);
    if (v && v.videoWidth && v.readyState >= 2) {
      const vw = v.videoWidth, vh = v.videoHeight;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y0, LW, ah);
      ctx.clip();
      if (k.fit === 'cover') {
        const sc = Math.max(LW / vw, ah / vh), dw = vw * sc, dh = vh * sc;
        ctx.drawImage(v, (LW - dw) / 2, y0 + (ah - dh) / 2, dw, dh);
      } else {
        if (k.fit === 'blur') {
          const sc = Math.max(LW / vw, ah / vh), dw = vw * sc, dh = vh * sc;
          ctx.filter = 'blur(40px) brightness(0.55)';
          ctx.drawImage(v, (LW - dw) / 2 - 40, y0 + (ah - dh) / 2 - 40, dw + 80, dh + 80);
          ctx.filter = 'none';
        }
        const sc = Math.min(LW / vw, ah / vh), dw = vw * sc, dh = vh * sc;
        ctx.drawImage(v, (LW - dw) / 2, y0 + (ah - dh) / 2, dw, dh);
      }
      ctx.restore();
    }
  }

  /* title bar */
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, LW, y0);
  const lines = parseTitle(k.title, k.c1, k.c2).filter((l) => l.length);
  if (lines.length) {
    let size = k.titleSize;
    ctx.font = `${size}px ${FONT}`;
    const widthOf = (l) => l.reduce((a, sg) => a + ctx.measureText(sg.t).width, 0);
    const maxW = Math.max(...lines.map(widthOf));
    const f = Math.min(1, (LW - 70) / Math.max(1, maxW), (y0 - 30) / (lines.length * size * 1.12));
    size *= f;
    ctx.font = `${size}px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    lines.forEach((l, i) => {
      let x = (LW - widthOf(l)) / 2;
      const y = y0 / 2 + (i - (lines.length - 1) / 2) * size * 1.12;
      l.forEach((sg) => {
        ctx.fillStyle = sg.c;
        ctx.fillText(sg.t, x, y);
        x += ctx.measureText(sg.t).width;
      });
    });
  }

  /* rank list */
  const N = Math.max(1, clips.length, ...clips.map((c) => +c.rank || 0));
  const top = y0 + k.listTop;
  const avail = Math.max(100, ah - k.listTop - 30);
  const step = Math.min(k.numSize * 1.55, avail / N);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.font = `${k.numSize}px ${FONT}`;
  const numW = ctx.measureText(N >= 10 ? '00.' : '0.').width;
  for (let r = 1; r <= N; r++) {
    const y = top + step * (r - 1) + step / 2;
    const col = k.rankColors[(r - 1) % k.rankColors.length];
    ctx.font = `${k.numSize}px ${FONT}`;
    ctx.lineWidth = k.numSize * 0.14;
    ctx.strokeStyle = '#000';
    ctx.strokeText(r + '.', 44, y);
    ctx.fillStyle = col;
    ctx.fillText(r + '.', 44, y);
    const owner = clips.findIndex((c) => +c.rank === r);
    if (owner !== -1 && loc && owner <= loc.i && clips[owner].label) {
      const lx = 44 + numW + 16;
      ctx.save();
      if (owner === loc.i) {
        const p = Math.min(1, loc.local / 0.28);
        const sc = 1 + 0.22 * Math.sin(p * Math.PI);
        ctx.translate(lx, y);
        ctx.scale(sc, sc);
        ctx.translate(-lx, -y);
      }
      ctx.font = `bold ${k.labelSize}px ${LABEL_FONT}`;
      ctx.lineWidth = k.labelSize * 0.17;
      ctx.strokeStyle = '#000';
      ctx.fillStyle = '#fff';
      const maxLW = LW - lx - 30;
      let txt = clips[owner].label;
      while (txt.length > 1 && ctx.measureText(txt).width > maxLW) txt = txt.slice(0, -1);
      ctx.strokeText(txt, lx, y);
      ctx.fillText(txt, lx, y);
      ctx.restore();
    }
  }

  /* watermark */
  if (k.wm && k.wm.trim()) {
    ctx.font = `bold 38px ${LABEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillText(k.wm.trim(), LW / 2, LH - k.bottomH / 2);
    ctx.textAlign = 'left';
  }
}
