/* =========================================================================
   리부트 김해: 각성 — render.js
   Canvas 2D 렌더러: 굵은 외곽선의 메이플풍 2D 그래픽, 캐릭터 · 몬스터 · 펫 ·
   허수아비 · 상점 · 포탈 · 스킬 이펙트 · 데미지 팝업 (100% 코드 드로잉)
   ========================================================================= */
'use strict';

const R = (function () {
  const FONT = '"Noto Sans CJK KR","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo","NanumGothic",sans-serif';
  const OUT = '#221a2e';
  let canvas = null, ctx = null;
  let dpr = 1, vw = 0, vh = 0;
  let scale = 1, viewW = 0, viewH = 0, camX = 0, camY = 0;
  let zoneCache = null, zoneCacheKey = '';
  let groundCanvas = null, groundKey = '';
  let fxLevel = 1;
  let caracalImg = null, caracalReady = false;
  let dogeImg = null, dogeReady = false;
  const bossImg = { suroKing: null, gosanLord: null };
  const bossReady = { suroKing: false, gosanLord: false };

  function setup(cv) {
    canvas = cv;
    ctx = cv.getContext('2d');
    try {
      caracalImg = new Image();
      caracalImg.onload = function () { caracalReady = true; };
      caracalImg.src = 'assets/caracal-acc.png?v=8';
      dogeImg = new Image();
      dogeImg.onload = function () { dogeReady = true; };
      dogeImg.src = 'assets/doge-acc.png?v=8';
      [['suroKing', 'assets/boss-suroking.png?v=8'], ['gosanLord', 'assets/boss-gosan.png?v=8']].forEach(function (bp) {
        const im = new Image();
        im.onload = function () { bossReady[bp[0]] = true; };
        im.src = bp[1]; bossImg[bp[0]] = im;
      });
    } catch (e) { /* ignore */ }
    resize();
  }
  function setFx(level) { fxLevel = Math.max(0, Math.min(1, level)); }

  function resize() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    vw = Math.max(200, Math.round(canvas.clientWidth || r.width || window.innerWidth));
    vh = Math.max(200, Math.round(canvas.clientHeight || r.height || window.innerHeight));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    computeScale();
  }

  function computeScale() {
    // v3: 모바일에서도 캐릭터·몬스터·UI가 크고 선명하게 보이도록 월드 스케일을 확대
    const aspect = vw / vh;
    if (aspect >= 1.05) scale = clamp(Math.min(vh / 540, vw / 960), 0.62, 1.2);
    else scale = clamp(Math.min(vw / 430, vh / 760), 0.62, 1.15);
    viewW = vw / scale; viewH = vh / scale;
  }

  /* ------------------------------------------------------------ helpers */
  function rr(x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fillStroke(fill, stroke, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 3.5; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function ell(x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    fillStroke(fill, stroke, lw);
  }
  function circ(x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    fillStroke(fill, stroke, lw);
  }
  function poly(points, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    fillStroke(fill, stroke, lw);
  }
  function txt(s, x, y, size, fill, stroke, align, strokeW, baseline) {
    ctx.font = '900 ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = baseline || 'middle';
    ctx.lineJoin = 'round';
    if (stroke !== null && stroke !== false) {
      ctx.strokeStyle = stroke || OUT;
      ctx.lineWidth = strokeW || Math.max(3, size * 0.2);
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = fill || '#fff';
    ctx.fillText(s, x, y);
  }
  function shadow(x, y, rx, ry) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,30,10,0.28)'; ctx.fill();
  }
  /* v7: 다층 마법진/룬 서클 헬퍼 */
  function spellCircle(x, y, r, color, spin, alpha, opts) {
    opts = opts || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = (alpha === undefined ? 0.85 : alpha) * Math.max(0.15, fxLevel);
    if (fxLevel > 0.05) { ctx.shadowColor = color; ctx.shadowBlur = 14 * fxLevel; }
    const squash = opts.squash === undefined ? 0.68 : opts.squash;
    ctx.save(); ctx.scale(1, squash); ctx.rotate(spin || 0);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.8, r * 0.036); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha *= 0.72; ctx.lineWidth = Math.max(1.2, r * 0.02);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    const n = opts.ticks || 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const inner = r * (i % 2 === 0 ? 0.8 : 0.84), outer = r * 0.96;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner); ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer); ctx.stroke();
    }
    ctx.globalAlpha *= 1.2;
    const sides = opts.sides || (r > 95 ? 6 : 4);
    ctx.beginPath();
    for (let i = 0; i <= sides * 2; i++) {
      const a = (i / (sides * 2)) * Math.PI * 2 + (i % 2 ? Math.PI / sides : 0);
      const pr = i % 2 === 0 ? r * 0.72 : r * 0.32;
      const px = Math.cos(a) * pr, py = Math.sin(a) * pr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + spin * 0.6;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, Math.max(1.3, r * 0.028), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }
  function starBurst(x, y, r, rot, color, alpha, rays) {
    rays = rays || 10;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha = alpha === undefined ? 0.9 : alpha;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const len = r * (i % 2 === 0 ? 1 : 0.6);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.085) * r * 0.12, Math.sin(a - 0.085) * r * 0.12);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + 0.085) * r * 0.12, Math.sin(a + 0.085) * r * 0.12);
      ctx.closePath(); ctx.fillStyle = i % 2 ? '#ffffff' : color; ctx.fill();
    }
    ctx.restore();
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* --------------------------------------------------- preview (menus) */
  function previewJob(cv, jobId, t, opts) {
    const c = cv.getContext('2d');
    const oldCtx = ctx, oldCanvas = canvas;
    const w = cv.width, h = cv.height;
    ctx = c; canvas = cv;
    c.clearRect(0, 0, w, h);
    const node = JOBS[jobId];
    if (!node) { ctx = oldCtx; canvas = oldCanvas; return; }
    c.save();
    c.translate(w / 2, h * 0.97);
    const s = Math.min(w / 122, h / 158);
    c.scale(s, s);
    if (opts && opts.doge && dogeReady) drawDogeAura(0, 0, t || 0, 0.72);
    drawChibi(node, 0, 0, 1, t || 0, { idle: true, preview: true });
    if (opts && opts.caracal && caracalReady) drawCaracalOrbit(0, 0, 1, t || 0, 0.85);
    if (opts && opts.doge && dogeReady) drawDogeOrbit(0, 0, 1, t || 0, 0.6);
    c.restore();
    ctx = oldCtx; canvas = oldCanvas;
  }

  /* 카라칼(플로파) 액세서리 — 캐릭터 주위를 작은 카라칼들이 공전한다 */
  function drawCaracalOrbit(x, y, dir, t, mul) {
    if (!caracalReady || fxLevel <= 0 && mul !== 0.85) return;
    const m = mul || 1;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = t * 1.35 + (i / n) * Math.PI * 2;
      const rad = (82 + Math.sin(t * 3 + i * 1.3) * 8) * m;
      const px = x + Math.cos(a) * rad, py = y - 48 * m + Math.sin(a) * rad * 0.42;
      const depth = Math.sin(a); // 뒤에 있으면 작고 어둡게
      const sz = (34 + depth * 5) * m;
      ctx.save();
      ctx.globalAlpha = 0.8 + depth * 0.15;
      const g = ctx.createRadialGradient(px, py, 2, px, py, sz * 0.85);
      g.addColorStop(0, 'rgba(255,190,80,0.55)'); g.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, sz * 0.85, sz * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(px, py);
      ctx.rotate(Math.sin(t * 2 + i) * 0.12);
      if (Math.cos(a) < 0) ctx.scale(-1, 1);
      ctx.drawImage(caracalImg, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
      if (fxLevel > 0.05) { ctx.save(); ctx.globalAlpha = 0.8; star4(px + Math.cos(a * 2) * 16, py - 14 + Math.sin(t * 5 + i) * 5, 3.6, t * 3 + i, '#ffd24a', OUT); ctx.restore(); }
    }
  }

  /* 도지(시바견) 액세서리 — 신성한 빛의 아우라 + 작은 도지들이 공전 */
  function drawDogeAura(x, y, t, mul) {
    if (!dogeReady) return;
    if (fxLevel <= 0 && mul !== 0.72) return;
    const m = mul || 1;
    const pulse = 0.84 + Math.sin(t * 3.2) * 0.14;
    ctx.save();
    // 1) 하늘빛 + 금빛 이중 아우라
    const g = ctx.createRadialGradient(x, y - 44 * m, 6, x, y - 44 * m, 88 * m * pulse);
    g.addColorStop(0, 'rgba(255,236,150,0.42)'); g.addColorStop(0.5, 'rgba(120,225,255,0.26)'); g.addColorStop(1, 'rgba(120,225,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 42 * m, 74 * m * pulse, 86 * m * pulse, 0, 0, Math.PI * 2); ctx.fill();
    // 2) 발밑 성광 링 (이중)
    ctx.strokeStyle = 'rgba(255,240,170,0.78)'; ctx.lineWidth = 2.6 * m;
    ctx.beginPath(); ctx.ellipse(x, y - 2 * m, (40 + Math.sin(t * 2.6) * 3) * m, (15 + Math.sin(t * 2.6) * 1.4) * m, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(130,230,255,0.72)'; ctx.lineWidth = 1.8 * m;
    ctx.beginPath(); ctx.ellipse(x, y - 2 * m, (52 + Math.sin(t * 2.1 + 1) * 4) * m, (19 + Math.sin(t * 2.1 + 1) * 1.6) * m, 0, 0, Math.PI * 2); ctx.stroke();
    // 3) 상승하는 별가루
    for (let i = 0; i < 7; i++) {
      const a = t * 1.1 + i * 0.9, rr = (30 + (i % 3) * 12) * m;
      const rise = (t * 30 + i * 19) % (76 * m), py = y - 8 * m - rise;
      ctx.globalAlpha = 0.45 + 0.55 * (1 - rise / (76 * m));
      star4(x + Math.cos(a) * rr, py, (3 + (i % 2) * 1.6) * m, t * 2 + i, i % 2 ? '#fff6c2' : '#9ff3ff', OUT);
    }
    ctx.restore();
  }
  function drawDogeOrbit(x, y, dir, t, mul) {
    if (!dogeReady) return;
    if (fxLevel <= 0 && mul !== 0.72 && mul !== 0.6) return;
    const m = mul || 1;
    const n = 5;
    const asp = (dogeImg.naturalWidth || 301) / (dogeImg.naturalHeight || 431);
    for (let i = 0; i < n; i++) {
      const a = t * 1.15 + (i / n) * Math.PI * 2 + 0.5;
      const rad = (94 + Math.sin(t * 2.6 + i * 1.3) * 8) * m;
      const px = x + Math.cos(a) * rad, py = y - 52 * m + Math.sin(a) * rad * 0.42;
      const depth = Math.sin(a);
      const h = (40 + depth * 6) * m, w = h * asp;
      ctx.save();
      ctx.globalAlpha = 0.82 + depth * 0.16;
      const g = ctx.createRadialGradient(px, py, 2, px, py, h * 0.95);
      g.addColorStop(0, 'rgba(130,230,255,0.55)'); g.addColorStop(0.55, 'rgba(255,225,120,0.36)'); g.addColorStop(1, 'rgba(255,225,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, h * 0.95, h * 0.95, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(px, py); ctx.rotate(Math.sin(t * 2 + i) * 0.1);
      if (Math.cos(a) < 0) ctx.scale(-1, 1);
      ctx.drawImage(dogeImg, -w / 2, -h / 2, w, h);
      ctx.restore();
      if (fxLevel > 0.05) { ctx.save(); ctx.globalAlpha = 0.9; star4(px + Math.cos(a * 2) * 16, py - 16 * m + Math.sin(t * 5 + i) * 5, 3.8 * m, t * 3 + i, '#ffe680', OUT); ctx.restore(); }
    }
  }

  function previewPet(cv, petDef, t) {
    const c = cv.getContext('2d');
    const oldCtx = ctx, oldCanvas = canvas;
    const w = cv.width, h = cv.height;
    ctx = c; canvas = cv;
    c.clearRect(0, 0, w, h);
    if (!petDef) { ctx = oldCtx; canvas = oldCanvas; return; }
    // soft radial backdrop in tier color
    const tier = PET_TIERS[petDef.tier];
    const g = c.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, Math.min(w, h) * 0.55);
    g.addColorStop(0, tier.glow); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.86);
    const s = Math.min(w / 150, h / 132);
    c.scale(s, s);
    drawPet(petDef, 0, 0, t || 0, 1);
    c.restore();
    ctx = oldCtx; canvas = oldCanvas;
  }

  /* ------------------------------------------------------- chibi actor */
  /* Draws a full chibi hero at feet position (x,y). */
  function drawChibi(node, x, y, dir, t, o) {
    o = o || {};
    if (node && node.special === 'jecheon') { drawWukong(node, x, y, dir, t, o); return; }
    if (node && node.special === 'okhwang') { drawOkhwang(node, x, y, dir, t, o); return; }
    const stage = o.stage !== undefined ? o.stage : node.stage;
    const aura = node.aura;
    const weapon = o.weapon || node.weapon;
    const line = o.colors || {};
    const outfit = line.outfit || node.color;
    const outfit2 = line.outfit2 || shade(node.color, -0.25);
    const skin = line.skin || '#ffe2c4';
    const hair = line.hair || '#3a2a20';
    const moving = !!o.moving;
    const walk = moving ? Math.sin(t * 11) : Math.sin(t * 2.2) * 0.25;
    const bob = moving ? Math.abs(Math.sin(t * 11)) * 3 : Math.sin(t * 2.2) * 1.6;
    const flip = dir < 0 ? -1 : 1;
    const sc = o.scale || 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);

    // aura under feet
    if (aura && !o.noAura) {
      const pulse = 0.75 + Math.sin(t * 4) * 0.15;
      const grad = ctx.createRadialGradient(0, -6, 4, 0, -6, 54);
      grad.addColorStop(0, aura); grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, -4, 54 * pulse, 22 * pulse, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (stage >= 1) {
        for (let i = 0; i < (stage >= 2 ? 6 : 3); i++) {
          const a = t * (1.2 + i * 0.17) + i * 1.7;
          const px = Math.cos(a) * (34 + i * 3), py = -10 - ((t * 26 + i * 23) % 62);
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = node.color;
          star4(px, py, 4 + (i % 2), t * 3 + i);
          ctx.globalAlpha = 1;
        }
      }
    }

    // v7: 다층 접지 그림자 + 림라이트 글로우
    const shg0 = ctx.createRadialGradient(0, 2, 2, 0, 2, 36);
    shg0.addColorStop(0, 'rgba(6,9,20,0.48)'); shg0.addColorStop(0.55, 'rgba(6,9,20,0.24)'); shg0.addColorStop(1, 'rgba(6,9,20,0)');
    ctx.fillStyle = shg0; ctx.beginPath(); ctx.ellipse(0, 3, 36, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 7, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(4,8,18,0.36)'; ctx.fill();
    if (!o.noAura && fxLevel > 0.05) {
      const rimG = ctx.createRadialGradient(0, -54, 8, 0, -54, 64);
      rimG.addColorStop(0, rgbaOf(node.color, 0.26)); rimG.addColorStop(0.55, rgbaOf(node.color, 0.11)); rimG.addColorStop(1, rgbaOf(node.color, 0));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rimG;
      ctx.beginPath(); ctx.ellipse(0, -54, 54, 64, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }

    // v3: 전직 단계별 화려해지는 오라 링 · 룬 서클 · 에너지 날개
    if (!o.noAura && stage >= 1) {
      const pulse = 0.86 + Math.sin(t * 3.4) * 0.12;
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = stage >= 3 ? '#fff0a8' : node.color; ctx.lineWidth = 2.6 + stage * 0.8;
      if (fxLevel > 0.05) { ctx.shadowColor = node.color; ctx.shadowBlur = 12 + stage * 4; }
      ctx.beginPath(); ctx.ellipse(0, -2, (34 + stage * 6) * pulse, (13 + stage * 2.4) * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      // 회전 룬 마크
      for (let i = 0; i < 2 + stage * 2; i++) {
        const a = t * (0.9 + stage * 0.4) + i * (Math.PI * 2) / (2 + stage * 2);
        star4(Math.cos(a) * (34 + stage * 6), 2 + Math.sin(a) * (13 + stage * 2.4), 3 + stage * 0.9, t * 2 + i, stage >= 3 ? '#fff6c2' : '#ffffff', null);
      }
      ctx.restore();
      // 2차 이상: 등 뒤 에너지 날개 / 3차: 황금 날개 4장
      if (stage >= 2 && fxLevel > 0.05) {
        const flap = Math.sin(t * 5) * 0.22;
        const wn = stage >= 3 ? 2 : 1;
        for (let wI = 0; wI < wn; wI++) for (let side = -1; side <= 1; side += 2) {
          ctx.save(); ctx.translate(side * 12, -46 - wI * 12); ctx.scale(side, 1); ctx.rotate(-0.3 - wI * 0.35 + flap);
          const len = 30 + stage * 9;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.7, -len * 0.7, len, -len * 0.3);
          ctx.quadraticCurveTo(len * 0.7, -len * 0.15, len * 0.5, len * 0.25); ctx.quadraticCurveTo(len * 0.25, 0, 0, len * 0.18); ctx.closePath();
          ctx.globalAlpha = stage >= 3 ? 0.85 : 0.7;
          ctx.fillStyle = stage >= 3 ? 'rgba(255,240,170,0.85)' : rgbaOf(node.color, 0.75); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6; ctx.stroke();
          ctx.restore();
        }
      }
      // 3차: 머리 위 후광
      if (stage >= 3) {
        ctx.save(); ctx.globalAlpha = 0.8; ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.ellipse(0, -96 - bob, 22 + Math.sin(t * 3) * 2, 22 + Math.sin(t * 3) * 2, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    // 2차 이상 망코/견장
    if (stage >= 2) {
      rr(-18, -50 - 0, 36, 6, 3); fillStroke(stage >= 3 ? '#ffe066' : '#ffd24a', OUT, 2.2);
      rr(flip * 13, -47, 12, 12, 3); fillStroke(stage >= 3 ? '#fff0a8' : shade(node.color, 0.25), OUT, 2);
      circ(flip * 19, -41, 2.6, '#ff3b5c', OUT, 1.4);
    }

    // v7: 흐르는 스카프(기본) + 전직 케이프(2차~) — 실시간 물리 흔들림
    if (!o.noAura) {
      const scarfCol = stage >= 3 ? '#fff2a8' : (stage >= 1 ? shade(node.color, 0.28) : '#ff6070');
      const sl = 26 + stage * 8;
      const swv = Math.sin(t * 6.5) * (moving ? 4.2 : 2.2);
      ctx.save();
      ctx.translate(-flip * 9, -52 - bob);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-flip * sl * 0.45, -6 + swv * 0.4, -flip * sl * 0.8, 8 + swv, -flip * sl, 2 + swv * 1.4);
      ctx.bezierCurveTo(-flip * sl * 0.7, 13 + swv, -flip * sl * 0.3, 7 + swv * 0.5, 2, 9);
      ctx.closePath();
      fillStroke(linGrad(0, 0, -flip * sl, 8, [[0, shade(scarfCol, 0.3)], [0.55, scarfCol], [1, shade(scarfCol, -0.3)]]), OUT, 2.6);
      ctx.restore();
    }
    // cape for advanced stages
    if (stage >= 2) {
      const capeC = stage >= 3 ? '#fff4c2' : node.color;
      const sway = Math.sin(t * 5.2) * 5;
      ctx.save();
      ctx.translate(-flip * 4, -44 - bob);
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.quadraticCurveTo(-flip * 26 + sway * 0.3, 10, -flip * 18 + sway, 36);
      ctx.quadraticCurveTo(0, 27, 14 + sway * 0.4, 35);
      ctx.quadraticCurveTo(flip * 22, 12, 12, -6);
      ctx.closePath();
      fillStroke(linGrad(0, -6, 0, 36, [[0, shade(capeC, 0.28)], [0.55, capeC], [1, shade(capeC, -0.42)]]), OUT, 3.2);
      ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(-8, -3); ctx.quadraticCurveTo(-flip * 16 + sway * 0.2, 8, -flip * 12 + sway, 24); ctx.quadraticCurveTo(-2, 16, 4, -3); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.restore();
    }

    // ---- legs
    ctx.save();
    ctx.translate(0, -bob);
    const legSwing = moving ? Math.sin(t * 11) * 5 : 0;
    rr(-11 + legSwing * 0.4, -16, 9, 17, 4); fillStroke(outfit2, OUT, 3);
    rr(2 - legSwing * 0.4, -16, 9, 17, 4); fillStroke(outfit2, OUT, 3);
    // boots
    rr(-13 + legSwing * 0.4, -3, 12, 6, 3); fillStroke('#4a3324', OUT, 2.5);
    rr(1 - legSwing * 0.4, -3, 12, 6, 3); fillStroke('#4a3324', OUT, 2.5);

    // ---- back arm (weapon arm behind body for some)
    // ---- torso (v5: 그라데이션 셰이딩으로 입체감 업그레이드)
    rr(-16, -44, 32, 32, 10); fillStroke(linGrad(0, -44, 0, -12, [[0, shade(outfit, 0.3)], [0.5, outfit], [1, shade(outfit, -0.24)]]), OUT, 3.5);
    // torso highlight
    ctx.save(); ctx.globalAlpha = 0.35; rr(-12, -42, 8, 16, 4); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    // belt
    rr(-16, -22, 32, 7, 3); fillStroke(stage >= 1 ? '#ffd24a' : '#5a4632', OUT, 2.5);
    circ(0, -18.5, 3.2, stage >= 1 ? '#ff5c5c' : '#e0c060', OUT, 1.8);
    // chest emblem
    if (stage >= 1) {
      star4(0, -33, 5, 0, '#fff8d0', OUT);
    }

    // ---- head
    const hx = 0, hy = -63;
    // hair back (for long hair none) - head base
    circ(hx, hy, 21, skin, OUT, 3.5);
    // hair cap
    ctx.save();
    ctx.beginPath(); ctx.arc(hx, hy, 21, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(hx + 18, hy - 2);
    ctx.quadraticCurveTo(hx + 8, hy - 9, hx + 2, hy - 4);
    ctx.quadraticCurveTo(hx - 8, hy - 10, hx - 18, hy - 2);
    ctx.closePath();
    fillStroke(hair, OUT, 3);
    ctx.restore();
    // hair side burn
    rr(hx - 21, hy - 8, 6, 12, 3); fillStroke(hair, OUT, 2.5);
    rr(hx + 15, hy - 8, 6, 12, 3); fillStroke(hair, OUT, 2.5);
    // v7: 머리카락 하이라이트 + 림라이트
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(hx, hy, 14.5, Math.PI * 1.16, Math.PI * 1.55); ctx.stroke(); ctx.restore();
    // crown for stage 3
    if (stage >= 3 || o.crown) {
      poly([[hx - 13, hy - 18], [hx - 15, hy - 31], [hx - 6, hy - 24], [hx, hy - 34], [hx + 6, hy - 24], [hx + 15, hy - 31], [hx + 13, hy - 18]], '#ffd24a', OUT, 2.5);
      circ(hx, hy - 24, 2.6, '#ff3b5c', OUT, 1.5);
    } else if (stage >= 1) {
      // headband / circlet
      rr(hx - 20, hy - 14, 40, 5, 2.5); fillStroke(stage >= 2 ? '#ffd24a' : '#fff2b0', OUT, 2);
    }
    // v7: 셀셰이드 얼굴 음영 + 림라이트
    ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = '#7a3a2a';
    ctx.beginPath(); ctx.arc(hx + flip * 5, hy + 2, 19.5, -0.95, 0.95); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.65; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(hx, hy, 19.6, Math.PI * 0.72, Math.PI * 1.18); ctx.stroke(); ctx.restore();
    // expressive eyes (iris + highlight + blink)
    const eyeY = hy + 3;
    const blinkT = Math.sin(t * 1.75 + ((o.seed || 0) * 1.7));
    const blink = o.preview ? 1 : (blinkT > 0.975 ? 0.14 : 1);
    const ex1 = hx - 7 + flip * 1.5, ex2 = hx + 8 + flip * 1.5;
    const irisCol = stage >= 3 ? '#ffcf3f' : (stage >= 1 ? node.color : '#5a3f70');
    [ex1, ex2].forEach(function (ex) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(ex, eyeY, 4.3, 5.7 * blink, 0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = 'rgba(34,26,46,0.6)'; ctx.lineWidth = 1.25; ctx.stroke();
      if (blink > 0.5) {
        ctx.beginPath(); ctx.ellipse(ex + flip * 0.6, eyeY + 0.4, 2.95, 4.15, 0, 0, Math.PI * 2); ctx.fillStyle = irisCol; ctx.fill();
        ctx.beginPath(); ctx.ellipse(ex + flip * 0.8, eyeY + 0.6, 1.65, 2.8, 0, 0, Math.PI * 2); ctx.fillStyle = '#1b1226'; ctx.fill();
        ctx.beginPath(); ctx.arc(ex - 1.2 + flip * 0.4, eyeY - 1.9, 1.55, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.beginPath(); ctx.arc(ex + 1.4 + flip * 0.4, eyeY + 1.7, 0.72, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill();
      }
      ctx.restore();
    });
    // brows
    ctx.strokeStyle = shade(hair, -0.2); ctx.lineWidth = 1.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ex1 - 4.4, eyeY - 8.2); ctx.lineTo(ex1 + 3.2, eyeY - 9.6); ctx.moveTo(ex2 - 3.2, eyeY - 9.6); ctx.lineTo(ex2 + 4.4, eyeY - 8.2); ctx.stroke();
    // blush
    ctx.globalAlpha = 0.55;
    circ(hx - 13, hy + 9, 3.4, '#ff9aa8'); circ(hx + 14, hy + 9, 3.4, '#ff9aa8');
    ctx.globalAlpha = 1;
    // mouth
    ctx.beginPath(); ctx.arc(hx + flip * 1.5, hy + 10, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = '#8a3a3a'; ctx.lineWidth = 2; ctx.stroke();
    // v5: 직업별 모자/가면
    if (node.hat) drawHat(node.hat, hx, hy, flip, t, stage, node);
    // v5: 소환사 정령 오브
    if (weapon && weapon.kind === 'tome') {
      for (let i = 0; i < 2 + (stage >= 1 ? 1 : 0); i++) {
        const a = t * 1.8 + i * (Math.PI * 2 / (2 + (stage >= 1 ? 1 : 0)));
        const ox = Math.cos(a) * (32 + stage * 4), oy = -58 + Math.sin(a) * 14 - bob;
        ctx.save(); ctx.globalAlpha = 0.9; circ(ox, oy, 5.5, i % 2 ? '#5ff0e0' : '#b8fff0', OUT, 2); circ(ox - 1.5, oy - 1.5, 1.8, '#fff'); ctx.restore();
      }
    }

    // ---- front arm + weapon
    drawWeapon(weapon, flip, t, stage, o);

    ctx.restore(); // -bob
    ctx.restore(); // translate/scale
  }


  /* ------------------------------------------------------- 제천대성 (손오공) */
  /* 금고아(빛나는 골드 링 + 긴 깃털), 여의봉, 붉은/금빛 도복, 구름·불꽃 오라 */
  function drawWukong(node, x, y, dir, t, o) {
    const k = node.jechon || 0; // 0..4 초월 단계
    const flip = dir < 0 ? -1 : 1;
    const sc = o.scale || 1;
    const moving = !!o.moving;
    const walk = moving ? Math.sin(t * 11) : 0;
    const bob = moving ? Math.abs(Math.sin(t * 11)) * 3.4 : Math.sin(t * 2.2) * 1.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);

    // ---- 오오라: 구름(1초월~) + 불꽃(3초월~) + 황금 후광(4초월)
    if (!o.noAura) {
      const pulse = 0.8 + Math.sin(t * 4) * 0.16;
      const grad = ctx.createRadialGradient(0, -8, 4, 0, -8, 74 + k * 10);
      grad.addColorStop(0, k >= 3 ? 'rgba(255,150,40,0.75)' : 'rgba(255,200,80,0.62)'); grad.addColorStop(1, 'rgba(255,180,60,0)');
      ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, -4, (66 + k * 8) * pulse, (26 + k * 3) * pulse, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      // 근두운 구름 소용돌이
      if (k >= 1 && fxLevel > 0) {
        for (let i = 0; i < 3 + k; i++) {
          const a = t * 0.9 + (i / (3 + k)) * Math.PI * 2;
          const rx2 = 52 + k * 4, ry2 = 16 + k * 2;
          const cx = Math.cos(a) * rx2, cy = 4 + Math.sin(a) * ry2;
          ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 3 + i) * 0.2;
          cloudPuff(cx, cy, 11 + (i % 2) * 3, k >= 3 ? '#ffd9a0' : '#eaf8ff', k >= 3 ? '#ff9a3c' : '#bfeaff');
          ctx.restore();
        }
      }
      // 불꽃 오라 (3초월~)
      if (k >= 3 && fxLevel > 0.05) {
        for (let i = 0; i < 10; i++) {
          const a = t * 2.2 + i * 1.9;
          const fx = Math.cos(a) * (26 + (i % 3) * 10), fy = -6 - ((t * 60 + i * 31) % 96);
          const fl = (1 - ((t * 60 + i * 31) % 96) / 96);
          ctx.save(); ctx.globalAlpha = 0.85 * fl;
          flameShape(fx, fy, 7 + (i % 2) * 3, 12 + k * 2, i % 2 ? '#ffd24a' : '#ff7a2a', '#fff2a8');
          ctx.restore();
        }
      }
      // 4초월: 황금 후광 링
      if (k >= 4) {
        ctx.save(); ctx.globalAlpha = 0.85; ctx.lineWidth = 4; ctx.strokeStyle = '#ffe066';
        ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.ellipse(0, -66, 52 + Math.sin(t * 3) * 3, 52 + Math.sin(t * 3) * 3, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 8; i++) { const a = t * 0.8 + i * Math.PI / 4; star4(Math.cos(a) * 56, -66 + Math.sin(a) * 56, 5, t * 2 + i, '#fff6c2', null); }
        ctx.restore();
      }
    }

    // 그림자
    const shg = ctx.createRadialGradient(0, 2, 2, 0, 2, 26);
    shg.addColorStop(0, 'rgba(10,15,10,0.42)'); shg.addColorStop(1, 'rgba(10,15,10,0)');
    ctx.fillStyle = shg; ctx.beginPath(); ctx.ellipse(0, 3, 26, 9, 0, 0, Math.PI * 2); ctx.fill();

    // ---- 날개 (3초월~): 불꽃/구름 날개
    if (k >= 3) {
      const flap = Math.sin(t * 6) * 0.25;
      const nWings = k >= 4 ? 3 : 2;
      for (let wI = 0; wI < nWings; wI++) {
        for (let side = -1; side <= 1; side += 2) {
          ctx.save();
          ctx.translate(side * 10, -52 - bob - wI * 10);
          ctx.scale(side, 1); ctx.rotate(-0.35 - wI * 0.32 + flap);
          const len = 54 + k * 4 - wI * 6;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(len * 0.6, -len * 0.75, len, -len * 0.35);
          ctx.quadraticCurveTo(len * 0.75, -len * 0.18, len * 0.92, len * 0.12);
          ctx.quadraticCurveTo(len * 0.55, len * 0.05, len * 0.5, len * 0.3);
          ctx.quadraticCurveTo(len * 0.25, len * 0.12, 0, len * 0.2);
          ctx.closePath();
          fillStroke(wI === 0 ? '#ff7a2a' : (wI === 1 ? '#ffb23c' : '#ffe066'), OUT, 3.2);
          ctx.beginPath(); ctx.moveTo(len * 0.16, -len * 0.12); ctx.quadraticCurveTo(len * 0.5, -len * 0.42, len * 0.8, -len * 0.26);
          ctx.quadraticCurveTo(len * 0.5, -len * 0.12, len * 0.22, len * 0.06); ctx.closePath();
          fillStroke('#fff2a8', null);
          ctx.restore();
        }
      }
    }

    // ---- 꼬리 (원숭이 꼬리)
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-flip * 14, -30 - bob);
    ctx.bezierCurveTo(-flip * 48, -30 - bob, -flip * 56, -66 - bob, -flip * 34, -74 - bob + Math.sin(t * 4) * 4);
    ctx.strokeStyle = OUT; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = '#9a5a2a'; ctx.lineWidth = 6; ctx.stroke();
    circ(-flip * 34, -74 - bob + Math.sin(t * 4) * 4, 5, k >= 1 ? '#ffd24a' : '#b8743a', OUT, 2);
    ctx.restore();

    ctx.save();
    ctx.translate(0, -bob);

    // ---- 다리 + 부츠(두름신발: 구름 무늬)
    const legSwing = moving ? walk * 5 : 0;
    rr(-12 + legSwing * 0.4, -22, 10, 20, 4); fillStroke('#8a1f24', OUT, 3);
    rr(2 - legSwing * 0.4, -22, 10, 20, 4); fillStroke('#8a1f24', OUT, 3);
    rr(-14 + legSwing * 0.4, -8, 13, 9, 4); fillStroke('#2a2438', OUT, 2.6);
    rr(1 - legSwing * 0.4, -8, 13, 9, 4); fillStroke('#2a2438', OUT, 2.6);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(-13 + legSwing * 0.4, -4, 11, 2.2); ctx.fillRect(2 - legSwing * 0.4, -4, 11, 2.2);
    // 황금 정강이 보호대 (2초월~)
    if (k >= 2) { rr(-13 + legSwing * 0.4, -22, 11, 7, 2); fillStroke('#ffd24a', OUT, 2); rr(2 - legSwing * 0.4, -22, 11, 7, 2); fillStroke('#ffd24a', OUT, 2); }

    // ---- 붉은 도복 상의 + 금빛 테두리
    rr(-18, -52, 36, 34, 11); fillStroke('#c9222b', OUT, 3.6);
    // 도복 금테 (깃 & 허리)
    ctx.save(); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -51); ctx.lineTo(2, -30); ctx.lineTo(10, -51); ctx.stroke(); ctx.restore();
    // 호피 무늬 치마 (1초월~)
    if (k >= 1) {
      poly([[-19, -24], [19, -24], [22, -10], [-22, -10]], '#e8a63c', OUT, 3);
      ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 2.4;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 11 - 3, -22); ctx.lineTo(i * 11 + 2, -13); ctx.stroke(); }
    } else {
      rr(-18, -25, 36, 7, 3); fillStroke('#3a2a20', OUT, 2.4);
    }
    // 황금 갑옷 가슴판 (2초월~)
    if (k >= 2) {
      poly([[-13, -46], [13, -46], [15, -33], [0, -26], [-15, -33]], '#ffd24a', OUT, 2.6);
      poly([[-8, -44], [8, -44], [9, -35], [0, -30], [-9, -35]], '#fff0a0', null);
      star4(0, -37, 4.5, 0, k >= 3 ? '#ff5c2a' : '#ffb23c', OUT);
    }
    // 띠와 매듭
    rr(-18, -27, 36, 6, 3); fillStroke(k >= 1 ? '#ffd24a' : '#3a2a20', OUT, 2.2);
    if (k >= 2) { circ(0, -24, 4, '#ff5c2a', OUT, 1.8); }

    // ---- 머리 (원숭이 얼굴)
    const hy = -68;
    // 얼굴 덜미(갈색 털)
    circ(0, hy, 22, '#9a5a2a', OUT, 3.6);
    // 복숭아빛 얼굴 마스크
    ctx.beginPath(); ctx.ellipse(0 + flip * 1.5, hy + 4, 15, 14, 0, 0, Math.PI * 2); fillStroke('#ffd9b0', OUT, 2.2);
    // 붉은 얼굴 문양(화안금정)
    ctx.save(); ctx.fillStyle = '#d9363e'; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(flip * 7.5, hy + 2, 6, 3.6, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-flip * 6.5, hy + 2, 6, 3.6, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // 귀
    circ(-21, hy + 3, 6.5, '#9a5a2a', OUT, 2.6); circ(21, hy + 3, 6.5, '#9a5a2a', OUT, 2.6);
    circ(-21, hy + 3, 3, '#ffd9b0'); circ(21, hy + 3, 3, '#ffd9b0');
    // 눈 (황금빛 불꽃 눈동자)
    circ(-6.5 + flip * 1, hy + 3, 3.4, '#ffd24a', OUT, 1.6); circ(6.5 + flip * 1, hy + 3, 3.4, '#ffd24a', OUT, 1.6);
    circ(-6.5 + flip * 1.5, hy + 3, 1.4, '#7a1f10'); circ(6.5 + flip * 1.5, hy + 3, 1.4, '#7a1f10');
    // 눈썹
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, hy - 2); ctx.lineTo(-3, hy - 4); ctx.moveTo(11, hy - 2); ctx.lineTo(3, hy - 4); ctx.stroke();
    // 코 & 입
    circ(0 + flip * 1.5, hy + 8, 1.8, '#a05a3a');
    ctx.beginPath(); ctx.arc(0 + flip * 1.5, hy + 11, 5, 0.12 * Math.PI, 0.88 * Math.PI); ctx.strokeStyle = '#7a2a1a'; ctx.lineWidth = 2; ctx.stroke();
    // 머리카락 (갈색 뻗친 털)
    ctx.save(); ctx.fillStyle = '#6e3f1c';
    poly([[-16, hy - 14], [-19, hy - 24], [-8, hy - 19], [-3, hy - 27], [5, hy - 20], [13, hy - 26], [16, hy - 13]], '#6e3f1c', OUT, 2.6);
    ctx.restore();

    // ---- 금고아 (빛나는 골드 링 + 길게 뻗은 긴 깃털 두 자루) — 손오공의 상징
    const glow = k >= 1;
    ctx.save();
    if (glow) { ctx.shadowColor = '#ffe066'; ctx.shadowBlur = 10 + k * 3; }
    // 머리띠(골드 링)
    rr(-21, hy - 11, 42, 6.5, 3.2); fillStroke(k >= 4 ? '#fff6c2' : '#ffd24a', OUT, 2);
    ctx.fillStyle = '#fff6c2'; ctx.fillRect(-18, hy - 10, 36, 1.8);
    // 정면 장식 (보석)
    circ(0 + flip * 1, hy - 8, 3.4, k >= 3 ? '#ff3b2a' : '#5ce0ff', OUT, 1.6);
    // 거대한 루프(골드 링) — 2초월부터 이중 링
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(0 + flip * 1, hy - 20, 12, 5, 0, 0, Math.PI * 2); ctx.stroke();
    if (k >= 2) { ctx.strokeStyle = '#fff0a0'; ctx.beginPath(); ctx.ellipse(0 + flip * 1, hy - 25, 9, 3.5, 0, 0, Math.PI * 2); ctx.stroke(); }
    // 긴 깃털 두 자루 (긴고아) — 뒤로 길게 휘어지며 별가루
    const featherLen = 56 + k * 8;
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.translate(side * 9, hy - 11);
      ctx.rotate(side * 0.32 + Math.sin(t * 2.4 + side) * 0.06);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-side * 8, -featherLen * 0.55, -side * 30, -featherLen);
      ctx.quadraticCurveTo(-side * 12, -featherLen * 0.6, side * 3, 0); ctx.closePath();
      fillStroke(k >= 3 ? '#ff7a2a' : '#c9882e', OUT, 2.4);
      ctx.strokeStyle = k >= 3 ? '#ffe066' : '#ffd24a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-side * 2, -4); ctx.quadraticCurveTo(-side * 10, -featherLen * 0.55, -side * 27, -featherLen * 0.94); ctx.stroke();
      if (k >= 1) star4(-side * 30, -featherLen, 4 + k * 0.6, t * 3 + side, k >= 3 ? '#ffe066' : '#fff6c2', OUT);
      ctx.restore();
    }
    // 3초월~: 불꽃 왕관
    if (k >= 3) {
      poly([[-14, hy - 14], [-17, hy - 30], [-7, hy - 22], [0, hy - 36], [7, hy - 22], [17, hy - 30], [14, hy - 14]], '#ffd24a', OUT, 2.6);
      flameShape(0, hy - 38, 6, 14, '#ff5c2a', '#ffe066');
      circ(0, hy - 22, 2.6, '#ff3b2a', OUT, 1.2);
    }
    ctx.restore();

    // ---- 여의봉 (등 뒤 대각선 + 공격 시 전방 회전)
    const atk = o.attack || 0;
    drawRuyiStaff(k, flip, t, atk, o);

    // ---- 앞팔 (금팔찌)
    rr(flip * 14 - 5, -46, 12, 9, 4.5); fillStroke('#ffd9b0', OUT, 2.4);
    rr(flip * 16 - 5, -44, 11, 5, 2.5); fillStroke(k >= 1 ? '#ffd24a' : '#b8743a', OUT, 1.8);

    ctx.restore(); // -bob
    ctx.restore(); // translate/scale
  }

  /* ------------------------------------------------------- 옥황상제 (천상의 옥제) */
  /* 면류관(구슬 발), 옥홀, 청금 도포, 천상의 구름·별빛 오라(초월마다 성대해짐) */
  function drawOkhwang(node, x, y, dir, t, o) {
    const k = node.okhwang || 0;
    const flip = dir < 0 ? -1 : 1;
    const sc = o.scale || 1;
    const moving = !!o.moving;
    const walk = moving ? Math.sin(t * 11) : 0;
    const bob = moving ? Math.abs(Math.sin(t * 11)) * 3.2 : Math.sin(t * 2.1) * 1.8;
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc);

    // ---- 천상 오라: 별빛 + 구름(1~) + 후광(2~) + 천의 날개(3~) + 대후광(4)
    if (!o.noAura) {
      const pulse = 0.82 + Math.sin(t * 3.6) * 0.15;
      const R = 78 + k * 12;
      const grad = ctx.createRadialGradient(0, -10, 4, 0, -10, R);
      grad.addColorStop(0, k >= 3 ? 'rgba(255,228,130,0.72)' : 'rgba(120,235,255,0.62)');
      grad.addColorStop(0.55, k >= 2 ? 'rgba(110,215,255,0.34)' : 'rgba(90,200,255,0.22)');
      grad.addColorStop(1, 'rgba(90,200,255,0)');
      ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, -8, (64 + k * 9) * pulse, (28 + k * 4) * pulse, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      // 천상의 구름 소용돌이 (1초월~)
      if (k >= 1 && fxLevel > 0) {
        for (let i = 0; i < 3 + k; i++) {
          const a = t * 0.8 + (i / (3 + k)) * Math.PI * 2;
          const rx2 = 54 + k * 4, ry2 = 17 + k * 2;
          ctx.save(); ctx.globalAlpha = 0.52 + Math.sin(t * 2.6 + i) * 0.2;
          cloudPuff(Math.cos(a) * rx2, 6 + Math.sin(a) * ry2, 11 + (i % 2) * 3, k >= 2 ? '#fff6d8' : '#e8faff', k >= 2 ? '#ffd95a' : '#9fe6ff');
          ctx.restore();
        }
      }
      // 상승하는 별빛 (0~)
      if (fxLevel > 0.05) {
        const nS = 5 + k * 2;
        for (let i = 0; i < nS; i++) {
          const a = t * 1.3 + i * 2.1, rr = 26 + (i % 3) * 14;
          const rise = (t * 34 + i * 27) % 100, fy = 8 - rise;
          ctx.save(); ctx.globalAlpha = 0.9 * (1 - rise / 100);
          star4(Math.cos(a) * rr, fy, 3.4 + (i % 2) * 1.6 + k * 0.3, t * 2.4 + i, i % 2 ? '#fff6c2' : '#9ff3ff', null); ctx.restore();
        }
      }
      // 2초월~: 별빛 후광 링 (등 뒤)
      if (k >= 2) {
        ctx.save(); ctx.globalAlpha = 0.8; ctx.lineWidth = 3.4; ctx.strokeStyle = k >= 4 ? '#fff2a8' : '#9ff3ff';
        if (fxLevel > 0.05) { ctx.shadowColor = k >= 3 ? '#ffe066' : '#7fe8ff'; ctx.shadowBlur = 14; }
        const hr = 44 + k * 3;
        ctx.beginPath(); ctx.ellipse(0, -64, hr, hr, 0, 0, Math.PI * 2); ctx.stroke();
        if (k >= 3) { ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -64, hr + 9, hr + 9, 0, 0, Math.PI * 2); ctx.stroke(); }
        for (let i = 0; i < 6 + k * 2; i++) { const a = t * 0.7 + i * (Math.PI * 2) / (6 + k * 2); star4(Math.cos(a) * (hr + 3), -64 + Math.sin(a) * (hr + 3), 4 + k * 0.5, t * 2 + i, '#fff6c2', null); }
        ctx.restore();
      }
      // 3초월~: 천의(별빛 날개)
      if (k >= 3 && fxLevel > 0.05) {
        const flap = Math.sin(t * 5) * 0.22;
        const nW = k >= 4 ? 3 : 2;
        for (let wI = 0; wI < nW; wI++) for (let side = -1; side <= 1; side += 2) {
          ctx.save(); ctx.translate(side * 12, -50 - wI * 12); ctx.scale(side, 1); ctx.rotate(-0.32 - wI * 0.3 + flap);
          const len = 52 + k * 5 - wI * 6;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.62, -len * 0.76, len, -len * 0.36);
          ctx.quadraticCurveTo(len * 0.72, -len * 0.16, len * 0.9, len * 0.14); ctx.quadraticCurveTo(len * 0.5, len * 0.04, 0, len * 0.22); ctx.closePath();
          fillStroke(wI === 0 ? 'rgba(120,230,255,0.85)' : (wI === 1 ? 'rgba(170,242,255,0.8)' : 'rgba(255,238,160,0.85)'), OUT, 2.6);
          ctx.restore();
        }
      }
      // 4초월: 청금 대후광 링 + 12광선
      if (k >= 4) {
        ctx.save(); ctx.globalAlpha = 0.85; ctx.lineWidth = 4; ctx.strokeStyle = '#ffe066';
        ctx.shadowColor = '#7fe8ff'; ctx.shadowBlur = 16;
        const hr2 = 60 + Math.sin(t * 3) * 3;
        ctx.beginPath(); ctx.ellipse(0, -66, hr2, hr2, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#9ff3ff';
        for (let i = 0; i < 12; i++) { const a = t * 0.5 + i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (hr2 + 4), -66 + Math.sin(a) * (hr2 + 4)); ctx.lineTo(Math.cos(a) * (hr2 + 16), -66 + Math.sin(a) * (hr2 + 16)); ctx.stroke(); }
        ctx.restore();
      }
    }

    // 그림자
    const shg = ctx.createRadialGradient(0, 2, 2, 0, 2, 26);
    shg.addColorStop(0, 'rgba(10,15,20,0.42)'); shg.addColorStop(1, 'rgba(10,15,20,0)');
    ctx.fillStyle = shg; ctx.beginPath(); ctx.ellipse(0, 3, 26, 9, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save(); ctx.translate(0, -bob);
    const legSwing = moving ? walk * 5 : 0;

    // ---- 넓은 소매(천의) 좌우
    const sleeveW = 13 + k * 2.2;
    for (let side = -1; side <= 1; side += 2) {
      if (side === flip) continue;
      const sw = Math.sin(t * 2.4 + (side < 0 ? 1 : 0)) * 3;
      ctx.beginPath(); ctx.moveTo(side * 14, -48);
      ctx.quadraticCurveTo(side * (26 + sleeveW), -34 + sw, side * (24 + sleeveW * 0.7), -8 + sw);
      ctx.quadraticCurveTo(side * 18, -12, side * 13, -24); ctx.closePath();
      fillStroke('#2a97ba', OUT, 3);
      ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(side * (24 + sleeveW * 0.72), -9 + sw); ctx.quadraticCurveTo(side * (27 + sleeveW), -22, side * (25 + sleeveW), -34 + sw); ctx.stroke();
    }

    // ---- 다리 + 금장 신발
    rr(-11 + legSwing * 0.4, -22, 9, 16, 4); fillStroke('#163d56', OUT, 2.6);
    rr(2 - legSwing * 0.4, -22, 9, 16, 4); fillStroke('#163d56', OUT, 2.6);
    rr(-14 + legSwing * 0.4, -8, 12, 9, 4); fillStroke('#233a55', OUT, 2.6);
    rr(2 - legSwing * 0.4, -8, 12, 9, 4); fillStroke('#233a55', OUT, 2.6);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(-13 + legSwing * 0.4, -4, 10, 2.2); ctx.fillRect(3 - legSwing * 0.4, -4, 10, 2.2);

    // ---- 도포 하의 자락 + 금테
    ctx.beginPath(); ctx.moveTo(-19, -30); ctx.lineTo(19, -30); ctx.lineTo(24 + legSwing * 0.2, -2); ctx.quadraticCurveTo(12, 2, 0, -2); ctx.quadraticCurveTo(-12, 2, -24 + legSwing * 0.2, -2); ctx.closePath();
    fillStroke(k >= 2 ? '#1f86ad' : '#2488a8', OUT, 3.2);
    ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-20, -14); ctx.lineTo(20, -14); ctx.stroke();
    ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, -4); ctx.stroke();

    // ---- 상의: 청금 도포 + 흰 속옷 깃 + 가슴 별 + 금장 어깨갑주 + 옥 허리띠
    rr(-18, -52, 36, 32, 11); fillStroke('#2a97ba', OUT, 3.6);
    ctx.save(); ctx.strokeStyle = '#f2fbff'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -51); ctx.lineTo(4, -30); ctx.stroke();
    ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-11, -51); ctx.lineTo(1, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -51); ctx.lineTo(4, -38); ctx.stroke(); ctx.restore();
    star4(flip * 6, -40, 4.5 + k * 0.5, 0, k >= 3 ? '#fff2a8' : '#eaffff', OUT);
    for (let side = -1; side <= 1; side += 2) {
      rr(side * 16 - 7, -54, 14, 10, 4); fillStroke(k >= 2 ? '#ffd95a' : '#e6bd4a', OUT, 2.4);
      circ(side * 17, -49, 2.6, k >= 2 ? '#7ff0ff' : '#bff7e0', OUT, 1.2);
      if (k >= 3) poly([[side * 16 - 5, -54], [side * 16, -63], [side * 16 + 5, -54]], '#fff2a8', OUT, 2);
    }
    rr(-18, -26, 36, 6, 3); fillStroke('#ffd95a', OUT, 2.2);
    circ(0, -23, 4.2, '#8ff4d0', OUT, 1.8); circ(0, -23, 1.8, '#fff');
    if (k >= 1) {
      ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(0, -12); ctx.stroke();
      circ(0, -11, 3, '#7ff0ff', OUT, 1.4);
    }

    // ---- 얼굴: 옥 같은 맑은 피부 + 고결한 수염
    const hy = -68;
    ctx.beginPath(); ctx.moveTo(-21, hy - 6); ctx.quadraticCurveTo(-28, hy + 18, -18 - (moving ? legSwing : 0), hy + 36 + k * 2); ctx.lineTo(-8, hy + 22); ctx.lineTo(8, hy + 22); ctx.lineTo(18 + (moving ? legSwing : 0), hy + 36 + k * 2); ctx.quadraticCurveTo(28, hy + 18, 21, hy - 6); ctx.closePath(); fillStroke('#1e1a2e', OUT, 3);
    circ(0, hy, 21, '#ffe9d2', OUT, 3.4);
    ctx.strokeStyle = '#e6bd4a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, hy - 2); ctx.lineTo(-4, hy - 4); ctx.moveTo(11, hy - 2); ctx.lineTo(4, hy - 4); ctx.stroke();
    circ(-6.5 + flip * 1.2, hy + 2, 3.4, '#ffffff', OUT, 1.4); circ(6.5 + flip * 1.2, hy + 2, 3.4, '#ffffff', OUT, 1.4);
    circ(-6 + flip * 1.6, hy + 2, 1.9, '#1f9fc0'); circ(7 + flip * 1.6, hy + 2, 1.9, '#1f9fc0');
    const beardLen = 14 + k * 4;
    ctx.beginPath(); ctx.moveTo(-9, hy + 11); ctx.quadraticCurveTo(-10, hy + 14 + beardLen * 0.5, 0 + flip, hy + 12 + beardLen); ctx.quadraticCurveTo(10, hy + 14 + beardLen * 0.5, 9, hy + 11); ctx.quadraticCurveTo(0, hy + 13, -9, hy + 11); ctx.closePath();
    fillStroke(k >= 4 ? '#f4f0e6' : '#2a2438', OUT, 2.2);
    ctx.strokeStyle = k >= 4 ? '#f4f0e6' : '#2a2438'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-8, hy + 9); ctx.quadraticCurveTo(0, hy + 6, 8, hy + 9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0 + flip * 1, hy + 9, 3.4, 0.1 * Math.PI, 0.9 * Math.PI); ctx.strokeStyle = '#8a3a3a'; ctx.lineWidth = 1.8; ctx.stroke();

    // ---- 면류관 (평천관 + 앞뒤로 늘어진 옥구슬 발)
    const crownY = hy - 26;
    ctx.save();
    if (k >= 1) { ctx.shadowColor = k >= 3 ? '#ffe066' : '#7fe8ff'; ctx.shadowBlur = 8 + k * 3; }
    rr(-17, crownY - 2, 34, 12, 3); fillStroke('#1f2d4a', OUT, 2.6);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(-17, crownY + 5, 34, 3);
    circ(0, crownY + 3, 3.4, k >= 2 ? '#fff2a8' : '#7ff0ff', OUT, 1.4);
    ctx.save(); ctx.rotate(-0.06 * flip);
    rr(-27, crownY - 8, 54, 7, 3); fillStroke(k >= 3 ? '#fff2a8' : '#16233c', OUT, 2.6);
    ctx.fillStyle = '#ffd95a'; ctx.fillRect(-25, crownY - 6, 50, 2.2);
    if (k >= 2) { for (let i = -2; i <= 2; i++) circ(i * 9, crownY - 4.5, 2.2, '#7ff0ff', OUT, 1); }
    ctx.restore();
    const strands = 3 + Math.min(2, Math.floor(k / 2));
    const beads = 4 + Math.min(2, k);
    for (let s = 0; s < strands; s++) {
      const bx = -22 + s * (44 / (strands - 1));
      ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx, crownY - 1); ctx.lineTo(bx, crownY + 4 + beads * 5); ctx.stroke();
      for (let b = 0; b < beads; b++) {
        const by = crownY + 5 + b * 5 + Math.sin(t * 2.2 + s + b) * 0.7;
        circ(bx, by, 2.3, b % 2 ? '#7ff0ff' : (b % 3 === 0 ? '#ff5c7a' : '#ffd95a'), OUT, 1.1);
      }
      const bx2 = -bx * 0.85;
      ctx.strokeStyle = 'rgba(255,217,90,0.8)'; ctx.beginPath(); ctx.moveTo(bx2, crownY); ctx.lineTo(bx2, crownY + 4 + beads * 4); ctx.stroke();
      for (let b = 0; b < beads; b++) circ(bx2, crownY + 6 + b * 4.4, 1.9, '#7ff0ff', OUT, 1);
    }
    if (k >= 4) star4(0, crownY - 12, 6, t * 1.4, '#fff6c2', OUT);
    ctx.restore();

    // ---- 옥홀 + 앞팔
    const atk = o.attack || 0;
    drawJadeScepter(k, flip, t, atk, o);
    rr(flip * 15 - 5, -45, 12, 9, 4.5); fillStroke('#ffe9d2', OUT, 2.4);
    rr(flip * 17 - 5, -43, 11, 5, 2.5); fillStroke(k >= 1 ? '#ffd95a' : '#d9a83c', OUT, 1.8);

    ctx.restore(); // -bob
    ctx.restore(); // translate/scale
  }

  function drawJadeScepter(k, flip, t, atk, o) {
    ctx.save();
    const len = 70 + k * 7;
    const restAng = flip * 2.5 + Math.sin(t * 2) * 0.05;
    const swingAng = -flip * 1.1 + atk * flip * 2.3;
    const ang = atk > 0 ? swingAng : restAng;
    ctx.translate(flip * 15, -40);
    ctx.save();
    ctx.rotate(ang - flip * 0.4);
    if (k >= 1) { ctx.shadowColor = k >= 3 ? '#ffe066' : '#7fe8ff'; ctx.shadowBlur = 8 + k * 3; }
    ctx.beginPath(); ctx.moveTo(-4.5, len / 2); ctx.lineTo(-4.5, -len / 2 + 8); ctx.quadraticCurveTo(-4.5, -len / 2 - 4, 0, -len / 2 - 6); ctx.quadraticCurveTo(5, -len / 2 - 4, 5, -len / 2 + 8); ctx.lineTo(5, len / 2); ctx.closePath();
    fillStroke(k >= 4 ? '#d8fff2' : (k >= 2 ? '#9ff0d0' : '#7fdcb8'), OUT, 2.8);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-1.5, -len / 2 + 2); ctx.lineTo(-1.5, len / 2 - 6); ctx.stroke();
    rr(-6, -len / 2 + 6, 12, 6, 2); fillStroke('#ffd95a', OUT, 2);
    rr(-6, len / 2 - 4, 12, 8, 3); fillStroke('#ffd95a', OUT, 2);
    ctx.strokeStyle = '#ff5c7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, len / 2 + 4); ctx.lineTo(Math.sin(t * 3) * 2, len / 2 + 14); ctx.stroke();
    circ(0, len / 2 + 4, 2.4, '#ff5c7a', OUT, 1.2);
    if (k >= 1) star4(0, -len / 2 - 8, 4 + k * 0.8, t * 2.4, k >= 3 ? '#ffe066' : '#fff6c2', OUT);
    if (k >= 2) { ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(t * 8) * 0.25; circ(-6, -len / 2 + 2, 5, '#7fe8ff'); circ(6, len / 2 - 10, 5, '#7fe8ff'); ctx.restore(); }
    if (k >= 3) { ctx.strokeStyle = '#8ff0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -len / 2 + 18); ctx.lineTo(-15, -len / 2 + 8); ctx.lineTo(-9, -len / 2 + 4); ctx.moveTo(9, len / 2 - 22); ctx.lineTo(15, len / 2 - 30); ctx.lineTo(10, len / 2 - 34); ctx.stroke(); }
    if (k >= 4 && fxLevel > 0.05) { for (let i = 0; i < 3; i++) { ctx.save(); ctx.globalAlpha = 0.28 - i * 0.07; ctx.translate((i + 1) * -flip * 7, 0); rr(-4.5, -len / 2, 9, len, 4.5); fillStroke('#fff2a8', null); ctx.restore(); } }
    ctx.restore();
    circ(0, 0, 5.5, '#ffe9d2', OUT, 2.2);
    ctx.restore();
  }

  function drawRuyiStaff(k, flip, t, atk, o) {
    ctx.save();
    const col = k >= 4 ? '#fff2a8' : (k >= 3 ? '#ff7a2a' : (k >= 2 ? '#ffc93c' : '#e8452a'));
    const len = 88 + k * 8;
    // 공격/스킬 사용 시 전방으로 크게 휘두름, 평소엔 어깨 뒤 대각선
    const restAng = flip * (2.55) + Math.sin(t * 2) * 0.05;
    const swingAng = -flip * 1.2 + atk * flip * 2.4;
    const ang = atk > 0 ? swingAng : restAng;
    ctx.translate(flip * 15, -40);
    ctx.save();
    ctx.rotate(ang - flip * 0.4);
    if (k >= 1) { ctx.shadowColor = '#ffb23c'; ctx.shadowBlur = 8 + k * 3; }
    // 봉 몸통 (붉은색)
    rr(-4.5, -len / 2, 9, len, 4.5); fillStroke('#c9222b', OUT, 3);
    // 금빛 장식 띠
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(-4, -len / 2 + 10, 8, 4); ctx.fillRect(-4, len / 2 - 14, 8, 4);
    // 양끝 금장 캡
    rr(-6.5, -len / 2 - 16, 13, 20, 5); fillStroke('#ffd24a', OUT, 2.8);
    rr(-6.5, len / 2 - 4, 13, 20, 5); fillStroke('#ffd24a', OUT, 2.8);
    // 세공 문양
    ctx.strokeStyle = '#8a4a00'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-4, -len / 2 - 6); ctx.lineTo(4, -len / 2 - 6); ctx.moveTo(-4, len / 2 + 6); ctx.lineTo(4, len / 2 + 6); ctx.stroke();
    // 초월 단계별 발광: 2초월 번개, 3초월 불꽃, 4초월 다중 잔상
    if (k >= 2) { ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 8) * 0.25; circ(-6, -len / 2 - 10, 7, '#8ff0ff'); circ(6, len / 2 + 10, 7, '#8ff0ff'); ctx.restore(); }
    if (k >= 3) { flameShape(-5, -len / 2 - 20, 7, 18, '#ff7a2a', '#ffe066'); flameShape(5, len / 2 + 20 - 36, 7, 18, '#ff7a2a', '#ffe066'); }
    if (k >= 4 && fxLevel > 0.05) {
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.translate(-flip * 0, 0); ctx.globalAlpha = 0.3 - i * 0.07; ctx.translate((i + 1) * -flip * 7, 0);
        rr(-4.5, -len / 2, 9, len, 4.5); fillStroke('#ffe066', null);
        ctx.restore();
      }
    }
    ctx.restore();
    // 손
    circ(0, 0, 5.5, '#ffd9b0', OUT, 2.2);
    ctx.restore();
  }
  function cloudPuff(x, y, r, fill, stroke) {
    ctx.save(); ctx.translate(x, y);
    circ(-r * 0.8, 0, r * 0.62, fill, stroke, 2); circ(0, -r * 0.35, r * 0.78, fill, stroke, 2); circ(r * 0.85, 0, r * 0.6, fill, stroke, 2);
    rr(-r * 1.1, 0, r * 2.2, r * 0.6, r * 0.3); fillStroke(fill, stroke, 2);
    ctx.restore();
  }
  function flameShape(x, y, w, h, fill, core) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(w, -h * 0.4, 0, -h); ctx.quadraticCurveTo(-w, -h * 0.4, 0, 0); ctx.closePath();
    fillStroke(fill, null);
    ctx.beginPath(); ctx.moveTo(0, -h * 0.12); ctx.quadraticCurveTo(w * 0.5, -h * 0.42, 0, -h * 0.7); ctx.quadraticCurveTo(-w * 0.5, -h * 0.42, 0, -h * 0.12); ctx.closePath();
    ctx.fillStyle = core; ctx.fill();
    ctx.restore();
  }

  function drawWeapon(weapon, flip, t, stage, o) {
    if (!weapon) return;
    const kind = weapon.kind, col = weapon.color || '#ffd24a';
    const ax = flip * 17, ay = -36;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(flip, 1);
    const swing = o.attack ? o.attack : 0; // 0..1 progress of swing
    const glow = stage >= 1;
    // v7: 무기 모션블러 잔상 트레일
    if (swing > 0 && fxLevel > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let mi = 1; mi <= 2; mi++) {
        ctx.save();
        ctx.rotate(-0.9 + Math.max(0, swing - mi * 0.14) * 1.9);
        ctx.globalAlpha = 0.16 / mi;
        ctx.strokeStyle = col; ctx.lineWidth = 12 - mi * 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 46 + mi * 4, -1.1, 0.35); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    if (swing > 0) ctx.rotate(-0.9 + swing * 1.9);

    if (kind === 'sword' || kind === 'magicSword' || kind === 'holySword') {
      // arm
      rr(-5, -4, 13, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.55);
      const len = kind === 'sword' ? 46 : 58;
      const bw = kind === 'sword' ? 9 : 12;
      if (glow || kind !== 'sword') {
        ctx.save(); ctx.globalAlpha = 0.45;
        ctx.fillStyle = col;
        rr(-4, -len - 4, bw + 8, len + 10, 8); ctx.fill();
        ctx.restore();
      }
      // blade (v7: 메탈릭 그라데이션 + 날카로운 엣지 하이라이트)
      poly([[0, -6], [bw, -10], [bw, -len + 6], [bw / 2, -len - 6], [0, -len + 6]].map(function (p) { return [p[0] - bw / 2, p[1]]; }), linGrad(-bw / 2, 0, bw / 2, 0, [[0, kind === 'sword' ? '#ffffff' : shade(col, 0.55)], [0.45, kind === 'sword' ? '#dcecff' : col], [1, shade(col, -0.36)]]), OUT, 3.2);
      poly([[2, -10], [bw - 3, -12], [bw - 3, -len + 8], [bw / 2, -len - 1]].map(function (p) { return [p[0] - bw / 2, p[1]]; }), 'rgba(255,255,255,0.5)', null);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-bw / 2 + 1.7, -10); ctx.lineTo(-bw / 2 + 1.7, -len + 8); ctx.stroke();
      if (glow && fxLevel > 0.05) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + Math.sin(t * 5) * 0.2; star4(bw / 2, -len + 8, 5, t * 2.5, '#ffffff', null); ctx.restore(); }
      // guard & hilt
      rr(-9, -8, bw + 18, 6, 3); fillStroke(kind === 'holySword' ? '#ffd24a' : shade(col, -0.15), OUT, 2.5);
      rr(-2.5, 0, 5, 13, 2); fillStroke('#7a4a2a', OUT, 2.5);
      if (kind === 'holySword') {
        poly([[-bw / 2 - 8, -8], [-bw / 2 - 18, -18], [-bw / 2 - 4, -11]], '#fff3a0', OUT, 2);
        poly([[bw / 2 + 8, -8], [bw / 2 + 18, -18], [bw / 2 + 4, -11]], '#fff3a0', OUT, 2);
      }
      if (kind === 'magicSword') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        star4(-bw, -len * 0.55, 4, t * 3, '#fff', null);
        star4(bw + 2, -len * 0.8, 3, -t * 3, '#fff', null);
      }
    } else if (kind === 'fist' || kind === 'gauntlet') {
      const big = kind === 'gauntlet' ? 1.25 : 1;
      rr(-2, -10, 17 * big, 19 * big, 8); fillStroke(col, OUT, 3.2);
      rr(-2, -10, 17 * big, 6 * big, 3); fillStroke(shade(col, 0.3), OUT, 2);
      if (big > 1) { rr(-6, -8, 8, 15, 4); fillStroke(shade(col, -0.1), OUT, 2.5); }
      // knuckle studs
      for (let i = 0; i < 3; i++) circ(4 + i * 4.5 * big, 5 * big, 1.8, '#fff6c8', OUT, 1.2);
    } else if (kind === 'staff' || kind === 'holyStaff') {
      rr(-3, -4, 11, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.32 + (o.attack ? Math.sin(o.attack * Math.PI) * 0.9 : 0));
      rr(-2, -58, 5.5, 70, 2.5); fillStroke('#8a5a32', OUT, 2.8);
      if (kind === 'staff') {
        ctx.save(); ctx.globalAlpha = 0.4; circ(0.5, -64, 18 + Math.sin(t * 5) * 2, col); ctx.restore();
        circ(0.5, -64, 11, col, OUT, 3);
        circ(-2.5, -67, 3.2, 'rgba(255,255,255,0.8)');
        poly([[-3, -55], [-10, -60], [-4, -60]], shade(col, 0.4), OUT, 2);
        poly([[4, -55], [11, -60], [5, -60]], shade(col, 0.4), OUT, 2);
      } else {
        ctx.save(); ctx.globalAlpha = 0.4; circ(0.5, -64, 20 + Math.sin(t * 5) * 2, col); ctx.restore();
        circ(0.5, -64, 12, '#fffbe0', OUT, 3);
        ctx.beginPath(); ctx.ellipse(0.5, -64, 18, 6, 0, 0, Math.PI * 2); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3.5; ctx.stroke();
        poly([[0.5, -76], [5, -64], [0.5, -52], [-4, -64]], col, OUT, 2);
      }
    } else if (kind === 'spear' || kind === 'lance') {
      rr(-3, -4, 11, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.3 + (o.attack ? Math.sin(o.attack * Math.PI) * 1.0 : 0));
      rr(-2, -56, 5.5, 72, 2.5); fillStroke('#8a5a32', OUT, 2.8);
      if (glow) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = col; poly([[-8, -78], [11, -78], [1.5, -112]], col, null); ctx.restore(); }
      poly([[-8, -56], [9, -56], [0.5, -96]], kind === 'lance' ? shade(col, 0.15) : col, OUT, 3);
      rr(-5, -58, 11, 5, 2); fillStroke(shade(col, -0.2), OUT, 2);
      if (kind === 'lance') { rr(-8, -34, 14, 5, 2); fillStroke(shade(col, -0.2), OUT, 2); }
    } else if (kind === 'shield') {
      rr(-2, -8, 13, 16, 5); fillStroke(outlineArmor(col), OUT, 3);
      // round shield on front
      ctx.save();
      ctx.translate(12, -2);
      ctx.rotate(o.attack ? Math.sin(o.attack * Math.PI) * 0.8 : 0);
      ell(0, 0, 15, 18, linGrad(-12, -16, 12, 16, [[0, shade(col, 0.4)], [0.5, shade(col, 0.05)], [1, shade(col, -0.3)]]), OUT, 3.5);
      ell(0, 0, 9, 11, shade(col, 0.35), OUT, 2.5);
      star4(0, 0, 5, 0, '#fff6d0', OUT);
      ctx.restore();
    } else if (kind === 'gun' || kind === 'launcher') {
      rr(-5, -4, 13, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.15 + (swing > 0 ? -0.25 + swing * 0.5 : 0));
      if (kind === 'gun') {
        rr(-3, -26, 12, 34, 4); fillStroke(linGrad(-3, 0, 9, 0, [[0, shade(col, 0.5)], [0.5, col], [1, shade(col, -0.4)]]), OUT, 2.6);
        rr(-5, -30, 16, 9, 3); fillStroke(shade(col, -0.15), OUT, 2.2);
        rr(-1, 6, 8, 12, 3); fillStroke('#5a3a24', OUT, 2.2);
        ctx.save(); if (glow) { ctx.globalAlpha = 0.4 + Math.sin(t * 6) * 0.15; circ(3, -30, 9 + stage * 2, col); } ctx.restore();
        if (swing > 0) flameShape(3, -34, 6, 14, '#fff2a0', '#ff8a2a');
      } else {
        rr(-10, -34, 22, 44, 6); fillStroke(linGrad(-10, 0, 14, 0, [[0, '#e8f6ff'], [0.45, col], [1, '#2a4a6a']]), OUT, 2.8);
        rr(-13, -38, 28, 10, 4); fillStroke(shade(col, 0.2), OUT, 2.4);
        rr(-8, 8, 18, 10, 3); fillStroke('#3a4a5a', OUT, 2.2);
        circ(1, -24, 4, '#7ff0ff', OUT, 1.4);
        ctx.save(); if (glow) { ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.2; circ(1, -38, 11 + stage * 2, col); } ctx.restore();
        if (swing > 0) flameShape(1, -42, 8, 16, '#fff2a0', '#4be3ff');
      }
    } else if (kind === 'bow') {
      rr(-5, -4, 12, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.save();
      ctx.translate(-6, 0);
      ctx.rotate(-0.05 + (swing > 0 ? 0.3 : 0));
      ctx.beginPath(); ctx.moveTo(8, -44); ctx.quadraticCurveTo(-16, 0, 8, 44);
      ctx.strokeStyle = OUT; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = linGrad(0, -44, 0, 44, [[0, shade(col, 0.4)], [0.5, col], [1, shade(col, -0.3)]]); ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(8, -44); ctx.lineTo(8 - (swing > 0 ? 16 * (1 - Math.abs(swing - 0.5) * 2) : 0), 0); ctx.lineTo(8, 44); ctx.stroke();
      if (swing > 0) {
        ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -42); ctx.stroke();
        poly([[2, -54], [8, -40], [-4, -40]], glow ? col : '#e8f1ff', OUT, 2);
      }
      if (glow) { ctx.save(); ctx.globalAlpha = 0.45 + Math.sin(t * 5) * 0.2; star4(8, 0, 6, t * 2, col, null); ctx.restore(); }
      ctx.restore();
    } else if (kind === 'dagger') {
      rr(-5, -4, 12, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.5 + (swing > 0 ? -0.4 + swing * 1.6 : 0));
      if (glow) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = col; rr(-5, -42, 16, 42, 8); ctx.fill(); ctx.restore(); }
      poly([[-5, -8], [7, -10], [9, -34], [4, -46], [0, -34], [-3, -10]], linGrad(0, -46, 0, -8, [[0, '#ffffff'], [0.45, col], [1, shade(col, -0.45)]]), OUT, 2.6);
      rr(-9, -10, 20, 5.5, 2.5); fillStroke(shade(col, -0.2), OUT, 2.2);
      rr(-2, -5, 5, 13, 2); fillStroke('#3a2a4a', OUT, 2.2);
      if (glow) star4(-6, -30, 3.5, t * 3, '#fff', null);
    } else if (kind === 'tome') {
      rr(-5, -4, 12, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(Math.sin(t * 2.4) * 0.08 + (swing > 0 ? -0.3 + swing * 0.6 : 0));
      ctx.translate(0, -18);
      ctx.save(); if (glow) { ctx.globalAlpha = 0.45 + Math.sin(t * 4) * 0.15; circ(0, 0, 24 + stage * 3, col); } ctx.restore();
      poly([[-18, -6], [0, 2], [0, 26], [-18, 18]], '#fff8e0', OUT, 2.6);
      poly([[18, -6], [0, 2], [0, 26], [18, 18]], shade(col, 0.25), OUT, 2.6);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 26); ctx.stroke();
      ctx.strokeStyle = rgbaOf('#7a5aa0', 0.7); ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-14, 2 + i * 5); ctx.lineTo(-4, 6 + i * 5); ctx.moveTo(4, 6 + i * 5); ctx.lineTo(14, 2 + i * 5); ctx.stroke(); }
      circ(0, -8, 5.5 + Math.sin(t * 5) * 1, col, OUT, 2);
      star4(0, -8, 8 + Math.sin(t * 5) * 1.5, t * 2, '#ffffff', null);
      if (stage >= 1) { for (let k = 0; k < 2; k++) { const a = t * 2.4 + k * Math.PI; star4(Math.cos(a) * 26, -10 + Math.sin(a) * 9, 4, t * 3 + k, col, OUT); } }
    } else if (kind === 'cannon') {
      rr(-6, -2, 14, 12, 5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.1 + (swing > 0 ? -0.2 + swing * 0.4 : 0));
      rr(-13, -50, 26, 52, 8); fillStroke(linGrad(-13, 0, 13, 0, [[0, '#9aa8ba'], [0.35, '#e8f1ff'], [0.65, shade(col, -0.05)], [1, '#3a2a2a']]), OUT, 3);
      rr(-16, -54, 32, 12, 5); fillStroke('#2a2a36', OUT, 2.6);
      rr(-15, -16, 30, 7, 3); fillStroke('#ffd24a', OUT, 2);
      rr(-15, 4, 30, 8, 3); fillStroke('#3a2a2a', OUT, 2.2);
      circ(0, -28, 5, '#ffd24a', OUT, 1.6);
      ctx.save(); if (glow) { ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.2; circ(0, -56, 12 + stage * 2, col); } ctx.restore();
      if (swing > 0) flameShape(0, -60, 10, 22, '#fff2a0', '#ff6b3c');
    } else if (kind === 'cutlass') {
      rr(-5, -4, 13, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.6 + (swing > 0 ? -0.4 + swing * 1.6 : 0));
      if (glow) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = col; rr(-4, -50, 20, 48, 9); ctx.fill(); ctx.restore(); }
      ctx.beginPath(); ctx.moveTo(-4, -8); ctx.quadraticCurveTo(8, -16, 16, -38); ctx.quadraticCurveTo(10, -24, 4, -30); ctx.lineTo(2, -46); ctx.quadraticCurveTo(-6, -28, -5, -8); ctx.closePath();
      fillStroke(linGrad(0, -46, 0, -8, [[0, '#ffffff'], [0.5, col], [1, shade(col, -0.4)]]), OUT, 2.6);
      rr(-11, -10, 24, 6, 3); fillStroke('#ffd24a', OUT, 2.2);
      rr(-2, -6, 5, 13, 2); fillStroke('#5a3a24', OUT, 2.2);
    } else if (kind === 'lute') {
      rr(-5, -4, 12, 9, 4.5); fillStroke('#ffe2c4', OUT, 2.5);
      ctx.rotate(-0.2 + Math.sin(t * 2.6) * 0.06 + (swing > 0 ? -0.3 + swing * 0.6 : 0));
      ctx.save(); if (glow) { ctx.globalAlpha = 0.4 + Math.sin(t * 5) * 0.15; circ(0, -26, 26 + stage * 3, col); } ctx.restore();
      rr(-3, -52, 6, 46, 3); fillStroke('#8a5a32', OUT, 2.4);
      ell(0, -12, 17, 20, linGrad(-17, -30, 17, 6, [[0, '#ffe2b0'], [0.6, '#c98a4a'], [1, '#7a4a24']]), OUT, 2.8);
      circ(0, -12, 6.5, '#3a2414', OUT, 2);
      ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 1.3;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 2.4, -50); ctx.lineTo(i * 2.4, -2); ctx.stroke(); }
      rr(-5, -58, 10, 9, 3); fillStroke('#ffd24a', OUT, 2);
      if (glow) { for (let k = 0; k < 2; k++) { const a = t * 2 + k * 2.1; star4(Math.cos(a) * 24, -34 + Math.sin(a) * 10, 4, t * 3 + k, k % 2 ? col : '#fff6c2', OUT); } }
    }
    ctx.restore();
  }
  function outlineArmor(c) { return shade(c, -0.1); }

  function star4(x, y, r, rot, fill, stroke) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.4;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.restore();
  }

  function shade(hex, amt) {
    if (!hex || hex[0] !== '#') return hex;
    let c = hex.slice(1);
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const n = parseInt(c, 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r = r + (255 - r) * amt; g = g + (255 - g) * amt; b = b + (255 - b) * amt; }
    else { r = r * (1 + amt); g = g * (1 + amt); b = b * (1 + amt); }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }
  function rgbaOf(hex, a) {
    if (!hex || hex[0] !== '#') return hex;
    let c = hex.slice(1);
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const n = parseInt(c, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function linGrad(x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }
  function radGrad(x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }

  /* v5: 직업별 개성 있는 모자/장식 (거너 캡 · 궁수 후드 · 암살자 가면 · 창기사 투구 · 소환사 서클릿 · 캐논 두건 · 음유시인 모자) */
  function drawHat(kind, hx, hy, flip, t, stage, node) {
    const gold = stage >= 2 ? '#ffe066' : '#ffd24a';
    if (kind === 'cap') {
      ctx.save();
      rr(hx - 23, hy - 27, 46, 15, 7); fillStroke(linGrad(0, hy - 27, 0, hy - 12, [[0, '#7a6844'], [1, '#3a2e1c']]), OUT, 2.6);
      ctx.beginPath(); ctx.ellipse(hx + flip * 8, hy - 13, 27, 7, flip * 0.08, 0, Math.PI * 2); fillStroke('#4a3a22', OUT, 2.4);
      rr(hx - 23, hy - 16, 46, 4.5, 2); fillStroke(gold, OUT, 1.8);
      circ(hx + flip * 2, hy - 20, 3.2, '#ffe066', OUT, 1.5);
      ctx.restore();
    } else if (kind === 'hood') {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(hx - 25, hy + 6); ctx.quadraticCurveTo(hx - 30, hy - 24, hx, hy - 33); ctx.quadraticCurveTo(hx + 30, hy - 24, hx + 25, hy + 6);
      ctx.quadraticCurveTo(hx + 16, hy - 10, hx, hy - 14); ctx.quadraticCurveTo(hx - 16, hy - 10, hx - 25, hy + 6); ctx.closePath();
      fillStroke(linGrad(0, hy - 33, 0, hy + 6, [[0, shade(node.color, 0.2)], [1, shade(node.color, -0.3)]]), OUT, 2.8);
      ctx.beginPath(); ctx.moveTo(hx + 18, hy - 24); ctx.quadraticCurveTo(hx + 40, hy - 46, hx + 52, hy - 26); ctx.quadraticCurveTo(hx + 34, hy - 28, hx + 24, hy - 16); ctx.closePath(); fillStroke('#fff4c2', OUT, 2.2);
      ctx.restore();
    } else if (kind === 'mask') {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(hx - 20, hy + 1); ctx.quadraticCurveTo(hx, hy + 8, hx + 20, hy + 1); ctx.lineTo(hx + 17, hy + 17); ctx.quadraticCurveTo(hx, hy + 24, hx - 17, hy + 17); ctx.closePath();
      fillStroke('#241a36', OUT, 2.4);
      rr(hx - 21, hy - 13, 42, 5.5, 2.6); fillStroke(node.weapon ? node.weapon.color : '#c77dff', OUT, 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx - 10, hy + 6); ctx.lineTo(hx - 2, hy + 9); ctx.stroke();
      ctx.restore();
    } else if (kind === 'plume') {
      ctx.save();
      ctx.beginPath(); ctx.arc(hx, hy - 8, 23, Math.PI, Math.PI * 2); ctx.closePath(); fillStroke(linGrad(0, hy - 31, 0, hy - 8, [[0, '#f0f5ff'], [1, '#8f9cb8']]), OUT, 2.8);
      rr(hx - 25, hy - 12, 50, 7, 3); fillStroke(gold, OUT, 2.2);
      circ(hx + flip * 1, hy - 16, 3.4, '#7fd8ff', OUT, 1.4);
      ctx.beginPath(); ctx.moveTo(hx - flip * 4, hy - 28); ctx.quadraticCurveTo(hx - flip * 24, hy - 58, hx - flip * 48, hy - 44 + Math.sin(t * 3) * 2); ctx.quadraticCurveTo(hx - flip * 30, hy - 36, hx - flip * 14, hy - 20); ctx.closePath(); fillStroke(node.color, OUT, 2.4);
      ctx.restore();
    } else if (kind === 'circlet') {
      ctx.save();
      rr(hx - 20, hy - 17, 40, 5.5, 2.6); fillStroke(gold, OUT, 2);
      poly([[hx, hy - 30], [hx + 6, hy - 19], [hx, hy - 9], [hx - 6, hy - 19]], '#5ff0e0', OUT, 1.8);
      for (let i = -1; i <= 1; i += 2) { const a = t * 2 + i; circ(hx + i * 26 + Math.cos(a) * 4, hy - 22 + Math.sin(a) * 5, 4.2, '#b8fff0', OUT, 1.6); }
      ctx.restore();
    } else if (kind === 'bandana') {
      ctx.save();
      rr(hx - 22, hy - 19, 44, 10, 5); fillStroke('#c93a2e', OUT, 2.4);
      ctx.beginPath(); ctx.moveTo(hx + flip * 20, hy - 15); ctx.quadraticCurveTo(hx + flip * 34, hy - 12 + Math.sin(t * 3) * 2, hx + flip * 32, hy - 2); ctx.lineTo(hx + flip * 20, hy - 6); ctx.closePath(); fillStroke('#a82a20', OUT, 2);
      circ(hx + flip * 1, hy - 14, 4.2, '#fff6d0', OUT, 1.4); circ(hx + flip * 1 - 1.7, hy - 14.4, 1.15, '#3a1a10'); circ(hx + flip * 1 + 1.7, hy - 14.4, 1.15, '#3a1a10');
      ctx.restore();
    } else if (kind === 'featherhat') {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(hx, hy - 15, 31, 8, 0, 0, Math.PI * 2); fillStroke(linGrad(0, hy - 23, 0, hy - 7, [[0, '#6b2a50'], [1, '#3a142e']]), OUT, 2.4);
      ctx.beginPath(); ctx.moveTo(hx - 17, hy - 18); ctx.quadraticCurveTo(hx, hy - 40, hx + 17, hy - 18); ctx.closePath(); fillStroke(linGrad(0, hy - 40, 0, hy - 18, [[0, '#8a3a6a'], [1, '#4a1a3a']]), OUT, 2.4);
      rr(hx - 17, hy - 21, 34, 5, 2.2); fillStroke(gold, OUT, 1.8);
      ctx.beginPath(); ctx.moveTo(hx + 12, hy - 28); ctx.quadraticCurveTo(hx + 30, hy - 52, hx + 44, hy - 40 + Math.sin(t * 3) * 2); ctx.quadraticCurveTo(hx + 30, hy - 34, hx + 18, hy - 20); ctx.closePath(); fillStroke('#ff8ac0', OUT, 2);
      ctx.restore();
    }
  }

  /* ----------------------------------------------------------- ground */
  function buildGround(zone) {
    const key = zone.serverId + ':' + zone.key;
    if (groundKey === key && groundCanvas) return groundCanvas;
    const cv = document.createElement('canvas'); cv.width = zone.w; cv.height = zone.h;
    const g = cv.getContext('2d');
    const th = zone.theme;
    const rnd = seededRand(zone.w + zone.h + zone.serverId * 31 + (zone.key === 'safe' ? 0 : zone.key === 'normal' ? 3 : zone.key === 'elite' ? 5 : zone.key === 'boss' ? 9 : zone.key === 'final' ? 12 : 15));
    // base
    g.fillStyle = th.ground; g.fillRect(0, 0, zone.w, zone.h);
    // large organic patches
    for (let i = 0; i < 90; i++) {
      const x = rnd() * zone.w, y = rnd() * zone.h, r = 90 + rnd() * 220;
      g.beginPath(); g.ellipse(x, y, r, r * 0.66, rnd() * 3, 0, Math.PI * 2);
      const rv = rnd();
      g.fillStyle = rv < 0.4 ? th.groundAlt : (rv < 0.7 ? shade(th.ground, 0.07) : shade(th.ground, -0.06));
      g.globalAlpha = 0.65; g.fill();
    }
    g.globalAlpha = 1;
    // v5: 크리스프한 타일 그리드 + 은은한 체커 + 디테일한 타일 하이라이트
    const T = 128;
    g.globalAlpha = 0.06; g.fillStyle = '#000';
    for (let ty = 0; ty < zone.h / T; ty++) for (let tx = (ty % 2); tx < zone.w / T; tx += 2) g.fillRect(tx * T, ty * T, T, T);
    g.globalAlpha = 0.035; g.fillStyle = '#fff';
    for (let ty = 0; ty < zone.h / T; ty++) for (let tx = ((ty + 1) % 2); tx < zone.w / T; tx += 2) g.fillRect(tx * T, ty * T, T, T);
    g.globalAlpha = 0.09; g.strokeStyle = shade(th.ground, -0.25); g.lineWidth = 1.5;
    for (let x = 0; x <= zone.w; x += T) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, zone.h); g.stroke(); }
    for (let y = 0; y <= zone.h; y += T) { g.beginPath(); g.moveTo(0, y); g.lineTo(zone.w, y); g.stroke(); }
    g.globalAlpha = 0.07; g.strokeStyle = '#fff'; g.lineWidth = 1;
    for (let x = 2; x <= zone.w; x += T) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, zone.h); g.stroke(); }
    for (let y = 2; y <= zone.h; y += T) { g.beginPath(); g.moveTo(0, y); g.lineTo(zone.w, y); g.stroke(); }
    g.globalAlpha = 1;
    // v7: 깊이감 있는 타일 질감 — 아레나/학교는 화강암 판석 + 균열, 야외는 풀숲 패치
    if (zone.kind === 'boss' || zone.kind === 'final' || zone.kind === 'pvp') {
      const S = 92;
      g.save();
      g.globalAlpha = 0.14; g.strokeStyle = '#000'; g.lineWidth = 2;
      for (let y = 0; y < zone.h; y += S) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(zone.w, y); g.stroke();
        for (let x = ((Math.floor(y / S)) % 2) * (S / 2); x < zone.w; x += S) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + S); g.stroke(); }
      }
      g.globalAlpha = 0.34; g.strokeStyle = shade(th.ground, -0.3); g.lineWidth = 2.2;
      for (let i = 0; i < 70; i++) {
        const x = rnd() * zone.w, y = rnd() * zone.h;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 30 - 15, y + rnd() * 18 - 9); g.lineTo(x + rnd() * 40 - 20, y + rnd() * 28 - 14); g.stroke();
      }
      g.restore();
    } else {
      for (let i = 0; i < 70; i++) {
        const x = rnd() * zone.w, y = rnd() * zone.h;
        g.save(); g.globalAlpha = 0.16; g.fillStyle = i % 2 ? shade(th.ground, 0.2) : shade(th.ground, -0.16);
        g.beginPath(); g.ellipse(x, y, 40 + rnd() * 60, 24 + rnd() * 34, rnd() * 3, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }
    // v5: 미리 그려넣는 클로버 · 야생화 패치 / 학교·아레나 바닥 얼룩
    for (let i = 0; i < (zone.kind === 'final' || zone.kind === 'pvp' ? 120 : 420); i++) {
      const cx0 = rnd() * zone.w, cy0 = rnd() * zone.h;
      if (zone.kind === 'final' || zone.kind === 'pvp') {
        g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.07)';
        g.beginPath(); g.ellipse(cx0, cy0, 10 + rnd() * 22, 5 + rnd() * 9, rnd() * 3, 0, Math.PI * 2); g.fill();
        continue;
      }
      const col = ['#fff9d0', '#ffe6f0', '#c9f5c0', '#e8d8ff'][Math.floor(rnd() * 4)];
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + rnd(); g.fillStyle = rgbaOf(col, 0.85); g.beginPath(); g.arc(cx0 + Math.cos(a) * 4, cy0 + Math.sin(a) * 4, 2.2 + rnd() * 1.4, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#ffe066'; g.beginPath(); g.arc(cx0, cy0, 2.2, 0, Math.PI * 2); g.fill();
    }
    // dirt paths for hunting maps
    const cx = (zone.arena && zone.arena.x) || 1500, cy = (zone.arena && zone.arena.y) || 1100;
    if (zone.key !== 'safe' && zone.kind !== 'boss' && zone.kind !== 'final' && zone.kind !== 'pvp') {
      g.save(); g.globalAlpha = 0.42; g.fillStyle = th.path;
      for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(cx + Math.sin(i * 1.7) * 200, 1850 - i * 130, 170 + Math.sin(i) * 40, 160, 0, 0, Math.PI * 2); g.fill(); }
      g.beginPath(); g.ellipse(cx, cy, 340, 280, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.4; g.strokeStyle = shade(th.path, 0.32); g.lineWidth = 8; g.stroke();
      g.restore();
    }
    // arena floor (boss / final / pvp)
    if (zone.kind === 'boss' || zone.kind === 'final' || zone.kind === 'pvp') {
      const ar = zone.arena || { x: cx, y: cy, rx: 900, ry: 640 };
      g.save();
      g.beginPath(); g.ellipse(ar.x, ar.y, ar.rx || 880, ar.ry || 610, 0, 0, Math.PI * 2);
      g.fillStyle = th.groundAlt; g.fill();
      const rgArena = g.createRadialGradient(ar.x, ar.y, 40, ar.x, ar.y, Math.max(ar.rx || 880, ar.ry || 610));
      rgArena.addColorStop(0, 'rgba(255,255,255,0.14)'); rgArena.addColorStop(0.6, 'rgba(255,255,255,0.04)'); rgArena.addColorStop(1, 'rgba(0,0,0,0.14)');
      g.fillStyle = rgArena; g.fill();
      g.strokeStyle = th.border; g.lineWidth = 14; g.stroke();
      g.strokeStyle = zone.kind === 'final' ? 'rgba(255,60,70,0.38)' : (zone.kind === 'pvp' ? 'rgba(255,220,120,0.35)' : 'rgba(125,242,208,0.35)');
      g.lineWidth = 7; g.setLineDash([26, 18]);
      g.beginPath(); g.ellipse(ar.x, ar.y, (ar.rx || 880) * 0.74, (ar.ry || 610) * 0.74, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.ellipse(ar.x, ar.y, (ar.rx || 880) * 0.42, (ar.ry || 610) * 0.42, 0, 0, Math.PI * 2); g.stroke();
      if (zone.kind === 'final') {
        // 운동장 트랙 라인
        g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 5;
        for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(ar.x, ar.y + 40, 760 - k * 36, 500 - k * 26, 0, 0, Math.PI * 2); g.stroke(); }
      }
      // v7: 아레나 중앙 대형 룬 마법진 인레이 + 판석 하이라이트
      g.save(); g.translate(ar.x, ar.y); g.scale(1, 0.68);
      const runeCol = zone.kind === 'final' ? 'rgba(255,80,90,0.44)' : (zone.kind === 'pvp' ? 'rgba(255,220,130,0.48)' : 'rgba(125,242,208,0.44)');
      const baseR = Math.min(ar.rx || 880, ar.ry || 610);
      g.strokeStyle = runeCol; g.lineWidth = 6;
      [0.54, 0.37, 0.22].forEach(function (k) { g.beginPath(); g.arc(0, 0, baseR * k, 0, Math.PI * 2); g.stroke(); });
      g.lineWidth = 4; g.beginPath();
      for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2; const r0 = i % 2 === 0 ? baseR * 0.47 : baseR * 0.24; if (i === 0) g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); else g.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
      g.closePath(); g.stroke();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const rr0 = baseR * 0.59; g.beginPath(); g.arc(Math.cos(a) * rr0, Math.sin(a) * rr0, 5, 0, Math.PI * 2); g.fillStyle = runeCol; g.fill(); }
      g.restore();
      g.save(); g.globalAlpha = 0.1; g.strokeStyle = '#fff'; g.lineWidth = 2;
      for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(ar.x - 760 + k * 80, ar.y - 140); g.lineTo(ar.x - 520 + k * 80, ar.y + 140); g.stroke(); }
      g.restore();
      g.restore();
    }
    // texture noise speckles
    for (let i = 0; i < 14000; i++) {
      const x = rnd() * zone.w, y = rnd() * zone.h;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      g.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 2);
    }
    // grass blades / texture strokes
    const blades = zone.kind === 'final' || zone.kind === 'pvp' ? 1800 : 9000;
    g.lineCap = 'round';
    for (let i = 0; i < blades; i++) {
      const x = rnd() * zone.w, y = rnd() * zone.h, l = 4 + rnd() * 7;
      g.strokeStyle = rnd() > 0.5 ? rgbaOf(shade(th.ground, -0.28), 0.5) : rgbaOf(shade(th.ground, 0.22), 0.42);
      g.lineWidth = 1.4 + rnd() * 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 3 - 1.5, y - l); g.stroke();
    }
    // pebbles
    for (let i = 0; i < 260; i++) {
      const x = rnd() * zone.w, y = rnd() * zone.h;
      g.fillStyle = rgbaOf(shade(th.ground, -0.35), 0.45);
      g.beginPath(); g.ellipse(x, y, 2 + rnd() * 4, 1.5 + rnd() * 2.5, 0, 0, Math.PI * 2); g.fill();
    }
    // v7: 이끼 · 꽃가루 디테일
    for (let i = 0; i < (zone.kind === 'final' || zone.kind === 'pvp' || zone.kind === 'boss' ? 220 : 560); i++) {
      const x = rnd() * zone.w, y = rnd() * zone.h;
      if (zone.kind === 'final' || zone.kind === 'pvp' || zone.kind === 'boss') {
        if (rnd() < 0.55) { g.fillStyle = 'rgba(50,110,50,0.22)'; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 8, 3 + rnd() * 4, rnd() * 3, 0, Math.PI * 2); g.fill(); }
      } else {
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.arc(x, y, 1.5 + rnd() * 2, 0, Math.PI * 2); g.fill();
      }
    }
    groundCanvas = cv; groundKey = key;
    return cv;
  }

  function drawGround(zone) {
    const gc = buildGround(zone);
    const sx = Math.max(0, Math.floor(camX - 120)), sy = Math.max(0, Math.floor(camY - 120));
    const sw = Math.min(zone.w - sx, Math.ceil(viewW + 240)), sh = Math.min(zone.h - sy, Math.ceil(viewH + 240));
    if (sw > 0 && sh > 0) ctx.drawImage(gc, sx, sy, sw, sh, sx, sy, sw, sh);
  }

  function drawTufts(zone, t) {
    const th = zone.theme;
    const x0 = Math.max(0, camX - 40), x1 = Math.min(zone.w, camX + viewW + 40);
    const y0 = Math.max(0, camY - 40), y1 = Math.min(zone.h, camY + viewH + 40);
    ctx.lineCap = 'round';
    for (let i = 0; i < zone.tufts.length; i++) {
      const g = zone.tufts[i];
      if (g.x < x0 || g.x > x1 || g.y < y0 || g.y > y1) continue;
      const sway = Math.sin(t * 1.6 + g.seed * 12) * 3;
      ctx.strokeStyle = rgbaOf(shade(th.ground, -0.3), 0.5);
      ctx.lineWidth = 2.4 * g.s;
      ctx.beginPath();
      ctx.moveTo(g.x - 4, g.y); ctx.quadraticCurveTo(g.x - 6 + sway, g.y - 8 * g.s, g.x - 8 + sway, g.y - 12 * g.s);
      ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x + sway, g.y - 10 * g.s, g.x + 1 + sway, g.y - 16 * g.s);
      ctx.moveTo(g.x + 4, g.y); ctx.quadraticCurveTo(g.x + 6 + sway, g.y - 7 * g.s, g.x + 8 + sway, g.y - 11 * g.s);
      ctx.stroke();
    }
    // flowers
    const fls = zone.flowers && zone.flowers.length ? zone.flowers : (zone.props ? zone.props.filter(function (p) { return p.type === 'flower'; }) : []);
    for (let i = 0; i < fls.length; i++) {
      const f = fls[i];
      if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) continue;
      const sw = Math.sin(t * 2 + f.x * 0.05) * 1.5;
      ctx.fillStyle = 'rgba(40,80,30,0.55)';
      ctx.fillRect(f.x - 1, f.y - 5, 2, 6);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + t * 0.2;
        circ(f.x + Math.cos(a) * 3.2 * f.s + sw, f.y - 7 * f.s + Math.sin(a) * 3.2 * f.s, 2.6 * f.s, f.c);
      }
      circ(f.x + sw, f.y - 7 * f.s, 2.2 * f.s, '#ffe066');
    }
  }

  /* ------------------------------------------------------- zone props */
  function drawTree(o, zone, t) {
    const sc = o.scale || 1;
    const sway = Math.sin(t * 1.1 + (o.seed || 0)) * 2.5;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 2, 44, 16, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.28)'; ctx.fill();
    const tsh = ctx.createRadialGradient(0, 3, 2, 0, 3, 48);
    tsh.addColorStop(0, 'rgba(8,16,8,0.4)'); tsh.addColorStop(1, 'rgba(8,16,8,0)');
    ctx.fillStyle = tsh; ctx.beginPath(); ctx.ellipse(0, 3, 48, 17, 0, 0, Math.PI * 2); ctx.fill();
    // trunk (v7: 나무결 그라데이션 + 수피 패턴 + 뿌리)
    rr(-13, -58, 26, 60, 8); fillStroke(linGrad(-13, 0, 13, 0, [[0, '#c08a50'], [0.45, '#8a5a34'], [1, '#4e311a']]), OUT, 4);
    rr(-6, -46, 12, 30, 5); fillStroke('#a06c40', null);
    ctx.save(); ctx.strokeStyle = 'rgba(60,34,14,0.5)'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-9 + k * 7, -52 + k * 8); ctx.lineTo(-7 + k * 7, -22 + k * 4); ctx.stroke(); }
    ctx.restore();
    poly([[-14, 0], [-24, 4], [-8, 6], [0, 2], [10, 6], [24, 4], [14, 0]], '#6e4a2a', OUT, 3);
    // v5: 풍성한 레이어 캐노피 (그라데이션 + 하이라이트)
    const blobs = [[0, -108, 50], [-36, -84, 38], [36, -84, 38], [-20, -124, 34], [22, -126, 34], [0, -70, 34]];
    blobs.forEach(function (b, i) { circ(b[0] + sway * (i / 3), b[1], b[2] + 1.5, '#1f5a2a', OUT, 4.5); });
    blobs.forEach(function (b, i) { circ(b[0] + sway * (i / 3), b[1], b[2], linGrad(0, b[1] - b[2], 0, b[1] + b[2], [[0, i >= 4 ? '#8ee07c' : '#5cc063'], [0.55, i >= 4 ? '#56b85a' : '#3c9a45'], [1, '#22692f']]), null); });
    blobs.forEach(function (b, i) { ctx.save(); ctx.globalAlpha = 0.35; circ(b[0] - b[2] * 0.28 + sway * (i / 3), b[1] - b[2] * 0.3, b[2] * 0.36, '#d8ffc0'); ctx.restore(); });
    circ(-14 + sway, -120, 16, 'rgba(255,255,255,0.22)');
    // v7: 캐노피 림라이트 + 잎사귀 디테일
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(210,255,170,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(sway * 0.8, -112, 48, Math.PI * 1.12, Math.PI * 1.72); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 5; i++) { ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = i % 2 ? '#c8ffa0' : '#8fe07a'; ctx.beginPath(); ctx.ellipse(-40 + i * 20 + sway * 0.6, -74 - (i % 3) * 18, 8, 4, i * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    // fruit / highlights
    circ(-24, -96, 5, '#ff6b6b', OUT, 2); circ(-25, -98, 1.8, '#fff'); circ(26, -104, 5, '#ffd24a', OUT, 2); circ(25, -106, 1.8, '#fff'); circ(8, -76, 4.5, '#ff6b6b', OUT, 2);
    ctx.restore();
  }

  function drawRock(o) {
    const sc = o.scale || 1;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 2, 34, 12, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.25)'; ctx.fill();
    poly([[-30, 0], [-24, -26], [-4, -36], [20, -28], [32, -4], [20, 6], [-18, 6]], linGrad(-30, -36, 30, 6, [[0, '#e2e8f5'], [0.45, '#a7adb8'], [1, '#5c6473']]), OUT, 4);
    poly([[-18, -24], [-4, -32], [8, -26], [-6, -16]], '#f0f4fc', null);
    poly([[10, -8], [22, -20], [26, -6]], 'rgba(255,255,255,0.22)', null);
    // v7: 이끼 + 균열 + 하이라이트
    ctx.save(); ctx.fillStyle = 'rgba(90,150,70,0.55)'; ctx.beginPath(); ctx.ellipse(-18, -8, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(16, -2, 10, 4, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,46,60,0.5)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-6, -28); ctx.lineTo(-2, -14); ctx.lineTo(-8, -2); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.6; circ(-16, -26, 3, '#ffffff'); ctx.restore();
    ctx.restore();
  }
  function drawBush(o, t) {
    const sc = o.scale || 1;
    const sway = Math.sin(t * 1.4 + o.x) * 1.2;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 2, 34, 12, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.25)'; ctx.fill();
    circ(-18, -14, 20, linGrad(0, -34, 0, 6, [[0, '#84e888'], [0.55, '#4fb95a'], [1, '#226b2e']]), OUT, 4); circ(18, -14, 20, linGrad(0, -34, 0, 6, [[0, '#84e888'], [0.55, '#4fb95a'], [1, '#226b2e']]), OUT, 4); circ(sway, -28, 24, linGrad(0, -52, 0, -4, [[0, '#b0f29c'], [0.5, '#58b957'], [1, '#286f33']]), OUT, 4);
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(225,255,195,0.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(sway, -28, 20, Math.PI * 1.12, Math.PI * 1.72); ctx.stroke(); ctx.restore();
    circ(-6 + sway, -34, 10, 'rgba(230,255,210,0.55)');
    circ(-20, -20, 4, '#ff8fb3', OUT, 1.8); circ(14, -22, 4, '#ffe066', OUT, 1.8); circ(2 + sway, -44, 3.4, '#ffffff', OUT, 1.4);
    circ(-10, -12, 3, '#ff6b8a', OUT, 1.4); circ(22, -8, 3, '#ffd24a', OUT, 1.4);
    ctx.restore();
  }
  function drawPillar(o, t) {
    ctx.save(); ctx.translate(o.x, o.y);
    const psh = ctx.createRadialGradient(0, 4, 2, 0, 4, 54);
    psh.addColorStop(0, 'rgba(6,8,20,0.44)'); psh.addColorStop(0.6, 'rgba(6,8,20,0.2)'); psh.addColorStop(1, 'rgba(6,8,20,0)');
    ctx.fillStyle = psh; ctx.beginPath(); ctx.ellipse(0, 4, 54, 18, 0, 0, Math.PI * 2); ctx.fill();
    rr(-28, -120, 56, 124, 8); fillStroke(linGrad(-28, 0, 28, 0, [[0, '#d8d3ec'], [0.42, '#9892aa'], [1, '#504c64']]), OUT, 4.5);
    // v7: 석재 음각 룬 라인 + 하이라이트
    ctx.save(); ctx.strokeStyle = 'rgba(40,36,58,0.45)'; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-18, -104 + k * 24); ctx.lineTo(-18, -88 + k * 24); ctx.lineTo(-12, -84 + k * 24); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-22, -108); ctx.lineTo(-22, -18); ctx.stroke(); ctx.restore();
    rr(-34, -16, 68, 20, 6); fillStroke(linGrad(0, -16, 0, 4, [[0, '#d8d3ec'], [1, '#8f8a9e']]), OUT, 4);
    rr(-36, -136, 72, 22, 8); fillStroke(linGrad(0, -136, 0, -114, [[0, '#f0ecff'], [1, '#a7a2b8']]), OUT, 4);
    rr(-30, -146, 60, 12, 4); fillStroke(linGrad(0, -146, 0, -134, [[0, '#fff6d8'], [1, '#c9b27a']]), OUT, 3);
    // rune glow (v7: 발광 룬 + 빛기둥 + 상승 입자)
    ctx.save();
    ctx.globalAlpha = 0.65 + Math.sin(t * 3 + o.x) * 0.3;
    const rg = ctx.createRadialGradient(0, -86, 4, 0, -86, 46);
    rg.addColorStop(0, 'rgba(255,215,130,0.8)'); rg.addColorStop(0.55, 'rgba(255,170,70,0.28)'); rg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = rg; ctx.fillRect(-42, -132, 84, 92);
    poly([[0, -104], [13, -86], [0, -66], [-13, -86]], '#ffcf6a', null);
    poly([[0, -96], [6, -86], [0, -76], [-6, -86]], '#fff8d0', null);
    const beam2 = ctx.createLinearGradient(0, -136, 0, -220);
    beam2.addColorStop(0, 'rgba(255,220,140,0.28)'); beam2.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = beam2; ctx.beginPath(); ctx.moveTo(-20, -136); ctx.lineTo(-8, -220); ctx.lineTo(8, -220); ctx.lineTo(20, -136); ctx.closePath(); ctx.fill();
    for (let k = 0; k < 3; k++) { const yy = -140 - ((t * 24 + k * 28) % 72); ctx.save(); ctx.globalAlpha = 0.6 * (1 - (-136 - yy) / 72); star4(-12 + k * 12, yy, 3 + (k % 2) * 1.5, t * 2 + k, '#fff6d0', null); ctx.restore(); }
    ctx.restore();
    ctx.restore();
  }

  function drawSchoolBuilding(o, t) {
    ctx.save(); ctx.translate(o.x, o.y);
    const w = o.w || 1400, h = o.h || 460;
    const bsh = ctx.createRadialGradient(0, 14, 20, 0, 14, w * 0.56);
    bsh.addColorStop(0, 'rgba(6,8,18,0.42)'); bsh.addColorStop(0.65, 'rgba(6,8,18,0.2)'); bsh.addColorStop(1, 'rgba(6,8,18,0)');
    ctx.fillStyle = bsh; ctx.beginPath(); ctx.ellipse(0, 14, w * 0.56, 50, 0, 0, Math.PI * 2); ctx.fill();
    // 건물 외벽 (v7: 그라데이션 + 석재 패널 + 음영)
    rr(-w / 2, -h, w, h + 10, 16); fillStroke(linGrad(0, -h, 0, 10, [[0, '#f6eedc'], [0.55, '#e4d6bc'], [1, '#c4b292']]), OUT, 6);
    ctx.save(); ctx.globalAlpha = 0.28; ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2;
    for (let c = 0; c <= 9; c++) { const px = -w / 2 + 30 + c * ((w - 60) / 9); ctx.beginPath(); ctx.moveTo(px, -h + 20); ctx.lineTo(px, -6); ctx.stroke(); }
    ctx.restore();
    // 계단식 지붕 + 기와 라인
    poly([[-w / 2 - 40, -h], [-w / 2 + 60, -h - 90], [w / 2 - 60, -h - 90], [w / 2 + 40, -h]], linGrad(0, -h - 90, 0, -h, [[0, '#5c7cb8'], [0.55, '#3f5a8a'], [1, '#253a62']]), OUT, 6);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2.2;
    for (let k = 1; k <= 3; k++) { const yy = -h - k * 22; ctx.beginPath(); ctx.moveTo(-w / 2 + 40 + k * 14, yy); ctx.lineTo(w / 2 - 40 - k * 14, yy); ctx.stroke(); }
    ctx.restore();
    rr(-w / 2 - 30, -h - 6, w + 60, 26, 8); fillStroke(linGrad(0, -h - 6, 0, -h + 20, [[0, '#48639c'], [1, '#22335c']]), OUT, 5);
    rr(-200, -h - 76, 400, 48, 10); fillStroke(linGrad(0, -h - 76, 0, -h - 28, [[0, '#2c4372'], [1, '#162444']]), OUT, 4);
    txt('김해구산중학교', 0, -h - 51, 30, '#ffe066', OUT, 'center', 5);
    // 좌우 기둥 + 현수막
    for (let side = -1; side <= 1; side += 2) {
      const px = side * (w / 2 - 24);
      rr(px - 14, -h + 12, 28, h - 4, 6); fillStroke(linGrad(px - 14, 0, px + 14, 0, [[0, '#f4ecda'], [0.5, '#c9b797'], [1, '#8f7e62']]), OUT, 4);
      rr(px - 28, -h + 105, 56, 112, 6); fillStroke(side < 0 ? '#3a58a0' : '#9a2a3a', OUT, 3.4);
      txt(side < 0 ? '용기' : '도전', px, -h + 161, 22, '#fff2c0', OUT, 'center', 4);
    }
    // 창문 (빛나는 유리 그라데이션 + 창살)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
      const wx = -w / 2 + 80 + c * ((w - 160) / 9), wy = -h + 60 + r * 110;
      const lit = (r === 2 && (c === 4 || c === 3 || c === 5)) || (r === 0 && c % 3 === 1);
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + 70);
      if (lit) { wg.addColorStop(0, '#fff2b0'); wg.addColorStop(0.55, '#ffc65a'); wg.addColorStop(1, '#e88a24'); }
      else { wg.addColorStop(0, '#8fb4e4'); wg.addColorStop(0.55, '#4a6a9a'); wg.addColorStop(1, '#2a4068'); }
      rr(wx, wy, 78, 70, 6); fillStroke(wg, OUT, 3.2);
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(wx + 6, wy + 6); ctx.lineTo(wx + 32, wy + 6); ctx.lineTo(wx + 16, wy + 64); ctx.lineTo(wx + 6, wy + 64); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(wx + 39, wy); ctx.lineTo(wx + 39, wy + 70); ctx.moveTo(wx, wy + 35); ctx.lineTo(wx + 78, wy + 35); ctx.stroke();
    }
    // 중앙 현관 + 계단
    rr(-80, -110, 160, 116, 8); fillStroke(linGrad(0, -110, 0, 6, [[0, '#6e4a34'], [1, '#3a2418']]), OUT, 4.5);
    rr(-66, -98, 60, 102, 4); fillStroke('#ffb84a', OUT, 3); rr(6, -98, 60, 102, 4); fillStroke('#ffb84a', OUT, 3);
    rr(-120, -132, 240, 26, 6); fillStroke(linGrad(0, -132, 0, -106, [[0, '#a8845c'], [1, '#6a4c2e']]), OUT, 3.5);
    rr(-150, 4, 300, 16, 5); fillStroke('#b9a88c', OUT, 3); rr(-170, 16, 340, 14, 5); fillStroke('#9c8b70', OUT, 3);
    txt('교무실', -110, -h + 48, 20, '#fff', OUT, 'center', 4);
    if (fxLevel > 0.05) { ctx.save(); ctx.globalAlpha = 0.25 + Math.sin(t * 2) * 0.1; const g = ctx.createRadialGradient(0, -h / 2, 30, 0, -h / 2, w * 0.55); g.addColorStop(0, 'rgba(255,40,60,0.8)'); g.addColorStop(1, 'rgba(255,40,60,0)'); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h - 80, w, h + 90); ctx.restore(); }
    ctx.restore();
  }
  function drawDesk(o) {
    ctx.save(); ctx.translate(o.x, o.y);
    const dsh = ctx.createRadialGradient(0, 4, 4, 0, 4, 58); dsh.addColorStop(0, 'rgba(6,8,18,0.36)'); dsh.addColorStop(1, 'rgba(6,8,18,0)');
    ctx.fillStyle = dsh; ctx.beginPath(); ctx.ellipse(0, 4, 58, 17, 0, 0, Math.PI * 2); ctx.fill();
    rr(-50, -46, 100, 14, 5); fillStroke(linGrad(0, -46, 0, -32, [[0, '#f0c67a'], [0.5, '#d9a45b'], [1, '#a8753a']]), OUT, 3.5);
    rr(-44, -32, 88, 16, 4); fillStroke(linGrad(0, -32, 0, -16, [[0, '#a87542'], [1, '#6e4524']]), OUT, 3.2);
    ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(-36, -40 + k * 5); ctx.lineTo(34, -40 + k * 5); ctx.stroke(); }
    ctx.restore();
    rr(-40, -16, 9, 20, 3); fillStroke('#6e4a2a', OUT, 2.6); rr(31, -16, 9, 20, 3); fillStroke('#6e4a2a', OUT, 2.6);
    rr(-16, -58, 32, 14, 3); fillStroke(linGrad(0, -58, 0, -44, [[0, '#ffffff'], [1, '#d8cfb8']]), OUT, 2.4);
    ctx.restore();
  }

  /* ------------------------------------------------------------ portals */
  function drawPortal(p, t, active) {
    ctx.save(); ctx.translate(p.x, p.y);
    const pulse = 1 + Math.sin(t * 3) * 0.06;
    // shadow pad + v7 룬 마법진
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 25, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(16,12,32,0.38)'; ctx.fill();
    if (fxLevel > 0.05) spellCircle(0, 2, 56, shade(p.color, 0.25), t * 0.9, 0.8, { squash: 0.44, ticks: 12, sides: 4 });
    // glow
    const g = ctx.createRadialGradient(0, -20, 4, 0, -20, 86 * pulse);
    g.addColorStop(0, rgbaOf(p.color, 0.82)); g.addColorStop(0.5, rgbaOf(p.color, 0.36)); g.addColorStop(1, rgbaOf(p.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, -26, 68 * pulse, 90 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    // v7: 상승하는 빛기둥 + 룬 링 + 반짝임
    const beam = ctx.createLinearGradient(0, -30, 0, -220);
    beam.addColorStop(0, rgbaOf(p.color, 0.62)); beam.addColorStop(0.6, rgbaOf(p.color, 0.2)); beam.addColorStop(1, rgbaOf(p.color, 0));
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(-32, -26); ctx.lineTo(-14, -220); ctx.lineTo(14, -220); ctx.lineTo(32, -26); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.strokeStyle = rgbaOf(p.color, 0.9); ctx.lineWidth = 3.6;
    if (fxLevel > 0.05) { ctx.shadowColor = p.color; ctx.shadowBlur = 14; }
    ctx.beginPath(); ctx.ellipse(0, 0, 48, 21, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgbaOf(p.color, 0.48); ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.ellipse(0, 0, 62, 27, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 7; i++) { const a = t * 1.6 + i * 0.9; star4(Math.cos(a) * 46, -26 + Math.sin(a) * 17 - ((t * 30 + i * 17) % 84), 4.2, t * 3 + i, shade(p.color, 0.55), null); }
    ctx.restore();
    // swirl
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(0, -26);
      ctx.rotate(t * (1.3 + i * 0.35) * (i % 2 ? -1 : 1));
      ctx.beginPath(); ctx.ellipse(0, 0, 34 - i * 8, 48 - i * 10, 0.5, 0, Math.PI * 1.35);
      ctx.strokeStyle = i === 0 ? '#ffffff' : shade(p.color, 0.45); ctx.lineWidth = 6 - i; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    }
    circ(0, -26, 16, shade(p.color, 0.6), OUT, 3); circ(0, -26, 8, '#ffffff');
    // label (v7: 금테 두른 입체 패널)
    const ly = p.labelBelow ? 34 : -150;
    rr(-72, ly, 144, 42, 12); fillStroke(linGrad(0, ly, 0, ly + 42, [[0, 'rgba(56,44,104,0.95)'], [1, 'rgba(18,14,40,0.96)']]), '#ffcf3f', 3);
    ctx.save(); ctx.globalAlpha = 0.3; rr(-66, ly + 3, 132, 10, 6); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    txt(p.label, 0, ly + 16, 20, '#fff6d8', OUT, 'center', 4);
    txt(p.sub, 0, ly + 32, 13, shade(p.color, 0.35), null);
    ctx.restore();
    if (active) {
      ctx.save();
      ctx.globalAlpha = 0.7 + Math.sin(t * 8) * 0.25;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 58, 28, 0, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
    }
  }

  /* --------------------------------------------------------------- NPCs */
  function drawNPC(n, t, marker) {
    const bob = Math.sin(t * 2.3 + n.x) * 1.5;
    ctx.save();
    ctx.translate(n.x, n.y);
    // shadow (v7: 다층 그림자)
    const nsh = ctx.createRadialGradient(0, 4, 2, 0, 4, 38); nsh.addColorStop(0, 'rgba(6,10,16,0.42)'); nsh.addColorStop(1, 'rgba(6,10,16,0)');
    ctx.fillStyle = nsh; ctx.beginPath(); ctx.ellipse(0, 4, 38, 13, 0, 0, Math.PI * 2); ctx.fill();

    if (n.kind === 'shop') {
      // stall: awning & counter
      const col = n.stall;
      // poles
      rr(-70, -128, 8, 120, 3); fillStroke(linGrad(-70, 0, -62, 0, [[0, '#b07a44'], [1, '#6a4220']]), OUT, 3);
      rr(62, -128, 8, 120, 3); fillStroke(linGrad(62, 0, 70, 0, [[0, '#b07a44'], [1, '#6a4220']]), OUT, 3);
      // counter (v7: 나무결 + 금테)
      rr(-76, -42, 152, 48, 10); fillStroke(linGrad(0, -42, 0, 6, [[0, '#d99454'], [0.5, '#b07a45'], [1, '#7a4e28']]), OUT, 4);
      rr(-76, -42, 152, 14, 6); fillStroke(linGrad(0, -42, 0, -28, [[0, '#f2c080'], [1, '#cf9656']]), OUT, 3);
      ctx.save(); ctx.globalAlpha = 0.32; ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-66, -20 + k * 8); ctx.lineTo(66, -20 + k * 8); ctx.stroke(); }
      ctx.restore();
      // awning stripes (v7: 그라데이션 + 하이라이트 + 행잉 랜턴)
      for (let i = 0; i < 7; i++) {
        const x0 = -84 + i * 24;
        rr(x0, -170, 24, 40, 6);
        fillStroke(i % 2 ? linGrad(0, -170, 0, -130, [[0, '#ffffff'], [1, '#f0dcc8']]) : linGrad(0, -170, 0, -130, [[0, shade(col, 0.35)], [1, shade(col, -0.15)]]), OUT, 3);
      }
      // scallops
      for (let i = 0; i < 7; i++) {
        const x0 = -84 + i * 24 + 12;
        ctx.beginPath(); ctx.arc(x0, -130, 12, 0, Math.PI);
        fillStroke(i % 2 ? '#fff7ea' : col, OUT, 3);
      }
      // hanging lanterns
      for (let side = -1; side <= 1; side += 2) {
        const lx = side * 84, ly = -136 + Math.sin(t * 3 + side) * 2;
        ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 4 + side) * 0.15; const lg = ctx.createRadialGradient(lx, ly + 12, 2, lx, ly + 12, 22); lg.addColorStop(0, 'rgba(255,200,100,0.8)'); lg.addColorStop(1, 'rgba(255,160,60,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly + 12, 22, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        circ(lx, ly + 12, 8, '#ffb347', OUT, 2.4); circ(lx - 2, ly + 10, 2.2, '#fff6c2');
      }
      // goods on counter
      if (n.id === 'acc') { circ(-38, -50, 11, linGrad(-45, -60, -30, -40, [[0, '#fff3a0'], [1, '#e8a020']]), OUT, 3); circ(-38, -50, 5, '#fffbe0'); circ(-10, -46, 8, '#4fd68a', OUT, 3); circ(18, -50, 10, '#b06bff', OUT, 3); circ(18, -50, 4, '#fff'); }
      else if (n.id === 'pot') { potBottle(-44, -52, '#ff5c6c', 1.0); potBottle(-14, -52, '#3f9bff', 0.9); potBottle(16, -52, '#46d5ff', 0.95); potBottle(42, -52, '#ff9a3d', 0.8); }
      else if (n.id === 'pet') { eggShape(-40, -52, 1.0, '#8fd0ff'); eggShape(-8, -52, 0.9, '#c9a2ff'); eggShape(26, -52, 1.05, '#ffd36b'); }
    } else if (n.kind === 'quest') {
      // banner pole
      rr(60, -170, 7, 170, 3); fillStroke('#8a5a34', OUT, 3);
      poly([[67, -168], [128, -156], [67, -132]], linGrad(67, -168, 128, -132, [[0, shade(n.color, 0.3)], [1, shade(n.color, -0.2)]]), OUT, 3.5);
      star4(86, -151, 8, 0, '#fff', OUT);
    } else if (n.kind === 'guide') {
      // little wooden sign
      rr(-40, -84, 80, 30, 6); fillStroke(linGrad(0, -84, 0, -54, [[0, '#e8b878'], [1, '#b07a45']]), OUT, 3);
      txt('길잡이', 0, -69, 17, '#4a2e12', null);
      rr(-4, -54, 8, 54, 3); fillStroke('#8a5a34', OUT, 3);
    }

    // NPC chibi (standing behind counter / in front)
    const cy = n.kind === 'shop' ? -124 : -8;
    ctx.save();
    ctx.translate(0, cy - bob);
    // simple npc body (gradient + rim light)
    rr(-22, -52, 44, 56, 14); fillStroke(linGrad(0, -52, 0, 4, [[0, shade(n.robe, 0.32)], [0.55, n.robe], [1, shade(n.robe, -0.3)]]), OUT, 4);
    rr(-24, -26, 48, 8, 3); fillStroke(shade(n.robe, -0.35), OUT, 2.5);
    circ(0, -76, 26, '#ffe2c4', OUT, 4);
    // hair
    ctx.beginPath(); ctx.arc(0, -76, 26, Math.PI * 1.0, Math.PI * 2.0); ctx.lineTo(22, -74);
    ctx.quadraticCurveTo(8, -86, 0, -80); ctx.quadraticCurveTo(-10, -86, -22, -74); ctx.closePath();
    fillStroke(linGrad(0, -102, 0, -72, [[0, shade(n.hair, 0.3)], [0.55, n.hair], [1, shade(n.hair, -0.25)]]), OUT, 3.5);
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -76, 18, Math.PI * 1.14, Math.PI * 1.54); ctx.stroke(); ctx.restore();
    // bun for some
    if (n.id === 'guide') circ(0, -104, 10, n.hair, OUT, 3);
    // eyes & smile (v7: 반짝이는 눈동자)
    ctx.save(); ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.ellipse(-9, -76, 4, 5.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#2a1a2e'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -76, 4, 5.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#2a1a2e'; ctx.fill();
    ctx.restore();
    circ(-10, -78, 1.6, '#fff'); circ(8, -78, 1.6, '#fff');
    ctx.beginPath(); ctx.arc(0, -66, 6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.strokeStyle = '#8a3a3a'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.globalAlpha = 0.5; circ(-16, -68, 4, '#ff9aa8'); circ(16, -68, 4, '#ff9aa8'); ctx.globalAlpha = 1;
    // glasses for potion seller
    if (n.id === 'pot') { ctx.beginPath(); ctx.arc(-9, -76, 7, 0, Math.PI * 2); ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.stroke(); ctx.beginPath(); ctx.arc(9, -76, 7, 0, Math.PI * 2); ctx.stroke(); }
    // hat for quest guide
    if (n.id === 'quest') {
      rr(-26, -102, 52, 12, 5); fillStroke(n.color, OUT, 3);
      rr(-18, -118, 36, 22, 6); fillStroke(shade(n.color, 0.15), OUT, 3);
    }
    ctx.restore();

    // labels
    const labelY = n.kind === 'shop' ? -196 : (n.kind === 'guide' ? -140 : -170);
    // role badge
    const rw = Math.max(70, n.role.length * 15 + 22);
    rr(-rw / 2, labelY - 14, rw, 26, 13); fillStroke(n.color, OUT, 3);
    txt(n.role, 0, labelY - 1, 15, '#fff', OUT, 'center', 3);
    txt(n.name, 0, labelY - 32, 20, '#fff', OUT, 'center', 5);

    // quest marker
    if (marker) {
      const my = labelY - 68 + Math.sin(t * 5) * 5;
      circ(0, my, 17, marker === '!' ? '#ffd24a' : '#5fe08a', OUT, 4);
      txt(marker, 0, my + 1, 26, marker === '!' ? '#7a3a00' : '#0f4a22', null);
    }
    ctx.restore();
  }

  function potBottle(x, y, col, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    rr(-7, -16, 14, 22, 5); fillStroke(col, OUT, 2.5);
    rr(-3.5, -24, 7, 9, 2); fillStroke('#e8d8b8', OUT, 2.2);
    rr(-5, -11, 4, 9, 2); fillStroke('rgba(255,255,255,0.7)', null);
    ctx.restore();
  }
  function eggShape(x, y, sc, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2); fillStroke(col, OUT, 2.5);
    circ(-3, -4, 2.5, 'rgba(255,255,255,0.8)');
    circ(3, 3, 2.2, 'rgba(255,255,255,0.5)');
    ctx.restore();
  }

  /* ------------------------------------------------------------- dummy */
  function drawDummy(d, t) {
    ctx.save(); ctx.translate(d.x, d.y);
    if (d.wobble > 0) ctx.rotate(Math.sin(d.wobble * 42) * 0.09 * d.wobble);
    const pop = d.pop > 0 ? 1 + Math.sin(d.pop * 10) * 0.04 : 1;
    ctx.scale(pop, pop);
    ctx.beginPath(); ctx.ellipse(0, 4, 44, 14, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.3)'; ctx.fill();
    const dsh2 = ctx.createRadialGradient(0, 4, 4, 0, 4, 46); dsh2.addColorStop(0, 'rgba(6,12,8,0.4)'); dsh2.addColorStop(1, 'rgba(6,12,8,0)');
    ctx.fillStyle = dsh2; ctx.beginPath(); ctx.ellipse(0, 4, 46, 14, 0, 0, Math.PI * 2); ctx.fill();
    // post
    rr(-7, -58, 14, 62, 4); fillStroke(linGrad(-7, 0, 7, 0, [[0, '#b07a44'], [1, '#5a3a20']]), OUT, 4);
    // base
    rr(-30, -8, 60, 12, 6); fillStroke(linGrad(0, -8, 0, 4, [[0, '#c98b4f'], [1, '#7a4e28']]), OUT, 3.5);
    // crossbar arms
    rr(-62, -88, 124, 13, 6); fillStroke(linGrad(0, -88, 0, -75, [[0, '#e8b070'], [1, '#a06c40']]), OUT, 4);
    // straw hands
    poly([[-80, -92], [-62, -92], [-68, -76]], '#ffe066', OUT, 3);
    poly([[80, -92], [62, -92], [68, -76]], '#ffe066', OUT, 3);
    // body box (v7: 원단 그라데이션 + 하이라이트)
    rr(-30, -112, 60, 62, 8); fillStroke(linGrad(0, -112, 0, -50, [[0, '#c9566c'], [0.55, '#a63a4e'], [1, '#6e2034']]), OUT, 4.5);
    ctx.save(); ctx.globalAlpha = 0.25; rr(-24, -108, 10, 42, 4); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    rr(-30, -112, 60, 14, 6); fillStroke('#c24a60', OUT, 3);
    // stitches
    ctx.strokeStyle = '#ffd0d8'; ctx.lineWidth = 2.6; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(-22, -94); ctx.lineTo(22, -94); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(-22, -62); ctx.lineTo(22, -62); ctx.stroke();
    // straw tuft
    poly([[-16, -112], [-8, -128], [0, -114], [8, -128], [16, -112]], '#ffe066', OUT, 3);
    // head
    circ(0, -136, 26, '#ffe2c4', OUT, 4);
    // hat
    ell(0, -154, 40, 10, '#f2b93c', OUT, 4);
    rr(-22, -182, 44, 28, 9); fillStroke('#ffd24a', OUT, 4);
    rr(-22, -160, 44, 7, 3); fillStroke('#e8452a', OUT, 2.5);
    // face
    circ(-9, -134, 3.4, '#2a1a2e'); circ(9, -134, 3.4, '#2a1a2e');
    ctx.beginPath(); ctx.arc(0, -128, 7, 0.1 * Math.PI, 0.9 * Math.PI); ctx.strokeStyle = '#8a3a3a'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.globalAlpha = 0.5; circ(-16, -126, 4, '#ff9aa8'); circ(16, -126, 4, '#ff9aa8'); ctx.globalAlpha = 1;
    // flash
    if (d.flash > 0) {
      ctx.globalAlpha = Math.min(0.7, d.flash * 2.2);
      circ(0, -106, 58, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // label
    txt('허수아비', d.x, d.y - 206, 22, '#fff', OUT, 'center', 6);
    if (d.hp < d.maxHp) {
      const w = 86, p = Math.max(0, d.hp / d.maxHp);
      rr(d.x - w / 2, d.y - 192, w, 9, 4.5); fillStroke('rgba(20,15,30,0.8)', OUT, 2);
      rr(d.x - w / 2 + 1.5, d.y - 190.5, (w - 3) * p, 6, 3); fillStroke(p > 0.35 ? '#ffd24a' : '#ff5c5c', null);
    }
  }

  /* ----------------------------------------------------------- monsters */
  /* 고화질 보스 일러스트 렌더 + 보스 모션:
     평상시 = 조용한 숨쉬기 / 예고(windup) = 들썩이며 기 모으기 / 돌진(charge) = 몸을 앞으로 기울이고 확대
     / 공격 직후(recover) = 순간 확대 펄스 + 번쩍임 + 오라 확장 */
  function drawBossSprite(m, t, kind) {
    const img = bossImg[kind];
    if (!img || !bossReady[kind]) return false;
    const H = kind === 'suroKing' ? 120 : 106;
    const W = H * (img.naturalWidth / img.naturalHeight);
    const uid = m.uid || 0;
    const st = m.stateT || 0, wd = m.windupDur || 0.5;
    const state = m.state;
    let sx = 1, sy = 1 + Math.sin(t * 1.7 + uid) * 0.016, ty = -Math.abs(Math.sin(t * 1.7 + uid)) * 1.5, rot = 0;
    let glow = null, glowA = 0, extra = 0;
    if (state === 'windup') {
      const p = clamp(st / wd, 0, 1.15);
      const gather = Math.min(1, p);
      ty -= Math.sin(gather * Math.PI) * 7 + Math.abs(Math.sin(t * 30)) * 2.2 * gather;
      sx = 1 + 0.05 * gather + Math.sin(t * 32) * 0.012 * gather;
      sy = 1 + 0.04 * gather;
      rot = -0.035 * gather;
      glow = kind === 'suroKing' ? '125,242,208' : '255,80,80'; glowA = 0.35 + 0.4 * gather;
      extra = gather;
    } else if (state === 'charge') {
      const cp = clamp(st / (m.chargeDur || 0.42), 0, 1);
      rot = -0.16; sx = 1.14 - cp * 0.08; sy = 0.92;
      glow = kind === 'suroKing' ? '125,242,208' : '255,70,90'; glowA = 0.55;
    } else if (state === 'recover') {
      const rp = clamp(st / 0.5, 0, 1);
      const pulse = Math.max(0, 1 - rp);
      sx = 1 + pulse * 0.08; sy = 1 + pulse * 0.08;
      glow = kind === 'suroKing' ? '125,242,208' : '255,70,90'; glowA = 0.28 + pulse * 0.45;
      extra = pulse;
    }
    if ((m.phase || 1) >= 4) { glow = '255,90,60'; glowA = Math.max(glowA, 0.4); }
    if (glow && fxLevel > 0.02) {
      const ga = glowA * fxLevel;
      ctx.save();
      const rad = H * (0.72 + extra * 0.35);
      const g = ctx.createRadialGradient(0, -H * 0.5, H * 0.1, 0, -H * 0.5, rad);
      g.addColorStop(0, 'rgba(' + glow + ',' + (0.55 * ga).toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(' + glow + ',' + (0.25 * ga).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + glow + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -H * 0.45, rad, rad * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(' + glow + ',' + (0.75 * ga).toFixed(3) + ')'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, -H * 0.48, rad * 0.82, rad * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
      if (state === 'windup' || state === 'recover') {
        for (let i = 0; i < 6; i++) {
          const a = t * 3.2 + i * 1.05;
          const rr2 = state === 'windup' ? rad * (1.05 - ((extra * 0.7 + i * 0.05) % 0.75)) : rad * (0.55 + (extra ? (1 - extra) : 0) * 0.5);
          const fx = Math.cos(a) * rr2, fy = -H * 0.5 + Math.sin(a) * rr2 * 0.85;
          ctx.save(); ctx.globalAlpha = state === 'windup' ? 0.85 : 0.5 * extra;
          star4(fx, fy, 4 + (i % 2) * 2, a, kind === 'suroKing' ? '#b8fff0' : '#ffb090', null);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, ty);
    if (rot) ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -W / 2, -H, W, H);
    if (m.hitFlash > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.75, m.hitFlash * 3);
      ctx.drawImage(img, -W / 2, -H, W, H); ctx.restore();
    }
    ctx.restore();
    return true;
  }

  const EYE_GLOW_PTS = {
    mole: [[4, -36]], boar: [[30, -38]], toad: [[-20, -45], [20, -45]], cat: [[16, -45], [28, -45]],
    statue: [[-9, -82], [9, -82]], reed: [[-5, -102], [5, -102]], bull: [[-11, -98], [11, -98]],
    wraith: [[-10, -72], [10, -72]], smith: [[-10, -72], [10, -72]],
  };
  function drawMonster(m, t) {
    const def = m.def;
    ctx.save();
    ctx.translate(m.x, m.y);
    // spawn / death scale
    let sc = def.scale || 1;
    if (m.spawnT > 0) sc *= clamp(1 - m.spawnT / 0.35, 0.05, 1);
    if (m.deadT > 0) sc *= clamp(m.deadT / 0.5, 0.05, 1);
    const bob = Math.sin(t * 3 + (m.uid || 0)) * 2;
    if (m.state === 'windup') sc *= 1 + Math.sin(m.stateT * 22) * 0.03;

    // v7: 다층 접지 그림자 + 엘리트/보스 룬 오라 + 보스급 고에너지 글로우
    if (m.deadT <= 0) {
      const shg = ctx.createRadialGradient(0, 3, 2, 0, 3, 46 * sc);
      shg.addColorStop(0, 'rgba(6,9,20,0.46)'); shg.addColorStop(0.6, 'rgba(6,9,20,0.2)'); shg.addColorStop(1, 'rgba(6,9,20,0)');
      ctx.fillStyle = shg; ctx.beginPath(); ctx.ellipse(0, 4, 46 * sc, 16 * sc, 0, 0, Math.PI * 2); ctx.fill();
      if (def.tier !== 'normal') {
        const boss = def.tier === 'boss';
        const ac = boss ? 'rgba(255,60,90,0.5)' : 'rgba(255,170,60,0.45)';
        const g = ctx.createRadialGradient(0, -20, 6, 0, -20, (boss ? 110 : 82) * sc);
        g.addColorStop(0, ac); g.addColorStop(0.55, boss ? 'rgba(255,60,90,0.2)' : 'rgba(255,170,60,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, -18, (boss ? 96 : 74) * sc, (boss ? 64 : 44) * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        if (fxLevel > 0.05) spellCircle(0, 2, (boss ? 66 : 46) * sc, boss ? '#ff5c7a' : '#ffb347', t * (boss ? 1.2 : 1.6), 0.58, { squash: 0.36, ticks: boss ? 16 : 10, sides: boss ? 6 : 4 });
        for (let k = 0; k < (boss ? 5 : 3); k++) {
          const a = t * 1.4 + k * 1.7, rr2 = (boss ? 62 : 42) * sc;
          ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 4 + k) * 0.3;
          star4(Math.cos(a) * rr2, -18 + Math.sin(a * 1.3) * 20, (boss ? 5 : 3.5) * sc, t * 2 + k, boss ? '#ff8fa8' : '#ffd88a', null); ctx.restore();
        }
      }
    }
    ctx.scale(sc * (m.facing < 0 ? -1 : 1), sc);

    const kind = def.kind;
    const body = def.body, accent = def.accent;

    const drewBossSprite = (kind === 'suroKing' || kind === 'gosanLord') && drawBossSprite(m, t, kind);
    if (drewBossSprite) { /* 고화질 보스 일러스트 렌더 완료 */
    } else if (kind === 'mole') {
      ell(0, -22 + bob, 34, 28, linGrad(0, -50, 0, 6, [[0, shade(body, 0.3)], [0.55, body], [1, shade(body, -0.25)]]), OUT, 4);
      ell(-8, -36 + bob, 14, 8, 'rgba(255,255,255,0.22)');
      ell(0, -14 + bob, 22, 16, shade(body, 0.2), null);
      // dirt mound
      ell(0, 0, 36, 9, linGrad(0, -8, 0, 9, [[0, '#8a6238'], [1, '#5a3c20']]), OUT, 3);
      // nose & eyes
      circ(26, -24 + bob, 8, accent, OUT, 3); circ(24, -26 + bob, 2.5, 'rgba(255,255,255,0.7)');
      circ(14, -34 + bob, 4, '#2a1a10'); circ(-6, -34 + bob, 4, '#2a1a10');
      circ(15, -36 + bob, 1.5, '#fff');
      // claws
      poly([[8, 0], [22, -4], [26, 4]], '#ffe8c8', OUT, 2.5);
      poly([[-10, 0], [4, -4], [10, 4]], '#ffe8c8', OUT, 2.5);
      // tail
      ell(-34, -16, 10, 5, body, OUT, 3);
    } else if (kind === 'boar') {
      ell(0, -26 + bob, 42, 30, linGrad(0, -56, 0, 4, [[0, shade(body, 0.32)], [0.5, body], [1, shade(body, -0.3)]]), OUT, 4);
      ell(-10, -42 + bob, 16, 8, 'rgba(255,255,255,0.2)');
      // legs
      rr(-28, -10, 12, 16, 5); fillStroke(shade(body, -0.2), OUT, 3);
      rr(16, -10, 12, 16, 5); fillStroke(shade(body, -0.2), OUT, 3);
      // head
      ell(30, -28 + bob, 24, 22, shade(body, 0.1), OUT, 4);
      ell(48, -22 + bob, 12, 10, accent, OUT, 3);
      circ(44, -22 + bob, 2.5, '#3a2414'); circ(52, -22 + bob, 2.5, '#3a2414');
      poly([[38, -12 + bob], [46, -12 + bob], [42, -24 + bob]], '#fffbe8', OUT, 2.5);
      circ(30, -36 + bob, 4, accent, OUT, 1.5); circ(30, -36 + bob, 2, '#1a0a0a');
      // mane
      poly([[-6, -54 + bob], [4, -68 + bob], [12, -52 + bob], [22, -64 + bob], [26, -48 + bob]], shade(body, -0.25), OUT, 3);
      // tail
      ctx.beginPath(); ctx.arc(-44, -32 + bob, 10, 0.5, 5.2); ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = body; ctx.lineWidth = 3; ctx.stroke();
    } else if (kind === 'toad') {
      ell(0, -20 + bob, 40, 26, linGrad(0, -46, 0, 6, [[0, shade(body, 0.32)], [0.5, body], [1, shade(body, -0.3)]]), OUT, 4);
      ell(-10, -32 + bob, 16, 7, 'rgba(255,255,255,0.22)');
      ell(0, -12 + bob, 26, 13, accent, null);
      circ(-20, -44 + bob, 12, body, OUT, 3.5); circ(20, -44 + bob, 12, body, OUT, 3.5);
      circ(-20, -45 + bob, 6, '#fff', OUT, 2.5); circ(20, -45 + bob, 6, '#fff', OUT, 2.5);
      circ(-19, -45 + bob, 3, '#1f3a12'); circ(21, -45 + bob, 3, '#1f3a12');
      ctx.beginPath(); ctx.arc(0, -24 + bob, 16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; ctx.stroke();
      // spots
      circ(-16, -22 + bob, 4, shade(body, -0.25)); circ(14, -18 + bob, 5, shade(body, -0.25)); circ(-30, -18 + bob, 3, shade(body, -0.25));
      ell(-30, -2, 14, 6, shade(body, -0.15), OUT, 3); ell(30, -2, 14, 6, shade(body, -0.15), OUT, 3);
    } else if (kind === 'cat') {
      ell(0, -22 + bob, 28, 22, linGrad(0, -44, 0, 0, [[0, shade(body, 0.3)], [0.55, body], [1, shade(body, -0.28)]]), OUT, 4);
      ell(-8, -32 + bob, 10, 5, 'rgba(255,255,255,0.2)');
      // whiskers
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(14, -38 + bob); ctx.lineTo(0, -42 + bob); ctx.moveTo(14, -34 + bob); ctx.lineTo(-2, -32 + bob); ctx.stroke();
      circ(20, -44 + bob, 19, body, OUT, 4);
      poly([[8, -58 + bob], [12, -76 + bob], [22, -60 + bob]], body, OUT, 3.5);
      poly([[24, -60 + bob], [34, -76 + bob], [38, -56 + bob]], body, OUT, 3.5);
      // bandit mask
      rr(8, -50 + bob, 32, 10, 5); fillStroke('#2e2440', OUT, 2.5);
      circ(16, -45 + bob, 3, '#52ff8a'); circ(28, -45 + bob, 3, '#52ff8a');
      // tail
      ctx.beginPath(); ctx.moveTo(-26, -26 + bob); ctx.quadraticCurveTo(-52, -40 + bob, -40, -62 + bob);
      ctx.strokeStyle = OUT; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = 4.5; ctx.stroke();
      // sack
      circ(-22, -14 + bob, 11, '#e8d8b0', OUT, 3); txt('$', -22, -13 + bob, 13, '#8a5a1a', null);
    } else if (kind === 'statue') {
      // stone guardian with wings
      poly([[-26, -50 + bob], [-64, -92 + bob], [-44, -44 + bob], [-20, -30 + bob]], accent, OUT, 4);
      poly([[26, -50 + bob], [64, -92 + bob], [44, -44 + bob], [20, -30 + bob]], accent, OUT, 4);
      rr(-34, -74 + bob, 68, 70, 12); fillStroke(body, OUT, 4.5);
      circ(0, -84 + bob, 28, shade(body, 0.12), OUT, 4.5);
      // brow
      rr(-20, -98 + bob, 40, 9, 4); fillStroke(shade(body, -0.25), OUT, 2.5);
      rr(-14, -86 + bob, 10, 7, 2); fillStroke(def.eye, OUT, 2); rr(4, -86 + bob, 10, 7, 2); fillStroke(def.eye, OUT, 2);
      rr(-8, -64 + bob, 16, 6, 2); fillStroke(shade(body, -0.3), OUT, 2);
      // cracks
      ctx.beginPath(); ctx.moveTo(-18, -60 + bob); ctx.lineTo(-10, -48 + bob); ctx.lineTo(-16, -36 + bob); ctx.lineTo(-6, -24 + bob);
      ctx.strokeStyle = shade(body, -0.35); ctx.lineWidth = 2.5; ctx.stroke();
      rr(-30, -12, 22, 14, 5); fillStroke(shade(body, -0.15), OUT, 3); rr(8, -12, 22, 14, 5); fillStroke(shade(body, -0.15), OUT, 3);
    } else if (kind === 'reed') {
      // stalk body
      rr(-12, -88 + bob, 24, 90, 12); fillStroke(body, OUT, 4);
      // cattail head
      ell(0, -102 + bob, 13, 24, '#7a4a2a', OUT, 4);
      rr(-3, -130 + bob, 6, 14, 3); fillStroke('#7a4a2a', OUT, 2.5);
      circ(-5, -102 + bob, 3.5, def.eye); circ(5, -102 + bob, 3.5, def.eye);
      // leaves arms
      ctx.beginPath(); ctx.moveTo(-10, -60 + bob); ctx.quadraticCurveTo(-54, -78 + bob, -60, -40 + bob);
      ctx.quadraticCurveTo(-40, -52 + bob, -10, -46 + bob); ctx.closePath(); fillStroke(shade(body, 0.15), OUT, 3.5);
      ctx.beginPath(); ctx.moveTo(10, -60 + bob); ctx.quadraticCurveTo(54, -78 + bob, 60, -40 + bob);
      ctx.quadraticCurveTo(40, -52 + bob, 10, -46 + bob); ctx.closePath(); fillStroke(shade(body, 0.15), OUT, 3.5);
      ctx.beginPath(); ctx.moveTo(-8, -20 + bob); ctx.quadraticCurveTo(-30, -10 + bob, -40, 2); ctx.quadraticCurveTo(-20, 2, -4, -6); ctx.closePath(); fillStroke(shade(body, -0.15), OUT, 3);
      ctx.beginPath(); ctx.moveTo(8, -20 + bob); ctx.quadraticCurveTo(30, -10 + bob, 40, 2); ctx.quadraticCurveTo(20, 2, 4, -6); ctx.closePath(); fillStroke(shade(body, -0.15), OUT, 3);
    } else if (kind === 'bull') {
      // legs
      rr(-30, -26, 20, 28, 7); fillStroke(shade(body, -0.2), OUT, 3.5); rr(10, -26, 20, 28, 7); fillStroke(shade(body, -0.2), OUT, 3.5);
      // torso
      ell(0, -52 + bob, 40, 38, linGrad(0, -90, 0, -14, [[0, shade(body, 0.38)], [0.5, body], [1, shade(body, -0.3)]]), OUT, 4.5);
      ell(-12, -70 + bob, 16, 9, 'rgba(255,255,255,0.22)');
      ell(0, -46 + bob, 24, 24, accent, null);
      // head
      circ(0, -92 + bob, 29, shade(body, 0.08), OUT, 4.5);
      poly([[-22, -108 + bob], [-46, -128 + bob], [-16, -118 + bob]], '#fff4dc', OUT, 3.5);
      poly([[22, -108 + bob], [46, -128 + bob], [16, -118 + bob]], '#fff4dc', OUT, 3.5);
      ell(0, -80 + bob, 16, 12, shade(body, 0.3), OUT, 3);
      circ(-7, -80 + bob, 3, '#3a1a10'); circ(7, -80 + bob, 3, '#3a1a10');
      circ(0, -68 + bob, 7, '#ffd24a', OUT, 2.5);
      circ(-11, -98 + bob, 5, def.eye, OUT, 2); circ(11, -98 + bob, 5, def.eye, OUT, 2);
      // fists
      circ(-46, -54 + bob, 15, shade(body, 0.1), OUT, 4); circ(46, -54 + bob, 15, shade(body, 0.1), OUT, 4);
    } else if (kind === 'treant') {
      // boss tree king
      rr(-40, -120, 80, 124, 18); fillStroke(body, OUT, 5);
      rr(-20, -96, 12, 60, 5); fillStroke(shade(body, 0.2), null);
      // face
      circ(-16, -92 + bob, 8, def.eye, OUT, 3); circ(18, -92 + bob, 8, def.eye, OUT, 3);
      ctx.beginPath(); ctx.moveTo(-24, -64 + bob); ctx.quadraticCurveTo(0, -44 + bob, 26, -64 + bob); ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.stroke();
      for (let i = -1; i <= 1; i++) poly([[i * 12 - 6, -62 + bob], [i * 12 + 6, -62 + bob], [i * 12, -52 + bob]], '#fff4dc', OUT, 2.5);
      // branch arms
      ctx.beginPath(); ctx.moveTo(-36, -84 + bob); ctx.lineTo(-86, -104 + bob); ctx.lineTo(-104, -76 + bob); ctx.lineTo(-96, -60 + bob);
      ctx.lineTo(-74, -84 + bob); ctx.lineTo(-36, -62 + bob); ctx.closePath(); fillStroke(body, OUT, 4.5);
      ctx.beginPath(); ctx.moveTo(36, -84 + bob); ctx.lineTo(86, -104 + bob); ctx.lineTo(104, -76 + bob); ctx.lineTo(96, -60 + bob);
      ctx.lineTo(74, -84 + bob); ctx.lineTo(36, -62 + bob); ctx.closePath(); fillStroke(body, OUT, 4.5);
      // canopy crown
      circ(-40, -132 + bob, 34, '#3c9a45', OUT, 5); circ(40, -132 + bob, 34, '#3c9a45', OUT, 5); circ(0, -152 + bob, 44, '#52b755', OUT, 5);
      circ(-14, -160 + bob, 16, '#7ad066'); circ(-46, -136 + bob, 4, '#ff6b6b', OUT, 2); circ(48, -140 + bob, 4, '#ffd24a', OUT, 2);
      // roots
      ell(-36, -4, 22, 10, shade(body, -0.2), OUT, 4); ell(36, -4, 22, 10, shade(body, -0.2), OUT, 4);
    } else if (kind === 'wraith' || kind === 'smith') {
      const ghost = kind === 'wraith';
      // floating cloak (v5: 그라데이션 + 발광 테두리)
      const fy = -46 + Math.sin(t * 2.5) * 5;
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(-44, fy + 30);
      ctx.quadraticCurveTo(-56, fy - 30, -30, fy - 50);
      ctx.quadraticCurveTo(0, fy - 76, 30, fy - 50);
      ctx.quadraticCurveTo(56, fy - 30, 44, fy + 30);
      ctx.quadraticCurveTo(26, fy + 16, 12, fy + 32);
      ctx.quadraticCurveTo(0, fy + 16, -12, fy + 32);
      ctx.quadraticCurveTo(-26, fy + 16, -44, fy + 30);
      ctx.closePath();
      fillStroke(linGrad(0, fy - 76, 0, fy + 34, [[0, shade(body, 0.28)], [0.55, body], [1, shade(body, -0.35)]]), OUT, 5);
      ctx.restore();
      // cloak highlight
      ctx.save(); ctx.globalAlpha = 0.22; ell(-18, fy - 42, 12, 16, '#fff'); ctx.restore();
      // hood opening
      ctx.beginPath(); ctx.ellipse(0, fy - 26, 26, 30, 0, 0, Math.PI * 2); fillStroke(ghost ? '#241c40' : '#1c2230', OUT, 4);
      circ(-10, fy - 26, 6.5, def.eye, OUT, 2); circ(10, fy - 26, 6.5, def.eye, OUT, 2);
      ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.15; circ(-10, fy - 26, 11, def.eye); circ(10, fy - 26, 11, def.eye); ctx.restore();
      // accent trim / arms
      if (ghost) {
        // fog wisps
        for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.35; ell(-44 + i * 44, fy + 26 + Math.sin(t * 3 + i) * 4, 22, 8, accent, null); ctx.globalAlpha = 1; }
        poly([[-30, fy - 96], [-46, fy - 122], [-18, fy - 108]], accent, OUT, 3.5);
        poly([[30, fy - 96], [46, fy - 122], [18, fy - 108]], accent, OUT, 3.5);
        circ(0, fy - 66, 8, accent, OUT, 3);
      } else {
        // smith armor shoulders + hammer
        rr(-52, fy - 46, 34, 26, 8); fillStroke(accent, OUT, 4); rr(18, fy - 46, 34, 26, 8); fillStroke(accent, OUT, 4);
        rr(-6, fy - 70, 12, 16, 3); fillStroke(accent, OUT, 3);
        // hammer
        rr(54, fy - 40, 10, 86, 4); fillStroke('#8a5a34', OUT, 3.5);
        rr(38, fy - 62, 42, 30, 6); fillStroke('#6b7280', OUT, 4);
        rr(44, fy - 56, 12, 8, 2); fillStroke('#ffb347', null);
      }
    } else if (kind === 'suroKing') {
      // 김수로왕 — 해골 · 영혼 군주 (가야 금관 + 영혼 불꽃)
      const fy = -150 + Math.sin(t * 2.2) * 8;
      // spectral lower body
      ctx.save(); ctx.globalAlpha = 0.72;
      const sg = ctx.createLinearGradient(0, fy + 80, 0, 40);
      sg.addColorStop(0, 'rgba(125,242,208,0.75)'); sg.addColorStop(1, 'rgba(125,242,208,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(-60, fy + 76); ctx.quadraticCurveTo(-74, fy + 150, -30, fy + 186); ctx.quadraticCurveTo(0, fy + 150, 30, fy + 186); ctx.quadraticCurveTo(74, fy + 150, 60, fy + 76); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.5; ell(-52 + i * 34, 2 + Math.sin(t * 3 + i) * 6, 22, 8, accent, null); }
      ctx.restore();
      // tattered royal robe
      ctx.beginPath(); ctx.moveTo(-66, fy + 80); ctx.lineTo(-50, fy - 20); ctx.quadraticCurveTo(0, fy - 56, 50, fy - 20); ctx.lineTo(66, fy + 80);
      ctx.lineTo(40, fy + 60); ctx.lineTo(20, fy + 88); ctx.lineTo(0, fy + 64); ctx.lineTo(-22, fy + 90); ctx.lineTo(-42, fy + 62); ctx.closePath();
      fillStroke(body, OUT, 5);
      // gold trim
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, fy - 46); ctx.lineTo(0, fy + 66); ctx.stroke();
      for (let i = 0; i < 4; i++) circ(0, fy - 26 + i * 22, 5, '#7df2d0', OUT, 2);
      // rib armor shoulders
      rr(-86, fy - 6, 46, 34, 10); fillStroke('#4a547e', OUT, 4.5); rr(40, fy - 6, 46, 34, 10); fillStroke('#4a547e', OUT, 4.5);
      circ(-63, fy + 12, 9, accent, OUT, 3); circ(63, fy + 12, 9, accent, OUT, 3);
      // skull head
      const hy = fy - 58;
      ctx.save(); ctx.shadowColor = 'rgba(125,242,208,0.6)'; ctx.shadowBlur = 16;
      circ(0, hy, 38, '#f4efd8', OUT, 5); ctx.restore();
      rr(-24, hy + 14, 48, 24, 10); fillStroke('#eee8cf', OUT, 4);
      // jaw teeth
      for (let i = -2; i <= 2; i++) { rr(i * 9 - 4, hy + 22, 8, 12, 2); fillStroke('#fffbe8', OUT, 2); }
      // eye sockets + soul flame
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 18;
      ell(-15, hy - 4, 11, 13, '#0c1420', OUT, 3); ell(15, hy - 4, 11, 13, '#0c1420', OUT, 3);
      circ(-15, hy - 4, 5.5 + Math.sin(t * 6) * 1, accent); circ(15, hy - 4, 5.5 + Math.sin(t * 6 + 1) * 1, accent);
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(-8, hy + 8); ctx.lineTo(0, hy + 15); ctx.lineTo(8, hy + 8); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
      // 가야 금관 (出자형 금관 + 옥)
      poly([[-36, hy - 28], [-52, hy - 66], [-30, hy - 58], [-26, hy - 82], [-10, hy - 60], [0, hy - 90], [10, hy - 60], [26, hy - 82], [30, hy - 58], [52, hy - 66], [36, hy - 28]], '#ffd24a', OUT, 3.6);
      poly([[-34, hy - 32], [34, hy - 32], [36, hy - 24], [-36, hy - 24]], '#ffb23c', OUT, 2.6);
      circ(0, hy - 44, 7, '#5ce0ff', OUT, 2.5); circ(-22, hy - 50, 5, '#ff5c7a', OUT, 2); circ(22, hy - 50, 5, '#ff5c7a', OUT, 2);
      // royal scepter (해골 지팡이)
      ctx.save(); ctx.translate(96, fy + 6); ctx.rotate(0.12 + Math.sin(t * 2) * 0.05);
      rr(-6, -104, 12, 150, 5); fillStroke('#5a4632', OUT, 3.6);
      circ(0, -118, 22, '#f4efd8', OUT, 4); circ(-8, -120, 6, '#0c1420'); circ(8, -120, 6, '#0c1420');
      circ(-8, -120, 2.5, accent); circ(8, -120, 2.5, accent);
      poly([[-18, -136], [-26, -160], [-4, -146], [0, -168], [4, -146], [26, -160], [18, -136]], '#ffd24a', OUT, 2.6);
      ctx.restore();
      // soul wisps orbiting
      if (fxLevel > 0.05) for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + i * 1.57; const px = Math.cos(a) * 100, py = fy + 20 + Math.sin(a) * 34;
        ctx.save(); ctx.globalAlpha = 0.75; flameShape(px, py, 10, 26, i % 2 ? '#7df2d0' : '#a8ffe8', '#ffffff'); ctx.restore();
      }
    } else if (kind === 'gosanLord') {
      // 구산중 원혼왕 — 극악 보스: 거대한 뿔 달린 망령 갑주 + 붉은 심장 + 검은 연기
      const enraged = (m.phase || 1) >= 4;
      const fy = -170 + Math.sin(t * 2.6) * 9;
      // dark smoke base
      ctx.save(); ctx.globalAlpha = 0.55;
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#2a0d1a' : '#40101f'; ell(-70 + i * 35, -6 + Math.sin(t * 3 + i) * 8, 34, 18, i % 2 ? '#2a0d1a' : '#40101f', null); }
      ctx.restore();
      // torn dark school coat (tail)
      ctx.beginPath(); ctx.moveTo(-74, fy + 110); ctx.lineTo(-58, fy - 10); ctx.quadraticCurveTo(0, fy - 60, 58, fy - 10); ctx.lineTo(74, fy + 110);
      ctx.lineTo(48, fy + 80); ctx.lineTo(26, fy + 118); ctx.lineTo(0, fy + 84); ctx.lineTo(-26, fy + 118); ctx.lineTo(-48, fy + 80); ctx.closePath();
      fillStroke('#241a34', OUT, 5.5);
      // red lapel + school emblem
      ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-20, fy - 40); ctx.lineTo(0, fy + 10); ctx.lineTo(20, fy - 40); ctx.stroke();
      poly([[-26, fy + 24], [26, fy + 24], [22, fy + 64], [-22, fy + 64]], '#ff3b5c', OUT, 3);
      txt('3', 0, fy + 45, 26, '#fff', OUT, 'center', 4);
      // glowing heart core
      ctx.save(); ctx.shadowColor = '#ff3b5c'; ctx.shadowBlur = 26;
      circ(0, fy + 4, 18 + Math.sin(t * 7) * 3, enraged ? '#ff5c2a' : '#ff3b5c', OUT, 3.5); circ(0, fy + 4, 8, '#ffe066'); ctx.restore();
      // giant shoulders + claws
      rr(-104, fy - 26, 52, 44, 14); fillStroke('#3a2c52', OUT, 5); rr(52, fy - 26, 52, 44, 14); fillStroke('#3a2c52', OUT, 5);
      circ(-84, fy + 22, 22, '#3a2c52', OUT, 4.5); circ(84, fy + 22, 22, '#3a2c52', OUT, 4.5);
      for (let i = -1; i <= 1; i++) poly([[-84 + i * 14, fy + 34], [-84 + i * 14 + 5, fy + 56], [-84 + i * 14 + 10, fy + 34]], '#ff3b5c', OUT, 2.4);
      for (let i = -1; i <= 1; i++) poly([[84 + i * 14, fy + 34], [84 + i * 14 - 5, fy + 56], [84 + i * 14 - 10, fy + 34]], '#ff3b5c', OUT, 2.4);
      // horned skull mask
      const hy = fy - 70;
      ctx.save(); ctx.shadowColor = enraged ? '#ff5c2a' : '#ff3b5c'; ctx.shadowBlur = 22;
      circ(0, hy, 42, '#20142c', OUT, 5.5); ctx.restore();
      // mask plate
      poly([[-24, hy - 26], [0, hy - 34], [24, hy - 26], [28, hy + 8], [0, hy + 32], [-28, hy + 8]], '#ddd6e8', OUT, 3.6);
      // horns
      ctx.save();
      poly([[-36, hy - 26], [-74, hy - 74], [-52, hy - 34], [-28, hy - 10]], '#ffd24a', OUT, 3.6);
      poly([[36, hy - 26], [74, hy - 74], [52, hy - 34], [28, hy - 10]], '#ffd24a', OUT, 3.6);
      ctx.restore();
      // eyes
      ctx.save(); ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 16;
      poly([[-20, hy - 6], [-4, hy - 2], [-20, hy + 4]], '#ff3b3b', null); poly([[20, hy - 6], [4, hy - 2], [20, hy + 4]], '#ff3b3b', null); ctx.restore();
      // mouth teeth
      for (let i = -2; i <= 2; i++) poly([[i * 8 - 4, hy + 14], [i * 8 + 4, hy + 14], [i * 8, hy + 24]], '#fffbe8', OUT, 1.6);
      // crown spikes 4th phase enrage
      if (enraged) { for (let i = -2; i <= 2; i++) flameShape(i * 16, hy - 36, 8, 26, '#ff5c2a', '#ffe066'); }
      // floating red embers
      if (fxLevel > 0.05) for (let i = 0; i < 6; i++) { const a = t * 2 + i * 1.05; ctx.save(); ctx.globalAlpha = 0.8; circ(Math.cos(a) * 120, fy + 30 + Math.sin(a * 1.4) * 46, 5 + (i % 2) * 3, i % 2 ? '#ff5c2a' : '#ffd24a'); ctx.restore(); }
    } else if (kind === 'challenger') {
      // PVP 챌린저 — 실제 직업 외형 그대로
      const node = def.chibi || JOBS.sword;
      drawChibi(node, 0, 0, 1, t + (m.uid || 0), { moving: m.state === 'chase' || m.state === 'dash', stage: node.stage, attack: m.state === 'windup' ? clamp(m.stateT / (m.windupDur || 0.4), 0, 1) : 0 });
      if (def.pvpTitle) txt(def.pvpTitle, 0, -138, 13, '#ffd0e8', OUT, 'center', 3.5);
    } else {
      // fallback blob
      ell(0, -26 + bob, 32, 28, body, OUT, 4);
      circ(-10, -32, 4, '#fff'); circ(10, -32, 4, '#fff');
    }

    // v7: 몬스터 발광 눈동자 오라 (은은한 펄스 + additive)
    const egPts = EYE_GLOW_PTS[kind];
    if (egPts && fxLevel > 0.05 && m.deadT <= 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      egPts.forEach(function (pt, idx) {
        const pulse = 0.56 + Math.sin(t * 7 + idx * 1.3 + (m.uid || 0)) * 0.24;
        const rg = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], 14);
        rg.addColorStop(0, def.eye || '#ffe066'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = pulse; ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 14, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    // hit flash overlay (이미지 보스는 스프라이트 자체 번쩍임 사용)
    if (m.hitFlash > 0 && !((kind === 'suroKing' || kind === 'gosanLord') && bossReady[kind])) {
      ctx.globalAlpha = Math.min(0.75, m.hitFlash * 3);
      ctx.beginPath(); ctx.ellipse(0, -44 * sc / sc, 52, 60, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (m.deadT > 0 || m.spawnT > 0.2) return;

    // ---- name + hp bar
    const isPvpT = def.tier === 'pvp';
    const spriteBoss = (def.kind === 'suroKing' || def.kind === 'gosanLord') && bossReady[def.kind];
    const top = spriteBoss ? (m.y - (def.kind === 'suroKing' ? 120 : 106) * def.scale - 30) : (m.y - 92 * def.scale - (def.tier === 'boss' ? 70 : isPvpT ? 30 : def.tier === 'elite' ? 22 : 12));
    const label = (isPvpT ? '' : 'Lv.' + m.level + ' ') + def.name;
    const size = def.tier === 'boss' ? 26 : (def.tier === 'elite' || isPvpT) ? 21 : 18;
    txt(label, m.x, top, size, def.tier === 'boss' ? '#ffd0d8' : (isPvpT ? '#ffd0e8' : '#fff'), OUT, 'center', 6);
    if (def.tier !== 'normal') {
      const bw = def.tier === 'boss' ? 190 : (isPvpT ? 140 : 110);
      const badge = def.tier === 'boss' ? 'BOSS' : (isPvpT ? 'PVP' : 'ELITE');
      const bc = def.tier === 'boss' ? '#ff3b5c' : (isPvpT ? '#ff4f8a' : '#ff9a2a');
      rr(m.x - bw / 2, top - 20, bw, 8, 4); fillStroke('rgba(20,15,30,0.85)', OUT, 2);
      const p = clamp(m.hp / m.maxHp, 0, 1);
      rr(m.x - bw / 2 + 1.5, top - 18.5, (bw - 3) * p, 5, 2.5); fillStroke(bc, null);
      rr(m.x - bw / 2 - 2, top + (def.tier === 'boss' ? 16 : 10), 58, 20, 10); fillStroke(bc, OUT, 2.5);
      txt(badge, m.x - bw / 2 + 27, top + (def.tier === 'boss' ? 26.5 : 20.5), 13, '#fff', null);
      if (isPvpT && def.pvpRating) txt('★ ' + def.pvpRating, m.x + bw / 2 + 4, top + 20, 14, '#ffe066', OUT, 'left', 4);
    } else {
      const bw = 86;
      rr(m.x - bw / 2, top + 14, bw, 8, 4); fillStroke('rgba(20,15,30,0.85)', OUT, 2);
      const p = clamp(m.hp / m.maxHp, 0, 1);
      rr(m.x - bw / 2 + 1.5, top + 15.5, (bw - 3) * p, 5, 2.5); fillStroke(p > 0.35 ? '#ff6b6b' : '#ff3b3b', null);
    }
    if (def.tier === 'boss') {
      // phase stars
      const ph = m.phase || 1;
      for (let i = 0; i < ph; i++) star4(m.x - 24 + i * 24, top + 44, 8, t * 2 + i, '#ffd24a', OUT);
    }
    // stun stars
    if (m.state === 'stunned') {
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        star4(m.x + Math.cos(a) * 28, top - 8 + Math.sin(a) * 8, 7, t * 4 + i, '#ffe066', OUT);
      }
    }
  }

  /* ---------------------------------------------------------- adventurers */
  /* v6: 실제 온라인 플레이어 — 직업 · 전직 단계 · 무기 · 공격 모션 · 특별 악세사리 · 펫 · 스킬 콜아웃 */
  function drawAdventurer(a, t) {
    const node = JOBS[a.job] || JOBS.sword;
    const dir = a.dir || 1;
    if (a.caracal) drawCaracalOrbit(a.x, a.y, dir, t, 1);
    if (a.doge) drawDogeOrbit(a.x, a.y, dir, t, 1);
    drawChibi(node, a.x, a.y, dir, t + ((a.name || '?').charCodeAt(0) % 10), {
      moving: !!a.moving, stage: node.stage || 0, attack: a.attack || 0,
      colors: { hair: a.hair || '#3a2a20' },
    });
    // label
    txt('Lv.' + a.lv + ' ' + a.name, a.x, a.y - 104, 17, '#fff', OUT, 'center', 5);
    txt(node.name, a.x, a.y - 88, 13, a.color || node.color || '#ffd24a', OUT, 'center', 3.5);
    // 최근 사용한 스킬 콜아웃 (말풍선이 떠 있으면 말풍선 위로 피해서 표시)
    if (a.skill && a.skillT > 0) {
      const sy = (a.bubbleT > 0 && a.bubble) ? a.y - 172 : a.y - 124;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a.skillT * 1.6);
      txt('✦ ' + a.skill, a.x, sy, 14, '#ffe066', OUT, 'center', 4);
      ctx.restore();
    }
    // chat bubble
    if (a.bubbleT > 0 && a.bubble) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, a.bubbleT * 2);
      ctx.font = '800 16px ' + FONT;
      const tw = ctx.measureText(a.bubble).width;
      const bw = tw + 26, bh = 34;
      const bx = a.x - bw / 2, by = a.y - 152;
      rr(bx, by, bw, bh, 12); fillStroke('#fffdf2', OUT, 3);
      poly([[a.x - 8, by + bh - 1], [a.x + 8, by + bh - 1], [a.x, by + bh + 10]], '#fffdf2', OUT, 3);
      rr(bx + 3, by + 3, (bw - 6) * 0 + (bw - 6), bh - 6, 9); ctx.fillStyle = '#fffdf2'; ctx.fill();
      txt(a.bubble, a.x, by + bh / 2 + 1, 16, '#3a2a4a', null);
      ctx.restore();
    }
  }

  /* ---------------------------------------------------------------- pets */
  function drawPet(petDef, x, y, t, dir) {
    if (!petDef) return;
    const tier = PET_TIERS[petDef.tier];
    const sc = (petDef.scale || 1) * 0.72;
    const bob = Math.sin(t * 5) * 3;
    ctx.save();
    ctx.translate(x, y);
    // tier aura ring
    const pulse = 0.8 + Math.sin(t * 4) * 0.2;
    const g = ctx.createRadialGradient(0, -4, 2, 0, -4, 46 * pulse);
    g.addColorStop(0, tier.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -2, 46 * pulse, 20 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    if (fxLevel > 0.05) spellCircle(0, -2, 36 + tier.rank * 4, tier.color, t * 1.4, 0.5, { squash: 0.42, ticks: 10, sides: 4 });
    // sparkles for high tiers
    const nSp = tier.rank >= 3 ? 5 : tier.rank === 2 ? 3 : 1;
    for (let i = 0; i < nSp; i++) {
      const a = t * 2 + i * 1.6;
      star4(Math.cos(a) * 32, -24 + Math.sin(a * 1.3) * 13, 4.5 + tier.rank * 0.5, t * 3 + i, tier.color, OUT);
    }
    const psh = ctx.createRadialGradient(0, 3, 2, 0, 3, 30 * sc);
    psh.addColorStop(0, 'rgba(6,9,18,0.42)'); psh.addColorStop(0.6, 'rgba(6,9,18,0.18)'); psh.addColorStop(1, 'rgba(6,9,18,0)');
    ctx.fillStyle = psh; ctx.beginPath(); ctx.ellipse(0, 3, 30 * sc, 10 * sc, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, bob);
    ctx.scale(sc * (dir < 0 ? -1 : 1), sc);

    const body = petDef.body, belly = petDef.belly, accent = petDef.accent, eye = petDef.eye || '#fff';
    const kind = petDef.kind;

    if (kind === 'beast' || kind === 'mythic') {
      // quadruped: body, legs, head, ears, tail
      rr(-26, -10, 12, 18, 5); fillStroke(shade(body, -0.15), OUT, 3.5);
      rr(14, -10, 12, 18, 5); fillStroke(shade(body, -0.15), OUT, 3.5);
      rr(-10, -8, 12, 16, 5); fillStroke(shade(body, -0.3), OUT, 3.5);
      rr(2, -8, 12, 16, 5); fillStroke(shade(body, -0.3), OUT, 3.5);
      ell(-2, -30, 32, 24, linGrad(0, -54, 0, -6, [[0, shade(body, 0.34)], [0.55, body], [1, shade(body, -0.28)]]), OUT, 4);
      ell(-2, -22, 18, 13, belly, null);
      // v7: 반사광 하이라이트
      ctx.save(); ctx.globalAlpha = 0.25; ell(-12, -42, 12, 7, '#ffffff', null); ctx.restore();
      // tail
      ctx.beginPath(); ctx.moveTo(-30, -34); ctx.quadraticCurveTo(-58, -44, -46, -68);
      ctx.strokeStyle = OUT; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = 7; ctx.stroke();
      circ(-46, -68, 7, petDef.mane ? accent : shade(body, 0.2), OUT, 3);
      // head
      circ(24, -44, 22, body, OUT, 4);
      if (petDef.mane) { circ(18, -44, 26, accent, OUT, 4); circ(24, -44, 21, body, OUT, 3.5); }
      // ears
      poly([[10, -60], [12, -80], [26, -64]], body, OUT, 3.5);
      poly([[26, -64], [40, -80], [42, -58]], body, OUT, 3.5);
      if (petDef.horn === 'antler') {
        ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(12, -72); ctx.lineTo(0, -96); ctx.moveTo(4, -86); ctx.lineTo(14, -92); ctx.moveTo(40, -74); ctx.lineTo(54, -98); ctx.moveTo(48, -88); ctx.lineTo(38, -94); ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-30, -40); ctx.quadraticCurveTo(-70, -56, -58, -84 + Math.sin(t * 4) * 3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-58, -84 + Math.sin(t * 4) * 3); ctx.lineTo(-68, -76); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(36, -36); ctx.lineTo(56, -28); ctx.moveTo(36, -32); ctx.lineTo(54, -40); ctx.stroke();
      }
      if (petDef.mane && petDef.tier === 'myth') {
        ctx.save(); ctx.globalAlpha = 0.85;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(10 - i * 12, -40 - i * 6); ctx.quadraticCurveTo(-22 - i * 14, -50 - i * 8, -30 - i * 12, -62 - i * 4); ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke(); }
        ctx.restore();
      }
      if (petDef.crescent) ell(24, -32, 12, 9, belly, null);
      if (petDef.crescent) { ctx.save(); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(24, -33, 8, 0.2 * Math.PI, 1.35 * Math.PI); ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); }
      // muzzle
      ell(36, -38, 11, 8, belly, OUT, 2.8);
      circ(42, -40, 3.4, accent, OUT, 1.5);
      // eyes (glowing)
      ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 10 * fxLevel;
      circ(22, -50, 4.4, eye, OUT, 2); circ(36, -50, 4.4, eye, OUT, 2);
      ctx.restore();
      circ(23, -51, 1.6, '#fff');
      // tiger stripes
      if (petDef.striped) {
        ctx.strokeStyle = accent; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-18 + i * 11, -50); ctx.lineTo(-14 + i * 11, -40); ctx.stroke(); }
      }
      if (petDef.horn === 'single') poly([[20, -62], [26, -84], [32, -60]], '#fff4c2', OUT, 3);
    } else if (kind === 'shark') {
      // shark
      poly([[-6, -36], [2, -64], [12, -36]], accent, OUT, 3.5);
      ctx.beginPath();
      ctx.moveTo(-44, -30); ctx.quadraticCurveTo(-10, -56, 30, -32); ctx.quadraticCurveTo(46, -24, 42, -14);
      ctx.quadraticCurveTo(10, 4, -26, -10); ctx.quadraticCurveTo(-40, -18, -44, -30); ctx.closePath();
      fillStroke(body, OUT, 4);
      // belly
      ctx.beginPath(); ctx.moveTo(-24, -8); ctx.quadraticCurveTo(10, 2, 40, -14); ctx.quadraticCurveTo(8, -6, -24, -8); ctx.closePath();
      fillStroke(belly, null);
      // tail fin
      poly([[-40, -30], [-66, -50], [-58, -22], [-70, -6], [-40, -16]], accent, OUT, 3.5);
      // mouth & teeth
      ctx.beginPath(); ctx.moveTo(12, -14); ctx.lineTo(40, -14); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
      for (let i = 0; i < 4; i++) poly([[16 + i * 7, -14], [20 + i * 7, -7], [23 + i * 7, -14]], '#fff', OUT, 1.5);
      ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 10 * fxLevel; circ(22, -32, 4.4, eye, OUT, 2); ctx.restore(); circ(23, -33, 1.5, '#fff');
      // gills
      for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(0 + i * 7, -40); ctx.lineTo(-2 + i * 7, -26); ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.stroke(); }
    } else if (kind === 'phoenix' || kind === 'flyer') {
      // wings
      const flap = Math.sin(t * 9) * 0.35;
      ctx.save(); ctx.translate(-4, -36); ctx.rotate(-0.5 - flap);
      poly([[0, 0], [-50, -26], [-40, 2], [-56, 16], [-8, 12]], shade(body, 0.15), OUT, 4);
      ctx.restore();
      ctx.save(); ctx.translate(6, -36); ctx.rotate(0.5 + flap);
      poly([[0, 0], [50, -26], [40, 2], [56, 16], [8, 12]], accent, OUT, 4);
      ctx.restore();
      // flame tail
      for (let i = 0; i < 3; i++) {
        const sw = Math.sin(t * 4 + i) * 6;
        ctx.beginPath(); ctx.moveTo(-20, -30);
        ctx.quadraticCurveTo(-52 - i * 8, -44 + i * 10 + sw, -66 - i * 6, -26 + i * 14 + sw);
        ctx.quadraticCurveTo(-48, -26 + i * 8, -20, -22); ctx.closePath();
        fillStroke(i === 1 ? accent : shade(body, 0.1), OUT, 3.5);
      }
      // body
      ell(0, -32, 22, 20, linGrad(0, -52, 0, -12, [[0, shade(body, 0.35)], [0.55, body], [1, shade(body, -0.28)]]), OUT, 4);
      ell(4, -26, 12, 11, belly, null);
      // head
      circ(22, -46, 15, body, OUT, 4);
      poly([[28, -46], [48, -40], [30, -36]], '#ffd24a', OUT, 3);
      if (petDef.crest) { for (let i = 0; i < 3; i++) poly([[10 + i * 6, -58], [16 + i * 6, -76], [22 + i * 6, -58]], accent, OUT, 2.8); }
      ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 10 * fxLevel; circ(26, -49, 3.6, eye, OUT, 1.5); ctx.restore(); circ(27, -50, 1.3, '#fff');
      // feet
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-10, -4); ctx.moveTo(8, -14); ctx.lineTo(12, -4); ctx.stroke();
    } else if (kind === 'xuanwu') {
      // 현무 — 거북 등껍질 + 감긴 뱀 + 물빛 오라
      const bob2 = Math.sin(t * 3) * 2;
      // 뱀 몸통 (등 뒤로 감기며 머리를 들어올림)
      ctx.beginPath(); ctx.moveTo(-30, -24); ctx.quadraticCurveTo(-64, -34, -52, -66); ctx.quadraticCurveTo(-42, -90, -14, -86);
      ctx.strokeStyle = OUT; ctx.lineWidth = 16; ctx.stroke(); ctx.strokeStyle = accent; ctx.lineWidth = 9; ctx.stroke();
      circ(-10, -88, 13, accent, OUT, 3.2); circ(-15, -90, 2.8, '#fff'); circ(-5, -90, 2.8, '#fff');
      ctx.strokeStyle = '#ff5c5c'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-10, -80); ctx.lineTo(2, -76); ctx.stroke();
      // legs
      rr(-30, -10, 16, 18, 6); fillStroke(shade(body, -0.15), OUT, 3.4); rr(14, -10, 16, 18, 6); fillStroke(shade(body, -0.15), OUT, 3.4);
      // shell
      ctx.beginPath(); ctx.ellipse(0, -36 + bob2, 42, 32, 0, Math.PI, Math.PI * 2); ctx.closePath(); fillStroke(body, OUT, 4.2);
      ell(0, -30 + bob2, 42, 14, belly, null);
      // shell pattern
      ctx.strokeStyle = accent; ctx.lineWidth = 2.8;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 20, -46 + bob2, 12, 12, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, -60 + bob2, 14, 14, 0, 0, Math.PI * 2); ctx.stroke();
      // head
      ell(40, -38 + bob2, 18, 15, body, OUT, 4); ell(52, -34 + bob2, 9, 7, shade(body, 0.2), OUT, 2.5);
      ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 10 * fxLevel; circ(44, -44 + bob2, 4.2, eye, OUT, 1.8); ctx.restore(); circ(45, -45 + bob2, 1.5, '#fff');
      // water aura bubbles
      if (fxLevel > 0.05) for (let i = 0; i < 3; i++) { ctx.save(); ctx.globalAlpha = 0.6; circ(-30 + i * 30, -80 + Math.sin(t * 3 + i) * 6, 4 + i, '#8ff0ff'); ctx.restore(); }
    } else {
      // dino / reptile / dragon
      const sail = petDef.sail, frill = petDef.frill, club = petDef.club, longNeck = petDef.longNeck;
      // tail
      ctx.beginPath(); ctx.moveTo(-14, -26); ctx.quadraticCurveTo(-52, -34, -66, -16);
      ctx.strokeStyle = OUT; ctx.lineWidth = 22; ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = 14; ctx.stroke();
      if (club) { circ(-68, -14, 13, accent, OUT, 3.5); for (let i = 0; i < 4; i++) circ(-68 + Math.cos(i * 1.6) * 10, -14 + Math.sin(i * 1.6) * 10, 3.5, shade(accent, 0.3), OUT, 1.5); }
      // legs
      rr(-14, -14, 13, 20, 5); fillStroke(shade(body, -0.15), OUT, 3.5);
      rr(10, -14, 13, 20, 5); fillStroke(shade(body, -0.25), OUT, 3.5);
      // sail
      if (sail) poly([[-22, -38], [-18, -66], [-6, -44], [2, -72], [12, -46], [22, -66], [26, -36]], accent, OUT, 3.5);
      if (petDef.fin) poly([[-16, -40], [-8, -62], [6, -42]], accent, OUT, 3.5);
      // body
      ell(0, -30, 32, 24, linGrad(0, -54, 0, -6, [[0, shade(body, 0.34)], [0.55, body], [1, shade(body, -0.3)]]), OUT, 4);
      ell(0, -22, 20, 12, belly, null);
      // back spikes
      if (petDef.teethed) for (let i = 0; i < 3; i++) poly([[-22 + i * 12, -46], [-16 + i * 12, -60], [-10 + i * 12, -44]], shade(body, 0.2), OUT, 2.8);
      // neck & head
      if (longNeck) {
        rr(14, -76, 14, 54, 7); fillStroke(body, OUT, 4);
        ell(34, -82, 20, 15, body, OUT, 4);
        ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 10 * fxLevel; circ(42, -86, 3.6, eye, OUT, 1.5); ctx.restore();
        ell(26, -78, 10, 7, belly, null);
      } else {
        ell(30, -48, 22, 19, body, OUT, 4);
        // snout
        ell(46, -42, 15, 12, shade(body, 0.08), OUT, 3.5);
        if (petDef.teethed) for (let i = 0; i < 4; i++) poly([[38 + i * 6, -34], [41 + i * 6, -27], [44 + i * 6, -34]], '#fffbe8', OUT, 1.6);
        ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 10 * fxLevel; circ(38, -54, 4.6, eye, OUT, 2); ctx.restore(); circ(39, -55, 1.6, '#fff');
        if (frill) {
          ctx.beginPath(); ctx.ellipse(20, -52, 26, 30, -0.2, 0.5, 5.4); ctx.closePath();
          fillStroke(accent, OUT, 3.5);
          ctx.beginPath(); ctx.ellipse(24, -52, 16, 22, -0.2, 0.5, 5.4); fillStroke(shade(accent, 0.25), null);
        }
        if (petDef.horns) { poly([[34, -62], [48, -86], [44, -58]], '#fffbe8', OUT, 3); poly([[20, -64], [22, -86], [30, -64]], '#fffbe8', OUT, 3); }
        if (petDef.crest) poly([[22, -64], [26, -82], [34, -62]], accent, OUT, 3);
        if (petDef.feather) for (let i = 0; i < 2; i++) poly([[10 + i * 8, -58], [18 + i * 8, -70], [22 + i * 8, -54]], accent, OUT, 2.5);
      }
    }

    ctx.restore();

    // tier badge
    const bx = x + 26, by = y - 58 + Math.sin(t * 3) * 2;
    circ(bx, by, 12, tier.color, OUT, 3);
    txt(tier.name[0], bx, by + 1, 14, '#fff', OUT, 'center', 3);
  }

  /* ------------------------------------------------------------- effects */
  function drawEffects(effects, t) {
    for (let i = 0; i < effects.length; i++) {
      const e = effects[i];
      const p = clamp(e.t / e.dur, 0, 1);
      ctx.save();
      if (e.kind === 'slash') {
        const r = e.radius || 150, arc = e.arc || 1.3;
        const a0 = e.dir - arc / 2 + p * arc * 0.35, a1 = e.dir - arc / 2 + arc * (0.45 + p * 0.55);
        const rr0 = r * (0.68 + p * 0.32);
        ctx.lineCap = 'round';
        ctx.save();
        if (fxLevel > 0.05) { ctx.shadowColor = e.color; ctx.shadowBlur = 26 * fxLevel; }
        // v7: 다층 모션블러 참격 트레일
        for (let b = 2; b >= 0; b--) {
          const rrB = rr0 * (1 - b * 0.055);
          ctx.globalAlpha = (1 - p) * (0.22 + b * 0.1);
          ctx.beginPath(); ctx.arc(e.x, e.y, rrB, a0 + b * 0.05, a1 - b * 0.04);
          ctx.strokeStyle = rgbaOf(e.color, 0.55); ctx.lineWidth = (44 - b * 8) * (1 - p * 0.45); ctx.stroke();
        }
        ctx.globalAlpha = (1 - p) * 0.98;
        ctx.beginPath(); ctx.arc(e.x, e.y, rr0, a0, a1);
        ctx.strokeStyle = e.color; ctx.lineWidth = 22 * (1 - p * 0.45); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.arc(e.x, e.y, rr0, a0 + (a1 - a0) * 0.12, a1);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9 * (1 - p * 0.3); ctx.stroke();
        ctx.globalAlpha = (1 - p) * 0.85;
        for (let k = 0; k < 7; k++) {
          const aa = a0 + (a1 - a0) * (0.08 + k * 0.14);
          const rrOut = rr0 + 16 + p * 34 + (k % 3) * 5;
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(aa) * rr0 * 0.86, e.y + Math.sin(aa) * rr0 * 0.86);
          ctx.lineTo(e.x + Math.cos(aa) * rrOut, e.y + Math.sin(aa) * rrOut);
          ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 3.6; ctx.stroke();
        }
        for (let k = 0; k < 3; k++) star4(e.x + Math.cos(a1 - k * 0.25) * rr0 * 0.95, e.y + Math.sin(a1 - k * 0.25) * rr0 * 0.95, 6 * (1 - p * 0.5), t * 5 + k, '#ffffff', null);
        ctx.restore();
      } else if (e.kind === 'spin') {
        const R0 = e.radius || 150;
        const r = R0 * (0.55 + p * 0.55);
        if (fxLevel > 0.05) spellCircle(e.x, e.y, R0 * 0.9, e.color, t * 4.5, (1 - p) * 0.75, { squash: 0.62, ticks: 16, sides: 6 });
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 6; k++) {
          const a = e.dir + p * 6.2 + (k * Math.PI * 2) / 6;
          ctx.globalAlpha = (1 - p) * (k < 2 ? 0.95 : 0.42);
          ctx.beginPath(); ctx.arc(e.x, e.y, r - k * 5, a, a + 1.15);
          ctx.strokeStyle = k === 0 ? '#fff' : e.color; ctx.lineWidth = (16 - k * 2) * (1 - p * 0.5); ctx.lineCap = 'round'; ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = (1 - p) * 0.6;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, r * 1.05, r * 0.66, 0, 0, Math.PI * 2); ctx.strokeStyle = e.color; ctx.lineWidth = 7; ctx.stroke();
        ctx.globalAlpha = (1 - p) * 0.9;
        for (let k = 0; k < 5; k++) { const a = e.dir + p * 5 + k * 1.25; star4(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.64, 6 + (k % 2) * 3, t * 5 + k, '#fff', OUT); }
      } else if (e.kind === 'uppercut') {
        const r = (e.radius || 130);
        ctx.globalAlpha = (1 - p) * 0.95;
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir - Math.PI / 2);
        for (let k = 0; k < 4; k++) {
          const yy = -r * (0.15 + p * 0.85) * (0.45 + k * 0.2);
          ctx.beginPath(); ctx.ellipse(Math.sin(t * 12 + k) * 10, yy, r * (0.5 - k * 0.07) * (1 - p * 0.2), r * 0.22, 0.15 * k, 0, Math.PI * 2);
          ctx.strokeStyle = k === 0 ? '#fff' : e.color; ctx.globalAlpha = (1 - p) * (0.85 - k * 0.15); ctx.lineWidth = 12 - k * 2; ctx.stroke();
        }
        ctx.restore();
        for (let k = 0; k < 5; k++) { const a = t * 3 + k * 1.25; star4(e.x + Math.cos(a) * 34, e.y - r * (0.4 + p * 0.7) - k * 12, 6 * (1 - p * 0.4), t * 4 + k, '#fff', OUT); }
      } else if (e.kind === 'wave') {
        const dist = (e.range || 300) * (0.15 + p * 0.85);
        ctx.save();
        if (fxLevel > 0.05) { ctx.shadowColor = e.color; ctx.shadowBlur = 20 * fxLevel; }
        for (let trail = 3; trail >= 0; trail--) {
          const td = dist - trail * 34 * p;
          const tx = e.x + Math.cos(e.dir) * td, ty = e.y + Math.sin(e.dir) * td;
          ctx.save(); ctx.translate(tx, ty); ctx.rotate(e.dir);
          ctx.globalAlpha = (1 - p * 0.65) * (trail === 0 ? 0.95 : 0.24 / trail);
          ctx.beginPath(); ctx.ellipse(0, 0, 26 + p * 10 + trail * 4, 72 + p * 22, 0, -1.25, 1.25);
          ctx.strokeStyle = trail === 0 ? e.color : '#fff'; ctx.lineWidth = trail === 0 ? 26 : 12; ctx.lineCap = 'round'; ctx.stroke();
          if (trail === 0) {
            ctx.globalAlpha = (1 - p * 0.5);
            ctx.beginPath(); ctx.ellipse(0, 0, 22 + p * 10, 64 + p * 22, 0, -0.9, 0.9); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      } else if (e.kind === 'beam') {
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir);
        const len = e.length || 500, wid = (e.width || 80);
        const grow = Math.min(1, p / 0.15);
        const fade = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        const flick = 0.88 + Math.sin(t * 42) * 0.12;
        ctx.globalAlpha = fade;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, 0, len * grow, 0);
        g.addColorStop(0, rgbaOf(e.color, 0.55)); g.addColorStop(0.7, rgbaOf(e.color, 0.4)); g.addColorStop(1, rgbaOf(e.color, 0));
        ctx.fillStyle = g; rr(0, -wid * 0.85, len * grow, wid * 1.7, wid * 0.85); ctx.fill();
        ctx.fillStyle = rgbaOf(e.color, 0.72);
        rr(0, -wid * 0.45 * flick, len * grow, wid * 0.9 * flick, wid * 0.45); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        rr(0, -wid * 0.16, len * grow * 0.96, wid * 0.32, wid * 0.16); ctx.fill();
        const tipG = ctx.createRadialGradient(len * grow - 10, 0, 2, len * grow - 10, 0, wid * 1.2);
        tipG.addColorStop(0, 'rgba(255,255,255,0.95)'); tipG.addColorStop(0.4, rgbaOf(e.color, 0.65)); tipG.addColorStop(1, rgbaOf(e.color, 0));
        ctx.fillStyle = tipG; ctx.beginPath(); ctx.ellipse(len * grow - 10, 0, wid * 1.1, wid * 0.9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.beginPath(); ctx.ellipse(len * grow - 8, 0, 22, wid * 0.64, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke();
        for (let k = 1; k <= 3; k++) {
          const lx = len * grow * (0.2 + k * 0.2);
          const rr2 = wid * (0.42 + k * 0.08);
          ctx.globalAlpha = fade * (0.55 - k * 0.1);
          ctx.beginPath(); ctx.ellipse(lx, 0, 16, rr2, 0, 0, Math.PI * 2); ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 5; ctx.stroke();
        }
        ctx.globalAlpha = fade * 0.9;
        for (let k = 0; k < 7; k++) {
          const lx = (k + 0.5) / 7 * len * grow;
          ctx.beginPath(); ctx.moveTo(lx, (k % 2 ? 1 : -1) * wid * 0.45); ctx.lineTo(lx + 34, (k % 2 ? 1 : -1) * wid * 0.78); ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
          star4(lx, (k % 2 ? 1 : -1) * wid * 0.42, 12 + (k % 3) * 4, t * 6 + k, '#fff', null);
        }
        ctx.restore();
      } else if (e.kind === 'nova') {
        const R0 = e.radius || 200;
        if (fxLevel > 0.05) spellCircle(e.x, e.y, R0 * (0.55 + p * 0.5), e.color, t * 2.2, (1 - p) * 0.8, { squash: 0.66, ticks: 18, sides: 6 });
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) {
          const rr2 = R0 * (0.2 + p * 0.9) * (1 - k * 0.16);
          ctx.globalAlpha = (1 - p) * (0.95 - k * 0.16);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, rr2, rr2 * 0.68, 0, 0, Math.PI * 2);
          ctx.strokeStyle = k === 0 ? '#fff' : e.color; ctx.lineWidth = (28 - k * 5) * (1 - p * 0.45); ctx.stroke();
        }
        ctx.globalAlpha = (1 - p) * 0.55;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + 0.26;
          const inner = R0 * (0.2 + p * 0.4), outer = R0 * (0.45 + p * 0.75);
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * inner, e.y + Math.sin(a) * inner * 0.68); ctx.lineTo(e.x + Math.cos(a) * outer, e.y + Math.sin(a) * outer * 0.68); ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = (1 - p) * 0.24;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, R0 * (0.25 + p * 0.85), R0 * 0.68 * (0.25 + p * 0.85), 0, 0, Math.PI * 2);
        ctx.fillStyle = e.color; ctx.fill();
        ctx.globalAlpha = (1 - p) * 0.9;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + 0.3;
          const rx = e.x + Math.cos(a) * R0 * 0.86 * p, ry = e.y + Math.sin(a) * R0 * 0.58 * p;
          star4(rx, ry - p * 58, 13 * (1 - p) + 3, t * 4 + k, k % 2 ? '#fff' : e.color, null);
        }
      } else if (e.kind === 'aoe') {
        const x = e.tx, y = e.ty, R0 = e.radius || 150;
        if (p < 0.35) {
          const k = p / 0.35;
          if (fxLevel > 0.05) spellCircle(x, y, R0, e.color, t * 2.6, 0.9, { squash: 0.66, ticks: 14, sides: 6 });
          ctx.globalAlpha = 0.5;
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (1 - k * 0.7), R0 * 0.68 * (1 - k * 0.7), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.35); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.stroke();
          ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * 0.68, 0, 0, Math.PI * 2); ctx.strokeStyle = e.color; ctx.lineWidth = 5; ctx.stroke();
        } else {
          const q = (p - 0.35) / 0.65;
          if (fxLevel > 0.05) spellCircle(x, y, R0 * (0.7 + q * 0.5), e.color, t * 3, (1 - q) * 0.7, { squash: 0.66, ticks: 16, sides: 6 });
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 3; k++) {
            const rq = R0 * (0.55 + q * 0.6) * (1 - k * 0.2);
            ctx.globalAlpha = (1 - q) * (0.95 - k * 0.2);
            ctx.beginPath(); ctx.ellipse(x, y, rq, rq * 0.68, 0, 0, Math.PI * 2);
            ctx.strokeStyle = k === 0 ? '#fff' : e.color; ctx.lineWidth = (24 - k * 6) * (1 - q * 0.5); ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = (1 - q) * 0.46;
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (0.5 + q * 0.5), R0 * 0.68 * (0.5 + q * 0.5), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.45 * (1 - q)); ctx.fill();
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - q) * 0.55;
          const pg = ctx.createLinearGradient(0, y - 300 * (0.4 + q), 0, y + 10);
          pg.addColorStop(0, 'rgba(255,255,255,0)'); pg.addColorStop(0.55, rgbaOf(e.color, 0.55)); pg.addColorStop(1, 'rgba(255,255,255,0.75)');
          ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(x - R0 * 0.16, y); ctx.lineTo(x - R0 * 0.3, y - 320 * (0.35 + q * 0.65)); ctx.lineTo(x + R0 * 0.3, y - 320 * (0.35 + q * 0.65)); ctx.lineTo(x + R0 * 0.16, y); ctx.closePath(); ctx.fill(); ctx.restore();
          for (let k = 0; k < 10; k++) {
            const a = k * 0.628 + e.seed;
            const r1 = R0 * (0.35 + q * 0.85);
            ctx.globalAlpha = (1 - q) * 0.85;
            ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r1 * 0.35, y + Math.sin(a) * r1 * 0.24);
            ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.68);
            ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 8 * (1 - q); ctx.lineCap = 'round'; ctx.stroke();
          }
          ctx.globalAlpha = (1 - q) * 0.9;
          for (let k = 0; k < 6; k++) { const a = k * 1.05 + e.seed; star4(x + Math.cos(a) * R0 * q * 0.9, y - 14 + Math.sin(a) * R0 * 0.6 * q, 10 * (1 - q) + 3, t * 5 + k, k % 2 ? '#fff' : e.color, OUT); }
        }
      } else if (e.kind === 'chain') {
        ctx.globalAlpha = (1 - p) * 0.98;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (fxLevel > 0.05) { ctx.shadowColor = e.color; ctx.shadowBlur = 18 * fxLevel; }
        for (let pass = 0; pass < 3; pass++) {
          ctx.beginPath();
          for (let k = 0; k < e.points.length - 1; k++) {
            const a = e.points[k], b = e.points[k + 1];
            ctx.moveTo(a.x, a.y - 26);
            const seg = 6;
            for (let s = 1; s <= seg; s++) {
              const tt = s / seg;
              const jx = (s < seg) ? Math.sin(k * 7 + s * 17 + t * 34 + pass * 1.4) * (18 - pass * 4) : 0;
              const jy = (s < seg) ? Math.cos(k * 5 + s * 13 + t * 30 + pass * 1.1) * (15 - pass * 3) : 0;
              ctx.lineTo(lerp(a.x, b.x, tt) + jx, lerp(a.y - 26, b.y - 26, tt) + jy);
            }
          }
          ctx.strokeStyle = pass === 0 ? rgbaOf(e.color, 0.35) : (pass === 1 ? e.color : '#fff');
          ctx.lineWidth = pass === 0 ? 24 * (1 - p * 0.5) : (pass === 1 ? 10 * (1 - p * 0.3) : 4.5); ctx.stroke();
        }
        ctx.shadowBlur = 0;
        for (let k = 0; k < e.points.length - 1; k++) {
          const a = e.points[k], b = e.points[k + 1];
          const mx = lerp(a.x, b.x, 0.5), my = lerp(a.y - 26, b.y - 26, 0.5);
          for (let br = 0; br < 2; br++) {
            const ang = Math.atan2(b.y - a.y, b.x - a.x) + (br ? 0.9 : -0.9) + Math.sin(t * 20 + k + br) * 0.3;
            ctx.beginPath(); ctx.moveTo(mx, my);
            ctx.lineTo(mx + Math.cos(ang) * 26, my + Math.sin(ang) * 26);
            ctx.lineTo(mx + Math.cos(ang + 0.4) * 48, my + Math.sin(ang + 0.4) * 48);
            ctx.strokeStyle = br ? '#fff' : e.color; ctx.lineWidth = 3.5 * (1 - p * 0.4); ctx.stroke();
          }
        }
        for (let k = 0; k < e.points.length; k++) {
          const pt = e.points[k];
          ctx.save(); ctx.globalAlpha = (1 - p) * 0.9;
          starBurst(pt.x, pt.y - 26, 18 + (k % 2) * 6, t * 4 + k, e.color, (1 - p) * 0.75, 8);
          star4(pt.x, pt.y - 26, 8, t * 5 + k, '#fff', OUT);
          ctx.restore();
        }
      } else if (e.kind === 'meteor') {
        const x = e.tx, y = e.ty, R0 = e.radius || 120;
        if (p < 0.45) {
          if (fxLevel > 0.05) spellCircle(x, y, R0, e.color, t * 2.4, 0.8, { squash: 0.66, ticks: 10, sides: 4 });
          ctx.globalAlpha = 0.65;
          ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * 0.68, 0, 0, Math.PI * 2);
          ctx.strokeStyle = e.color; ctx.lineWidth = 5; ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (p / 0.45), R0 * 0.68 * (p / 0.45), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.25); ctx.fill();
          const q = p / 0.45;
          const mx = x - (1 - q) * 140, my = y - (1 - q) * 460;
          ctx.save(); ctx.globalAlpha = 0.95;
          const g = ctx.createLinearGradient(mx - 60, my - 90, mx, my);
          g.addColorStop(0, rgbaOf(e.color, 0)); g.addColorStop(0.65, rgbaOf(e.color, 0.55)); g.addColorStop(1, e.color);
          ctx.strokeStyle = g; ctx.lineWidth = 30; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(mx - 70, my - 105); ctx.lineTo(mx, my); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(mx - 34, my - 52); ctx.lineTo(mx, my); ctx.stroke();
          for (let k = 0; k < 5; k++) { const sp = ((t * 7 + k * 0.23) % 1); star4(mx - 70 - sp * 24 + (k % 2) * 12, my - 105 - sp * 18, 5 * (1 - sp) + 2, t * 5 + k, k % 2 ? '#fff' : e.color, null); }
          ctx.restore();
          circ(mx, my, 24, e.color, OUT, 4); circ(mx - 6, my - 6, 9, '#fff');
        } else {
          const q = (p - 0.45) / 0.55;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 3; k++) {
            const rq = R0 * (0.5 + q * 0.6) * (1 - k * 0.22);
            ctx.globalAlpha = (1 - q) * (0.95 - k * 0.2);
            ctx.beginPath(); ctx.ellipse(x, y, rq, R0 * 0.68 * (0.5 + q * 0.6) * (1 - k * 0.22), 0, 0, Math.PI * 2);
            ctx.strokeStyle = k === 0 ? '#fff' : e.color; ctx.lineWidth = (16 - k * 4) * (1 - q * 0.6); ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = (1 - q) * 0.42;
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (0.3 + q * 0.6), R0 * 0.68 * (0.3 + q * 0.6), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.45 * (1 - q)); ctx.fill();
          for (let k = 0; k < 8; k++) {
            const a = k * 0.785 + e.seed;
            star4(x + Math.cos(a) * R0 * q, y - 16 + Math.sin(a) * R0 * 0.5 * q, 12 * (1 - q) + 2, t * 5 + k, k % 2 ? '#fff' : e.color, OUT);
          }
        }
      } else if (e.kind === 'dash') {
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const off = k * 9;
          const t0 = Math.min(1, p + 0.25 + k * 0.08);
          ctx.globalAlpha = (1 - p) * (k === 0 ? 0.9 : 0.35);
          ctx.strokeStyle = k === 0 ? e.color : '#fff'; ctx.lineWidth = (22 - k * 6) * (1 - p);
          ctx.beginPath(); ctx.moveTo(e.x1, e.y1 - 22 - off); ctx.lineTo(lerp(e.x1, e.x2, t0), lerp(e.y1, e.y2, t0) - 22 - off); ctx.stroke();
        }
        ctx.globalAlpha = (1 - p) * 0.85;
        for (let k = 0; k < 5; k++) {
          const tt = Math.min(1, p + 0.2 + k * 0.07);
          const px = lerp(e.x1, e.x2, tt), py = lerp(e.y1, e.y2, tt) - 24 + (k - 2) * 7;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 26, py); ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 3.5; ctx.stroke();
        }
      } else if (e.kind === 'spark') {
        ctx.globalAlpha = 1 - p;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 8; k++) {
          const a = e.seed + (k / 8) * Math.PI * 2;
          const r1 = 6 + p * (e.radius || 38) * (k % 2 ? 1 : 0.72);
          ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 5 * (1 - p); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r1 * 0.45, e.y + Math.sin(a) * r1 * 0.45); ctx.lineTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1); ctx.stroke();
        }
        star4(e.x, e.y, 10 * (1 - p) + 3, t * 4 + (e.seed || 0), '#fff', null);
        ctx.restore();
      } else if (e.kind === 'spellCircle') {
        const q = e.t / e.dur;
        const grow = Math.min(1, q / 0.25);
        const fade = q > 0.55 ? 1 - (q - 0.55) / 0.45 : 1;
        if (fxLevel > 0.05) spellCircle(e.x, e.y, (e.radius || 70) * (0.55 + grow * 0.55), e.color || '#ffd24a', t * 3.2, fade * 0.95, { squash: 0.64, ticks: 14, sides: 6 });
        ctx.globalAlpha = fade * 0.85;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, (e.radius || 70) * grow, (e.radius || 70) * 0.64 * grow, 0, 0, Math.PI * 2);
        ctx.strokeStyle = e.color || '#ffd24a'; ctx.lineWidth = 5 * fade; ctx.stroke();
      } else if (e.kind === 'critBurst') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const q = p, R0 = 34 + q * 44;
        starBurst(e.x, e.y, R0, (e.seed || 0) + q * 0.8, e.color || '#ffe066', (1 - q) * 0.9, 12);
        ctx.globalAlpha = (1 - q) * 0.95;
        ctx.beginPath(); ctx.arc(e.x, e.y, R0 * 0.72, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * (1 - q); ctx.stroke();
        for (let k = 0; k < 6; k++) { const a = k * 1.047 + q * 2 + (e.seed || 0); star4(e.x + Math.cos(a) * R0, e.y + Math.sin(a) * R0, 7 * (1 - q) + 2, t * 5 + k, k % 2 ? '#fff' : (e.color || '#ffe066'), null); }
        ctx.restore();
      } else if (e.kind === 'levelup') {
        const q = p;
        if (fxLevel > 0.05) spellCircle(e.x, e.y, 72 + q * 32, e.color || '#ffe066', t * 3, (1 - q) * 0.9, { squash: 0.62, ticks: 16, sides: 6 });
        ctx.globalAlpha = (1 - q) * 0.95;
        for (let k = 0; k < 5; k++) {
          const rx = e.x + (k - 2) * 26;
          const g = ctx.createLinearGradient(rx, e.y - 220 * q, rx, e.y);
          g.addColorStop(0, 'rgba(255,240,150,0)'); g.addColorStop(0.55, rgbaOf(e.color || '#ffe066', 0.5)); g.addColorStop(1, 'rgba(255,246,200,0.9)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.ellipse(rx, e.y - 115 * q, 18 * (1 - q * 0.4), 140 * q + 20, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 10; k++) {
          const a = k * 0.628 + t * 2;
          star4(e.x + Math.cos(a) * (40 + q * 110), e.y - 30 - q * 160 + Math.sin(a * 1.5) * 20, 12 * (1 - q) + 3, t * 4 + k, k % 2 ? '#fff' : '#ffe066', null);
        }
        ctx.restore();
      } else if (e.kind === 'portalRing') {
        ctx.globalAlpha = (1 - p) * 0.9;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.ellipse(e.x, e.y, (20 + p * 95) * (1 - k * 0.22), (12 + p * 46) * (1 - k * 0.22), 0, 0, Math.PI * 2);
          ctx.strokeStyle = k === 0 ? e.color : '#fff'; ctx.lineWidth = (14 - k * 4) * (1 - p); ctx.stroke();
        }
      } else if (e.kind === 'telegraphCircle') {
        const k = clamp(e.t / e.dur, 0, 1);
        const col = e.color || '#ff3b3b';
        if (fxLevel > 0.05) spellCircle(e.x, e.y, e.radius, col, t * 2.2, 0.8, { squash: 0.68, ticks: 16, sides: 6 });
        ctx.globalAlpha = 0.38 + Math.sin(t * 16) * 0.1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(e.x, e.y, e.radius * (1 - k), e.radius * 0.68 * (1 - k), 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.stroke();
        ctx.globalAlpha = 0.8; ctx.lineWidth = 5; ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(e.x - 26, e.y); ctx.lineTo(e.x + 26, e.y); ctx.moveTo(e.x, e.y - 18); ctx.lineTo(e.x, e.y + 18); ctx.stroke();
      } else if (e.kind === 'telegraphLine') {
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir);
        ctx.globalAlpha = 0.3 + Math.sin(t * 16) * 0.08;
        ctx.fillStyle = e.color || '#ff3b3b';
        rr(0, -e.width / 2, e.length, e.width, 12); ctx.fill();
        ctx.globalAlpha = 0.8; ctx.strokeStyle = e.color || '#ff3b3b'; ctx.lineWidth = 5;
        rr(0, -e.width / 2, e.length, e.width, 12); ctx.stroke();
        ctx.globalAlpha = 0.55 + Math.sin(t * 14) * 0.2;
        for (let k = 0; k < Math.floor(e.length / 70); k++) {
          const cx = 30 + k * 70 + ((t * 90) % 70);
          ctx.beginPath(); ctx.moveTo(cx - 12, -e.width * 0.28); ctx.lineTo(cx + 6, 0); ctx.lineTo(cx - 12, e.width * 0.28);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'enemySlash') {
        ctx.globalAlpha = (1 - p) * 0.95;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath(); ctx.arc(e.x, e.y, (e.radius || 90) * (1 - k * 0.14), e.dir - 0.95, e.dir + 0.95);
          ctx.strokeStyle = k === 0 ? (e.color || '#ff4a4a') : '#fff'; ctx.lineWidth = (20 - k * 9) * (1 - p); ctx.lineCap = 'round'; ctx.stroke();
        }
      } else if (e.kind === 'ringShock') {
        const r0 = e.r || 0, r1 = e.maxR || 500;
        const rad = lerp(r0, r1, p);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - p * 0.75) * 0.95;
        if (fxLevel > 0.05) { ctx.shadowColor = e.color || '#ff3b5c'; ctx.shadowBlur = 22; }
        ctx.beginPath(); ctx.ellipse(e.x, e.y, rad, rad * 0.7, 0, 0, Math.PI * 2);
        ctx.strokeStyle = e.color || '#ff3b5c'; ctx.lineWidth = (e.width || 34) * (1 - p * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(e.x, e.y, rad, rad * 0.7, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 7 * (1 - p * 0.5); ctx.stroke();
        ctx.globalAlpha *= 0.5; ctx.beginPath(); ctx.ellipse(e.x, e.y, rad * 0.9, rad * 0.7 * 0.9, 0, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.stroke();
        ctx.restore();
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + p * 2; star4(e.x + Math.cos(a) * rad, e.y + Math.sin(a) * rad * 0.7, 5 * (1 - p) + 2, t * 4 + k, e.color || '#ff5c7a', null); }
      } else if (e.kind === 'impact') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - p) * 0.9;
        for (let k = 0; k < 2; k++) {
          const rq = (16 + p * 56) * (1 - k * 0.3);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, rq, rq * 0.6, 0, 0, Math.PI * 2);
          ctx.strokeStyle = k === 0 ? (e.color || '#fff') : '#fff'; ctx.lineWidth = (10 - k * 4) * (1 - p); ctx.stroke();
        }
        starBurst(e.x, e.y, 16 + p * 34, p * 1.5, e.color || '#fff', (1 - p) * 0.75, 8);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawOrbs(orbs, t) {
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      ctx.save();
      ctx.globalAlpha = 0.35; circ(o.x, o.y, o.r * 2.1, o.color); ctx.globalAlpha = 0.6; circ(o.x, o.y, o.r * 1.45, o.color); ctx.globalAlpha = 1;
      circ(o.x, o.y, o.r, o.color, OUT, 3.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 0.72, t * 3 + i, t * 3 + i + 2.2); ctx.stroke();
      circ(o.x - o.r * 0.3, o.y - o.r * 0.3, o.r * 0.35, '#fff');
      ctx.restore();
    }
  }

  function drawParticles(parts) {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.square) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 6); ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(popups) {
    for (let i = 0; i < popups.length; i++) {
      const p = popups[i];
      const q = clamp(p.t / p.dur, 0, 1);
      const popScale = p.t < 0.07 ? 0.5 + (p.t / 0.07) * 0.85 : p.t < 0.15 ? 1.35 - ((p.t - 0.07) / 0.08) * 0.35 : 1;
      let alpha = 1;
      if (q > 0.72) alpha = 1 - (q - 0.72) / 0.28;
      const y = p.y - p.rise * Math.pow(q, 0.65);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x + (p.drift || 0) * q, y);
      ctx.scale(popScale, popScale);
      ctx.rotate((p.tilt || 0));
      const size = p.size;
      const font = '900 ' + size + 'px ' + FONT;
      ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const mainCol = p.color || '#fff36b';
      if (p.crit) {
        // v7: 크리티컬 별 폭발 버스트 + 두꺼운 외곽선 + 황금 그라데이션
        const burstP = clamp(p.t / 0.28, 0, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        starBurst(0, 0, size * (1.1 + burstP * 0.85), p.t * 3, '#ffd24a', (1 - q) * (1 - burstP * 0.55) * 0.95, 12);
        starBurst(0, 0, size * (0.75 + burstP * 0.45), -p.t * 2.2, '#ffffff', (1 - q) * 0.55, 8);
        for (let k = 0; k < 5; k++) {
          const a = k * 1.256 + p.t * 4;
          star4(Math.cos(a) * size * (1.05 + burstP * 0.75), Math.sin(a) * size * (0.72 + burstP * 0.5), 6 + (k % 2) * 3, p.t * 5 + k, k % 2 ? '#fff' : '#ffd24a', null);
        }
        ctx.restore();
        ctx.fillStyle = 'rgba(20,6,0,0.55)'; ctx.fillText(p.text, size * 0.06, size * 0.09);
        ctx.strokeStyle = '#2a0500'; ctx.lineWidth = size * 0.36; ctx.strokeText(p.text, 0, 0);
        ctx.strokeStyle = '#ffb01c'; ctx.lineWidth = size * 0.2; ctx.strokeText(p.text, 0, 0);
        ctx.strokeStyle = '#fff2a0'; ctx.lineWidth = size * 0.08; ctx.strokeText(p.text, 0, 0);
        const grad = ctx.createLinearGradient(0, -size * 0.55, 0, size * 0.55);
        grad.addColorStop(0, '#fffbe0'); grad.addColorStop(0.35, mainCol); grad.addColorStop(0.75, '#ff7a1a'); grad.addColorStop(1, '#c22a00');
        ctx.fillStyle = grad; ctx.fillText(p.text, 0, 0);
        if (p.label) {
          ctx.font = '900 ' + Math.round(size * 0.42) + 'px ' + FONT;
          ctx.strokeStyle = '#2a0500'; ctx.lineWidth = 8; ctx.strokeText(p.label, 0, -size * 0.76);
          const lg = ctx.createLinearGradient(0, -size * 0.95, 0, -size * 0.6);
          lg.addColorStop(0, '#fffbe0'); lg.addColorStop(0.55, '#ffe066'); lg.addColorStop(1, '#ff9a1c');
          ctx.fillStyle = lg; ctx.fillText(p.label, 0, -size * 0.76);
        }
      } else {
        ctx.fillStyle = 'rgba(10,6,20,0.45)'; ctx.fillText(p.text, size * 0.055, size * 0.08);
        ctx.strokeStyle = p.stroke || '#1e162e'; ctx.lineWidth = size * 0.32; ctx.strokeText(p.text, 0, 0);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = size * 0.14; ctx.strokeText(p.text, 0, 0);
        ctx.strokeStyle = p.stroke || '#1e162e'; ctx.lineWidth = size * 0.22; ctx.strokeText(p.text, 0, 0);
        if (size >= 26) {
          const grad = ctx.createLinearGradient(0, -size * 0.52, 0, size * 0.52);
          grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, mainCol); grad.addColorStop(1, shade(mainCol, -0.32));
          ctx.fillStyle = grad; ctx.fillText(p.text, 0, 0);
        } else { ctx.fillStyle = mainCol; ctx.fillText(p.text, 0, 0); }
      }
      ctx.restore();
    }
  }

  /* ------------------------------------------------------- world label */
  function drawTrainingArea(zone, t, stats) {
    const r = zone.trainingRect;
    if (!r) return;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(r.x, r.y, r.w, r.h, 6); ctx.fill();
    ctx.strokeStyle = '#6b3f22'; ctx.lineWidth = 9; ctx.setLineDash([30, 18]);
    ctx.lineJoin = 'miter';
    rr(r.x, r.y, r.w, r.h, 6); ctx.stroke();
    ctx.setLineDash([]);
    // corner posts
    [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]].forEach(function (c) {
      rr(c[0] - 8, c[1] - 34, 16, 40, 5); fillStroke('#8a5a34', OUT, 3.5);
      circ(c[0], c[1] - 38, 8, '#ffd24a', OUT, 3);
    });
    // title
    txt('수련광장 (안전지대)', r.x + r.w / 2, r.y - 26, 34, '#fffbe8', OUT, 'center', 9);
    // stats banner
    if (stats.total > 0) {
      const s1 = '누적 ' + fmtNum(stats.total) + '  ·  DPS ' + fmtNum(stats.dps);
      ctx.save();
      ctx.font = '900 30px ' + FONT;
      const tw = ctx.measureText(s1).width + 46;
      rr(r.x + r.w / 2 - tw / 2, r.y + 12, tw, 44, 22); fillStroke('rgba(20,18,36,0.72)', OUT, 3);
      ctx.restore();
      txt(s1, r.x + r.w / 2, r.y + 35, 30, '#ffe066', OUT, 'center', 7);
      txt('최고 DPS ' + fmtNum(stats.best || stats.dps), r.x + r.w / 2, r.y + 72, 18, '#ffffff', OUT, 'center', 5);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------- v7: ponds / decals / god rays */
  function drawPonds(zone, t) {
    if (!zone.ponds || !zone.ponds.length) return;
    for (let i = 0; i < zone.ponds.length; i++) {
      const p = zone.ponds[i];
      if (p.x < camX - 220 || p.x > camX + viewW + 220 || p.y < camY - 160 || p.y > camY + viewH + 160) continue;
      ctx.save(); ctx.translate(p.x, p.y);
      const bank = ctx.createRadialGradient(0, 0, p.rx * 0.7, 0, 0, p.rx * 1.18);
      bank.addColorStop(0, 'rgba(28,48,24,0.55)'); bank.addColorStop(0.75, 'rgba(40,70,32,0.35)'); bank.addColorStop(1, 'rgba(40,70,32,0)');
      ctx.fillStyle = bank; ctx.beginPath(); ctx.ellipse(0, 2, p.rx * 1.18, p.ry * 1.24, 0, 0, Math.PI * 2); ctx.fill();
      const wg = ctx.createLinearGradient(0, -p.ry, 0, p.ry);
      wg.addColorStop(0, '#a8f0ff'); wg.addColorStop(0.35, '#4fb8e8'); wg.addColorStop(0.75, '#2f86c8'); wg.addColorStop(1, '#1e5a96');
      ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fillStyle = wg; ctx.fill();
      ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -2, p.rx * 0.9, p.ry * 0.82, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(10,40,70,0.35)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, p.rx - 4, p.ry - 4, 0, 0, Math.PI * 2); ctx.clip();
      for (let k = 0; k < 5; k++) {
        const phase = ((t * 0.45 + k * 0.2) % 1);
        const rx0 = p.rx * (0.15 + phase * 0.85), ry0 = p.ry * (0.15 + phase * 0.85);
        ctx.beginPath(); ctx.ellipse(-p.rx * 0.2 + k * 12, 0, rx0, ry0, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.38 * (1 - phase)).toFixed(3) + ')'; ctx.lineWidth = 2.2; ctx.stroke();
      }
      for (let k = 0; k < 6; k++) {
        const sx = -p.rx * 0.7 + k * (p.rx * 1.4 / 5) + Math.sin(t * 1.3 + k) * 8;
        const sy = Math.sin(t * 2.2 + k * 1.7) * p.ry * 0.4;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + Math.sin(t * 3 + k) * 0.1).toFixed(3) + ')'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx - 12, sy); ctx.quadraticCurveTo(sx, sy - 3, sx + 12, sy); ctx.stroke();
      }
      [[-p.rx * 0.45, p.ry * 0.15, 15], [p.rx * 0.35, -p.ry * 0.2, 12], [p.rx * 0.1, p.ry * 0.38, 10]].forEach(function (lp, idx) {
        ctx.save(); ctx.translate(lp[0], lp[1] + Math.sin(t * 1.6 + idx) * 1.5); ctx.rotate(Math.sin(t + idx) * 0.08);
        ctx.beginPath(); ctx.arc(0, 0, lp[2], 0.35, Math.PI * 2 - 0.2); ctx.closePath();
        ctx.fillStyle = idx === 1 ? '#5cc06a' : '#4aa85a'; ctx.fill(); ctx.strokeStyle = '#2a6a34'; ctx.lineWidth = 2; ctx.stroke();
        if (idx === 0) { for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 - 0.6; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 5, 2.5, a, 0, Math.PI * 2); ctx.fillStyle = k % 2 ? '#ffd6e8' : '#fff0f6'; ctx.fill(); } circ(0, 0, 2.6, '#ffe066'); }
        ctx.restore();
      });
      for (let k = 0; k < 4; k++) { const a = t * 0.8 + k * 1.9; star4(Math.cos(a) * p.rx * 0.6, Math.sin(a * 1.4) * p.ry * 0.5, 3 + (k % 2) * 1.5, t * 2 + k, '#ffffff', null); }
      ctx.restore();
      [[-p.rx * 0.88, p.ry * 0.25, 10], [p.rx * 0.82, p.ry * 0.32, 8], [-p.rx * 0.5, p.ry * 0.8, 9], [p.rx * 0.4, -p.ry * 0.78, 7]].forEach(function (st) {
        ell(st[0], st[1], st[2], st[2] * 0.62, '#a8b0bc', OUT, 2); ell(st[0] - st[2] * 0.2, st[1] - st[2] * 0.22, st[2] * 0.4, st[2] * 0.2, 'rgba(255,255,255,0.5)');
      });
      ctx.restore();
    }
  }

  function drawDecals(decals) {
    if (!decals || !decals.length) return;
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i]; const q = clamp(d.t / d.dur, 0, 1); const a = q < 0.12 ? q / 0.12 : (1 - (q - 0.12) / 0.88);
      ctx.save();
      if (d.kind === 'rune') {
        spellCircle(d.x, d.y, d.radius || 80, d.color || '#ffd24a', (d.t * 1.8) + (d.rot || 0), 0.85 * a, { squash: 0.62, ticks: 14, sides: 6 });
      } else if (d.kind === 'scorch') {
        ctx.translate(d.x, d.y); ctx.globalAlpha = 0.55 * a;
        const R0 = d.radius || 90;
        const g = ctx.createRadialGradient(0, 0, R0 * 0.08, 0, 0, R0);
        g.addColorStop(0, 'rgba(20,12,18,0.85)'); g.addColorStop(0.45, 'rgba(30,18,24,0.5)'); g.addColorStop(0.8, rgbaOf(d.color || '#ff8a3c', 0.28)); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, R0, R0 * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgbaOf(d.color || '#ff8a3c', 0.5); ctx.lineWidth = 2.4; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.ellipse(0, 0, R0 * 0.7, R0 * 0.43, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(10,6,12,0.55)'; ctx.lineWidth = 2;
        for (let k = 0; k < 7; k++) { const ang = k * 0.9 + (d.seed || 0); ctx.beginPath(); ctx.moveTo(Math.cos(ang) * R0 * 0.15, Math.sin(ang) * R0 * 0.1); ctx.lineTo(Math.cos(ang) * R0 * 0.78, Math.sin(ang) * R0 * 0.47); ctx.stroke(); }
      }
      ctx.restore();
    }
  }

  function drawGodRays(zone, t) {
    if (fxLevel <= 0.05) return;
    const kind = zone.kind;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const warm = kind === 'final' ? ['rgba(255,70,80,0.08)', 'rgba(255,140,90,0.05)'] :
                 kind === 'boss' ? ['rgba(125,242,208,0.075)', 'rgba(255,220,130,0.05)'] :
                 kind === 'pvp' ? ['rgba(255,150,200,0.07)', 'rgba(255,220,130,0.055)'] :
                 ['rgba(255,246,200,0.085)', 'rgba(170,240,255,0.05)'];
    for (let i = 0; i < 4; i++) {
      const bx = (vw * (0.12 + i * 0.27) + Math.sin(t * 0.22 + i * 1.7) * 70) % (vw + 260) - 130;
      const bw = 90 + i * 48;
      const skew = 220 + i * 30;
      const grad = ctx.createLinearGradient(bx, 0, bx + skew * 0.55, vh);
      grad.addColorStop(0, warm[i % 2]); grad.addColorStop(0.55, warm[(i + 1) % 2]); grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(bx, -20); ctx.lineTo(bx + bw, -20); ctx.lineTo(bx + bw * 1.7 + skew, vh + 20); ctx.lineTo(bx + skew + bw * 0.4, vh + 20); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------ ambient */
  function drawAmbient(flavor, t, zoneKind) {
    if (fxLevel <= 0.05) return;
    ctx.save();
    const n = Math.round((zoneKind === 'final' || zoneKind === 'boss' ? 46 : 38) * fxLevel);
    for (let i = 0; i < n; i++) {
      const seedx = (i * 0.6180339) % 1, seedy = (i * 0.381966) % 1;
      let x, y;
      if (flavor === 'leaf' && zoneKind !== 'final' && zoneKind !== 'boss') {
        x = (seedx * vw + t * (18 + (i % 5) * 8)) % (vw + 60) - 30;
        y = (seedy * vh + Math.sin(t * 1.2 + i) * 30 + t * 22) % (vh + 40) - 20;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + i) * 1.2);
        ctx.fillStyle = ['#b5d86a', '#ffe066', '#8fd06a'][i % 3]; ctx.globalAlpha = 0.72;
        ctx.beginPath(); ctx.ellipse(0, 0, 7 + (i % 3), 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else if (flavor === 'petal' && zoneKind !== 'final' && zoneKind !== 'boss') {
        x = (seedx * vw * 1.4 + t * (24 + (i % 4) * 10) + Math.sin(t + i) * 40) % (vw + 80) - 40;
        y = (seedy * vh + t * (36 + (i % 6) * 8)) % (vh + 40) - 20;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + (i % 3) * 0.5) + i);
        ctx.fillStyle = ['#ffc0d6', '#ff9ac0', '#ffe0ec'][i % 3]; ctx.globalAlpha = 0.78;
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else if (zoneKind === 'final' || zoneKind === 'boss') {
        const col = zoneKind === 'final' ? ['#ff5c2a', '#ffd24a', '#ff3b3b'] : ['#7df2d0', '#a8ffe8', '#ffe066'];
        x = seedx * vw + Math.sin(t * 0.8 + i * 2) * 50;
        y = ((seedy * vh - t * (26 + (i % 4) * 12)) % (vh + 40) + vh + 40) % (vh + 40) - 20;
        const a = 0.5 + Math.sin(t * 4 + i * 1.7) * 0.4;
        ctx.globalAlpha = Math.max(0.05, a * 0.85);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 12 + (i % 3) * 6);
        g.addColorStop(0, col[i % 3]); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 12 + (i % 3) * 6, 0, Math.PI * 2); ctx.fill();
      } else {
        x = seedx * vw + Math.sin(t * 0.7 + i * 2) * 60;
        y = ((seedy * vh - t * (10 + (i % 4) * 6)) % (vh + 40) + vh + 40) % (vh + 40) - 20;
        const p = 0.5 + Math.sin(t * 3 + i * 1.7) * 0.4;
        ctx.globalAlpha = 0.5 * p + 0.18;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 14 + (i % 3) * 6);
        g.addColorStop(0, zoneKind === 'pvp' ? 'rgba(255,120,170,0.9)' : 'rgba(255,210,110,0.95)'); g.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 14 + (i % 3) * 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // v7: 반딧불이 · 별가루 레이어 (야외/안전지대/아레나)
    if (zoneKind !== 'final' && zoneKind !== 'boss') {
      for (let k = 0; k < 16; k++) {
        const sx = ((k * 0.6180339) % 1) * vw + Math.sin(t * 0.5 + k * 1.7) * 70;
        const sy = ((k * 0.381966) % 1) * vh + Math.cos(t * 0.42 + k) * 46;
        const pulse = 0.4 + Math.sin(t * 2.4 + k * 1.9) * 0.4;
        ctx.save(); ctx.globalAlpha = Math.max(0, pulse) * 0.75 * fxLevel;
        const fg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14 + (k % 3) * 5);
        fg.addColorStop(0, zoneKind === 'pvp' ? 'rgba(255,170,220,0.95)' : 'rgba(190,255,150,0.95)');
        fg.addColorStop(0.45, 'rgba(255,240,150,0.35)'); fg.addColorStop(1, 'rgba(255,220,100,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(sx, sy, 14 + (k % 3) * 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }

  /* ----------------------------------------------------------- minimaps */
  function drawZoneMap(cv, zone, info) {
    const c = cv.getContext('2d'); const w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h);
    const s = Math.min(w / zone.w, h / zone.h);
    const ox = (w - zone.w * s) / 2, oy = (h - zone.h * s) / 2;
    c.fillStyle = '#1c1830'; c.fillRect(0, 0, w, h);
    c.save(); c.translate(ox, oy); c.scale(s, s);
    c.fillStyle = zone.theme.ground; c.fillRect(0, 0, zone.w, zone.h);
    if (zone.arena) { c.beginPath(); c.ellipse(zone.arena.x, zone.arena.y, zone.arena.rx || 860, zone.arena.ry || 600, 0, 0, Math.PI * 2); c.fillStyle = zone.theme.groundAlt; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 14; c.stroke(); }
    if (zone.trainingRect) { const r = zone.trainingRect; c.strokeStyle = 'rgba(255,220,120,0.8)'; c.lineWidth = 16; c.setLineDash([70, 46]); c.strokeRect(r.x, r.y, r.w, r.h); c.setLineDash([]); }
    if (zone.school) { const o = zone.school; c.fillStyle = '#3f5a8a'; c.fillRect(o.x - o.w / 2, o.y - o.h / 2 - 60, o.w, o.h + 10); c.fillStyle = '#e8dcc4'; c.fillRect(o.x - o.w / 2 + 30, o.y - o.h / 2, o.w - 60, o.h - 20); }
    (zone.obstacles || []).forEach(function (o) {
      if (o.type === 'tree') { c.fillStyle = '#2f7d3a'; c.beginPath(); c.arc(o.x, o.y, 50 * (o.scale || 1), 0, Math.PI * 2); c.fill(); }
      else if (o.type === 'rock') { c.fillStyle = '#8a8f9a'; c.beginPath(); c.arc(o.x, o.y, 34, 0, Math.PI * 2); c.fill(); }
      else if (o.type === 'pillar') { c.fillStyle = '#b8b3c8'; c.fillRect(o.x - 30, o.y - 30, 60, 60); }
    });
    (zone.portals || []).forEach(function (pt) {
      c.beginPath(); c.arc(pt.x, pt.y, 74, 0, Math.PI * 2); c.fillStyle = pt.color; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 16; c.stroke();
      c.fillStyle = '#fff'; c.font = '900 150px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const lx = Math.max(220, Math.min(zone.w - 220, pt.x));
      c.lineWidth = 26; c.strokeStyle = '#0f0c1c'; c.strokeText(pt.label, lx, pt.y - 140); c.fillText(pt.label, lx, pt.y - 140);
    });
    (zone.npcs || []).forEach(function (n) {
      c.beginPath(); c.arc(n.x, n.y, 56, 0, Math.PI * 2); c.fillStyle = '#ffd24a'; c.fill(); c.strokeStyle = '#221a33'; c.lineWidth = 18; c.stroke();
      c.fillStyle = '#fff'; c.font = '900 120px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 24; c.strokeStyle = '#0f0c1c'; c.strokeText(n.roleShort || n.name, n.x, n.y - 120); c.fillText(n.roleShort || n.name, n.x, n.y - 120);
    });
    if (info && info.boss) { c.beginPath(); c.arc(info.boss.x, info.boss.y, 86, 0, Math.PI * 2); c.fillStyle = '#ff3b5c'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 16; c.stroke(); c.fillStyle = '#fff'; c.font = '900 120px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('☠', info.boss.x, info.boss.y + 6); }
    (info && info.dummies ? info.dummies : zone.dummies || []).forEach(function (d) { c.fillStyle = '#e8452a'; c.fillRect(d.x - 40, d.y - 40, 80, 80); });
    if (info && info.player) {
      const px = info.player.x, py = info.player.y;
      c.save(); c.translate(px, py); c.rotate((info.player.facing || 0) + Math.PI / 2);
      c.beginPath(); c.moveTo(0, -120); c.lineTo(86, 90); c.lineTo(0, 40); c.lineTo(-86, 90); c.closePath();
      c.fillStyle = '#7dff9a'; c.fill(); c.strokeStyle = '#0f2a14'; c.lineWidth = 22; c.stroke(); c.restore();
      c.beginPath(); c.arc(px, py, 170 + Math.sin((info.t || 0) * 5) * 20, 0, Math.PI * 2); c.strokeStyle = 'rgba(125,255,154,0.8)'; c.lineWidth = 14; c.stroke();
    }
    c.restore();
    c.strokeStyle = '#ffd24a'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  }

  function drawWorldMap(cv, serverId, curKind, zoneInfo) {
    const c = cv.getContext('2d'); const w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#151228'; c.fillRect(0, 0, w, h);
    const sv = SERVER_BY_ID[serverId];
    const nodes = [
      { kind: 'normal', x: w * 0.5, y: h * 0.16, icon: '🌳', c: '#57d06a', name: sv.zones.normal.name, sub: '일반 사냥터' },
      { kind: 'boss', x: w * 0.14, y: h * 0.5, icon: '👑', c: '#a35bff', name: sv.zones.boss.name, sub: '보스 · ' + (MONSTERS[sv.boss] ? MONSTERS[sv.boss].name : '') },
      { kind: 'safe', x: w * 0.5, y: h * 0.5, icon: '🏯', c: '#ffd24a', name: '김해 수련광장', sub: '안전지대 · 시작' },
      { kind: 'elite', x: w * 0.86, y: h * 0.5, icon: '⚔', c: '#ff8a3c', name: sv.zones.elite.name, sub: '엘리트 사냥터' },
      { kind: 'pvp', x: w * 0.22, y: h * 0.85, icon: '🏟', c: '#ff4f8a', name: '온라인 아레나', sub: 'PVP 대전' },
      { kind: 'final', x: w * 0.5, y: h * 0.85, icon: '🏫', c: '#ff3b3b', name: '김해구산중학교', sub: '최종 보스 · 극악' },
    ];
    const safe = nodes[2];
    nodes.forEach(function (n) {
      if (n.kind === 'safe') return;
      c.beginPath(); c.moveTo(safe.x, safe.y); c.lineTo(n.x, n.y);
      c.strokeStyle = 'rgba(255,214,110,0.45)'; c.lineWidth = 3; c.setLineDash([8, 8]); c.stroke(); c.setLineDash([]);
    });
    nodes.forEach(function (n) {
      const cur = n.kind === curKind;
      c.beginPath(); c.arc(n.x, n.y, cur ? 40 : 32, 0, Math.PI * 2);
      c.fillStyle = cur ? n.c : '#221c3c'; c.fill();
      c.strokeStyle = cur ? '#fff' : n.c; c.lineWidth = cur ? 5 : 3; c.stroke();
      c.font = '26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n.icon, n.x, n.y + 1);
      c.font = '800 14px sans-serif'; c.fillStyle = cur ? '#fff' : '#e8e0ff'; c.fillText(n.name, n.x, n.y + (cur ? 58 : 50));
      c.font = '700 11px sans-serif'; c.fillStyle = n.c; c.fillText(n.sub, n.x, n.y + (cur ? 74 : 66));
    });
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = '800 13px sans-serif'; c.textAlign = 'left';
    c.fillText('🌐 ' + sv.title + ' ' + sv.name + ' — 모든 서버 캐릭터 데이터 100% 공유', 12, 22);
    c.strokeStyle = '#ffcf3f'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
  }

  /* ============================================================ MAIN */
  function render(v) {
    if (!ctx) return;
    const zone = v.zone, t = v.t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    // background gutter
    ctx.fillStyle = shade(zone.theme.ground, -0.35);
    ctx.fillRect(0, 0, vw, vh);

    // camera
    let cx, cy;
    if (viewW >= zone.w) cx = (zone.w - viewW) / 2; else cx = clamp(v.player.x - viewW / 2, 0, zone.w - viewW);
    const focusY = v.focusY !== undefined ? v.focusY : v.player.y;
    if (viewH >= zone.h) cy = (zone.h - viewH) / 2; else cy = clamp(focusY - viewH * 0.54, 0, zone.h - viewH);
    camX = lerp(v.cam ? v.cam.x : cx, cx, 0.18); camY = lerp(v.cam ? v.cam.y : cy, cy, 0.18);
    if (Math.abs(camX - cx) > 400) camX = cx;
    if (Math.abs(camY - cy) > 400) camY = cy;
    v.cam = { x: camX, y: camY };

    const shx = v.shake ? (Math.random() - 0.5) * v.shake : 0;
    const shy = v.shake ? (Math.random() - 0.5) * v.shake : 0;
    ctx.save();
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (-camX + shx) * dpr * scale, (-camY + shy) * dpr * scale);

    drawGround(zone);
    drawTufts(zone, t);
    drawPonds(zone, t);
    if (v.decals && v.decals.length) drawDecals(v.decals);
    if (zone.kind === 'safe') drawTrainingArea(zone, t, v.dummyStats || { total: 0, dps: 0 });

    // portals below actors
    (zone.portals || []).forEach(function (p) { drawPortal(p, t, v.activePortal === p.id); });

    // y-sorted world
    const items = [];
    (zone.obstacles || []).forEach(function (o) {
      if (o.type === 'npc') return;
      items.push({ y: o.y, o: o, type: 'obs' });
    });
    (zone.props || []).forEach(function (pr) {
      if (pr.type === 'school') items.push({ y: pr.y, type: 'school', o: pr });
      else if (pr.type === 'desk') items.push({ y: pr.y, type: 'desk', o: pr });
    });
    (zone.npcs || []).forEach(function (n) {
      const m = v.npcMarkers ? v.npcMarkers[n.id] : null;
      items.push({ y: n.y + 30, type: 'npc', n: n, marker: m });
    });
    (v.dummies || []).forEach(function (d) { items.push({ y: d.y, type: 'dummy', d: d }); });
    (v.adventurers || []).forEach(function (a) { items.push({ y: a.y, type: 'adv', a: a }); });
    (v.enemies || []).forEach(function (e) { if (e.deadT <= 0 && e.spawnT < 0.3) items.push({ y: e.y, type: 'enemy', e: e }); });
    items.push({ y: v.player.y, type: 'player' });
    if (v.pet && v.pet.def) items.push({ y: v.pet.y + 1, type: 'pet', p: v.pet });

    items.sort(function (a, b) { return a.y - b.y; });

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type === 'obs') {
        const o = it.o;
        if (o.type === 'tree') drawTree(o, zone, t);
        else if (o.type === 'rock') drawRock(o);
        else if (o.type === 'bush') drawBush(o, t);
        else if (o.type === 'pillar') drawPillar(o, t);
      } else if (it.type === 'school') {
        drawSchoolBuilding(it.o, t);
      } else if (it.type === 'desk') {
        drawDesk(it.o);
      } else if (it.type === 'npc') {
        drawNPC(it.n, t, it.marker);
      } else if (it.type === 'dummy') {
        drawDummy(it.d, t);
      } else if (it.type === 'adv') {
        drawAdventurer(it.a, t);
        if (it.a.pet && PET_BY_ID[it.a.pet]) {
          const pd = PET_BY_ID[it.a.pet]; const dr = it.a.dir || 1;
          drawPet(pd, it.a.x - 42 * dr, it.a.y + 4, t, dr);
        }
      } else if (it.type === 'enemy') {
        drawMonster(it.e, t);
      } else if (it.type === 'pet') {
        drawPet(it.p.def, it.p.x, it.p.y, t, it.p.dir);
      } else if (it.type === 'player') {
        const p = v.player;
        // enemy attack telegraphs under player? drawn in effects
        if (p.invulnT > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.55;
        if (p.doge) drawDogeAura(p.x, p.y, t, 1);
        drawChibi(p.node, p.x, p.y, p.dir, t, {
          moving: p.moving, stage: p.stage, attack: p.attackAnim > 0 ? 1 - p.attackAnim / p.attackDur : 0,
          colors: p.hurtT > 0 ? { skin: '#ffb0b0', hair: '#3a2a20' } : null,
        });
        ctx.globalAlpha = 1;
        // shield bubble
        if (p.shield > 0) {
          ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.1;
          ctx.beginPath(); ctx.ellipse(p.x, p.y - 40, 52, 62, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(120,200,255,0.35)'; ctx.fill();
          ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 5; ctx.stroke();
          ctx.restore();
        }
        // pet flying back to player when far
        if (v.pet && v.pet.def) {
          // connector sparkle
          ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = PET_TIERS[v.pet.def.tier].color; ctx.lineWidth = 3; ctx.setLineDash([2, 10]);
          ctx.beginPath(); ctx.moveTo(p.x, p.y - 20); ctx.lineTo(v.pet.x, v.pet.y - 20); ctx.stroke(); ctx.restore();
        }
      }
    }

    // effects (world space)
    drawEffects(v.effects || [], t);
    drawOrbs(v.orbs || [], t);
    drawParticles(v.particles || []);

    const p = v.player;
    if (fxLevel > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const L = ctx.createRadialGradient(p.x, p.y - 40, 6, p.x, p.y - 40, 190);
      L.addColorStop(0, 'rgba(255,236,170,0.16)'); L.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = L; ctx.beginPath(); ctx.ellipse(p.x, p.y - 30, 190, 120, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const dx = ((t * (10 + i * 5) + i * 420) % (viewW + 400)) + camX - 200, dy = camY + viewH * (0.2 + i * 0.18) + Math.sin(t * 0.6 + i) * 30;
        const G = ctx.createRadialGradient(dx, dy, 0, dx, dy, 130 + i * 26);
        G.addColorStop(0, 'rgba(255,246,190,0.085)'); G.addColorStop(1, 'rgba(255,246,190,0)');
        ctx.fillStyle = G; ctx.beginPath(); ctx.ellipse(dx, dy, 130 + i * 26, (130 + i * 26) * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (p.caracal) drawCaracalOrbit(p.x, p.y, p.dir, t, 1);
    if (p.doge) drawDogeOrbit(p.x, p.y, p.dir, t, 1);
    txt(p.node.name, p.x, p.y - 108, 17, p.node.color, OUT, 'center', 5);
    txt(p.name, p.x, p.y - 90, 19, '#fff', OUT, 'center', 5.5);

    drawPopups(v.popups || []);

    ctx.restore();

    // screen-space overlays
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // ambient + v7 god rays
    drawGodRays(zone, t);
    drawAmbient(SERVER_BY_ID[zone.serverId].flavor, t, zone.kind);
    // hurt vignette
    if (v.player.hurtT > 0) {
      const a = Math.min(0.4, v.player.hurtT * 1.4);
      const g = ctx.createRadialGradient(vw / 2, vh / 2, vh * 0.3, vw / 2, vh / 2, vh * 0.75);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, 'rgba(255,0,30,' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    }
    // white flash
    if (v.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.85, v.flash) + ')';
      ctx.fillRect(0, 0, vw, vh);
    }
    // soft vignette
    const vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.45, vw / 2, vh / 2, Math.max(vw, vh) * 0.78);
    vg.addColorStop(0, 'rgba(10,10,25,0)'); vg.addColorStop(1, 'rgba(10,10,25,0.3)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
  }

  return {
    setup: setup, resize: resize, render: render, previewJob: previewJob, previewPet: previewPet, setFx: setFx, drawZoneMap: drawZoneMap, drawWorldMap: drawWorldMap, drawCaracalOrbit: drawCaracalOrbit, drawDogeAura: drawDogeAura, drawDogeOrbit: drawDogeOrbit, get caracalReady() { return caracalReady; }, get dogeReady() { return dogeReady; }, get bossReady() { return bossReady; },
    get scale() { return scale; }, get viewW() { return viewW; }, get viewH() { return viewH; },
    worldToScreen: function (x, y) { return { x: (x - camX) * scale, y: (y - camY) * scale }; },
    screenToWorld: function (x, y) { return { x: x / scale + camX, y: y / scale + camY }; },
    get vw() { return vw; }, get vh() { return vh; },
  };
})();
