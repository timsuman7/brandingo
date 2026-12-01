"""제미나이 시트(고민 아이콘·진행 단계·업체 아이콘·영역 카드·ONE 배경)를 자리에 넣는다.

    python tools/cut_gemini_more.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw

from cut_gemini import OUT, keyed, place


def source(name, sparkle=None):
    """sparkle: 제미나이 반짝이 마크가 있는 영역(비율) — 모서리 색으로 덮는다."""
    img = Image.open(os.path.join(OUT, 'src', name)).convert('RGB')
    if sparkle:
        box = [int(v * (img.width if i % 2 == 0 else img.height)) for i, v in enumerate(sparkle)]
        ImageDraw.Draw(img).rectangle(box, fill=img.getpixel((5, 5)))
    return img


def cells(img, cols, rows):
    cw, ch = img.width / cols, img.height / rows
    for i in range(cols * rows):
        x, y = i % cols * cw, i // cols * ch
        pad = cw * 0.04  # 칸 사이 구분선을 버린다
        yield img.crop((int(x + pad), int(y + pad), int(x + cw - pad), int(y + ch - pad)))


def trim(img):
    return img.crop(img.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())


def glow(cell):
    """검정 바탕 → 밝기를 알파로 (screen 블렌드용)."""
    a = np.asarray(cell).astype(np.float32)
    peak = a.max(axis=2)
    alpha = np.clip((peak - 6) / 60, 0, 1) * 255
    return Image.fromarray(np.dstack([a, alpha]).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    pain = [trim(keyed(c)) for c in cells(source('gemini_pain.png', (0.855, 0.855, 0.915, 0.915)), 2, 2)]
    for i, art in enumerate(pain, 1):
        place(art, (314, 314), (12, 12, 303, 303), 'pain_%d.png' % i)

    work = [trim(keyed(c)) for c in cells(source('gemini_steps.png'), 3, 2)]
    place(work[0], (304, 272), (10, 10, 295, 263), 'step_01.png')
    place(work[1], (303, 271), (10, 10, 294, 262), 'step_02.png')
    place(work[2], (422, 378), (50, 78, 395, 364), 'step_03.png')
    for i, art in enumerate(work[3:], 1):
        place(art, (134, 176), (2, 22, 132, 154), 'sns_0%d.png' % i)  # 표시 크기 67×88 의 2배

    art = [trim(glow(c)) for c in cells(source('gemini_cards.png', (0.855, 0.855, 0.915, 0.915)), 2, 2)]
    place(art[0], (1080, 1080), (129, 129, 952, 952), 'compare_identity.png')
    place(art[1], (702, 720), (84, 84, 619, 637), 'compare_creative.png')
    place(art[2], (1080, 1080), (129, 129, 952, 952), 'compare_pr.png')
    place(art[3], (702, 720), (84, 84, 619, 637), 'compare_awards.png')

    orbit = source('gemini_orbit.png', (0.885, 0.80, 0.945, 0.91))
    glow(orbit).resize((1672, 941), Image.LANCZOS).save(os.path.join(OUT, 'web_visual.png'))
    print('done')
