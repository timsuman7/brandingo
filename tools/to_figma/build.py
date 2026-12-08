import json, os, math, sys
D = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(D, "out", "data.json"), encoding="utf-8"))
FX, FY = int(sys.argv[1]) if len(sys.argv) > 1 else 25000, 0
LIMIT = 24000

NAMES = {"header": "00 헤더 (고정 GNB)", "main__hero__section": "01 히어로", "main__trust__section": "02 고객 여정", "main__sns__section": "03 업체 비교",
         "main__pain__section": "04 페인 포인트", "main__solution__section": "05 솔루션", "main__compare__section": "06 네 가지 영역", "main__works__section": "07 결과물",
         "main__persona__section": "08 이런 분께", "main__process__section": "09 진행 과정", "main__offer__section": "10 패키지 오퍼", "main__faq__section": "11 FAQ",
         "main__final__section": "12 마무리 CTA", "footer": "13 푸터"}

def C(c):
    return None if not c else [round(c["r"], 4), round(c["g"], 4), round(c["b"], 4), round(c["a"], 3)]
r1 = lambda v: round(v, 1)

def font(fam, w):
    # Pretendard / Malgun -> Noto Sans KR (only Korean family available in this Figma)
    w = int(w)
    style = "Thin" if w <= 150 else "Light" if w <= 320 else "DemiLight" if w < 400 else "Regular" if w < 500 else "Medium" if w < 600 else "Bold" if w < 800 else "Black"
    return ["Noto Sans KR", style]

groups = d["groups"]
G = {}
for it in d["items"]:
    G.setdefault(it["g"], []).append(it)

def key(it):
    z = list(it["z"])
    if it["k"] != "text":
        z.append(0.5 if it["k"] == "raster" and it.get("mode") == "pseudo" else 0)
    return z

out_items = {}
for gi, items in G.items():
    g = groups[gi]; ox, oy = g["x"], g["y"]
    res = []
    for it in sorted(items, key=key):
        k = it["k"]
        if k == "box":
            o = {"t": "b", "n": it["name"], "op": it["op"]}
            if it.get("ang"):
                o.update(cx=r1(it["cx"] - ox), cy=r1(it["cy"] - oy), w=it["w"], h=it["h"], a=it["ang"])
            else:
                o.update(x=r1(it["x"] - ox), y=r1(it["y"] - oy), w=it["w"], h=it["h"])
            if it["fill"]: o["f"] = C(it["fill"])
            if it["lg"]:
                lg = it["lg"]; w, h = it["w"], it["h"]; th = math.radians(lg["ang"])
                sx, sy = math.sin(th), -math.cos(th)
                L = abs(w * sx) + abs(h * sy) or 1
                a = w * sx / L; b = h * sy / L
                # Figma gradientTransform maps node unit space -> gradient space
                m = [[a, b, 0.5 - a / 2 - b / 2], [-b, a, 0.5 + b / 2 - a / 2]]
                o["lg"] = {"s": [C(s["c"]) + [round(s["p"], 4)] for s in lg["stops"]], "m": [[round(v, 5) for v in row] for row in m]}
            if any(it["bw"]) and it["bc"]:
                o["bw"] = it["bw"]; o["bc"] = C(it["bc"]); o["dash"] = it["dashed"]
            if any(it["rad"]): o["rad"] = [r1(v) for v in it["rad"]]
            if it["sh"]: o["sh"] = [[s["x"], s["y"], s["blur"], s["spread"]] + C(s["c"]) for s in it["sh"]]
            if it["blur"]: o["lb"] = it["blur"]
            if it["bblur"]: o["bb"] = it["bblur"]
            res.append(o)
        elif k == "raster":
            res.append({"t": "i", "n": "img · " + it["name"], "x": r1(it["x"] - ox), "y": r1(it["y"] - oy), "w": it["w"], "h": it["h"], "file": it["file"]})
        elif k == "svg":
            o = {"t": "s", "n": "icon · " + it["name"], "svg": it["svg"], "w": it["w"], "h": it["h"], "ow": it["ow"], "oh": it["oh"]}
            if it.get("ang"): o.update(cx=r1(it["cx"] - ox), cy=r1(it["cy"] - oy), a=it["ang"])
            else: o.update(x=r1(it["x"] - ox), y=r1(it["y"] - oy))
            res.append(o)
        elif k == "text":
            sc = it.get("sc", 1) or 1
            st = []
            for s in it["styles"]:
                fs = s["fs"] * sc
                c = C(s["c"]) or [0, 0, 0, 1]
                c[3] = round(c[3] * s["op"], 3)
                st.append([*font(s["fam"], s["w"]), r1(fs), r1(s["lh"] * sc) if s["lh"] else None, r1(s["ls"] * sc), c, s["dec"]])
            lines = [[[r["t"], r["s"]] for r in L] for L in it["lines"]]
            o = {"t": "t", "al": it["align"], "st": st, "L": lines, "cx": r1((it["l"] + it["r"]) / 2 - ox), "cy": r1((it["t"] + it["b"]) / 2 - oy), "l": r1(it["l"] - ox), "r": r1(it["r"] - ox)}
            if it.get("ang"): o["a"] = it["ang"]
            res.append(o)
    out_items[gi] = res

HELP = r"""
const P=(c)=>({type:'SOLID',color:{r:c[0],g:c[1],b:c[2]},opacity:c[3]});
function place(n,o){ if(o.a){ const t=o.a*Math.PI/180, ca=Math.cos(t), sa=Math.sin(t), w=n.width, h=n.height; n.relativeTransform=[[ca,-sa,o.cx-(ca*w/2-sa*h/2)],[sa,ca,o.cy-(sa*w/2+ca*h/2)]]; } else { n.x=o.x; n.y=o.y; } }
const imgs={}, made=[], fails=[];
async function build(parent, list){
 for(const o of list){
  try{
  if(o.t==='b'){ const n=figma.createRectangle(); n.name=o.n; n.resize(Math.max(o.w,0.01),Math.max(o.h,0.01)); const f=[]; if(o.f) f.push(P(o.f)); if(o.lg) f.push({type:'GRADIENT_LINEAR',gradientTransform:o.lg.m,gradientStops:o.lg.s.map(s=>({position:s[4],color:{r:s[0],g:s[1],b:s[2],a:s[3]}}))}); n.fills=f;
   if(o.bw){ n.strokes=[P(o.bc)]; n.strokeAlign='INSIDE'; const [t,r,b,l]=o.bw; if(t===r&&r===b&&b===l) n.strokeWeight=t; else { n.strokeTopWeight=t; n.strokeRightWeight=r; n.strokeBottomWeight=b; n.strokeLeftWeight=l; } if(o.dash) n.dashPattern=[4,4]; }
   if(o.rad){ n.topLeftRadius=o.rad[0]; n.topRightRadius=o.rad[1]; n.bottomRightRadius=o.rad[2]; n.bottomLeftRadius=o.rad[3]; }
   const ef=[]; if(o.sh) for(const s of o.sh) ef.push({type:'DROP_SHADOW',color:{r:s[4],g:s[5],b:s[6],a:s[7]},offset:{x:s[0],y:s[1]},radius:s[2],spread:s[3],visible:true,blendMode:'NORMAL'}); if(o.lb) ef.push({type:'LAYER_BLUR',radius:o.lb,visible:true}); if(o.bb) ef.push({type:'BACKGROUND_BLUR',radius:o.bb,visible:true}); if(ef.length) n.effects=ef;
   if(o.op<1) n.opacity=o.op; parent.appendChild(n); place(n,o); made.push(n.id); }
  else if(o.t==='i'){ const n=figma.createRectangle(); n.name=o.n; n.resize(o.w,o.h); n.fills=[{type:'SOLID',color:{r:.85,g:.87,b:.9}}]; parent.appendChild(n); n.x=o.x; n.y=o.y; imgs[o.file]=n.id; made.push(n.id); }
  else if(o.t==='s'){ const n=figma.createNodeFromSvg(o.svg); n.name=o.n; parent.appendChild(n); if(Math.abs(n.width-o.ow)>0.5||Math.abs(n.height-o.oh)>0.5) n.resize(o.ow,o.oh); n.fills=[]; place(n,o); made.push(n.id); }
  else if(o.t==='t'){ const n=figma.createText(); const s0=o.st[o.L[0][0][1]]; n.fontName={family:s0[0],style:s0[1]};
   let txt='', rng=[]; o.L.forEach((line,li)=>{ if(li) txt+='\n'; for(const [t,si] of line){ rng.push([txt.length,txt.length+t.length,si]); txt+=t; } });
   n.characters=txt; n.textAutoResize='WIDTH_AND_HEIGHT';
   for(const [a,b,si] of rng){ if(b<=a) continue; const s=o.st[si]; n.setRangeFontName(a,b,{family:s[0],style:s[1]}); n.setRangeFontSize(a,b,s[2]); n.setRangeFills(a,b,[P(s[5])]); n.setRangeLetterSpacing(a,b,{unit:'PIXELS',value:s[4]}); n.setRangeLineHeight(a,b,s[3]?{unit:'PIXELS',value:s[3]}:{unit:'AUTO'}); if(s[6]) n.setRangeTextDecoration(a,b,s[6]==='U'?'UNDERLINE':'STRIKETHROUGH'); }
   // newline chars take the style of preceding run: set line heights consistently
   n.textAlignHorizontal=o.al==='C'?'CENTER':o.al==='R'?'RIGHT':'LEFT'; parent.appendChild(n);
   if(o.a){ place(n,o); } else { const w=n.width,h=n.height; n.y=o.cy-h/2; n.x=o.al==='L'?o.l:o.al==='R'?o.r-w:o.cx-w/2; }
   made.push(n.id); }
  }catch(e){ fails.push((o.n||o.t)+': '+String(e).slice(0,120)); }
 }
}
"""

def fonts_of(items):
    fs = set()
    for o in items:
        if o["t"] == "t":
            for s in o["st"]: fs.add((s[0], s[1]))
    return sorted(fs)

# chunking: greedy pack group parts
parts = []
for gi in sorted(out_items.keys()):
    part = []; psize = 0
    for o in out_items[gi]:
        sz = len(json.dumps(o, ensure_ascii=False, separators=(',', ':')))
        if psize + sz > LIMIT and part:
            parts.append((gi, part, psize)); part = []; psize = 0
        part.append(o); psize += sz
    if part: parts.append((gi, part, psize))
chunks = []; csize = 0
for gi, part, ps in parts:
    if chunks and csize + ps <= LIMIT:
        chunks[-1].append((gi, part)); csize += ps
    else:
        chunks.append([(gi, part)]); csize = ps

meta = {"groups": [{"i": g["i"], "name": NAMES.get(g["cls"], g["cls"]), "y": g["y"], "h": g["h"], "bg": C(g["bg"])} for g in groups]}
json.dump(meta, open(os.path.join(D, "out", "meta.json"), "w", encoding="utf-8"), ensure_ascii=False)
total_h = max(g["y"] + g["h"] for g in groups)

skeleton = f"""
const page=await figma.getNodeByIdAsync('85:2'); await figma.setCurrentPageAsync(page);
const top=figma.createFrame(); top.name='브랜딩고 메인 — 라이브 사이트 이관 (1440, 편집용)'; top.resize(1440,{total_h}); top.x={FX}; top.y={FY}; top.fills=[{{type:'SOLID',color:{{r:1,g:1,b:1}}}}]; top.clipsContent=true; page.appendChild(top);
const G={json.dumps(meta['groups'], ensure_ascii=False)};
const ids={{}};
for(const g of G){{ if(g.i===0) continue; const f=figma.createFrame(); f.name=g.name; f.resize(1440,Math.round(g.h)); f.x=0; f.y=Math.round(g.y); f.fills=g.bg?[{{type:'SOLID',color:{{r:g.bg[0],g:g.bg[1],b:g.bg[2]}},opacity:g.bg[3]}}]:[]; f.clipsContent=true; top.appendChild(f); ids[g.i]=f.id; }}
const hd=figma.createFrame(); hd.name=G[0].name; hd.resize(1440,Math.round(G[0].h)); hd.x=0; hd.y=0; hd.fills=[]; hd.clipsContent=false; top.appendChild(hd); ids[0]=hd.id;
return {{top:top.id, ids}};
"""
open(os.path.join(D, "out", "c00_skeleton.js"), "w", encoding="utf-8").write(skeleton)

for ci, ch in enumerate(chunks):
    fonts = set()
    for gi, part in ch: fonts |= set(fonts_of(part))
    body = HELP + "\nconst IDS=__IDS__;\n"
    body += f"await Promise.all({json.dumps([{'family': f, 'style': s} for f, s in sorted(fonts)])}.map(f=>figma.loadFontAsync(f)));\n"
    for gi, part in ch:
        body += f"await build(await figma.getNodeByIdAsync(IDS[{gi}]), {json.dumps(part, ensure_ascii=False, separators=(',', ':'))});\n"
    body += "return {made:made.length, imgs, fails};\n"
    open(os.path.join(D, "out", f"c{ci + 1:02d}.js"), "w", encoding="utf-8").write(body)
    print(ci + 1, [(gi, len(p)) for gi, p in ch], len(body))
