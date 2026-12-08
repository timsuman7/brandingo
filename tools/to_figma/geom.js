(() => {
  const { xform, clipOf, zkey, R, CS, groups } = window.__h; const SY = window.scrollY;
  const range = document.createRange(); const out = [];
  for (const c of window.__conts) {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9, n = 0;
    for (const line of c.lines) for (const ch of line) {
      if (ch.ch === ' ') continue;
      range.setStart(ch.node, ch.i); range.setEnd(ch.node, ch.i + 1);
      const q = range.getClientRects()[0]; if (!q || q.width === 0) continue;
      l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); n++;
    }
    if (!n) continue;
    const cl = clipOf(c.ct);
    if (r <= cl.l + 1 || l >= cl.r - 1 || b <= cl.t + 1 || t >= cl.b - 1) continue;
    const gr = groups[c.g]; if (b + SY <= gr.y || t + SY >= gr.y + gr.h) continue;
    const xf = xform(c.ct); const s = CS(c.ct);
    let align = s.textAlign; align = /center/.test(align) ? 'C' : /right|end/.test(align) ? 'R' : 'L';
    // merge runs
    const lines = c.lines.map(line => { const runs = []; for (const ch of line) { const last = runs[runs.length - 1]; if (last && last.s === ch.s) last.t += ch.ch; else runs.push({ t: ch.ch, s: ch.s }); } return runs; });
    const txt = lines.map(x => x.map(y => y.t).join('')).join(' ').slice(0, 40);
    out.push({ k: 'text', g: c.g, blk: window.__BLK ? window.__BLK(c.ct) : null, z: [...zkey(c.ct, c.g), 1], name: txt, align, ang: Math.abs(xf.ang) > 0.3 ? +xf.ang.toFixed(2) : 0, sc: +xf.sc.toFixed(4), l: R(l), t: R(t + SY), r: R(r), b: R(b + SY), lines, styles: c.styles,
      partial: (l < cl.l - 1 || r > cl.r + 1 || t < cl.t - 1 || b > cl.b + 1) });
  }
  return out;
})()
