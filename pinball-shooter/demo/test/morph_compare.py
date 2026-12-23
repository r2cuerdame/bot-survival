import json, sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from collections import Counter

src, png = sys.argv[1], sys.argv[2]
data = json.load(open(src, encoding='utf8'))
plt.rcParams['font.family'] = 'Malgun Gothic'
plt.rcParams['axes.unicode_minus'] = False
ZONES = {'low': lambda x, y: y >= 560, 'left': lambda x, y: 310 <= y < 560 and x < 250, 'mid': lambda x, y: 310 <= y < 560 and 250 <= x <= 290, 'right': lambda x, y: 310 <= y < 560 and x > 290, 'top': lambda x, y: y < 310}
NAME = {'A': 'A 성문', 'B': 'B 협곡'}
COLOR = {'wingL': '#8a94a3', 'wingR': '#8a94a3', 'deck': '#6f7a8a', 'topDoor': '#a7afba', 'spine': '#59636f'}
heads = lambda w: 'down' if w[1] > 0.7 else 'right' if w[0] > 0.7 else 'left' if w[0] < -0.7 else 'up'
fig, axes = plt.subplots(1, 2, figsize=(11, 10.6))
stat, cells = {}, {}
for ax, k in zip(axes, 'AB'):
    d = data[k]
    pts = [p for r in d['runs'] for p in r['trail']]
    cells[k] = Counter((x // 30, y // 30) for x, y in pts)
    backs = sorted(r['back'] for r in d['runs'] if r['back'])
    seen = {'%s' % f['id']: heads(f['way']) for f in d['foes']}
    hit = Counter(h['id'] for r in d['runs'] for h in r['hits'])
    ways = Counter(heads(h['way']) for r in d['runs'] for h in r['hits'])
    first = [r['hits'][0]['id'] if r['hits'] else None for r in d['runs']]
    stat[k] = {'runs': len(d['runs']), 'zone': {z: round(sum(f(*p) for p in pts) / len(pts), 3) for z, f in ZONES.items()}, 'back_mid': backs[len(backs) // 2], 'back_p90': backs[int(len(backs) * 0.9)], 'top_mid': sorted(r['top'] for r in d['runs'])[len(d['runs']) // 2], 'hit': dict(sorted(hit.items())), 'attack_way_of_hit': dict(ways), 'attack_way': seen, 'first': first}
    for q in d['pieces']:
        for poly in q['polys']:
            ax.fill(*zip(*poly), color=COLOR[q['piece']], lw=0)
    for x0, y0, x1, y1 in d['walls']:
        ax.plot([x0, x1], [y0, y1], color='#333a44', lw=1.6)
    for r in d['runs']:
        if r['trail']:
            ax.plot(*zip(*r['trail']), color='#0b6e99', lw=0.7, alpha=0.35)
    for f in d['foes']:
        ax.fill(*zip(*f['poly']), color='#d1495b', lw=0)
        ax.annotate('', xy=(f['at'][0] + f['way'][0] * 46, f['at'][1] + f['way'][1] * 46), xytext=f['at'], arrowprops={'arrowstyle': '->', 'color': '#d1495b', 'lw': 1.8})
    s = stat[k]
    ax.set_title(f"{NAME[k]}   되돌아오기 중앙값 {s['back_mid']}초\n빨강 = 적과 공격 방향, 파랑 = 같은 입력 {s['runs']}발의 공 자취", fontsize=12)
    ax.set_xlim(0, 540); ax.set_ylim(960, 0); ax.set_aspect('equal'); ax.axis('off')
keys = set(cells['A']) | set(cells['B'])
na, nb = sum(cells['A'].values()), sum(cells['B'].values())
overlap = sum(min(cells['A'][c] / na, cells['B'][c] / nb) for c in keys)
fa, fb = stat['A'].pop('first'), stat['B'].pop('first')
both = [(a, b) for a, b in zip(fa, fb) if a or b]
print(json.dumps({'path_overlap': round(overlap, 3), 'first_foe_same': sum(a == b for a, b in both), 'first_foe_of': len(both), **stat}, ensure_ascii=False, indent=1))
fig.subplots_adjust(left=0.01, right=0.99, top=0.93, bottom=0.01, wspace=0.02)
fig.savefig(png, dpi=95)
