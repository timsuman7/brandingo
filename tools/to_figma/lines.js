(() => {
  const range = document.createRange();
  for (const c of window.__conts) {
    const lines = [[]]; let curBottom = null;
    for (const ch of c.chars) {
      const L = lines[lines.length - 1];
      if (ch.br) { lines.push([]); curBottom = null; continue; }
      if (ch.ch === ' ') { L.push(ch); continue; }
      range.setStart(ch.node, ch.i); range.setEnd(ch.node, ch.i + 1);
      const r = range.getClientRects()[0];
      if (!r) { L.push(ch); continue; }
      const mid = (r.top + r.bottom) / 2;
      if (curBottom !== null && mid > curBottom && L.some(x => x.ch !== ' ')) { lines.push([ch]); curBottom = r.bottom; continue; }
      L.push(ch); curBottom = curBottom === null ? r.bottom : Math.max(curBottom, r.bottom);
    }
    c.lines = lines.map(l => { while (l.length && l[0].ch === ' ') l.shift(); while (l.length && l[l.length - 1].ch === ' ') l.pop(); return l; });
    while (c.lines.length && !c.lines[c.lines.length - 1].length) c.lines.pop();
    while (c.lines.length && !c.lines[0].length) c.lines.shift();
  }
  return window.__conts.length;
})()
