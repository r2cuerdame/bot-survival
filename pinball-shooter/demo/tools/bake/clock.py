import math
from kit import *

TAU = math.tau
NUMERALS = ('XII', 'III', 'VI', 'IX')


def well(T):
    x, y, r = T['DIAL']['x'], T['DIAL']['y'], T['DIAL']['r'] - 6
    cyl(x, y, r, -30, -26, mat('iron'), 0, 128)
    spec = ((-46, -34, 52, 26, 'brassDark'), (44, -52, 38, 18, 'steelDark'), (36, 40, 60, 28, 'brassDark'), (-52, 50, 36, 18, 'steelDark'))
    mat('brassDark', '#8A6A34', 1, 0.36, bump=0.05)
    for k, (dx, dy, gr, t, m) in enumerate(spec):
        z = -22 + (k % 2) * 6
        gear(x + dx, y + dy, gr, z, z + 5, mat(m), t, k * 0.13, holes=6)
        band(x + dx, y + dy, gr * 0.6, gr * 0.67, z + 4, z + 6.5, mat('steelDark'))


def rim(T):
    x, y, r = T['DIAL']['x'], T['DIAL']['y'], T['DIAL']['r']
    band(x, y, r - 7, r + 1, 0.4, 5.4, mat('brass'), 1.1, 160)
    band(x, y, r - 9.5, r - 7.4, 0.4, 3.8, mat('steelDark'), 0.5, 160)
    for i in range(24):
        a = (i + 0.5) / 24 * TAU
        screw(x + math.cos(a) * (r - 3), y + math.sin(a) * (r - 3), 5.2, 1.9, rot=i)


def dial(T):
    D = T['DIAL']
    x, y, r = D['x'], D['y'], D['r'] - 8
    enamel = mat('dialEnamel', '#0E1B2A', 0.1, 0.3, 0.7, bump=0.05, scale=0.5)
    cyl(x, y, r, 0.6, 3.2, enamel, 0.6, 160)
    ivory, br = mat('ivory'), mat('brass')
    for k in (60, 73):
        ring(x, y, k, 0.7, 3.2, br, 128)
    for i in range(60):
        a = i / 60 * TAU
        big = i % 5 == 0
        r0 = r - (9 if big else 5)
        strip([(x + math.cos(a) * r0, y + math.sin(a) * r0), (x + math.cos(a) * (r - 2), y + math.sin(a) * (r - 2))], 2 if big else 0.9, 3.1, 3.6, ivory, 1, 0)
    for i in range(4):
        a = i * TAU / 4 - TAU / 4
        text(x + math.cos(a) * 45, y + math.sin(a) * 45, 3.3, NUMERALS[i], 21, ivory, 0.4)
    for i in range(8):
        a = i * TAU / 8 - TAU / 4
        px, py = x + math.cos(a) * 87, y + math.sin(a) * 87
        top = i == 0
        band(px, py, 7.6 if top else 5.4, 11 if top else 8, 3, 4.8, br, 0.5, 40)
        cyl(px, py, 7.8 if top else 5.6, 3, 3.8, mat('goalOff', '#134A2A', 0, 0.2, 0.9) if top else mat('lampOff', '#4A2A10', 0, 0.2, 0.9), 0.3, 32)
    box(x - 0.8, y - r, x + 0.8, y + r, 3.1, 3.35, mat('pit'), 0)


def turn(T, phi, pts):
    x, y = T['DIAL']['x'], T['DIAL']['y']
    s, c = math.sin(phi), math.cos(phi)
    return [(x + u * c + v * s, y - u * s + v * c) for u, v in pts]


def hand(T, phi):
    S = [tuple(p) for p in T['HAND_SHAPE']]
    at = lambda pts: turn(T, phi, pts)
    shrink = lambda pts, k, dv: [(u - math.copysign(k, u), v - dv if v > 60 else v) for u, v in pts]
    prism(at(S), 6, 15, mat('brass'), 1.2)
    prism(at(shrink(S, 2.6, 3)), 13, 19, mat('enemy'), 1.6)
    prism(at([(-4.5, 34), (-6.5, 70), (6.5, 70), (4.5, 34)]), 18.8, 19.3, mat('ivory'), 0.2)
    (px, py), = at([(0, 92)])
    lens(px, py, 8, 19, '#FF2A0A', 2.6, name='handLens')
    for u, v in ((-7, 79), (7, 79)):
        (px, py), = at([(u, v)])
        screw(px, py, 19, 1.8)


def hub(T):
    x, y, r = T['DIAL']['x'], T['DIAL']['y'], T['DIAL']['hub']
    cyl(x, y, r, 3, 20, mat('steelDark'), 1.6, 96)
    band(x, y, r - 5, r, 18, 22, mat('brass'), 0.9)
    gear(x, y, r - 7, 20, 23, mat('brass'), 16, 0.1, holes=6)
    cyl(x, y, 8, 22, 26, mat('steel'), 1.2)
    screw(x, y, 26, 5)


def chime_roof(T):
    R = [tuple(p) for p in T['ROOF']]
    x = T['FACE']['x']
    cp = mat('roofCopper', '#9A4A2C', 1, 0.3, bump=0.08, scale=0.5)
    dk = mat('steelDark')
    top, bot = R[0][1], R[2][1]
    half = R[1][0] - x
    prism(R, 1, 20, dk, 2)
    inner = [(x, top + 6), (x + half - 6, bot - 14), (x + half - 6, bot - 3), (x - half + 6, bot - 3), (x - half + 6, bot - 14)]
    prism(inner, 17, 25, cp, 2)
    for row in range(1, 5):
        y = top + 8 + row * 11
        w = (y - top) / (R[1][1] - top) * half - 9
        n = max(2, int(w * 2 / 15))
        for k in range(n):
            cx = x - w + (k + 0.5) * w * 2 / n
            prism(arc(cx, y - 2, w / n - 0.7, 0, math.pi, 12) + [(cx - w / n + 0.7, y - 9), (cx + w / n - 0.7, y - 9)], 24.6, 26.4, cp, 0.5)
    tube([(x - half + 1, R[1][1]), (x, top + 1.5), (x + half - 1, R[1][1])], 2.6, 25, mat('brass'), 5)
    box(x - half + 1, bot - 9, x + half - 1, bot - 1, 20, 28, mat('brass'), 1.4)
    for k in range(-5, 6):
        rivet(x + k * 16, bot - 5, 28, 1.7)
    cyl(x, top + 4, 5.5, 20, 34, mat('brass'), 1.5)


def chime_face(T, is_open):
    x, y, r = T['FACE']['x'], T['FACE']['y'], T['FACE']['r']
    br, iv, ink = mat('brass'), mat('faceIvory', '#E6D9B8', 0, 0.32, 0.6), mat('ink', '#1A0D06', 0, 0.4)
    if is_open:
        cyl(x, y, r, 1, 4, mat('iron'), 0.8, 128)
        band(x, y, r - 7, r, 3, 19, mat('steelDark'), 0.8, 128)
    else:
        cyl(x, y, r, 1, 20, mat('iron'), 1.6, 128)
    band(x, y, r - 7, r, 18, 26, br, 1.4, 128)
    for i in range(12):
        a = i / 12 * TAU
        screw(x + math.cos(a) * (r - 3.6), y + math.sin(a) * (r - 3.6), 25.6, 1.7, rot=i)
    q = r - 7.5
    cut = 8
    a0 = math.asin(cut / q)
    prism(arc(x, y, q, math.pi - a0, TAU + a0, 72), 18, 23, iv, 0.6)
    for i in range(12):
        a = i / 12 * TAU
        if is_open and math.sin(a) > 0.1:
            continue
        big = i % 3 == 0
        strip([(x + math.cos(a) * (q - (9 if big else 6)), y + math.sin(a) * (q - (9 if big else 6))), (x + math.cos(a) * (q - 2), y + math.sin(a) * (q - 2))], 2.4 if big else 1.4, 22.8, 24, ink, 1, 0)
    prism([(x - 33, y - 18), (x + 33, y - 18), (x + 29, y + 5), (x - 29, y + 5)], 22.5, 25.5, br, 1)
    prism([(x - 30, y - 15), (x + 30, y - 15), (x + 26, y + 2), (x - 26, y + 2)], 25.4, 25.7, mat('pit'), 0)
    if is_open:
        low = arc(x, y, q, a0, math.pi - a0, 60)
        prism(low, 4, 8, mat('coreHot', '#5A1404', 0, 0.4, 0, '#FF4208', 1.3), 0)
        n = 5
        for k in range(n):
            rr = 9 + k * 6
            ring(x, y + 26, rr, 1.3, 13, mat('spring', '#FFB060', 0.4, 0.3, 0.3, '#FF6A10', 1.6), 64)
        gear(x, y + 26, 11, 13, 17, br, 12, 0.1, holes=0)
        lens(x, y + 26, 6.5, 17, '#FF2A0A', 2.6, name='springLens')
        box(x - q + 2, y + cut - 2, x + q - 2, y + cut + 2.5, 18, 25, mat('steel'), 1)
    else:
        prism(arc(x, y, q, a0, math.pi - a0, 60), 18, 22.4, iv, 0.8)
        box(x - 0.7, y + cut, x + 0.7, y + q - 1, 22.3, 22.8, mat('pit'), 0)
        for s in (-1, 1):
            strip([(x, y + 20), (x + s * 27, y + 34)], 3.4, 23, 25, ink, s, 0.5)
            screw(x + s * 41, y + 16, 22.4, 2.4)
        cyl(x, y + 20, 5.5, 22, 27, br, 1, 32)


def chime_bell(x, y, r, lit):
    br = mat('bellBrass', '#D9A03C', 1, 0.16, 0.2, bump=0.01)
    lathe(x, y, [(r, 3), (r, 8), (r - 1.4, 11), (r - 3.4, 15), (r - 7, 20), (r - 13, 24), (0, 25)], br, 72)
    ring(x, y, r - 0.8, 1.6, 6, br)
    ring(x, y, r - 4.4, 0.8, 16.4, mat('steelDark'))
    lens(x, y, 8.6, 24.4, '#FF2A0A' if lit else '#2A0A08', 2.6 if lit else 0.02, name=f'bellLens{lit}')


def chime_bob(T, phi, lit):
    x, y, o, r = T['FACE']['x'], T['FACE']['y'], T['BOB']['orbit'], T['BOB']['r']
    s, c = math.sin(phi), math.cos(phi)
    bx, by = x + s * o, y + c * o
    st, br = mat('steel'), mat('brass')
    strip([(x + s * 4 - c * 2.5, y + c * 4 + s * 2.5), (x + s * (o - 8) - c * 2.5, y + c * (o - 8) + s * 2.5)], 5, 27, 31, st, -1, 0.8)
    cyl(x, y, 6, 24, 34, br, 1.2, 32)
    screw(x, y, 34, 3.6)
    cyl(bx, by, r, 2, 22, mat('steelDark'), 2, 72)
    band(bx, by, r - 5, r, 20, 27, br, 1.2, 72)
    cyl(bx, by, r - 5, 20, 24, mat('enemy') if lit else mat('chrome'), 0.8, 64)
    if lit:
        lens(bx, by, 9, 24, '#FF2A0A', 2.8, name='bobLens')
    else:
        cyl(bx, by, 7, 24, 27, st, 1.4, 40)
        for k in range(4):
            a = k * TAU / 4 + 0.785
            screw(bx + math.cos(a) * 11, by + math.sin(a) * 11, 24, 1.8, rot=k)
