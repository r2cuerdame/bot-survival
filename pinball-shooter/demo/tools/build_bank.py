import importlib.util
import json
import os
import subprocess
import sys
import tempfile

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "..", "..", "sound-draft", "tools", "render.py")
spec = importlib.util.spec_from_file_location("pinball_render", src)
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)

GAP = 0.06
MARK = 0.05
ITEMS = []


def add(name, mat, fn, p=None):
    ITEMS.append((f"{name}@{mat}", lambda: fn(R.VARIANTS[mat], p or {})))


BOTH = ["flipper.up", "flipper.down", "flipper.hit", "sling.hit", "rail.hit", "drain", "shot.graze", "piston.fire",
        "piston.hit", "steam.vent", "boss.hit", "led.hp.tick", "boss.phase", "boss.down"]
ONLY_C = ["plunger.pull", "plunger.release", "plunger.hit", "gate.lane.pass", "rollover.01.pass", "drum.advance",
          "gauge.needle", "shutter.rise", "shutter.hit", "shutter.drop", "piston.break", "turntable.turn",
          "turntable.lock", "boss.lift.up", "scoop.catch", "scoop.eject", "wall.shutter.latch"]
for name in BOTH:
    for mat in "CB":
        add(name, mat, R.EVENTS[name], {"s": 1.0})
for name in ONLY_C:
    add(name, "C", R.EVENTS[name], {"s": 1.0})
for name in ("shutter.hit", "shutter.drop"):
    add(name + ".low", "C", R.EVENTS[name], {"s": 1.0, "low": True})
for n in (1, 2, 3):
    for mat in "CB":
        add(f"bumper.{n}", mat, R.EVENTS["bumper.hit"], {"n": n})
add("gauge.redline", "A", R.EVENTS["gauge.redline"])
add("wall.roll.close", "C", lambda V, p: R.roller(V, 1.0))
add("wall.roll.open", "C", lambda V, p: R.roller(V, 0.88))
for mat in "CB":
    add("knock", mat, lambda V, p: R.mix([(0, R.modal(V, V["knock_f"], 0.25, 0.08, 1.0)), (0, 0.5 * R.thump(V, V["knock_f"] * 0.4, 0.1, 0.02, 1.0))]))
if hasattr(R, "orgel_bed"):
    def orgel(V, p):
        full = R.orgel_bed(V, R.n_of(R.TOTAL))
        a, b = R.n_of(R.ORGEL[0]), R.n_of(R.ORGEL[2] + 0.4)
        return full[a:b]
    add("orgel", "C", orgel)

parts, index, t = [], {}, 0.5
for name, fn in ITEMS:
    R.rng = np.random.default_rng(11)
    x = np.asarray(fn(), dtype=float)
    peak = float(np.max(np.abs(x)))
    fade = min(len(x), 220)
    x[-fade:] *= np.linspace(1, 0, fade)
    gain = 0.8 / peak
    index[name] = {"t": round(t, 5), "d": round(len(x) / R.SR, 5), "g": round(1 / gain, 5)}
    parts.append((t, x * gain))
    t += len(x) / R.SR + GAP
sheet = np.zeros(R.n_of(t + 0.2))
m = R.n_of(MARK)
sheet[m:m + 40] = 0.9
for at, x in parts:
    s = R.n_of(at)
    sheet[s:s + len(x)] += x
out = os.path.join(here, "..", "audio")
tmp = os.path.join(tempfile.mkdtemp(), "bank.wav")
R.write_wav(tmp, sheet)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ac", "1", "-b:a", "128k", os.path.join(out, "bank.mp3")], check=True)
with open(os.path.join(out, "bank.json"), "w", encoding="utf-8", newline="\n") as f:
    json.dump({"mark": MARK, "sounds": index}, f, indent=0)
print(len(index), "sounds", round(t, 1), "s", os.path.getsize(os.path.join(out, "bank.mp3")), "bytes")
