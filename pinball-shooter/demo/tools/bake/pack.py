import glob
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

OUT, DEST = sys.argv[1], sys.argv[2]
K = 2
os.makedirs(DEST, exist_ok=True)
meta = {}
for f in sorted(glob.glob(f'{OUT}/raw/_*.json')):
    meta.update(json.load(open(f)))


def load(name):
    m = meta[name]
    im = Image.open(f'{OUT}/raw/{name}.png')
    x0, y0, x1, y1 = [v * K for v in m['box']]
    if m['opaque']:
        im = im.convert('RGB').resize((540 * K, 960 * K), Image.LANCZOS)
        return im.crop((x0, y0, x1, y1)), x0, y0
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    ch = [Image.fromarray(a[..., c]).resize((540 * K, 960 * K), Image.BICUBIC) for c in range(4)]
    a = np.stack([np.asarray(c) for c in ch], -1)[max(0, y0):y1, max(0, x0):x1]
    al = np.clip(a[..., 3:], 0, 255)
    a = np.concatenate([np.clip(a[..., :3] / np.maximum(al, 1) * 255, 0, 255), np.where(al < 3, 0, al)], -1)
    ys, xs = np.where(a[..., 3] > 0)
    t, b, l, r = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return Image.fromarray(a[t:b, l:r].round().astype(np.uint8), 'RGBA'), max(0, x0) + l, max(0, y0) + t


def atlas(names, file, strip, width=1024, q=90):
    with ThreadPoolExecutor(8) as ex:
        items = [(n, *r) for n, r in zip(names, ex.map(load, names))]
    items.sort(key=lambda i: -i[1].height)
    x = y = row = 0
    pos = {}
    for n, im, ox, oy in items:
        if x + im.width + 2 > width:
            x, y, row = 0, y + row + 2, 0
        pos[n] = (x, y)
        x += im.width + 2
        row = max(row, im.height)
    sheet = Image.new('RGBA', (width, y + row), (0, 0, 0, 0))
    out = {}
    for n, im, ox, oy in items:
        sheet.paste(im, pos[n])
        ax, ay = meta[n]['anchor']
        out[n[len(strip):]] = [*map(int, pos[n]), im.width, im.height, round(ox / K - ax, 2), round(oy / K - ay, 2)]
    sheet.save(f'{DEST}/{file}.webp', quality=q, method=4, alpha_quality=95)
    return out


def flat(name, file, q=88):
    im, _, _ = load(name)
    im.save(f'{DEST}/{file}.webp', quality=q, method=4)


sheets = {}
flat('wall', 'wall', 84)


def full(name, file):
    fx, ox, oy = load(name)
    im = Image.new('RGBA', (540 * K, 960 * K), (0, 0, 0, 0))
    im.paste(fx, (int(ox), int(oy)))
    im.save(f'{DEST}/{file}.webp', quality=90, method=4, alpha_quality=95)


full('fixed', 'fixed')
sheets['common'] = atlas([n for n in meta if not n.startswith(('s1_', 's2_')) and n not in ('fixed', 'wall')], 'common', '')
for s in (1, 2):
    pre = f's{s}_'
    if pre + 'stage' not in meta:
        continue
    base, _, _ = load(pre + 'stage')
    base.save(f'{DEST}/stage{s}.webp', quality=88, method=4)
    if pre + 'drum0' in meta:
        drums = Image.new('RGB', (400 * K, 240 * K * 4))
        for i in range(4):
            drums.paste(load(f'{pre}drum{i}')[0], (0, 240 * K * i))
        drums.save(f'{DEST}/drum{s}.webp', quality=82, method=4)
    if pre + 'fixed' in meta:
        full(pre + 'fixed', f'fixed{s}')
    lit, x0, y0 = load(pre + 'stagelit')
    lit.save(f'{DEST}/lit{s}.webp', quality=88, method=4)
    skip = {pre + k for k in ('fixed', 'stage', 'stagelit', 'drum0', 'drum1', 'drum2', 'drum3')}
    sheets[str(s)] = atlas([n for n in meta if n.startswith(pre) and n not in skip], f'set{s}', pre)
rows = ',\n'.join(f'  {json.dumps(k)}: {{\n' + ',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in sheets[k].items()) + '\n  }' for k in sheets)
open(sys.argv[3], 'w', encoding='utf-8', newline='\n').write(f'export const SHEETS = {{\n{rows},\n}};\n')
for f in sorted(os.listdir(DEST)):
    print(f, os.path.getsize(f'{DEST}/{f}') // 1024, 'KB')
