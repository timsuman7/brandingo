import asyncio, json, os, io, sys
from playwright.async_api import async_playwright
from PIL import Image

URL = "https://yuki010726-eng.github.io/brandingo/"
D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, "out"); os.makedirs(os.path.join(OUT, "img"), exist_ok=True)
rd = lambda f: open(os.path.join(D, f), encoding="utf-8").read()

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

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2, reduced_motion="reduce")
        await ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html{scrollbar-width:none}';document.head.appendChild(s)})")
        pg = await ctx.new_page()
        await pg.goto(URL, wait_until="networkidle")
        await pg.evaluate("document.fonts.ready")
        H = await pg.evaluate("document.documentElement.scrollHeight")
        for y in range(0, H, 600):
            await pg.evaluate(f"window.scrollTo(0,{y})"); await pg.wait_for_timeout(120)
        await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(1500)
        tags = json.load(open(os.path.join(D, "tags.json"), encoding="utf-8"))
        await pg.evaluate("""(t)=>{const ls=[...document.querySelectorAll('.main__compare__section li')]; ls.forEach((l,i)=>{ if(t[i]&&t[i].css) l.setAttribute('style', t[i].css); });}""", tags)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(D, "check_compare.jpg"), type="jpeg", quality=60) if False else None
        data = await pg.evaluate(rd("extract.js"))
        await pg.add_style_tag(content=NOXF.replace("*", "html.__noxf *"))
        await pg.evaluate("document.documentElement.classList.add('__noxf')")
        await pg.wait_for_timeout(100)
        await pg.evaluate(rd("lines.js"))
        await pg.evaluate("document.documentElement.classList.remove('__noxf')")
        await pg.wait_for_timeout(200)
        texts = await pg.evaluate(rd("geom.js"))
        data["items"] += texts
        print("groups", len(data["groups"]), "items", len(data["items"]), "texts", len(texts))
        # rasters
        await pg.add_style_tag(content=ISO)
        rasters = [it for it in data["items"] if it["k"] == "raster"]
        kept = []
        for n, it in enumerate(rasters):
            x, y, r, bt = it["x"], it["y"], it["r"], it["b"]
            x = max(0, x); r = min(1440, r)
            h = bt - y
            if r - x < 1 or h < 1: continue
            sy = max(0, y - max(0, (900 - h) / 2)) if h <= 900 else y
            await pg.evaluate(f"window.scrollTo(0,{sy})"); await pg.wait_for_timeout(60)
            SY = await pg.evaluate("window.scrollY")
            top = y - SY; ch = min(h, 900 - max(0, top))
            if top < 0: ch = min(h + top, 900); top_c = 0; y = SY
            else: top_c = top
            mode = it["mode"]
            cls = {"self": "", "deep": "__deep", "own": "__own", "pseudo": "__pseudo"}[mode]
            await pg.evaluate(f"""(()=>{{const e=document.querySelector('[data-fx="{it['fx']}"]'); e.classList.add('__tgt'); const h=document.documentElement; h.classList.add('__iso'); {"h.classList.add('" + cls + "');" if cls else ""} }})()""")
            await pg.wait_for_timeout(30)
            png = await pg.screenshot(clip={"x": x, "y": top_c, "width": r - x, "height": ch}, omit_background=True)
            await pg.evaluate(f"""(()=>{{const e=document.querySelector('[data-fx="{it['fx']}"]'); e.classList.remove('__tgt'); const h=document.documentElement; h.classList.remove('__iso','__deep','__own','__pseudo'); }})()""")
            im = Image.open(io.BytesIO(png)).convert("RGBA")
            bb = im.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox()
            if not bb: continue
            im = im.crop(bb)
            it["x"] = round(x + bb[0] / 2, 1); it["y"] = round(y + bb[1] / 2, 1)
            it["w"] = round((bb[2] - bb[0]) / 2, 1); it["h"] = round((bb[3] - bb[1]) / 2, 1)
            opaque = im.getchannel("A").getextrema()[0] == 255
            fn = f"r{n:03d}." + ("jpg" if opaque else "png")
            if opaque: im.convert("RGB").save(os.path.join(OUT, "img", fn), quality=90)
            else: im.save(os.path.join(OUT, "img", fn), optimize=True)
            it["file"] = fn; kept.append(it)
        data["items"] = [i for i in data["items"] if i["k"] != "raster"] + kept
        print("rasters", len(rasters), "kept", len(kept))
        # reference screenshots per group
        await pg.evaluate("window.scrollTo(0,0)")
        json.dump(data, open(os.path.join(OUT, "data.json"), "w", encoding="utf-8"), ensure_ascii=False)
        await b.close()

asyncio.run(main())
