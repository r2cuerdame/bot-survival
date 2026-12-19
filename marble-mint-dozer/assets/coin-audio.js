(function () {
  'use strict';
  var VERSION = '0.3';
  var MAX_COIN_VOICES = 12, MAX_LOW_VOICES = 8;
  var PENTA = [0, 2, 4, 7, 9];
  var root = 74;
  var prefs = { sound: true, haptic: true };
  var ctx = null, out = null, external = false, noiseBuf = null;
  var voices = [], notes = [];
  var lastVib = 0, lastIdx = 0;
  var stats = { strikes: 0, dropped: 0, lowDropped: 0 };

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function sm(i) { i = Math.max(0, i | 0); return root + 12 * Math.floor(i / 5) + PENTA[i % 5]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hashStr(s) {
    s = String(s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function build(c, d) {
    ctx = c;
    out = c.createGain();
    out.gain.value = prefs.sound ? 0.9 : 0;
    var comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 10;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    var post = c.createGain();
    post.gain.value = 0.78;
    out.connect(comp);
    comp.connect(post);
    post.connect(d || c.destination);
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
    var ch = noiseBuf.getChannelData(0);
    for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    voices = [];
    notes = [];
    stats = { strikes: 0, dropped: 0, lowDropped: 0 };
    lastIdx = 0;
    orgReset(c);
  }

  function ensure() {
    if (!prefs.sound) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { build(new AC(), null); external = false; } catch (e) { return null; }
    }
    if (!external && ctx.state === 'suspended' && ctx.resume) {
      try { ctx.resume().catch(function () {}); } catch (e) {}
    }
    return ctx;
  }

  function conc(p) {
    var n = 0;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i];
      if (v.s <= p && v.e > p) n++;
    }
    return n;
  }

  function alloc(s, e, force, low) {
    var now = ctx.currentTime;
    if (voices.length > 48) voices = voices.filter(function (v) { return v.e > now; });
    if (!force) {
      var cap = low ? MAX_LOW_VOICES : MAX_COIN_VOICES;
      var pts = [s];
      for (var i = 0; i < voices.length; i++) {
        var v = voices[i];
        if (v.s > s && v.s < e) pts.push(v.s);
      }
      for (var j = 0; j < pts.length; j++) {
        if (conc(pts[j]) + 1 > cap) {
          stats.dropped++;
          if (low) stats.lowDropped++;
          return false;
        }
      }
    }
    voices.push({ s: s, e: e, f: !!force });
    stats.strikes++;
    return true;
  }

  var MAT = {
    gold: { r: [1, 2.32, 4.25, 6.63], a: [1, 0.45, 0.22, 0.1], d: 0.26, cf: 6200, cg: 0.22, q: 1.2 },
    silver: { r: [1, 2.41, 3.89, 5.95, 8.2], a: [1, 0.55, 0.38, 0.2, 0.1], d: 0.5, cf: 8200, cg: 0.2, q: 1.4 },
    bullion: { r: [1, 1.503, 2.08, 2.9], a: [1, 0.7, 0.42, 0.2], d: 0.17, cf: 3200, cg: 0.3, q: 0.9 },
    gem: { r: [1, 2.756, 5.404, 8.933], a: [1, 0.3, 0.12, 0.05], d: 0.7, cf: 9500, cg: 0.1, q: 2 }
  };

  function strike(t, o) {
    var m = MAT[o.mat] || MAT.gold;
    var dec = m.d * (o.d || 1) * rnd(0.88, 1.12);
    var end = t + dec * 1.25 + 0.02;
    if (o.until && end > o.until) {
      end = o.until;
      dec = Math.max(0.03, (end - t - 0.02) / 1.25);
    }
    if (end <= t + 0.01) return false;
    if (!alloc(t, end, o.force, o.low)) return false;
    var vg = ctx.createGain();
    vg.gain.value = o.g;
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.value = o.pan == null ? rnd(-0.35, 0.35) : clamp(o.pan, -1, 1);
      vg.connect(p);
      p.connect(out);
    } else {
      vg.connect(out);
    }
    var f = o.f * rnd(0.997, 1.003);
    var lim = Math.min(ctx.sampleRate * 0.45, 16000);
    for (var k = 0; k < m.r.length; k++) {
      var fk = f * m.r[k] * (k ? rnd(0.994, 1.006) : 1);
      if (fk > lim) break;
      var amp = m.a[k] * (k ? rnd(0.75, 1.25) : 1) * (o.pitched && k ? 0.6 : 1);
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = fk;
      var g = ctx.createGain();
      var dk = dec / (1 + k * 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + 0.0015 + k * 0.0004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.004 + dk);
      osc.connect(g);
      g.connect(vg);
      osc.start(t);
      osc.stop(end);
    }
    var n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = m.cf * rnd(0.85, 1.15);
    bp.Q.value = m.q;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(m.cg * (o.click == null ? 1 : o.click), t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(vg);
    n.start(t, Math.random() * 0.4, 0.02);
    if (o.log) notes.push({ t: t, midi: o.midi, src: o.log });
    return true;
  }

  function thud(t, f0, f1, dur, g) {
    var o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var gg = ctx.createGain();
    gg.gain.setValueAtTime(0.0001, t);
    gg.gain.exponentialRampToValueAtTime(g, t + 0.004);
    gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gg);
    gg.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function wash(t, len, g, until, lp) {
    var n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    var bp = ctx.createBiquadFilter();
    bp.type = lp ? 'lowpass' : 'bandpass';
    bp.frequency.value = lp || 5200;
    bp.Q.value = lp ? 0.7 : 0.8;
    var gg = ctx.createGain();
    var end = Math.min(t + len, until || 1e9);
    gg.gain.setValueAtTime(0.0001, t);
    var x = t + 0.01;
    while (x < end - 0.06) {
      gg.gain.linearRampToValueAtTime(g * rnd(0.25, 1), x);
      x += rnd(0.012, 0.03);
    }
    gg.gain.exponentialRampToValueAtTime(0.0001, end);
    n.connect(bp);
    bp.connect(gg);
    gg.connect(out);
    n.start(t);
    n.stop(end + 0.01);
  }

  function rain(n, t0, gs, logTag) {
    var until = t0 + 0.88;
    var m = Math.min(n, 48);
    var W = Math.min(0.7, 0.1 + 0.018 * m);
    var gaps = [], sum = 0, i;
    for (i = 0; i < m; i++) {
      var x = -Math.log(1 - Math.random() * 0.999);
      gaps.push(x);
      sum += x;
    }
    var acc = 0, idx = lastIdx, played = 0;
    var g = (gs || 1) * 0.24 * (m > 6 ? Math.pow(6 / m, 0.3) : 1);
    for (i = 0; i < m; i++) {
      var ts = t0 + (acc / sum) * W;
      acc += gaps[i];
      var mi = sm(idx);
      if (strike(ts, { f: mtof(mi), midi: mi, mat: i % 3 === 2 ? 'silver' : 'gold', g: g, d: 0.5, pitched: true, until: until, pan: -0.6 + 1.2 * i / m, log: logTag || 'waterfall', click: 0.7 })) played++;
      idx++;
      if (idx > 14) idx = 5;
    }
    lastIdx = Math.min(idx, 14);
    if (n >= 8) wash(t0, W + 0.12, Math.min(0.1, 0.025 * Math.log2(n)), until);
    return played;
  }

  function vib(p, prio) {
    if (!prefs.haptic) return;
    var nav = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav || typeof nav.vibrate !== 'function') return;
    var now = Date.now();
    if (!prio && now - lastVib < 45) return;
    lastVib = now;
    try { nav.vibrate(p); } catch (e) {}
  }

  var LAYERS = ['botanical', 'royal', 'cosmos', 'clockwork'];
  var ORG_LOOK = 0.12, ORG_TICK = 25, ORG_BUS = 0.58;
  var org = { n: { botanical: 0, royal: 0, cosmos: 0, clockwork: 0 }, muted: {}, enabled: false };
  var orgBus = null, orgTimer = null, orgNext = 0, orgStep = 0, orgRunning = false, orgStopAt = -9;
  var orgBufs = {}, orgPend = [], orgLog = [], orgSt = { notes: 0, events: 0, skipped: 0, starts: 0 };
  var listeners = {};
  var BAR_CH = [0, 1, 2, 3, 0, 1, 2, 3];
  var ARP = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]];
  var ARP7 = [45, 52, 55, 61, 64];
  var ARP_PAT = [[0, 1, 2, 3, 4, 3, 2, 1], [0, 2, 3, 4, 1, 3, 4, 2]];
  var MEL = [
    81, 0, 78, 81, 86, 0, 85, 86, 83, 0, 78, 83, 86, 0, 83, 81,
    79, 0, 83, 79, 86, 0, 83, 81, 76, 0, 81, 85, 88, 0, 85, 81,
    86, 85, 86, 81, 78, 0, 81, 83, 86, 0, 83, 78, 74, 0, 78, 81,
    83, 81, 79, 81, 83, 0, 86, 83, 81, 0, 85, 88, 85, 81, 76, 0
  ];
  var CHIME = [
    { 3: 93, 7: 90 }, { 3: 95, 7: 90 }, { 3: 91, 7: 95 }, { 3: 93, 7: 97 },
    { 2: 98, 5: 93, 7: 90 }, { 2: 95, 5: 90, 7: 86 }, { 2: 95, 5: 91, 7: 98 }, { 2: 93, 5: 97, 7: 93 }
  ];
  var BASS = [[38, 45], [35, 42], [43, 50], [45, 40]];

  function isOffline(c) { return typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext; }

  function orgReset(c) {
    if (orgTimer) { clearInterval(orgTimer); orgTimer = null; }
    orgRunning = false;
    orgPend = [];
    orgLog = [];
    orgBufs = {};
    orgSt = { notes: 0, events: 0, skipped: 0, starts: 0 };
    orgBus = c.createGain();
    orgBus.gain.value = ORG_BUS;
    orgBus.connect(out);
  }

  function wOf(step) { return step % 4 === 0 ? 1 : step % 2 === 0 ? 2 : 3; }
  function stepDur() { return 60 / 96 / 2; }

  function active() {
    if (!org.enabled || !prefs.sound) return false;
    for (var i = 0; i < LAYERS.length; i++) {
      if (org.n[LAYERS[i]] > 0 && !org.muted[LAYERS[i]]) return true;
    }
    return false;
  }

  function mkBuf(kind, midi) {
    var key = kind + midi;
    if (orgBufs[key]) return orgBufs[key];
    var sr = ctx.sampleRate, f = midi ? mtof(midi) : 0, lim = sr * 0.45;
    var dur = { comb: 1.5, harp: 1.5, chime: 2.0, bass: 1.0, tick: 0.03, tock: 0.03 }[kind];
    var N = Math.floor(sr * dur), b = ctx.createBuffer(1, N, sr), d = b.getChannelData(0), i, t, pk = 0;
    if (kind === 'comb') {
      var P = [[1, 1, 0.75], [1.0011, 0.5, 0.62], [6.27, 0.22, 0.09], [17.55, 0.07, 0.02]];
      for (i = 0; i < N; i++) {
        t = i / sr;
        var y = 0;
        for (var k = 0; k < P.length; k++) {
          if (f * P[k][0] > lim) continue;
          y += P[k][1] * Math.sin(6.283185307 * f * P[k][0] * t) * Math.exp(-t / P[k][2]);
        }
        if (t < 0.008) y += (Math.random() * 2 - 1) * 0.3 * Math.exp(-t / 0.0015);
        d[i] = y * Math.min(1, t / 0.0015);
      }
    } else if (kind === 'chime') {
      var C = [[1, 1, 1.6], [2, 0.35, 0.9], [2.76, 0.25, 0.5], [5.4, 0.12, 0.25]];
      for (i = 0; i < N; i++) {
        t = i / sr;
        var z = 0;
        for (var q = 0; q < C.length; q++) {
          if (f * C[q][0] > lim) continue;
          z += C[q][1] * Math.sin(6.283185307 * f * C[q][0] * t) * Math.exp(-t / C[q][2]);
        }
        d[i] = z * Math.min(1, t / 0.002);
      }
    } else if (kind === 'harp' || kind === 'bass') {
      var dark = kind === 'bass', L = Math.max(2, Math.round(sr / f - (dark ? 1 : 0.5))), x = new Float32Array(L), lp = 0, damp = dark ? 0.994 : 0.996;
      for (i = 0; i < L; i++) {
        lp += ((Math.random() * 2 - 1) - lp) * (dark ? 0.35 : 0.7);
        x[i] = lp;
      }
      for (i = 0; i < N; i++) {
        var a = i % L, b1 = (i + 1) % L;
        d[i] = x[a];
        x[a] = dark ? damp * (0.25 * x[a] + 0.5 * x[b1] + 0.25 * x[(i + 2) % L]) : damp * 0.5 * (x[a] + x[b1]);
      }
      for (i = 0; i < 64 && i < N; i++) d[i] *= i / 64;
    } else {
      var fc = kind === 'tick' ? 3100 : 2300;
      for (i = 0; i < N; i++) {
        t = i / sr;
        d[i] = Math.sin(6.283185307 * fc * t) * Math.exp(-t / 0.004) + (Math.random() * 2 - 1) * 0.5 * Math.exp(-t / 0.0018);
      }
    }
    for (i = 0; i < N; i++) {
      var av = Math.abs(d[i]);
      if (av > pk) pk = av;
    }
    if (pk > 0) for (i = 0; i < N; i++) d[i] /= pk;
    var tail = Math.min(N, Math.floor(sr * 0.02));
    for (i = 0; i < tail; i++) d[N - 1 - i] *= i / tail;
    orgBufs[key] = b;
    return b;
  }

  function emit(name, e) {
    var ls = listeners[name];
    if (!ls) return;
    ls = ls.slice();
    for (var i = 0; i < ls.length; i++) {
      try { ls[i](e); } catch (er) {}
    }
  }

  function orgNote(t, layer, step, kind, midi, g, pan, orn, rate) {
    var src = ctx.createBufferSource();
    src.buffer = mkBuf(kind, midi);
    if (rate) src.playbackRate.value = rate;
    var vg = ctx.createGain();
    vg.gain.value = g * rnd(0.9, 1.1);
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.value = pan;
      src.connect(vg);
      vg.connect(p);
      p.connect(orgBus);
    } else {
      src.connect(vg);
      vg.connect(orgBus);
    }
    src.start(t);
    orgPend.push({ src: src, t: t });
    orgSt.notes++;
    if (orgLog.length < 6000) orgLog.push({ t: t, layer: layer, step: step, midi: rate === 2 && midi ? midi + 12 : midi, kind: kind, orn: !!orn });
    if (!orn && listeners.orgel && listeners.orgel.length && !isOffline(ctx)) {
      var ev = { layer: layer, step: step, midi: midi || null }, rec = orgLog[orgLog.length - 1];
      setTimeout(function () {
        if (rec && rec.cut) return;
        orgSt.events++;
        emit('orgel', ev);
      }, Math.max(0, (t - ctx.currentTime) * 1000));
    }
  }

  function schedStep(s, t) {
    var bar = (s >> 3) & 7, bs = s & 7, gs = s & 63, w = wOf(bs), n = org.n, M = org.muted, k, amt;
    var ch = BAR_CH[bar], lv;
    lv = n.botanical;
    if (lv > 0 && !M.botanical && MEL[gs] && w <= Math.min(lv, 3)) {
      amt = 0.22 * (0.85 + 0.05 * lv);
      orgNote(t, 'botanical', gs, 'comb', MEL[gs], amt, -0.18);
      if (lv >= 4 && w === 1) orgNote(t, 'botanical', gs, 'comb', MEL[gs], amt * 0.3, -0.3, true, 2);
    }
    lv = n.royal;
    if (lv > 0 && !M.royal && w <= Math.min(lv, 3)) {
      var tones = bar === 7 ? ARP7 : ARP[ch], m = tones[ARP_PAT[bar < 4 ? 0 : 1][bs]];
      amt = 0.21 * (0.85 + 0.05 * lv);
      orgNote(t, 'royal', gs, 'harp', m, amt, 0.22);
      if (lv >= 4 && w === 1) orgNote(t, 'royal', gs, 'harp', tones[4], amt * 0.45, 0.35, true);
    }
    lv = n.cosmos;
    if (lv > 0 && !M.cosmos && CHIME[bar][bs]) {
      var ord = 0;
      for (k in CHIME[bar]) if (+k <= bs) ord++;
      if (ord <= Math.min(lv, 3)) {
        amt = 0.085 * (0.85 + 0.05 * lv);
        orgNote(t, 'cosmos', gs, 'chime', CHIME[bar][bs], amt, bs % 2 ? -0.35 : 0.35);
        if (lv >= 4) orgNote(t + stepDur(), 'cosmos', gs, 'chime', CHIME[bar][bs], amt * 0.3, bs % 2 ? 0.35 : -0.35, true);
      }
    }
    lv = n.clockwork;
    if (lv > 0 && !M.clockwork) {
      amt = 0.27 * (0.85 + 0.05 * lv);
      if (bs === 0 || bs === 4) {
        var bm = BASS[ch][bs ? 1 : 0];
        orgNote(t, 'clockwork', gs, 'bass', bm, amt, 0);
        if (lv >= 4 && bs === 0) orgNote(t, 'clockwork', gs, 'bass', bm, amt * 0.25, 0, true, 2);
      } else if (w <= Math.min(lv, 3)) {
        orgNote(t, 'clockwork', gs, bs === 2 ? 'tick' : bs === 6 ? 'tock' : (bs & 2 ? 'tock' : 'tick'), 0, w === 2 ? 0.06 : 0.03, 0.08);
      }
    }
  }

  function orgTick(nowArg) {
    if (!ctx || !orgRunning) return;
    var now = nowArg != null ? nowArg : ctx.currentTime;
    if (orgPend.length > 64) orgPend = orgPend.filter(function (p) { return p.t > now - 0.05; });
    while (orgNext < now + 0.003) {
      orgNext += stepDur();
      orgStep++;
      orgSt.skipped++;
    }
    while (orgNext < now + ORG_LOOK) {
      schedStep(orgStep, orgNext);
      orgNext += stepDur();
      orgStep++;
    }
  }

  function orgUpdate() {
    if (active()) {
      if (orgRunning) return;
      if (!ensure() || !orgBus) return;
      var now = ctx.currentTime;
      orgBus.gain.cancelScheduledValues(now);
      orgBus.gain.setValueAtTime(ORG_BUS, now);
      if (now - orgStopAt > 2) orgStep = 0;
      orgNext = now + 0.06;
      orgRunning = true;
      orgSt.starts++;
      if (!isOffline(ctx)) orgTimer = setInterval(function () { orgTick(); }, ORG_TICK);
      orgTick();
    } else if (orgRunning) {
      var n2 = ctx.currentTime;
      orgRunning = false;
      orgStopAt = n2;
      if (orgTimer) { clearInterval(orgTimer); orgTimer = null; }
      for (var i = 0; i < orgPend.length; i++) {
        if (orgPend[i].t > n2) {
          try { orgPend[i].src.stop(n2); } catch (e) {}
        }
      }
      for (var j = orgLog.length - 1; j >= 0 && orgLog[j].t > n2; j--) orgLog[j].cut = true;
      orgPend = [];
      orgBus.gain.cancelScheduledValues(n2);
      orgBus.gain.setValueAtTime(orgBus.gain.value, n2);
      orgBus.gain.setTargetAtTime(0, n2, 0.06);
    }
  }

  function setOrgel(s) {
    s = s || {};
    for (var i = 0; i < LAYERS.length; i++) {
      var k = LAYERS[i];
      if (k in s) org.n[k] = clamp(s[k] | 0, 0, 4);
    }
    if ('muted' in s) {
      org.muted = {};
      for (var m in (s.muted || {})) if (s.muted[m]) org.muted[m] = true;
    }
    if ('enabled' in s) org.enabled = !!s.enabled;
    orgUpdate();
    return getOrgel();
  }

  function getOrgel() {
    return {
      n: { botanical: org.n.botanical, royal: org.n.royal, cosmos: org.n.cosmos, clockwork: org.n.clockwork },
      muted: Object.assign({}, org.muted),
      enabled: org.enabled,
      playing: orgRunning,
      bpm: 96,
      step: orgStep & 63
    };
  }

  var H = {
    version: VERSION,
    onDrop: function (kind) {
      var c = ensure();
      if (c) {
        var t = c.currentTime + 0.005;
        if (kind === 'silver') {
          strike(t, { f: mtof(sm(4)), mat: 'silver', g: 0.24, d: 0.65 });
          thud(t, 210, 88, 0.05, 0.14);
        } else {
          strike(t, { f: mtof(sm(Math.floor(rnd(0, 3)))), mat: 'gold', g: 0.28, d: 0.7 });
          thud(t, 220, 90, 0.05, 0.16);
        }
      }
      vib(8);
    },
    onClink: function (speed) {
      var c = ensure();
      if (!c) return;
      var s = clamp(+speed || 1, 0, 6);
      strike(c.currentTime + 0.003, {
        f: mtof(sm(5 + Math.floor(rnd(0, 6)))),
        mat: Math.random() < 0.5 ? 'silver' : 'gold',
        g: Math.min(0.13, 0.03 + s * 0.018),
        d: 0.3,
        click: 0.6,
        low: true
      });
    },
    onSideLoss: function () {
      var c = ensure();
      if (!c) return;
      var t = c.currentTime + 0.005;
      thud(t, 108, 44, 0.11, 0.16);
    },
    onCascade: function (combo, val) {
      combo = Math.max(0, combo | 0);
      val = +val || 1;
      var big = val >= 2;
      var c = ensure();
      if (c) {
        var t = c.currentTime + 0.005;
        var idx = combo <= 14 ? combo : 10 + ((combo - 10) % 5);
        lastIdx = idx;
        strike(t, { f: mtof(sm(idx)), midi: sm(idx), mat: big ? 'silver' : 'gold', g: big ? 0.36 : 0.32, pitched: true, d: big ? 1 : 0.88, log: 'cascade', force: true });
        if (big) strike(t + 0.032, { f: mtof(sm(idx + 2)), midi: sm(idx + 2), mat: 'silver', g: 0.15, pitched: true, log: 'cascade2', force: true });
      }
      vib(big ? 16 : 10);
    },
    onRelic: function (id, rarity) {
      rarity = clamp(rarity | 0, 0, 3);
      var c = ensure();
      if (c) {
        var t = c.currentTime + 0.005, start = hashStr(id) % 5;
        var len = [4, 5, 6, 8][rarity], step = [0.088, 0.082, 0.078, 0.074][rarity], i;
        for (i = 0; i < len; i++) {
          var mi = sm(start + i + (rarity >= 2 ? 2 : 0));
          strike(t + i * step, { f: mtof(mi), midi: mi, mat: rarity >= 2 && i % 2 ? 'gem' : 'silver', g: 0.18, pitched: true, d: 0.95, log: 'relic', force: true });
        }
        var tc = t + len * step, top = start + len - 1 + (rarity >= 2 ? 2 : 0);
        strike(tc, { f: mtof(sm(top + 5)), midi: sm(top + 5), mat: 'gem', g: 0.09, d: 1.3, pitched: true, log: 'relic', force: true });
      }
      vib([[14, 24, 18], [14, 28, 18, 28, 22], [16, 28, 20, 28, 28], [18, 28, 22, 28, 26, 30, 55]][rarity], true);
    },
    onSetComplete: function (setId) {
      var c = ensure();
      if (c) {
        var t = c.currentTime + 0.005, h = hashStr('set:' + setId), mot = [], i;
        for (i = 0; i < 4; i++) mot.push(5 + ((h >>> (i * 3)) % 7));
        mot[3] = Math.max(mot[3], mot[2] + 1);
        for (i = 0; i < 4; i++) strike(t + i * 0.11, { f: mtof(sm(mot[i])), midi: sm(mot[i]), mat: 'silver', g: 0.19, pitched: true, d: 1.05, log: 'set', force: true });
        var tc = t + 0.5;
        for (i = 0; i < 4; i++) strike(tc, { f: mtof(sm(mot[i])), midi: sm(mot[i]), mat: i % 2 ? 'gem' : 'silver', g: 0.12, d: 2.4, pitched: true, log: 'set', force: true });
        thud(tc, 120, 38, 0.45, 0.36);
        lastIdx = 0;
        rain(26, tc + 0.04, 0.85, 'set-rain');
      }
      vib([28, 36, 28, 36, 28, 36, 160], true);
    },
    previewLayer: function (layerKey) {
      var c = ensure();
      if (!c || !orgBus) return;
      var t = c.currentTime + 0.01;
      if (layerKey === 'botanical') {
        [74, 78, 81, 86].forEach(function (m, i) { orgNote(t + i * 0.14, 'botanical', i, 'comb', m, 0.28, -0.1, true); });
      } else if (layerKey === 'royal') {
        [62, 66, 69, 74].forEach(function (m, i) { orgNote(t + i * 0.14, 'royal', i, 'harp', m, 0.28, 0.1, true); });
      } else if (layerKey === 'clockwork') {
        [38, 45, 50, 38].forEach(function (m, i) {
          orgNote(t + i * 0.18, 'clockwork', i, 'bass', m, 0.32, 0, true);
          orgNote(t + i * 0.18 + 0.09, 'clockwork', i, i % 2 ? 'tock' : 'tick', 0, 0.08, 0.08, true);
        });
      } else {
        [86, 90, 93, 98].forEach(function (m, i) { orgNote(t + i * 0.15, 'cosmos', i, 'chime', m, 0.15, 0, true); });
      }
    },
    setPrefs: function (p) {
      if (p && 'sound' in p) prefs.sound = !!p.sound;
      if (p && 'haptic' in p) prefs.haptic = !!p.haptic;
      if (ctx && out) {
        try { out.gain.setTargetAtTime(prefs.sound ? 0.9 : 0, ctx.currentTime, 0.015); } catch (e) {}
      }
      orgUpdate();
      return H.getPrefs();
    },
    getPrefs: function () { return { sound: prefs.sound, haptic: prefs.haptic }; },
    unlock: function () { return !!ensure(); },
    setKey: function (midi) { root = midi | 0; orgBufs = {}; },
    setOrgelLayers: setOrgel,
    getOrgel: getOrgel,
    on: function (name, fn) { if (typeof fn === 'function') (listeners[name] = listeners[name] || []).push(fn); return H; },
    off: function (name, fn) {
      var ls = listeners[name];
      if (ls) listeners[name] = fn ? ls.filter(function (f) { return f !== fn; }) : [];
      return H;
    }
  };
  Object.defineProperty(H, 'ctx', { get: function () { return ctx; } });
  Object.defineProperty(H, 'out', { get: function () { return out; } });
  window.CoinAudioHook = H;
})();
