import math
from kit import *

TAU = math.tau
THEME = {}


def palette(n):
    mat('steel', '#B4BAC2', 1, 0.24, bump=0.02, scale=0.5, stretch=(1, 0.08, 1))
    mat('steelDark', '#5B636D', 1, 0.36, bump=0.05, scale=0.4)
    mat('chrome', '#EDEFF2', 1, 0.05)
    mat('iron', '#1C2025', 0.65, 0.5, 0.15, bump=0.12, scale=0.5)
    mat('ironLite', '#2F363F', 0.75, 0.42, 0.1, bump=0.1, scale=0.5)
    mat('brass', '#CF8A3C', 1, 0.24, bump=0.02, scale=0.35)
    mat('copper', '#B9603C', 1, 0.24, bump=0.03, scale=0.3)
    mat('rubber', '#15171A', 0, 0.62)
    mat('ivory', '#EFE3C8', 0, 0.3, 0.5)
    mat('enemy', '#C5200F', 0, 0.3, 0.9)
    mat('enemyDark', '#5E0F0A', 0, 0.35, 0.6)
    mat('pit', '#050608', 0, 0.9)
    mat('screw', '#C9CED4', 1, 0.24)
    if n == 1:
        THEME.update(trim=mat('trim1', '#1F6E78', 0, 0.3, 0.9), trim2=mat('trim1b', '#E8D2A4', 0, 0.3, 0.8), pipe=mat('copper'), cap='#F09A2C', band=mat('bandO', '#E8702A', 0, 0.45, 0.2), metal=mat('brass'), deck=mat('deck1', '#20343A', 0.35, 0.42, 0.35, bump=0.14, scale=0.55))
    else:
        THEME.update(trim=mat('trim2', '#4A2A86', 0, 0.3, 0.9), trim2=mat('trim2b', '#E9A23A', 0, 0.3, 0.8), pipe=mat('brass'), band=mat('bandT', '#EFE3C8', 0, 0.45, 0.2), metal=mat('steel'), deck=mat('deck2', '#2C2142', 0.35, 0.42, 0.35, bump=0.14, scale=0.55))


def floor(T, art, n, hole=(70, 120, 470, 360)):
    m = image_mat(f'art{n}', art)
    x0, y0, x1, y1 = -20, -20, 560, 990
    wx0, wy0, wx1, wy1 = hole
    import bpy
    quads = [(x0, y0, x1, wy0), (x0, wy1, x1, y1), (x0, wy0, wx0, wy1), (wx1, wy0, x1, wy1)]
    vs, fs = [], []
    for a, b, c, d in quads:
        i = len(vs)
        vs += [(a, -b, 0), (c, -b, 0), (c, -d, 0), (a, -d, 0)]
        fs.append((i, i + 3, i + 2, i + 1))
    me = bpy.data.meshes.new('floor')
    me.from_pydata(vs, [], fs)
    uv = me.uv_layers.new()
    for lp in me.loops:
        v = me.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (v.x / 540, 1 + v.y / 960)
    return link('floor', me, m)


def window():
    M = THEME['metal']
    out = [(62, 112), (478, 112), (478, 368), (62, 368)]
    for a, b, c, d in ((60, 110, 480, 120), (60, 360, 480, 370), (60, 120, 70, 360), (470, 120, 480, 360)):
        box(a, b, c, d, -30, 1.6, mat('steelDark'), 0.7)
    for x, y in out:
        screw(x + (3 if x < 270 else -3), y + (3 if y < 200 else -3), 1.6, 3)
    for x in range(110, 440, 40):
        rivet(x, 115, 1.6, 1.6)
        rivet(x, 365, 1.6, 1.6)
    box(60, 110, 480, 370, -44, -40, mat('pit'), 0)


def scene_plate(x, y, w, h, m, z=-26):
    box(x + 0.6, y + 0.6, x + w - 0.6, y + h - 0.6, z - 4, z, m, 1.2)
    k = 9
    while k < w - 4:
        rivet(x + k, y + 6, z, 1.5)
        rivet(x + k, y + h - 6, z, 1.5)
        k += 18


def valve(x, y, r, z, m):
    ring(x, y, r, 2.4, z, m)
    for i in range(5):
        a = i / 5 * TAU + 0.3
        tube([(x, y), (x + math.cos(a) * r, y + math.sin(a) * r)], 1.7, z, m)
    cyl(x, y, 5, z - 3, z + 4, mat('steel'), 1)


def flange(x, y, r, z, vertical):
    a, b = r + 4, 3
    if vertical:
        box(x - a, y - b, x + a, y + b, z - r * 0.7, z + r * 0.9, mat('brass'), 1)
    else:
        box(x - b, y - a, x + b, y + a, z - r * 0.7, z + r * 0.9, mat('brass'), 1)


def drum_face(n, i, ox=70, oy=120):
    A, B = mat('ironLite'), mat('iron')
    cp = mat('copperDark', '#3E2A24', 0.6, 0.5, bump=0.08, scale=0.4) if n == 1 else mat('moss', '#1D3A2D', 0.5, 0.4, bump=0.08, scale=0.4)
    X = lambda v: ox + v
    Y = lambda v: oy + v
    if n == 2:
        for a in range(4):
            for b in range(2):
                scene_plate(X(a * 100), Y(b * 120), 100, 120, A if (a + b) % 2 else cp)
        spec = [[(120, 130, 92, 28), (262, 70, 52, 16), (330, 160, 62, 20), (36, 50, 38, 12)], [(200, 120, 108, 32), (66, 66, 48, 14), (334, 66, 48, 14), (66, 186, 44, 14), (334, 186, 44, 14)], [(90, 90, 74, 22), (210, 160, 74, 22), (320, 80, 66, 20), (360, 200, 38, 12), (30, 200, 38, 12)], [(200, 120, 112, 34), (52, 120, 46, 14), (348, 120, 46, 14)]][i]
        for k, (x, y, r, t) in enumerate(spec):
            gear(X(x), Y(y), r, -22 + (k % 2) * 6, -17 + (k % 2) * 6, [mat('brassDark', '#8A6A34', 1, 0.36, bump=0.05), mat('steelDark')][k % 2], t, k * 0.1, holes=6)
            band(X(x), Y(y), r * 0.6, r * 0.66, -18 + (k % 2) * 6, -15 + (k % 2) * 6, mat('steelDark'))
        if i == 3:
            cyl(X(200), Y(120), 64, -14, -9, mat('dial', '#B8AE94', 0, 0.4, 0.4), 1.5)
            for k in range(12):
                a = k / 12 * TAU
                tube([(X(200) + math.cos(a) * 50, Y(120) + math.sin(a) * 50), (X(200) + math.cos(a) * 59, Y(120) + math.sin(a) * 59)], 1.4, -8.6, mat('iron'))
        return
    if i == 0:
        for x in (0, 316):
            for y in (0, 120):
                scene_plate(X(x), Y(y), 84, 120, cp)
        scene_plate(X(84), Y(0), 232, 240, B)
        for s in (0, 1):
            x = 104 + s * 98
            scene_plate(X(x), Y(22), 94, 198, A, -20)
            for p in ([(x + 14, 36), (x + 80, 206)], [(x + 80, 36), (x + 14, 206)]):
                strip([(X(a), Y(b)) for a, b in p], 7, -20, -15, mat('steelDark'))
            for y in (52, 120, 188):
                hx = 296 if s else 92
                box(X(hx), Y(y - 8), X(hx + 14), Y(y + 8), -20, -12, mat('brass'), 1.4)
        valve(X(200), Y(128), 27, -8, mat('brass'))
        for x in (42, 358):
            tube([(X(x), Y(0)), (X(x), Y(240))], 7.5, -16, mat('copper'))
            for y in (44, 196):
                flange(X(x), Y(y), 8, -16, True)
        box(X(150), Y(197), X(250), Y(215), -18, -13, mat('brass'), 1.2)
        text(X(200), Y(206), -13, 'BOILER HOUSE', 11, mat('iron'), 0.3)
    elif i == 1:
        for a in range(4):
            for b in range(2):
                scene_plate(X(a * 100), Y(b * 120), 100, 120, A if (a + b) % 2 else cp)
        for pts, r, m, z in (([(0, 28), (150, 28), (150, 96), (400, 96)], 9, 'copper', -15), ([(28, 240), (28, 74), (112, 74), (112, 240)], 6.5, 'brass', -18), ([(400, 34), (246, 34), (246, 240)], 6.5, 'brass', -19), ([(180, 240), (180, 156), (372, 156), (372, 240)], 9, 'copper', -14)):
            tube([(X(a), Y(b)) for a, b in pts], r, z, mat(m), 22)
        for x, y, r, v in ((60, 28, 9, 0), (150, 62, 9, 1), (300, 96, 9, 0), (28, 150, 6.5, 1), (112, 200, 6.5, 1), (246, 76, 6.5, 1), (330, 34, 6.5, 0), (276, 156, 9, 0), (372, 205, 9, 1), (180, 205, 9, 1)):
            flange(X(x), Y(y), r, -16, v)
        valve(X(206), Y(96), 17, -3, mat('steelDark'))
        valve(X(70), Y(74), 13, -6, mat('steelDark'))
    else:
        hot = i == 3
        for x in (0, 324):
            for y in (0, 118):
                scene_plate(X(x), Y(y), 76, 122, cp)
        scene_plate(X(76), Y(0), 124, 240, A)
        scene_plate(X(200), Y(0), 124, 240, A)
        for x, y in ((12, 26), (12, 138), (336, 26), (336, 138)):
            for a, b, c, d in ((x - 6, y - 6, x + 58, y), (x - 6, y + 70, x + 58, y + 76), (x - 6, y, x, y + 70), (x + 52, y, x + 58, y + 70)):
                box(X(a), Y(b), X(c), Y(d), -26, -16, mat('brass'), 1)
            box(X(x), Y(y), X(x + 52), Y(y + 70), -26, -25, mat('coalHot' if hot else 'coal', '#200804', 0, 0.8, 0, '#FF8412', 0.3 if hot else 0.09), 0)
            if hot:
                for k in (1, 2, 3):
                    tube([(X(x + 13 * k), Y(y)), (X(x + 13 * k), Y(y + 70))], 1.8, -18, B)
            else:
                for k in range(7):
                    box(X(x), Y(y + 3 + k * 10), X(x + 52), Y(y + 9 + k * 10), -22, -19, B, 0.8)
        box(X(145), Y(215), X(255), Y(233), -24, -19, mat('brass'), 1.2)
        text(X(200), Y(224), -19, 'FULL FIRE' if hot else 'FURNACE PIT', 11, mat('iron'), 0.3)


def cabinet(T, n):
    D = THEME['deck']
    S = mat('steel')
    A = T['ARCH']
    wl, wr = T['WALL_L'], T['WALL_R']
    for s in (0, 1):
        X = (lambda x: 540 - x) if s else (lambda x: x)
        q = [(-16, -16), (270, -16)] + arc(270, A['cy'], A['r'] + 3, -math.pi / 2, -math.pi, 60) + [(wl - 3, 300 if s else 790), (-16, 300 if s else 790)]
        prism([(X(x), y) for x, y in q], 0, 24, D, 2)
        tube([(X(8), 300 if s else 790), (X(8), 70), (X(70), 8), (X(210), 8)], 4.6, 28, THEME['pipe'], 46)
        tube([(X(30), 170), (X(30), 92), (X(92), 30), (X(150), 30)], 3, 27, mat('brass'), 40)
        for x, y, v in ((8, 240, 1), (8, 120, 1), (150, 8, 0)):
            flange(X(x), y, 5, 28, v)
        gear(X(46), 46, 17, 24, 28, mat('brass'), 14, 0.1 + s * 0.12)
        screw(X(18), 18, 24, 5)
    for y in range(330, 780, 90):
        flange(8, y, 5, 28, True)
        screw(8, y + 45, 32, 0.01)
    prism(ring_pts(270, A['cy'], A['r'], A['r'] + 3, math.pi, TAU, 120), 0, 20, S, 0.7)
    strip([(wl, 268), (wl, 790)], 3, 0, 20, S, 1, 0.7)
    for k in range(13):
        a = math.pi + 0.14 + k * (math.pi - 0.28) / 12
        screw(270 + math.cos(a) * (A['r'] + 9.5), A['cy'] + math.sin(a) * (A['r'] + 9.5), 24, 2.6, rot=k)
    band(270, 81, 0.01, 0.02, 0, 0.1, S)
    panel(0)
    ro = math.atan2(T['RO1']['y'] - A['cy'], T['RO1']['x'] - A['cx'])
    u, v = math.cos(ro), math.sin(ro)
    strip([(270 + u * 208, 268 + v * 208), (270 + u * 240, 268 + v * 240)], 6, 0, 0.4, mat('pit'), 1, 0)
    tube([(270 + u * 210 - v * 3, 268 + v * 210 + u * 3), (270 + u * 238 - v * 3, 268 + v * 238 + u * 3)], 1.3, 2, mat('chrome'))


def panel(dy):
    box(156, 66 + dy, 384, 95 + dy, 0, 2.2, mat('brass'), 0.8)
    box(162, 71 + dy, 378, 90 + dy, 2.1, 2.5, mat('pit'), 0)
    for i in range(10):
        box(172 + i * 20, 75 + dy, 188 + i * 20, 85 + dy, 2.4, 3.2, mat('ledOff', '#3A0A08', 0, 0.25, 0.6), 0.5)
    box(128, 65 + dy, 153, 97 + dy, 0, 2.2, mat('brass'), 0.8)
    box(131, 68 + dy, 150, 94 + dy, 2.1, 2.5, mat('pit'), 0)
    for x, y in ((160, 69), (380, 69), (160, 92), (380, 92)):
        rivet(x, y + dy, 2.2, 1.6)


def insert(x, y, r, t, col='#F07A10', power=0.03, lit=False):
    m = mat(f'ins{col}{lit}', col, 0, 0.16, 1, col, 1.0 if lit else power)
    band(x, y, r, r + 2.6, 0, 1, mat('brass'), 0.3)
    cyl(x, y, r, 0, 0.6, m, 0.3)
    for i in range(10):
        a = i / 10 * TAU
        tube([(x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62), (x + math.cos(a) * r * 0.95, y + math.sin(a) * r * 0.95)], 0.55, 0.6, m)
    if t:
        text(x, y, 0.8, t, r * 1.05, mat('ink', '#1A0D06', 0, 0.4), 0.15)


def bumper_base(b, i):
    x, y = b['x'], b['y']
    cyl(x, y, 27, 0, 2.4, mat('steelDark'), 1)
    for k in range(3):
        a = k / 3 * TAU + 0.5
        screw(x + math.cos(a) * 23.5, y + math.sin(a) * 23.5, 2.4, 2)
    lathe(x, y, [(25.5, 4), (25.5, 5.4), (17, 9), (16, 9), (16, 4)], mat('ivory'))
    cyl(x, y, 16, 2, 20, THEME['trim'], 1)
    ring(x, y, 24, 1.9, 13, mat('chrome'))
    for k in (0.9, 0.9 + math.pi):
        cyl(x + math.cos(k) * 24, y + math.sin(k) * 24, 2.2, 0, 18, mat('chrome'), 0.8, 20)


def bumper_cap(b, lit=False, dz=0, parent=None):
    x, y = b['x'], b['y']
    z = 22 - dz
    c = THEME['cap']
    m = mat(f'cap{c}{lit}', c, 0, 0.16, 1, c, 0.7 if lit else 0.05)
    lathe(x, y, [(0, z), (25, z), (26, z + 1), (26, z + 3.4), (24.6, z + 5), (19, z + 7), (17, z + 7.4), (0, z + 7.4)], m, 72, parent=parent)
    n = 12
    pts = []
    for k in range(n * 2):
        a = k / (n * 2) * TAU
        r = 21.5 if k % 2 else 15.5
        pts.append((x + math.cos(a) * r, y + math.sin(a) * r))
    prism(pts, z + 6.2, z + 8.2, THEME['trim'], 0.4, parent=parent)
    cyl(x, y, 12, z + 7, z + 9.6, THEME['trim2'], 0.8, parent=parent)
    gear(x, y, 9.5, z + 9.4, z + 11, mat('brass'), 10, 0.1, holes=0, parent=parent)
    screw(x, y, z + 11.4, 2.6, parent=parent)
    for k in (0.9, 0.9 + math.pi):
        screw(x + math.cos(k) * 22.6, y + math.sin(k) * 22.6, z + 5.6, 1.8, parent=parent)


def inset(tri, d):
    cx = sum(p[0] for p in tri) / 3
    cy = sum(p[1] for p in tri) / 3
    n = len(tri)
    lines = []
    for i in range(n):
        a, b = Vector(tri[i]), Vector(tri[(i + 1) % n])
        t = (b - a).normalized()
        nn = Vector((-t.y, t.x))
        if nn.dot(Vector((cx, cy)) - a) < 0:
            nn = -nn
        lines.append((a + nn * d, t))
    out = []
    for i in range(n):
        (p, t), (q, u) = lines[i - 1], lines[i]
        den = t.x * u.y - t.y * u.x
        k = ((q.x - p.x) * u.y - (q.y - p.y) * u.x) / den
        out.append(tuple(p + t * k))
    return out


def sling_band(s, kick=0):
    tri = [s['a'], s['b'], s['c']]
    p = inset(tri, 2.4)
    q = round_path([((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2), p[1], p[2], ((p[2][0] + p[0][0]) / 2, (p[2][1] + p[0][1]) / 2), p[0], ((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2)], 7)
    if kick:
        a, c = Vector(p[0]), Vector(p[2])
        t = (c - a)
        nn = Vector((t.y, -t.x)).normalized()
        cen = Vector((sum(v[0] for v in p) / 3, sum(v[1] for v in p) / 3))
        if nn.dot(cen - a) > 0:
            nn = -nn
        q = [((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2)] + round_path([((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2), p[1], p[2]], 7)[1:]
        for i in range(1, 16):
            k = i / 16
            v = c + (a - c) * k + nn * math.sin(k * math.pi) * kick
            q.append((v.x, v.y))
        q.append(p[0])
    tube(q[:-1], 2.4, 9, THEME['band'], closed=True)


def sling(s, lit=False):
    tri = [s['a'], s['b'], s['c']]
    posts = inset(tri, 7.6)
    for x, y in posts:
        lathe(x, y, [(5, 0), (5, 2), (3.6, 4), (4.4, 6), (4.4, 12), (3.6, 14), (5, 16), (5, 18)], mat('ivory'), 28)
    top = round_path([((tri[0][0] + tri[1][0]) / 2, (tri[0][1] + tri[1][1]) / 2)] + [tuple(v) for v in (inset(tri, 0.8)[1], inset(tri, 0.8)[2], inset(tri, 0.8)[0])] + [((tri[0][0] + tri[1][0]) / 2, (tri[0][1] + tri[1][1]) / 2 - 0.01)], 9)
    k = 1 if s['side'] == 'L' else -1
    top[0] = (top[0][0] + 0.8 * k, top[0][1])
    prism(top[:-1], 19, 21, THEME['trim'], 0.6)
    prism(inset(tri, 7), 21, 21.5, THEME['trim2'], 0.3)
    prism(inset(tri, 10.5), 21.5, 22, THEME['trim'], 0.3)
    for i, (x, y) in enumerate(posts):
        screw(x, y, 21.6, 3.4, rot=i)
    cx = sum(p[0] for p in posts) / 3
    cy = sum(p[1] for p in posts) / 3
    lens(cx - 1 * k, cy - 5, 5, 22, '#FF9A20', 1.6 if lit else 0.2, name=f'slingLens{lit}')


def scoop(T):
    x, y = T['SCOOP']['x'], T['SCOOP']['y']
    prism(round_path([(x, y - 27), (x + 23, y - 27), (x + 23, y + 19), (x - 23, y + 19), (x - 23, y - 27), (x, y - 27.01)], 8)[:-1], 0, 1, mat('steelDark'), 0.4)
    cyl(x, y, 14.5, 0.9, 1.2, mat('pit'), 0)
    ring(x, y, 15.5, 1.6, 1.6, mat('brass'))
    prism(ring_pts(x, y, 17.6, 22, math.pi * 1.08, math.pi * 1.92, 40), 0.8, 5, mat('brass'), 0.8)
    for dx, dy in ((-18, 14), (18, 14)):
        screw(x + dx, y + dy, 1, 2.4)
    lens(x + 32, y - 12, 4, 0.8, '#1C7A3A', 0.15, name='scoopLamp')


def gauge(T, n=1):
    at = T['LOOK'][str(n)]['gauge']
    x, y = at['x'], at['y']
    band(x, y, 20, 26, 0, 3.4, mat('brass'), 1.2)
    cyl(x, y, 20.5, 0, 1, mat('dialFace', '#F0E7CF', 0, 0.35, 0.8), 0)
    for i in range(17):
        a = -math.pi / 2 + math.radians(-120 + i * 15)
        r0 = 14 if i % 2 == 0 else 16
        tube([(x + math.cos(a) * r0, y + math.sin(a) * r0), (x + math.cos(a) * 18.4, y + math.sin(a) * 18.4)], 0.6 if i % 2 == 0 else 0.35, 1.1, mat('ink', '#1A0D06', 0, 0.4))
    prism(ring_pts(x, y, 14.4, 18, -math.pi / 2 + math.radians(98), -math.pi / 2 + math.radians(120), 10), 1, 1.3, mat('enemy'), 0)
    for i in range(6):
        a = i / 6 * TAU
        rivet(x + math.cos(a) * 23, y + math.sin(a) * 23, 3.2, 1.1)


def vent(T, n=1):
    at = T['LOOK'][str(n)]['vent']
    x, y = at['x'], at['y']
    box(x - 20, y - 10, x + 20, y + 10, 0, 1.6, mat('brass'), 0.7)
    box(x - 15, y - 5, x + 15, y + 5, 1.5, 1.8, mat('pit'), 0)
    for s in (-1, 1):
        for t in (-1, 1):
            rivet(x + s * 17, y + t * 7, 1.6, 1.3)


def fixed(T, n=1):
    top = T['LOOK'][str(n)]['laneTop']
    B = mat('fixDeck', '#23262B', 0.5, 0.42, 0.3, bump=0.12, scale=0.55)
    S = mat('steel')
    br = mat('brass')
    L = T['LANE']
    F = T['FLIPPER']
    box(L['inner'] + 1, top - 8, L['outer'], L['floor'], 0, 0.5, mat('laneFloor', '#2E343B', 0.8, 0.34, 0.2, bump=0.05, scale=0.4, stretch=(1, 0.05, 1)), 0)
    strip([(L['inner'] - 1.2, top), (L['inner'] - 1.2, 960)], 2.4, 0, 20, S, -1, 0.8)
    cyl(L['inner'], top, 2.2, 0, 21, br, 0.6, 24)
    box(518, top, 556, 990, 0, 24, B, 2)
    strip([(521, top - (32 if n == 1 else 0)), (521, 990)], 3, 0, 20.5, S, 1, 0.7)
    tube([(532, top - 10), (532, 990)], 4.6, 28, mat('copper'))
    for y in range(int(top) + 20, 960, 90):
        flange(532, y, 5, 28, True)
    R = T['RAILS']
    A = T['APRON']
    for side in ('L', 'R'):
        r0, r1 = R[side]
        a0, a1 = A[side]
        s = 1 if side == 'L' else -1
        xo = -16 if side == 'L' else 491.6
        x_in = r0[0] if side == 'L' else 491.6
        strip([r0, r1], 3.2, 0, 17, S, s, 0.8)
        n = Vector((-(r1[1] - r0[1]), r1[0] - r0[0])).normalized() * s
        q0 = (r0[0] + n.x * 4 if side == 'R' else r0[0], r0[1] + n.y * 3.4)
        q1 = (r1[0] + n.x * 3.4, r1[1] + n.y * 3.4)
        poly = [(x_in, q0[1]), q1, (q1[0] - s * 1, a0[1] + 6), (a1[0] - s * 3, 990), (xo, 990)]
        if side == 'L':
            poly += [(-16, 790), (22, 790)]
        prism(poly, 0, 22, B, 2)
        strip([a0, a1], 3, 0, 20, S, s, 0.8)
        x0, x1 = (32, 152) if side == 'L' else (366, 478)
        prism(round_path([((x0 + x1) / 2, 897), (x1, 897), (x1, 939), (x0, 939), (x0, 897), ((x0 + x1) / 2, 896.99)], 8)[:-1], 22, 23.6, br, 0.7)
        cx = (x0 + x1) / 2
        ink = mat('ink', '#1A0D06', 0, 0.4)
        text(cx, 911, 23.6, 'PINBALL' if side == 'L' else 'SHOOTER', 17, ink, 0.3)
        text(cx, 928, 23.6, 'IRON WORKS  EST. 1895', 7.6, ink, 0.2)
        for x in (x0 + 7, x1 - 7):
            for y in (904, 932):
                screw(x, y, 23.6, 2.4, rot=x)
        for x, y in (((30, 832), (30, 880), (120, 872)) if side == 'L' else ((480, 832), (480, 880), (414, 872))):
            screw(x, y, 22, 4, rot=y)
    tube([(8, 790), (8, 990)], 4.6, 28, mat('copper'))
    flange(8, 830, 5, 28, True)
    flange(8, 925, 5, 28, True)
    prism([(190, 920), (350, 920), (350, 990), (190, 990)], 0, 0.3, mat('pit'), 0)
    strip([(200, 921), (340, 921)], 4, 0, 1.4, br, -1, 0.5)
    box(495, 930, 517, 936, 0, 10, mat('steelDark'), 1)


def plunger(T, pull=0):
    x = T['LANE']['x']
    y = T['PLUNGER']['rest'] + 9 + pull * T['PLUNGER']['stroke']
    n = 9
    pts = []
    for i in range(n * 16 + 1):
        t = i / (n * 16)
        a = t * n * TAU
        pts.append((x + math.sin(a) * 7, y + 6 + (962 - y - 6) * t, 9 + math.cos(a) * 7))
    box(x - 2.4, y + 4, x + 2.4, 990, 6.6, 11.4, mat('brass'), 1)
    tube(pts, 1.25, 9, mat('steel'))
    box(x - 6.5, y, x + 6.5, y + 6.5, 2, 16, mat('steelDark'), 1.6)
    box(x - 5, y - 0.1, x + 5, y + 2, 3.4, 14.6, mat('rubber'), 0.6)


def gate(T, ang=0, g=None):
    g = g or T['GATE']
    b = g['b']
    ln = 25 if g is T['GATE'] else math.dist(g['a'], b) - 1
    a0 = math.atan2(g['a'][1] - b[1], g['a'][0] - b[0]) - ang
    p = (b[0] + math.cos(a0) * ln, b[1] + math.sin(a0) * ln)
    tube([b, p], 1.5, 12, mat('chrome'))
    strip([(b[0] + math.cos(a0) * 6, b[1] + math.sin(a0) * 6), p], 2.4, 6, 14, mat('brass'), 1, 0.5)
    cyl(b[0], b[1], 3.6, 0, 18, mat('brass'), 0.8, 24)


def capsule(px, py, a, ln, r0, r1, n=20):
    d = math.asin((r0 - r1) / ln)
    pts = [(px + math.cos(a + t) * r0, py + math.sin(a + t) * r0) for t in [math.pi / 2 - d + (math.pi + 2 * d) * i / n for i in range(n + 1)]]
    tx, ty = px + math.cos(a) * ln, py + math.sin(a) * ln
    pts += [(tx + math.cos(a + t) * r1, ty + math.sin(a + t) * r1) for t in [-math.pi / 2 - d + (math.pi - 2 * d) * i / n + 2 * d for i in range(n + 1)]]
    return pts


def flipper(T, side, a):
    F = T['FLIPPER']
    p = F[side]
    ang = a if side == 'L' else math.pi - a
    prism(capsule(p['x'], p['y'], ang, F['len'], F['rp'], F['rt']), 3, 16, mat('bandO', '#E8702A', 0, 0.45, 0.2), 2.2)
    prism(capsule(p['x'], p['y'], ang, F['len'], F['rp'] - 2.4, F['rt'] - 2), 5, 19, mat('ivory'), 1.4)
    prism(capsule(p['x'] + math.cos(ang) * 14, p['y'] + math.sin(ang) * 14, ang, F['len'] - 24, 4.4, 2.2), 19, 19.7, mat('trimF', '#1F6E78', 0, 0.3, 0.9), 0.3)
    cyl(p['x'], p['y'], 7.4, 19, 22, mat('brass'), 1)
    screw(p['x'], p['y'], 22, 4, rot=ang)


def ball(x, y):
    import bpy
    me = bpy.data.meshes.new('ball')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=9)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    o = link('ball', me, mat('ballSteel', '#FFFFFF', 0.82, 0.1, 0.6, '#FFFFFF', 0.06))
    o.location = (x, -y, 9)
    return o


def wedge(x, y, hw, hh, h, m, dz=0, bevel=1.4, parent=None):
    bm = bmesh.new()
    z0 = -30
    prof = [(hh, z0), (hh, 5 + dz), (-hh + 4, h + dz), (-hh, h + dz), (-hh, z0)]
    v = [[bm.verts.new((x + s * hw, -(y + a), b)) for a, b in prof] for s in (-1, 1)]
    n = len(prof)
    bm.faces.new(v[0])
    bm.faces.new(v[1])
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([v[0][i], v[0][j], v[1][j], v[1][i]])
    return finish(bm, 'wedge', m, bevel, parent=parent)


def slot(x, y, hw, hh):
    box(x - hw - 4, y - hh - 4, x + hw + 4, y + hh + 4, -1, 0.8, mat('steelDark'), 0.6)
    box(x - hw - 1, y - hh - 1, x + hw + 1, y + hh + 1, 0.7, 1.0, mat('pit'), 0)


def on_slope(o, y, hh, h, dz):
    s = math.atan2(h - 5, 2 * hh - 4)
    o.rotation_euler = (s, 0, 0)


def target(x, y, hw, hh, dz=0, lit=True, tall=22):
    wedge(x, y, hw, hh, tall, mat('enemy'), dz)
    a0, a1 = 5 + dz, tall + dz
    ym, zm = y + 2, (a0 + a1) / 2
    r = hh * 0.62
    sl = math.atan2(a1 - a0, 2 * hh - 4)
    grp = empty('tgt')
    grp.location = (x, -ym, zm + 0.2)
    grp.rotation_euler = (sl, 0, 0)
    lens(0, 0, r + 1.4, 0.4, '#FF2A0A', 2.2 if lit else 0.1, parent=grp, name=f'tl{lit}')
    for s in (-1, 1):
        for k in (0, 1):
            prism([(s * (r + 7 + k * 6), -4.6), (s * (r + 10 + k * 6), -4.6), (s * (r + 7.5 + k * 6 - 1), 4.6), (s * (r + 4.5 + k * 6 - 1), 4.6)], 0, 0.7, mat('ivory'), 0.2, parent=grp)


def piston(p, hw, dz=0, hp=3, fire=0, gears=True):
    x, y = p['x'], p['y']
    h = hw
    z0 = -40
    zt = 24 + dz
    box(x - h, y - h, x + h, y + h, z0, zt - 6, mat('iron'), 2.2)
    box(x - h + 2.5, y - h + 2.5, x + h - 2.5, y + h - 2.5, zt - 8, zt, mat('enemy'), 2.4)
    box(x - h + 6, y - h + 6, x + h - 6, y - h + 27, zt - 1, zt + 0.8, mat('iron'), 0.6)
    if gears:
        gear(x - 9, y - 9, 10, zt + 0.8, zt + 3.4, mat('brass'), 12, 0.0, holes=4)
        gear(x + 9.6, y - 9, 10, zt + 0.8, zt + 3.4, mat('brass'), 12, TAU / 24, holes=4)
    ln = 14 + fire
    grp = empty('gun')
    grp.location = (x, -(y + h - 12), zt - 5)
    grp.rotation_euler = (math.pi / 2, 0, 0)
    lathe(0, 0, [(0, 0), (9, 0), (9, 8), (7, 9), (6.4, 9), (6.4, ln + 3), (8, ln + 3.5), (8, ln + 8), (4.4, ln + 8), (4.4, ln + 2), (0, ln + 2)], mat('steel'), 40, parent=grp)
    for i in range(3):
        lens(x - 14 + i * 14, y + 10, 3.8, zt, '#FF2A0A', 2.4 if i < hp else 0.03, name=f'php{i < hp}')
    for s in (-1, 1):
        for t in (-1, 1):
            screw(x + s * (h - 6), y + t * (h - 5.5), zt, 2.2, rot=s + t)


def turntable(T):
    t = T['TABLE']
    x, y, r = t['x'], t['y'], t['r']
    gear(x, y, r, 0.6, 2.4, mat('brass'), 60, 0, holes=0, bevel=0.3)
    cyl(x, y, r - 10, 2, 3.4, mat('ttPlate', '#59626D', 1, 0.38, bump=0.06, scale=0.4), 0.8, 128)
    for k in range(66, int(r) - 12, 7):
        ring(x, y, k, 0.35, 3.4, mat('steelDark'))
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        strip([(x + math.cos(a) * 66, y + math.sin(a) * 66), (x + math.cos(a) * (r - 12), y + math.sin(a) * (r - 12))], 3, 3.3, 3.8, mat('iron'), 1, 0)
        b = i * math.pi / 2 + math.pi / 2
        px, py = x + math.cos(b) * t['ring'], y + math.sin(b) * t['ring']
        cyl(px, py, 24, 3.3, 3.7, mat('steelDark'), 0.3)
        ring(px, py, 24, 0.7, 3.8, mat('brass'))
    for i in range(16):
        a = i / 16 * TAU + 0.2
        screw(x + math.cos(a) * (r - 15), y + math.sin(a) * (r - 15), 3.4, 2, rot=a)


def hatch(T, open_=0):
    b = T['BOSS']
    x, y = b['x'], b['y']
    if open_:
        cyl(x, y, 62, 3.4, 3.8, mat('pit'), 0)
    else:
        for s in (0, 1):
            a = math.pi / 2 + s * math.pi
            prism(arc(x + (1 if s else -1) * 0.8, y, 60, a, a + math.pi, 48), 3.4, 4.6, mat('ironLite'), 0.6)
            for k in range(-2, 3):
                rivet(x + (1 if s else -1) * (50 - abs(k) * 6), y + k * 20, 4.6, 2)
    band(x, y, 60, 65, 3.4, 5, mat('brass'), 0.5)


def wheel(x, y, r):
    grp = empty('wheel')
    grp.location = (x, -y, 7)
    grp.rotation_euler = (0, math.pi / 2, 0)
    cyl(0, 0, r, -6, 6, mat('rubber'), 1.6, 40, grp)
    cyl(0, 0, r * 0.6, -7, 7, mat('brass'), 1, 24, grp)


def boss_body(T, phase, cover=None, gears=True):
    x = T['BOSS']['x']
    front = {1: 290, 2: 240, 3: 225}[phase]
    zt = 27
    E_, I, br = mat('enemy'), mat('iron'), mat('brass')
    if phase == 1:
        for s in (-1, 1):
            wheel(x + s * 66, 266, 13)
    roof = [(x, 150), (x + 70, 182), (x + 70, front), (x - 70, front), (x - 70, 182)]
    prism(roof, 1, zt - 6, I, 2.4)
    ins = [(x, 155), (x + 66, 185), (x + 66, front - 4), (x - 66, front - 4), (x - 66, 185)]
    prism(ins, zt - 9, zt, E_, 3)
    tube([(x - 63, 187), (x, 158.5), (x + 63, 187)], 2, zt + 0.6, br, 6)
    for s in (-1, 1):
        lathe(x + s * 48, 184, [(8, zt - 4), (8, zt + 10), (10, zt + 11), (10, zt + 14), (6, zt + 14), (6, zt + 2)], br, 40)
        cyl(x + s * 48, 184, 6.2, zt + 1, zt + 3, mat('pit'), 0)
        for yy in range(204, front - 8, 14):
            rivet(x + s * 61, yy, zt, 1.8)
    ey = 194
    prism([(x - 36, ey - 11), (x + 36, ey - 11), (x + 31, ey + 12), (x - 31, ey + 12)], zt - 0.5, zt + 3, br, 1)
    prism([(x - 32, ey - 8), (x + 32, ey - 8), (x + 28, ey + 9), (x - 28, ey + 9)], zt + 2.9, zt + 3.2, mat('pit'), 0)
    if phase == 1:
        for s in (-1, 1) if gears else ():
            gear(x + s * 48, 222, 12, zt, zt + 3, br, 14, 0.1 * s, holes=5)
        box(x - 34, 212, x + 34, 236, zt - 0.5, zt + 1.4, br, 0.8)
        box(x - 31, 215, x + 31, 233, zt + 1.3, zt + 1.6, mat('fire', '#401004', 0, 0.6, 0, '#FF4A08', 1.6), 0)
        for i in range(8):
            tube([(x - 28 + i * 8, 215), (x - 28 + i * 8, 233)], 1.6, zt + 2.4, I)
        hazard(x - 62, 246, x + 62, 258, zt - 1, zt + 1.2)
        for s in (-1, 1):
            lens(x + s * 54, 274, 6, zt, '#FF9A20', 1.1, name='bossLamp')
        text(x, 274, zt, 'FORK', 15, mat('ivory'), 0.7)
        box(x - 60, front - 3, x + 60, front + 2, 4, 15, mat('steelDark'), 1.2)
    else:
        for s in (-1, 1):
            if gears:
                gear(x + s * 52, 210, 10, zt, zt + 3, br, 12, 0.1 * s, holes=0)
            box(x + s * 60 - 5, 152, x + s * 60 + 5, 180, 6, zt + 6, mat('steel'), 1.4)
    if phase == 2:
        w = T['COVER_HW']
        box(x - w - 5, 214, x + w + 5, 262, 1, 17, I, 2)
        box(x - w, 236, x + w, 260.4, 6, 17.4, mat('coreHot', '#5A1404', 0, 0.4, 0, '#FF4208', 2.0), 1)
        for i in range(5):
            tube([(x - w + (i + 0.5) * w * 2 / 5, 236), (x - w + (i + 0.5) * w * 2 / 5, 260)], 1.4, 17.8, mat('steelDark'))
        if cover == 'open':
            box(x - w, 214, x + w, 230, 17, 21, mat('steel'), 1.4)
        elif cover == 'shut':
            box(x - w, 234, x + w, 261, 15, 21, mat('steel'), 1.8)
            hazard(x - w + 5, 242, x + w - 5, 253, 21, 21.6)
            for s in (-1, 1):
                screw(x + s * (w - 6), 238, 21, 2.2)
    if phase == 3:
        r = T['CORE_R']
        y = T['BOSS']['y']
        cyl(x, y, r, 1, 14, I, 2)
        band(x, y, r - 6, r, 12, 18, br, 1.2)
        lathe(x, y, [(r - 6, 13), (r - 9, 18), (r - 16, 21), (0, 23)], mat('coreHot3', '#7A1C06', 0, 0.2, 1, '#FF4208', 1.8, glow=True), 64)


def vane(T, a):
    x, y, r = T['BOSS']['x'], T['BOSS']['y'], T['CORE_R']
    h = T['VANE_HALF']
    for s in (a, -a):
        m = math.pi / 2 - s
        prism(ring_pts(x, y, r - 8, r + 3, m - h, m + h, 14), 4, 21, mat('steel'), 1.2)


def fork(T, fx):
    x = T['BOSS']['x']
    ax = max(x - 54, min(x + 54, fx))
    S = mat('steel')
    prism([(ax - 7, 262), (ax + 7, 262), (fx + 7, 292), (fx - 7, 292)], 8, 14, S, 1.4)
    prism([(fx - 12, 288), (fx + 12, 288), (fx + 12, 304), (fx + 6, 312), (fx - 6, 312), (fx - 12, 304)], 2, 15, mat('enemy'), 1.8)
    lens(fx, 299, 6, 15, '#FF2A0A', 2.4, name='forkLens')


def shutter_wall():
    I = mat('doorIron', '#39424C', 0.8, 0.42, 0.15, bump=0.1, scale=0.4)
    D = mat('iron')
    for s in (0, 1):
        x0 = s * 270
        box(x0 + 0.5, -10, x0 + 269.5, 940, -6, 0, D, 1.5)
        for k in range(12):
            a = x0 + 10 + k * 21
            box(a, 14, a + 15, 930, -1, 5, I, 3)
        for y in (6, 150, 420, 640, 790, 894):
            box(x0 + 3, y, x0 + 267, y + 18, 3, 9, mat('steelDark'), 1.6)
            for k in range(9):
                screw(x0 + 14 + k * 30, y + 9, 9, 3, rot=k + y)
        hazard(x0 + 3, 178, x0 + 267, 206, 3, 8, step=30)
        hazard(x0 + 3, 600, x0 + 267, 628, 3, 8, step=30)
    box(34, 236, 506, 404, 4, 11, mat('brass'), 2.4)
    box(42, 244, 498, 396, 10.8, 11.6, mat('doorPlate', '#14181C', 0.3, 0.45, 0.4, bump=0.08, scale=0.6), 1)
    for x in (48, 260, 280, 492):
        for y in (250, 390):
            screw(x, y, 11.6, 3.4, rot=x + y)
    text(150, 292, 11.6, 'STAGE', 58, mat('ivory'), 2)
    text(270, 358, 11.6, 'C L E A R', 46, mat('yellow', '#E9A81C', 0, 0.35, 0.6), 2)


def digit(x, y, d):
    text(x, y, 11.6, str(d), 58, mat('enemy'), 2)


def hatch_half(T, s):
    x, y = T['BOSS']['x'], T['BOSS']['y']
    a = math.pi / 2 + s * math.pi
    prism(arc(x + (1 if s else -1) * 0.8, y, 60, a, a + math.pi, 48), 3.4, 4.6, mat('ironLite'), 0.6)
    for k in range(-2, 3):
        rivet(x + (1 if s else -1) * (50 - abs(k) * 6), y + k * 20, 4.6, 2)
