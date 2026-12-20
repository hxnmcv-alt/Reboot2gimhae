/* =====================================================================
   리부트 김해 2025 — 사운드 (Web Audio API 합성 효과음 + 잔잔한 BGM)
   외부 음원 파일 없이 오실레이터로 직접 만듭니다. 음소거 토글 지원.
   ===================================================================== */
(function () {
  'use strict';
  const RG = (window.RG = window.RG || {});

  let ctx = null;
  let master = null;
  let enabled = true;
  let bgmTimer = null;
  let bgmStep = 0;

  const SFX = {
    blip:    { type: 'square',   f: 660, f2: 660,  dur: 0.05, vol: 0.05 },
    confirm: { type: 'square',   f: 520, f2: 880,  dur: 0.12, vol: 0.07 },
    deny:    { type: 'square',   f: 200, f2: 140,  dur: 0.16, vol: 0.07 },
    swing:   { type: 'sawtooth', f: 420, f2: 160,  dur: 0.12, vol: 0.06 },
    hit:     { type: 'square',   f: 180, f2: 60,   dur: 0.14, vol: 0.1 },
    hurt:    { type: 'sawtooth', f: 240, f2: 80,   dur: 0.2,  vol: 0.1 },
    heal:    { type: 'sine',     f: 520, f2: 980,  dur: 0.32, vol: 0.09 },
    wave:    { type: 'sine',     f: 300, f2: 900,  dur: 0.25, vol: 0.09 },
    flame:   { type: 'sawtooth', f: 200, f2: 700,  dur: 0.3,  vol: 0.08 },
    quest:   { type: 'triangle', f: 523, f2: 1047, dur: 0.28, vol: 0.1 },
    levelup: { type: 'triangle', f: 440, f2: 1320, dur: 0.4,  vol: 0.11 },
    coin:    { type: 'square',   f: 988, f2: 1319, dur: 0.1,  vol: 0.07 },
    open:    { type: 'triangle', f: 392, f2: 587,  dur: 0.12, vol: 0.07 },
    door:    { type: 'sine',     f: 330, f2: 440,  dur: 0.2,  vol: 0.07 },
    chest:   { seq: [[659, 0], [784, 0.07], [988, 0.14]], type: 'triangle', dur: 0.1, vol: 0.09 },
    victory: { seq: [[523, 0], [659, 0.08], [784, 0.16], [1047, 0.26]], type: 'square', dur: 0.12, vol: 0.08 },
    fanfare: { seq: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32], [784, 0.46], [1047, 0.58]], type: 'triangle', dur: 0.16, vol: 0.1 },
    down:    { seq: [[392, 0], [330, 0.15], [262, 0.3], [196, 0.48]], type: 'triangle', dur: 0.22, vol: 0.1 },
    encounter: { seq: [[330, 0], [392, 0.07], [494, 0.14], [660, 0.21]], type: 'square', dur: 0.1, vol: 0.08 }
  };

  // 잔잔한 국악풍 펜타토닉 BGM (라·도·레·미·솔)
  const MELODY = [440, 523.25, 587.33, 523.25, 659.25, 587.33, 523.25, 440,
                  440, 392, 440, 523.25, 587.33, 523.25, 440, 0];
  const BASS = [110, 110, 146.83, 146.83, 130.81, 130.81, 110, 110];
  const STEP_MS = 235;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.6 : 0;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function tone(type, f, f2, dur, vol, when) {
    if (!enabled || !ensure()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    const t0 = ctx.currentTime + (when || 0);
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t0);
      if (f2 && f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.04);
    } catch (e) { /* ignore */ }
  }

  function play(name) {
    if (!enabled) return;
    const s = SFX[name];
    if (!s) return;
    if (s.seq) s.seq.forEach(function (p) { tone(s.type, p[0], p[0], s.dur, s.vol, p[1]); });
    else tone(s.type, s.f, s.f2, s.dur, s.vol, 0);
  }

  function bgmTick() {
    if (!enabled || !ctx) return;
    const i = bgmStep % MELODY.length;
    const m = MELODY[i];
    if (m) tone('triangle', m, m, 0.22, 0.022, 0);
    if (i % 2 === 0) {
      const b = BASS[(i / 2) % BASS.length];
      tone('sine', b, b, 0.46, 0.032, 0);
    }
    bgmStep++;
  }

  function startBgm() {
    if (bgmTimer || !enabled) return;
    if (!ensure()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    bgmTimer = setInterval(bgmTick, STEP_MS);
  }

  function stopBgm() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (master) master.gain.value = enabled ? 0.6 : 0;
    if (enabled) {
      if (ctx) startBgm();
    } else {
      stopBgm();
    }
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    if (enabled) startBgm();
  }

  RG.Audio = {
    play: play,
    startBgm: startBgm,
    stopBgm: stopBgm,
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; },
    unlock: unlock
  };
})();
