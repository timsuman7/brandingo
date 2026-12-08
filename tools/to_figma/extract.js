// Runs in page. Returns {groups, items}. Coordinates are document coords (CSS px).
(() => {
  const SY = window.scrollY;
  const header = [...document.querySelectorAll('header')].find(h => !h.closest('section'));
  const sections = [...document.querySelectorAll('section.main__contents__wr')];
  const footer = document.querySelector('footer');
  // window.__G (optional): function returning the elements to treat as top-level groups
  const groupEls = (window.__G ? window.__G() : [header, ...sections, footer]).filter(Boolean);
  const groups = groupEls.map((g, i) => {
    const r = g.getBoundingClientRect();
    const cls = g === header ? 'header' : g === footer ? 'footer' : (g.className.split(' ').find(c => /__section$/.test(c)) || g.className);
    // effective background: walk up for first opaque bg
    let bg = null;
    for (let e = g; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const p = col(c); if (p && p.a > 0) { bg = p; break; } }
    return { i, cls, x: r.left, y: r.top + SY, w: r.width, h: r.height, bg };
  });
  function groupOf(el) { for (let i = 0; i < groupEls.length; i++) if (groupEls[i].contains(el)) return i; return -1; }

  function col(s) {
    if (!s) return null;
    let m = s.match(/rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p.length > 3 ? p[3] : 1 }; }
    m = s.match(/color\(srgb ([^)]+)\)/);
    if (m) { const p = m[1].split(/[\s\/]+/).filter(Boolean).map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
    return null;
  }
  const idx = new Map(); document.querySelectorAll('*').forEach((e, i) => idx.set(e, i));
  const csCache = new Map(); const CS = e => { let c = csCache.get(e); if (!c) { c = getComputedStyle(e); csCache.set(e, c); } return c; };
  function effOp(el) { let o = 1; for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = CS(e); if (c.display === 'none') return 0; o *= parseFloat(c.opacity); } if (CS(el).visibility === 'hidden') return 0; return o; }
  function xform(el) { let a = 0, s = 1; for (let e = el; e && e !== document.body; e = e.parentElement) { const t = CS(e).transform; if (t && t !== 'none') { const m = new DOMMatrix(t); a += Math.atan2(m.b, m.a); s *= Math.hypot(m.a, m.b); } } return { ang: a * 180 / Math.PI, sc: s }; }
  function clipOf(el) {
    let r = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
    for (let e = el.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      const c = CS(e); const ox = c.overflowX !== 'visible', oy = c.overflowY !== 'visible';
      if (!ox && !oy) continue; const q = e.getBoundingClientRect();
      if (ox) { r.l = Math.max(r.l, q.left); r.r = Math.min(r.r, q.right); }
      if (oy) { r.t = Math.max(r.t, q.top); r.b = Math.min(r.b, q.bottom); }
    }
    return r;
  }
  function zkey(el, g) {
    const root = groupEls[g]; const chain = [];
    for (let e = el; e && e !== root; e = e.parentElement) chain.push(e);
    chain.reverse();
    const key = []; let start = 0;
    while (true) {
      let k = -1;
      for (let j = start; j < chain.length; j++) { const c = CS(chain[j]); if (c.zIndex !== 'auto' && (c.position !== 'static' || /flex|grid/.test(CS(chain[j].parentElement).display))) { k = j; break; } }
      if (k === -1) break;
      key.push(parseInt(CS(chain[k]).zIndex) || 0, idx.get(chain[k])); start = k + 1;
    }
    let owner = null; for (let j = chain.length - 1; j >= start; j--) { if (CS(chain[j]).position !== 'static') { owner = chain[j]; break; } }
    key.push(owner ? 0 : -0.5, owner ? idx.get(owner) : 0, idx.get(el));
    return key;
  }
  function shadows(s) {
    if (!s || s === 'none') return [];
    const parts = []; let d = 0, cur = '';
    for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += ch; }
    parts.push(cur);
    return parts.map(p => { const inset = /inset/.test(p); const c = col(p); const nums = p.replace(/rgba?\([^)]*\)|color\([^)]*\)|inset/g, '').trim().split(/\s+/).map(parseFloat).filter(n => !isNaN(n)); return { inset, c, x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, spread: nums[3] || 0 }; }).filter(s => s.c && s.c.a > 0);
  }
  function splitTop(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; }
  function linGrad(bgi) {
    // only a single linear-gradient with % / no positions
    const layers = splitTop(bgi); if (layers.length !== 1) return null;
    const m = layers[0].match(/^linear-gradient\((.*)\)$/); if (!m) return null;
    const args = splitTop(m[1]); let ang = 180;
    if (/deg$/.test(args[0])) { ang = parseFloat(args.shift()); }
    else if (/^to /.test(args[0])) { const t = args.shift(); const map = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270, 'to top right': 45, 'to right top': 45, 'to bottom right': 135, 'to right bottom': 135, 'to bottom left': 225, 'to left bottom': 225, 'to top left': 315, 'to left top': 315 }; if (!(t in map)) return null; ang = map[t]; }
    const stops = [];
    for (const a of args) { const c = col(a); if (!c) return null; const rest = a.replace(/rgba?\([^)]*\)|color\([^)]*\)/, '').trim(); const ps = rest ? rest.split(/\s+/) : []; if (ps.some(p => !/%$/.test(p))) return null; stops.push({ c, p: ps.length ? parseFloat(ps[0]) / 100 : null }); if (ps.length > 1) stops.push({ c, p: parseFloat(ps[1]) / 100 }); }
    if (stops.length < 2) return null;
    if (stops[0].p == null) stops[0].p = 0; if (stops[stops.length - 1].p == null) stops[stops.length - 1].p = 1;
    for (let i = 1; i < stops.length - 1; i++) if (stops[i].p == null) { let j = i; while (stops[j].p == null) j++; const a = stops[i - 1].p, b = stops[j].p; for (let k = i; k < j; k++) stops[k].p = a + (b - a) * (k - i + 1) / (j - i + 1); }
    return { ang, stops };
  }
  const R = r => Math.round(r * 2) / 2;
  const items = []; let fx = 0;
  function mark(el) { if (!el.dataset.fx) el.dataset.fx = String(++fx); return el.dataset.fx; }
  const rasterTextEls = new Set();

  const all = [...document.body.querySelectorAll('*')];
  for (const el of all) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|BR|WBR)$/.test(el.tagName)) continue;
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    if (el.classList.contains('cursor__tail')) continue;
    const g = groupOf(el); if (g < 0) continue;
    if (g > 0 && header && header.contains(el)) continue;
    const c = CS(el); if (c.display === 'none' || c.display === 'contents') continue;
    const op = effOp(el); if (op < 0.03) continue;
    const r = el.getBoundingClientRect(); if (r.width < 0.5 || r.height < 0.5) { if (c.display !== 'inline') continue; }
    const cl = clipOf(el);
    if (r.right <= cl.l || r.left >= cl.r || r.bottom <= cl.t || r.top >= cl.b) continue;
    const gr = groups[g]; if (r.bottom + SY <= gr.y || r.top + SY >= gr.y + gr.h) continue;
    const xf = xform(el); const rot = Math.abs(xf.ang) > 0.3;
    const name = (typeof el.className === 'string' && el.className.trim() ? el.className.trim().split(/\s+/)[0] : el.tagName.toLowerCase());
    const z = zkey(el, g);
    const tag = el.tagName;
    const base = { g, z, name, op: +op.toFixed(3), blk: window.__BLK ? window.__BLK(el) : null };
    const vis = { x: R(Math.max(r.left, cl.l)), y: R(Math.max(r.top, cl.t) + SY), r: R(Math.min(r.right, cl.r)), b: R(Math.min(r.bottom, cl.b) + SY) };

    if (/^(IMG|CANVAS|VIDEO|IFRAME|PICTURE|OBJECT|EMBED)$/.test(tag) || (tag.toLowerCase() === 'svg' && el.querySelector('use,image,foreignObject,filter'))) {
      if (tag === 'PICTURE') continue;
      items.push({ ...base, k: 'raster', mode: 'self', fx: mark(el), ...vis }); continue;
    }
    if (tag.toLowerCase() === 'svg') {
      const clone = el.cloneNode(true);
      const os = [el, ...el.querySelectorAll('*')], cs2 = [clone, ...clone.querySelectorAll('*')];
      os.forEach((o, i) => { const s = getComputedStyle(o); const t = cs2[i]; for (const p of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-opacity', 'stroke-opacity', 'opacity', 'fill-rule', 'stroke-dasharray']) { const v = s.getPropertyValue(p); if (v && v !== 'none' || p === 'fill' || p === 'stroke') t.setAttribute(p, v); } t.removeAttribute('class'); t.removeAttribute('style'); });
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', el.getBoundingClientRect().width / xf.sc); clone.setAttribute('height', el.getBoundingClientRect().height / xf.sc);
      if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${r.width / xf.sc} ${r.height / xf.sc}`);
      items.push({ ...base, k: 'svg', fx: mark(el), svg: clone.outerHTML, x: R(r.left), y: R(r.top + SY), w: R(r.width), h: R(r.height), ang: rot ? +xf.ang.toFixed(2) : 0, cx: R(r.left + r.width / 2), cy: R(r.top + SY + r.height / 2), ow: R(el.getBoundingClientRect().width), oh: R(el.getBoundingClientRect().height) });
      continue;
    }
    // text with background-clip:text -> raster whole element incl. text
    if (/text/.test(c.webkitBackgroundClip || c.backgroundClip || '') ) {
      rasterTextEls.add(el); items.push({ ...base, k: 'raster', mode: 'deep', fx: mark(el), ...vis, x: vis.x - 4, r: vis.r + 4 }); continue;
    }
    const bg = col(c.backgroundColor); const bgi = c.backgroundImage;
    const sides = ['Top', 'Right', 'Bottom', 'Left'];
    const bw = sides.map(s => (c['border' + s + 'Style'] !== 'none' && c['border' + s + 'Style'] !== 'hidden') ? parseFloat(c['border' + s + 'Width']) || 0 : 0);
    const bc = sides.map(s => col(c['border' + s + 'Color']));
    const hasBorder = bw.some((w, i) => w > 0 && bc[i] && bc[i].a > 0);
    const hasBg = bg && bg.a > 0; const hasImg = bgi && bgi !== 'none';
    const lg = hasImg ? linGrad(bgi) : null;
    const sh = shadows(c.boxShadow).filter(s => !s.inset);
    const pseudo = ['::before', '::after'].some(p => { const s = getComputedStyle(el, p); if (!s.content || s.content === 'none' || s.content === 'normal' || s.display === 'none') return false; const pb = col(s.backgroundColor); return (pb && pb.a > 0) || (s.backgroundImage && s.backgroundImage !== 'none') || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0 || parseFloat(s.borderBottomWidth) > 0 || s.boxShadow !== 'none' || (s.content.replace(/["']/g, '').trim().length > 0) || (s.maskImage && s.maskImage !== 'none') || (s.webkitMaskImage && s.webkitMaskImage !== 'none'); });
    const maskEl = (c.maskImage && c.maskImage !== 'none') || (c.webkitMaskImage && c.webkitMaskImage !== 'none') || (c.clipPath && c.clipPath !== 'none');
    const rasterOwn = (hasImg && !lg) || maskEl;
    if (rasterOwn || pseudo) {
      const pad = pseudo ? 160 : 0;
      items.push({ ...base, k: 'raster', mode: rasterOwn ? 'own' : 'pseudo', fx: mark(el), x: R(Math.max(r.left - pad, cl.l, 0)), y: R(Math.max(r.top - pad, cl.t) + SY), r: R(Math.min(r.right + pad, cl.r, innerWidth)), b: R(Math.min(r.bottom + pad, cl.b) + SY), trim: true });
      if (rasterOwn) continue;
    }
    if (hasBg || hasBorder || sh.length || lg) {
      const blur = (c.filter.match(/blur\(([\d.]+)px\)/) || [])[1];
      const bblur = ((c.backdropFilter || c.webkitBackdropFilter || '').match(/blur\(([\d.]+)px\)/) || [])[1];
      const frags = c.display === 'inline' ? [...el.getClientRects()] : [r];
      const W = el.offsetWidth || r.width, H = el.offsetHeight || r.height;
      const rad = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(k => { const v = c['border' + k + 'Radius'].split(' ')[0]; return /%$/.test(v) ? parseFloat(v) / 100 * Math.min(W, H) : parseFloat(v) || 0; }).map(v => Math.min(v, Math.min(W, H) / 2));
      for (const f of frags) {
        const o = { ...base, k: 'box', fill: hasBg ? bg : null, lg, bw, bc: bc.find((x, i) => bw[i] > 0 && x && x.a > 0) || null, dashed: /dash|dot/.test(c.borderTopStyle), rad: c.display === 'inline' ? [0, 0, 0, 0] : rad, sh, blur: blur ? +blur : 0, bblur: bblur ? +bblur : 0 };
        if (rot && c.display !== 'inline') Object.assign(o, { ang: +xf.ang.toFixed(2), cx: R(r.left + r.width / 2), cy: R(r.top + SY + r.height / 2), w: R(W * xf.sc), h: R(H * xf.sc) });
        else { const x0 = Math.max(f.left, cl.l), y0 = Math.max(f.top, cl.t), x1 = Math.min(f.right, cl.r), y1 = Math.min(f.bottom, cl.b); if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue; Object.assign(o, { x: R(x0), y: R(y0 + SY), w: R(x1 - x0), h: R(y1 - y0), ang: 0 }); if (xf.sc !== 1) o.rad = o.rad.map(v => v * xf.sc); }
        items.push(o);
      }
    }
  }

  // ---------- text ----------
  const containers = new Map(); // el -> [{node}|{br}]
  function containerOf(n) { let e = n.parentElement; while (e && CS(e).display === 'inline') e = e.parentElement; return e; }
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = tw.nextNode())) {
    if (n.nodeType === 1) { if (n.tagName === 'BR') { const ct = containerOf(n); if (containers.has(ct)) containers.get(ct).push({ br: true }); } continue; }
    if (!n.data.trim()) { const ct = containerOf(n); if (containers.has(ct)) containers.get(ct).push({ node: n }); continue; }
    const p = n.parentElement; if (!p || p.closest('svg,script,style,noscript,template')) continue;
    let skip = false; for (const e of rasterTextEls) if (e.contains(p)) { skip = true; break; } if (skip) continue;
    const ct = containerOf(n); if (!ct) continue;
    if (!containers.has(ct)) containers.set(ct, []);
    containers.get(ct).push({ node: n });
  }
  // build char streams
  const conts = [];
  for (const [ct, parts] of containers) {
    const g = groupOf(ct); if (g < 0) continue; if (g > 0 && header && header.contains(ct)) continue;
    if (ct.classList && ct.classList.contains('cursor__tail')) continue;
    const chars = []; let lastSpace = true; const styles = []; const sMap = new Map();
    for (const p of parts) {
      if (p.br) { chars.push({ br: true }); lastSpace = true; continue; }
      const node = p.node, pe = node.parentElement, s = CS(pe);
      const op = effOp(pe); if (op < 0.03) continue;
      const ws = s.whiteSpace, keepNL = /pre|break/.test(ws), collapse = !(ws === 'pre' || ws === 'pre-wrap' || ws === 'break-spaces');
      let si = sMap.get(pe);
      if (si === undefined) {
        const fc = col(s.webkitTextFillColor) || col(s.color);
        const ls = s.letterSpacing === 'normal' ? 0 : parseFloat(s.letterSpacing);
        const fs = parseFloat(s.fontSize);
        const lh = s.lineHeight === 'normal' ? null : parseFloat(s.lineHeight);
        styles.push({ fam: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), w: parseInt(s.fontWeight), it: s.fontStyle === 'italic', fs, lh, ls, c: fc, op: +(op).toFixed(3), tt: s.textTransform, dec: /underline/.test(s.textDecorationLine) ? 'U' : /line-through/.test(s.textDecorationLine) ? 'S' : '' });
        si = styles.length - 1; sMap.set(pe, si);
      }
      const d = node.data;
      for (let i = 0; i < d.length; i++) {
        const ch = d[i];
        if (ch === '\n' && keepNL) { chars.push({ br: true }); lastSpace = true; continue; }
        if (/[ \t\n\r\f]/.test(ch)) { if (collapse) { if (lastSpace) continue; chars.push({ ch: ' ', node, i, s: si }); lastSpace = true; } else chars.push({ ch: ' ', node, i, s: si }); continue; }
        let c2 = ch; if (styles[si].tt === 'uppercase') c2 = ch.toUpperCase(); else if (styles[si].tt === 'lowercase') c2 = ch.toLowerCase();
        chars.push({ ch: c2, node, i, s: si }); lastSpace = false;
      }
    }
    if (!chars.some(c => c.ch && c.ch !== ' ')) continue;
    conts.push({ ct, g, chars, styles });
  }
  window.__conts = conts; window.__h = { xform, clipOf, zkey, groupOf, R, CS, groups };
  return { groups, items, nconts: conts.length, SY };
})()
