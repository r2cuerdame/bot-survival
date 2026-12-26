import json
import os
import sys
import wave

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d

SR = 44100
TAU = 2 * np.pi

VARIANTS = {
    "A": dict(
        title="A 황동 공방 (3400K 텅스텐)",
        fs=1.0, decay=1.0, bright=0.55, lp=6500, ratios=[1.0, 2.32, 4.25, 6.63, 9.38],
        rt60=0.9, revmix=0.15, revlp=5000, hum_f=55.0, hum_db=0.0, knock_f=230.0,
        diesel_f=48.0, whistle_f=440.0, hiss_lo=2200, hiss_hi=7000,
    ),
    "B": dict(
        title="B 주철 용광로 (심야 적열)",
        fs=0.66, decay=0.7, bright=0.32, lp=3000, ratios=[1.0, 1.59, 2.14, 2.65, 3.16],
        rt60=1.9, revmix=0.24, revlp=2200, hum_f=41.0, hum_db=2.0, knock_f=150.0,
        diesel_f=36.0, whistle_f=294.0, hiss_lo=1400, hiss_hi=4200,
    ),
    "C": dict(
        title="C 강철 크로노미터 (6200K 천창)",
        fs=1.52, decay=1.6, bright=0.8, lp=13000, ratios=[1.0, 2.76, 5.40, 8.93, 13.34],
        rt60=1.2, revmix=0.17, revlp=9000, hum_f=73.0, hum_db=-3.0, knock_f=340.0,
        diesel_f=60.0, whistle_f=698.0, hiss_lo=3500, hiss_hi=11000,
    ),
}

rng = np.random.default_rng(11)


def n_of(d):
    return max(1, int(round(d * SR)))


def tvec(d):
    return np.arange(n_of(d)) / SR


def sos_filter(x, kind, f, order=2):
    nyq = SR / 2 - 100
    if kind == "bandpass":
        lo, hi = max(20.0, f[0]), min(nyq, f[1])
        if hi <= lo * 1.05:
            hi = min(nyq, lo * 1.2)
        sos = signal.butter(order, [lo, hi], "bandpass", fs=SR, output="sos")
    else:
        sos = signal.butter(order, min(nyq, max(20.0, f)), kind, fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def lp(x, f, order=2):
    return sos_filter(x, "lowpass", f, order)


def hp(x, f, order=2):
    return sos_filter(x, "highpass", f, order)


def bp(x, lo, hi, order=2):
    return sos_filter(x, "bandpass", (lo, hi), order)


def attack(n, a=0.0006):
    return 1 - np.exp(-np.arange(n) / (a * SR))


def modal(V, f0, dur, decay, amp=1.0, jitter=0.03, bright=None):
    f0 = f0 * V["fs"] * (1 + rng.uniform(-jitter, jitter))
    t = tvec(dur)
    b = V["bright"] if bright is None else bright
    out = np.zeros_like(t)
    for k, r in enumerate(V["ratios"]):
        f = f0 * r
        if f > SR * 0.45:
            break
        d = decay * V["decay"] / (1 + 0.8 * k)
        out += (b ** k) * np.sin(TAU * f * t + rng.uniform(0, TAU)) * np.exp(-t / d)
    out *= attack(len(t))
    out = lp(out, V["lp"] * 1.5)
    m = np.max(np.abs(out)) or 1.0
    return amp * out / m


def burst(V, dur, lo, hi, tau, amp=1.0, a=0.0005):
    t = tvec(dur)
    x = bp(rng.standard_normal(len(t)), lo, min(hi, V["lp"] * 1.6))
    x *= np.exp(-t / tau) * attack(len(t), a)
    m = np.max(np.abs(x)) or 1.0
    return amp * x / m


def thump(V, f, dur, tau, amp=1.0, sweep=1.8):
    t = tvec(dur)
    f = f * (0.85 + 0.15 * V["fs"])
    inst = f * (1 + (sweep - 1) * np.exp(-t / 0.012))
    x = np.sin(TAU * np.cumsum(inst) / SR) * np.exp(-t / tau) * attack(len(t), 0.0008)
    return amp * x


def click(V, amp=1.0, lo=1500, hi=9000):
    return burst(V, 0.006, lo, hi, 0.0012, amp, a=0.0001)


def mix(parts, dur=None):
    end = max(n_of(o) + len(x) for o, x in parts) if dur is None else n_of(dur)
    out = np.zeros(end)
    for o, x in parts:
        s = n_of(o) if o > 0 else 0
        e = min(end, s + len(x))
        out[s:e] += x[: e - s]
    return out


def squeak(V, f0, f1, dur, amp=0.3):
    t = tvec(dur)
    f = (f0 + (f1 - f0) * t / dur) * (0.7 + 0.3 * V["fs"])
    wob = 1 + 0.04 * np.sin(TAU * 23 * t)
    x = np.sin(TAU * np.cumsum(f * wob) / SR) + 0.3 * np.sin(2 * TAU * np.cumsum(f * wob) / SR)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7
    return amp * lp(x * env, V["lp"])


def teeth(V, dur, rate0, rate1, f, amp, decay=0.03):
    parts = []
    t = 0.0
    while t < dur:
        r = rate0 + (rate1 - rate0) * t / dur
        parts.append((t, mix([(0, 0.6 * click(V, amp)), (0, modal(V, f, 0.08, decay, amp * 0.7, jitter=0.02))])))
        t += 1.0 / r * (1 + rng.uniform(-0.08, 0.08))
    return mix(parts, dur + 0.1)


def ev_plunger_pull(V, p):
    parts = []
    for k in range(10):
        parts.append((k * 0.1, mix([(0, 0.5 * click(V, 0.6)), (0, modal(V, 820 * (1 + 0.045 * k), 0.08, 0.025, 0.45))])))
    return mix(parts)


def ev_plunger_release(V, p):
    return mix([(0, burst(V, 0.12, V["hiss_lo"], V["hiss_hi"], 0.04, 0.5)), (0, squeak(V, 900, 500, 0.08, 0.12))])


def ev_plunger_hit(V, p):
    s = p.get("s", 0.8)
    a = 0.5 + 0.5 * s
    return mix([
        (0, thump(V, 95, 0.2, 0.05, a)),
        (0, modal(V, 520, 0.7, 0.35, a * 0.8)),
        (0.004, modal(V, 1310, 0.9, 0.5, a * 0.25)),
        (0, click(V, a)),
    ])


def ev_gate_pass(V, p):
    return mix([(0, click(V, 0.5)), (0, modal(V, 2400, 0.12, 0.04, 0.35)), (0.09, modal(V, 2350, 0.06, 0.02, 0.12))])


def ev_rollover(V, p):
    return mix([(0, click(V, 0.45, 3000, 10000)), (0.016, click(V, 0.5, 900, 4000)), (0.016, modal(V, 1700, 0.05, 0.012, 0.25))])


def ev_flipper_up(V, p):
    t = tvec(0.04)
    coil = np.sign(np.sin(TAU * 120 * t)) * np.exp(-t / 0.015)
    return mix([
        (0, click(V, 0.9)),
        (0, thump(V, 115, 0.09, 0.025, 0.8)),
        (0, 0.18 * lp(coil, 2000)),
        (0.002, modal(V, 690, 0.18, 0.06, 0.45)),
    ])


def ev_flipper_down(V, p):
    return mix([(0, lp(burst(V, 0.05, 200, 1500, 0.012, 0.35), 900)), (0, thump(V, 160, 0.06, 0.015, 0.25))])


def ev_flipper_hit(V, p):
    s = p.get("s", 0.7)
    return mix([
        (0, lp(burst(V, 0.06, 150, 2500, 0.01, 0.7 * (0.5 + 0.5 * s)), 1600)),
        (0, modal(V, 900, 0.2, 0.07, 0.5 * s)),
        (0, thump(V, 140, 0.07, 0.02, 0.5)),
    ])


def ev_sling(V, p):
    return mix([(0, click(V, 1.0, 2000, 11000)), (0, burst(V, 0.04, 1000, 6000, 0.008, 0.6)), (0.001, modal(V, 1100, 0.12, 0.04, 0.5)), (0, thump(V, 130, 0.06, 0.015, 0.5))])


BUMPER_NOTE = {1: 220.0, 2: 261.63, 3: 329.63}


def ev_bumper(V, p):
    f = BUMPER_NOTE[p["n"]]
    return mix([
        (0, thump(V, 120, 0.12, 0.03, 0.7)),
        (0, click(V, 0.7)),
        (0.001, modal(V, f, 0.6, 0.3, 0.75, jitter=0.004, bright=V["bright"] * 0.8)),
        (0.01, burst(V, 0.09, V["hiss_lo"] * 1.3, V["hiss_hi"] * 1.3, 0.03, 0.35, a=0.004)),
    ])


def ev_drum_advance(V, p):
    rat = teeth(V, 1.05, 22, 30, 190, 0.45, 0.04)
    return mix([
        (0, rat),
        (0, 0.25 * lp(rng.standard_normal(n_of(1.05)) * np.linspace(0.6, 1, n_of(1.05)), 180)),
        (1.05, thump(V, 55, 0.6, 0.18, 1.0, sweep=1.4)),
        (1.05, modal(V, 140, 0.9, 0.45, 0.6)),
        (1.05, click(V, 0.6, 600, 4000)),
    ])


def ev_gauge_tick(V, p):
    return mix([(0, click(V, 0.25, 3000, 12000)), (0, modal(V, 2600, 0.05, 0.015, 0.15)), (0.15, click(V, 0.12, 3000, 12000))])


def ev_gauge_redline(V, p):
    d = 0.6
    t = tvec(d)
    f = V["whistle_f"] * (1 - 0.1 * np.exp(-t / 0.05)) * (1 + 0.004 * np.sin(TAU * 5.5 * t))
    ph = TAU * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.22 * np.sin(3 * ph) + 0.35 * np.sin(1.26 * ph)
    breath = bp(rng.standard_normal(len(t)), V["whistle_f"] * 0.8, V["whistle_f"] * 4)
    env = np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.12)
    x = (0.6 * tone / 2.0 + 0.25 * breath / (np.max(np.abs(breath)) or 1)) * env
    return mix([(0, lp(x, V["lp"] * 1.2)), (0, burst(V, 0.3, V["hiss_lo"], V["hiss_hi"], 0.15, 0.2, a=0.01))])


def ev_shutter_rise(V, p):
    d = 0.267
    t = tvec(d)
    slide = bp(rng.standard_normal(len(t)), 1500, 5000) * (0.6 + 0.4 * np.sin(TAU * 60 * t) ** 2) * np.sin(np.pi * t / d)
    slide = 0.3 * slide / (np.max(np.abs(slide)) or 1)
    return mix([(0, slide), (d, click(V, 0.5)), (d, modal(V, 1600, 0.08, 0.025, 0.35))])


def ev_shutter_hit(V, p):
    s = p.get("s", 0.7)
    f = 1250 * (0.891 if p.get("low") else 1.0)
    return mix([(0, modal(V, f, 0.6, 0.3, 0.4 + 0.5 * s)), (0, click(V, 0.5))])


def ev_shutter_drop(V, p):
    k = 0.891 if p.get("low") else 1.0
    return mix([
        (0, modal(V, 600 * k, 0.35, 0.15, 0.7)),
        (0, burst(V, 0.08, 400, 5000, 0.02, 0.4)),
        (0.09, modal(V, 450 * k, 0.3, 0.12, 0.6)),
        (0.09, thump(V, 110, 0.08, 0.02, 0.4)),
        (0.183, click(V, 0.6, 800, 5000)),
        (0.183, modal(V, 1500 * k, 0.06, 0.02, 0.3)),
    ])


def ev_piston_fire(V, p):
    return mix([
        (0, squeak(V, 2100, 2600, 0.14, 0.18)),
        (0.3, burst(V, 0.18, 500, 6000, 0.05, 0.8, a=0.002)),
        (0.3, thump(V, 90, 0.08, 0.02, 0.4)),
        (0.31, modal(V, 3000, 0.25, 0.1, 0.35)),
    ])


def ev_piston_hit(V, p):
    s = p.get("s", 0.7)
    return mix([(0, modal(V, 700, 0.5, 0.22, 0.5 + 0.45 * s)), (0, thump(V, 100, 0.1, 0.025, 0.6)), (0, click(V, 0.6))])


def ev_piston_break(V, p):
    return mix([
        (0, burst(V, 0.3, V["hiss_lo"] * 0.8, V["hiss_hi"], 0.12, 0.55, a=0.01)),
        (0.18, modal(V, 380, 0.5, 0.22, 0.8)),
        (0.18, thump(V, 80, 0.15, 0.04, 0.7)),
        (0.33, click(V, 0.6, 700, 4000)),
    ])


def ev_shot_graze(V, p):
    t = tvec(0.15)
    f = 4200 * V["fs"] ** 0.5 * (1 + 0.15 * np.exp(-t / 0.02))
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.05) * attack(len(t))
    return mix([(0, 0.35 * x), (0, burst(V, 0.06, 5000, 12000, 0.015, 0.2))])


def ev_turntable_turn(V, p):
    return mix([(0, teeth(V, 0.9, 34, 34, 1500, 0.22, 0.02)), (0.05, squeak(V, 1100, 1300, 0.8, 0.1))])


def ev_turntable_lock(V, p):
    return mix([(0, click(V, 0.7)), (0, modal(V, 1800, 0.08, 0.03, 0.4))])


def ev_steam_vent(V, p):
    d = 1.0
    t = tvec(d)
    env = np.minimum(1, t / 0.05) * np.where(t < 0.8, 1.0, np.maximum(0, (d - t) / 0.2))
    hiss = bp(rng.standard_normal(len(t)), V["hiss_lo"] * 0.7, V["hiss_hi"] * 1.4) * env
    rum = lp(rng.standard_normal(len(t)), 120, 4) * env
    return 0.55 * hiss / (np.max(np.abs(hiss)) or 1) + 0.6 * rum / (np.max(np.abs(rum)) or 1)


def ev_boss_lift_up(V, p):
    d = 2.0
    t = tvec(d)
    f = 55 + 40 * (t / d)
    ph = TAU * np.cumsum(f) / SR
    hum = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)
    whine = 0.12 * np.sin(TAU * np.cumsum(600 + 300 * t / d) / SR * (0.7 + 0.3 * V["fs"]))
    env = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.08 + 0.2)
    x = (0.35 * hum / 1.8 + whine + 0.1 * lp(rng.standard_normal(len(t)), 400)) * env
    return mix([(0, x), (0, teeth(V, 0.4, 16, 16, 300, 0.25)), (1.95, thump(V, 70, 0.3, 0.08, 0.7)), (1.95, modal(V, 260, 0.4, 0.2, 0.45))])


def ev_boss_hit(V, p):
    s = p.get("s", 0.8)
    return mix([
        (0, thump(V, 70, 0.3, 0.07, 0.9)),
        (0, modal(V, 300, 0.7, 0.3, 0.5 + 0.45 * s)),
        (0, burst(V, 0.1, 300, 5000, 0.025, 0.5)),
        (0, click(V, 0.8)),
    ])


def ev_led_tick(V, p):
    return mix([(0, click(V, 0.35, 900, 4000)), (0.012, click(V, 0.2, 4000, 12000))])


def ev_boss_phase(V, p):
    return mix([
        (0, click(V, 0.7)), (0, modal(V, 800, 0.15, 0.05, 0.55)),
        (0.2, click(V, 0.7)), (0.2, modal(V, 760, 0.15, 0.05, 0.55)),
        (0.55, thump(V, 60, 0.4, 0.1, 1.0, sweep=1.5)), (0.55, modal(V, 200, 0.6, 0.3, 0.6)),
        (0.2, burst(V, 0.32, V["hiss_lo"], V["hiss_hi"], 0.12, 0.35, a=0.01)),
    ])


def ev_boss_down(V, p):
    d = 1.25
    t = tvec(d)
    f = 95 - 40 * (t / d)
    ph = TAU * np.cumsum(f) / SR
    hum = (np.sin(ph) + 0.5 * np.sin(2 * ph)) * np.minimum(1, t / 0.2) * np.minimum(1, (d - t) / 0.1)
    return mix([
        (0, modal(V, 520, 0.3, 0.1, 0.25)),
        (0.45, 0.3 * hum / 1.5),
        (1.7, thump(V, 55, 0.5, 0.15, 1.0, sweep=1.4)),
        (1.7, modal(V, 170, 0.8, 0.4, 0.55)),
        (1.7, burst(V, 0.4, V["hiss_lo"] * 0.6, V["hiss_hi"] * 0.8, 0.15, 0.25, a=0.01)),
    ])


def ev_scoop_catch(V, p):
    parts = [(0, thump(V, 90, 0.15, 0.04, 0.8)), (0, modal(V, 500, 0.3, 0.12, 0.5))]
    t = 0.05
    gap = 0.012
    while t < 0.2:
        parts.append((t, click(V, 0.25 * (1 - t / 0.25), 1500, 7000)))
        t += gap
        gap *= 1.12
    return mix(parts)


def ev_scoop_eject(V, p):
    return mix([(0, thump(V, 120, 0.1, 0.03, 0.7)), (0, click(V, 0.8)), (0, modal(V, 600, 0.2, 0.06, 0.45))])


def roller(V, d, reverse=False):
    x = teeth(V, d, 46, 40, 250, 0.3, 0.03)
    t = tvec(d + 0.1)
    corr = bp(rng.standard_normal(len(t)), 400, 2500) * (0.5 + 0.5 * np.abs(np.sin(TAU * 23 * t)))
    corr = 0.25 * corr / (np.max(np.abs(corr)) or 1)
    env = np.minimum(1, t / 0.05) * np.minimum(1, np.maximum(0, (d + 0.1 - t) / 0.1))
    return (x + corr) * env


def ev_wall_close(V, p):
    d = 1.0
    l = roller(V, d)
    r = roller(V, d)
    n = len(l)
    xl = np.linspace(50, 270, n)
    xr = np.linspace(490, 270, n)
    return stereo_pan(l, xl) + stereo_pan(r, xr)


def ev_wall_open(V, p):
    d = 0.88
    l = roller(V, d)
    r = roller(V, d)
    n = len(l)
    st = stereo_pan(l, np.linspace(270, 50, n)) + stereo_pan(r, np.linspace(270, 490, n))
    end = stereo_pan(mix([(0, click(V, 0.6)), (0, modal(V, 900, 0.1, 0.03, 0.35))]), 270)
    return mix_st([(0, st), (d + 0.12, end)])


def ev_wall_latch(V, p):
    parts = [
        (0, thump(V, 60, 0.4, 0.1, 1.0, sweep=1.5)),
        (0, modal(V, 260, 0.8, 0.4, 0.75)),
        (0, click(V, 0.9, 600, 5000)),
    ]
    behind = []
    for t0 in (0.25, 0.55, 0.72, 1.05, 1.3):
        behind.append((t0, modal(V, 900 * rng.uniform(0.85, 1.15), 0.3, 0.12, 0.6)))
        behind.append((t0, click(V, 0.6)))
    tc = 0.4
    while tc < 1.05:
        behind.append((tc, click(V, rng.uniform(0.1, 0.3), 2000, 7000)))
        tc += rng.uniform(0.01, 0.035)
    b = lp(mix(behind, 1.6), 1400, 4) * 0.45
    return mix([(0, mix(parts)), (0.15, b)])


def ev_rail_hit(V, p):
    s = p.get("s", 0.6)
    return mix([(0, modal(V, 2000, 0.25, 0.12, 0.2 + 0.5 * s)), (0, click(V, 0.3))])


def ev_drain(V, p):
    parts = []
    t = 0.0
    gap = 0.07
    while t < 0.3:
        parts.append((t, modal(V, 1400, 0.05, 0.015, 0.25)))
        t += gap
        gap *= 0.8
    parts.append((0.32, thump(V, 110, 0.12, 0.03, 0.6)))
    parts.append((0.35, burst(V, 0.25, V["hiss_lo"], V["hiss_hi"], 0.08, 0.35, a=0.01)))
    return mix(parts)


EVENTS = {
    "plunger.pull": ev_plunger_pull,
    "plunger.release": ev_plunger_release,
    "plunger.hit": ev_plunger_hit,
    "gate.lane.pass": ev_gate_pass,
    "rollover.01.pass": ev_rollover,
    "flipper.up": ev_flipper_up,
    "flipper.down": ev_flipper_down,
    "flipper.hit": ev_flipper_hit,
    "sling.hit": ev_sling,
    "bumper.hit": ev_bumper,
    "drum.advance": ev_drum_advance,
    "gauge.needle": ev_gauge_tick,
    "gauge.redline": ev_gauge_redline,
    "shutter.rise": ev_shutter_rise,
    "shutter.hit": ev_shutter_hit,
    "shutter.drop": ev_shutter_drop,
    "piston.fire": ev_piston_fire,
    "piston.hit": ev_piston_hit,
    "piston.break": ev_piston_break,
    "shot.graze": ev_shot_graze,
    "turntable.turn": ev_turntable_turn,
    "turntable.lock": ev_turntable_lock,
    "steam.vent": ev_steam_vent,
    "boss.lift.up": ev_boss_lift_up,
    "boss.hit": ev_boss_hit,
    "led.hp.tick": ev_led_tick,
    "boss.phase": ev_boss_phase,
    "boss.down": ev_boss_down,
    "scoop.catch": ev_scoop_catch,
    "scoop.eject": ev_scoop_eject,
    "wall.shutter.close": ev_wall_close,
    "wall.shutter.latch": ev_wall_latch,
    "wall.shutter.open": ev_wall_open,
    "rail.hit": ev_rail_hit,
    "drain": ev_drain,
}

PRE = {"piston.fire": 0.3}


def pan_gains(x):
    p = np.clip(-0.6 + 1.2 * (np.asarray(x, dtype=float) - 20) / 500, -0.6, 0.6)
    a = (p + 1) * np.pi / 4
    return np.cos(a), np.sin(a)


def stereo_pan(m, x):
    gl, gr = pan_gains(x)
    return np.stack([m * gl, m * gr], axis=1)


def mix_st(parts, dur=None):
    end = max(n_of(o) + len(x) for o, x in parts) if dur is None else n_of(dur)
    out = np.zeros((end, 2))
    for o, x in parts:
        s = n_of(o) if o > 0 else 0
        e = min(end, s + len(x))
        out[s:e] += x[: e - s]
    return out


def roll(V, d, v0, v1, x0, x1):
    t = tvec(d)
    v = np.linspace(v0, v1, len(t))
    base = rng.standard_normal(len(t))
    cut = 300 + v * 1.2
    x = np.zeros_like(t)
    seg = 2048
    for i in range(0, len(t), seg):
        c = float(np.mean(cut[i:i + seg]))
        x[i:i + seg] = bp(base[i:i + seg] if i == 0 else base[max(0, i - 256):i + seg], c * 0.5, c * 1.6)[-len(base[i:i + seg]):]
    rot = v / (TAU * 9)
    am = 0.75 + 0.25 * np.sin(TAU * np.cumsum(rot) / SR)
    env = np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.05)
    g = np.clip(v / 1400, 0.1, 1.0) * 0.16
    m = x * am * env * g / (np.std(x) * 3 or 1)
    return stereo_pan(m, np.linspace(x0, x1, len(t)))


SCRIPT = [
    (0.00, "plunger.pull", 507, {}),
    (1.05, "plunger.release", 507, {}),
    (1.083, "plunger.hit", 507, {"s": 0.9}),
    ("roll", 1.10, 0.45, 1500, 1300, 507, 507),
    (1.52, "gate.lane.pass", 507, {}),
    ("roll", 1.55, 0.50, 1300, 1000, 507, 430),
    (2.05, "rollover.01.pass", 430, {}),
    (2.15, "shutter.rise", 170, {}),
    (2.22, "shutter.rise", 270, {}),
    (2.29, "shutter.rise", 370, {}),
    ("roll", 2.10, 0.55, 1000, 800, 430, 300),
    (2.70, "bumper.hit", 200, {"n": 1}),
    (2.92, "bumper.hit", 340, {"n": 2}),
    (3.12, "bumper.hit", 270, {"n": 3}),
    (3.36, "bumper.hit", 200, {"n": 1}),
    (3.56, "bumper.hit", 340, {"n": 2}),
    (3.74, "bumper.hit", 270, {"n": 3}),
    (4.02, "rail.hit", 60, {"s": 0.7}),
    ("roll", 4.05, 0.50, 800, 700, 60, 118),
    (4.58, "sling.hit", 118, {}),
    ("roll", 4.62, 0.40, 700, 500, 118, 230),
    (5.05, "flipper.up", 168, {}),
    (5.07, "flipper.hit", 200, {"s": 0.9}),
    (5.35, "flipper.down", 168, {}),
    (5.45, "shutter.hit", 170, {"s": 0.6}),
    (5.47, "shutter.drop", 170, {}),
    (5.65, "gauge.needle", 60, {}),
    ("roll", 5.50, 0.80, 900, 600, 170, 330),
    (6.40, "flipper.up", 372, {}),
    (6.42, "flipper.hit", 340, {"s": 0.8}),
    (6.62, "flipper.down", 372, {}),
    (6.95, "shutter.hit", 370, {"s": 0.8}),
    (6.97, "shutter.drop", 370, {}),
    (7.15, "gauge.needle", 60, {}),
    ("roll", 7.00, 0.75, 900, 600, 370, 210),
    (7.80, "flipper.up", 168, {}),
    (7.82, "flipper.hit", 210, {"s": 1.0}),
    (8.02, "flipper.down", 168, {}),
    (8.30, "shutter.hit", 270, {"s": 1.0}),
    (8.32, "shutter.drop", 270, {}),
    (8.50, "gauge.needle", 60, {}),
    (8.70, "drum.advance", 270, {}),
    (10.05, "piston.fire", 150, {}),
    (10.75, "flipper.up", 372, {}),
    (10.77, "flipper.hit", 330, {"s": 0.8}),
    (10.95, "flipper.down", 372, {}),
    (11.25, "piston.hit", 150, {"s": 0.8}),
    (11.45, "piston.fire", 390, {}),
    (11.70, "shot.graze", 300, {}),
    (12.05, "piston.hit", 150, {"s": 0.6}),
    (12.35, "bumper.hit", 200, {"n": 1}),
    (12.80, "piston.break", 150, {}),
    (13.05, "gauge.needle", 60, {}),
    (13.55, "flipper.up", 168, {}),
    (13.57, "flipper.hit", 200, {"s": 0.9}),
    (13.80, "flipper.down", 168, {}),
    (14.00, "piston.fire", 390, {}),
    (14.20, "piston.hit", 390, {"s": 1.0}),
    (14.60, "piston.hit", 390, {"s": 0.7}),
    (14.85, "rail.hit", 470, {"s": 0.5}),
    (15.20, "piston.break", 390, {}),
    (15.45, "gauge.needle", 60, {}),
    (15.65, "drum.advance", 270, {}),
    (17.05, "turntable.turn", 230, {}),
    (17.95, "turntable.lock", 390, {}),
    (18.30, "shutter.hit", 270, {"s": 0.8, "low": True}),
    (18.32, "shutter.drop", 270, {"low": True}),
    (18.50, "gauge.needle", 60, {}),
    (18.65, "turntable.turn", 230, {}),
    (19.55, "turntable.lock", 390, {}),
    (19.80, "shutter.drop", 200, {"low": True}),
    (19.95, "gauge.needle", 60, {}),
    (20.35, "shutter.drop", 340, {"low": True}),
    (20.50, "gauge.needle", 60, {}),
    (20.80, "shutter.drop", 270, {"low": True}),
    (21.00, "gauge.redline", 60, {}),
    (21.90, "steam.vent", 270, {}),
    (23.00, "boss.lift.up", 270, {}),
]

BOSS_HITS = [25.30, 25.70, 26.00, 26.90, 27.20, 27.50, 28.30, 28.60, 28.90, 29.15]
for i, th in enumerate(BOSS_HITS):
    xs = 220 + 100 * ((i * 37) % 10) / 10
    SCRIPT.append((th, "boss.hit", xs, {"s": 0.6 + 0.4 * ((i * 3) % 4) / 3}))
    SCRIPT.append((th + 0.04, "led.hp.tick", 368 - i * 20, {}))
SCRIPT += [
    (26.30, "boss.phase", 270, {}),
    (27.80, "boss.phase", 270, {}),
    (25.10, "flipper.up", 372, {}), (25.12, "flipper.hit", 330, {"s": 0.9}), (25.30, "flipper.down", 372, {}),
    (26.70, "flipper.up", 168, {}), (26.72, "flipper.hit", 210, {"s": 0.8}), (26.92, "flipper.down", 168, {}),
    (28.10, "flipper.up", 372, {}), (28.12, "flipper.hit", 330, {"s": 1.0}), (28.30, "flipper.down", 372, {}),
    (29.30, "boss.down", 270, {}),
    (31.50, "scoop.catch", 60, {}),
    (31.90, "wall.shutter.close", 270, {}),
    (32.90, "wall.shutter.latch", 270, {}),
    (34.60, "wall.shutter.open", 270, {}),
    (35.65, "scoop.eject", 60, {}),
]

GAUGE_STEPS = [(5.65, 0.11), (7.15, 0.22), (8.50, 0.33), (13.05, 0.50), (15.45, 0.66), (18.50, 0.75), (19.95, 0.83), (20.50, 0.92), (21.00, 1.0)]
DIESEL = [(25.0, 6.0), (26.3, 8.0), (27.8, 11.0), (29.3, 11.0), (29.75, 0.0)]
TOTAL = 37.0


def gauge_curve(t):
    target = np.zeros_like(t)
    for ts, g in GAUGE_STEPS:
        target[t >= ts] = g
    target[t >= 22.8] = 0.55
    target[t >= 29.5] = 0.25
    target[t >= 31.8] = 0.12
    a = 1 - np.exp(-1 / (0.4 * SR))
    return signal.lfilter([a], [1, a - 1], target, zi=[0.0])[0]


def boiler_bed(V, n):
    t = np.arange(n) / SR
    g = gauge_curve(t)
    f = V["hum_f"] * (1 + 0.04 * g)
    ph = TAU * np.cumsum(f) / SR
    hum = np.sin(ph) + 0.6 * np.sin(2 * ph + 0.3) + 0.35 * np.sin(3 * ph + 1.1) + 0.2 * np.sin(5 * ph)
    hum *= 1 + 0.15 * np.sin(TAU * 0.31 * t)
    rum = lp(rng.standard_normal(n), 160, 4)
    rum /= np.std(rum) * 4
    hiss = bp(rng.standard_normal(n), V["hiss_lo"], V["hiss_hi"])
    hiss /= np.std(hiss) * 4
    lvl = 10 ** ((-34 + 18 * g + V["hum_db"]) / 20)
    bed = (0.5 * hum / 2.2 + 0.6 * rum + 0.12 * g * hiss) * lvl * 3.0
    knocks = []
    tk = 0.6
    while tk < TOTAL - 1:
        gi = g[min(n - 1, int(tk * SR))]
        knocks.append((tk, gi))
        tk += 2.0 - 1.5 * gi + rng.uniform(-0.08, 0.08)
    out = bed
    for tk, gi in knocks:
        k = mix([(0, modal(V, V["knock_f"], 0.25, 0.08, 1.0)), (0, 0.5 * thump(V, V["knock_f"] * 0.4, 0.1, 0.02, 1.0))])
        amp = 10 ** ((-30 + 12 * gi) / 20) * 2.2
        s = int(tk * SR)
        e = min(n, s + len(k))
        out[s:e] += amp * k[: e - s]
    return out, g


def diesel_bed(V, n):
    t = np.arange(n) / SR
    rate = np.zeros(n)
    for (t0, r0), (t1, r1) in zip(DIESEL, DIESEL[1:]):
        m = (t >= t0) & (t < t1)
        if t1 - t0 > 0.6:
            rate[m] = r0
        else:
            rate[m] = r0 + (r1 - r0) * (t[m] - t0) / (t1 - t0)
    a = 1 - np.exp(-1 / (0.25 * SR))
    rate = signal.lfilter([a], [1, a - 1], rate, zi=[0.0])[0]
    phase = np.cumsum(rate) / SR
    fires = np.nonzero(np.diff(np.floor(phase)) > 0)[0]
    out = np.zeros(n)
    pulse_t = tvec(0.12)
    for i, s in enumerate(fires):
        r = rate[s]
        if r < 0.5:
            continue
        p = np.sin(TAU * V["diesel_f"] * pulse_t * (1 + 0.5 * np.exp(-pulse_t / 0.01))) * np.exp(-pulse_t / 0.035)
        p += 0.25 * bp(rng.standard_normal(len(pulse_t)), 800, 4000) * np.exp(-pulse_t / 0.01)
        amp = 0.22 * min(1.0, r / 6.0) * (1.0 if i % 2 == 0 else 0.8)
        e = min(n, s + len(p))
        out[s:e] += amp * p[: e - s]
    return out

NOTE = {"A": 0, "Bb": 1, "B": 2, "C": 3, "D": 5, "E": 7, "F": 8, "G": 10}


def hz(name, octave):
    return 55.0 * 2 ** (octave - 1 + NOTE[name] / 12)


CHORDS = {
    "Am": ("A", ["A", "C", "E"]), "F": ("F", ["F", "A", "C"]), "C": ("C", ["C", "E", "G"]),
    "G": ("G", ["G", "B", "D"]), "Bb": ("Bb", ["Bb", "D", "F"]), "E": ("E", ["E", "G", "B"]),
    "AM": ("A", ["A", "C", "E"]),
}


def pluck_bass(f, d):
    t = tvec(d)
    x = signal.sawtooth(TAU * f * t) * np.exp(-t / 0.18) * attack(len(t), 0.003)
    return lp(x, 600) * 0.5


def pad(fs, d):
    t = tvec(d)
    x = sum(signal.sawtooth(TAU * f * t * (1 + det)) for f in fs for det in (-0.004, 0.004))
    env = np.minimum(1, t / 0.25) * np.minimum(1, (d - t) / 0.25)
    return lp(x * env, 1400) * 0.06


def music_bed(V, n):
    bpm = 112.0
    beat = 60.0 / bpm
    out = np.zeros(n)
    t = np.arange(n) / SR
    g = gauge_curve(t)
    plan = [(1.1, 21.0, ["Am", "F", "C", "G"], 2), (25.0, 29.3, ["Am", "Bb", "Am", "E"], 4)]
    for t0, t1, prog, sub in plan:
        bar = 4 * beat
        k = 0
        tb = t0
        while tb < t1 - 0.05:
            root, tones = CHORDS[prog[k % len(prog)]]
            gi = g[min(n - 1, int(tb * SR))] if t0 < 22 else 1.0
            parts = []
            for b in range(4):
                tt = tb + b * beat
                if tt >= t1:
                    break
                if b % 2 == 0 or t0 > 22:
                    parts.append((tt - tb, pluck_bass(hz(root, 1 if NOTE[root] < 7 else 0), beat * 0.9)))
            if gi >= 0.3:
                step = beat / sub
                seq = [tones[0], tones[1], tones[2], tones[1]]
                for j in range(int(4 * sub)):
                    tt = tb + j * step
                    if tt >= t1:
                        break
                    nm = seq[j % 4]
                    parts.append((tt - tb, modal(V, hz(nm, 4) / V["fs"], 0.5, 0.25, 0.16, jitter=0.0)))
            if gi >= 0.6 or t0 > 22:
                parts.append((0, pad([hz(x, 3) for x in tones], min(bar, t1 - tb))))
            seg = mix(parts, bar + 0.6)
            s0 = int(tb * SR)
            e0 = min(n, s0 + len(seg))
            out[s0:e0] += seg[: e0 - s0]
            tb += bar
            k += 1
    for t0, d, tones in [(21.9, 3.1, ["E", "B"]), (29.6, 2.0, ["A", "C", "E"])]:
        p = pad([hz(x, 3) for x in tones], d)
        s0 = int(t0 * SR)
        out[s0:s0 + len(p)] += p * np.linspace(0.3, 1, len(p))
    return out * 0.9


MIX_B = (27.80, 31.40)
MIX_A = {"gauge.redline"}
ORGEL = (32.00, 34.60, 36.30)
ORGEL_MEL = [12, 7, 3, 7, 15, 14, 12, 7, 8, 12, 15, 12, 20, 19, 15, 12,
             19, 15, 10, 15, 22, 19, 15, 19, 22, 17, 14, 17, 26, 22, 19, 14]
ORGEL_BASS = [-12, -4, -9, -2]


def mix_mat(t, eid):
    if eid in MIX_A:
        return "A"
    return "B" if MIX_B[0] <= t < MIX_B[1] else "C"


def mix_weight(n):
    t = np.arange(n) / SR
    return np.clip((t - MIX_B[0]) / 0.15, 0, 1) * np.clip((MIX_B[1] - t) / 1.4, 0, 1)


def tine(f, amp):
    t = tvec(1.4)
    x = np.zeros_like(t)
    for r, a, tau in ((1.0, 1.0, 0.5), (6.27, 0.22, 0.05), (17.55, 0.06, 0.012)):
        if f * r < 18000:
            x += a * np.sin(TAU * f * r * t + rng.uniform(0, TAU)) * np.exp(-t / tau)
    x *= attack(len(t), 0.0015)
    pin = bp(rng.standard_normal(n_of(0.004)), 3000, 10000) * 0.08
    x[: len(pin)] += pin
    return amp * x


def orgel_rate(t):
    t0, t1, t2 = ORGEL
    u = np.clip((t - t1) / (t2 - t1), 0, 1)
    r = np.where(t < t1, 1.0, (1 - u) ** 0.6)
    return np.where((t >= t0) & (t < t2), r, 0.0)


def orgel_bed(V, n):
    t0, t1, t2 = ORGEL
    step = 60.0 / 112.0 / 2
    out = np.zeros(n)
    tt = t0 + 0.14
    i = 0
    while True:
        r = float(orgel_rate(np.array([tt]))[0])
        if r < 0.2:
            break
        f = 440.0 * 2 ** (ORGEL_MEL[i % len(ORGEL_MEL)] / 12)
        parts = [(0, tine(f, 0.2 * (0.6 + 0.4 * r)))]
        if i % 8 == 0:
            parts.append((0, tine(440.0 * 2 ** (ORGEL_BASS[(i // 8) % 4] / 12), 0.15)))
        seg = mix(parts)
        s = n_of(tt)
        e = min(n, s + len(seg))
        out[s:e] += seg[: e - s]
        tt += step / r
        i += 1
    t = np.arange(n) / SR
    r = orgel_rate(t)
    ph = TAU * np.cumsum(22.0 * r) / SR
    fan = bp(rng.standard_normal(n), 700, 2600)
    fan = fan / (np.std(fan) or 1) * (0.55 + 0.45 * np.sin(ph)) * r * 0.012
    gear = teeth(V, tt - t0, 30.0, 30.0, 1900.0, 0.05)
    s = n_of(t0)
    e = min(n, s + len(gear))
    out[s:e] += gear[: e - s] * orgel_rate(t[s:e]) ** 2
    for tc, a in ((t0, 0.5), (tt, 0.35)):
        k = mix([(0, click(V, a)), (0, modal(V, 900.0, 0.12, 0.03, a * 0.6))])
        s = n_of(tc)
        out[s:s + len(k)] += k[: n - s]
    return out + fan


def reverb(V, x):
    nir = n_of(V["rt60"] * 1.2)
    t = np.arange(nir) / SR
    env = np.exp(-6.9 * t / V["rt60"])
    irs = []
    for _ in range(2):
        ir = lp(rng.standard_normal(nir), V["revlp"]) * env
        ir[: n_of(0.012)] = 0
        irs.append(ir / np.sqrt(np.sum(ir ** 2)))
    wet = np.stack([signal.fftconvolve(x[:, 0], irs[0])[: len(x)], signal.fftconvolve(x[:, 1], irs[1])[: len(x)]], axis=1)
    return x + V["revmix"] * wet


def limiter(x, ceil_db=-1.2):
    c = 10 ** (ceil_db / 20)
    pk = np.max(np.abs(x), axis=1)
    pk = maximum_filter1d(pk, size=n_of(0.006))
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    a = 1 - np.exp(-1 / (0.03 * SR))
    g_s = g.copy()
    for i in range(1, len(g_s)):
        g_s[i] = g[i] if g[i] < g_s[i - 1] else g_s[i - 1] + a * (g[i] - g_s[i - 1])
    y = x * g_s[:, None]
    return np.clip(y, -c, c)


def write_wav(path, x):
    y = np.clip(x, -1, 1)
    pcm = (y * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2 if y.ndim == 2 else 1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def render_variant(key, outdir, oneshots=False):
    global rng
    rng = np.random.default_rng(11)
    mixed = key == "MIX"
    mat = mix_mat if mixed else (lambda t, eid: key[0])
    n = n_of(TOTAL)
    stems = {}
    timeline = []

    def put(k, s, seg):
        st = stems.setdefault(k, np.zeros((n, 2)))
        e = min(n, s + len(seg))
        st[s:e] += seg[: e - s]

    for item in SCRIPT:
        if item[0] == "roll":
            _, t0, d, v0, v1, x0, x1 = item
            put(mat(t0, "rail.roll"), n_of(t0), roll(VARIANTS[mat(t0, "rail.roll")], d, v0, v1, x0, x1))
            timeline.append({"t": round(t0, 3), "id": "rail.roll", "x": x0, "d": d})
            continue
        t, eid, x, p = item
        k = mat(t, eid)
        buf = EVENTS[eid](VARIANTS[k], p)
        st = buf if buf.ndim == 2 else stereo_pan(buf, x)
        pre = PRE.get(eid, 0.0)
        put(k, n_of(t - pre), st * 0.55)
        timeline.append({"t": round(t, 3), "id": eid, "x": x, **({"pre": pre} if pre else {}), **({"mat": k} if mixed else {})})
    dry = sum(stems.values())
    beds = {}
    if mixed:
        w = mix_weight(n)
        for k, gk in (("C", 1 - w), ("B", w)):
            bed, _ = boiler_bed(VARIANTS[k], n)
            dsl = diesel_bed(VARIANTS[k], n)
            beds[k] = (stereo_pan(bed, 270) + stereo_pan(dsl, 270)) * gk[:, None]
        beds["C"] = beds["C"] + stereo_pan(orgel_bed(VARIANTS["C"], n), 200)
    else:
        V = VARIANTS[key[0]]
        bed, g = boiler_bed(V, n)
        dsl = diesel_bed(V, n)
        b = stereo_pan(bed, 270) + stereo_pan(dsl, 270)
        if key.endswith("M"):
            mus = music_bed(V, n)
            b = b + np.stack([mus * 0.8, mus * 0.8], axis=1)
        beds[key[0]] = b
    full = np.zeros((n, 2))
    for k in VARIANTS:
        if k in stems or k in beds:
            full += reverb(VARIANTS[k], stems.get(k, 0) + beds.get(k, 0))
    full = hp(full.T, 25).T
    rms = np.sqrt(np.mean(full ** 2))
    full *= 10 ** (-19 / 20) / rms
    full = limiter(full, -1.2)
    os.makedirs(outdir, exist_ok=True)
    write_wav(os.path.join(outdir, f"pinball_sound_{key}.wav"), full)
    dryn = dry * (10 ** (-19 / 20) / (np.sqrt(np.mean(dry ** 2)) or 1))
    np.save(os.path.join(outdir, f"_dry_{key}.npy"), dryn.astype(np.float32))
    if oneshots:
        od = os.path.join(outdir, "oneshots", key)
        os.makedirs(od, exist_ok=True)
        for eid, fn in EVENTS.items():
            ps = {"n": 1} if eid == "bumper.hit" else {}
            b = fn(V, ps)
            if b.ndim == 1:
                b = np.stack([b, b], axis=1)
            b = b / (np.max(np.abs(b)) or 1) * 10 ** (-1.5 / 20)
            write_wav(os.path.join(od, eid + ".wav"), b)
    timeline.sort(key=lambda e: e["t"])
    return timeline


def main():
    outdir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "out")
    oneshots = "--oneshots" in sys.argv
    meta = {"sr": SR, "total": TOTAL, "gauge": GAUGE_STEPS, "diesel": DIESEL, "variants": {},
            "mix": {"boss3_b": MIX_B, "jackpot_a": sorted(MIX_A), "orgel": ORGEL}}
    for k in list(VARIANTS) + ["CM", "MIX"]:
        tl = render_variant(k, outdir, oneshots and len(k) == 1)
        if k == "MIX":
            meta["variants"][k] = "MIX 평상시 C + 보스 3단계 B + 잭팟 A + 가벽 전환 오르골"
            meta["mix"]["timeline_mat"] = [e.get("mat") for e in tl]
        else:
            meta["variants"][k] = VARIANTS[k[0]]["title"] + (" + 음악" if len(k) > 1 else "")
            meta["timeline"] = tl
        print("rendered", k)
    with open(os.path.join(outdir, "timeline.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
