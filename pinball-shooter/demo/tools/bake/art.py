import json, math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

T = json.load(open(sys.argv[1], encoding='utf-8'))
OUT = sys.argv[2]
K = 4
W, H = T['W'], T['H']
FONT = 'C:/Windows/Fonts/impact.ttf'

SETS = {
    1: dict(base=(13, 40, 52), deep=(7, 24, 34), a=(66, 132, 134), b=(232, 212, 172), c=(206, 132, 48), d=(24, 84, 96), name='BOILER WORKS', no='No.1'),
    2: dict(base=(62, 20, 34), deep=(38, 11, 24), a=(64, 164, 158), b=(240, 226, 196), c=(222, 170, 74), d=(110, 34, 48), name='CLOCK TOWER', no='No.2'),
}


def make(n):
    s = SETS[n]
    im = Image.new('RGB', (W * K, H * K), s['base'])
    d = ImageDraw.Draw(im)
    P = lambda pts: [(x * K, y * K) for x, y in pts]

    def circ(x, y, r, fill=None, outline=None, w=0):
        d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=fill, outline=outline, width=int(w * K))

    def text(x, y, t, size, fill, rot=0, anchor='mm'):
        f = ImageFont.truetype(FONT, int(size * K))
        if not rot:
            d.text((x * K, y * K), t, font=f, fill=fill, anchor=anchor)
            return
        box = Image.new('L', (int(size * K * len(t)), int(size * K * 2)), 0)
        ImageDraw.Draw(box).text((box.width / 2, box.height / 2), t, font=f, fill=255, anchor='mm')
        box = box.rotate(rot, expand=True, resample=Image.BICUBIC)
        im.paste(Image.new('RGB', box.size, fill), (int(x * K - box.width / 2), int(y * K - box.height / 2)), box)

    cx, cy = 236, 578
    for i in range(24):
        a0, a1 = (i - 0.25) / 24 * math.tau, (i + 0.25) / 24 * math.tau
        d.polygon(P([(cx, cy), (cx + math.cos(a0) * 900, cy + math.sin(a0) * 900), (cx + math.cos(a1) * 900, cy + math.sin(a1) * 900)]), fill=s['deep'])
    pts = []
    teeth = 20
    for i in range(teeth * 4):
        a = (i + 0.5) / (teeth * 4) * math.tau
        r = 108 if i % 4 < 2 else 95
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    d.polygon(P([(x + 3, y + 3) for x, y in pts]), fill=s['deep'])
    d.polygon(P(pts), fill=s['c'])
    circ(cx, cy, 84, s['deep'])
    circ(cx, cy, 81, s['a'])
    circ(cx, cy, 65, s['b'])
    circ(cx, cy, 61, s['d'])
    for i in range(12):
        a = i / 12 * math.tau
        circ(cx + math.cos(a) * 73, cy + math.sin(a) * 73, 2.8, s['b'])
    text(cx, cy - 8, s['no'], 44, s['b'])
    text(cx, cy + 27, s['name'], 15, s['c'])

    for sx in (-1, 1):
        X = lambda x: x if sx < 0 else (W - 24) - x + 24
        d.line(P([(X(40), 440), (X(40), 600), (X(74), 660)]), fill=s['c'], width=int(5 * K), joint='curve')
        d.line(P([(X(50), 440), (X(50), 596), (X(84), 652)]), fill=s['b'], width=int(1.6 * K), joint='curve')
        for k in range(3):
            y = 772 - k * 22
            x = 53 if sx < 0 else 464
            d.polygon(P([(x - 14, y - 12), (x, y - 2), (x + 14, y - 12), (x + 14, y - 3), (x, y + 8), (x - 14, y - 3)]), fill=[s['b'], s['c'], s['a']][k])
    for bp in T['BUMPERS']:
        for i in range(16):
            a0, a1 = (i - 0.2) / 16 * math.tau, (i + 0.2) / 16 * math.tau
            d.polygon(P([(bp['x'] + math.cos(a) * r, bp['y'] + math.sin(a) * r) for a, r in ((a0, 30), (a0 + 0.12, 47), (a1 - 0.12, 47), (a1, 30))]), fill=s['b'] if i % 2 else s['a'])
        circ(bp['x'], bp['y'], 36, s['deep'], s['c'], 2)
    d.polygon(P([(214, 762), (270, 688), (326, 762), (300, 762), (270, 722), (240, 762)]), fill=s['a'])
    d.polygon(P([(222, 786), (270, 736), (318, 786), (296, 786), (270, 760), (244, 786)]), fill=s['c'])
    for y in (424,):
        d.rectangle([22 * K, y * K, 494 * K, (y + 10) * K], fill=s['c'])
        d.rectangle([22 * K, (y + 3) * K, 494 * K, (y + 7) * K], fill=s['deep'])
    text(270, 836, 'KEEP THE FIRE' if n == 1 else 'WIND THE HOUR', 13, s['c'])
    im = im.filter(ImageFilter.GaussianBlur(0.8))
    im.save(f'{OUT}/art{n}.png')


def label(name, t, w, h, bg, fg, size, sub=None):
    im = Image.new('RGB', (w * 8, h * 8), bg)
    d = ImageDraw.Draw(im)
    d.rectangle([8, 8, w * 8 - 9, h * 8 - 9], outline=fg, width=6)
    f = ImageFont.truetype(FONT, size * 8)
    d.text((w * 4, h * (4 if not sub else 3)), t, font=f, fill=fg, anchor='mm')
    im.save(f'{OUT}/{name}.png')


make(1)
make(2)
