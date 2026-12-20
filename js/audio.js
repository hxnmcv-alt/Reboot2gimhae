/* =========================================================================
   리부트 김해: 각성 v3 — audio.js
   Web Audio API로 합성한 효과음 · BGM · 직업별 전직 팬페어 · 제천대성 5초 각성곡
   (외부 사운드 파일 없음)
   ========================================================================= */
'use strict';

const SFX = (function () {
  let ctx = null;
  let master = null, bgmBus = null, sfxBus = null;
  let enabled = true;
  let bgmVol = 0.55, sfxVol = 0.8;
  let bgmTimer = null, bgmStep = 0, bgmOn = false, currentTrack = 'safe';
  const stats = { advance: [], jecheon: [], okhwang: [], lastFanfare: null, bgm: [], gacha: [], skill: [], bossVictory: [] };

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = enabled ? 1 : 0; master.connect(ctx.destination);
      bgmBus = ctx.createGain(); bgmBus.gain.value = bgmVol * 0.62; bgmBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol * 0.82; sfxBus.connect(master);
      return true;
    } catch (e) { return false; }
  }
  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
  }
  function bus(name) { return name === 'bgm' ? bgmBus : sfxBus; }

  function tone(freq, dur, type, vol, when, slideTo, slideDur, whichBus) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + (slideDur || dur));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol || 0.2), t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus(whichBus));
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, when, freq, q, whichBus, sweepTo) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq || 900, t0); flt.Q.value = q || 1.0;
    if (sweepTo) flt.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(bus(whichBus));
    src.start(t0);
  }
  function gong(when, vol, base) {
    base = base || 70;
    tone(base, 2.4, 'sine', vol, when, base * 0.75, 2.2);
    tone(base * 2.02, 1.8, 'triangle', vol * 0.55, when, base * 1.6, 1.6);
    tone(base * 3.1, 1.1, 'sine', vol * 0.3, when, base * 2.4, 1.0);
    noise(0.9, vol * 0.55, when, 520, 0.6, undefined, 180);
  }

  const api = {
    unlock: resume,
    setEnabled: function (v) { enabled = !!v; if (master) { try { master.gain.value = enabled ? 1 : 0; } catch (e) { } } },
    isEnabled: function () { return enabled; },
    setVolumes: function (b, s) {
      if (typeof b === 'number') bgmVol = Math.max(0, Math.min(1, b));
      if (typeof s === 'number') sfxVol = Math.max(0, Math.min(1, s));
      if (bgmBus) bgmBus.gain.value = bgmVol * 0.62;
      if (sfxBus) sfxBus.gain.value = sfxVol * 0.82;
    },
    getState: function () {
      return { hasCtx: !!ctx, state: ctx ? ctx.state : 'none', bgmOn: bgmOn, track: currentTrack, bgmVol: bgmVol, sfxVol: sfxVol, enabled: enabled, bgmGain: bgmBus ? Math.round(bgmBus.gain.value * 100) / 100 : null, sfxGain: sfxBus ? Math.round(sfxBus.gain.value * 100) / 100 : null, masterGain: master ? master.gain.value : null };
    },
    getVolumes: function () { return { bgm: bgmVol, sfx: sfxVol }; },
    _stats: stats,

    hit: function (crit) {
      noise(0.07, crit ? 0.3 : 0.2, 0, crit ? 1600 : 1100, 0.8);
      tone(crit ? 520 : 380, 0.09, 'square', crit ? 0.2 : 0.12, 0, crit ? 180 : 140, 0.08);
      if (crit) tone(880, 0.14, 'triangle', 0.14, 0.02, 1320, 0.1);
    },
    slash: function () { noise(0.12, 0.22, 0, 1800, 0.6); tone(700, 0.1, 'sawtooth', 0.07, 0, 220, 0.1); },
    skill: function (kind, weaponKind, jobId) {
      if (!ensure()) return;
      resume();
      const key = skillKeyFor(kind, weaponKind || '', jobId || '');
      stats.skill.push({ kind: kind || '', weapon: weaponKind || '', jobId: jobId || '', key: key, at: Date.now() });
      if (stats.skill.length > 40) stats.skill.shift();
      const fn = SKILL_SFX[key] || SKILL_SFX.arcane;
      fn(kind);
    },
    boom: function () { noise(0.3, 0.34, 0, 260, 0.5); tone(120, 0.28, 'sine', 0.26, 0, 45, 0.26); },
    bossVictory: function (isFinal) {
      // v8.7: 보스 격파 승리 팡파레 — 웅장한 북소리 + 상승하는 금및 아르페지오 + 반짝임
      noise(0.42, 0.34, 0, 200, 0.5, undefined, 50);
      tone(98, 0.5, 'sine', 0.3, 0, 44, 0.46);
      const notes = isFinal ? [392, 523, 659, 784, 1047, 1319, 1568] : [392, 523, 659, 784, 1047, 1319];
      notes.forEach(function (f, i) { tone(f, 0.42, 'triangle', 0.14, 0.06 + i * 0.085); tone(f * 2, 0.3, 'sine', 0.06, 0.06 + i * 0.085 + 0.01); });
      [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 0.5, 'sine', 0.05, 0.62 + i * 0.03, f * 1.01, 0.46); });
      noise(0.6, 0.1, 0.5, 5200, 1.5, undefined, 1800);
      stats.bossVictory.push({ final: !!isFinal, at: Date.now() });
      if (stats.bossVictory.length > 20) stats.bossVictory.shift();
    },
    dash: function () { noise(0.14, 0.16, 0, 2600, 1.4); tone(600, 0.1, 'sine', 0.08, 0, 1200, 0.09); },
    hurt: function () { tone(220, 0.16, 'sawtooth', 0.16, 0, 90, 0.15); noise(0.1, 0.14, 0, 500, 0.8); },
    coin: function () { tone(988, 0.07, 'square', 0.1, 0); tone(1319, 0.12, 'square', 0.1, 0.06); },
    gift: function () {
      // v7: 관리자 지원/선물 도착 — 반짝이는 금빛 6음 차임 + 작은 폭발
      [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) {
        tone(f, 0.34, 'triangle', 0.14, i * 0.065);
        tone(f * 2.005, 0.22, 'sine', 0.06, i * 0.065 + 0.012);
      });
      noise(0.35, 0.12, 0.05, 5200, 1.6, undefined, 1400);
      tone(261.6, 0.9, 'sine', 0.08, 0.4);
      tone(392, 0.9, 'sine', 0.07, 0.42);
    },
    potion: function () { tone(520, 0.09, 'sine', 0.14, 0, 820, 0.1); tone(780, 0.12, 'sine', 0.12, 0.08, 1100, 0.1); },
    levelup: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.22, 'square', 0.13, i * 0.09); }); },
    advance: function (jobLine, stage) {
      const fn = ADV_SOUNDS[jobLine] || ADV_SOUNDS.default;
      fn(stage || 0);
      stats.advance.push({ jobLine: jobLine || 'default', stage: stage || 0, at: Date.now() });
      if (stats.advance.length > 20) stats.advance.shift();
    },
    jecheonAwaken: function (stage) {
      jecheonFanfare(stage || 1);
      stats.jecheon.push({ stage: stage || 1, at: Date.now() });
      stats.lastFanfare = { kind: 'jecheon', stage: stage || 1, duration: 5.0, at: Date.now() };
    },
    okhwangAwaken: function (stage) {
      okhwangFanfare(stage || 1);
      stats.okhwang.push({ stage: stage || 1, at: Date.now() });
      stats.lastFanfare = { kind: 'okhwang', stage: stage || 1, duration: 5.0, at: Date.now() };
    },
    gachaOpen: function () { for (let i = 0; i < 8; i++) { noise(0.05, 0.14, i * 0.1, 900 + i * 240, 1.2); tone(220 + i * 40, 0.08, 'triangle', 0.05, i * 0.1); } },
    gachaReveal: function (tier) {
      gachaImpact(tier || 'rare');
      stats.gacha.push({ tier: tier || 'rare', at: Date.now() });
      if (stats.gacha.length > 20) stats.gacha.shift();
    },
    portal: function () { tone(300, 0.3, 'sine', 0.14, 0, 900, 0.28); tone(600, 0.3, 'triangle', 0.08, 0.05, 1300, 0.25); },
    buy: function () { tone(660, 0.07, 'square', 0.12, 0); tone(990, 0.1, 'square', 0.12, 0.06); },
    deny: function () { tone(196, 0.14, 'square', 0.12, 0); tone(147, 0.18, 'square', 0.12, 0.1); },
    click: function () { tone(880, 0.04, 'square', 0.08, 0); },
    death: function () { [330, 262, 196, 131].forEach(function (f, i) { tone(f, 0.3, 'sawtooth', 0.14, i * 0.16); }); },

    bgmStart: function () { startBgm(currentTrack || 'safe'); },
    bgmStop: function () { stopBgm(); },
    setBgmTrack: function (id) { return setBgmTrack(id); },
    playBgm: function (id) { return setBgmTrack(id); },
    getBgmTrack: function () { return currentTrack; },
    setBgmTempo: function (fast) { return setBgmTrack(fast ? 'normal' : 'safe'); },
  };


  /* =========================================================================
     v8: 스킬·직업별 차별화된 합성 효과음 (검격 · 연타 · 총성 · 대포 · 활 · 단검 · 아케인 · 방패 · 성광 · 류트 · 번개 · 메테오 ...)
     ========================================================================= */
  function skillKeyFor(kind, wk, jobId) {
    // v8: 제천대성(불꽃·여의봉·분신) vs 옥황상제(천벌·옥새·성좌) — 완전히 다른 스킬 효과음
    if (jobId === 'jecheon') {
      if (kind === 'ruyiSlam') return 'ruyiSlam';
      if (kind === 'clones') return 'clones';
      if (kind === 'fireTornado') return 'fireTornado';
      if (kind === 'fireBurst') return 'fireBurst';
      if (kind === 'dashStrike') return 'fireDash';
      if (kind === 'beam' || kind === 'nova') return 'holy';
      if (kind === 'meteors' || kind === 'aoe') return 'meteor';
      if (kind === 'chain') return 'lightning';
      return 'goldSlash';
    }
    if (jobId === 'okhwang') {
      if (kind === 'heavenBolts') return 'heavenBolts';
      if (kind === 'jadeSeal') return 'jadeSeal';
      if (kind === 'starRay') return 'starRay';
      if (kind === 'dashStrike') return 'thunderDash';
      if (kind === 'chain') return 'lightning';
      if (kind === 'beam' || kind === 'nova') return 'holy';
      if (kind === 'aoe' || kind === 'meteors') return 'thunderNova';
      return 'thunderNova';
    }
    if (kind === 'multi' || kind === 'uppercut') {
      return wk === 'fist' ? 'punch' : wk === 'gun' ? 'gunburst' : wk === 'launcher' ? 'rocket' : wk === 'cannon' ? 'cannon' : wk === 'bow' ? 'bowRapid' : wk === 'dagger' ? 'dagger' : 'slash';
    }
    if (kind === 'slash' || kind === 'spin' || kind === 'wave') {
      return wk === 'shield' ? 'shield' : (wk === 'holySword' || wk === 'holyStaff') ? 'holy' : wk === 'magicSword' ? 'magic' : wk === 'dagger' ? 'dagger' : 'slash';
    }
    if (kind === 'projectile') {
      return wk === 'gun' ? 'gun' : wk === 'launcher' ? 'rocket' : wk === 'cannon' ? 'cannon' : wk === 'bow' ? 'bow' : wk === 'holyStaff' ? 'holy' : wk === 'lute' ? 'lute' : wk === 'tome' ? 'arcane' : 'fire';
    }
    if (kind === 'beam') {
      return (wk === 'cannon' || wk === 'launcher') ? 'cannon' : wk === 'lute' ? 'lute' : wk === 'magicSword' ? 'magic' : (wk === 'holyStaff' || wk === 'holySword') ? 'holy' : wk === 'bow' ? 'bowRapid' : 'beam';
    }
    if (kind === 'nova') return (wk === 'holyStaff' || wk === 'holySword') ? 'holy' : wk === 'lute' ? 'lute' : wk === 'shield' ? 'shield' : 'nova';
    if (kind === 'aoe') return (wk === 'cannon' || wk === 'launcher') ? 'cannon' : 'boom';
    if (kind === 'chain') return 'lightning';
    if (kind === 'meteors') return 'meteor';
    if (kind === 'dashStrike') return 'dash';
    return 'arcane';
  }
  const SKILL_SFX = {
    slash: function () { noise(0.1, 0.26, 0, 3200, 0.9, undefined, 900); tone(980, 0.13, 'sawtooth', 0.1, 0, 260, 0.12); tone(1560, 0.16, 'triangle', 0.06, 0.02, 3200, 0.13); },
    magic: function () { noise(0.14, 0.16, 0, 2400, 1.2, undefined, 5200); tone(520, 0.2, 'triangle', 0.11, 0, 1240, 0.18); tone(780, 0.24, 'sine', 0.09, 0.04, 2080, 0.2); },
    holy: function () { [523, 784, 1047, 1568].forEach(function (f, i) { tone(f, 0.34, 'sine', 0.09, i * 0.035, f * 1.01, 0.3); }); noise(0.26, 0.1, 0.02, 6400, 1.4, undefined, 2200); tone(261, 0.4, 'triangle', 0.07, 0.02); },
    punch: function () { [0, 0.06, 0.12, 0.18].forEach(function (w, i) { noise(0.06, 0.24, w, 420 + i * 80, 0.7, undefined, 180); tone(120 - i * 10, 0.07, 'square', 0.13, w, 60, 0.06); }); },
    gunburst: function () { [0, 0.07, 0.14, 0.21].forEach(function (w) { noise(0.05, 0.24, w, 3600, 1.8, undefined, 700); tone(900, 0.05, 'square', 0.08, w, 200, 0.05); }); },
    gun: function () { noise(0.09, 0.32, 0, 4200, 2.0, undefined, 500); tone(1100, 0.08, 'square', 0.14, 0, 180, 0.08); tone(220, 0.12, 'sine', 0.1, 0.01, 70, 0.11); },
    rocket: function () { noise(0.38, 0.2, 0, 900, 0.8, undefined, 4200); tone(180, 0.34, 'sawtooth', 0.1, 0, 760, 0.3); },
    cannon: function () { noise(0.4, 0.36, 0, 180, 0.5, undefined, 45); tone(86, 0.42, 'sine', 0.3, 0, 32, 0.4); tone(160, 0.16, 'square', 0.12, 0, 60, 0.14); noise(0.22, 0.14, 0.05, 1800, 0.8, undefined, 320); },
    bow: function () { tone(210, 0.1, 'triangle', 0.16, 0, 640, 0.09); noise(0.06, 0.18, 0, 5200, 2.6, undefined, 1400); tone(1280, 0.14, 'sine', 0.06, 0.02, 2100, 0.12); },
    bowRapid: function () { [0, 0.07, 0.14, 0.21, 0.28].forEach(function (w) { noise(0.04, 0.16, w, 4800, 2.6, undefined, 1600); tone(260, 0.06, 'triangle', 0.11, w, 700, 0.05); }); },
    dagger: function () { [0, 0.07].forEach(function (w, i) { noise(0.07, 0.22, w, 4600 + i * 600, 2.2, undefined, 1700); tone(1480 + i * 260, 0.1, 'sawtooth', 0.09, w, 360, 0.09); }); },
    staff: function () { tone(660, 0.26, 'sine', 0.11, 0, 1320, 0.22); noise(0.18, 0.12, 0.02, 2600, 1.6, undefined, 5200); tone(990, 0.2, 'triangle', 0.06, 0.05, 1980, 0.18); },
    arcane: function () { [523, 659, 880, 1175].forEach(function (f, i) { tone(f, 0.24, 'sine', 0.09, i * 0.035, f * 1.25, 0.2); }); noise(0.22, 0.1, 0.03, 3600, 1.8, undefined, 7200); },
    shield: function () { noise(0.14, 0.3, 0, 240, 0.7, undefined, 120); tone(140, 0.2, 'square', 0.18, 0, 70, 0.18); tone(620, 0.22, 'triangle', 0.09, 0.02, 480, 0.2); },
    tome: function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.3, 'sine', 0.08, i * 0.05, f * 1.02, 0.26); }); noise(0.3, 0.07, 0.05, 1800, 1.4, undefined, 4600); },
    lute: function () { [330, 440, 554, 659, 880].forEach(function (f, i) { tone(f, 0.34, 'triangle', 0.1, i * 0.045); tone(f * 2, 0.18, 'sine', 0.04, i * 0.045 + 0.01); }); noise(0.07, 0.08, 0.02, 4200, 2.0); },
    fire: function () { noise(0.26, 0.22, 0, 700, 0.7, undefined, 200); tone(300, 0.24, 'sawtooth', 0.1, 0, 90, 0.22); noise(0.18, 0.1, 0.05, 2600, 1.0); },
    boom: function () { noise(0.3, 0.34, 0, 240, 0.5, undefined, 60); tone(110, 0.3, 'sine', 0.26, 0, 40, 0.28); tone(220, 0.12, 'square', 0.1, 0, 80, 0.1); },
    nova: function () { tone(240, 0.34, 'sine', 0.16, 0, 960, 0.3); tone(360, 0.32, 'triangle', 0.1, 0.04, 1440, 0.28); noise(0.34, 0.18, 0.02, 1400, 0.9, undefined, 5200); },
    beam: function () { tone(200, 0.42, 'sawtooth', 0.15, 0, 620, 0.34); tone(400, 0.42, 'square', 0.08, 0.02, 1240, 0.36); noise(0.4, 0.16, 0.02, 2200, 1.1, undefined, 6400); },
    lightning: function () { for (let i = 0; i < 5; i++) { noise(0.05, 0.24, i * 0.055, 4200 + (i % 2) * 2400, 2.2, undefined, 1200); tone(1400 - i * 180, 0.05, 'sawtooth', 0.09, i * 0.055, 320, 0.05); } tone(110, 0.24, 'sine', 0.12, 0, 60, 0.22); },
    meteor: function () { [0, 0.1, 0.2].forEach(function (w, i) { tone(1800 - i * 240, 0.3, 'sawtooth', 0.07, w, 260, 0.28); noise(0.26, 0.1, w, 1400, 0.9, undefined, 260); }); noise(0.42, 0.3, 0.26, 200, 0.5, undefined, 45); tone(96, 0.4, 'sine', 0.24, 0.26, 36, 0.38); },
    dash: function () { noise(0.16, 0.22, 0, 3800, 1.4, undefined, 900); tone(760, 0.14, 'sawtooth', 0.09, 0.02, 240, 0.12); },
    /* ---- v8: 제천대성 전용 (금빛 여의봉 · 분신 · 화염) ---- */
    goldSlash: function () { noise(0.13, 0.24, 0, 2600, 0.8, undefined, 1400); tone(440, 0.22, 'sawtooth', 0.12, 0, 990, 0.2); tone(1470, 0.2, 'triangle', 0.09, 0.02, 2940, 0.18); tone(110, 0.16, 'sine', 0.1, 0.02); },
    ruyiSlam: function () {
      // 거대 여의봉이 하늘에서 휘둘러지는 윙 + 지면 강타 폭음 + 금빛 울림
      noise(0.34, 0.2, 0, 2400, 0.9, undefined, 260); tone(1200, 0.32, 'sawtooth', 0.1, 0, 140, 0.3);
      noise(0.46, 0.4, 0.24, 150, 0.5, undefined, 38); tone(72, 0.5, 'sine', 0.34, 0.24, 26, 0.46); tone(160, 0.2, 'square', 0.14, 0.24, 50, 0.18);
      [523, 784, 1047].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.07, 0.3 + i * 0.02, f * 0.99, 0.46); });
      noise(0.24, 0.16, 0.3, 3200, 1.2, undefined, 600);
    },
    clones: function () {
      // 분신들이 사방에서 잇달아 내리치는 연속 금빛 스윙 (5연타)
      for (let i = 0; i < 5; i++) { const w = i * 0.085; noise(0.06, 0.2, w, 3400 + (i % 2) * 1200, 1.6, undefined, 900); tone(980 - i * 70, 0.08, 'sawtooth', 0.11, w, 420, 0.07); tone(1960 - i * 90, 0.07, 'triangle', 0.06, w + 0.01, 900, 0.06); }
      tone(1320, 0.3, 'triangle', 0.09, 0.42, 1760, 0.26); tone(660, 0.3, 'square', 0.05, 0.42, 990, 0.26);
    },
    fireTornado: function () {
      // 소용돌이치는 화염 회오리 — 저음 럼블 + 상승하는 화염 노이즈 + 타닥거림
      noise(0.9, 0.24, 0, 300, 0.6, undefined, 2600); tone(90, 0.9, 'sawtooth', 0.13, 0, 220, 0.85);
      for (let i = 0; i < 6; i++) noise(0.07, 0.12, 0.08 + i * 0.13, 1400 + i * 320, 1.0, undefined, 700);
      tone(330, 0.7, 'triangle', 0.07, 0.05, 880, 0.6);
    },
    fireBurst: function () {
      // 화안(火眼)이 모였다가 대폭발 — 차징 상승음 → 강렬한 불꽃 폭발
      tone(220, 0.26, 'sine', 0.12, 0, 880, 0.26); tone(440, 0.26, 'triangle', 0.08, 0.03, 1760, 0.24);
      noise(0.5, 0.42, 0.27, 160, 0.5, undefined, 40); tone(64, 0.55, 'sine', 0.36, 0.27, 24, 0.5);
      noise(0.4, 0.24, 0.3, 2800, 0.8, undefined, 320); tone(760, 0.3, 'sawtooth', 0.12, 0.27, 120, 0.28);
      [392, 523, 784, 1047].forEach(function (f, i) { tone(f, 0.46, 'triangle', 0.07, 0.33 + i * 0.025, f * 0.98, 0.4); });
    },
    fireDash: function () { noise(0.2, 0.24, 0, 4200, 1.3, undefined, 700); tone(820, 0.16, 'sawtooth', 0.1, 0.02, 180, 0.14); noise(0.26, 0.16, 0.05, 900, 0.7, undefined, 260); tone(140, 0.22, 'sine', 0.12, 0.03, 70, 0.2); },
    /* ---- v8: 옥황상제 전용 (천벌 뇌전 · 옥새 · 성좌 광선) ---- */
    thunderNova: function () { noise(0.24, 0.24, 0, 240, 0.6, undefined, 80); tone(110, 0.3, 'sine', 0.2, 0, 42, 0.28); for (let i = 0; i < 4; i++) noise(0.05, 0.2, i * 0.06, 4600 + i * 900, 2.4, undefined, 1500); tone(1320, 0.3, 'sine', 0.09, 0.03, 1980, 0.26); tone(660, 0.36, 'triangle', 0.07, 0.04, 660, 0.3); },
    thunderDash: function () { for (let i = 0; i < 3; i++) noise(0.04, 0.22, i * 0.045, 5200, 2.6, undefined, 1800); tone(1600, 0.14, 'sawtooth', 0.1, 0.02, 320, 0.12); tone(130, 0.18, 'sine', 0.1, 0.02, 70, 0.16); },
    heavenBolts: function () {
      // 하늘에서 내리꽂히는 다중 천벌 벼락 — 날카로운 벼락 크랙 + 천둥 럼블이 여러 번
      for (let i = 0; i < 4; i++) {
        const w = i * 0.085;
        noise(0.07, 0.3, w, 5200 + (i % 2) * 1800, 2.4, undefined, 1100); tone(1900 - i * 140, 0.07, 'sawtooth', 0.11, w, 300, 0.06);
        noise(0.3, 0.16, w + 0.03, 180, 0.5, undefined, 45); tone(84, 0.32, 'sine', 0.16, w + 0.03, 36, 0.3);
      }
      tone(2637, 0.26, 'sine', 0.06, 0.18, 3520, 0.22); tone(1319, 0.4, 'triangle', 0.07, 0.26);
    },
    jadeSeal: function () {
      // 거대 옥새가 하늘에서 내려와 짓누르는 소리 — 낙하 바람 + 청옥 울림 + 묵직한 충격
      noise(0.4, 0.2, 0, 700, 0.6, undefined, 180); tone(300, 0.4, 'sawtooth', 0.08, 0, 90, 0.38);
      [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.5, 'sine', 0.07, 0.06 + i * 0.03, f * 1.002, 0.44); });
      noise(0.46, 0.38, 0.42, 120, 0.5, undefined, 36); tone(58, 0.52, 'sine', 0.34, 0.42, 22, 0.48); tone(140, 0.22, 'square', 0.12, 0.42, 46, 0.2);
      gong(0.46, 0.16, 196);
    },
    starRay: function () {
      // 성좌가 정렬되며 천상의 광선이 내려꽂히는 소리 — 천상의 종소리 + 하강 빔
      [659, 880, 1109, 1319, 1760].forEach(function (f, i) { tone(f, 0.44, 'sine', 0.085, i * 0.03, f * 1.003, 0.4); tone(f * 2, 0.26, 'triangle', 0.04, i * 0.03 + 0.01); });
      noise(0.5, 0.14, 0.1, 6200, 1.6, undefined, 1400); tone(1047, 0.5, 'sine', 0.11, 0.22, 2093, 0.42); tone(523, 0.5, 'sawtooth', 0.07, 0.22, 1047, 0.42);
      tone(1568, 0.36, 'triangle', 0.07, 0.38, 1568, 0.3);
    },
  };

  /* =========================================================================
     직업별 전직 팬페어 (각각 다른 음색 · 리듬 · 멜로디)
     ========================================================================= */
  function advSword() { // 검사 — 날카로운 검기 팬페어
    noise(0.35, 0.3, 0, 5200, 1.5, undefined, 900);
    tone(2400, 0.25, 'sawtooth', 0.12, 0, 3600, 0.12);
    [659, 784, 988, 1319, 1568, 2093].forEach(function (f, i) {
      tone(f, 0.2, 'triangle', 0.16, 0.1 + i * 0.075, f * 1.02, 0.15);
      noise(0.08, 0.12, 0.1 + i * 0.075, 4200, 2.0);
    });
    noise(0.5, 0.26, 0.65, 3000, 0.9, undefined, 700);
    tone(1319, 0.6, 'sine', 0.1, 0.62);
  }
  function advFighter() { // 파이터 — 묵직한 타격 · 기합
    [0, 0.16, 0.32].forEach(function (w, i) {
      noise(0.18, 0.35, w, 180, 0.7); tone(90 - i * 10, 0.22, 'sine', 0.32, w, 45, 0.2);
    });
    tone(180, 0.3, 'sawtooth', 0.16, 0.48, 420, 0.2); // 기합: 상승 굉음
    [196, 247, 294, 392, 523].forEach(function (f, i) { tone(f, 0.18, 'square', 0.15, 0.55 + i * 0.08); });
    noise(0.35, 0.34, 0.95, 260, 0.5); tone(70, 0.4, 'sine', 0.34, 0.95, 40, 0.35);
  }
  function advMage() { // 마법사 — 신비로운 아케인 차임
    [523, 622, 740, 880, 1047, 1245, 1480, 1760].forEach(function (f, i) {
      tone(f, 0.5, 'sine', 0.14, i * 0.07);
      tone(f * 2.005, 0.35, 'triangle', 0.06, i * 0.07 + 0.02);
    });
    tone(130.8, 1.2, 'sine', 0.1, 0, 196, 1.0);
    noise(0.8, 0.12, 0.3, 6000, 1.2, undefined, 2000);
    tone(1568, 0.7, 'triangle', 0.1, 0.66, 1976, 0.6);
  }
  function advTank() { // 탱커 — 웅장한 철갑/호른
    tone(98, 0.4, 'sawtooth', 0.2, 0, 130, 0.35); tone(147, 0.4, 'sawtooth', 0.14, 0.02, 196, 0.35);
    tone(98, 0.75, 'sawtooth', 0.2, 0.3, 146, 0.35); tone(147, 0.75, 'sawtooth', 0.14, 0.32, 220, 0.35); tone(196, 0.75, 'triangle', 0.12, 0.34, 294, 0.35);
    noise(0.22, 0.3, 0.95, 700, 2.5); tone(146, 0.9, 'triangle', 0.16, 0.95, 73, 0.8); tone(220, 0.8, 'sawtooth', 0.1, 1.0, 110, 0.7);
    noise(0.4, 0.26, 1.2, 220, 0.6);
  }
  function advHealer() { // 힐러 — 성스러운 하프/합창 코드
    [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 1.1, 'sine', 0.11, i * 0.06); tone(f * 0.5, 1.2, 'triangle', 0.07, i * 0.06); });
    [392, 494, 587, 784, 988, 1175].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.14, 0.25 + i * 0.1); });
    tone(1568, 0.9, 'sine', 0.1, 0.9, 1568, 0.9); tone(1319, 0.9, 'sine', 0.08, 0.9);
    noise(0.6, 0.08, 0.7, 7000, 1.2, undefined, 3000);
  }
  function advDefault(stage) { [392, 523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.15, i * 0.08); }); }
  function advGunner() { // 거너 — 연속 사격 + 탄피 리코셰
    [0, 0.12, 0.24, 0.36].forEach(function (w, i) { noise(0.07, 0.34, w, 2400 + i * 200, 1.4, undefined, 600); tone(620 + i * 60, 0.08, 'square', 0.16, w, 160, 0.07); });
    [0.62, 0.74, 0.86].forEach(function (w, i) { tone(1800 + i * 300, 0.16, 'sine', 0.12, w, 2600 + i * 200, 0.12); noise(0.06, 0.18, w, 4200, 2.0); });
    [392, 523, 659, 984].forEach(function (f, i) { tone(f, 0.18, 'sawtooth', 0.12, 1.0 + i * 0.07); });
    noise(0.3, 0.28, 1.3, 260, 0.6); tone(90, 0.3, 'sine', 0.28, 1.3, 50, 0.26);
  }
  function advArcher() { // 궁수 — 활시위 팽 + 바람소리
    noise(0.25, 0.2, 0, 3200, 1.6, undefined, 900);
    tone(196, 0.32, 'triangle', 0.2, 0.05, 784, 0.2);
    noise(0.35, 0.16, 0.22, 1500, 1.2, undefined, 3200);
    [659, 880, 1175, 1568, 1976].forEach(function (f, i) { tone(f, 0.2, 'sine', 0.14, 0.35 + i * 0.085, f * 1.03, 0.16); noise(0.04, 0.1, 0.35 + i * 0.085, 5000, 2.4); });
    tone(392, 0.6, 'triangle', 0.12, 0.85); tone(523, 0.6, 'triangle', 0.1, 0.87); noise(0.5, 0.16, 0.9, 2200, 0.9, undefined, 500);
  }
  function advAssassin() { // 암살자 — 칼날 번뜩 + 그림자 휘몰이
    noise(0.1, 0.3, 0, 6200, 2.4, undefined, 1800); tone(2600, 0.14, 'sawtooth', 0.12, 0, 4200, 0.1);
    noise(0.1, 0.28, 0.18, 5200, 2.2, undefined, 1400); tone(2200, 0.14, 'sawtooth', 0.1, 0.18, 3800, 0.1);
    tone(146, 0.7, 'sawtooth', 0.16, 0.32, 55, 0.6); noise(0.8, 0.2, 0.32, 500, 0.8, undefined, 120);
    [988, 1175, 1480, 1760, 2349].forEach(function (f, i) { tone(f, 0.12, 'square', 0.1, 0.55 + i * 0.06); });
    noise(0.25, 0.3, 1.05, 3000, 1.4, undefined, 500); tone(73, 0.5, 'sine', 0.3, 1.05, 40, 0.46);
  }
  function advLancer() { // 창기사 — 창 돌격 + 기병 나팔
    noise(0.3, 0.26, 0, 900, 0.9, undefined, 2600);
    [147, 196, 247, 294, 392].forEach(function (f, i) { tone(f, 0.42, 'sawtooth', 0.16, 0.08 + i * 0.07, f * 1.01, 0.36); });
    tone(294, 0.5, 'square', 0.12, 0.5, 440, 0.42); tone(392, 0.5, 'triangle', 0.12, 0.52, 587, 0.42);
    noise(0.4, 0.28, 0.95, 500, 1.8, undefined, 180); tone(98, 0.5, 'sine', 0.3, 0.95, 60, 0.45);
    [587, 784, 988, 1175].forEach(function (f, i) { tone(f, 0.26, 'square', 0.13, 1.1 + i * 0.07); });
  }
  function advSummoner() { // 소환사 — 정령의 종소리 + 마법진 소용돌이
    tone(131, 1.3, 'sine', 0.14, 0, 262, 1.1); tone(196, 1.1, 'triangle', 0.08, 0.1, 392, 0.9);
    [523, 784, 1047, 1175, 1568, 2093].forEach(function (f, i) { tone(f, 0.5, 'sine', 0.13, 0.12 + i * 0.09); tone(f * 2.01, 0.3, 'triangle', 0.05, 0.12 + i * 0.09 + 0.02); });
    for (let i = 0; i < 6; i++) noise(0.22, 0.1, 0.2 + i * 0.14, 1400 + i * 320, 2.2, undefined, 3600);
    tone(1047, 1.0, 'sine', 0.14, 1.0); tone(1568, 1.0, 'sine', 0.1, 1.02); noise(0.5, 0.16, 1.05, 260, 0.6);
  }
  function advCannon() { // 캐논슈터 — 함포 발사 + 폭발
    noise(0.5, 0.36, 0, 140, 0.6, undefined, 40); tone(64, 0.5, 'sine', 0.34, 0, 34, 0.46);
    noise(0.6, 0.24, 0.3, 600, 0.7, undefined, 120);
    [110, 131, 165, 220].forEach(function (f, i) { tone(f, 0.3, 'sawtooth', 0.16, 0.55 + i * 0.08, f * 1.4, 0.24); });
    noise(0.7, 0.3, 1.0, 200, 0.5, undefined, 50); tone(55, 0.6, 'sine', 0.32, 1.0, 30, 0.55);
    [330, 392, 494, 660].forEach(function (f, i) { tone(f, 0.26, 'square', 0.13, 1.25 + i * 0.06); });
  }
  function advBard() { // 음유시인 — 류트 스트럼 + 화려한 선율
    [330, 392, 494, 523, 659, 784].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.14, i * 0.055); noise(0.05, 0.08, i * 0.055, 3600, 2.0); });
    const mel = [659, 784, 880, 784, 659, 587, 523, 587, 784, 988, 1047, 1319];
    mel.forEach(function (f, i) { tone(f, 0.24, 'square', 0.11, 0.5 + i * 0.075); tone(f * 0.5, 0.3, 'triangle', 0.08, 0.5 + i * 0.075); });
    [262, 330, 392, 523].forEach(function (f) { tone(f, 1.2, 'sine', 0.06, 1.4); });
    noise(0.5, 0.18, 0.5, 5200, 1.6, undefined, 1500); tone(1319, 0.8, 'sine', 0.1, 1.42);
  }

  const ADV_SOUNDS = { sword: advSword, fighter: advFighter, mage: advMage, tank: advTank, healer: advHealer, gunner: advGunner, archer: advArcher, assassin: advAssassin, lancer: advLancer, summoner: advSummoner, cannon: advCannon, bard: advBard, default: advDefault };

  /* =========================================================================
     제천대성 5초 각성 팬페어 — 징(gong) · 태고 북 · 오음계 아르페지오 · 합창
     ========================================================================= */
  function jecheonFanfare(stage) {
    if (!ensure()) return;
    resume();
    const lift = Math.max(0, Math.min(4, stage - 1));
    const base = 146.83 * Math.pow(2, lift * 1 / 12); // 초월 단계마다 조금씩 상승
    // 0.0s — 거대한 징 + 저음 드럼
    gong(0, 0.34, 62); gong(0.02, 0.22, 92);
    tone(48, 0.5, 'sine', 0.34, 0, 34, 0.45);
    // 0.35 – 1.9s — 태고 북 점점 빨라지는 연타
    let bt = 0.35, gap = 0.32;
    for (let i = 0; i < 8; i++) { noise(0.14, 0.26, bt, 150 + (i % 3) * 40, 0.7); tone(82, 0.16, 'sine', 0.28, bt, 45, 0.14); bt += gap; gap = Math.max(0.12, gap * 0.86); }
    // 0.9s – 2.6s — 오음계 상행 아르페지오 (동양풍)
    const penta = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3, 4]; // D major pentatonic ratios
    penta.forEach(function (r, i) {
      const f = base * r;
      tone(f, 0.32, 'triangle', 0.17, 0.9 + i * 0.14);
      tone(f * 2, 0.24, 'sine', 0.09, 0.9 + i * 0.14 + 0.01);
      if (i % 2 === 0) tone(f / 2, 0.4, 'sine', 0.08, 0.9 + i * 0.14);
    });
    // 1.2s – 2.6s — 금빛 심벌 스위시
    noise(0.9, 0.2, 1.2, 6500, 1.4, undefined, 1200); noise(0.6, 0.16, 2.0, 7800, 1.8, undefined, 2600);
    // 2.6s – 3.9s — 웅장한 합창 코드 (D + A + F#) + 불꽃 굉음
    [base, base * 5 / 3, base * 2, base * 9 / 4].forEach(function (f, i) { tone(f, 1.5, 'sawtooth', 0.075, 2.6, f * 1.004, 1.4); tone(f * 2, 1.3, 'triangle', 0.07, 2.62); });
    tone(55, 0.9, 'sine', 0.3, 2.65, 40, 0.8); noise(0.8, 0.24, 2.6, 380, 0.6, undefined, 160);
    [3.0, 3.12, 3.24, 3.36, 3.48, 3.6].forEach(function (w, i) { tone(base * 4 * penta[(i + 4) % penta.length], 0.2, 'sine', 0.11, w); });
    // 3.9s – 5.0s — 대마무리: 징 + 폭발 + 승리의 화음
    gong(3.95, 0.4, 61.7); noise(0.8, 0.3, 4.0, 220, 0.5, undefined, 70); tone(46, 0.8, 'sine', 0.3, 4.0, 30, 0.8);
    [base * 2, base * 2.5, base * 3, base * 4].forEach(function (f, i) { tone(f, 1.0, 'triangle', 0.14, 4.0 + i * 0.04); });
    [base * 4, base * 4.5, base * 5, base * 6].forEach(function (f, i) { tone(f, 0.35, 'sine', 0.1, 4.35 + i * 0.09); });
    if (stage >= 4) { [base * 6, base * 8, base * 12].forEach(function (f, i) { tone(f, 0.7, 'sine', 0.08, 4.45 + i * 0.07); }); }
  }

  /* =========================================================================
     옥황상제 5초 각성 팬페어 — 청옥 종(gong) · 천상의 종소리 · 우레(천둥) · 성가
     제천대성(징·태고 북·오음계)과 완전히 다른 음색/구성: 맑은 청옥 타격으로 시작해
     천상의 벨 아르페지오, 구르는 천둥과 벼락, 고결한 성가 코드로 마무리한다.
     ========================================================================= */
  function jadeGong(when, vol, base) {
    base = base || 220;
    tone(base, 2.2, 'sine', vol, when, base * 0.82, 2.0);
    tone(base * 2.76, 1.6, 'triangle', vol * 0.5, when, base * 2.1, 1.4);
    tone(base * 4.1, 1.0, 'sine', vol * 0.28, when, base * 3.3, 0.9);
    noise(0.6, vol * 0.3, when, 3200, 2.2, undefined, 900);
  }
  function okhwangFanfare(stage) {
    if (!ensure()) return;
    resume();
    const lift = Math.max(0, Math.min(4, stage - 1));
    const base = 220 * Math.pow(2, lift * 1 / 12); // 초월마다 반음씩 상승
    // 0.0s — 청옥 종소리 + 고결한 개방 화음 (C5 + G5)
    jadeGong(0.0, 0.3, base);
    jadeGong(0.08, 0.18, base * 1.5);
    [base, base * 1.5, base * 2].forEach(function (f, i) { tone(f, 1.4, 'sine', 0.08, 0.02 + i * 0.03, f * 1.002, 1.3); });
    // 0.5s – 1.9s — 천상의 종소리 아르페지오 (장음계 + 9음, 벨 타임)
    const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 27 / 8, 15 / 4];
    scale.forEach(function (r, i) {
      const f = base * 2 * r;
      tone(f, 0.5, 'sine', 0.16, 0.5 + i * 0.12);
      tone(f * 2.005, 0.3, 'triangle', 0.07, 0.5 + i * 0.12 + 0.01);
      noise(0.06, 0.08, 0.5 + i * 0.12, 7000, 2.5);
    });
    // 1.1s – 2.8s — 천둥(우레)이 몰아친다: 낮은 럼블 + 번쩍이는 벼락 파열
    for (let i = 0; i < 4; i++) {
      const t0 = 1.15 + i * 0.34;
      noise(0.7, 0.26, t0, 140, 0.5, undefined, 46);
      tone(52, 0.6, 'sawtooth', 0.2, t0, 30, 0.55);
      noise(0.1, 0.22, t0 + 0.02, 5200, 1.6, undefined, 1400);
    }
    // 2.2s – 3.6s — 고결한 성가(장엄한 4성부 코드) + 청옥 반짝임
    const chord = [base, base * 5 / 4, base * 3 / 2, base * 2, base * 2.5];
    chord.forEach(function (f, i) { tone(f, 1.7, 'sine', 0.09, 2.2 + i * 0.05, f * 1.003, 1.6); tone(f * 0.5, 1.7, 'triangle', 0.07, 2.2); tone(f * 2, 1.2, 'sine', 0.05, 2.25); });
    for (let i = 0; i < 8; i++) tone(base * 4 * scale[(i * 2) % scale.length], 0.18, 'sine', 0.08, 2.4 + i * 0.14);
    // 3.6s – 5.0s — 대심판: 거대한 청옥 종 + 천둥 폭발 + 승천하는 종소리
    jadeGong(3.65, 0.4, base * 1.5);
    noise(0.9, 0.3, 3.7, 120, 0.5, undefined, 40); tone(44, 0.9, 'sine', 0.3, 3.7, 28, 0.85);
    [base * 2, base * 2.5, base * 3, base * 4, base * 5].forEach(function (f, i) { tone(f, 1.2, 'sine', 0.12, 3.72 + i * 0.05); });
    [base * 6, base * 7.5, base * 9].forEach(function (f, i) { tone(f, 0.6, 'triangle', 0.08, 4.25 + i * 0.08); });
    if (stage >= 4) { [base * 8, base * 10, base * 12, base * 16].forEach(function (f, i) { tone(f, 0.9, 'sine', 0.08, 4.4 + i * 0.06); }); jadeGong(4.5, 0.22, base * 2); }
  }

  /* =========================================================================
     v5: 맵별 BGM — 안전지대 · 일반 · 엘리트 · 수로왕릉 · 구산중 · PVP (6종)
     각각 다른 조성 · 템포 · 악기(파형) · 베이스 · 타악기 패턴으로 합성한다.
     ========================================================================= */
  const BGM_TRACKS = {
    safe: {
      name: '평화로운 수련광장', tempo: 300, wave: 'triangle', bassWave: 'sine', leadVol: 0.12, bassVol: 0.16,
      melody: [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 880, 784, 659, 587],
      bass: [131, 131, 165, 165, 147, 147, 196, 196, 131, 131, 175, 175, 165, 165, 147, 147],
      pad: [262, 330, 392], perc: [0, 0, 0, 0], padVol: 0.05,
    },
    normal: {
      name: '구산동 들판의 모험', tempo: 250, wave: 'square', bassWave: 'triangle', leadVol: 0.1, bassVol: 0.15,
      melody: [392, 494, 587, 494, 440, 523, 659, 523, 392, 494, 587, 784, 659, 587, 494, 440],
      bass: [98, 98, 123, 123, 110, 110, 147, 147, 98, 98, 131, 131, 123, 123, 110, 110],
      pad: [196, 247, 294], perc: [0, 2, 0, 1], padVol: 0.04,
    },
    elite: {
      name: '골짜기의 긴장', tempo: 225, wave: 'sawtooth', bassWave: 'sawtooth', leadVol: 0.085, bassVol: 0.14,
      melody: [587, 698, 587, 466, 523, 622, 523, 440, 587, 698, 784, 698, 622, 523, 466, 440],
      bass: [73, 73, 87, 87, 65, 65, 98, 98, 73, 73, 87, 87, 82, 82, 73, 73],
      pad: [147, 175, 220], perc: [1, 0, 2, 0], padVol: 0.05,
    },
    boss: {
      name: '수로왕릉의 지배자', tempo: 200, wave: 'sawtooth', bassWave: 'sine', leadVol: 0.095, bassVol: 0.18,
      melody: [262, 311, 392, 466, 523, 466, 392, 311, 262, 311, 392, 523, 622, 523, 466, 392],
      bass: [65, 65, 65, 73, 73, 73, 87, 87, 98, 98, 98, 110, 110, 110, 98, 98],
      pad: [131, 155, 196], perc: [3, 1, 2, 1], padVol: 0.07,
    },
    final: {
      name: '구산중 원혼왕 최종결전', tempo: 170, wave: 'square', bassWave: 'sawtooth', leadVol: 0.09, bassVol: 0.17,
      melody: [659, 622, 587, 554, 523, 587, 622, 659, 784, 740, 659, 622, 554, 523, 466, 440],
      bass: [62, 62, 66, 66, 62, 62, 70, 70, 62, 62, 66, 66, 70, 70, 74, 74],
      pad: [124, 147, 175], perc: [3, 2, 1, 2], padVol: 0.065,
    },
    pvp: {
      name: '온라인 아레나 배틀', tempo: 185, wave: 'square', bassWave: 'square', leadVol: 0.085, bassVol: 0.16,
      melody: [440, 523, 659, 523, 440, 659, 784, 659, 523, 622, 784, 622, 523, 784, 880, 784],
      bass: [55, 55, 82, 82, 65, 65, 98, 98, 55, 55, 82, 82, 73, 73, 110, 110],
      pad: [165, 196, 247], perc: [3, 1, 3, 1], padVol: 0.04,
    },
  };

  function bgmHit(kind, step) {
    if (kind === 1) noise(0.03, 0.07, 0, 7600, 1.8, 'bgm');
    else if (kind === 2) noise(0.07, 0.12, 0, 4200, 1.4, 'bgm', 900);
    else if (kind === 3) { tone(52, 0.14, 'sine', 0.2, 0, 34, 0.12, 'bgm'); noise(0.07, 0.14, 0, 180, 0.7, 'bgm'); }
  }
  function stopBgm() { bgmOn = false; if (bgmTimer) clearInterval(bgmTimer); bgmTimer = null; }
  function startBgm(trackId) {
    const id = BGM_TRACKS[trackId] ? trackId : 'safe';
    if (bgmOn && currentTrack === id && bgmTimer) return;
    stopBgm();
    currentTrack = id; bgmOn = true; bgmStep = 0;
    const tr = BGM_TRACKS[id];
    bgmTimer = setInterval(function () {
      if (!ctx) return;
      const i = bgmStep % tr.melody.length;
      const f = tr.melody[i];
      tone(f, tr.tempo / 1000 * 0.92, tr.wave, tr.leadVol, 0, 0, 0, 'bgm');
      if (i % 2 === 0) tone(tr.bass[Math.floor(i / 2) % tr.bass.length], tr.tempo / 1000 * 1.55, tr.bassWave, tr.bassVol, 0, 0, 0, 'bgm');
      if (tr.pad && i % 8 === 0) tr.pad.forEach(function (pf) { tone(pf, tr.tempo / 1000 * 7.4, 'sine', tr.padVol || 0.04, 0, 0, 0, 'bgm'); });
      if (tr.perc) { const p = tr.perc[i % tr.perc.length]; if (p) bgmHit(p, i); }
      if (i === tr.melody.length - 1) tone(f * 1.5, tr.tempo / 1000 * 0.5, 'triangle', tr.leadVol * 0.6, 0, 0, 0, 'bgm');
      bgmStep++;
    }, tr.tempo);
  }
  function setBgmTrack(trackId) {
    const id = BGM_TRACKS[trackId] ? trackId : 'safe';
    const prev = currentTrack;
    currentTrack = id;
    stats.bgm.push({ track: id, prev: prev, at: Date.now(), name: BGM_TRACKS[id].name });
    if (stats.bgm.length > 30) stats.bgm.shift();
    if (bgmOn) startBgm(id);
    return id;
  }

  /* gacha impact — 화면을 울리는 합성 임팩트 + 등급별 팡파레 */
  function gachaImpact(tier) {
    if (!ensure()) return;
    resume();
    noise(0.5, 0.34, 0, 180, 0.5, undefined, 40); tone(58, 0.55, 'sine', 0.32, 0, 32, 0.5);
    noise(0.4, 0.18, 0.05, 5200, 1.3, undefined, 900);
    tone(392, 0.5, 'triangle', 0.1, 0.05, 784, 0.4);
    if (tier === 'myth') {
      [523, 659, 784, 1047, 1319, 1568, 2093, 2637].forEach(function (f, i) { tone(f, 0.4, 'triangle', 0.16, 0.18 + i * 0.08); tone(f * 2.005, 0.22, 'sine', 0.06, 0.18 + i * 0.08 + 0.02); });
      gong(0.5, 0.26, 110);
      [523, 659, 784, 1047].forEach(function (f) { tone(f, 1.3, 'sine', 0.1, 0.75); tone(f * 0.5, 1.3, 'triangle', 0.08, 0.75); });
      noise(0.9, 0.2, 0.72, 300, 0.6, undefined, 80);
    } else if (tier === 'legend') {
      [440, 554, 659, 880, 1108, 1319].forEach(function (f, i) { tone(f, 0.34, 'triangle', 0.15, 0.18 + i * 0.075); });
      [440, 554, 880].forEach(function (f) { tone(f, 1.0, 'sine', 0.08, 0.72); });
    } else if (tier === 'epic') {
      [392, 494, 587, 784, 988].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.14, 0.18 + i * 0.07); });
      tone(784, 0.8, 'sine', 0.08, 0.58);
    } else {
      [392, 523, 659, 784].forEach(function (f, i) { tone(f, 0.26, 'triangle', 0.13, 0.18 + i * 0.07); });
    }
  }

  return api;
})();
