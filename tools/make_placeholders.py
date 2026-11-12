"""브랜딩고 자리표시 이미지 생성기.

Planet 원본 에셋과 같은 파일명·같은 픽셀 크기로 자리표시를 만든다.
실제 이미지가 생기면 asset/img/ 의 같은 이름 파일을 같은 크기로 교체하면 된다.

    python tools/make_placeholders.py
"""
import os
import random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'asset', 'img')
os.makedirs(OUT, exist_ok=True)

FONT_KO = 'C:/Windows/Fonts/malgunbd.ttf'
FONT_EN = 'C:/Windows/Fonts/ariblk.ttf'
FONT_LOGO = 'C:/Windows/Fonts/arialbi.ttf'


def font(path, size):
    return ImageFont.truetype(path, size)


def label(draw, box, text, fill, size):
    x0, y0, x1, y1 = box
    f = font(FONT_KO, size)
    tw, th = draw.textbbox((0, 0), text, font=f)[2:]
    draw.text(((x0 + x1 - tw) / 2, (y0 + y1 - th) / 2), text, font=f, fill=fill)


def light_card(name, w, h, text, radius=None, transparent=True):
    """흰 섹션 위에 놓이는 자리표시 — 연회색 라운드 박스 + 라벨."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0) if transparent else (233, 235, 239, 255))
    d = ImageDraw.Draw(img)
    r = radius if radius is not None else int(min(w, h) * 0.08)
    pad = int(min(w, h) * 0.04)
    d.rounded_rectangle((pad, pad, w - pad, h - pad), r, fill=(226, 230, 238, 255), outline=(206, 212, 224, 255), width=max(2, w // 300))
    label(d, (0, 0, w, h), text, (120, 128, 144, 255), max(14, int(min(w, h) * 0.07)))
    img.save(os.path.join(OUT, name))


def light_cutout(name, w, h, text, frac):
    """누끼 이미지 자리 — 투명 캔버스 안 일부 영역에만 둥근 덩어리를 둔다."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    box = (frac[0] * w, frac[1] * h, frac[2] * w, frac[3] * h)
    r = int(min(box[2] - box[0], box[3] - box[1]) * 0.18)
    d.rounded_rectangle(box, r, fill=(226, 230, 238, 255), outline=(206, 212, 224, 255), width=max(2, w // 300))
    label(d, box, text, (120, 128, 144, 255), max(14, int(min(box[2] - box[0], box[3] - box[1]) * 0.09)))
    img.save(os.path.join(OUT, name))


def dark_art(name, w, h, text):
    """screen / lighten 블렌드로 얹히는 자리표시 — 검정 바탕 + 밝은 선."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = int(min(w, h) * 0.12)
    d.rounded_rectangle((pad, pad, w - pad, h - pad), int(min(w, h) * 0.08), fill=(255, 255, 255, 18),
                        outline=(255, 255, 255, 110), width=max(3, w // 260))
    label(d, (0, 0, w, h), text, (255, 255, 255, 150), max(16, int(min(w, h) * 0.05)))
    img.save(os.path.join(OUT, name))


def starfield(name, w, h, seed=7):
    rnd = random.Random(seed)
    img = Image.new('RGB', (w, h), (6, 6, 9))
    d = ImageDraw.Draw(img)
    for _ in range(2600):
        x, y = rnd.randrange(w), rnd.randrange(h)
        v = rnd.randint(60, 200)
        d.point((x, y), fill=(v, v, min(255, v + 15)))
    for _ in range(160):
        x, y = rnd.randrange(w), rnd.randrange(h)
        v = rnd.randint(170, 255)
        rr = rnd.choice([1, 1, 1, 2])
        d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(v, v, 255))
    img.save(os.path.join(OUT, name), quality=88)


def logo(name, color):
    w, h = 254, 64
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = font(FONT_LOGO, 40)
    text = 'BRANDINGO'
    tw, th = d.textbbox((0, 0), text, font=f)[2:]
    scale = min(1.0, (w - 4) / tw)
    if scale < 1:
        f = font(FONT_LOGO, int(40 * scale))
        tw, th = d.textbbox((0, 0), text, font=f)[2:]
    d.text((0, (h - th) / 2 - 4), text, font=f, fill=color)
    img.save(os.path.join(OUT, name))


def mockup(name, w=1549, h=1162):
    """히어로 노트북 목업 — 화면 아래에 큰 BRANDINGO 글자."""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bx0, bx1 = 108, w - 108
    d.rounded_rectangle((bx0, 0, bx1, 1010), 46, fill=(28, 28, 31, 255), outline=(96, 96, 104, 255), width=6)
    sx0, sy0, sx1, sy1 = bx0 + 34, 34, bx1 - 34, 980
    screen = Image.new('RGB', (sx1 - sx0, sy1 - sy0), (14, 16, 22))
    sd = ImageDraw.Draw(screen)
    for y in range(screen.height):
        t = y / screen.height
        sd.line((0, y, screen.width, y), fill=(int(14 + 20 * t), int(16 + 22 * t), int(26 + 40 * t)))
    label(sd, (0, 120, screen.width, 420), '브랜드 쇼릴 영상 / 대표 이미지 자리', (120, 128, 150), 34)
    big = font(FONT_EN, 230)
    tw = sd.textbbox((0, 0), 'BRANDINGO', font=big)[2]
    if tw > screen.width - 60:
        big = font(FONT_EN, int(230 * (screen.width - 60) / tw))
        tw = sd.textbbox((0, 0), 'BRANDINGO', font=big)[2]
    txt = Image.new('L', screen.size, 0)
    ImageDraw.Draw(txt).text(((screen.width - tw) / 2, screen.height - 330), 'BRANDINGO', font=big, fill=255)
    grad = Image.new('RGB', screen.size)
    gd = ImageDraw.Draw(grad)
    for y in range(screen.height):
        v = int(250 - 120 * max(0, (y - (screen.height - 330)) / 330))
        gd.line((0, y, screen.width, y), fill=(v, v, v))
    screen.paste(grad, (0, 0), txt)
    img.paste(screen, (sx0, sy0))
    d.rounded_rectangle((0, 1010, w, 1070), 22, fill=(40, 40, 44, 255), outline=(90, 90, 96, 255), width=4)
    d.rounded_rectangle((w / 2 - 130, 1010, w / 2 + 130, 1032), 10, fill=(64, 64, 70, 255))
    img.save(os.path.join(OUT, name))


def svg(name, body):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as fp:
        fp.write(body)


if __name__ == '__main__':
    starfield('black_bg.jpg', 1920, 1080)
    logo('logo.png', (255, 255, 255, 255))
    logo('logo_b.png', (0, 0, 0, 255))
    mockup('hero_mockup.png')

    for i, t in enumerate(['로고 아이콘', '영상 아이콘', '확성기 아이콘'], 1):
        light_card('sns_0%d.png' % i, 67, 88, '', radius=12)
    dark_art('web_visual.png', 1672, 941, '브랜딩고 대표 비주얼 (lighten 블렌드)')

    for i, t in enumerate(['아이콘 1', '아이콘 2', '아이콘 3', '아이콘 4'], 1):
        light_card('pain_%d.png' % i, 314, 314, t)

    for i, t in enumerate(['IDENTITY', 'CREATIVE', 'PR'], 1):
        light_card('solution_thumb_%d.png' % i, 1920, 1080, t, radius=40, transparent=False)
    for i, (t, size) in enumerate([
        ('메인 비주얼', (1374, 1145)), ('로고 · BI', (1374, 1145)), ('상세페이지', (1371, 1147)),
        ('보도자료', (1355, 1160)), ('어워즈 트로피', (1347, 1167))], 1):
        light_card('solution_content_%02d.png' % i, size[0], size[1], t)

    dark_art('compare_identity.png', 1080, 1080, 'IDENTITY 비주얼')
    dark_art('compare_creative.png', 702, 720, 'CREATIVE 비주얼')
    dark_art('compare_pr.png', 1080, 1080, 'PR 비주얼')
    dark_art('compare_awards.png', 702, 720, 'AWARDS 비주얼')
    dark_art('offer_visual.png', 702, 720, '패키지 비주얼')

    for i in range(1, 6):
        light_cutout('persona_%02d.png' % i, 469, 469, '인물 %d' % i, (0.18, 0.30, 0.82, 0.98))
    for i, size in enumerate([(304, 272), (303, 271), (422, 378)], 1):
        light_card('step_%02d.png' % i, size[0], size[1], 'STEP %02d 이미지' % i)
    light_cutout('final_visual.png', 1197, 788, '마무리 비주얼', (0.50, 0.04, 0.86, 0.92))

    # 단순 도형 SVG
    svg('symbol.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#2b5fff"/><circle cx="32" cy="32" r="29" fill="none" stroke="#2b5fff" stroke-width="3"/></svg>')
    svg('quote.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="41" viewBox="0 0 64 41"><path d="M4 41V23C4 10 11 3 24 1v8c-6 2-9 6-9 12h9v20H4zm34 0V23c0-13 7-20 20-22v8c-6 2-9 6-9 12h9v20H38z" fill="#e6e9f0"/></svg>')
    svg('bubble.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="210" height="85" viewBox="0 0 210 85"><rect x="0" y="0" width="210" height="72" rx="36" fill="#eef2ff"/><path d="M40 70l6 15 12-15z" fill="#eef2ff"/></svg>')
    svg('faq_plus.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#2b5fff"/><path d="M16 10v12M10 16h12" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>')
    svg('faq_minus.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#2b5fff"/><path d="M10 16h12" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>')
    svg('arrow_dark.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="49" height="49" viewBox="0 0 49 49"><path d="M24.5 40V9M12 21.5L24.5 9 37 21.5" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>')
    svg('arrow_blue.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="49" height="49" viewBox="0 0 49 49"><path d="M24.5 40V9M12 21.5L24.5 9 37 21.5" fill="none" stroke="#2b5fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>')
    print('done:', len(os.listdir(OUT)), 'files in', OUT)
