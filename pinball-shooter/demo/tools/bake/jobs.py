import math
import parts as P
import clock as C
from kit import *

INSERTS = ((192, 706, '1'), (244, 718, '2'), (296, 718, '3'), (348, 706, 'F'))
RISE = 6
DRUM_SHIFT = (REF_Z + 26) * KZ


def stage(T, n, art, lit):
    use('stage')
    P.floor(T, art, n)
    P.window()
    P.cabinet(T, n)
    for x, y, t in INSERTS:
        P.insert(x, y, 15, t, lit=lit)
    P.scoop(T)
    P.gauge(T)
    P.vent(T)
    use('fixed')
    P.fixed(T)
    for o in bpy.data.collections['fixed'].objects:
        o.visible_camera = False


def common(T):
    F = T['FLIPPER']
    out = []

    def job(name, box, anchor, fn, floor=0, opaque=False, samples=64):
        out.append(dict(name=name, box=box, anchor=anchor, fn=fn, floor=floor, opaque=opaque, samples=samples))
    job('fixed', (0, 0, 540, 960), (0, 0), lambda: P.fixed(T), None, samples=128)
    job('wall', (0, 0, 540, 920), (0, 0), P.shutter_wall, None, samples=96)
    for d in range(10):
        job(f'digit{d}', (300, 250, 360, 330), (330, 292), lambda d=d: P.digit(330, 292, d), 11.6)
    for side in 'LR':
        p = F[side]
        for i in range(9):
            a = F['rest'] + (F['up'] - F['rest']) * i / 8
            bx = (p['x'] - 18, 800, p['x'] + 104, 912) if side == 'L' else (p['x'] - 104, 800, p['x'] + 18, 912)
            job(f'flip{side}{i}', bx, (p['x'], p['y']), lambda side=side, a=a: P.flipper(T, side, a))
    for i in range(9):
        job(f'plunger{i}', (494, 922, 518, 960), (506, 930), lambda i=i: P.plunger(T, i / 8), None)
    for i in range(6):
        job(f'gate{i}', (480, 276, 532, 330), (518, 290), lambda i=i: P.gate(T, i / 5 * 1.2), None)
    job('ball', (254, 584, 290, 624), (270, 600), lambda: P.ball(270, 600), samples=128)
    return out


def stageset(T, n):
    out = []
    A = f'{T["OUT"]}/art{n}.png'

    def job(name, box, anchor, fn, floor=0, opaque=False, samples=64):
        out.append(dict(name=f's{n}_{name}', box=box, anchor=anchor, fn=fn, floor=floor, opaque=opaque, samples=samples))
    job('stage', (0, 0, 540, 960), (0, 0), lambda: stage(T, n, A, False), None, True, 160)
    job('stagelit', (160, 680, 380, 750), (0, 0), lambda: stage(T, n, A, True), None, True, 96)
    for i in range(4):
        job(f'drum{i}', (70, 120, 470, 360), (70, 120), lambda i=i: P.drum_face(n, i, 70, 120 - DRUM_SHIFT), None, True, 96)
    for i, (lit, dz) in enumerate(((False, 0), (True, 0), (True, 2), (True, 4))):
        def f(lit=lit, dz=dz):
            b = {'x': 270, 'y': 600}
            P.bumper_base(b, 0)
            P.bumper_cap(b, lit, dz)
        job(f'bumper{i}', (228, 556, 322, 650), (270, 600), f)
    for s in T['SLINGS']:
        x0, x1 = (76, 166) if s['side'] == 'L' else (374, 474)
        for k in (0, 1):
            job(f'sling{s["side"]}{k}', (x0, 672, x1, 822), (0, 0), lambda s=s, k=k: (P.sling(s, bool(k)), P.sling_band(s, 3.5 * k)))
    for kind, hw in (('target', 23), ('card', 20))[:2 if n == 1 else 1]:
        for lit in (1, 0):
            for i in range(RISE):
                dz = -23 * (1 - (i + 1) / RISE)
                job(f'{kind}{lit}{i}', (232, 192, 316, 262), (270, 230), lambda hw=hw, dz=dz, lit=lit: P.target(270, 230, hw, 7, dz, bool(lit)))
    job('slot', (236, 212, 304, 248), (270, 230), lambda: P.slot(270, 230, 23, 7), None)
    pc = {'x': 270, 'y': 230}
    pb = (236, 188, 332, 296)
    job('pslot', (236, 196, 304, 264), (270, 230), lambda: P.slot(270, 230, 25, 25), None)
    for i in range(RISE - 1):
        dz = -30 * (1 - (i + 1) / RISE)
        job(f'pistonUp{i}', pb, (270, 230), lambda dz=dz: P.piston(pc, 25, dz, 3, 0, False))
        job(f'pistonDn{i}', pb, (270, 230), lambda dz=dz: P.piston(pc, 25, dz, 0, 0, False))
    for hp in range(4):
        for k, fire in enumerate((-8, 0, 6)):
            job(f'piston{hp}{k}', pb, (270, 230), lambda hp=hp, fire=fire: P.piston(pc, 25, 0, hp, fire, False))
    job('gear', (250, 580, 290, 622), (270, 600), lambda: gear(270, 600, 16, 7.4, 10.4, mat('brass'), 12, 0, holes=4), None)
    for part in (turntable, fork) if n == 1 else (clock, chime):
        part(T, job)
    return out


def clock(T, job):
    c, big = (270, 230), (136, 96, 416, 378)
    job('well', big, c, lambda: C.well(T), None)
    job('dial', big, c, lambda: C.dial(T), None)
    job('rim', big, c, lambda: C.rim(T), 0)
    job('hub', (228, 190, 332, 290), c, lambda: C.hub(T), 3.4)
    for i in range(12):
        job(f'hand{i}', big, c, lambda i=i: C.hand(T, i * math.pi / 6), 3.4)


def chime(T, job):
    F, B = T['FACE'], T['BELL']
    c, big = (F['x'], F['y']), (150, 110, 396, 350)
    job('roof', big, c, lambda: C.chime_roof(T), 3.4, samples=96)
    job('face0', big, c, lambda: C.chime_face(T, False), 3.4, samples=96)
    job('face1', big, c, lambda: C.chime_face(T, True), 3.4, samples=96)
    for k in (0, 1):
        job(f'bell{k}', (232, 192, 316, 278), (270, 230), lambda k=k: C.chime_bell(270, 230, B['r'], bool(k)), 3.4)
        for i in range(7):
            job(f'pend{k}{i}', big, c, lambda k=k, i=i: C.chime_bob(T, (i - 3) * 0.2, bool(k)), 3.4)


def turntable(T, job):
    job('table', (140, 98, 416, 374), (270, 230), lambda: P.turntable(T))
    for s in (0, 1):
        job(f'hatch{s}', (204, 164, 336, 300), (270, 230), lambda s=s: P.hatch_half(T, s), None)
    job('hatchRing', (200, 160, 340, 302), (270, 230), lambda: band(270, 230, 60, 65, 3.4, 5, mat('brass'), 0.5), None)


def fork(T, job):
    bb = (182, 130, 386, 316)
    job('boss1', bb, (270, 230), lambda: P.boss_body(T, 1, None, False), 3.4, samples=96)
    job('boss2open', bb, (270, 230), lambda: P.boss_body(T, 2, 'open', False), 3.4, samples=96)
    job('boss2shut', bb, (270, 230), lambda: P.boss_body(T, 2, 'shut', False), 3.4, samples=96)
    job('boss3', bb, (270, 230), lambda: P.boss_body(T, 3, None, False), 3.4, samples=96)
    job('fork', (246, 252, 306, 330), (270, 300), lambda: P.fork(T, 270), 3.4)
    for i in range(9):
        a = (i - 4) * math.pi / 8

        def v(a=a):
            m = math.pi / 2 - a
            h = T['VANE_HALF']
            r = T['CORE_R']
            prism(ring_pts(270, 230, r - 8, r + 3, m - h, m + h, 14), 4, 21, mat('steel'), 1.2)
        job(f'vane{i}', (216, 176, 330, 290), (270, 230), v, None)
