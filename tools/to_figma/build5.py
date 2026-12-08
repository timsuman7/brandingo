"""out5/data_*.json -> use_figma 코드 (out5/c00_skeleton.js, c01.js ...)
메인 화면은 X0 에, 가려지는/바뀌는 상태는 오른쪽 열에 같은 높이로 꺼내 둔다.
사용: python build5.py 30000
"""
import json, os, math, sys, re
D = os.path.dirname(os.path.abspath(__file__))
O = os.path.join(D, "out5")
X0 = int(sys.argv[1]) if len(sys.argv) > 1 else 30000
LIMIT = 28000
GAP = 240
W = 1920

src = open(os.path.join(D, "build.py"), encoding="utf-8").read()
HELP = re.search(r'HELP = r"""(.*?)"""', src, re.S).group(1)

SEC = {"header": "00 헤더 GNB", "hero": "01 메인 (히어로)", "name": "02 이름 — branding + go = brandingo", "intro": "03 브랜드 소개",
       "service": "04 서비스 — 네 가지 영역", "why": "05 차별성 — 한 번이면 충분합니다", "craft-wrap": "06 AI로 빠르게, 사람이 끝까지",
       "work": "07 작업물", "end": "08 마무리", "foot": "09 푸터"}
# state: (제목, 열 번호)
SIDE = {"name0": ("↳ 02 이름 — 시작 상태 (스크롤 전: branding + go)", 1),
        "why0": ("↳ 05 차별성 — 시작 상태 (흩어진 다섯 업체 메시지, 제목 A)", 1),
        "work_all": ("↳ 07 작업물 — 전체 펼침 (더보기 누른 뒤 15개)", 1),
        "gnb_light": ("↳ 00 헤더 — 밝은 섹션 위 (스크롤 중)", 1),
        "gnb_dark": ("↳ 00 헤더 — 어두운 섹션 위 (스크롤 중)", 2)}

C = lambda c: None if not c else [round(c["r"], 4), round(c["g"], 4), round(c["b"], 4), round(c["a"], 3)]
r1 = lambda v: round(v, 1)


def font(fam, w):
    w = int(w)
    style = "Thin" if w <= 150 else "Light" if w <= 320 else "DemiLight" if w < 400 else "Regular" if w < 500 else "Medium" if w < 600 else "Bold" if w < 800 else "Black"
    return ["Noto Sans KR", style]


def convert(it, ox, oy):
    k = it["k"]
    if k == "box":
        o = {"t": "b", "n": it["name"], "op": it["op"]}
        if it.get("ang"): o.update(cx=r1(it["cx"] - ox), cy=r1(it["cy"] - oy), w=it["w"], h=it["h"], a=it["ang"])
        else: o.update(x=r1(it["x"] - ox), y=r1(it["y"] - oy), w=it["w"], h=it["h"])
        if it["fill"]: o["f"] = C(it["fill"])
        if it["lg"]:
            lg = it["lg"]; w, h = it["w"], it["h"]; th = math.radians(lg["ang"])
            sx, sy = math.sin(th), -math.cos(th)
            L = abs(w * sx) + abs(h * sy) or 1
            a = w * sx / L; b = h * sy / L
            m = [[a, b, 0.5 - a / 2 - b / 2], [-b, a, 0.5 + b / 2 - a / 2]]
            o["lg"] = {"s": [C(s["c"]) + [round(s["p"], 4)] for s in lg["stops"]], "m": [[round(v, 5) for v in row] for row in m]}
        if any(it["bw"]) and it["bc"]:
            o["bw"] = it["bw"]; o["bc"] = C(it["bc"]); o["dash"] = it["dashed"]
        if any(it["rad"]): o["rad"] = [r1(v) for v in it["rad"]]
        if it["sh"]: o["sh"] = [[s["x"], s["y"], s["blur"], s["spread"]] + C(s["c"]) for s in it["sh"]]
        if it["blur"]: o["lb"] = it["blur"]
        if it["bblur"]: o["bb"] = it["bblur"]
        return o
    if k == "raster":
        return {"t": "i", "n": "img · " + it["name"], "x": r1(it["x"] - ox), "y": r1(it["y"] - oy), "w": it["w"], "h": it["h"], "file": it["file"]}
    if k == "svg":
        o = {"t": "s", "n": "icon · " + it["name"], "svg": it["svg"], "w": it["w"], "h": it["h"], "ow": it["ow"], "oh": it["oh"]}
        if it.get("ang"): o.update(cx=r1(it["cx"] - ox), cy=r1(it["cy"] - oy), a=it["ang"])
        else: o.update(x=r1(it["x"] - ox), y=r1(it["y"] - oy))
        return o
    sc = it.get("sc", 1) or 1
    st = []
    for s in it["styles"]:
        c = C(s["c"]) or [0, 0, 0, 1]
        c[3] = round(c[3] * s["op"], 3)
        st.append([*font(s["fam"], s["w"]), r1(s["fs"] * sc), r1(s["lh"] * sc) if s["lh"] else None, r1(s["ls"] * sc), c, s["dec"]])
    o = {"t": "t", "al": it["align"], "st": st, "L": [[[r["t"], r["s"]] for r in L] for L in it["lines"]],
         "cx": r1((it["l"] + it["r"]) / 2 - ox), "cy": r1((it["t"] + it["b"]) / 2 - oy), "l": r1(it["l"] - ox), "r": r1(it["r"] - ox)}
    if it.get("ang"): o["a"] = it["ang"]
    return o


def zkey(it):
    z = list(it["z"])
    if it["k"] != "text": z.append(0.5 if it["k"] == "raster" and it.get("mode") == "pseudo" else 0)
    return z


# ---- frames: 섹션(그룹) 프레임 + 블록 프레임 ----
frames = []   # {key, parent, name, x, y, w, h, bg, clip, top(bool)}
parts = []    # (frameKey, [items])
for st in ["main"] + list(SIDE):
    d = json.load(open(os.path.join(O, f"data_{st}.json"), encoding="utf-8"))
    blocks = d.get("blocks", {})
    origin = {}
    for g in d["groups"]:
        cls = "header" if g["cls"] == "header" else g["cls"].split()[0]
        if st == "main":
            name, fx, fy = SEC.get(cls, cls), 0, round(g["y"])
        else:
            name, col = SIDE[st]
            fx, fy = (W + GAP) * col, round(g["y"])
        key = f"{st}:g{g['i']}"
        frames.append({"key": key, "parent": "main" if st == "main" else None, "name": name, "x": fx, "y": fy,
                       "w": W, "h": round(g["h"]), "bg": None if (st == "main" and cls == "header") else C(g["bg"]), "clip": cls != "header", "hdr": cls == "header"})
        origin[key] = (g["x"], g["y"])
    # 블록: 부모 먼저 만들도록 등록 순서 정렬
    gi_of = {}
    for it in d["items"]:
        if it.get("blk"):
            b = it["blk"]
            while b: gi_of.setdefault(b, it["g"]); b = blocks[b]["parent"]
    def depth(k):
        n = 0
        while blocks[k]["parent"]: k = blocks[k]["parent"]; n += 1
        return n
    for bk in sorted(gi_of, key=lambda k: (depth(k), int(k[1:]))):
        b = blocks[bk]; pk = f"{st}:{b['parent']}" if b["parent"] else f"{st}:g{gi_of[bk]}"
        px, py = origin[pk]
        key = f"{st}:{bk}"
        frames.append({"key": key, "parent": pk, "name": b["name"], "x": r1(b["x"] - px), "y": r1(b["y"] - py),
                       "w": max(1, r1(b["w"])), "h": max(1, r1(b["h"])), "bg": None, "clip": False})
        origin[key] = (b["x"], b["y"])
    # 아이템을 가장 안쪽 블록(없으면 섹션)에 배치
    per = {}
    for it in sorted(d["items"], key=zkey):
        fk = f"{st}:{it['blk']}" if it.get("blk") else f"{st}:g{it['g']}"
        ox, oy = origin[fk]
        per.setdefault(fk, []).append(convert(it, ox, oy))
    for fk, lst in per.items(): parts.append((fk, lst))

json.dump(frames, open(os.path.join(O, "frames.json"), "w", encoding="utf-8"), ensure_ascii=False)
main_h = max(f["y"] + f["h"] for f in frames if f["parent"] == "main")

skeleton = f"""
const page=await figma.getNodeByIdAsync('85:2'); await figma.setCurrentPageAsync(page);
const sec=figma.createSection(); sec.name='브랜딩고 v5 — 편집용 레이어 (왼쪽: 실제 화면 / 오른쪽: 가려지는·바뀌는 상태)'; page.appendChild(sec); sec.x={X0}; sec.y=0;
const top=figma.createFrame(); top.name='브랜딩고 v5 — Web {W} (실제 화면)'; top.resize({W},{main_h}); top.fills=[{{type:'SOLID',color:{{r:1,g:1,b:1}}}}]; top.clipsContent=true; sec.appendChild(top); top.x=120; top.y=160;
const F={json.dumps(frames, ensure_ascii=False, separators=(',', ':'))};
const ids={{main:top.id}}, node={{main:top}};
const hdr=[];
for(const f of F){{ const n=figma.createFrame(); n.name=f.name; n.resize(f.w,f.h); n.fills=f.bg?[{{type:'SOLID',color:{{r:f.bg[0],g:f.bg[1],b:f.bg[2]}},opacity:f.bg[3]}}]:[]; n.clipsContent=!!f.clip;
  if(f.parent){{ node[f.parent].appendChild(n); n.x=f.x; n.y=f.y; }} else {{ sec.appendChild(n); n.x=120+f.x; n.y=160+f.y; }}
  if(f.hdr && f.parent==='main') hdr.push(n);
  ids[f.key]=n.id; node[f.key]=n; }}
for(const h of hdr) top.appendChild(h);  // 헤더는 맨 위 레이어
let W=0,H=0; for(const c of sec.children){{ W=Math.max(W,c.x+c.width); H=Math.max(H,c.y+c.height); }} sec.resizeWithoutConstraints(W+120,H+160);
return {{sec:sec.id, top:top.id, n:Object.keys(ids).length, ids}};
"""
open(os.path.join(O, "c00_skeleton.js"), "w", encoding="utf-8").write(skeleton)

# chunking
def fonts_of(items):
    return {(s[0], s[1]) for o in items if o["t"] == "t" for s in o["st"]}
chunks, cur, size = [], [], 0
for fk, lst in parts:
    for o in lst:
        sz = len(json.dumps(o, ensure_ascii=False, separators=(',', ':')))
        if size + sz > LIMIT and cur:
            chunks.append(cur); cur, size = [], 0
        if cur and cur[-1][0] == fk: cur[-1][1].append(o)
        else: cur.append((fk, [o]))
        size += sz
if cur: chunks.append(cur)
for ci, ch in enumerate(chunks):
    fonts = set()
    for _, p in ch: fonts |= fonts_of(p)
    body = HELP + "\nconst IDS=__IDS__;\n"
    body += f"await Promise.all({json.dumps([{'family': f, 'style': s} for f, s in sorted(fonts)])}.map(f=>figma.loadFontAsync(f)));\n"
    for fk, p in ch:
        body += f"await build(await figma.getNodeByIdAsync(IDS[{json.dumps(fk)}]), {json.dumps(p, ensure_ascii=False, separators=(',', ':'))});\n"
    body += "return {made:made.length, imgs, fails};\n"
    open(os.path.join(O, f"c{ci + 1:02d}.js"), "w", encoding="utf-8").write(body)
    print(ci + 1, len(ch), len(body))
print("frames", len(frames), "skeleton", len(skeleton))
