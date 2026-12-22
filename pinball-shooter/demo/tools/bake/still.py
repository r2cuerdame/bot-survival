import json
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
import parts as P

args = sys.argv[sys.argv.index('--') + 1:]
T = json.load(open(args[0], encoding='utf-8'))
OUT, n, state = args[1], int(args[2]), args[3]
samples = int(args[4]) if len(args) > 4 else 96
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.addons['cycles'] if 'cycles' in bpy.context.preferences.addons else bpy.ops.preferences.addon_enable(module='cycles')
setup(samples)
P.palette(n)
use('stage')
P.floor(T, f'{OUT}/art{n}.png', n)
P.window()
P.drum_face(n, {'S1': 0, 'S2': 1, 'S3': 2, 'S4': 3}[state[:2]])
P.cabinet(T, n)
for i, (x, y, t) in enumerate(((192, 706, '1'), (244, 718, '2'), (296, 718, '3'), (348, 706, 'F'))):
    P.insert(x, y, 15, t, lit=i < {'S1': 1, 'S2': 2, 'S3': 3, 'S4': 4}[state[:2]])
for i, b in enumerate(T['LAYOUTS'][n - 1]['bumpers']):
    P.bumper_base(b, i)
    P.bumper_cap(b, lit=i == 1)
for s in T['SLINGS']:
    P.sling(s)
    P.sling_band(s)
P.scoop(T)
P.gauge(T)
P.vent(T)
use('fixed')
P.fixed(T)
P.plunger(T, 0)
P.gate(T)
P.flipper(T, 'L', T['FLIPPER']['rest'])
P.flipper(T, 'R', T['FLIPPER']['up'])
use('moving')
if state == 'S1':
    for s in T['LAYOUTS'][n - 1]['shutters']:
        P.slot(s['x'], s['y'], 23, 7)
        P.target(s['x'], s['y'], 23, 7)
if state == 'S2':
    for p in T['LAYOUTS'][n - 1]['pistons']:
        P.piston(p, T['PISTON_HW'])
if state[:2] == 'S4':
    P.turntable(T)
    P.hatch(T)
    ph = int(state[3])
    P.boss_body(T, ph, 'open' if ph == 2 else None)
    if ph == 1:
        P.fork(T, 250)
        P.fork(T, 330)
    if ph == 3:
        P.vane(T, 0.9)
P.ball(212, 420)
render(f'{OUT}/still{n}_{state}.png')
