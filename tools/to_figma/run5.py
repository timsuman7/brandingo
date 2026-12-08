"""v5 페이지 -> 피그마 편집용 데이터.
상태별로 따로 추출한다.
  main     : 화면에 보이는 최종 상태 (이름 합쳐짐, 차별성은 '한 번' 카드, 작업물 6개)
  name0    : 이름 섹션 시작 상태 (branding + go)
  why0     : 차별성 시작 상태 (흩어진 다섯 업체 메시지)
  work_all : 작업물 15개 전부 펼친 상태
  gnb_light / gnb_dark : 스크롤 시 상단 바 색 변화
출력: out5/data_<state>.json, out5/img/<state>_rNNN.png
사용: 로컬 서버(http://localhost:5178) 켠 뒤 python run5.py
"""
import asyncio, json, os, io
from playwright.async_api import async_playwright
from PIL import Image

URL = "http://localhost:5178/v5/"
D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, "out5"); os.makedirs(os.path.join(OUT, "img"), exist_ok=True)
rd = lambda f: open(os.path.join(D, f), encoding="utf-8").read()
VW, VH = 1920, 1080

ISO = """
html.__iso, html.__iso body { background: transparent !important; }
html.__iso * { visibility: hidden !important; transition: none !important; }
html.__iso .__tgt { visibility: visible !important; }
html.__iso.__deep .__tgt * { visibility: visible !important; }
html.__iso.__own .__tgt { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
html.__iso.__pseudo .__tgt { background: transparent !important; border-color: transparent !important; box-shadow: none !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
html.__iso.__own .__tgt::before, html.__iso.__own .__tgt::after,
html.__iso.__pseudo .__tgt::before, html.__iso.__pseudo .__tgt::after { -webkit-text-fill-color: currentcolor !important; }
"""
NOXF = "* { transform: none !important; rotate: none !important; scale: none !important; translate: none !important; }"

# 스크롤 애니메이션을 멈추고, sticky 장면을 한 화면 높이의 일반 블록으로 편다
FREEZE = """
html{scrollbar-width:none}
*,*::before,*::after{transition:none!important;animation:none!important}
.name,.why{height:auto!important}
.name__stick,.why__stick{position:relative!important}
"""

# 피그마에서 한 덩어리(프레임)로 묶을 요소와 레이어 이름. 위에서부터 먼저 맞는 규칙을 쓴다.
BLK = r"""(() => {
  const t = (el, s) => ((s ? el.querySelector(s) : el)?.textContent || '').trim().replace(/\s+/g, ' ');
  const idx = (el) => [...el.parentElement.children].indexOf(el) + 1;
  const RULES = [
    ['.gnb__logo', () => '로고'], ['.gnb__menu', () => '메뉴'], ['.gnb > .btn', (e) => '버튼 · ' + t(e)],
    ['.hero__copy', () => '메인 카피'], ['.hero__actions', () => '버튼 묶음'],
    ['.name__word', () => '워드마크 brandingo'], ['.nw--a', () => 'branding'], ['.nw--plus', () => '+'], ['.nw--b', () => 'go'],
    ['.name__cap', () => '캡션 (branding / go)'],
    ['.head', (e) => '제목 · ' + t(e, 'h2').slice(0, 24)],
    ['.intro__text', () => '소개 글'],
    ['.areas', () => '영역 카드 4장'], ['.area ul', () => '태그'], ['.area', (e) => '카드 · ' + t(e, '.area__en')],
    ['.why__heads', () => '제목 (A/B 교체)'], ['.chat', () => '대화 영역'],
    ['.msg', (e) => '메시지 · ' + t(e, 'b')], ['.one', () => '브랜딩고 카드 (한 번)'], ['.one ul', () => '수치 태그'],
    ['.craft', () => 'AI 카드'], ['.flow li', (e) => '단계 ' + idx(e)], ['.flow', () => '진행 순서'],
    ['.filters button', (e) => '탭 · ' + t(e)], ['.filters', () => '분류 탭'],
    ['.ref', (e) => '카드 ' + String(idx(e)).padStart(2, '0') + ' · ' + t(e, 'h3')], ['.refs', () => '작업물 목록'], ['.refs__more', () => '더보기 버튼'],
    ['.end__copy', () => '마무리 카피'],
    ['.foot__in', () => '푸터 내용'],
    ['.btn', (e) => '버튼 · ' + t(e)],
  ];
  const roots = window.__G().filter(Boolean);
  const reg = window.__BLKS = {}; let n = 0;
  const keyOf = (el) => {
    if (el.__bk !== undefined) return el.__bk;
    let k = null;
    if (!roots.includes(el)) {
      const rule = RULES.find(([s]) => el.matches(s));
      const parent = el.parentElement && !roots.includes(el.parentElement) ? keyOf(el.parentElement) : null;
      if (rule) {
        const r = el.getBoundingClientRect();
        k = 'b' + (++n);
        reg[k] = { name: rule[1](el), parent, x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
      } else k = parent;
    }
    el.__bk = k; return k;
  };
  window.__BLK = (el) => { for (let e = el; e; e = e.parentElement) { if (roots.includes(e)) return null; if (e.nodeType === 1) return keyOf(e); } return null; };
})()"""

ALL ="()=>[document.querySelector('header.gnb'), ...document.querySelectorAll('main > section'), document.querySelector('footer.foot')]"
STATES = {
    "main":      (ALL, "setMerge(1); setGather(1);"),
    "name0":     ("()=>[document.querySelector('#about')]", "setMerge(0); setGather(1);"),
    "why0":      ("()=>[document.querySelector('#why')]", "setMerge(1); setGather(0.38);"),
    "work_all":  ("()=>[document.querySelector('#work')]", "setMerge(1); setGather(1); document.querySelector('#refsMore').click();"),
    "gnb_light": ("()=>[document.querySelector('header.gnb')]", "document.querySelector('#gnb').classList.add('is-light');"),
    "gnb_dark":  ("()=>[document.querySelector('header.gnb')]", "document.querySelector('#gnb').classList.add('is-dark');"),
}


async def grab(pg, x, y, r, b):
    """document 좌표 영역을 화면 높이보다 커도 이어 붙여서 캡처"""
    w, h = r - x, b - y
    canvas = Image.new("RGBA", (round(w * 2), round(h * 2)), (0, 0, 0, 0))
    s = y
    while s < b - 0.5:
        await pg.evaluate(f"window.scrollTo(0,{max(0, s - 50)})"); await pg.wait_for_timeout(40)
        SY = await pg.evaluate("window.scrollY")
        top = s - SY
        ch = min(VH - top, b - s)
        png = await pg.screenshot(clip={"x": x, "y": top, "width": w, "height": ch}, omit_background=True)
        canvas.paste(Image.open(io.BytesIO(png)).convert("RGBA"), (0, round((s - y) * 2)))
        s += ch
    return canvas


async def capture(ctx, state, groups_js, setup):
    pg = await ctx.new_page()
    await pg.goto(URL, wait_until="networkidle")
    await pg.evaluate("document.fonts.ready")
    H = await pg.evaluate("document.documentElement.scrollHeight")
    for y in range(0, H, 600):  # lazy 이미지·등장 효과 깨우기
        await pg.evaluate(f"window.scrollTo(0,{y})"); await pg.wait_for_timeout(80)
    await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(300)
    await pg.add_style_tag(content=FREEZE)
    await pg.evaluate("""()=>{ window.requestAnimationFrame=()=>0;
      document.querySelectorAll('.rise').forEach(e=>e.classList.add('in'));
      const g=document.querySelector('#gnb'); g.classList.remove('is-light','is-dark');
      document.querySelector('#heroBg').style.transform=''; measure(); }""")
    await pg.evaluate("()=>{" + setup + "}")
    H = await pg.evaluate("document.documentElement.scrollHeight")
    for y in range(0, H, 600):
        await pg.evaluate(f"window.scrollTo(0,{y})"); await pg.wait_for_timeout(60)
    await pg.evaluate("window.scrollTo(0,0)")
    await pg.wait_for_function("[...document.images].every(i=>i.complete)")
    await pg.wait_for_timeout(400)
    await pg.evaluate(f"window.__G={groups_js}")
    await pg.evaluate(BLK)
    data = await pg.evaluate(rd("extract.js"))
    await pg.add_style_tag(content=NOXF.replace("*", "html.__noxf *"))
    await pg.evaluate("document.documentElement.classList.add('__noxf')")
    await pg.wait_for_timeout(100)
    await pg.evaluate(rd("lines.js"))
    await pg.evaluate("document.documentElement.classList.remove('__noxf')")
    await pg.wait_for_timeout(100)
    texts = await pg.evaluate(rd("geom.js"))
    data["items"] += texts
    await pg.add_style_tag(content=ISO)
    rasters = [it for it in data["items"] if it["k"] == "raster"]
    kept = []
    for n, it in enumerate(rasters):
        x, y, r, bt = max(0, it["x"]), it["y"], min(VW, it["r"]), it["b"]
        if r - x < 1 or bt - y < 1: continue
        cls = {"self": "", "deep": "__deep", "own": "__own", "pseudo": "__pseudo"}[it["mode"]]
        await pg.evaluate(f"""(()=>{{const e=document.querySelector('[data-fx="{it['fx']}"]'); e.classList.add('__tgt'); const h=document.documentElement; h.classList.add('__iso'); {"h.classList.add('" + cls + "');" if cls else ""} }})()""")
        await pg.wait_for_timeout(30)
        im = await grab(pg, x, y, r, bt)
        await pg.evaluate(f"""(()=>{{const e=document.querySelector('[data-fx="{it['fx']}"]'); e.classList.remove('__tgt'); document.documentElement.classList.remove('__iso','__deep','__own','__pseudo'); }})()""")
        bb = im.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox()
        if not bb: continue
        im = im.crop(bb)
        it["x"] = round(x + bb[0] / 2, 1); it["y"] = round(y + bb[1] / 2, 1)
        it["w"] = round((bb[2] - bb[0]) / 2, 1); it["h"] = round((bb[3] - bb[1]) / 2, 1)
        opaque = im.getchannel("A").getextrema()[0] == 255
        fn = f"{state}_r{n:03d}." + ("jpg" if opaque else "png")
        if opaque: im.convert("RGB").save(os.path.join(OUT, "img", fn), quality=88)
        else: im.save(os.path.join(OUT, "img", fn), optimize=True)
        it["file"] = fn; kept.append(it)
    data["items"] = [i for i in data["items"] if i["k"] != "raster"] + kept
    data["blocks"] = await pg.evaluate("window.__BLKS")
    json.dump(data, open(os.path.join(OUT, f"data_{state}.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(state, "groups", len(data["groups"]), "items", len(data["items"]), "rasters", len(kept))
    await pg.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": VW, "height": VH}, device_scale_factor=2)
        for st, (g, s) in STATES.items():
            await capture(ctx, st, g, s)
        await b.close()

asyncio.run(main())
