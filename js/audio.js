/* =========================================================================
   리부트 김해: 각성 — audio.js
   Web Audio API로 합성한 효과음과 BGM (외부 사운드 파일 없음)
   ========================================================================= */
'use strict';

const SFX = (function () {
  let ctx = null;
  let master = null;
  let enabled = true;
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmOn = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
  }

  function tone(freq, dur, type, vol, when, slideTo, slideDur) {
    if (!enabled || !ensure()) return;
    const t0 = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + (slideDur || dur));
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol || 0.25), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  function noise(dur, vol, when, freq, q) {
    if (!enabled || !ensure()) return;
    const t0 = ctx.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass'; flt.frequency.value = freq || 900; flt.Q.value = q || 1.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t0);
  }

  const api = {
    setEnabled: function (v) { enabled = !!v; if (!enabled && ctx) { try { master.gain.value = 0; } catch (e) { /* ignore */ } } else if (master) { master.gain.value = 0.32; } },
    isEnabled: function () { return enabled; },
    unlock: resume,
    hit: function (crit) {
      noise(0.07, crit ? 0.3 : 0.2, 0, crit ? 1600 : 1100, 0.8);
      tone(crit ? 520 : 380, 0.09, 'square', crit ? 0.2 : 0.12, 0, crit ? 180 : 140, 0.08);
      if (crit) tone(880, 0.14, 'triangle', 0.14, 0.02, 1320, 0.1);
    },
    slash: function () { noise(0.12, 0.22, 0, 1800, 0.6); tone(700, 0.1, 'sawtooth', 0.07, 0, 220, 0.1); },
    skill: function (kind) {
      const base = kind === 'beam' ? 300 : kind === 'meteors' ? 160 : kind === 'nova' ? 240 : 420;
      tone(base, 0.22, 'sawtooth', 0.16, 0, base * 2.4, 0.18);
      tone(base * 1.5, 0.26, 'triangle', 0.12, 0.05, base * 3, 0.2);
      noise(0.2, 0.16, 0.02, kind === 'beam' ? 2400 : 1200, 0.7);
    },
    boom: function () { noise(0.3, 0.34, 0, 260, 0.5); tone(120, 0.28, 'sine', 0.26, 0, 45, 0.26); },
    dash: function () { noise(0.14, 0.16, 0, 2600, 1.4); tone(600, 0.1, 'sine', 0.08, 0, 1200, 0.09); },
    hurt: function () { tone(220, 0.16, 'sawtooth', 0.16, 0, 90, 0.15); noise(0.1, 0.14, 0, 500, 0.8); },
    coin: function () { tone(988, 0.07, 'square', 0.1, 0); tone(1319, 0.12, 'square', 0.1, 0.06); },
    potion: function () { tone(520, 0.09, 'sine', 0.14, 0, 820, 0.1); tone(780, 0.12, 'sine', 0.12, 0.08, 1100, 0.1); },
    levelup: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.22, 'square', 0.13, i * 0.09); }); },
    advance: function () { [392, 523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.16, i * 0.08); }); noise(0.5, 0.2, 0.3, 2200, 0.6); },
    gachaOpen: function () { for (let i = 0; i < 6; i++) noise(0.05, 0.14, i * 0.1, 900 + i * 240, 1.2); },
    gachaReveal: function (tier) {
      const seq = tier === 'myth' ? [523, 659, 784, 1047, 1319, 1568, 2093] : tier === 'legend' ? [440, 554, 659, 880, 1108] : tier === 'epic' ? [392, 494, 587, 784] : [392, 523, 659];
      seq.forEach(function (f, i) { tone(f, 0.26, 'triangle', 0.16, i * 0.07); });
    },
    portal: function () { tone(300, 0.3, 'sine', 0.14, 0, 900, 0.28); tone(600, 0.3, 'triangle', 0.08, 0.05, 1300, 0.25); },
    buy: function () { tone(660, 0.07, 'square', 0.12, 0); tone(990, 0.1, 'square', 0.12, 0.06); },
    deny: function () { tone(196, 0.14, 'square', 0.12, 0); tone(147, 0.18, 'square', 0.12, 0.1); },
    click: function () { tone(880, 0.04, 'square', 0.08, 0); },
    death: function () { [330, 262, 196, 131].forEach(function (f, i) { tone(f, 0.3, 'sawtooth', 0.14, i * 0.16); }); },

    /* simple looping BGM */
    bgmStart: function () {
      if (bgmOn) return;
      bgmOn = true; bgmStep = 0;
      const mel = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 880, 784, 659, 587];
      const bass = [131, 131, 165, 165, 147, 147, 196, 196, 131, 131, 175, 175, 165, 165, 147, 147];
      bgmTimer = setInterval(function () {
        if (!enabled || !ctx) return;
        const i = bgmStep % mel.length;
        tone(mel[i], 0.24, 'triangle', 0.05, 0);
        if (i % 2 === 0) tone(bass[Math.floor(i / 2) % bass.length], 0.4, 'sine', 0.07, 0);
        bgmStep++;
      }, 280);
    },
    bgmStop: function () { bgmOn = false; if (bgmTimer) clearInterval(bgmTimer); bgmTimer = null; },
    setBgmTempo: function (fast) {
      if (!bgmOn) return;
      if (bgmTimer) clearInterval(bgmTimer);
      const interval = fast ? 210 : 280;
      const mel = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 880, 784, 659, 587];
      const bass = [131, 131, 165, 165, 147, 147, 196, 196, 131, 131, 175, 175, 165, 165, 147, 147];
      bgmTimer = setInterval(function () {
        if (!enabled || !ctx) return;
        const i = bgmStep % mel.length;
        tone(mel[i], 0.22, 'triangle', 0.05, 0);
        if (i % 2 === 0) tone(bass[Math.floor(i / 2) % bass.length], 0.38, 'sine', 0.07, 0);
        bgmStep++;
      }, interval);
    },
  };
  return api;
})();
