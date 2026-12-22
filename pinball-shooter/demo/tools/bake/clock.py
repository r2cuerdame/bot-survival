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
