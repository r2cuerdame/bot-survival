import json
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

RATE = 44100
SEED = 20261222
BUS = 0.9 * 0.85
PEAK = 0.84
OUT = Path(__file__).resolve().parent.parent / 'audio' / 'items'

TARGET = {
    'candlestick_run': -30.0,
    'glasses_walk': -41.0,
    'glasses_run': -26.0,
    'clock': -29.0,
    'musicbox_wind': -21.6,
    'musicbox_ring': -20.0,
    'parrot_squawk': -20.0,
}

CLOCK_EVERY = {'intervalSeconds': 1, 'beats': 2}

WIND_GAPS = [200, 186, 172, 157, 143, 130, 117, 104, 92, 78, 65, 56]
WIND_ON = [34, 34, 33, 33, 32, 32, 31, 30, 30, 29, 28, 26]
RING_VIBRATE = [900]
CANDLE_VIBRATE = [12]
GLASS_VIBRATE = [28, 30, 18]

RING_NOTES = [
    (0.00, 1864.66, 1.00),
    (0.21, 1396.91, 0.72),
    (0.42, 1760.00, 0.86),
    (0.74, 1174.66, 0.80),
    (0.95, 1244.51, 0.66),
    (1.18, 1760.00, 0.84),
    (1.45, 1567.98, 0.92),
    (1.45, 783.99, 0.50),
]

SQUAWKS = {
    'parrot_squawk_1': [
        (0.00, 0.44, [560, 1020, 900, 960, 780, 480], [0.2, 0.3, 0.8, 0.6, 0.9, 1.0], 2300, 1.0),
    ],
    'parrot_squawk_2': [
        (0.00, 0.12, [520, 760, 560], [0.8, 1.0, 0.7], 1900, 0.75),
        (0.19, 0.34, [640, 1040, 1300, 1220, 700], [0.7, 0.2, 0.05, 0.2, 0.9], 2700, 1.0),
    ],
    'parrot_squawk_3': [
        (0.00, 0.09, [700, 1050, 640], [0.2, 0.4, 0.7], 2400, 0.8),
        (0.15, 0.09, [720, 1100, 660], [0.2, 0.4, 0.7], 2500, 0.85),
        (0.30, 0.30, [620, 1080, 860, 500], [0.2, 0.5, 0.9, 1.0], 2200, 1.0),
    ],
}


def rng_for(name):
    return np.random.default_rng([SEED, *name.encode()])


def modes(sec, freqs, amps, taus, attack=0.0003):
    t = np.arange(round(sec * RATE)) / RATE
    x = np.zeros(len(t))
    for f, a, tau in zip(freqs, amps, taus):
        x += a * np.sin(2 * np.pi * f * t) * np.exp(-t / tau)
    return x * np.minimum(1, (t + 1 / RATE) / attack)


def noise(rng, sec, lo, hi, tau):
    n = round(sec * RATE)
    sos = butter(2, [lo, hi], 'bandpass', fs=RATE, output='sos')
    x = sosfilt(sos, rng.uniform(-1, 1, n + 1000))[1000:]
    return x * np.exp(-np.arange(n) / RATE / tau)


def put(out, sig, sec, level):
    i = round(sec * RATE)
    n = min(len(sig), len(out) - i)
    if n > 0:
        out[i:i + n] += sig[:n] * level


def finish(x, fade):
    n = round(fade * RATE)
    x = x.copy()
    x[-n:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(1, n + 1) / n)
    return x * PEAK / np.max(np.abs(x))


def candlestick(name):
    rng = rng_for(name)
    out = np.zeros(round(0.2 * RATE))
    body = rng.uniform(1280, 1480)
    for at, level in ((0, 1), (rng.uniform(0.036, 0.05), 0.62), (rng.uniform(0.084, 0.108), 0.36)):
        f = body * rng.uniform(0.97, 1.05)
        ring = modes(0.09, f * np.array([1, 1.57, 2.21, 2.94, 4.07]),
                     [0.8, 1, 0.75, 0.4, 0.16], [0.017, 0.021, 0.016, 0.011, 0.006])
        put(out, ring, at, level)
        put(out, modes(0.05, [rng.uniform(480, 560)], [0.5], [0.008]), at, level)
        put(out, noise(rng, 0.02, 1500, 5000, 0.002), at, level * 0.8)
    return finish(out, 0.05)


def glass(rng, f, sec, tau):
    return modes(sec, f * np.array([1, 1.012, 2.27, 3.93]), [0.8, 0.45, 0.6, 0.22],
                 [tau, tau * 0.9, tau * 0.55, tau * 0.3])


def glasses_walk(name):
    rng = rng_for(name)
    out = np.zeros(round(0.16 * RATE))
    f = rng.uniform(1900, 2400)
    put(out, glass(rng, f, 0.16, 0.024), 0, 1)
    put(out, glass(rng, f * rng.uniform(1.12, 1.3), 0.12, 0.018), rng.uniform(0.03, 0.05), 0.4)
    return finish(out, 0.05)


def glasses_run(name):
    rng = rng_for(name)
    out = np.zeros(round(0.6 * RATE))
    pitches = rng.permutation(np.array([1480, 1730, 2010, 2360, 2790, 3240]) * rng.uniform(0.97, 1.03, 6))
    times = np.concatenate([[0, 0.004], np.sort(rng.uniform(0.02, 0.2, 7))])
    for i, at in enumerate(times):
        level = 1 if i < 2 else rng.uniform(0.4, 0.8) * (1 - at * 1.6)
        put(out, glass(rng, pitches[i % 6], 0.55, rng.uniform(0.06, 0.11)), at, level)
        put(out, noise(rng, 0.03, 2600, 9000, 0.004), at, level * 1.3)
    return finish(out, 0.12)


def clock(name):
    rng = rng_for(name)
    k = 1 if name == 'clock_tick' else 0.74
    out = np.zeros(round(0.2 * RATE))
    hit = modes(0.18, np.array([1720, 2580, 3890, 330, 205]) * k,
                [1, 0.72, 0.3, 0.42, 0.34], [0.016, 0.012, 0.007, 0.03, 0.036])
    put(out, hit, 0, 1)
    put(out, noise(rng, 0.02, 1400 * k, 5200 * k, 0.0025), 0, 1.1)
    put(out, hit, 0.03, 0.16)
    return finish(out, 0.05)


def wind_times():
    return np.concatenate([[0], np.cumsum(WIND_GAPS)[:-1]]) / 1000


def musicbox_wind(name):
    rng = rng_for(name)
    out = np.zeros(round(1.5 * RATE))
    for at in wind_times():
        u = at / 1.5
        f = 1500 * 1.75 ** u
        click = modes(0.055, np.array([1, 1.52, 2.36]) * f, [1, 0.7, 0.4], [0.013, 0.009, 0.006])
        put(out, click, at, 0.62 + 0.38 * u)
        put(out, noise(rng, 0.02, 2200, 6500, 0.0025), at, 0.8 * (0.62 + 0.38 * u))
        put(out, modes(0.04, [410], [0.4], [0.01]), at, 1)
    t = np.arange(len(out)) / RATE
    phase = np.cumsum(620 * 2.1 ** (t / 1.5)) / RATE
    creak = np.sin(2 * np.pi * phase + 1.6 * np.sin(4 * np.pi * phase))
    out += creak * 0.07 * (t / 1.5) ** 1.3
    return finish(out, 0.012)


def musicbox_ring(name):
    rng = rng_for(name)
    out = np.zeros(round(3 * RATE))
    for at, f, level in RING_NOTES:
        tau = 0.62 * (1300 / f) ** 0.5
        tine = modes(3, f * np.array([1, 1.0016, 2.003, 6.27]), [1, 0.4, 0.13, 0.12],
                     [tau, tau * 0.9, tau * 0.35, 0.02], 0.0006)
        put(out, tine, at, level)
        put(out, noise(rng, 0.015, 2500, 7000, 0.002), at, level * 0.25)
    return finish(out, 0.5)


def squawk_syllable(rng, sec, pitch, rough, formant):
    n = round(sec * RATE)
    u = np.linspace(0, 1, n)
    f0 = np.interp(u, np.linspace(0, 1, len(pitch)), pitch)
    harsh = np.interp(u, np.linspace(0, 1, len(rough)), rough)
    wobble = sosfilt(butter(2, [25, 260], 'bandpass', fs=RATE, output='sos'), rng.uniform(-1, 1, n + 4000))[4000:]
    f0 = f0 * (1 + 0.035 * harsh * wobble / np.std(wobble))
    phase = 2 * np.pi * np.cumsum(f0) / RATE
    voice = np.zeros(n)
    for k in range(1, 13):
        f = k * f0
        env = np.exp(-0.5 * (np.log2(f / formant) / 0.55) ** 2) + 0.4 * np.exp(-0.5 * ((f - 4300) / 700) ** 2)
        voice += env * np.sin(k * phase + rng.uniform(0, 2 * np.pi)) * (f < 9000)
    rasp = 1 - 0.55 * harsh * (0.5 + 0.5 * np.sin(phase / 9))
    breath = sosfilt(butter(2, [1300, 4600], 'bandpass', fs=RATE, output='sos'), rng.uniform(-1, 1, n + 1000))[1000:]
    x = voice / np.std(voice) * rasp + breath / np.std(breath) * harsh ** 2 * 0.45
    up = np.minimum(1, np.arange(1, n + 1) / (0.006 * RATE))
    down = np.minimum(1, np.arange(n, 0, -1) / (0.045 * RATE))
    return x * up * np.sin(down * np.pi / 2) ** 2


def parrot(name):
    rng = rng_for(name)
    last = SQUAWKS[name][-1]
    out = np.zeros(round((last[0] + last[1] + 0.04) * RATE))
    for at, sec, pitch, rough, formant, level in SQUAWKS[name]:
        put(out, squawk_syllable(rng, sec, pitch, rough, formant), at, level)
    return finish(np.tanh(out * 0.5), 0.03)


def parrot_vibrate(name):
    out, end = [], 0
    for at, sec, *_ in SQUAWKS[name]:
        if out:
            out.append(round((at - end) * 1000))
        out.append(round(sec * 1000))
        end = at + sec
    return out


def a_weight(x):
    n = len(x) + 8192
    f2 = np.fft.rfftfreq(n, 1 / RATE) ** 2
    h = 1.2589 * 12194 ** 2 * f2 ** 2 / (
        (f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-30)
    return np.fft.irfft(np.fft.rfft(x, n) * h, n)[:n]


def loudness(x, window=0.05):
    w = round(window * RATE)
    return 10 * np.log10(np.convolve(a_weight(x) ** 2, np.ones(w) / w).max() + 1e-20)


def wind_vibrate():
    out = []
    for gap, on in zip(WIND_GAPS, WIND_ON):
        out += [on, gap - on]
    return out


def plan():
    rows = []
    for i in (1, 2, 3):
        rows.append((f'candlestick_run_{i}', 'candlestick', 'run', 'candlestick_run', candlestick, CANDLE_VIBRATE))
    for i in (1, 2, 3):
        rows.append((f'glasses_walk_{i}', 'glasses', 'walk', 'glasses_walk', glasses_walk, None))
    for i in (1, 2, 3):
        rows.append((f'glasses_run_{i}', 'glasses', 'run', 'glasses_run', glasses_run, GLASS_VIBRATE))
    rows.append(('clock_tick', 'clock', 'tick', 'clock', clock, None))
    rows.append(('clock_tock', 'clock', 'tock', 'clock', clock, None))
    rows.append(('musicbox_wind', 'musicbox', 'wind', 'musicbox_wind', musicbox_wind, wind_vibrate()))
    rows.append(('musicbox_ring', 'musicbox', 'ring', 'musicbox_ring', musicbox_ring, RING_VIBRATE))
    for name in SQUAWKS:
        rows.append((name, 'parrot', 'squawk', 'parrot_squawk', parrot, parrot_vibrate(name)))
    return rows


def build(folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    files = {}
    for name, item, action, group, make, vibrate in plan():
        pcm = np.round(make(name) * 32767).astype('<i2')
        wavfile.write(folder / f'{name}.wav', RATE, pcm)
        level = loudness(pcm / 32768 * BUS)
        gain = round(float(10 ** ((TARGET[group] - level) / 20)), 3)
        files[f'{name}.wav'] = {
            'item': item,
            'action': action,
            'seconds': round(len(pcm) / RATE, 3),
            'gain': gain,
            'vibrate': vibrate,
        }
        if item == 'clock':
            files[f'{name}.wav'].update(CLOCK_EVERY)
        if item == 'parrot':
            files[f'{name}.wav']['reserve'] = True
    data = {'bus': 'sfx', 'files': files}
    text = json.dumps(data, indent=1, ensure_ascii=False)
    (folder / 'items.json').write_text(text + '\n', encoding='utf-8', newline='\n')
    return data


if __name__ == '__main__':
    result = build(sys.argv[1] if len(sys.argv) > 1 else OUT)
    for file, row in result['files'].items():
        print(file, row['seconds'], row['gain'])
