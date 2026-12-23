import math
import parts as P
import clock as C
from kit import *

TAU = math.tau
FOLDS = 9
LEANS = (-6, -3, 0, 3, 6)


def rail(pts, w, z0, z1, m, bevel=0.6):
    a, b = [], []
    for i, p in enumerate(pts):
        u, v = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)])
        d = (v - u).normalized()
        a.append((p[0] - d.y * w / 2, p[1] + d.x * w / 2))
        b.append((p[0] + d.y * w / 2, p[1] - d.x * w / 2))
    return prism(a + b[::-1], z0, z1, m, bevel, 'rail')


def tower_set(T):
    return T['LAYOUTS'][1]


def cabinet(T):
    D, S, br = P.THEME['deck'], mat('steel'), mat('brass')
    W = T['TOWER']
    roof = [tuple(p) for p in W['roof']]
    top = W['mouth']['laneTop']
    prism([(-16, -16), (270, -16), roof[2], roof[1], roof[0], (22, 790), (-16, 790)], 0, 24, D, 2)
    prism([(270, -16), (556, -16), (556, top), (518, top), roof[4], roof[3], roof[2]], 0, 24, D, 2)
    out = lambda pts, k: strip(pts, k, 0, 20.5, S, 1, 0.7)
    out([(22, 790), roof[0], roof[1], roof[2], roof[3], roof[4], (518, top)][::-1], 3)
    for s in (0, 1):
        X = (lambda x: 540 - x) if s else (lambda x: x)
        tube([(X(9), top if s else 790), (X(9), 178), (X(96), 72), (X(252), 25)], 4.6, 28, br, 22)
        for x, y, v in ((9, 260, 1), (9, 420, 1), (9, 580, 1)):
            P.flange(X(x), y, 5, 28, v)
        gear(X(50), 50, 34, 24, 29, br, 22, 0.1 + s * 0.12, holes=6)
        gear(X(98), 22, 21, 24, 28, mat('steelDark'), 14, 0.2, holes=5)
        gear(X(18), 100, 17, 24, 28, mat('copper'), 12, 0.2, holes=4)
        for a, b in ((40, 176), (92, 112), (150, 80), (214, 60)):
            screw(X(a - 6), b - 14, 24, 2.6, rot=a)
    prism([(256, 14), (270, 2), (284, 14), (284, 33), (256, 33)], 24, 30, br, 1.2)
    lens(270, 21, 6, 30, '#FF9A20', 0.9, name='spire')


def dial(T):
    D = T['LOFT_DIAL']
    x, y, r = D['x'], D['y'], D['r']
    br, ink = mat('brass'), mat('dialInk', '#1B1030', 0, 0.4)
    face = mat('loftFace', '#E9D7A8', 0, 0.35, 0.5, '#FFC860', 0.12)
    cyl(x, y, r - 5, 0.1, 1.2, face, 0.3, 160)
    band(x, y, r - 7, r, 0.4, 3.6, br, 0.9, 160)
    for i in range(24):
        a = (i + 0.5) / 24 * TAU
        rivet(x + math.cos(a) * (r - 3.4), y + math.sin(a) * (r - 3.4), 3.6, 1.5)
    for k in (43, 58):
        ring(x, y, k, 0.6, 1.2, ink, 128)
    for i in range(60):
        a = i / 60 * TAU
        big = i % 5 == 0
        r0 = r - (15 if big else 11.5)
        rail([(x + math.cos(a) * r0, y + math.sin(a) * r0), (x + math.cos(a) * (r - 8.5), y + math.sin(a) * (r - 8.5))], 2 if big else 0.8, 1.1, 1.6, ink, 0)
    for i, t in enumerate(('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')):
        a = i / 12 * TAU - TAU / 4
        text(x + math.cos(a) * 50.5, y + math.sin(a) * 50.5, 1.4, t, 11 if i % 3 else 13.5, ink, 0.2, rot=a + TAU / 4)
    for i in range(8):
        a = i * TAU / 8 - TAU / 4
        px, py = x + math.cos(a) * 69, y + math.sin(a) * 69
        top = i == 0
        band(px, py, 5.6 if top else 4, 8.2 if top else 6, 1, 2.6, br, 0.4, 36)
        cyl(px, py, 5.8 if top else 4.2, 1, 1.8, mat('goalOff', '#134A2A', 0, 0.2, 0.9) if top else mat('lampOff', '#4A2A10', 0, 0.2, 0.9), 0.3, 28)


def turn(D, phi, pts):
    s, c = math.sin(phi), math.cos(phi)
    return [(D['x'] + u * c + v * s, D['y'] - u * s + v * c) for u, v in pts]


def hand(T, phi):
    D = T['LOFT_DIAL']
    n = D['len']
    at = lambda pts: turn(D, phi, pts)
    red, br = mat('enemy'), mat('brass')
    prism(at([(-9, 0), (-5, n), (5, n), (9, 0), (5, -n), (-5, -n)]), 6, 14, br, 1.2)
    prism(at([(-6.4, 6), (-3.4, n - 3), (3.4, n - 3), (6.4, 6)]), 13, 18, red, 1.2)
    prism(at([(6.4, -6), (3.4, 3 - n), (-3.4, 3 - n), (-6.4, -6)]), 13, 17, mat('steelDark'), 1.2)
    (px, py), = at([(0, n - 14)])
    lens(px, py, 5, 18, '#FF2A0A', 2.6, name='handLens')
    for v in (38, 52, 66, 80):
        (px, py), = at([(0, -v)])
        rivet(px, py, 17, 1.8)


def hub(T):
    D = T['LOFT_DIAL']
    x, y, r = D['x'], D['y'], D['hub']
    cyl(x, y, r, 3, 20, mat('steelDark'), 1.6, 96)
    band(x, y, r - 4.5, r, 18, 22, mat('brass'), 0.9)
    gear(x, y, r - 6, 20, 23, mat('brass'), 14, 0.1, holes=5)
    cyl(x, y, 7, 22, 26, mat('steel'), 1.2)
    screw(x, y, 26, 4.4)


def pit(T):
    q = T['LOOK']['2']['pit']
    x0, y0, x1, y1 = q['x'], q['y'], q['x'] + q['w'], q['y'] + q['h']
    for a, b, c, d in ((x0 - 7, y0 - 7, x1 + 7, y0), (x0 - 7, y1, x1 + 7, y1 + 7), (x0 - 7, y0, x0, y1), (x1, y0, x1 + 7, y1)):
        box(a, b, c, d, -30, 1.4, mat('brass'), 0.7)
    box(x0 - 7, y0 - 7, x1 + 7, y1 + 7, -44, -38, mat('pitBack', '#1A1226', 0.4, 0.6), 0)
    for k in range(5):
        a = x0 + 14 + k * 27
        box(a, y0, a + 3, y1, -38, -34, mat('steelDark'), 0.5)
    for x in (x0 - 3.5, (x0 + x1) / 2, x1 + 3.5):
        for y in (y0 - 3.5, y1 + 3.5):
            screw(x, y, 1.4, 2.2)


def cog(r):
    n = round(r * 0.55)
    gear(270, 600, r, -16, -10, mat('brass') if r > 30 else mat('copper') if r > 22 else mat('steelDark'), n, 0, holes=6)
    band(270, 600, r * 0.6, r * 0.67, -11, -8.5, mat('steelDark'))


def shaft(T):
    W = T['TOWER']
    S, F = W['shaft'], W['floor']
    st, br, dk = mat('steel'), mat('brass'), mat('steelDark')
    x0, x1, base = S['x0'], S['x1'], S['base']
    prism([(x0, F['L'][1] + 4), (x1, F['L'][1] + 4), (x1, base), (x0, base + 22)], 0.05, 0.5, mat('shaftBack', '#120C1C', 0.3, 0.6), 0)
    for k in range(9):
        y = 322 + k * 32
        rail([(x0 + 2, y), (x1 - 2, y)], 2.6, 0.4, 1.2, dk, 0.3)
    for x in (x0 + 9, x1 - 9):
        rail([(x, 306), (x, base + 8)], 3, 0.4, 2.4, st, 0.4)
    rail([(x1, F['L'][1]), (x1, S['doorTop'])], 3.4, 0, 20, st)
    rail([(x1, F['L'][1] - 1), F['L']], 4, 0, 18, br, 0.6)
    rail([(x1, S['doorBottom'] + 2), (x1, base)], 3.4, 0, 18, st)
    rail([(x1, base), (x0, base + 22)], 4, 0, 18, st)
    prism([tuple(p) for p in S['pad']] + [(x0 - 1, S['pad'][-1][1]), (x0 - 1, S['pad'][0][1])], 0, 14, mat('rubber'), 0.6)
    for y in (F['L'][1] + 2, S['doorTop']):
        cyl(x1, y, 3.6, 0, 23, br, 0.9, 24)
    g = [tuple(p) for p in W['guide']]
    rail(g, 3.4, 0, 19, st, 0.7)
    rail(g, 1.4, 18.8, 20.6, P.THEME['trim2'], 0.3)
    for i in (0, 3, 6, 9):
        cyl(*g[i], 3.4, 0, 22, br, 0.8, 24)


def stairs(T):
    W = T['TOWER']
    C_, F, M = W['stairs'], W['floor'], W['mouth']
    st, br = mat('steel'), mat('brass')
    rail([(C_['x0'], F['R'][1]), (C_['x0'], C_['wallEnd'])], 3.4, 0, 20, st)
    rail([F['R'], (C_['x0'], F['R'][1] + 1)], 4, 0, 18, br, 0.6)
    for y in (F['R'][1] + 1, C_['wallEnd']):
        cyl(C_['x0'], y, 3.6, 0, 23, br, 0.9, 24)
    for i, (a, b) in enumerate(C_['steps']):
        rail([a, b], 3.6, 0, 17, br, 0.8)
        rail([a, b], 1.6, 16.8, 18.4, P.THEME['trim2'], 0.3)
        cyl(b[0], b[1], 3, 0, 20, st, 0.8, 24)
    pts = [tuple(p) for p in M['top']][:1] + [tuple(p) for p in M['under']]
    body = pts[:1] + pts[1:]
    prism(body, 0, 20, st, 1.2)
    prism(P.inset(body, 4), 19.6, 22, P.THEME['trim'], 0.8)
    for x, y in ((505, 566), (446, 583), (506, 594)):
        screw(x, y, 22, 2.6, rot=x)
    y0, y1 = M['line']['y0'] + 10, M['line']['y1'] - 4
    x = M['line']['x']
    rail([(x, y0), (x, y1)], 5, 0, 0.4, mat('pit'), 0)
    tube([(x, y0 + 2), (x, y1 - 2)], 1.3, 2, mat('chrome'))


def grooves(T):
    D = T['DOLL']
    y0, y1 = T['LOOK']['2']['groove']
    for x in D['chains']:
        box(x - 8, y0 - 4, x + 8, y1 + 4, 0, 1, mat('brass'), 0.4)
        box(x - 5.5, y0 - 1, x + 5.5, y1 + 1, 0.8, 1.15, mat('pit'), 0)
        for y in (y0 - 1, y1 + 1):
            cyl(x, y, 9, 0, 3, mat('steelDark'), 0.7, 32)
            gear(x, y, 7, 3, 4.4, mat('brass'), 10, 0, holes=0)
    F = T['TOWER']['floor']
    K = T['TOWER']['wheel']
    cyl(K['x'], K['y'], K['tip'] + 3, 0, 0.5, mat('steelDark'), 0.2, 96)
    band(K['x'], K['y'], K['tip'], K['tip'] + 3, 0, 1.4, mat('brass'), 0.4)
    cyl(K['x'], K['y'], K['hub'], 0.4, 0.8, mat('pit'), 0, 48)
    screw(K['x'], K['y'], 0.8, 6)


def stage(T, art, lit):
    q = T['LOOK']['2']['pit']
    use('stage')
    P.floor(T, art, 2, (q['x'], q['y'], q['x'] + q['w'], q['y'] + q['h']))
    pit(T)
    cabinet(T)
    dial(T)
    P.panel(T['LOOK']['2']['panel'])
    for x, y, t in ((192, 706, '1'), (244, 718, '2'), (296, 718, '3'), (348, 706, 'F')):
        P.insert(x, y, 15, t, lit=lit)
    grooves(T)
    shaft(T)
    stairs(T)
    P.scoop(T)
    P.gauge(T, 2)
    P.vent(T, 2)
    use('fixed')
    P.fixed(T, 2)
    for o in bpy.data.collections['fixed'].objects:
        o.visible_camera = False


def wheel(T, a):
    K = T['TOWER']['wheel']
    x, y = K['x'], K['y']
    st, br, tr = mat('steel'), mat('brass'), P.THEME['trim']
    n = K['teeth']
    for i in range(n):
        b = a + i * TAU / n
        at = lambda r, d: (x + r * math.cos(b + d), y + r * math.sin(b + d))
        prism([at(K['hub'] - 4, -0.34), at(K['tip'], -0.02), at(K['tip'], 0.12), at(K['hub'] - 4, 0.34)], 2, 18, br, 1)
    cyl(x, y, K['hub'], 2, 19, st, 1.4, 96)
    band(x, y, K['hub'] - 5, K['hub'] - 1, 18.6, 21, br, 0.7)
    cyl(x, y, K['hub'] - 6, 18.8, 20, tr, 0.6, 64)
    for i in range(n):
        b = a + i * TAU / n
        rail([(x + math.cos(b) * 6, y + math.sin(b) * 6), (x + math.cos(b) * 18, y + math.sin(b) * 18)], 3, 19.8, 21.4, P.THEME['trim2'], 0.3)
    cyl(x, y, 6.5, 19, 24, br, 1, 32)
    screw(x, y, 24, 4, rot=a)


def leaf(T, i, k):
    F = T['TOWER']['floor']
    s = -1 if i else 1
    p = Vector(F['R'] if i else F['L'])
    d = Vector(F['R']) - Vector(F['L'])
    rest, ln = math.atan2(d.y, d.x), d.length / 2 - 1
    a = rest + s * (math.pi / 2 - s * rest) * k
    u = Vector((math.cos(a), math.sin(a))) * s
    n = Vector((-s * u.y, s * u.x))
    t = F['thick']
    at = lambda r, w: tuple(p + u * r + n * w)
    prism([at(0, 0), at(ln, 0), at(ln, t), at(1, t)], 1, 19, mat('steel'), 0.9)
    prism([at(3, 2), at(ln - 3, 2), at(ln - 3, t - 2), at(3, t - 2)], 18.6, 20.4, P.THEME['trim'], 0.4)
    m = 9
    for j in range(m):
        c = at(12 + j * (ln - 24) / (m - 1), t / 2)
        rivet(*c, 20.4, 1.7, mat('brass'))
    prism([at(ln - 7, -0.1), at(ln, -0.1), at(ln, t + 0.1), at(ln - 7, t + 0.1)], 1, 21, mat('brass'), 0.7)
    cyl(*at(3, t / 2), 5, 0, 23, mat('brass'), 1, 32)
    screw(*at(3, t / 2), 23, 3.4, rot=a)


def car(T, lean):
    S = T['TOWER']['shaft']
    x0, x1 = S['x0'] + 0.5, S['x1'] - 2.4
    y, h = 500, T['LOOK']['2']['car']['h']
    prism([(x0, y - lean), (x1, y), (x1, y + h), (x0, y + h)], 2, 19, mat('enemyFree', '#D88A24', 0.2, 0.32, 0.8), 1.2)
    rail([(x0, y - lean + 1.6), (x1, y + 1.6)], 3.2, 18, 21, mat('steel'), 0.6)
    for x in (x0 + 6, x1 - 6):
        screw(x, y + h - 5, 19, 2.4)
    hazard(x0 + 11, y + 8, x1 - 11, y + h - 1, 18.6, 19.6, step=7)


def rod(T):
    S = T['TOWER']['shaft']
    y0, y1 = T['LOOK']['2']['car']['rod']
    x = (S['x0'] + S['x1']) / 2
    cyl_ = lambda cx, r, m: tube([(cx, y0), (cx, y1)], r, 9, m)
    cyl_(x, 6.5, mat('chrome'))
    for k in range(20):
        y = y0 + 6 + k * 15
        box(x - 9, y, x + 9, y + 5, 3, 16, mat('brass'), 1)


def chain(T):
    m = mat('steel')
    for k in range(6):
        y = 594 + k * 6
        if k % 2:
            box(268.6, y - 3.8, 271.4, y + 3.8, 1, 4.6, m, 0.8)
        else:
            q = round_path([(270, y - 4.6), (273.6, y - 4.6), (273.6, y + 4.6), (266.4, y + 4.6), (266.4, y - 4.6), (270, y - 4.61)], 3)
            tube(q[:-1], 1.1, 2.8, m, closed=True)


def doll(T, k):
    D = T['DOLL']
    x, y, w, h = 270, 600, D['hw'], D['hh']
    red, br, iv, ink = mat('enemy'), mat('brass'), mat('ivory'), mat('ink', '#1A0D06', 0, 0.4)
    q = 1 - k
    top = 5 + 17 * q
    y0, y1 = y - h - 10 * k, y + h - 12 * k
    P.wedge(x, (y0 + y1) / 2, w, (y1 - y0) / 2, top, red)
    z = top - 0.4
    grp = empty('face')
    sl = math.atan2(top - 5, (y1 - y0) - 4)
    grp.location = (x, -((y0 + y1) / 2 + 1), (top + 5) / 2)
    grp.rotation_euler = (sl, 0, 0)
    prism(arc(0, 2, 9.4, 0, math.pi, 24) + [(-9.4, -4), (9.4, -4)], 0, 2.2, iv, 0.7, parent=grp)
    box(-13, -9, 13, -4, 0, 4.4, br, 1, grp)
    prism([(-8, -13), (8, -13), (9, -8), (-9, -8)], 0, 3.6, br, 0.8, parent=grp)
    for s in (-1, 1):
        if k < 0.99:
            lens(s * 4, 1.4, 2.5, 2, '#FF2A0A', 2.4, rim=False, parent=grp, name='dollEye')
        else:
            box(s * 4 - 2.4, 0.7, s * 4 + 2.4, 2, 2, 2.6, ink, 0, grp)
        cyl(s * 14, 5, 3, 0, 4, br, 0.6, 20, grp)
    box(-5, 6.2, 5, 7.6, 2, 2.6, ink, 0, grp)


def jobs(T):
    out = []

    def job(name, box, anchor, fn, floor=0, opaque=False, samples=64):
        out.append(dict(name=f's2_{name}', box=box, anchor=anchor, fn=fn, floor=floor, opaque=opaque, samples=samples))
    A = f'{T["OUT"]}/art2.png'
    job('stage', (0, 0, 540, 960), (0, 0), lambda: stage(T, A, False), None, True, 160)
    job('stagelit', (160, 680, 380, 750), (0, 0), lambda: stage(T, A, True), None, True, 96)
    job('fixed', (0, 0, 540, 960), (0, 0), lambda: P.fixed(T, 2), None, samples=128)
    for s in tower_set(T)['slings']:
        xs, ys = [p[0] for p in (s['a'], s['b'], s['c'])], [p[1] for p in (s['a'], s['b'], s['c'])]
        for k in (0, 1):
            job(f'sling{s["side"]}{k}', (min(xs) - 10, min(ys) - 18, max(xs) + 30, max(ys) + 22), (0, 0), lambda s=s, k=k: (P.sling(s, bool(k)), P.sling_band(s, 3.5 * k)))
    g = dict(a=tower_set(T)['gate']['a'], b=tower_set(T)['gate']['b'])
    for i in range(6):
        job(f'gate{i}', (420, 580, 540, 670), g['b'], lambda i=i: P.gate(T, -i / 5 * 0.9, g), None)
    D = T['LOFT_DIAL']
    c, big = (D['x'], D['y']), (160, 50, 390, 285)
    job('hub', big, c, lambda: hub(T), 3.4)
    for i in range(12):
        job(f'hand{i}', big, c, lambda i=i: hand(T, i * math.pi / 6), 3.4)
    K = T['TOWER']['wheel']
    for i in range(6):
        job(f'wheel{i}', (K['x'] - 56, K['y'] - 58, K['x'] + 74, K['y'] + 74), (K['x'], K['y']), lambda i=i: wheel(T, i * TAU / 36))
    F = T['TOWER']['floor']
    for s in (0, 1):
        p = F['R'] if s else F['L']
        bx = (p[0] - 186, p[1] - 30, p[0] + 30, p[1] + 196) if s else (p[0] - 20, p[1] - 14, p[0] + 206, p[1] + 200)
        for k in range(FOLDS):
            job(f'leaf{s}{k}', bx, p, lambda s=s, k=k: leaf(T, s, k / (FOLDS - 1)))
    for i, v in enumerate(LEANS):
        job(f'car{i}', (16, 480, 90, 536), (44, 500), lambda v=v: car(T, v), 0.5)
    job('rod', (18, 300, 80, 612), (44, 306), lambda: rod(T), 0.5)
    job('chain', (260, 594, 282, 618), (270, 594), lambda: chain(T), None)
    for i in range(5):
        job(f'doll{i}', (244, 560, 312, 634), (270, 600), lambda i=i: doll(T, i / 4))
    for i, r in enumerate((40, 26, 20)):
        job(f'cog{i}', (270 - r - 4, 600 - r - 12, 270 + r + 4, 600 + r + 12), (270, 600), lambda r=r: cog(r), None)
    return out
