import importlib.util
import json
import os
import subprocess
import tempfile

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("pinball_render", os.path.join(here, "..", "..", "sound-draft", "tools", "render.py"))
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)
V = R.VARIANTS["C"]
GAP = 0.06
MARK = 0.05
D4 = 293.66


def bell(f, dur, decay, bright, strike):
    t = R.tvec(dur)
    x = np.zeros_like(t)
    for ratio, amp, life in ((0.5, 0.5, 1.5), (1, 1, 1), (1.2, 0.55, 0.75), (1.5, 0.35, 0.6), (2, 0.8, 0.55), (2.67, 0.4, 0.35), (3.01, 0.45, 0.3), (4.1, 0.4, 0.22), (5.43, 0.3, 0.15), (6.8, 0.2, 0.1)):
        a = amp * (bright if ratio > 1.6 else 1)
        for d in (-0.0011, 0.0011):
            x += 0.5 * a * np.sin(R.TAU * f * ratio * (1 + d) * t) * np.exp(-t / (decay * life))
    x *= R.attack(len(t), 0.0004)
    x /= np.max(np.abs(x))
    return R.mix([(0, x), (0, R.burst(V, 0.05, 1200, 7000, 0.008, strike))], dur)


def hand_rise():
    return R.mix([(0, R.teeth(V, 0.26, 30, 46, 900, 0.5, 0.02)), (0.27, R.thump(V, 120, 0.15, 0.03, 0.7)), (0.27, R.modal(V, 620, 0.22, 0.06, 0.6)), (0.27, R.click(V, 0.8))])


def hand_hit():
    return R.mix([(0, R.thump(V, 150, 0.12, 0.025, 0.45)), (0, R.modal(V, 430, 0.3, 0.09, 0.4)), (0, R.modal(V, 1180, 0.25, 0.07, 1.0)), (0, R.burst(V, 0.06, 1000, 4500, 0.012, 0.7)), (0.045, R.click(V, 0.45)), (0.045, R.modal(V, 1500, 0.06, 0.02, 0.35))])


def hand_slip():
    return R.mix([(0, R.teeth(V, 0.15, 44, 24, 1250, 0.7, 0.014)), (0, R.squeak(V, 900, 620, 0.16, 0.16))])


def swat():
    t = R.tvec(0.2)
    air = R.bp(R.rng.standard_normal(len(t)), 350, 1800) * np.sin(np.pi * t / 0.2) ** 2
    return R.mix([(0, R.thump(V, 85, 0.3, 0.06, 1)), (0, R.modal(V, 240, 0.45, 0.13, 0.5)), (0, R.modal(V, 900, 0.25, 0.07, 0.7)), (0, R.burst(V, 0.05, 1000, 4500, 0.01, 0.6)), (0.02, 0.3 * air / np.max(np.abs(air)))])


def door_open():
    return R.mix([(0, R.click(V, 0.8)), (0, R.modal(V, 1100, 0.09, 0.03, 0.6)), (0.06, R.squeak(V, 780, 1450, 0.34, 0.4)), (0.08, R.teeth(V, 0.26, 20, 32, 700, 0.3, 0.02)), (0.42, R.thump(V, 95, 0.25, 0.05, 0.8)), (0.42, R.modal(V, 330, 0.3, 0.1, 0.4)), (0.42, R.modal(V, 1050, 0.2, 0.06, 0.6))])


def door_shut():
    return R.mix([(0, R.squeak(V, 900, 560, 0.13, 0.22)), (0.13, R.thump(V, 80, 0.3, 0.06, 1)), (0.13, R.modal(V, 290, 0.35, 0.11, 0.5)), (0.13, R.modal(V, 980, 0.25, 0.07, 0.7)), (0.13, R.burst(V, 0.08, 900, 4500, 0.02, 0.6)), (0.21, R.click(V, 0.7)), (0.21, R.modal(V, 1300, 0.08, 0.025, 0.45))])


def floor_fold():
    parts = [(0, R.click(V, 1)), (0, R.thump(V, 90, 0.25, 0.05, 0.9)), (0, R.modal(V, 1150, 0.25, 0.07, 0.7))]
    t, k = 0.09, 0
    while t < 1.86:
        a = 0.75 + 0.25 * t / 1.86
        parts += [(t, R.modal(V, (1720, 2050)[k % 2], 0.12, 0.028, a)), (t, R.click(V, 0.8 * a)), (t, R.thump(V, 130, 0.08, 0.018, 0.4 * a))]
        t += 0.155 - 0.05 * t / 1.86
        k += 1
    return R.mix(parts + [(0.1, R.squeak(V, 640, 400, 0.8, 0.16)), (1.0, R.squeak(V, 720, 430, 0.85, 0.2))], 1.95)


def lift_down():
    parts = [(0, R.click(V, 0.9)), (0, R.modal(V, 1500, 0.12, 0.03, 0.5))]
    for i in range(14):
        parts += [(0.1 + i * 0.123, R.modal(V, (2350, 2700)[i % 2], 0.06, 0.014, 0.8)), (0.1 + i * 0.123, R.click(V, 0.6))]
    return R.mix(parts, 1.82)


ITEMS = {
    "hand.rise": (hand_rise, 1.4),
    "hand.hit": (hand_hit, 1.6),
    "hand.slip": (hand_slip, 1.1),
    "hand.chime": (lambda: bell(D4 * 2, 0.9, 0.35, 2.6, 0.5), 1.5),
    "tower.strike": (lambda: bell(D4, 2.6, 1.1, 3.2, 0.7), 1.9),
    "bell.1": (lambda: bell(D4 * 3, 1.0, 0.4, 1.3, 0.6), 1.6),
    "bell.2": (lambda: bell(D4 * 4, 0.9, 0.35, 0.8, 0.6), 1.5),
    "chime.swat": (swat, 1.6),
    "chime.open": (door_open, 1.3),
    "chime.shut": (door_shut, 1.4),
    "floor.fold": (floor_fold, 1.3),
    "lift.down": (lift_down, 1.0),
}
parts, index, t = [], {}, 0.5
for name, (fn, g) in ITEMS.items():
    R.rng = np.random.default_rng(11)
    x = np.asarray(fn(), dtype=float)
    x *= 0.8 / np.max(np.abs(x))
    fade = min(len(x), 900)
    x[-fade:] *= np.linspace(1, 0, fade)
    index[f"{name}@C"] = {"t": round(t, 5), "d": round(len(x) / R.SR, 5), "g": g}
    parts.append((t, x))
    t += len(x) / R.SR + GAP
sheet = np.zeros(R.n_of(t + 0.2))
m = R.n_of(MARK)
sheet[m:m + 40] = 0.9
for at, x in parts:
    s = R.n_of(at)
    sheet[s:s + len(x)] += x
out = os.path.join(here, "..", "audio")
tmp = os.path.join(tempfile.mkdtemp(), "clock.wav")
R.write_wav(tmp, sheet)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-b:a", "128k", os.path.join(out, "clock.mp3")], check=True)
with open(os.path.join(out, "clock.json"), "w", encoding="utf-8", newline="\n") as f:
    json.dump({"mark": MARK, "sounds": index}, f, indent=0)
print(len(index), "sounds", round(t, 1), "s", os.path.getsize(os.path.join(out, "clock.mp3")), "bytes")
