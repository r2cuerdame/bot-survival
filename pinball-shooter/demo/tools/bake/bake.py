import json
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
import parts as P
import jobs

args = sys.argv[sys.argv.index('--') + 1:]
OUT, what, part, parts_n = args[0], args[1], int(args[2]), int(args[3])
only = args[4].split(',') if len(args) > 4 else None
T = json.load(open(f'{OUT}/table.json', encoding='utf-8'))
T['OUT'] = OUT
n = 1 if what == 'common' else int(what)
bpy.ops.wm.read_factory_settings(use_empty=True)
if 'cycles' not in bpy.context.preferences.addons:
    bpy.ops.preferences.addon_enable(module='cycles')
setup(64)
bpy.context.scene.render.use_persistent_data = False
P.palette(n)
todo = jobs.common(T) if what == 'common' else jobs.stageset(T, n)
if only:
    todo = [j for j in todo if any(j['name'].startswith(o) for o in only)]
os.makedirs(f'{OUT}/raw', exist_ok=True)
t0 = time.time()
sc = bpy.context.scene
for j in todo[part::parts_n]:
    wipe()
    use('moving')
    j['fn']()
    if j['floor'] is not None:
        use('moving')
        catcher(j['floor'])
    sc.cycles.samples = j['samples']
    sc.render.film_transparent = not j['opaque']
    sc.render.image_settings.color_mode = 'RGB' if j['opaque'] else 'RGBA'
    region(j['box'])
    render(f'{OUT}/raw/{j["name"]}.png')
json.dump({j['name']: dict(box=j['box'], anchor=j['anchor'], opaque=j['opaque']) for j in todo}, open(f'{OUT}/raw/_{what}{"_only" if only else ""}.json', 'w'))
print('BAKED', what, part, len(todo[part::parts_n]), round(time.time() - t0, 1), 's')
