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

mix = None
if "MIX" in meta["variants"]:
    b0, b1 = meta["mix"]["boss3_b"]
    win = {"pre_c": (0.0, 20.9), "jackpot_a": (21.0, 21.6), "boss3_b": (b0, 29.9)}
    ref = {"pre_c": "C", "jackpot_a": "A", "boss3_b": "B"}
    tol = {"pre_c": 0.05, "jackpot_a": 0.15, "boss3_b": 0.15}
    drys = {k: np.load(os.path.join(out, f"_dry_{k}.npy")).astype(np.float64).mean(axis=1) for k in ("A", "B", "C", "MIX")}
    fulls = {k: read_wav(os.path.join(out, f"pinball_sound_{k}.wav")).mean(axis=1) for k in ("B", "C", "MIX")}

    def seg_c(m, a, b):
        return round(centroid(m[int(a * SR):int(b * SR)]), 1)

    mix = {}
    for w, (a, b) in win.items():
        got = seg_c(drys["MIX"], a, b)
        want = seg_c(drys[ref[w]], a, b)
        mix[w] = dict(mix_dry_hz=got, ref=ref[w], ref_dry_hz=want, rel=round(abs(got - want) / want, 3), ok=abs(got - want) / want <= tol[w])
    full_pre = seg_c(fulls["MIX"], *win["pre_c"])
    full_b3 = seg_c(fulls["MIX"], *win["boss3_b"])
    mix["full_pre_hz"] = full_pre
    mix["full_boss3_hz"] = full_b3
    mix["full_c_boss3_hz"] = seg_c(fulls["C"], *win["boss3_b"])
    mix["full_b_boss3_hz"] = seg_c(fulls["B"], *win["boss3_b"])
    mix["drop_ok"] = bool(full_b3 < mix["full_c_boss3_hz"] and full_b3 < full_pre)
    o0, o1, o2 = meta["mix"]["orgel"]
    rms_orgel = db(np.sqrt(np.mean(fulls["MIX"][int((o0 + 0.2) * SR):int(o1 * SR)] ** 2)))
    rms_c_same = db(np.sqrt(np.mean(fulls["C"][int((o0 + 0.2) * SR):int(o1 * SR)] ** 2)))
    tail = fulls["MIX"][int((o2 + 0.4) * SR):int(36.9 * SR)]
    mix["orgel_rms_dbfs"] = round(rms_orgel, 2)
    mix["c_same_window_rms_dbfs"] = round(rms_c_same, 2)
    mix["orgel_audible_ok"] = bool(rms_orgel - rms_c_same >= 3.0)
    mix["after_stop_rms_dbfs"] = round(db(np.sqrt(np.mean(tail ** 2))), 2)
    mix_ok = all(v["ok"] for v in mix.values() if isinstance(v, dict)) and mix["drop_ok"] and mix["orgel_audible_ok"]
    mix["ok"] = bool(mix_ok)
    ok &= mix_ok

print(json.dumps(res, ensure_ascii=False, indent=1))
print("centroid order B<A<C:", order_ok, c)
if mix:
    print("MIX sections:", json.dumps(mix, ensure_ascii=False))
print("CHECK_PASS" if ok else "CHECK_FAIL")
json.dump(dict(results=res, centroid_order_ok=order_ok, mix=mix, ok=bool(ok)), open(os.path.join(out, "check.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
