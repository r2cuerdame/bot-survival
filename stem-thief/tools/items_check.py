import json
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy.io import wavfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import items_make as mk

RATE = mk.RATE
ROOT = mk.OUT.parent
MUSIC = 0.62 * 0.85
SPB = 60 / 134
EDGES = [500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000]


def load(folder):
    data = json.loads((folder / 'items.json').read_text(encoding='utf-8'))
    pcm = {}
    for name in data['files']:
        rate, x = wavfile.read(folder / name)
        assert rate == RATE and x.ndim == 1 and x.dtype == np.int16, name
        pcm[name] = x
    return data, pcm


def shape(data, pcm):
    lines, bad = [], []
    for name, x in pcm.items():
        row = data['files'][name]
        a = np.abs(x.astype(int))
        peak = a.max()
        lead = np.argmax(a > peak * 0.01) / RATE * 1000
        jump = np.abs(np.diff(x.astype(int)[-221:])).max() / peak
        end = a[-44:].max() / peak
        dc = abs(x.mean()) / peak
        lines.append(f'{name:24s} {len(x) / RATE:.3f}s peak {20 * np.log10(peak / 32768):.1f} lead {lead:.2f}ms '
                     f'end1ms {end:.4f} endjump {jump:.4f} dc {dc:.4f}')
        ok = (peak < 32700 and lead < 5 and end < 0.01 and a[-1] <= 1 and jump < 0.05 and dc < 0.01
              and len(x) == round(row['seconds'] * RATE))
        if not ok:
            bad.append(f'shape {name}')
    return lines, bad


def share(x, lo, hi):
    p = np.abs(np.fft.rfft(x)) ** 2
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    return p[(f >= lo) & (f < hi)].sum() / p.sum()


def order(data, pcm):
    lines, bad, group = [], [], {}
    for name, x in pcm.items():
        row = data['files'][name]
        x = x / 32768
        level = mk.loudness(x * row['gain'] * mk.BUS)
        phone = share(x, 1000, 4000)
        peak = 20 * np.log10(np.abs(x).max() * row['gain'] * mk.BUS)
        group.setdefault((row['item'], row['action']), []).append(level)
        lines.append(f'{name:24s} level {level:.1f} dBA master peak {peak:.1f} dBFS 1-4kHz {phone * 100:.0f}%')
        if phone < 0.6:
            bad.append(f'phone {name}')
        if peak > -6:
            bad.append(f'peak {name}')
    walk, candle, run = (group[k] for k in (('glasses', 'walk'), ('candlestick', 'run'), ('glasses', 'run')))
    if not (max(walk) + 3 < min(candle) and max(candle) + 3 < min(run)):
        bad.append('order')
    if any(abs(v - np.mean(group[('musicbox', 'ring')])) > 1 for v in group[('parrot', 'squawk')]):
        bad.append('parrot level')
    return lines, bad


def vibration(data, pcm):
    bad = []
    f = data['files']
    wind = f['musicbox_wind.wav']['vibrate']
    gaps = np.add(wind[::2], wind[1::2])
    if sum(wind) != 1500 or len(wind) % 2 or np.any(np.diff(gaps) >= 0):
        bad.append('wind pattern')
    x = pcm['musicbox_wind.wav'].astype(float)
    starts = np.concatenate([[0], np.cumsum(gaps)[:-1]])
    env = np.array([np.abs(x[i * 44:i * 44 + 44]).max() for i in range(len(x) // 44)])
    worst = 0
    for s in starts[1:]:
        i = round(s * 44.1 / 44)
        near = env[i - 12:i + 13]
        rise = near[1:] / (near[:-1] + 200)
        worst = max(worst, abs(int(np.argmax(rise)) + 1 - 12))
    if worst > 2:
        bad.append('wind click and vibration apart')
    if len(f['musicbox_ring.wav']['vibrate']) != 1:
        bad.append('ring pattern')
    lines = [f'wind {wind} sum {sum(wind)} click offset up to {worst} ms']
    for name, calls in mk.SQUAWKS.items():
        beat = f[f'{name}.wav']['vibrate']
        x = np.abs(pcm[f'{name}.wav'].astype(float))
        env = np.array([x[i * 44:i * 44 + 220].max() for i in range(len(x) // 44)])
        on = np.flatnonzero(np.diff(np.concatenate([[0], env > env.max() * 0.1, [0]])))
        heard = on * 44 / 44.1
        felt = np.concatenate([[0], np.cumsum(beat)])
        far = np.abs(heard - felt).max() if len(heard) == len(felt) else np.inf
        lines.append(f'{name} {beat} edges off up to {far:.0f} ms')
        if len(beat) != 2 * len(calls) - 1 or far > 30:
            bad.append(f'vibrate sync {name}')
    if any((row.get('reserve') is True) != (row['item'] == 'parrot') for row in f.values()):
        bad.append('reserve')
    for name in ('clock_tick.wav', 'clock_tock.wav'):
        if (f[name].get('intervalSeconds'), f[name].get('beats')) != (1, 2):
            bad.append(f'interval {name}')
    for name, row in f.items():
        want = row['action'] in ('run', 'wind', 'ring', 'squawk')
        if (row['vibrate'] is not None) != want:
            bad.append(f'vibrate {name}')
    return lines, bad


def bend(x):
    x = x[:round(0.48 * RATE)] / 32768
    frames = np.array([x[i:i + 1024] * np.hanning(1024) for i in range(0, len(x) - 1024, 256)])
    p = np.abs(np.fft.rfft(frames, 4096)) ** 2
    f = np.fft.rfftfreq(4096, 1 / RATE)
    grid = np.geomspace(1000, 5000, 400)
    loud = p[:, (f >= 1000) & (f < 5000)].sum(axis=1)
    p = np.log([np.interp(grid, f, row) for row in p[loud > loud.max() * 0.1]])
    p = (p - p.mean(axis=1, keepdims=True)) / p.std(axis=1, keepdims=True)
    span = min(12, len(p) - 1)
    return 1 - np.mean(np.sum(p[span:] * p[:-span], axis=1) / 400)


def held(x):
    x = x.astype(float)
    level = np.array([np.sqrt(np.mean(x[i:i + 441] ** 2)) for i in range(0, len(x) - 440, 441)])
    return np.mean(level > level.max() * 0.25)


def distinct(data, pcm):
    score = {n: (bend(x), held(x)) for n, x in pcm.items()}
    lines = [f'{n:24s} spectrum change over 70 ms {b:.2f} held {h:.2f}' for n, (b, h) in score.items()]
    parrot = [v for n, v in score.items() if data['files'][n]['item'] == 'parrot']
    bends, holds = min(v[0] for v in parrot), min(v[1] for v in parrot)
    same = [n for n, (b, h) in score.items()
            if data['files'][n]['item'] != 'parrot' and b * 1.25 > bends and h * 1.25 > holds]
    return lines, [f'too close to parrot {n}' for n in same]


def bands(x):
    tail = np.minimum(1, np.arange(len(x), 0, -1) / (len(x) / 3))
    p = np.abs(np.fft.rfft(x * tail, 4096)) ** 2
    f = np.fft.rfftfreq(4096, 1 / RATE)
    return np.array([p[(f >= a) & (f < b)].sum() for a, b in zip(EDGES, EDGES[1:])]) + 1e-12


def music():
    parts = []
    for s in ('bass', 'drums', 'lead'):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / f'{s}.mp3'), '-ac', '1', '-ar', str(RATE),
                              '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        parts.append(np.frombuffer(raw, '<f4'))
    n = min(map(len, parts))
    return sum(p[:n] for p in parts) * MUSIC


def over(sound, bed, starts, hits):
    w = round(0.03 * RATE)
    own = [bands(sound[h:h + w]) for h in hits]
    out = []
    for s in starts:
        out.append([(10 * np.log10(o / bands(bed[s + h:s + h + w])))[o > o.max() * 0.1].max()
                    for o, h in zip(own, hits)])
    return np.array(out)


def masking(data, pcm):
    bed = music()
    lines, bad = [], []
    pre, loop = round(0.25 * RATE), 1263761
    beats = [pre + round(b * SPB * RATE) for b in range(int(loop / RATE / SPB) - 4)]
    halves = [b + round(k * SPB / 2 * RATE) for b in beats for k in (0, 1)]
    for name, starts, hits in (
        ('clock_tick.wav', beats, [0]),
        ('clock_tock.wav', beats, [0]),
        ('musicbox_wind.wav', halves, [round(t * RATE) for t in mk.wind_times()]),
        ('musicbox_ring.wav', beats, [round(t * RATE) for t in sorted({n[0] for n in mk.RING_NOTES})]),
        *((f'{name}.wav', halves, [round(t * RATE) for at, sec, *_ in calls for t in np.arange(at, at + sec - 0.05, 0.05)])
          for name, calls in mk.SQUAWKS.items()),
    ):
        x = pcm[name] / 32768 * mk.BUS
        x = x * data['files'][name]['gain']
        for drop in (0, 12):
            m = over(x * 10 ** (-drop / 20), bed, starts, hits)
            clear = (m >= 3).mean(axis=1)
            lines.append(f'{name:20s} -{drop:<2d} dB best band over music dB p10 {np.percentile(m, 10):.1f} '
                         f'median {np.median(m):.1f} min {m.min():.1f} hits clear {(m >= 3).mean() * 100:.0f}% '
                         f'worst start {clear.min() * 100:.0f}%')
            if drop == 0 and (m >= 3).mean() < 0.9:
                bad.append(f'masked {name}')
        quiet = over(x * 0.03, bed, starts, hits)
        lines.append(f'{name:20s} control -30 dB hits clear {(quiet >= 3).mean() * 100:.0f}%')
        if (quiet >= 3).mean() > 0.5:
            bad.append(f'control {name}')
    return lines, bad


def repeat(data, pcm):
    with tempfile.TemporaryDirectory() as tmp:
        again = mk.build(tmp)
        same = again == data and all((Path(tmp) / n).read_bytes() == (mk.OUT / n).read_bytes() for n in pcm)
    return [f'rebuild identical {same}'], [] if same else ['repeat']


if __name__ == '__main__':
    loaded = load(mk.OUT)
    with ThreadPoolExecutor() as pool:
        jobs = [(c.__name__, pool.submit(c, *loaded)) for c in (shape, order, vibration, distinct, masking, repeat)]
        failed = []
        for title, job in jobs:
            lines, bad = job.result()
            print(f'[{title}]', *lines, sep='\n')
            failed += bad
    print('ITEMS_CHECK_FAIL ' + ', '.join(failed) if failed else 'ITEMS_CHECK_PASS')
    sys.exit(bool(failed))
