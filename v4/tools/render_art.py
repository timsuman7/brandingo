"""tools/art.html의 아트보드를 img/art/*.jpg로 찍는다.

    python -m http.server 5670 --directory C:/Users/PC/brandingo   (미리보기 서버)
    python tools/render_art.py
"""
import io
import os
import time

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'img', 'art')
URL = 'http://localhost:5670/v4/tools/art.html'

os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1800, 'height': 1200}, device_scale_factor=2)
    pg.goto(URL, wait_until='networkidle')
    pg.evaluate('document.fonts.ready')
    time.sleep(1)
    for el in pg.query_selector_all('.ab'):
        name = el.get_attribute('data-name')
        im = Image.open(io.BytesIO(el.screenshot())).convert('RGB')
        im.save(os.path.join(OUT, name + '.jpg'), quality=88)
        print(name, im.size)
    b.close()
