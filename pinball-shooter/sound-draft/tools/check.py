import json
import os
import sys
import wave

import numpy as np
from scipy import signal

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "out")
meta = json.load(open(os.path.join(out, "timeline.json"), encoding="utf-8"))
SR = meta["sr"]


def read_wav(p):
    with wave.open(p) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float64) / 32768
        return x.reshape(-1, w.getnchannels())


def db(v):
    return 20 * np.log10(max(v, 1e-12))


def centroid(m):
    f, _, Z = signal.stft(m, SR, nperseg=4096, noverlap=2048)
    mag = np.abs(Z)
    e = mag.sum(axis=0)
    keep = e > np.percentile(e, 20)
    c = (f[:, None] * mag[:, keep]).sum(axis=0) / (mag[:, keep].sum(axis=0) + 1e-12)
    return float(np.median(c))


def onsets(m):
    hop = 128
    f, t, Z = signal.stft(m, SR, nperseg=1024, noverlap=1024 - hop, boundary=None)
    lm = np.log1p(200 * np.abs(Z))
    flux = np.maximum(0, np.diff(lm, axis=1)).sum(axis=0)
    flux = np.concatenate([[0], flux])
    base = signal.medfilt(flux, 31)
    thr = base + 0.5 * np.std(flux)
    pk, _ = signal.find_peaks(flux, height=thr, distance=3)
    return t[pk] - 1024 / 2 / SR + hop / SR


def groups(tl):
    pts = []
    for e in tl:
        if e["id"] == "rail.roll":
            continue
        ts = [e["t"]]
        if e.get("pre"):
            ts.append(e["t"] - e["pre"])
        pts += [(t, e["id"]) for t in ts]
    pts.sort()
    gs = []
    for t, i in pts:
        if gs and t - gs[-1][-1][0] < 0.03:
            gs[-1].append((t, i))
        else:
            gs.append([(t, i)])
    return gs


SOFT = {"shutter.rise", "piston.fire", "gauge.redline", "steam.vent", "wall.shutter.close", "wall.shutter.open", "boss.lift.up", "turntable.turn"}
res = {}
ok = True
for k in meta["variants"]:
    x = read_wav(os.path.join(out, f"pinball_sound_{k}.wav"))
    m = x.mean(axis=1)
    peak = db(np.max(np.abs(x)))
    rms = db(np.sqrt(np.mean(x ** 2)))
    nan = int(np.isnan(x).sum())
    clip = int((np.abs(x) >= 0.999).sum())
    dry = np.load(os.path.join(out, f"_dry_{k}.npy")).astype(np.float64).mean(axis=1)
    det = onsets(dry)
    gs = groups(meta["timeline"])
    miss = []
    soft_silent = []
    nsoft = 0
    for g in gs:
        t0 = g[0][0]
        if g[0][1] in SOFT or t0 < 0.02:
            nsoft += 1
            seg = dry[int((t0 + 0.02) * SR):int((t0 + 0.2) * SR)]
            if db(np.sqrt(np.mean(seg ** 2))) < -45:
                soft_silent.append(f"{t0:.3f} {g[0][1]}")
        elif not np.any(np.abs(det - t0) <= 0.015):
            miss.append(f"{t0:.3f} {g[0][1]}")
    res[k] = dict(peak_dbfs=round(peak, 2), rms_dbfs=round(rms, 2), nan=nan, clip=clip,
                  centroid_hz=round(centroid(m), 1), centroid_dry_hz=round(centroid(dry), 1),
                  groups=len(gs), soft=nsoft, hard_onset_miss=len(miss), miss=miss[:12], soft_silent=soft_silent)
    ok &= peak <= -1.0 and nan == 0 and clip == 0 and len(miss) <= 2 and not soft_silent

c = {k: res[k]["centroid_hz"] for k in res}
order_ok = c["B"] < c["A"] < c["C"]
ok &= order_ok
print(json.dumps(res, ensure_ascii=False, indent=1))
print("centroid order B<A<C:", order_ok, c)
print("CHECK_PASS" if ok else "CHECK_FAIL")
json.dump(dict(results=res, centroid_order_ok=order_ok, ok=bool(ok)), open(os.path.join(out, "check.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
