"""제미나이가 만든 초록 배경 3×2 시트를 잘라 asset/img 의 자리에 넣는다.

    python tools/cut_gemini.py

칸 순서: 인물 1~5, 로켓. 원본: asset/img/src/gemini_personas.png
"""
import os

import numpy as np
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'asset', 'img')


def keyed(cell):
    """초록 배경을 투명하게 — 경계의 초록 번짐도 눌러 준다."""
    a = np.asarray(cell.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    excess = g - np.maximum(r, b)
    alpha = np.clip((90 - excess) / 70, 0, 1)
    a[..., 1] = np.minimum(g, np.maximum(r, b) + 6)
    return Image.fromarray(np.dstack([a, alpha * 255]).astype(np.uint8), 'RGBA')


def main_blob(img):
    """가장 큰 덩어리만 남긴다 (머리 옆 물음표·반짝이 마크 제거)."""
    mask = img.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    small = mask.resize((mask.width // 2, mask.height // 2), Image.NEAREST)
    work, blobs = small.copy(), []
    while True:
        pts = np.argwhere(np.asarray(work) == 255)
        # 남은 픽셀보다 큰 덩어리를 이미 찾았으면 더 셀 필요가 없다
        if not len(pts) or (blobs and max(b.sum() for b in blobs) >= len(pts)):
            break
        y, x = pts[0]
        ImageDraw.floodfill(work, (int(x), int(y)), 128)
        hit = np.asarray(work) == 128
        blobs.append(hit)
        work = Image.fromarray(np.where(hit, 0, np.asarray(work)).astype(np.uint8))
    keep = Image.fromarray((max(blobs, key=np.sum) * 255).astype(np.uint8)).resize(img.size, Image.NEAREST)
    a = np.asarray(img).copy()
    grown = np.asarray(keep) > 0
    for axis in (0, 1):  # 가장자리 반투명 픽셀까지 살리도록 몇 픽셀 넓힌다
        for step in (-3, 3):
            grown |= np.roll(grown, step, axis)
    a[..., 3] = np.where(grown, a[..., 3], 0)
    out = Image.fromarray(a, 'RGBA')
    return out.crop(out.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())


def place(sub, size, box, name, bottom=False):
    x0, y0, x1, y1 = box
    k = min((x1 - x0) / sub.width, (y1 - y0) / sub.height)
    sub = sub.resize((round(sub.width * k), round(sub.height * k)), Image.LANCZOS)
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    x = round((x0 + x1 - sub.width) / 2)
    y = y1 - sub.height if bottom else round((y0 + y1 - sub.height) / 2)
    canvas.alpha_composite(sub, (x, y))
    canvas.save(os.path.join(OUT, name))


if __name__ == '__main__':
    sheet = Image.open(os.path.join(OUT, 'src', 'gemini_personas.png'))
    cw, ch = sheet.width // 3, sheet.height // 2
    cells = [main_blob(keyed(sheet.crop((i % 3 * cw, i // 3 * ch, (i % 3 + 1) * cw, (i // 3 + 1) * ch))))
             for i in range(6)]
    for i, person in enumerate(cells[:5], 1):
        place(person, (469, 469), (40, 110, 430, 466), 'persona_%02d.png' % i, bottom=True)
    rocket = cells[5]
    place(rocket, (702, 720), (84, 84, 619, 637), 'offer_visual.png')
    # 분사 궤적(SVG) 시작점 (785, 378) 근처에 꼬리(왼쪽 아래)가 오도록 둔다
    place(rocket, (1197, 788), (718, 62, 1078, 447), 'final_visual.png')
    print('done', sheet.size, [c.size for c in cells])
