import asyncio, json
from playwright.async_api import async_playwright
URL="https://yuki010726-eng.github.io/brandingo/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel="chrome")
        pg=await b.new_page(viewport={"width":1440,"height":900})
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='html{scrollbar-width:none}';document.head.appendChild(s)})")
        await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(2000)
        while True:
            y=await pg.evaluate("scrollY")
            if y>=11900: break
            await pg.mouse.wheel(0,400 if y<11300 else 150); await pg.wait_for_timeout(400 if y<11300 else 700)
        await pg.wait_for_timeout(6000)
        print("y",await pg.evaluate("scrollY"))
        r=await pg.evaluate("""()=>[...document.querySelectorAll('.main__compare__section li')].map(l=>({css:l.getAttribute('style'), cls:l.className, p:l.parentElement.className}))""")
        for x in r[:8]: print(x)
        print(len(r))
        json.dump(r,open("tags.json","w",encoding="utf-8"),ensure_ascii=False)
        await pg.screenshot(path="cmp_final.jpg",type="jpeg",quality=70)
        await b.close()
asyncio.run(main())
