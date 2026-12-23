import json, math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

T = json.load(open(sys.argv[1], encoding='utf-8'))
OUT = sys.argv[2]
K = 4
W, H = T['W'], T['H']
FONT = 'C:/Windows/Fonts/impact.ttf'

SETS = {
    1: dict(base=(8, 46, 62), deep=(3, 24, 36), a=(38, 128, 132), b=(232, 212, 172), c=(206, 132, 48), d=(24, 84, 96), name='BOILER WORKS', no='No.1'),
    2: dict(base=(10, 62, 42), deep=(4, 36, 26), a=(150, 176, 96), b=(238, 226, 196), c=(212, 142, 52), d=(18, 88, 60), name='CLOCK TOWER', no='No.2'),
}


def medal(P, d, pts, s, circ, text, cx, cy):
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

    cx, cy = (236, 578) if n == 1 else (308, 500)
    if n == 2:
        for k in range(24, 0, -1):
            circ(cx, cy, 40 * k, s['deep'] if k % 2 else s['base'])
    for i in range(24 if n == 1 else 0):
        a0, a1 = (i - 0.25) / 24 * math.tau, (i + 0.25) / 24 * math.tau
        d.polygon(P([(cx, cy), (cx + math.cos(a0) * 900, cy + math.sin(a0) * 900), (cx + math.cos(a1) * 900, cy + math.sin(a1) * 900)]), fill=s['deep'])
    if n == 2:
        circ(cx + 3, cy + 3, 92, s['deep'])
        circ(cx, cy, 92, s['c'])
        circ(cx, cy, 82, s['b'])
        circ(cx, cy, 58, None, s['d'], 2)
        for i, h in enumerate(('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')):
            a = i / 12 * math.tau - math.pi / 2
            text(cx + math.cos(a) * 70, cy + math.sin(a) * 70, h, 15, s['d'], -math.degrees(a) - 90)
        for a, r, w in ((-2.35, 34, 7), (-0.62, 52, 5)):
            d.line(P([(cx - math.cos(a) * 10, cy - math.sin(a) * 10), (cx + math.cos(a) * r, cy + math.sin(a) * r)]), fill=s['d'], width=w * K)
        circ(cx, cy, 8, s['c'])
        text(308, 622, s['no'], 38, s['b'])
        text(308, 652, s['name'], 17, s['c'])
    pts = []
    teeth = 20 if n == 1 else 0
    for i in range(teeth * 4):
        a = (i + 0.5) / (teeth * 4) * math.tau
        r = 108 if i % 4 < 2 else 95
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    if n == 1:
        medal(P, d, pts, s, circ, text, cx, cy)


    for sx in (-1, 1):
        X = lambda x: x if sx < 0 else (W - 24) - x + 24
        d.line(P([(X(40), 440), (X(40), 600), (X(74), 660)]), fill=s['c'], width=int(5 * K), joint='curve')
        d.line(P([(X(50), 440), (X(50), 596), (X(84), 652)]), fill=s['b'], width=int(1.6 * K), joint='curve')
        for k in range(3):
            y = 772 - k * 22
            x = 53 if sx < 0 else 464
            d.polygon(P([(x - 14, y - 12), (x, y - 2), (x + 14, y - 12), (x + 14, y - 3), (x, y + 8), (x - 14, y - 3)]), fill=[s['b'], s['c'], s['a']][k])
    for bp in T['LAYOUTS'][n - 1]['bumpers']:
        for i in range(16):
            a0, a1 = (i - 0.2) / 16 * math.tau, (i + 0.2) / 16 * math.tau
            d.polygon(P([(bp['x'] + math.cos(a) * r, bp['y'] + math.sin(a) * r) for a, r in ((a0, 30), (a0 + 0.12, 47), (a1 - 0.12, 47), (a1, 30))]), fill=s['b'] if i % 2 else s['a'])
        circ(bp['x'], bp['y'], 36, s['deep'], s['c'], 2)
    d.polygon(P([(214, 762), (270, 688), (326, 762), (300, 762), (270, 722), (240, 762)]), fill=s['a'])
    d.polygon(P([(222, 786), (270, 736), (318, 786), (296, 786), (270, 760), (244, 786)]), fill=s['c'])
    for y in ((424,) if n == 1 else ()):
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


def tower():
    base, deep, glow, cream, gold, rose = (44, 26, 78), (25, 14, 48), (78, 48, 126), (238, 226, 196), (226, 158, 52), (176, 84, 118)
    im = Image.new('RGB', (W * K, H * K), base)
    d = ImageDraw.Draw(im)
    P = lambda pts: [(x * K, y * K) for x, y in pts]
    D = T['LOFT_DIAL']
    cx, cy = D['x'], D['y']
    for i in range(32):
        a0, a1 = (i - 0.25) / 32 * math.tau, (i + 0.25) / 32 * math.tau
        d.polygon(P([(cx, cy), (cx + math.cos(a0) * 1100, cy + math.sin(a0) * 1100), (cx + math.cos(a1) * 1100, cy + math.sin(a1) * 1100)]), fill=deep)
    for r, w, c in ((D['r'] + 16, 3, gold), (D['r'] + 24, 1.4, cream)):
        d.ellipse([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], outline=c, width=int(w * K))
    d.polygon(P([(22, 640), (120, 612), (270, 604), (420, 612), (494, 640), (494, 870), (22, 870)]), fill=deep)
    for i in range(5):
        a = math.radians(8 + i * 17)
        x, y = 66 + 130 * math.cos(a), 598 - 88 * math.sin(a)
        dx, dy = -130 * math.sin(a), -88 * math.cos(a)
        n = math.hypot(dx, dy)
        u, v = (dx / n, dy / n), (-dy / n, dx / n)
        q = lambda f, s: (x + u[0] * f + v[0] * s, y + u[1] * f + v[1] * s)
        d.polygon(P([q(9, 0), q(-3, 11), q(-10, 11), q(1, 0), q(-10, -11), q(-3, -11)]), fill=gold if i % 2 else cream)
    f = lambda s: ImageFont.truetype(FONT, int(s * K))
    d.text((270 * K, 768 * K), 'CLOCK TOWER', font=f(30), fill=cream, anchor='mm')
    d.text((270 * K, 795 * K), 'No.2', font=f(18), fill=gold, anchor='mm')
    d.text((270 * K, 836 * K), 'RAISE THE HOUR', font=f(13), fill=gold, anchor='mm')
    for y in (742, 813):
        d.rectangle([196 * K, y * K, 344 * K, (y + 2) * K], fill=rose)
    im.filter(ImageFilter.GaussianBlur(0.8)).save(f'{OUT}/art2.png')


make(1)
tower()
