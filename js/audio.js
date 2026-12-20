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
  let bgmTimer = null, bgmStep = 0, bgmOn = false;
  const stats = { advance: [], jecheon: [], okhwang: [], lastFanfare: null };

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = enabled ? 1 : 0; master.connect(ctx.destination);
      bgmBus = ctx.createGain(); bgmBus.gain.value = bgmVol * 0.55; bgmBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol * 0.9; sfxBus.connect(master);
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
      if (bgmBus) bgmBus.gain.value = bgmVol * 0.55;
      if (sfxBus) sfxBus.gain.value = sfxVol * 0.9;
    },
    getVolumes: function () { return { bgm: bgmVol, sfx: sfxVol }; },
    _stats: stats,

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

    bgmStart: function () {
      if (bgmOn) return;
      bgmOn = true; bgmStep = 0;
      const mel = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 880, 784, 659, 587];
      const bass = [131, 131, 165, 165, 147, 147, 196, 196, 131, 131, 175, 175, 165, 165, 147, 147];
      bgmTimer = setInterval(function () {
        if (!ctx) return;
        const i = bgmStep % mel.length;
        tone(mel[i], 0.24, 'triangle', 0.12, 0, 0, 0, 'bgm');
        if (i % 2 === 0) tone(bass[Math.floor(i / 2) % bass.length], 0.4, 'sine', 0.16, 0, 0, 0, 'bgm');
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
        if (!ctx) return;
        const i = bgmStep % mel.length;
        tone(mel[i], 0.22, 'triangle', 0.12, 0, 0, 0, 'bgm');
        if (i % 2 === 0) tone(bass[Math.floor(i / 2) % bass.length], 0.38, 'sine', 0.16, 0, 0, 0, 'bgm');
        bgmStep++;
      }, interval);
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

  const ADV_SOUNDS = { sword: advSword, fighter: advFighter, mage: advMage, tank: advTank, healer: advHealer, default: advDefault };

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

  return api;
})();
