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
  let groundCanvas = null, groundKey = '', groundGS = 1;
  let fxLevel = 1;
  let quality = 'high';
  /* v8: 품질 설정 — low: 발광/그림자 최소화 + DPR 1, medium: 부분, high: 전체 */
  function blur(v) {
    if (quality === 'low' || fxLevel <= 0.02) { ctx.shadowBlur = 0; return; }
    ctx.shadowBlur = v * (quality === 'medium' ? 0.5 : 1);
  }
  function setQuality(q) {
    quality = (q === 'low' || q === 'medium') ? q : 'high';
    if (typeof clearSprCaches === 'function') clearSprCaches();
    if (canvas) resize();
  }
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
      caracalImg.src = 'assets/caracal-acc.png?v=16';
      dogeImg = new Image();
      dogeImg.onload = function () { dogeReady = true; };
      dogeImg.src = 'assets/doge-acc.png?v=16';
      [['suroKing', 'assets/boss-suroking.png?v=16'], ['gosanLord', 'assets/boss-gosan.png?v=16']].forEach(function (bp) {
        const im = new Image();
        im.onload = function () { bossReady[bp[0]] = true; };
        im.src = bp[1]; bossImg[bp[0]] = im;
      });
    } catch (e) { /* ignore */ }
    resize();
  }
  function setFx(level) { const nf = Math.max(0, Math.min(1, level)); if ((nf > 0.05) !== (fxLevel > 0.05)) { if (typeof clearSprCaches === 'function') clearSprCaches(); } fxLevel = nf; }

  function resize() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    vw = Math.max(200, Math.round(canvas.clientWidth || r.width || window.innerWidth));
    vh = Math.max(200, Math.round(canvas.clientHeight || r.height || window.innerHeight));
    const cap = quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2;
    dpr = Math.min(cap, window.devicePixelRatio || 1);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    vignetteCv = null; vignetteKey = '';
    computeScale();
  }

  function computeScale() {
    // v8: 세로(portrait) 모드에서 카메라를 살짝 축소해 주변 몬스터·지형이 더 넓게 보이도록!
    const aspect = vw / vh;
    if (aspect >= 1.05) scale = clamp(Math.min(vh / 540, vw / 960), 0.62, 1.2);
    else scale = clamp(Math.min(vw / 510, vh / 900), 0.5, 1.02);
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
  /* v8.3: 임의의 2D context(g)용 둥근 사각형 경로 헬퍼 (지면 캐시 캔버스용) */
  function rrPath(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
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
    const a0 = (alpha === undefined ? 0.85 : alpha) * Math.max(0.15, fxLevel);
    ctx.globalAlpha = a0;
    const squash = opts.squash === undefined ? 0.68 : opts.squash;
    if (fxLevel > 0.05) {
      /* v8.3: shadowBlur 대신 캐시 글로우 스탬프 — 모바일 고품질에서도 빠른 발광 */
      drawGlow(0, 0, r * (1.18 + 0.1 * fxLevel), r * squash * (1.3 + 0.15 * fxLevel), color, '0:0.55;0.55:0.2;1:0', Math.min(1, a0 * 0.9 * fxLevel) * alphaOf(color, 1), true);
      ctx.globalAlpha = a0;
    }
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

  /* =========================================================================
     v8.3 (Round 3) — 모바일 60fps 최적화 인프라
     · SPR: 정적 오브젝트(나무·NPC·건물 등)를 오프스크린 캔버스에 1회 구워 drawImage 1회로 그린다.
     · GLOW: 매 프레임 만들던 방사형 그라데이션을 96px 스탬프로 캐시해 drawImage 로 대체.
     · 정적 아이템 목록 캐시 + 뷰포트 컬링으로 화면 밖 오브젝트 드로잉을 제거.
     ========================================================================= */
  const SPR = new Map();
  const GLOW = new Map();
  let lastSprZone = '';
  const ITEM_POOL = [];
  let vignetteCv = null, vignetteKey = '';
  function bscale() { return clamp(dpr * scale, 1, 2); }
  function rgbOf(col) {
    if (!col) return null;
    const s = String(col).trim();
    if (s[0] === '#') {
      let h = s.slice(1); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16); if (isNaN(n)) return null;
      return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
    }
    const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
    if (m) return Math.round(+m[1]) + ',' + Math.round(+m[2]) + ',' + Math.round(+m[3]);
    return null;
  }
  function alphaOf(col, dflt) {
    const m = String(col || '').match(/rgba\(\s*[\d.]+[,\s]+[\d.]+[,\s]+[\d.]+[,\s/]+([\d.]+)\s*\)/);
    return m ? +m[1] : (dflt === undefined ? 1 : dflt);
  }
  function glowSprite(rgb, stops) {
    const key = rgb + '|' + stops;
    let cv = GLOW.get(key);
    if (cv) return cv;
    const S = 96; cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    const pairs = stops.split(';');
    for (let i = 0; i < pairs.length; i++) { const kv = pairs[i].split(':'); gr.addColorStop(+kv[0], 'rgba(' + rgb + ',' + kv[1] + ')'); }
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    GLOW.set(key, cv);
    return cv;
  }
  function drawGlow(x, y, rx, ry, color, stops, alpha, lighter) {
    const rgb = rgbOf(color); if (!rgb) return;
    const s = glowSprite(rgb, stops || '0:1;1:0');
    const oldA = ctx.globalAlpha;
    if (lighter) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; }
    ctx.globalAlpha = oldA * (alpha === undefined ? 1 : alpha);
    ctx.drawImage(s, x - rx, y - ry, rx * 2, ry * 2);
    if (lighter) ctx.restore(); else ctx.globalAlpha = oldA;
  }
  function getSpr(key, w, h, drawFn, ax, ay) {
    const bs = bscale();
    const k2 = key + '|' + quality + '|' + Math.round(bs * 100) + '|' + (fxLevel > 0.05 ? 1 : 0);
    let s = SPR.get(k2);
    if (s) return s;
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * bs)); cv.height = Math.max(1, Math.ceil(h * bs));
    const c = cv.getContext('2d');
    const oldCtx = ctx, oldCanvas = canvas, oldCamX = camX, oldCamY = camY;
    ctx = c; canvas = cv;
    try { c.setTransform(bs, 0, 0, bs, 0, 0); c.translate(-ax, -ay); drawFn(); } catch (e) { /* ignore bake error */ }
    ctx = oldCtx; canvas = oldCanvas; camX = oldCamX; camY = oldCamY;
    s = { cv: cv, ax: ax, ay: ay, w: w, h: h };
    SPR.set(k2, s);
    return s;
  }
  function clearSprCaches() { SPR.clear(); lastSprZone = ''; vignetteCv = null; vignetteKey = ''; }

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

  /* v8.5: 업적 & 도감 — 몬스터/보스 도감 카드용 미니 프리뷰 */
  function previewMonster(cv, def, t) {
    if (!cv || !cv.getContext || !def) return;
    const c = cv.getContext('2d');
    const oldCtx = ctx, oldCanvas = canvas;
    const w = cv.width, h = cv.height;
    ctx = c; canvas = cv;
    c.clearRect(0, 0, w, h);
    const tier = def.tier || 'normal';
    const glow = tier === 'boss' ? 'rgba(255,70,100,0.42)' : tier === 'elite' ? 'rgba(255,180,50,0.38)' : 'rgba(120,205,115,0.32)';
    const g = c.createRadialGradient(w / 2, h * 0.58, 4, w / 2, h * 0.58, Math.min(w, h) * 0.62);
    g.addColorStop(0, glow); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.9);
    const s = tier === 'boss' ? Math.min(w / 250, h / 215) : Math.min(w / 140, h / 128);
    c.scale(s, s);
    drawMonster({ def: def, x: 0, y: 0, facing: 1, state: 'idle', stateT: 0, hitKick: 0, spawnT: 0, deadT: 0, uid: 2, phase: 1, animT: Math.random() * 5, preview: true }, t || 0);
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
    // v8.3: 생동감 있는 캐릭터 애니메이션 — 공격 시 몸을 앞으로 내지고 살짝 기울이는 자세
    const lunge = o.attack ? Math.sin(Math.min(1, o.attack) * Math.PI) : 0;
    if (lunge > 0.001) { ctx.translate(flip * lunge * 6.5, -lunge * 1.5); ctx.rotate(flip * lunge * 0.055); }

    // aura under feet
    if (aura && !o.noAura) {
      const pulse = 0.75 + Math.sin(t * 4) * 0.15;
      drawGlow(0, -4, 54 * pulse, 22 * pulse, aura, '0:1;1:0', 0.85 * alphaOf(aura, 1), false);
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

    // v7: 다층 접지 그림자 + 림라이트 글로우 (v8.3: 캐시 글로우 스탬프)
    drawGlow(0, 3, 36, 12, '#060914', '0:0.48;0.55:0.24;1:0', 1, false);
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 7, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(4,8,18,0.36)'; ctx.fill();
    if (!o.noAura && fxLevel > 0.05) {
      drawGlow(0, -54, 54, 64, node.color, '0:0.26;0.55:0.11;1:0', 1, true);
    }

    // v3: 전직 단계별 화려해지는 오라 링 · 룬 서클 · 에너지 날개
    if (!o.noAura && stage >= 1) {
      const pulse = 0.86 + Math.sin(t * 3.4) * 0.12;
      ctx.save();
      if (fxLevel > 0.05) { ctx.globalAlpha = 0.3; ctx.strokeStyle = node.color; ctx.lineWidth = 9 + stage * 2; ctx.beginPath(); ctx.ellipse(0, -2, (34 + stage * 6) * pulse, (13 + stage * 2.4) * pulse, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = stage >= 3 ? '#fff0a8' : node.color; ctx.lineWidth = 2.6 + stage * 0.8;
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
        ctx.save(); if (fxLevel > 0.05) drawGlow(0, -96 - bob, 34, 34, '#ffd24a', '0:0.4;1:0', 0.8, true);
        ctx.globalAlpha = 0.8; ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3;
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
    // v8.3: 모든 직업 공통 살랑이는 옷자락 (게임플레이 중 호흡·이동에 맞춰 흔들림)
    if (!o.noAura) {
      const hemS = Math.sin(t * 3.1 + ((o.seed || 0) * 1.3)) * (moving ? 4.6 : 2.2);
      const hemC = stage >= 2 ? shade(node.color, -0.2) : outfit2;
      ctx.save(); ctx.translate(-flip * 9, -30 - bob * 0.5);
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-flip * 17 - 4, 12 + hemS * 0.3, -flip * (15 + Math.abs(hemS) * 0.7), 24 + hemS);
      ctx.quadraticCurveTo(-flip * 6, 17, 5, 2); ctx.closePath();
      fillStroke(linGrad(0, 0, 0, 24 + hemS, [[0, shade(hemC, 0.25)], [1, shade(hemC, -0.3)]]), OUT, 2.6);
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

    // v8: 풍성한 뒷머리 (마법사 · 힐러 · 소환사 · 음유시인 · 후드 직업)
    if (hasLongHair(node)) drawBackHair(node, flip, t, bob, moving, hair, stage);
    // ---- legs
    ctx.save();
    ctx.translate(0, -bob);
    const breathe = 1 + Math.sin(t * 2.35 + ((o.seed || 0) * 0.9)) * 0.016; // v8.3: 고요히 들숨날숨
    ctx.translate(0, 16); ctx.scale(1, breathe); ctx.translate(0, -16);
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
    // v8: 직업별 고퀄리티 갑옷 · 로브 · 코트 · 장식 (12직업 전용)
    drawJobGear(node, flip, t, stage, bob, moving, weapon, outfit, outfit2, skin);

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
  function drawWukongExtras(k, flip, t, bob, moving, o) {
    ctx.save();
    ctx.translate(0, -bob);
    // 원숭이 꼬리 (뒤로 길게 곡선 + 금빛 끝)
    const sway = Math.sin(t * 3.4 + (moving ? t * 4 : 0)) * 6;
    ctx.save();
    ctx.strokeStyle = OUT; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-flip * 14, -20); ctx.bezierCurveTo(-flip * 46, -14, -flip * 58, -52 + sway * 0.4, -flip * 44, -70 + sway); ctx.stroke();
    ctx.strokeStyle = '#b8641e'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-flip * 14, -20); ctx.bezierCurveTo(-flip * 46, -14, -flip * 58, -52 + sway * 0.4, -flip * 44, -70 + sway); ctx.stroke();
    ctx.strokeStyle = '#ffcf6a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-flip * 20, -22); ctx.bezierCurveTo(-flip * 46, -18, -flip * 56, -50 + sway * 0.4, -flip * 45, -66 + sway); ctx.stroke();
    ctx.restore();
    // 혼천능(붉은 띠) — 양쪽으로 흩날리는 긴 띠
    for (let sd = 0; sd < 2; sd++) {
      const dp = sd * 1.7;
      const w1 = Math.sin(t * 5 + dp) * 8, w2 = Math.cos(t * 4 + dp) * 10;
      ctx.save();
      ctx.translate(-flip * 6, -30);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-flip * 22, 6 + w1 * 0.4, -flip * 36, 24 + w2, -flip * (46 + sd * 10), 18 + w1 + sd * 6);
      ctx.bezierCurveTo(-flip * 36, 30 + w2, -flip * 22, 16 + w1 * 0.5, 0, 9);
      ctx.closePath();
      fillStroke(linGrad(0, 0, -flip * 50, 24, [[0, '#ffcf4a'], [0.5, '#e8452a'], [1, '#8a1a12']]), OUT, 2.6);
      ctx.restore();
    }
    // 금사슬 갑옷 흉갑 + 어깨 견갑
    rr(-17, -44, 34, 13, 5); fillStroke(linGrad(0, -44, 0, -31, [[0, '#fff0a0'], [0.5, '#ffc93c'], [1, '#c47a14']]), OUT, 2.4);
    ctx.save(); ctx.strokeStyle = 'rgba(140,80,10,0.55)'; ctx.lineWidth = 1.4;
    for (let r = 0; r < 2; r++) for (let cidx = 0; cidx < 4; cidx++) { ctx.beginPath(); ctx.arc(-11 + cidx * 7 + (r % 2) * 3.5, -38 + r * 5, 3.2, 0, Math.PI); ctx.stroke(); }
    ctx.restore();
    [-1, 1].forEach(function (sd) {
      ctx.save(); ctx.translate(sd * 19, -45);
      ctx.beginPath(); ctx.moveTo(-9, 3); ctx.quadraticCurveTo(-11, -8, 0, -11); ctx.quadraticCurveTo(11, -8, 9, 3); ctx.quadraticCurveTo(0, 7, -9, 3); ctx.closePath();
      fillStroke(linGrad(0, -11, 0, 7, [[0, '#fff2a8'], [0.5, '#ffc93c'], [1, '#a85a12']]), OUT, 2.8);
      circ(sd * 1, -2.5, 2.6, k >= 3 ? '#ff3b2a' : '#ffd24a', OUT, 1.3);
      if (k >= 2) { for (let f = 0; f < 2; f++) { ctx.save(); ctx.translate(sd * (4 + f * 4), -10); ctx.rotate(sd * 0.5); flameShape(0, 0, 4.5, 14 + k * 2, '#ff5c2a', '#ffe066'); ctx.restore(); } }
      ctx.restore();
    });
    // 호랑이 가죽 치마 (호피무늬)
    if (k >= 1) {
      ctx.beginPath(); ctx.moveTo(-17, -22); ctx.quadraticCurveTo(-24, -6, -16 + Math.sin(t * 3) * 1.5, 8); ctx.quadraticCurveTo(0, 13, 16 + Math.sin(t * 3) * 1.5, 8); ctx.quadraticCurveTo(24, -6, 17, -22); ctx.closePath();
      fillStroke(linGrad(0, -22, 0, 12, [[0, '#ffb23c'], [0.55, '#e07a1c'], [1, '#7a3610']]), OUT, 3);
      ctx.save(); ctx.strokeStyle = 'rgba(50,22,8,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let s = -1; s <= 1; s++) { ctx.beginPath(); ctx.moveTo(s * 11 - 5, -17 + (s + 1) * 2); ctx.lineTo(s * 11 + 5, -11 + (s + 1) * 2); ctx.moveTo(s * 11 + 5, -17 + (s + 1) * 2); ctx.lineTo(s * 11 - 5, -11 + (s + 1) * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(4, 0); ctx.moveTo(4, -6); ctx.lineTo(-4, 0); ctx.stroke();
      ctx.restore();
      rr(-17, -25, 34, 6, 3); fillStroke(linGrad(0, -25, 0, -19, [[0, '#fff2a8'], [1, '#d98a1c']]), OUT, 2);
    }
    circ(-flip * 19, -36, 5, '#ffcf4a', OUT, 2.2);
    if (k >= 4) { ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 4) * 0.15; ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -58, 44, 52, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    ctx.restore();
  }
  function drawOkhwangExtras(k, flip, t, bob, moving, o) {
    ctx.save();
    ctx.translate(0, -bob);
    // 성좌 후광
    const haloR = 46 + k * 6;
    ctx.save(); ctx.translate(0, -58);
    ctx.globalAlpha = 0.55 + Math.sin(t * 2.6) * 0.15;
    ctx.strokeStyle = k >= 2 ? '#ffe27a' : '#7ff0ff'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 0, haloR, haloR * 1.06, 0, 0, Math.PI * 2); ctx.stroke();
    const pts = [];
    for (let i = 0; i < 5 + k; i++) { const a = t * 0.25 + (i / (5 + k)) * Math.PI * 2; pts.push([Math.cos(a) * haloR, Math.sin(a) * haloR * 1.06]); }
    ctx.beginPath(); pts.forEach(function (pt, i) { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); }); ctx.closePath();
    ctx.strokeStyle = 'rgba(160,240,255,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    pts.forEach(function (pt, i) { star4(pt[0], pt[1], 3.4 + (i % 2) * 1.6, t * 2 + i, i % 2 ? '#fff6c2' : '#9ff6ff', OUT); });
    ctx.restore();
    // 청금 도포 자락
    ctx.beginPath(); ctx.moveTo(-18, -24); ctx.quadraticCurveTo(-27, -4, -20 + Math.sin(t * 2.8) * 2, 12); ctx.quadraticCurveTo(0, 17, 20 + Math.sin(t * 2.8) * 2, 12); ctx.quadraticCurveTo(27, -4, 18, -24); ctx.closePath();
    fillStroke(linGrad(0, -24, 0, 14, [[0, k >= 2 ? '#9fe8ff' : '#c8f0ff'], [0.45, k >= 2 ? '#2f8fd8' : '#4fa8e0'], [1, '#123a6a']]), OUT, 3);
    ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-18, -8); ctx.quadraticCurveTo(0, -1, 18, -8); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '900 11px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('玉', 0, 3);
    // 천의 옷깃 + 옥새 흉갑
    ctx.beginPath(); ctx.moveTo(-20, -46); ctx.quadraticCurveTo(0, -37, 20, -46); ctx.quadraticCurveTo(14, -32, 0, -35); ctx.quadraticCurveTo(-14, -32, -20, -46); ctx.closePath();
    fillStroke(linGrad(0, -46, 0, -33, [[0, '#fff6c2'], [0.6, '#ffe27a'], [1, '#c9942a']]), OUT, 2.4);
    rr(-13, -43, 26, 10, 3.5); fillStroke(linGrad(0, -43, 0, -33, [[0, '#d8fff4'], [1, '#3fb8a0']]), OUT, 2);
    ctx.fillStyle = '#0c4a44'; ctx.font = '900 8px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('命', 0, -35.5);
    // 흐르는 소매자락
    [-1, 1].forEach(function (sd) {
      ctx.save(); ctx.translate(sd * 20, -40);
      const sw2 = Math.sin(t * 4 + sd) * 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sd * 12, 10 + sw2, sd * 8, 26 + sw2); ctx.quadraticCurveTo(sd * 2, 18, -sd * 2, 6); ctx.closePath();
      fillStroke(linGrad(0, 0, 0, 26, [[0, '#d8f4ff'], [1, '#3f78c8']]), OUT, 2.2);
      ctx.restore();
    });
    // 천뢰 구슬
    const orbN = 2 + k;
    for (let i = 0; i < orbN; i++) {
      const a = t * (1.2 + k * 0.2) + (i / orbN) * Math.PI * 2;
      const ox = Math.cos(a) * (34 + k * 4), oy = -46 + Math.sin(a) * 20;
      ctx.save(); ctx.globalAlpha = 0.9; circ(ox, oy, 4.6 + (i % 2) * 1.4, i % 2 ? '#7ff0ff' : '#fff6c2', OUT, 1.8); circ(ox - 1.2, oy - 1.4, 1.5, '#fff');
      if (k >= 2) { ctx.strokeStyle = 'rgba(150,240,255,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + (i % 2 ? 6 : -6), oy - 8); ctx.lineTo(ox + (i % 2 ? 2 : -2), oy - 14); ctx.stroke(); }
      ctx.restore();
    }
    // 3초월~: 천상의 날개
    if (k >= 3) {
      ctx.save(); ctx.globalAlpha = 0.75;
      [-1, 1].forEach(function (sd) {
        ctx.save(); ctx.translate(sd * 14, -50); ctx.scale(sd, 1); ctx.rotate(-0.35 + Math.sin(t * 4) * 0.08);
        const len = 46 + k * 8;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.7, -len * 0.75, len, -len * 0.28); ctx.quadraticCurveTo(len * 0.6, -len * 0.1, len * 0.42, len * 0.24); ctx.quadraticCurveTo(len * 0.2, 0, 0, len * 0.16); ctx.closePath();
        fillStroke(linGrad(0, 0, len, -len * 0.4, [[0, 'rgba(255,255,255,0.95)'], [0.5, 'rgba(160,240,255,0.85)'], [1, 'rgba(255,226,122,0.7)']]), OUT, 2.2);
        ctx.restore();
      });
      ctx.restore();
    }
    ctx.restore();
  }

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
    if (o.attack) { const l = Math.sin(Math.min(1, o.attack) * Math.PI); ctx.translate(flip * l * 7, 0); ctx.rotate(flip * l * 0.05); }

    // ---- 오오라: 구름(1초월~) + 불꽃(3초월~) + 황금 후광(4초월)
    if (!o.noAura) {
      const pulse = 0.8 + Math.sin(t * 4) * 0.16;
      drawGlow(0, -4, (66 + k * 8) * pulse, (26 + k * 3) * pulse, k >= 3 ? '#ff9628' : '#ffc850', '0:1;1:0', 0.9 * (k >= 3 ? 0.75 : 0.62), false);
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
        ctx.save(); if (fxLevel > 0.05) drawGlow(0, -66, 68, 68, '#ffd24a', '0:0.4;1:0', 0.7, true);
        ctx.globalAlpha = 0.85; ctx.lineWidth = 4; ctx.strokeStyle = '#ffe066';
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

    // v8: 제천대성 고퀄리티 보강 — 금사슬 갑옷 · 호랑이 가죽 치마 · 꼬리 · 혼천능
    drawWukongExtras(k, flip, t, bob, moving, o);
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
    if (o.attack) { const l = Math.sin(Math.min(1, o.attack) * Math.PI); ctx.translate(flip * l * 6, 0); ctx.rotate(flip * l * 0.045); }

    // ---- 천상 오라: 별빛 + 구름(1~) + 후광(2~) + 천의 날개(3~) + 대후광(4)
    if (!o.noAura) {
      const pulse = 0.82 + Math.sin(t * 3.6) * 0.15;
      drawGlow(0, -8, (64 + k * 9) * pulse, (28 + k * 4) * pulse, k >= 3 ? '#ffe482' : '#78ebff', '0:1;0.55:0.42;1:0', 0.92 * (k >= 3 ? 0.72 : 0.62), false);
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
        ctx.save(); if (fxLevel > 0.05) drawGlow(0, -64, (50 + k * 4), (50 + k * 4), k >= 3 ? '#ffe066' : '#7fe8ff', '0:0.4;1:0', 0.6, true);
        ctx.globalAlpha = 0.8; ctx.lineWidth = 3.4; ctx.strokeStyle = k >= 4 ? '#fff2a8' : '#9ff3ff';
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
        ctx.save(); if (fxLevel > 0.05) drawGlow(0, -66, 78, 78, '#7fe8ff', '0:0.4;1:0', 0.7, true);
        ctx.globalAlpha = 0.85; ctx.lineWidth = 4; ctx.strokeStyle = '#ffe066';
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

    // v8: 옥황상제 고퀄리티 보강 — 성좌 후광 · 청금 도포 · 옥새 흉갑 · 천뢰 구슬 · 천상 날개
    drawOkhwangExtras(k, flip, t, bob, moving, o);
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
  /* =====================================================================
     v8: 12직업(+특수) 캐릭터 고퀄리티 업그레이드 — 직업별 갑옷/망토/소매/장식/긴 머리
     ===================================================================== */
  function hasLongHair(node) {
    const wk = (node.weapon && node.weapon.kind) || '';
    if (wk === 'staff' || wk === 'holyStaff' || wk === 'tome' || wk === 'lute') return true;
    return !!(node.hat && (node.hat === 'hood' || node.hat === 'featherhat'));
  }
  function drawBackHair(node, flip, t, bob, moving, hair, stage) {
    const sway = Math.sin(t * 3.6) * (moving ? 3.5 : 1.6);
    ctx.save(); ctx.translate(-flip * 2, -63 - bob);
    ctx.beginPath(); ctx.moveTo(-20, -6); ctx.quadraticCurveTo(-flip * 8 - 24 + sway, 14, -flip * 6 - 20 + sway, 38); ctx.quadraticCurveTo(-flip * 2, 30, flip * 4 + 18 + sway * 0.6, 30); ctx.quadraticCurveTo(22, 12, 20, -6); ctx.closePath();
    fillStroke(linGrad(0, -10, 0, 40, [[0, shade(hair, 0.25)], [0.55, hair], [1, shade(hair, -0.32)]]), OUT, 3);
    ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-flip * 8 - 8 + sway * 0.6, 2); ctx.quadraticCurveTo(-flip * 8 - 12 + sway, 18, -flip * 6 - 10 + sway, 30); ctx.stroke(); ctx.restore();
    circ(-flip * 2 - 6, 30 + sway * 0.4, 3.4, stage >= 2 ? '#ffe066' : '#ff8ac0', OUT, 1.4);
    ctx.restore();
  }
  function drawJobGear(node, flip, t, stage, bob, moving, weapon, outfit, outfit2, skin) {
    const wk = (weapon && weapon.kind) || (node.weapon && node.weapon.kind) || 'sword';
    const gold = stage >= 2 ? '#ffe066' : '#ffd24a';
    ctx.save();
    ctx.translate(0, -bob);
    if (wk === 'sword' || wk === 'magicSword' || wk === 'holySword' || wk === 'lance' || wk === 'shield' || wk === 'cutlass') {
      const pc = wk === 'holySword' ? '#ffe066' : wk === 'magicSword' ? '#b06bff' : wk === 'shield' ? '#b8c4d8' : shade(outfit, 0.25);
      [-1, 1].forEach(function (side) {
        ctx.save(); ctx.translate(side * 18, -44);
        ctx.beginPath(); ctx.moveTo(-9, 2); ctx.quadraticCurveTo(-10, -9, 0, -10); ctx.quadraticCurveTo(10, -9, 9, 2); ctx.quadraticCurveTo(0, 6, -9, 2); ctx.closePath();
        fillStroke(linGrad(0, -10, 0, 6, [[0, shade(pc, 0.45)], [0.5, pc], [1, shade(pc, -0.35)]]), OUT, 2.8);
        circ(side * 2, -3, 2.2, gold, OUT, 1.2);
        ctx.restore();
      });
      rr(-15, -42, 30, 9, 4); fillStroke(linGrad(0, -42, 0, -33, [[0, shade(pc, 0.4)], [1, shade(pc, -0.1)]]), OUT, 2.2);
      circ(0, -37.5, 2.6, gold, OUT, 1.3);
      if (stage >= 2) {
        [-1, 0, 1].forEach(function (k) { poly([[k * 10 - 5, -20], [k * 10 + 5, -20], [k * 10 + 4, -8], [k * 10, -5], [k * 10 - 4, -8]], linGrad(0, -20, 0, -5, [[0, shade(pc, 0.25)], [1, shade(pc, -0.25)]]), OUT, 2); });
      }
    } else if (wk === 'fist' || wk === 'gauntlet') {
      rr(-16, -40, 32, 16, 6); fillStroke(linGrad(0, -40, 0, -24, [[0, shade(outfit, 0.42)], [1, shade(outfit, -0.1)]]), OUT, 2.2);
      [-1, 1].forEach(function (side) { rr(side * 18 - 5, -46, 10, 16, 4); fillStroke(linGrad(0, -46, 0, -30, [[0, '#fff0d6'], [1, '#d9a878']]), OUT, 2.2); ctx.strokeStyle = 'rgba(120,80,40,0.5)'; ctx.lineWidth = 1.1; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(side * 18 - 4, -43 + k * 4); ctx.lineTo(side * 18 + 4, -42 + k * 4); ctx.stroke(); } });
      rr(-14, -24, 28, 8, 4); fillStroke(stage >= 1 ? '#ffd24a' : '#e8d8b8', OUT, 2.2);
    } else if (wk === 'staff' || wk === 'holyStaff' || wk === 'tome') {
      ctx.beginPath(); ctx.moveTo(-16, -22); ctx.quadraticCurveTo(-24, -6, -18 + Math.sin(t * 3) * 2, 6); ctx.quadraticCurveTo(0, 12, 18 + Math.sin(t * 3) * 2, 6); ctx.quadraticCurveTo(24, -6, 16, -22); ctx.closePath();
      fillStroke(linGrad(0, -22, 0, 10, [[0, shade(outfit, 0.3)], [0.55, outfit], [1, shade(outfit, -0.4)]]), OUT, 3);
      ctx.strokeStyle = wk === 'holyStaff' ? '#fff4c2' : gold; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-16, -8); ctx.quadraticCurveTo(0, -2, 16, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-19, -46); ctx.quadraticCurveTo(0, -38, 19, -46); ctx.quadraticCurveTo(12, -34, 0, -36); ctx.quadraticCurveTo(-12, -34, -19, -46); ctx.closePath();
      fillStroke(linGrad(0, -46, 0, -34, [[0, shade(outfit, 0.55)], [1, shade(outfit, 0.05)]]), OUT, 2.4);
      circ(0, -43, 2.6, wk === 'holyStaff' ? '#fff' : gold, OUT, 1.3);
      if (stage >= 1) for (let i = 0; i < 3; i++) { const a = t * 1.4 + i * 2.1; ctx.save(); ctx.globalAlpha = 0.75; star4(Math.cos(a) * 26, -30 + Math.sin(a) * 12, 3.4, a, wk === 'holyStaff' ? '#fff6c2' : '#b8ecff', OUT); ctx.restore(); }
      rr(-15, -24, 30, 5, 2.5); fillStroke(wk === 'holyStaff' ? '#fff0a8' : gold, OUT, 1.8);
      if (wk === 'tome') { ctx.strokeStyle = gold; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-14, -38); ctx.lineTo(0, -30); ctx.lineTo(14, -38); ctx.stroke(); }
    } else if (wk === 'gun' || wk === 'launcher' || wk === 'cannon') {
      ctx.beginPath(); ctx.moveTo(-16, -28); ctx.lineTo(-22, 4); ctx.lineTo(-8, 0); ctx.lineTo(0, 6); ctx.lineTo(8, 0); ctx.lineTo(22, 4); ctx.lineTo(16, -28); ctx.closePath();
      fillStroke(linGrad(0, -28, 0, 6, [[0, shade(outfit, 0.32)], [0.55, outfit], [1, shade(outfit, -0.42)]]), OUT, 2.8);
      ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(-9, -44); ctx.lineTo(14, -22); ctx.lineTo(9, -20); ctx.closePath(); ctx.fillStyle = '#5a3a20'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      for (let k = 0; k < 3; k++) circ(-6 + k * 7, -39 + k * 6, 2.4, k % 2 ? '#ffd24a' : '#ff8a3c', OUT, 1.2);
      rr(-16, -22, 32, 6, 3); fillStroke('#5a3a20', OUT, 2); circ(0, -19, 3, gold, OUT, 1.4);
      circ(-17, -37, 4.4, '#3a2a22', OUT, 1.8);
    } else if (wk === 'bow') {
      ctx.save(); ctx.translate(-flip * 14, -34); ctx.rotate(-flip * 0.28);
      rr(-6, -20, 12, 26, 4); fillStroke(linGrad(-6, -20, 6, 6, [[0, '#c98a52'], [1, '#6a4220']]), OUT, 2.4);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-4 + k * 4, -20); ctx.lineTo(-4 + k * 4, -32); ctx.strokeStyle = '#f0e0c0'; ctx.lineWidth = 2; ctx.stroke(); poly([[-8 + k * 4, -32], [-4 + k * 4, -38], [0 + k * 4, -32]], k % 2 ? '#ff9ac0' : '#7dffb0', OUT, 1.4); }
      ctx.restore();
      rr(-16, -40, 32, 8, 4); fillStroke(linGrad(0, -40, 0, -32, [[0, shade(outfit, 0.45)], [1, shade(outfit, -0.05)]]), OUT, 2.2);
      rr(15, -39, 10, 12, 4); fillStroke(linGrad(0, -39, 0, -27, [[0, '#e8d0a8'], [1, '#a8845a']]), OUT, 2);
      circ(0, -36, 2.6, gold, OUT, 1.3);
    } else if (wk === 'dagger') {
      rr(-16, -26, 32, 6, 3); fillStroke('#2a2038', OUT, 2); circ(0, -23, 2.6, '#c77dff', OUT, 1.2);
      rr(-20, -22, 8, 10, 3); fillStroke('#4a3a5c', OUT, 1.8); rr(12, -22, 8, 10, 3); fillStroke('#4a3a5c', OUT, 1.8);
      ctx.strokeStyle = '#2a2038'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(14, -24); ctx.stroke();
      ctx.strokeStyle = '#9b59b6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(14, -24); ctx.stroke();
      [-1, 1].forEach(function (sd) { rr(sd * 17 - 5, -38, 10, 9, 3); fillStroke('#2a2038', OUT, 1.8); });
      ctx.save(); ctx.translate(flip * 13, -42); ctx.rotate(flip * 0.5); rr(-2, -14, 4, 16, 2); fillStroke('#d0d8e8', OUT, 1.6); rr(-3.5, -4, 7, 4, 2); fillStroke('#c77dff', OUT, 1.4); ctx.restore();
    } else if (wk === 'lute') {
      ctx.beginPath(); ctx.moveTo(-20, -46); ctx.quadraticCurveTo(0, -36, 20, -46); ctx.quadraticCurveTo(14, -26, 8, -30); ctx.closePath();
      fillStroke(linGrad(0, -46, 0, -28, [[0, shade(outfit, 0.55)], [1, shade(outfit, 0.0)]]), OUT, 2.2);
      rr(-15, -22, 30, 5, 2.5); fillStroke(gold, OUT, 1.8);
      circ(0, -40, 3, '#fff6d0', OUT, 1.4);
      for (let i = 0; i < 2; i++) { const a = t * 2.2 + i * 3.1; ctx.save(); ctx.globalAlpha = 0.8; txt('♪', Math.cos(a) * 26, -60 + Math.sin(a) * 12 - i * 8, 14, i ? '#ff8ac0' : '#fff6c2', OUT, 'center', 3); ctx.restore(); }
    }
    ctx.restore();
  }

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
    } else if (kind === 'helm') {
      // v8: 기사 투구 — 강철 돔 + 바이저 슬릿 + 코가드 + 깃털/문장
      ctx.save();
      ctx.beginPath(); ctx.arc(hx, hy - 10, 24, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(hx + 22, hy - 4); ctx.quadraticCurveTo(hx, hy - 17, hx - 22, hy - 4); ctx.closePath();
      fillStroke(linGrad(0, hy - 34, 0, hy - 6, [[0, '#f4f8ff'], [0.45, '#b8c4d8'], [1, '#6a768e']]), OUT, 2.8);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(hx, hy - 10, 16, Math.PI * 1.15, Math.PI * 1.5); ctx.stroke();
      rr(hx - 23, hy - 13, 46, 6, 3); fillStroke(gold, OUT, 2);
      rr(hx - 3.5, hy - 14, 7, 18, 3); fillStroke(linGrad(-3, 0, 3, 0, [[0, '#e8f0ff'], [1, '#8a96ae']]), OUT, 1.8);
      rr(hx - 18, hy - 2, 14, 5, 2.5); fillStroke('#232a3a', OUT, 1.6); rr(hx + 4, hy - 2, 14, 5, 2.5); fillStroke('#232a3a', OUT, 1.6);
      // crest plume
      ctx.beginPath(); ctx.moveTo(hx - flip * 2, hy - 32); ctx.quadraticCurveTo(hx - flip * 20, hy - 52, hx - flip * 40, hy - 36 + Math.sin(t * 3) * 2); ctx.quadraticCurveTo(hx - flip * 24, hy - 32, hx - flip * 8, hy - 24); ctx.closePath(); fillStroke(linGrad(0, hy - 48, 0, hy - 26, [[0, shade(node.color, 0.5)], [1, node.color]]), OUT, 2.2);
      ctx.restore();
    } else if (kind === 'headband') {
      // v8: 격투가 머리띠 — 질긴 천 + 흩날리는 꼬리 + 매듭
      ctx.save();
      rr(hx - 22, hy - 20, 44, 9, 4.5); fillStroke(linGrad(0, hy - 20, 0, hy - 11, [[0, '#ff9a5a'], [0.5, '#e8452a'], [1, '#a82a18']]), OUT, 2.4);
      ctx.beginPath(); ctx.moveTo(hx - flip * 19, hy - 16); ctx.quadraticCurveTo(hx - flip * 36, hy - 12 + Math.sin(t * 4) * 2, hx - flip * 40, hy - 2 + Math.sin(t * 4) * 3); ctx.quadraticCurveTo(hx - flip * 30, hy - 6, hx - flip * 19, hy - 11); ctx.closePath(); fillStroke('#c43a22', OUT, 2);
      ctx.beginPath(); ctx.moveTo(hx - flip * 19, hy - 14); ctx.quadraticCurveTo(hx - flip * 32, hy - 6 + Math.sin(t * 4) * 2, hx - flip * 30, hy + 4 + Math.sin(t * 4) * 3); ctx.quadraticCurveTo(hx - flip * 24, hy - 4, hx - flip * 19, hy - 10); ctx.closePath(); fillStroke('#e8452a', OUT, 2);
      circ(hx - flip * 19, hy - 15, 4.2, '#ffd24a', OUT, 1.6);
      rr(hx - 12, hy - 17, 24, 3.2, 1.6); fillStroke('rgba(255,255,255,0.55)', null);
      ctx.restore();
    } else if (kind === 'wizardhat') {
      // v8: 마법사 모자 — 넓은 챙 + 구부러진 뾰족 끝 + 별 장식 + 띠
      ctx.save();
      ctx.beginPath(); ctx.ellipse(hx, hy - 14, 34, 9, 0, 0, Math.PI * 2); fillStroke(linGrad(0, hy - 23, 0, hy - 5, [[0, shade(node.color, 0.42)], [1, shade(node.color, -0.35)]]), OUT, 2.8);
      const tipX = hx + flip * 12;
      ctx.beginPath(); ctx.moveTo(hx - 21, hy - 16); ctx.quadraticCurveTo(hx - 8, hy - 42, tipX, hy - 58); ctx.quadraticCurveTo(tipX + flip * 12, hy - 44, hx + 16, hy - 28); ctx.quadraticCurveTo(hx + 20, hy - 20, hx + 21, hy - 16); ctx.closePath();
      fillStroke(linGrad(0, hy - 58, 0, hy - 14, [[0, shade(node.color, 0.62)], [0.5, node.color], [1, shade(node.color, -0.4)]]), OUT, 2.8);
      rr(hx - 21, hy - 24, 42, 7, 3); fillStroke(gold, OUT, 2);
      circ(hx, hy - 20.5, 3, '#b8ecff', OUT, 1.2);
      star4(hx - 6, hy - 36, 4, t * 0.6, '#fff6c2', OUT); star4(hx + 8, hy - 44, 3, -t * 0.5, '#fff6c2', OUT);
      if (stage >= 1) { star4(tipX + flip * 4 + Math.cos(t * 2) * 4, hy - 62 + Math.sin(t * 2.4) * 3, 4.5, t, '#fff', OUT); }
      ctx.restore();
    } else if (kind === 'greathelm') {
      // v8: 탱커 철갑 투구 — 통짜 강철 + T자 바이저 + 리벳 + 뿔 장식
      ctx.save();
      ctx.beginPath(); ctx.moveTo(hx - 25, hy + 2); ctx.quadraticCurveTo(hx - 28, hy - 26, hx, hy - 34); ctx.quadraticCurveTo(hx + 28, hy - 26, hx + 25, hy + 2); ctx.closePath();
      fillStroke(linGrad(0, hy - 34, 0, hy + 4, [[0, '#eef3fc'], [0.45, '#9aa8c0'], [1, '#586478']]), OUT, 3);
      rr(hx - 22, hy - 14, 44, 7, 3); fillStroke('#1e2634', OUT, 0); rr(hx - 4.5, hy - 14, 9, 19, 3); fillStroke('#1e2634', OUT, 0);
      rr(hx - 22, hy - 15, 44, 2.5, 1.2); fillStroke('#ffd24a', null);
      for (let k = -1; k <= 1; k += 2) { circ(hx + k * 18, hy - 22, 2.2, '#e8f0ff', OUT, 1); circ(hx + k * 18, hy - 6, 2.2, '#e8f0ff', OUT, 1); }
      // horns
      [-1, 1].forEach(function (sd) {
        ctx.beginPath(); ctx.moveTo(hx + sd * 22, hy - 24); ctx.quadraticCurveTo(hx + sd * 38, hy - 36, hx + sd * 40, hy - 52); ctx.quadraticCurveTo(hx + sd * 30, hy - 42, hx + sd * 20, hy - 32); ctx.closePath(); fillStroke(linGrad(0, hy - 52, 0, hy - 24, [[0, '#fffbe8'], [1, '#b8a888']]), OUT, 2.4);
        circ(hx + sd * 23, hy - 27, 3, gold, OUT, 1.4);
      });
      ctx.restore();
    } else if (kind === 'halo') {
      // v8: 힐러 성직 두건 + 황금 서클릿 + 빛나는 후광
      ctx.save();
      ctx.beginPath(); ctx.moveTo(hx - 25, hy - 6); ctx.quadraticCurveTo(hx - 29, hy - 30, hx, hy - 34); ctx.quadraticCurveTo(hx + 29, hy - 30, hx + 25, hy - 6); ctx.quadraticCurveTo(hx + 16, hy - 18, hx, hy - 20); ctx.quadraticCurveTo(hx - 16, hy - 18, hx - 25, hy - 6); ctx.closePath();
      fillStroke(linGrad(0, hy - 34, 0, hy - 4, [[0, '#fffbe0'], [0.6, shade(node.color, 0.25)], [1, shade(node.color, -0.2)]]), OUT, 2.6);
      rr(hx - 21, hy - 19, 42, 5.5, 2.6); fillStroke(gold, OUT, 2);
      poly([[hx, hy - 31], [hx + 6.5, hy - 20], [hx, hy - 11], [hx - 6.5, hy - 20]], linGrad(hx - 5, hy - 31, hx + 5, hy - 11, [[0, '#9ff3ff'], [1, '#3fb8e0']]), OUT, 1.8);
      ctx.beginPath(); ctx.ellipse(hx, hy - 46 + Math.sin(t * 2.6) * 2, 20, 6.5, 0, 0, Math.PI * 2); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = '#fff8d0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(hx, hy - 46 + Math.sin(t * 2.6) * 2, 20, 6.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; star4(hx + Math.cos(a) * 24, hy - 40 + Math.sin(a) * 8, 3, a, '#fff6c2', null); }
      ctx.restore();
    }
  }

  /* ----------------------------------------------------------- ground */
  function buildGround(zone) {
    const key = zone.serverId + ':' + zone.key + ':' + zone.w + 'x' + zone.h;
    if (groundKey === key && groundCanvas) return groundCanvas;
    const gs = clamp(Math.sqrt(7000000 / Math.max(1, zone.w * zone.h)), 0.55, 1);
    groundGS = gs;
    const cv = document.createElement('canvas'); cv.width = Math.ceil(zone.w * gs); cv.height = Math.ceil(zone.h * gs);
    const g = cv.getContext('2d'); g.scale(gs, gs);
    const th = zone.theme;
    const rnd = seededRand(zone.w + zone.h + zone.serverId * 31 + (zone.key === 'safe' ? 0 : zone.key === 'normal' ? 3 : zone.key === 'elite' ? 5 : zone.key === 'boss' ? 9 : zone.key === 'final' ? 12 : 15));
    const stone = zone.kind === 'boss' || zone.kind === 'final' || zone.kind === 'pvp';
    const W = zone.w, H = zone.h;
    // 1) base wash + large-scale lighting
    g.fillStyle = th.ground; g.fillRect(0, 0, W, H);
    const wash = g.createLinearGradient(0, 0, W, H);
    wash.addColorStop(0, 'rgba(255,255,255,0.08)'); wash.addColorStop(0.45, 'rgba(255,255,255,0)'); wash.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = wash; g.fillRect(0, 0, W, H);
    // 2) organic tonal patches
    for (let i = 0; i < 130; i++) {
      const x = rnd() * W, y = rnd() * H, r = 90 + rnd() * 260;
      g.beginPath(); g.ellipse(x, y, r, r * 0.64, rnd() * 3, 0, Math.PI * 2);
      const rv = rnd();
      g.fillStyle = rv < 0.38 ? th.groundAlt : (rv < 0.7 ? shade(th.ground, 0.08) : shade(th.ground, -0.07));
      g.globalAlpha = 0.58; g.fill();
    }
    g.globalAlpha = 1;
    if (!stone) {
      /* ---------------- 야외: 입체 잔디 / 들판 ---------------- */
      const T = 128;
      for (let ty = 0; ty < H / T; ty++) {
        for (let tx = 0; tx < W / T; tx++) {
          g.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
          g.fillRect(tx * T, ty * T, T, T);
          g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(tx * T, ty * T, T, 3);
          g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(tx * T, ty * T + T - 3, T, 3);
        }
      }
      g.globalAlpha = 0.10; g.strokeStyle = shade(th.ground, -0.3); g.lineWidth = 1.6;
      for (let x = 0; x <= W; x += T) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += T) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.globalAlpha = 0.07; g.strokeStyle = '#fff'; g.lineWidth = 1;
      for (let x = 2; x <= W; x += T) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 2; y <= H; y += T) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.globalAlpha = 1;
      // layered grass clumps (shadow → dark/mid blades → highlight tips)
      const dark = rgbaOf(shade(th.ground, -0.34), 0.62), mid = rgbaOf(shade(th.ground, -0.14), 0.6), lite = rgbaOf(shade(th.ground, 0.26), 0.55);
      for (let i = 0; i < 1500; i++) {
        const cx0 = rnd() * W, cy0 = rnd() * H, sc = 0.7 + rnd() * 1.1;
        g.fillStyle = 'rgba(20,50,18,0.16)'; g.beginPath(); g.ellipse(cx0, cy0 + 3 * sc, 16 * sc, 6 * sc, 0, 0, Math.PI * 2); g.fill();
        for (let b = 0; b < 5; b++) {
          const bx = cx0 + (b - 2) * 4.2 * sc + (rnd() - 0.5) * 3, hgt = (10 + rnd() * 12) * sc, lean = (rnd() - 0.5) * 8 * sc;
          g.strokeStyle = b % 2 ? mid : dark; g.lineWidth = 2.2 * sc; g.lineCap = 'round';
          g.beginPath(); g.moveTo(bx, cy0); g.quadraticCurveTo(bx + lean * 0.4, cy0 - hgt * 0.6, bx + lean, cy0 - hgt); g.stroke();
          if (b % 2 === 0) { g.strokeStyle = lite; g.lineWidth = 1.3 * sc; g.beginPath(); g.moveTo(bx + 0.8, cy0 - hgt * 0.4); g.lineTo(bx + lean + 0.8, cy0 - hgt * 0.95); g.stroke(); }
        }
      }
      // clover & moss patches
      for (let i = 0; i < 520; i++) {
        const x = rnd() * W, y = rnd() * H, r = 12 + rnd() * 34;
        g.fillStyle = rnd() > 0.5 ? 'rgba(30,90,30,0.12)' : 'rgba(190,240,120,0.10)';
        g.beginPath(); g.ellipse(x, y, r, r * 0.55, rnd() * 3, 0, Math.PI * 2); g.fill();
      }
      // wildflowers with leaves + shadow + highlight
      const fcols = ['#fff9d0', '#ffe6f0', '#c9f5c0', '#e8d8ff', '#ffe08a', '#bfe4ff'];
      for (let i = 0; i < 900; i++) {
        const cx0 = rnd() * W, cy0 = rnd() * H;
        const col = fcols[Math.floor(rnd() * fcols.length)]; const s = 0.7 + rnd() * 0.8;
        g.fillStyle = 'rgba(20,50,18,0.28)'; g.beginPath(); g.ellipse(cx0 + 1.5, cy0 + 2.5, 5 * s, 2.2 * s, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(52,128,48,0.7)'; g.beginPath(); g.ellipse(cx0 - 4 * s, cy0 + 1 * s, 3.4 * s, 1.6 * s, -0.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx0 + 4 * s, cy0 + 1 * s, 3.4 * s, 1.6 * s, 0.5, 0, Math.PI * 2); g.fill();
        for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 + rnd(); g.fillStyle = rgbaOf(col, 0.92); g.beginPath(); g.arc(cx0 + Math.cos(a) * 3.4 * s, cy0 - 2 * s + Math.sin(a) * 3.4 * s, 2.3 * s + rnd() * 0.5, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(cx0, cy0 - 2 * s, 1.9 * s, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(cx0 - 0.6 * s, cy0 - 2.6 * s, 0.7 * s, 0, Math.PI * 2); g.fill();
      }
      // winding dirt path for hunting maps
      const cx = (zone.arena && zone.arena.x) || W / 2, cy = (zone.arena && zone.arena.y) || H / 2;
      if (zone.key !== 'safe') {
        g.save();
        /* v8.4: 갈라지는 오솔길 + 흙 테두리 — 사냥터마다 다른 길 구조 */
        [[-1, 0.34], [1, 0.34], [-1, 0.66], [1, 0.66]].forEach(function (br, bi) {
          const dir = br[0], tt = br[1];
          g.strokeStyle = rgbaOf(shade(th.path, -0.3), 0.24); g.lineWidth = 88; g.lineCap = 'round';
          g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + dir * 300, cy - 150 + bi * 70, cx + dir * 620, cy + (tt - 0.5) * 2300, cx + dir * (W * 0.485), cy + (tt - 0.5) * 2500); g.stroke();
          g.strokeStyle = rgbaOf(th.path, 0.44); g.lineWidth = 70;
          g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + dir * 300, cy - 150 + bi * 70, cx + dir * 620, cy + (tt - 0.5) * 2300, cx + dir * (W * 0.485), cy + (tt - 0.5) * 2500); g.stroke();
          g.strokeStyle = rgbaOf(shade(th.path, 0.26), 0.3); g.lineWidth = 28;
          g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + dir * 300, cy - 150 + bi * 70, cx + dir * 620, cy + (tt - 0.5) * 2300, cx + dir * (W * 0.485), cy + (tt - 0.5) * 2500); g.stroke();
        });
        g.strokeStyle = rgbaOf(shade(th.path, -0.38), 0.3); g.lineWidth = 248; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx, H - 220); g.bezierCurveTo(cx + 140, H - 700, cx - 160, H - 1200, cx, cy); g.stroke();
        g.strokeStyle = rgbaOf(th.path, 0.62); g.lineWidth = 208;
        g.beginPath(); g.moveTo(cx, H - 220); g.bezierCurveTo(cx + 140, H - 700, cx - 160, H - 1200, cx, cy); g.stroke();
        g.strokeStyle = rgbaOf(shade(th.path, 0.25), 0.32); g.lineWidth = 132;
        g.beginPath(); g.moveTo(cx, H - 220); g.bezierCurveTo(cx + 140, H - 700, cx - 160, H - 1200, cx, cy); g.stroke();
        g.fillStyle = rgbaOf(th.path, 0.52); g.beginPath(); g.ellipse(cx, cy, 360, 290, 0, 0, Math.PI * 2); g.fill();
        // 디딤돌 길 — 중앙 길을 따라 판석 디딤돌
        for (let i = 0; i < 18; i++) {
          const t0 = (i + 0.5) / 18, px = cx + Math.sin(t0 * 9) * 88 + Math.sin(t0 * 4 + 1) * 30, py = H - 220 - t0 * (H - 220 - cy);
          g.fillStyle = 'rgba(0,0,0,0.14)'; g.beginPath(); g.ellipse(px + 2, py + 3, 24, 12, 0.2, 0, Math.PI * 2); g.fill();
          g.fillStyle = zone.key === 'elite' ? 'rgba(232,214,170,0.78)' : 'rgba(218,210,180,0.72)'; g.beginPath(); g.ellipse(px, py, 22, 10.5, 0.1, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(120,100,70,0.28)'; g.lineWidth = 2; g.stroke();
          g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.ellipse(px - 4, py - 3, 10, 4.5, 0.1, 0, Math.PI * 2); g.fill();
        }
        for (let i = 0; i < 110; i++) {
          const t0 = rnd(), px = cx + Math.sin(t0 * 9) * 120 + (rnd() - 0.5) * 170, py = H - 220 - t0 * (H - 220 - cy);
          g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(px + 2, py + 3, 10 + rnd() * 12, 5 + rnd() * 5, rnd() * 3, 0, Math.PI * 2); g.fill();
          g.fillStyle = rgbaOf(shade(th.path, 0.12 + rnd() * 0.16), 0.55); g.beginPath(); g.ellipse(px, py, 9 + rnd() * 11, 4 + rnd() * 4.5, rnd() * 3, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.ellipse(px - 3, py - 2, 4 + rnd() * 4, 2 + rnd() * 2, rnd() * 3, 0, Math.PI * 2); g.fill();
        }
        /* v8.4: 숲 속 공터(클리어링) — 밝은 원형 지대 + 가장자리 돌 링 */
        (zone.clearings || []).forEach(function (c) {
          g.save();
          const cg = g.createRadialGradient(c.x - c.r * 0.2, c.y - c.r * 0.2, c.r * 0.15, c.x, c.y, c.r);
          cg.addColorStop(0, c.tone ? 'rgba(255,228,176,0.6)' : 'rgba(220,242,174,0.6)');
          cg.addColorStop(0.72, c.tone ? 'rgba(232,196,136,0.34)' : 'rgba(190,224,142,0.32)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = cg; g.beginPath(); g.ellipse(c.x, c.y, c.r, c.r * 0.8, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = c.tone ? 'rgba(140,90,40,0.3)' : 'rgba(70,110,50,0.3)'; g.lineWidth = 7; g.setLineDash([26, 20]);
          g.beginPath(); g.ellipse(c.x, c.y, c.r * 0.86, c.r * 0.86 * 0.8, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * Math.PI * 2 + c.x * 0.01, rr0 = c.r * 0.9;
            g.fillStyle = 'rgba(110,100,82,0.55)'; g.beginPath(); g.ellipse(c.x + Math.cos(a) * rr0, c.y + Math.sin(a) * rr0 * 0.8, 10, 5.5, a, 0, Math.PI * 2); g.fill();
          }
          g.restore();
        });
        g.restore();
      }
      // pebbles & tiny mushrooms
      for (let i = 0; i < 700; i++) {
        const x = rnd() * W, y = rnd() * H;
        if (rnd() < 0.72) {
          g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x + 2, y + 2, 3 + rnd() * 4, 2 + rnd() * 2.5, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = rgbaOf(shade(th.ground, -0.28), 0.7); g.beginPath(); g.ellipse(x, y, 3 + rnd() * 4, 2 + rnd() * 2.5, rnd() * 3, 0, Math.PI * 2); g.fill();
        } else {
          const ms = 0.7 + rnd() * 0.6;
          g.fillStyle = '#f4ead2'; g.fillRect(x - 1.5 * ms, y - 4 * ms, 3 * ms, 5 * ms);
          g.fillStyle = rnd() > 0.5 ? '#e85050' : '#ffb347'; g.beginPath(); g.ellipse(x, y - 5 * ms, 5 * ms, 3 * ms, 0, Math.PI, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(x - 1.6 * ms, y - 6 * ms, 0.9 * ms, 0, Math.PI * 2); g.fill();
        }
      }
      /* v8.3: 수련광장 중앙 — 가야풍 석재 광장(수련의 대지)을 지면에 정적으로 그려 넣는다 */
      if (zone.kind === 'safe' && zone.trainingRect) {
        const tr = zone.trainingRect; const tcx = tr.x + tr.w / 2, tcy = tr.y + tr.h / 2;
        g.save();
        g.fillStyle = 'rgba(40,70,28,0.35)'; g.beginPath(); g.ellipse(tcx, tcy + 16, tr.w / 2 + 40, tr.h / 2 + 36, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); rrPath(g, tr.x, tr.y, tr.w, tr.h, 48);
        const pg = g.createLinearGradient(tr.x, tr.y, tr.x + tr.w, tr.y + tr.h);
        pg.addColorStop(0, '#f1e3bc'); pg.addColorStop(0.45, '#e4d1a0'); pg.addColorStop(1, '#cdb480');
        g.fillStyle = pg; g.fill();
        g.save(); g.beginPath(); rrPath(g, tr.x, tr.y, tr.w, tr.h, 48); g.clip();
        for (let yy = tr.y; yy < tr.y + tr.h; yy += 80) { g.fillStyle = 'rgba(120,90,50,0.14)'; g.fillRect(tr.x, yy, tr.w, 3); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(tr.x, yy + 3, tr.w, 2); }
        for (let xx = tr.x; xx < tr.x + tr.w; xx += 80) { g.fillStyle = 'rgba(120,90,50,0.11)'; g.fillRect(xx, tr.y, 3, tr.h); }
        const rg = g.createRadialGradient(tcx - 120, tcy - 160, 30, tcx, tcy, 560);
        rg.addColorStop(0, 'rgba(255,249,220,0.6)'); rg.addColorStop(0.55, 'rgba(255,240,190,0.16)'); rg.addColorStop(1, 'rgba(160,120,70,0.2)');
        g.fillStyle = rg; g.fillRect(tr.x, tr.y, tr.w, tr.h);
        g.strokeStyle = 'rgba(150,96,44,0.55)'; g.lineWidth = 12; g.beginPath(); g.ellipse(tcx, tcy, 470, 365, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(255,246,214,0.7)'; g.lineWidth = 4; g.beginPath(); g.ellipse(tcx, tcy, 452, 347, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(196,70,60,0.45)'; g.lineWidth = 8; g.setLineDash([44, 26]); g.beginPath(); g.ellipse(tcx, tcy, 330, 250, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        g.strokeStyle = 'rgba(60,120,180,0.5)'; g.lineWidth = 9; g.beginPath(); g.ellipse(tcx, tcy, 190, 145, 0, 0, Math.PI * 2); g.stroke();
        for (let k = 0; k < 8; k++) {
          g.save(); g.translate(tcx, tcy); g.rotate(k * Math.PI / 4);
          g.fillStyle = k % 2 ? 'rgba(196,70,60,0.34)' : 'rgba(60,110,170,0.32)';
          g.beginPath(); g.moveTo(70, 0); g.quadraticCurveTo(130, -34, 200, 0); g.quadraticCurveTo(130, 34, 70, 0); g.fill(); g.restore();
        }
        g.fillStyle = 'rgba(255,230,150,0.9)'; g.beginPath(); g.arc(tcx, tcy, 42, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#8a5a32'; g.lineWidth = 8; g.stroke();
        g.fillStyle = 'rgba(196,70,60,0.85)'; g.beginPath(); g.arc(tcx, tcy, 18, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 46; i++) { const xx = tr.x + 30 + rnd() * (tr.w - 60), yy = tr.y + 30 + rnd() * (tr.h - 60); g.strokeStyle = 'rgba(100,80,50,0.24)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + (rnd() - 0.5) * 46, yy + (rnd() - 0.5) * 30); g.stroke(); }
        for (let i = 0; i < 28; i++) { const xx = tr.x + 24 + rnd() * (tr.w - 48), yy = tr.y + 24 + rnd() * (tr.h - 48); g.fillStyle = 'rgba(110,160,80,0.22)'; g.beginPath(); g.ellipse(xx, yy, 10 + rnd() * 16, 5 + rnd() * 8, rnd() * 3, 0, Math.PI * 2); g.fill(); }
        g.restore();
        g.strokeStyle = 'rgba(90,56,30,0.9)'; g.lineWidth = 14; g.beginPath(); rrPath(g, tr.x + 7, tr.y + 7, tr.w - 14, tr.h - 14, 42); g.stroke();
        g.strokeStyle = 'rgba(255,226,150,0.95)'; g.lineWidth = 4; g.beginPath(); rrPath(g, tr.x + 15, tr.y + 15, tr.w - 30, tr.h - 30, 36); g.stroke();
        [[tr.x + 70, tr.y + 70], [tr.x + tr.w - 70, tr.y + 70], [tr.x + 70, tr.y + tr.h - 70], [tr.x + tr.w - 70, tr.y + tr.h - 70]].forEach(function (c) {
          g.fillStyle = 'rgba(196,70,60,0.6)'; g.beginPath(); g.arc(c[0], c[1], 26, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,236,170,0.92)'; g.beginPath(); g.arc(c[0], c[1], 12, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(90,56,30,0.9)'; g.lineWidth = 4; g.beginPath(); g.arc(c[0], c[1], 26, 0, Math.PI * 2); g.stroke();
        });
        g.restore();
      }
    } else {
      /* ---------------- 석재: 화강암 판석 · 룬 인레이 · 운동장/PVP ---------------- */
      const S = 96;
      for (let row = 0; row * S < H + S; row++) {
        const y = row * S; const xOff = (row % 2) * (S / 2);
        for (let col = -1; col * S < W + S; col++) {
          const x = col * S + xOff; const v = rnd();
          g.fillStyle = v < 0.33 ? shade(th.ground, 0.045) : v < 0.66 ? shade(th.ground, -0.03) : th.groundAlt;
          g.fillRect(x + 1.5, y + 1.5, S - 3, S - 3);
          g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 1.5, y + 1.5, S - 3, 3);
          g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 1.5, y + 1.5, 3, S - 3);
          g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x + 1.5, y + S - 4.5, S - 3, 3);
          g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x + S - 4.5, y + 1.5, 3, S - 3);
          for (let q = 0; q < 4; q++) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; g.fillRect(x + 6 + rnd() * (S - 12), y + 6 + rnd() * (S - 12), 2 + rnd() * 4, 1.5 + rnd() * 3); }
        }
      }
      g.strokeStyle = 'rgba(10,10,18,0.42)'; g.lineWidth = 2.4;
      for (let row = 0; row * S < H + S; row++) {
        const y = row * S; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
        const xOff = (row % 2) * (S / 2);
        for (let x = xOff; x < W + S; x += S) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + S); g.stroke(); }
      }
      for (let i = 0; i < 380; i++) {
        const x = rnd() * W, y = rnd() * H;
        g.fillStyle = zone.kind === 'final' ? 'rgba(110,80,50,0.20)' : 'rgba(70,120,80,0.22)';
        g.beginPath(); g.ellipse(x, y, 4 + rnd() * 10, 3 + rnd() * 5, rnd() * 3, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = 'rgba(0,0,0,0.30)'; g.lineWidth = 2.2;
      for (let i = 0; i < 90; i++) {
        const x = rnd() * W, y = rnd() * H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 30 - 15, y + rnd() * 20 - 10); g.lineTo(x + rnd() * 46 - 23, y + rnd() * 30 - 15); g.stroke();
      }
      const cx = (zone.arena && zone.arena.x) || W / 2, cy = (zone.arena && zone.arena.y) || H / 2;
      const ar = zone.arena || { x: cx, y: cy, rx: 1000, ry: 720 };
      g.save();
      g.beginPath(); g.ellipse(ar.x, ar.y, ar.rx || 1000, ar.ry || 720, 0, 0, Math.PI * 2);
      const arGrad = g.createRadialGradient(ar.x - (ar.rx || 1000) * 0.2, ar.y - (ar.ry || 720) * 0.25, 40, ar.x, ar.y, Math.max(ar.rx || 1000, ar.ry || 720));
      arGrad.addColorStop(0, shade(th.ground, 0.12)); arGrad.addColorStop(0.62, th.groundAlt); arGrad.addColorStop(1, shade(th.ground, -0.16));
      g.fillStyle = arGrad; g.fill();
      g.strokeStyle = th.border; g.lineWidth = 16; g.stroke();
      g.strokeStyle = shade(th.border, 0.3); g.lineWidth = 4; g.stroke();
      g.strokeStyle = zone.kind === 'final' ? 'rgba(255,70,80,0.5)' : (zone.kind === 'pvp' ? 'rgba(255,220,120,0.5)' : 'rgba(125,242,208,0.5)');
      g.lineWidth = 7; g.setLineDash([26, 18]);
      g.beginPath(); g.ellipse(ar.x, ar.y, (ar.rx || 1000) * 0.76, (ar.ry || 720) * 0.76, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.ellipse(ar.x, ar.y, (ar.rx || 1000) * 0.44, (ar.ry || 720) * 0.44, 0, 0, Math.PI * 2); g.stroke();
      if (zone.kind === 'final') {
        /* v8.4: 김해구산중학교 운동장 — 붉은 트랙 4레인 + 레인 번호 + 결승선 + 축구 필드 라인 */
        g.save();
        const rxA = ar.rx || 1100, ryA = ar.ry || 800;
        // 트랙 바탕 (아레나 바깥 링)
        g.lineCap = 'butt';
        g.strokeStyle = 'rgba(40,16,14,0.5)'; g.lineWidth = 148; g.beginPath(); g.ellipse(ar.x, ar.y, rxA + 92, ryA + 72, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = '#b8583f'; g.lineWidth = 132; g.beginPath(); g.ellipse(ar.x, ar.y, rxA + 92, ryA + 72, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 40; g.beginPath(); g.ellipse(ar.x, ar.y, rxA + 112, ryA + 86, 0, 0, Math.PI * 2); g.stroke();
        // 4개 레인 라인
        g.strokeStyle = 'rgba(255,255,255,0.78)'; g.lineWidth = 4;
        [-49, -16.5, 16.5, 49].forEach(function (off) { g.beginPath(); g.ellipse(ar.x, ar.y, rxA + 92 + off * 1.2, ryA + 72 + off * 0.95, 0, 0, Math.PI * 2); g.stroke(); });
        // 레인 번호 (아래쪽 직선)
        for (let k = 0; k < 4; k++) {
          const ly = ar.y + ryA + 72 + (k - 1.5) * 33 * 0.95;
          g.save(); g.translate(ar.x - 300 + k * 54, ly); g.rotate(0.0); g.font = '900 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillText(String(k + 1), 0, 0); g.restore();
        }
        // 결승선 (체커 무늬) — 오른쪽 직선
        const fx0 = ar.x + rxA + 92, fy0 = ar.y - 66;
        for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
          if ((i + j) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(fx0 - 24 + i * 8, fy0 + j * 16.5, 8, 16.5); }
        }
        // 축구 필드 라인 (센터 서클 · 하프라인 · 페널티 박스)
        g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 6;
        g.beginPath(); g.ellipse(ar.x, ar.y, 200, 140, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(ar.x - rxA * 0.94, ar.y); g.lineTo(ar.x + rxA * 0.94, ar.y); g.stroke();
        g.strokeRect(ar.x - rxA * 0.95, ar.y - 240, 230, 480); g.strokeRect(ar.x + rxA * 0.95 - 230, ar.y - 240, 230, 480);
        g.beginPath(); g.arc(ar.x - rxA * 0.95 + 300, ar.y, 110, -Math.PI * 0.32, Math.PI * 0.32); g.stroke();
        g.beginPath(); g.arc(ar.x + rxA * 0.95 - 300, ar.y, 110, Math.PI * 0.68, Math.PI * 1.32); g.stroke();
        // 중앙 문장 텍스트
        g.fillStyle = 'rgba(255,255,255,0.4)'; g.font = '900 42px sans-serif'; g.textAlign = 'center'; g.fillText('김 해 구 산 중 학 교', ar.x, ar.y + 470);
        g.restore();
      }
      if (zone.kind === 'pvp') {
        /* v8.4: PVP 토너먼트 링 — 바깥 어둠, 이중 골드 로프, 코너 마커, 중앙 VS 엠블램 */
        g.save();
        const rxA = ar.rx || 1100, ryA = ar.ry || 800;
        g.beginPath(); g.rect(0, 0, W, H); g.ellipse(ar.x, ar.y, rxA + 36, ryA + 36, 0, 0, Math.PI * 2);
        g.fillStyle = 'rgba(8,6,22,0.5)'; g.fill('evenodd');
        // 토너먼트 링 바닥 (중앙이 밝고 바깥이 어둡게)
        g.beginPath(); g.ellipse(ar.x, ar.y, rxA + 36, ryA + 36, 0, 0, Math.PI * 2);
        const ringG = g.createRadialGradient(ar.x, ar.y, 60, ar.x, ar.y, rxA + 60);
        ringG.addColorStop(0, 'rgba(255,238,196,0.28)'); ringG.addColorStop(0.55, 'rgba(170,140,220,0.12)'); ringG.addColorStop(1, 'rgba(20,16,44,0.42)');
        g.fillStyle = ringG; g.fill();
        // 이중 골드 로프 링
        g.strokeStyle = 'rgba(30,18,10,0.7)'; g.lineWidth = 22; g.beginPath(); g.ellipse(ar.x, ar.y, rxA * 0.95, ryA * 0.95, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = '#ffd24a'; g.lineWidth = 12; g.beginPath(); g.ellipse(ar.x, ar.y, rxA * 0.95, ryA * 0.95, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = '#ff8fc0'; g.lineWidth = 8; g.beginPath(); g.ellipse(ar.x, ar.y, rxA * 0.86, ryA * 0.86, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3; g.setLineDash([20, 16]); g.beginPath(); g.ellipse(ar.x, ar.y, rxA * 0.9, ryA * 0.9, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        // 코너 마커 4개 (1~4)
        for (let k = 0; k < 4; k++) {
          const a = Math.PI / 4 + k * Math.PI / 2;
          const mx = ar.x + Math.cos(a) * rxA * 0.73, my = ar.y + Math.sin(a) * ryA * 0.73;
          g.fillStyle = 'rgba(20,14,40,0.86)'; g.beginPath(); g.arc(mx, my, 30, 0, Math.PI * 2); g.fill();
          g.strokeStyle = k % 2 ? '#ffd24a' : '#ff6fa5'; g.lineWidth = 5; g.stroke();
          g.fillStyle = '#fff6d8'; g.font = '900 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(k + 1), mx, my + 1);
        }
        // 중앙 VS 엠블램
        g.save(); g.translate(ar.x, ar.y);
        g.beginPath(); g.ellipse(0, 0, 250, 176, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(16,12,36,0.74)'; g.fill();
        g.strokeStyle = '#ffd24a'; g.lineWidth = 9; g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 226, 158, 0, 0, Math.PI * 2); g.stroke();
        g.save(); g.beginPath(); g.rect(-250, -190, 250, 380); g.clip(); g.fillStyle = 'rgba(255,79,138,0.34)'; g.fillRect(-250, -190, 500, 380); g.restore();
        g.save(); g.beginPath(); g.rect(0, -190, 250, 380); g.clip(); g.fillStyle = 'rgba(90,170,255,0.34)'; g.fillRect(-250, -190, 500, 380); g.restore();
        g.fillStyle = '#fff6d8'; g.font = '900 132px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#221a2e'; g.strokeText('VS', 0, 8); g.fillStyle = '#ffe066'; g.fillText('VS', 0, 8);
        g.restore();
        g.restore();
      }
      g.save(); g.translate(ar.x, ar.y); g.scale(1, 0.68);
      const runeCol = zone.kind === 'final' ? 'rgba(255,80,90,0.5)' : (zone.kind === 'pvp' ? 'rgba(255,220,130,0.55)' : 'rgba(125,242,208,0.5)');
      const baseR = Math.min(ar.rx || 1000, ar.ry || 720);
      g.strokeStyle = runeCol; g.lineWidth = 6;
      [0.56, 0.4, 0.24].forEach(function (k) { g.beginPath(); g.arc(0, 0, baseR * k, 0, Math.PI * 2); g.stroke(); });
      g.lineWidth = 4; g.beginPath();
      for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2; const r0 = i % 2 === 0 ? baseR * 0.49 : baseR * 0.26; if (i === 0) g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); else g.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
      g.closePath(); g.stroke();
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const rr0 = baseR * 0.62; g.beginPath(); g.arc(Math.cos(a) * rr0, Math.sin(a) * rr0, 5.5, 0, Math.PI * 2); g.fillStyle = runeCol; g.fill(); }
      g.beginPath();
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r0 = i % 2 === 0 ? baseR * 0.36 : baseR * 0.15; if (i === 0) g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); else g.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
      g.closePath(); g.fillStyle = zone.kind === 'pvp' ? 'rgba(255,220,130,0.10)' : 'rgba(125,242,208,0.08)'; g.fill(); g.stroke();
      /* v8.4: 팔괘 문양 — 가야·한국 전통의 8개 괘 */
      for (let k = 0; k < 8; k++) {
        g.save(); g.rotate(k * Math.PI / 4 + Math.PI / 8); g.translate(baseR * 0.78, 0);
        for (let b = 0; b < 3; b++) {
          g.fillStyle = runeCol; const yy = (b - 1) * 13; const broken = ((k >> b) & 1) === 1;
          if (broken) { g.fillRect(-22, yy - 4, 18, 8); g.fillRect(4, yy - 4, 18, 8); } else g.fillRect(-22, yy - 4, 44, 8);
        }
        g.restore();
      }
      g.restore();
      g.restore();
    }
    groundCanvas = cv; groundKey = key;
    return cv;
  }

  function drawGround(zone) {
    const gc = buildGround(zone);
    const gs = groundGS || 1;
    const sx = Math.max(0, Math.floor(camX - 120)), sy = Math.max(0, Math.floor(camY - 120));
    const sw = Math.min(zone.w - sx, Math.ceil(viewW + 240)), sh = Math.min(zone.h - sy, Math.ceil(viewH + 240));
    if (sw > 0 && sh > 0) ctx.drawImage(gc, sx * gs, sy * gs, sw * gs, sh * gs, sx, sy, sw, sh);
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
  /* v8.3: 나무 — 정적 스프라이트 2장(줄기+그림자 / 수관)으로 1회 구워 drawImage 2회로 렌더 */
  function bakeTreeTrunk() {
    ctx.beginPath(); ctx.ellipse(0, 2, 44, 16, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.28)'; ctx.fill();
    drawGlow(0, 3, 48, 17, '#081008', '0:0.4;1:0', 1, false);
    rr(-13, -58, 26, 60, 8); fillStroke(linGrad(-13, 0, 13, 0, [[0, '#c08a50'], [0.45, '#8a5a34'], [1, '#4e311a']]), OUT, 4);
    rr(-6, -46, 12, 30, 5); fillStroke('#a06c40', null);
    ctx.save(); ctx.strokeStyle = 'rgba(60,34,14,0.5)'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-9 + k * 7, -52 + k * 8); ctx.lineTo(-7 + k * 7, -22 + k * 4); ctx.stroke(); }
    ctx.restore();
    poly([[-14, 0], [-24, 4], [-8, 6], [0, 2], [10, 6], [24, 4], [14, 0]], '#6e4a2a', OUT, 3);
  }
  function bakeTreeCanopy() {
    const blobs = [[0, -108, 50], [-36, -84, 38], [36, -84, 38], [-20, -124, 34], [22, -126, 34], [0, -70, 34]];
    blobs.forEach(function (b) { circ(b[0], b[1], b[2] + 1.5, '#1f5a2a', OUT, 4.5); });
    blobs.forEach(function (b, i) { circ(b[0], b[1], b[2], linGrad(0, b[1] - b[2], 0, b[1] + b[2], [[0, i >= 4 ? '#8ee07c' : '#5cc063'], [0.55, i >= 4 ? '#56b85a' : '#3c9a45'], [1, '#22692f']]), null); });
    blobs.forEach(function (b) { ctx.save(); ctx.globalAlpha = 0.35; circ(b[0] - b[2] * 0.28, b[1] - b[2] * 0.3, b[2] * 0.36, '#d8ffc0'); ctx.restore(); });
    circ(-14, -120, 16, 'rgba(255,255,255,0.22)');
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(210,255,170,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -112, 48, Math.PI * 1.12, Math.PI * 1.72); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 5; i++) { ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = i % 2 ? '#c8ffa0' : '#8fe07a'; ctx.beginPath(); ctx.ellipse(-40 + i * 20, -74 - (i % 3) * 18, 8, 4, i * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    circ(-24, -96, 5, '#ff6b6b', OUT, 2); circ(-25, -98, 1.8, '#fff'); circ(26, -104, 5, '#ffd24a', OUT, 2); circ(25, -106, 1.8, '#fff'); circ(8, -76, 4.5, '#ff6b6b', OUT, 2);
  }
  function drawTree(o, zone, t) {
    const sc = o.scale || 1;
    const sway = Math.sin(t * 1.1 + (o.seed || 0)) * 2.5;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(sc, sc);
    const tr = getSpr('tree_tr', 116, 90, bakeTreeTrunk, -58, -64);
    ctx.drawImage(tr.cv, -58, -64, 116, 90);
    const ca = getSpr('tree_ca', 176, 152, bakeTreeCanopy, -88, -174);
    ctx.drawImage(ca.cv, -88 + sway * 0.75, -174, 176, 152);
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

  /* v8.3: 학교 건물 — 정적 스프라이트 베이크 + 시계 바늘·경광등만 동적 */
  function bakeSchoolBase(o) {
    ctx.save(); ctx.translate(o.x, o.y);
    const w = o.w || 1400, h = o.h || 460;
    const small = h < 340;
    drawGlow(0, 14, w * 0.56, 50, '#060812', '0:0.42;0.65:0.2;1:0', 1, false);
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
    /* v8.4: 교명 현판(지붕 앞쪽) + 지붕 위 시계탑 */
    rr(-270, -h - 30, 540, 50, 11); fillStroke(linGrad(0, -h - 30, 0, -h + 20, [[0, '#3a5a9a'], [0.5, '#2c4372'], [1, '#14203e']]), OUT, 4.5);
    txt('김해구산중학교', 22, -h - 4, 29, '#ffe066', OUT, 'center', 5.5);
    circ(-226, -h - 5, 17, linGrad(0, -h - 22, 0, -h + 12, [[0, '#fff8d8'], [1, '#ffcf45']]), OUT, 3.2);
    circ(-226, -h - 5, 6, '#c2246c');
    // 시계탑 (지붕 위로 솟은 학교의 상징)
    const tw = small ? 132 : 158, tth = small ? 84 : 148, baseY = -h - 90;
    const peakH = small ? 34 : 48;
    ctx.save();
    rr(-tw / 2, baseY - tth, tw, tth + 8, 9); fillStroke(linGrad(0, baseY - tth, 0, baseY, [[0, '#f8f0dc'], [0.55, '#e2d4b8'], [1, '#b8a482']]), OUT, 5);
    // 종탑 아치 + 종
    if (small) {
      rr(-22, baseY - 22, 44, 22, 5); fillStroke('#2c4372', OUT, 3);
      circ(0, baseY - 10, 5.5, linGrad(0, baseY - 16, 0, baseY - 4, [[0, '#fff0b0'], [1, '#d0902a']]), OUT, 2);
    } else {
      rr(-30, baseY - 40, 60, 38, 7); fillStroke('#2c4372', OUT, 3.4);
      ctx.beginPath(); ctx.arc(0, baseY - 22, 15, Math.PI, 0); ctx.closePath(); fillStroke(linGrad(0, baseY - 37, 0, baseY - 8, [[0, '#fff0b0'], [1, '#d0902a']]), OUT, 2.6);
      circ(0, baseY - 12, 3.6, '#6a4a10');
    }
    // 시계판
    const cfy = baseY - tth + (small ? 36 : 54), cfr = small ? 24 : 40;
    circ(0, cfy, cfr + 6, linGrad(0, cfy - cfr, 0, cfy + cfr, [[0, '#fffdf0'], [1, '#e8dcc0']]), OUT, 4);
    ctx.strokeStyle = '#c9b27a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, cfy, cfr, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; ctx.strokeStyle = k % 3 === 0 ? '#3a2a14' : '#8a7650'; ctx.lineWidth = k % 3 === 0 ? 3.6 : 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (cfr - 9), cfy + Math.sin(a) * (cfr - 9)); ctx.lineTo(Math.cos(a) * (cfr - 3), cfy + Math.sin(a) * (cfr - 3)); ctx.stroke(); }
    circ(0, cfy, 5, '#ffd24a', OUT, 2.2);
    // 탑 지붕 + 풍향계 + 경광등
    poly([[-tw / 2 - 22, baseY - tth], [0, baseY - tth - peakH], [tw / 2 + 22, baseY - tth]], linGrad(0, baseY - tth - peakH, 0, baseY - tth, [[0, '#5c7cb8'], [1, '#253a62']]), OUT, 5);
    rr(-4, baseY - tth - peakH - 18, 8, 22, 3); fillStroke('#ffd24a', OUT, 2.6);
    circ(0, baseY - tth - peakH - 20, 5, '#ff9aa0', OUT, 2);
    ctx.restore();
    // 좌우 기둥 + 현수막
    for (let side = -1; side <= 1; side += 2) {
      const px = side * (w / 2 - 24);
      rr(px - 14, -h + 12, 28, h - 4, 6); fillStroke(linGrad(px - 14, 0, px + 14, 0, [[0, '#f4ecda'], [0.5, '#c9b797'], [1, '#8f7e62']]), OUT, 4);
      rr(px - 28, -h + (small ? 58 : 105), 56, small ? 86 : 112, 6); fillStroke(side < 0 ? '#3a58a0' : '#9a2a3a', OUT, 3.4);
      txt(side < 0 ? '용기' : '도전', px, -h + (small ? 102 : 161), small ? 18 : 22, '#fff2c0', OUT, 'center', 4);
    }
    // 창문 (빛나는 유리 그라데이션 + 창살)
    const winRows = small ? 2 : 3, winH = small ? 52 : 70, winGap = small ? 62 : 110, winStart = small ? 28 : 60;
    for (let r = 0; r < winRows; r++) for (let c = 0; c < 9; c++) {
      if (small && r === winRows - 1 && c >= 3 && c <= 5) continue;
      const wx = -w / 2 + 80 + c * ((w - 160) / 9), wy = -h + winStart + r * winGap;
      const lit = (r === winRows - 1 && (c === 4 || c === 3 || c === 5)) || (r === 0 && c % 3 === 1);
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + winH);
      if (lit) { wg.addColorStop(0, '#fff2b0'); wg.addColorStop(0.55, '#ffc65a'); wg.addColorStop(1, '#e88a24'); }
      else { wg.addColorStop(0, '#8fb4e4'); wg.addColorStop(0.55, '#4a6a9a'); wg.addColorStop(1, '#2a4068'); }
      rr(wx, wy, 78, winH, 6); fillStroke(wg, OUT, 3.2);
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(wx + 6, wy + 6); ctx.lineTo(wx + 32, wy + 6); ctx.lineTo(wx + 16, wy + winH - 6); ctx.lineTo(wx + 6, wy + winH - 6); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(wx + 39, wy); ctx.lineTo(wx + 39, wy + winH); ctx.moveTo(wx, wy + winH / 2); ctx.lineTo(wx + 78, wy + winH / 2); ctx.stroke();
    }
    // 중앙 현관 + 계단
    rr(-80, -110, 160, 116, 8); fillStroke(linGrad(0, -110, 0, 6, [[0, '#6e4a34'], [1, '#3a2418']]), OUT, 4.5);
    rr(-66, -98, 60, 102, 4); fillStroke('#ffb84a', OUT, 3); rr(6, -98, 60, 102, 4); fillStroke('#ffb84a', OUT, 3);
    rr(-120, -132, 240, 26, 6); fillStroke(linGrad(0, -132, 0, -106, [[0, '#a8845c'], [1, '#6a4c2e']]), OUT, 3.5);
    rr(-150, 4, 300, 16, 5); fillStroke('#b9a88c', OUT, 3); rr(-170, 16, 340, 14, 5); fillStroke('#9c8b70', OUT, 3);
    if (!small) txt('교무실', -110, -h + 48, 20, '#fff', OUT, 'center', 4);
    ctx.restore();
  }
  function drawSchoolBuilding(o, t) {
    const w = o.w || 1400, h = o.h || 460;
    const small = h < 340;
    const tth = small ? 84 : 148, baseY = -h - 90;
    const peakH = small ? 34 : 48;
    const x0 = -w / 2 - 64, y0 = -h - 90 - tth - peakH - 60, ww = w + 128, hh = (h + 90 + tth + peakH + 60) + 48;
    const spr = getSpr('school_' + w + '_' + h, ww, hh, function () { bakeSchoolBase(o); }, x0, y0);
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.drawImage(spr.cv, x0, y0, ww, hh);
    // v8.3: 시계 바늘 + 경광등 + 붉은 오라 (동적)
    const cfy = baseY - tth + (small ? 36 : 54), cfr = small ? 24 : 40;
    const nowD = new Date(); const secD = nowD.getSeconds() + (t % 1); const minD = nowD.getMinutes() + secD / 60; const hrD = (nowD.getHours() % 12) + minD / 60;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, cfy); ctx.lineTo(Math.cos(hrD / 12 * Math.PI * 2 - Math.PI / 2) * (cfr * 0.5), cfy + Math.sin(hrD / 12 * Math.PI * 2 - Math.PI / 2) * (cfr * 0.5)); ctx.stroke();
    ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, cfy); ctx.lineTo(Math.cos(minD / 60 * Math.PI * 2 - Math.PI / 2) * (cfr * 0.78), cfy + Math.sin(minD / 60 * Math.PI * 2 - Math.PI / 2) * (cfr * 0.78)); ctx.stroke();
    ctx.strokeStyle = '#d83a2a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, cfy); ctx.lineTo(Math.cos(secD / 60 * Math.PI * 2 - Math.PI / 2) * (cfr * 0.86), cfy + Math.sin(secD / 60 * Math.PI * 2 - Math.PI / 2) * (cfr * 0.86)); ctx.stroke();
    circ(0, cfy, 5, '#ffd24a', OUT, 2.2);
    if (fxLevel > 0.05) {
      drawGlow(0, baseY - tth - peakH - 20, 22, 22, '#ff3b3b', '0:1;1:0', 0.5 + Math.sin(t * 3.4) * 0.35, true);
      drawGlow(0, -h / 2, w * 0.55, (h + 90) / 2 + 10, '#ff2838', '0:0.8;1:0', 0.25 + Math.sin(t * 2) * 0.1, false);
    }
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
    drawGlow(0, -26, 68 * pulse, 90 * pulse, p.color, '0:0.82;0.5:0.36;1:0', 1, false);
    // v7: 상승하는 빛기둥 + 룬 링 + 반짝임
    const beam = ctx.createLinearGradient(0, -30, 0, -220);
    beam.addColorStop(0, rgbaOf(p.color, 0.62)); beam.addColorStop(0.6, rgbaOf(p.color, 0.2)); beam.addColorStop(1, rgbaOf(p.color, 0));
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(-32, -26); ctx.lineTo(-14, -220); ctx.lineTo(14, -220); ctx.lineTo(32, -26); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.strokeStyle = rgbaOf(p.color, 0.9); ctx.lineWidth = 3.6;
    if (fxLevel > 0.05) { ctx.globalAlpha = 0.3; ctx.lineWidth = 11; ctx.beginPath(); ctx.ellipse(0, 0, 48, 21, 0, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 3.6; }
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
  /* =====================================================================
     v8: 고퀄리티 NPC — 개성 있는 의상 · 소품 · 모자 · 표정 · 그림자 · 림라이트
     ===================================================================== */
  function drawNPCBody(n, t) {
    const bob = Math.sin(t * 2.3 + n.x * 0.02) * 1.6;
    const blinkT = Math.sin(t * 1.6 + n.x * 0.05);
    const blink = blinkT > 0.97 ? 0.15 : 1;
    ctx.save();
    ctx.translate(n.x, n.y);
    // multilayer ground shadow
    const nsh = ctx.createRadialGradient(0, 6, 2, 0, 6, 46); nsh.addColorStop(0, 'rgba(6,10,16,0.46)'); nsh.addColorStop(0.6, 'rgba(6,10,16,0.22)'); nsh.addColorStop(1, 'rgba(6,10,16,0)');
    ctx.fillStyle = nsh; ctx.beginPath(); ctx.ellipse(0, 6, 46, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 5, 26, 8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(4,8,18,0.34)'; ctx.fill();

    if (n.kind === 'shop') {
      const col = n.stall || n.color;
      // back fabric backdrop with pattern
      ctx.save();
      rr(-72, -148, 144, 104, 8); fillStroke(linGrad(0, -148, 0, -44, [[0, shade(col, 0.22)], [0.6, col], [1, shade(col, -0.35)]]), OUT, 3.5);
      ctx.globalAlpha = 0.22; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-56 + i * 28, -96, 9, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      // carved wooden poles with gold caps
      [-70, 62].forEach(function (px) {
        rr(px, -158, 10, 150, 4); fillStroke(linGrad(px, 0, px + 10, 0, [[0, '#c98a52'], [0.5, '#9a6434'], [1, '#5a3a1c']]), OUT, 3.2);
        rr(px - 2, -164, 14, 10, 4); fillStroke(linGrad(px, -164, px + 14, -154, [[0, '#fff0a0'], [1, '#d99a1c']]), OUT, 2.4);
        ctx.save(); ctx.globalAlpha = 0.28; ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.4;
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(px + 3, -140 + k * 26); ctx.lineTo(px + 8, -126 + k * 26); ctx.stroke(); }
        ctx.restore();
      });
      // counter: wood planks + carved trim + front cloth
      rr(-78, -44, 156, 50, 10); fillStroke(linGrad(0, -44, 0, 6, [[0, '#e8a862'], [0.45, '#b97c46'], [1, '#744822']]), OUT, 4);
      rr(-78, -44, 156, 15, 7); fillStroke(linGrad(0, -44, 0, -29, [[0, '#ffe0a8'], [1, '#d29a58']]), OUT, 3);
      ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-68, -22 + k * 8); ctx.lineTo(68, -22 + k * 8); ctx.stroke(); }
      for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(-60 + k * 24, -40, 5, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      // awning: gradient stripes + scallops + scallop highlight
      for (let i = 0; i < 7; i++) {
        const x0 = -86 + i * 24.6;
        rr(x0, -184, 24.6, 42, 6);
        fillStroke(i % 2 ? linGrad(0, -184, 0, -142, [[0, '#ffffff'], [0.6, '#f6e6d2'], [1, '#d8c0a4']]) : linGrad(0, -184, 0, -142, [[0, shade(col, 0.45)], [0.55, col], [1, shade(col, -0.22)]]), OUT, 3);
        ctx.beginPath(); ctx.arc(x0 + 12.3, -142, 12.3, 0, Math.PI);
        fillStroke(i % 2 ? '#fff3e0' : shade(col, -0.08), OUT, 3);
      }
      rr(-90, -190, 180, 10, 5); fillStroke(linGrad(0, -190, 0, -180, [[0, '#fff2c0'], [1, '#c98b2c']]), OUT, 3);
      // hanging sign with shop icon
      const signIco = n.id === 'acc' ? '💍' : n.id === 'pot' ? '🧪' : '🥚';
      rr(-26, -128, 52, 34, 8); fillStroke(linGrad(0, -128, 0, -94, [[0, '#fff3cf'], [1, '#e2b878']]), OUT, 3);
      ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -128); ctx.lineTo(-12, -152); ctx.moveTo(12, -128); ctx.lineTo(12, -152); ctx.stroke(); ctx.restore();
      txt(signIco, 0, -111, 22, '#5a3210', null);
      // hanging lanterns with warm glow
      for (let side = -1; side <= 1; side += 2) {
        const lx = side * 90, ly = -150 + Math.sin(t * 3 + side) * 2.5;
        ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(t * 4 + side) * 0.15; const lg = ctx.createRadialGradient(lx, ly + 12, 2, lx, ly + 12, 26); lg.addColorStop(0, 'rgba(255,206,110,0.85)'); lg.addColorStop(1, 'rgba(255,150,50,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly + 12, 26, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx, ly + 2); ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 2; ctx.stroke();
        circ(lx, ly + 12, 8.5, linGrad(lx - 6, ly + 4, lx + 6, ly + 20, [[0, '#ffe89a'], [0.6, '#ffb347'], [1, '#c96a10']]), OUT, 2.4);
        circ(lx - 2, ly + 10, 2.4, '#fff8d0');
        rr(lx - 4, ly + 20, 8, 3, 1.5); fillStroke('#8a5a2c', null);
      }
      // goods on counter (rich per shop)
      if (n.id === 'acc') {
        rr(-52, -48, 104, 6, 3); fillStroke('#8e2a4a', OUT, 2);
        circ(-40, -54, 10, linGrad(-50, -64, -30, -44, [[0, '#fff3a0'], [1, '#e8a020']]), OUT, 3); circ(-40, -54, 4.4, '#fffbe0');
        rr(-18, -62, 16, 16, 4); fillStroke('#4fd68a', OUT, 2.4); circ(-10, -54, 4, '#d8ffe8');
        poly([[10, -48], [26, -48], [22, -64], [14, -64]], linGrad(14, -64, 22, -48, [[0, '#e2b8ff'], [1, '#8a3cf0']]), OUT, 2.4);
        poly([[34, -48], [46, -48], [40, -66]], linGrad(34, -48, 46, -66, [[0, '#9ff3ff'], [1, '#2f8fe0']]), OUT, 2.4);
      } else if (n.id === 'pot') {
        rr(-56, -48, 112, 5, 2.5); fillStroke('#5a3a22', OUT, 2);
        potBottle(-44, -54, '#ff5c6c', 1.05); potBottle(-18, -54, '#3f9bff', 0.95); potBottle(8, -54, '#46d5ff', 1.0); potBottle(34, -54, '#ff9a3d', 0.9);
        // mortar & pestle
        rr(48, -62, 16, 14, 5); fillStroke('#b8a88a', OUT, 2.4); rr(54, -74, 5, 16, 2.5); fillStroke('#e0d0b0', OUT, 2);
        // herb bundle hanging
        ctx.save(); ctx.translate(-78, -126); ctx.rotate(-0.2 + Math.sin(t * 2.4) * 0.06);
        for (let k = -2; k <= 2; k++) { ctx.strokeStyle = k % 2 ? '#7ec850' : '#4f9a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(k * 4, 0); ctx.quadraticCurveTo(k * 6, 14, k * 8, 26); ctx.stroke(); }
        rr(-9, -6, 18, 7, 3); fillStroke('#c98b4c', OUT, 2);
        ctx.restore();
      } else {
        // egg baskets with straw nest
        for (let k = 0; k < 3; k++) {
          const ex = -42 + k * 32, ey = -50;
          ctx.beginPath(); ctx.ellipse(ex, ey - 2, 20, 8, 0, 0, Math.PI * 2); fillStroke('#e8c070', OUT, 2.4);
          ctx.beginPath(); ctx.ellipse(ex, ey - 4, 15, 5, 0, 0, Math.PI * 2); fillStroke('#8a5a2c', OUT, 1.8);
          eggShape(ex - 6, ey - 12, 0.82, ['#8fd0ff', '#c9a2ff', '#ffd36b'][k]); eggShape(ex + 6, ey - 11, 0.72, ['#c9a2ff', '#ffd36b', '#8fd0ff'][k]);
        }
      }
    } else if (n.kind === 'quest') {
      // banner pole + flag + notice board
      rr(56, -186, 8, 186, 3.5); fillStroke(linGrad(56, 0, 64, 0, [[0, '#c98a52'], [1, '#6a4220']]), OUT, 3.2);
      circ(60, -190, 7, linGrad(54, -196, 66, -184, [[0, '#fff2a0'], [1, '#e0a020']]), OUT, 2.6);
      ctx.save(); ctx.translate(64, -178);
      const wave = Math.sin(t * 3) * 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(36, -8 + wave, 70, -4 + wave); ctx.lineTo(58, 18 + wave * 0.6); ctx.lineTo(70, 42 + wave * 0.5); ctx.quadraticCurveTo(36, 34 + wave * 0.4, 0, 44); ctx.closePath();
      fillStroke(linGrad(0, 0, 70, 40, [[0, shade(n.color, 0.4)], [0.6, n.color], [1, shade(n.color, -0.3)]]), OUT, 3.2);
      star4(30, 20 + wave * 0.4, 9, 0, '#fff', OUT);
      ctx.restore();
      // notice board with pinned papers
      rr(-74, -128, 16, 8, 3); fillStroke('#8a5a34', OUT, 2.4);
      rr(-76, -122, 62, 0, 0); // noop
      // clipboard held by npc later
    } else if (n.kind === 'guide') {
      // signpost with planks
      rr(-40, -100, 80, 34, 7); fillStroke(linGrad(0, -100, 0, -66, [[0, '#f0c484'], [0.6, '#c9965a'], [1, '#9a6a38']]), OUT, 3.2);
      ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#6a4220'; ctx.lineWidth = 1.5; for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(-32, -88 + k * 12); ctx.lineTo(32, -88 + k * 12); ctx.stroke(); } ctx.restore();
      txt('길잡이', 0, -82, 17, '#4a2e12', null);
      rr(-5, -66, 10, 70, 4); fillStroke(linGrad(-5, 0, 5, 0, [[0, '#b07a44'], [1, '#6a4220']]), OUT, 3);
      // small flower basket at base
      ctx.beginPath(); ctx.ellipse(30, -6, 16, 8, 0, 0, Math.PI * 2); fillStroke('#d9a45b', OUT, 2.4);
      [['#ff9ac0', -6], ['#fff5a0', 2], ['#c9b8ff', 8]].forEach(function (f) { circ(30 + f[1], -16, 4.5, f[0], OUT, 1.6); circ(30 + f[1], -16, 1.6, '#ffe066'); });
    }

    // ================= NPC character (detailed) =================
    const cy = n.kind === 'shop' ? -124 : -6;
    ctx.save();
    ctx.translate(0, cy - bob);
    const robe = n.robe || n.color;
    // legs / shoes (standing npcs only visible)
    if (n.kind !== 'shop') {
      rr(-14, -20, 11, 20, 4); fillStroke(shade(robe, -0.4), OUT, 3);
      rr(3, -20, 11, 20, 4); fillStroke(shade(robe, -0.4), OUT, 3);
      rr(-16, -5, 15, 7, 3); fillStroke('#4a3324', OUT, 2.4);
      rr(1, -5, 15, 7, 3); fillStroke('#4a3324', OUT, 2.4);
    }
    // back cape / robe for elder & quest
    if (n.kind === 'guide') {
      ctx.save(); const sway = Math.sin(t * 2.1) * 2.5;
      ctx.beginPath(); ctx.moveTo(-26, -56); ctx.quadraticCurveTo(-34 + sway, -20, -28 + sway, 4); ctx.quadraticCurveTo(0, 12, 28 + sway, 4); ctx.quadraticCurveTo(34 + sway, -20, 26, -56); ctx.closePath();
      fillStroke(linGrad(0, -56, 0, 10, [[0, shade(robe, 0.3)], [0.5, robe], [1, shade(robe, -0.35)]]), OUT, 3.4);
      ctx.restore();
    }
    // body: robe with layered collar, sash, pattern
    rr(-23, -58, 46, 50, 14); fillStroke(linGrad(0, -58, 0, -8, [[0, shade(robe, 0.36)], [0.5, robe], [1, shade(robe, -0.32)]]), OUT, 4);
    // collar / lapel
    ctx.beginPath(); ctx.moveTo(-16, -58); ctx.lineTo(0, -36); ctx.lineTo(16, -58); ctx.closePath(); fillStroke(shade(robe, 0.55), OUT, 2.6);
    ctx.beginPath(); ctx.moveTo(-16, -58); ctx.lineTo(0, -44); ctx.lineTo(16, -58); ctx.closePath(); fillStroke(shade(robe, 0.18), OUT, 2);
    // sash
    rr(-23, -30, 46, 9, 4); fillStroke(n.kind === 'quest' ? '#ffd24a' : shade(robe, -0.42), OUT, 2.6);
    if (n.kind === 'guide') { rr(-6, -42, 12, 10, 3); fillStroke('#ffd24a', OUT, 2); }
    if (n.kind === 'quest') { rr(-22, -54, 10, 20, 4); fillStroke('#ffd24a', OUT, 2.2); star4(-17, -44, 4, 0, '#fff8d0', OUT); }
    // arms & hands
    rr(-32, -52, 11, 30, 5); fillStroke(linGrad(-32, -52, -21, -22, [[0, shade(robe, 0.2)], [1, shade(robe, -0.25)]]), OUT, 3);
    rr(21, -52, 11, 30, 5); fillStroke(linGrad(21, -52, 32, -22, [[0, shade(robe, 0.2)], [1, shade(robe, -0.25)]]), OUT, 3);
    circ(-27, -20, 5.5, '#ffe2c4', OUT, 2.4); circ(27, -20, 5.5, '#ffe2c4', OUT, 2.4);
    // apron per role
    if (n.id === 'pot') { rr(-18, -46, 36, 30, 6); fillStroke(linGrad(0, -46, 0, -16, [[0, '#e8f5d8'], [1, '#bfe0a0']]), OUT, 2.4); rr(-8, -28, 16, 12, 3); fillStroke('#8fc86a', OUT, 1.6); }
    if (n.id === 'pet') { rr(-18, -46, 36, 30, 6); fillStroke(linGrad(0, -46, 0, -16, [[0, '#fff0f6'], [1, '#ffc0da']]), OUT, 2.4); circ(0, -30, 6, '#fff', OUT, 1.6); }
    if (n.id === 'acc') { rr(-12, -46, 24, 30, 5); fillStroke(linGrad(0, -46, 0, -16, [[0, '#fff3cf'], [1, '#d9a45b']]), OUT, 2.2); circ(0, -38, 4.5, '#e85a6a', OUT, 1.6); }

    // ---- head
    const hy = -80;
    // hair back (long hair for guide & pet)
    if (n.id === 'guide' || n.id === 'pet' || n.id === 'pot') {
      ctx.beginPath(); ctx.ellipse(0, hy + 6, 27, 26, 0, Math.PI * 0.05, Math.PI * 0.95); fillStroke(linGrad(0, hy - 6, 0, hy + 32, [[0, shade(n.hair, 0.2)], [1, shade(n.hair, -0.3)]]), OUT, 3);
    }
    circ(0, hy, 26, linGrad(-10, hy - 20, 14, hy + 22, [[0, '#fff0dc'], [0.55, '#ffe2c4'], [1, '#e8b890']]), OUT, 4);
    // face shading
    ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#8a4a2a'; ctx.beginPath(); ctx.arc(8, hy + 4, 23, -0.9, 0.9); ctx.closePath(); ctx.fill(); ctx.restore();
    // rim light on head
    ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, hy, 24, Math.PI * 0.74, Math.PI * 1.16); ctx.stroke(); ctx.restore();
    // hair front (bangs) with gradient + highlight
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-26, hy - 2); ctx.arc(0, hy, 26, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(24, hy - 4);
    ctx.quadraticCurveTo(12, hy - 16, 4, hy - 9); ctx.quadraticCurveTo(-2, hy - 18, -10, hy - 10); ctx.quadraticCurveTo(-18, hy - 16, -26, hy - 2); ctx.closePath();
    fillStroke(linGrad(0, hy - 28, 0, hy - 2, [[0, shade(n.hair, 0.38)], [0.5, n.hair], [1, shade(n.hair, -0.25)]]), OUT, 3.4);
    ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, hy, 19, Math.PI * 1.12, Math.PI * 1.55); ctx.stroke();
    ctx.restore();
    // side locks
    rr(-26, hy - 6, 7, 16, 3.5); fillStroke(linGrad(-26, hy, -19, hy + 10, [[0, shade(n.hair, 0.15)], [1, shade(n.hair, -0.3)]]), OUT, 2.4);
    rr(19, hy - 6, 7, 16, 3.5); fillStroke(linGrad(19, hy, 26, hy + 10, [[0, shade(n.hair, 0.15)], [1, shade(n.hair, -0.3)]]), OUT, 2.4);
    // eyes: white + iris + highlight + blink
    [-9, 9].forEach(function (ex) {
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, hy + 1, 4.6, 6 * blink, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = 'rgba(34,26,46,0.6)'; ctx.lineWidth = 1.3; ctx.stroke();
      if (blink > 0.5) { ctx.beginPath(); ctx.ellipse(ex, hy + 1.6, 3.1, 4.4, 0, 0, Math.PI * 2); ctx.fillStyle = n.id === 'pot' ? '#3a7a4a' : n.id === 'pet' ? '#c04a8a' : n.id === 'quest' ? '#2f6fb8' : '#6a4424'; ctx.fill(); ctx.beginPath(); ctx.ellipse(ex, hy + 1.8, 1.7, 2.8, 0, 0, Math.PI * 2); ctx.fillStyle = '#1b1226'; ctx.fill(); ctx.beginPath(); ctx.arc(ex - 1.3, hy - 0.8, 1.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.arc(ex + 1.4, hy + 3.4, 0.8, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
      ctx.restore();
      // brow
      ctx.strokeStyle = shade(n.hair, -0.25); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ex - 4, hy - 7); ctx.quadraticCurveTo(ex, hy - 9, ex + 4, hy - 7); ctx.stroke();
    });
    // cheeks + mouth (beaming)
    ctx.save(); ctx.globalAlpha = 0.55; circ(-15, hy + 9, 4.2, '#ff9aa8'); circ(15, hy + 9, 4.2, '#ff9aa8'); ctx.restore();
    ctx.beginPath(); ctx.arc(0, hy + 8, 6, 0.08 * Math.PI, 0.92 * Math.PI); fillStroke('#a84040', OUT, 2); ctx.beginPath(); ctx.arc(0, hy + 8, 3.4, 0.12 * Math.PI, 0.88 * Math.PI); ctx.fillStyle = '#ff8a9a'; ctx.fill();
    // rosy nose
    circ(0, hy + 3, 1.6, 'rgba(200,120,90,0.5)');

    // ---- role headwear / accessories
    if (n.id === 'acc') {
      // jeweled turban
      ctx.beginPath(); ctx.ellipse(0, hy - 17, 27, 17, 0, Math.PI, Math.PI * 2); fillStroke(linGrad(0, hy - 34, 0, hy - 4, [[0, '#fff0c0'], [0.45, n.color], [1, shade(n.color, -0.4)]]), OUT, 3.2);
      ctx.beginPath(); ctx.ellipse(0, hy - 13, 25, 8, 0, 0, Math.PI * 2); fillStroke(shade(n.color, 0.3), OUT, 2.6);
      poly([[0, hy - 30], [6, hy - 20], [0, hy - 12], [-6, hy - 20]], linGrad(-5, hy - 30, 5, hy - 12, [[0, '#b8fff0'], [1, '#2fb8a0']]), OUT, 2);
      ctx.beginPath(); ctx.moveTo(-25, hy - 12); ctx.quadraticCurveTo(-34, hy + 4, -30, hy + 22); ctx.quadraticCurveTo(-22, hy + 8, -20, hy - 8); ctx.closePath(); fillStroke(shade(n.color, -0.1), OUT, 2.4);
      circ(23, hy + 12, 4, '#ffd24a', OUT, 1.8);
    } else if (n.id === 'pot') {
      // glasses + herb wreath hat
      ctx.beginPath(); ctx.arc(-9, hy + 1, 8, 0, Math.PI * 2); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(9, hy + 1, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, hy + 1); ctx.lineTo(1, hy + 1); ctx.moveTo(-17, hy + 1); ctx.lineTo(-25, hy - 2); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#bfe8ff'; ctx.beginPath(); ctx.arc(-11, hy - 1, 4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(7, hy - 1, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      // leaf wreath
      for (let k = -3; k <= 3; k++) { const a = -Math.PI / 2 + k * 0.36; const lx = Math.cos(a) * 25, ly = hy - 4 + Math.sin(a) * 22; ctx.save(); ctx.translate(lx, ly); ctx.rotate(a + Math.PI / 2); ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.2, 0, 0, Math.PI * 2); fillStroke(k % 2 ? '#7ec850' : '#4f9a3a', OUT, 1.8); ctx.restore(); }
    } else if (n.id === 'pet') {
      // wide hat with ribbon + egg ornament
      ctx.beginPath(); ctx.ellipse(0, hy - 16, 38, 10, 0, 0, Math.PI * 2); fillStroke(linGrad(0, hy - 26, 0, hy - 6, [[0, '#fff0f6'], [1, '#e88ab0']]), OUT, 3);
      rr(-20, hy - 38, 40, 24, 10); fillStroke(linGrad(0, hy - 38, 0, hy - 14, [[0, shade(n.color, 0.35)], [1, shade(n.color, -0.2)]]), OUT, 3);
      rr(-20, hy - 20, 40, 6, 3); fillStroke('#ffd24a', OUT, 2);
      eggShape(16, hy - 32, 0.7, '#ffd36b');
      ctx.beginPath(); ctx.moveTo(-16, hy - 22); ctx.quadraticCurveTo(-32, hy - 12 + Math.sin(t * 3) * 2, -34, hy + 2); ctx.lineTo(-26, hy - 2); ctx.quadraticCurveTo(-22, hy - 12, -8, hy - 18); ctx.closePath(); fillStroke('#ff8ac0', OUT, 2);
    } else if (n.id === 'quest') {
      // officer cap with badge + feather
      rr(-26, hy - 30, 52, 16, 8); fillStroke(linGrad(0, hy - 30, 0, hy - 14, [[0, shade(n.color, 0.45)], [1, shade(n.color, -0.2)]]), OUT, 3);
      ctx.beginPath(); ctx.ellipse(0, hy - 14, 28, 8, 0, 0, Math.PI); fillStroke(shade(n.color, -0.35), OUT, 2.6);
      rr(-26, hy - 18, 52, 6, 3); fillStroke('#ffd24a', OUT, 2);
      star4(0, hy - 23, 6, 0, '#ffe066', OUT);
      ctx.beginPath(); ctx.moveTo(18, hy - 28); ctx.quadraticCurveTo(38, hy - 52, 50, hy - 40 + Math.sin(t * 3) * 2); ctx.quadraticCurveTo(36, hy - 36, 24, hy - 20); ctx.closePath(); fillStroke('#ff6fa5', OUT, 2.2);
      // clipboard
      ctx.save(); ctx.translate(28, -32); ctx.rotate(0.12);
      rr(-10, -14, 20, 26, 3); fillStroke('#fff8e8', OUT, 2.2); rr(-6, -17, 12, 6, 2); fillStroke('#c98b4c', OUT, 1.8);
      ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.6; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-6, -6 + k * 6); ctx.lineTo(6, -6 + k * 6); ctx.stroke(); }
      ctx.restore();
    } else if (n.id === 'guide') {
      // elder bun + silver hairpin + hanbok ribbon
      circ(0, hy - 28, 12, linGrad(0, hy - 40, 0, hy - 16, [[0, '#ffffff'], [1, '#b8b8c8']]), OUT, 3);
      rr(-19, hy - 29, 38, 5, 2.5); fillStroke('#ffd24a', OUT, 1.8);
      circ(-22, hy - 28, 3.4, '#ff5c6c', OUT, 1.4); circ(22, hy - 28, 3.4, '#ff5c6c', OUT, 1.4);
      // wooden staff with gourd
      ctx.save(); ctx.translate(36, -18);
      rr(-3, -78, 6, 92, 3); fillStroke(linGrad(-3, 0, 3, 0, [[0, '#d9a45b'], [1, '#7a4e28']]), OUT, 2.6);
      circ(0, -76, 9, linGrad(-6, -84, 6, -68, [[0, '#ffe89a'], [1, '#d98a3c']]), OUT, 2.4);
      circ(0, -88, 6, linGrad(-4, -94, 4, -82, [[0, '#fff0b0'], [1, '#d98a3c']]), OUT, 2.2);
      ctx.restore();
      // ginseng/root smile for elder
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, hy + 12); ctx.quadraticCurveTo(0, hy + 16, 5, hy + 12); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  /* v8.3: NPC 라벨·역할 배지·퀘스트 마커 — 매 프레임 동적 오버레이 */
  function drawNPCLabels(n, t, marker) {
    ctx.save();
    ctx.translate(n.x, n.y);
    // labels (v8.4: NPC 역할 배지 고도화 — 발밑 컬러 링 + 아이콘 배지 + 큰 이름표)
    ctx.globalAlpha = 0.7 + Math.sin(t * 2.4 + n.x * 0.03) * 0.2;
    ctx.strokeStyle = n.color; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 14;
    ctx.beginPath(); ctx.ellipse(0, 8, 58, 22, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const labelY = n.kind === 'shop' ? -210 : (n.kind === 'guide' ? -140 : -176);
    const rw = Math.max(104, n.role.length * 17 + 66);
    // badge backdrop + pill
    rr(-rw / 2 - 4, labelY - 21, rw + 8, 42, 21); fillStroke('rgba(16,10,32,0.92)', OUT, 2.4);
    rr(-rw / 2, labelY - 17, rw, 34, 17); fillStroke(linGrad(0, labelY - 17, 0, labelY + 17, [[0, shade(n.color, 0.45)], [0.55, n.color], [1, shade(n.color, -0.28)]]), OUT, 2.8);
    ctx.save(); ctx.globalAlpha = 0.3; rr(-rw / 2 + 6, labelY - 14, rw - 12, 9, 5); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    // role icon disc
    const ir = 15, ix = -rw / 2 + 20;
    circ(ix, labelY, ir, linGrad(0, labelY - ir, 0, labelY + ir, [[0, '#ffffff'], [1, shade(n.color, 0.2)]]), OUT, 2.8);
    ctx.save(); ctx.translate(ix, labelY);
    if (n.id === 'acc') { poly([[0, -9], [9, -2], [5, 8], [-5, 8], [-9, -2]], '#7a3ce0', OUT, 1.6); poly([[0, -9], [9, -2], [0, -1]], 'rgba(255,255,255,0.6)', null); }
    else if (n.id === 'pot') { rr(-5, -2, 10, 11, 3); fillStroke('#ff7a1a', OUT, 1.6); rr(-3, -9, 6, 8, 2); fillStroke('#e8d8b8', OUT, 1.6); circ(-1, 3, 2, 'rgba(255,255,255,0.8)'); }
    else if (n.id === 'pet') { ctx.beginPath(); ctx.ellipse(0, 1, 7, 9.5, 0, 0, Math.PI * 2); fillStroke('#ff5c9a', OUT, 1.8); circ(-2.4, -2, 1.8, 'rgba(255,255,255,0.85)'); circ(2.6, 2, 1.4, '#ffe066'); }
    else if (n.id === 'quest') { rr(-7, -9, 14, 18, 2); fillStroke('#d8e8ff', OUT, 1.6); ctx.strokeStyle = '#3a5a9a'; ctx.lineWidth = 1.6; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-4, -5 + k * 4.4); ctx.lineTo(4, -5 + k * 4.4); ctx.stroke(); } }
    else { circ(0, 0, 8, '#fff'); ctx.strokeStyle = '#1f6a34'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke(); poly([[0, -9], [2.4, -2.4], [9, 0], [2.4, 2.4], [0, 9], [-2.4, 2.4], [-9, 0], [-2.4, -2.4]], '#3f9e57', null); }
    ctx.restore();
    txt(n.role, 14, labelY, 17, '#fff', OUT, 'center', 3.6);
    ctx.save(); ctx.lineJoin = 'round'; ctx.font = '900 22px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = OUT; ctx.lineWidth = 8; ctx.strokeText(n.name, 0, labelY - 38);
    ctx.fillStyle = '#fff'; ctx.fillText(n.name, 0, labelY - 38);
    ctx.restore();

    // quest marker (bouncing badge)
    if (marker) {
      const my = labelY - 78 + Math.sin(t * 5) * 6;
      drawGlow(0, my, 32, 32, marker === '!' ? '#ffdc5a' : '#6ef096', '0:0.9;1:0', 0.35, false);
      circ(0, my, 18, linGrad(0, my - 16, 0, my + 16, [[0, marker === '!' ? '#fff6b0' : '#b8ffc8'], [1, marker === '!' ? '#ffb020' : '#3fc86a']]), OUT, 4);
      txt(marker, 0, my + 1, 27, marker === '!' ? '#7a3a00' : '#0f4a22', null);
    }
    ctx.restore();
  }

  /* v8.3: NPC 스프라이트 캐시 래퍼 — 몸체는 1회 굽고, 라벨·마커만 매 프레임 */
  function drawNPC(n, t, marker) {
    const s = getSpr('npc:' + n.id, 248, 286, function () { ctx.translate(124, 246); drawNPCBody(n, 0.37); }, -124, -246);
    ctx.drawImage(s.cv, n.x - 124, n.y - 246, 248, 286);
    drawNPCLabels(n, t, marker);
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
  /* =====================================================================
     v8: 고퀄리티 허수아비 — 짚단 · 나무결 · 표적 과녁 · 꿰맨 베 sack 머리
     ===================================================================== */
  /* v8.3: 허수아비 — 정적 몸체는 스프라이트 1회 베이크, 흔들림·피격 플래시·라벨은 동적 */
  function bakeDummyBody(t) {
    // multilaer shadow
    drawGlow(0, 6, 56, 17, '#060c08', '0:0.46;0.6:0.22;1:0', 1, false);
    ctx.fillStyle = 'rgba(8,14,8,0.32)'; ctx.beginPath(); ctx.ellipse(0, 5, 32, 9, 0, 0, Math.PI * 2); ctx.fill();
    // grass tufts at base
    for (let k = 0; k < 6; k++) { const gx = -38 + k * 15 + (k % 2) * 4; ctx.strokeStyle = k % 2 ? '#3f8a3a' : '#5cb055'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(gx, 6); ctx.quadraticCurveTo(gx - 3, -6, gx - 6, -14); ctx.stroke(); ctx.beginPath(); ctx.moveTo(gx + 3, 6); ctx.quadraticCurveTo(gx + 5, -4, gx + 8, -11); ctx.stroke(); }
    // wooden base: log + cross feet
    rr(-36, -10, 72, 15, 7); fillStroke(linGrad(0, -10, 0, 5, [[0, '#d9a05c'], [0.5, '#b07a44'], [1, '#6e4622']]), OUT, 3.6);
    rr(-30, -14, 60, 6, 3); fillStroke(linGrad(0, -14, 0, -8, [[0, '#f2c48a'], [1, '#c08a50']]), OUT, 2.4);
    ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#5a3616'; ctx.lineWidth = 1.6; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(-16 + k * 16, 0, 9, 4, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore();
    // carved post with wood grain
    rr(-9, -74, 18, 66, 5); fillStroke(linGrad(-9, 0, 9, 0, [[0, '#d9a05c'], [0.45, '#b07a44'], [1, '#5a3a1c']]), OUT, 4);
    ctx.save(); ctx.globalAlpha = 0.32; ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-4 + (k % 2) * 2, -70 + k * 15); ctx.quadraticCurveTo(0, -64 + k * 15, 4, -58 + k * 15); ctx.stroke(); }
    ctx.restore();
    // rope bindings on post
    for (let k = 0; k < 2; k++) { rr(-11, -62 + k * 9, 22, 5, 2.5); fillStroke('#e8d09a', OUT, 2); }
    // crossbar arms with wrapped cloth + straw hands bursting out
    rr(-68, -100, 136, 14, 7); fillStroke(linGrad(0, -100, 0, -86, [[0, '#f2c48a'], [0.5, '#c9915a'], [1, '#8a5a2e']]), OUT, 4);
    [-68, 68].forEach(function (ex, i) {
      const dir = i === 0 ? -1 : 1;
      // rope wrap
      for (let k = 0; k < 3; k++) { rr(ex - 6 + dir * k * 5, -103, 6, 20, 2.5); fillStroke(k % 2 ? '#f0dca8' : '#d9be82', OUT, 1.8); }
      // straw hand fanning out
      for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(ex + dir * 14, -93); ctx.rotate(dir * (-0.5 + k * 0.32)); ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(dir * 16, -5); ctx.lineTo(dir * 18, 0); ctx.lineTo(dir * 15, 5); ctx.lineTo(0, 3); ctx.closePath(); fillStroke(k % 2 ? '#ffe884' : '#f2c94a', OUT, 2); ctx.restore(); }
    });
    // straw skirt under body
    for (let k = -5; k <= 5; k++) { const a = k * 0.15; ctx.save(); ctx.translate(k * 6, -50); ctx.rotate(a + Math.sin(t * 2.2 + k) * 0.05); ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.lineTo(2 + k * 0.4, 15 + (k % 2) * 4); ctx.closePath(); fillStroke(k % 2 ? '#ffe884' : '#f2c94a', OUT, 2); ctx.restore(); }
    // burlap body sack with gradient, weave texture, patches
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-32, -112); ctx.quadraticCurveTo(-38, -80, -30, -48); ctx.lineTo(30, -48); ctx.quadraticCurveTo(38, -80, 32, -112); ctx.closePath();
    fillStroke(linGrad(-12, -114, 16, -48, [[0, '#d97a8c'], [0.42, '#b94a62'], [0.78, '#8f2f46'], [1, '#621a2e']]), OUT, 4.6);
    ctx.globalAlpha = 0.18; ctx.strokeStyle = '#ffd0d8'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(-32, -64 + k * 6); ctx.lineTo(32, -64 + k * 6); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-20, -112); ctx.lineTo(-20, -48); ctx.moveTo(0, -112); ctx.lineTo(0, -48); ctx.moveTo(20, -112); ctx.lineTo(20, -48); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-16, -88, 8, 20, 0.12, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // patch with stitches
    ctx.save(); ctx.translate(18, -62); ctx.rotate(-0.18); rr(-8, -8, 16, 16, 3); fillStroke('#e8c070', OUT, 2); ctx.strokeStyle = '#7a4a1a'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]); ctx.strokeRect(-5, -5, 10, 10); ctx.setLineDash([]); ctx.restore();
    // target rings painted on chest
    circ(0, -84, 20, '#fff6e8', OUT, 3);
    circ(0, -84, 14, '#e8453c', OUT, 2);
    circ(0, -84, 8, '#fff6e8', OUT, 2);
    circ(0, -84, 3.4, '#e8453c', OUT, 1.6);
    // rope belt with knot
    rr(-32, -56, 64, 8, 4); fillStroke(linGrad(0, -56, 0, -48, [[0, '#f0dca8'], [1, '#c9ae74']]), OUT, 2.6);
    ctx.beginPath(); ctx.moveTo(24, -52); ctx.quadraticCurveTo(36, -46 + Math.sin(t * 3) * 2, 34, -34); ctx.quadraticCurveTo(28, -42, 20, -48); ctx.closePath(); fillStroke('#e8d09a', OUT, 2.2);
    // top collar rope + straw neck tuft
    rr(-24, -116, 48, 9, 4); fillStroke(linGrad(0, -116, 0, -107, [[0, '#f2dca8'], [1, '#bfa26a']]), OUT, 2.6);
    for (let k = -3; k <= 3; k++) { ctx.save(); ctx.translate(k * 5, -118); ctx.rotate(k * 0.22); ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.lineTo(k * 1.2, -11 - (k % 2) * 3); ctx.closePath(); fillStroke(k % 2 ? '#ffe884' : '#f2c94a', OUT, 1.9); ctx.restore(); }
    // head: burlap sack with stitched face
    const hy = -142;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-27, hy + 14); ctx.quadraticCurveTo(-32, hy - 10, -14, hy - 25); ctx.quadraticCurveTo(0, hy - 31, 14, hy - 25); ctx.quadraticCurveTo(32, hy - 10, 27, hy + 14); ctx.quadraticCurveTo(0, hy + 24, -27, hy + 14); ctx.closePath();
    fillStroke(linGrad(-12, hy - 26, 14, hy + 20, [[0, '#f0dab8'], [0.5, '#d9bd92'], [1, '#a8865a']]), OUT, 4);
    ctx.globalAlpha = 0.22; ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-22, hy - 16 + k * 8); ctx.lineTo(22, hy - 16 + k * 8); ctx.stroke(); }
    ctx.restore();
    // stitched X eyes
    [[-10, hy - 2], [10, hy - 2]].forEach(function (e) {
      ctx.strokeStyle = OUT; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(e[0] - 5, e[1] - 5); ctx.lineTo(e[0] + 5, e[1] + 5); ctx.moveTo(e[0] + 5, e[1] - 5); ctx.lineTo(e[0] - 5, e[1] + 5); ctx.stroke();
      ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(e[0] - 4, e[1] - 4); ctx.lineTo(e[0] + 4, e[1] + 4); ctx.moveTo(e[0] + 4, e[1] - 4); ctx.lineTo(e[0] - 4, e[1] + 4); ctx.stroke();
    });
    // stitched smile + rosy cheeks
    ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, hy + 4, 9, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, hy + 4, 9, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 4.4, hy + 10); ctx.lineTo(k * 4.4, hy + 15); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke(); }
    ctx.save(); ctx.globalAlpha = 0.5; circ(-17, hy + 6, 4.6, '#ff9aa8'); circ(17, hy + 6, 4.6, '#ff9aa8'); ctx.restore();
    // straw scarecrow hat with ribbon + sunflower
    ctx.beginPath(); ctx.ellipse(0, hy - 26, 44, 12, 0, 0, Math.PI * 2); fillStroke(linGrad(0, hy - 38, 0, hy - 14, [[0, '#ffe89a'], [0.55, '#f2b93c'], [1, '#b87a12']]), OUT, 4);
    ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(0, hy - 26, 12 + k * 7, 3.4 + k * 1.8, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.restore();
    rr(-24, hy - 56, 48, 30, 10); fillStroke(linGrad(0, hy - 56, 0, hy - 26, [[0, '#fff0a0'], [0.55, '#ffcf4a'], [1, '#d99a1c']]), OUT, 4);
    rr(-24, hy - 34, 48, 8, 3.5); fillStroke(linGrad(0, hy - 34, 0, hy - 26, [[0, '#ff6a5a'], [1, '#c43a2a']]), OUT, 2.6);
    // sunflower pin
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.sin(t * 1.5) * 0.1; circ(18 + Math.cos(a) * 5.6, hy - 38 + Math.sin(a) * 5.6, 3.4, '#ffd23c', OUT, 1.2); }
    circ(18, hy - 38, 3.8, '#7a4a1a', OUT, 1.4);
    // patch on hat
    rr(-22, hy - 50, 12, 10, 2.5); fillStroke('#7fd8a0', OUT, 1.8);
  }
  function drawDummy(d, t) {
    ctx.save(); ctx.translate(d.x, d.y);
    if (d.wobble > 0) ctx.rotate(Math.sin(d.wobble * 42) * 0.1 * d.wobble);
    const pop = d.pop > 0 ? 1 + Math.sin(d.pop * 10) * 0.04 : 1;
    ctx.scale(pop, pop);
    const spr = getSpr('dummy_body', 196, 238, function () { bakeDummyBody(0.37); }, -98, -206);
    ctx.drawImage(spr.cv, -98, -206, 196, 238);
    // flash
    if (d.flash > 0) {
      ctx.globalAlpha = Math.min(0.7, d.flash * 2.2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -104, 64, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // label
    ctx.save(); ctx.font = '900 22px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = 8; ctx.strokeText('허수아비', d.x, d.y - 220);
    const tg = ctx.createLinearGradient(0, d.y - 234, 0, d.y - 206); tg.addColorStop(0, '#fffbe0'); tg.addColorStop(1, '#ffd24a');
    ctx.fillStyle = tg; ctx.fillText('허수아비', d.x, d.y - 220);
    ctx.restore();
    if (d.hp < d.maxHp) {
      const w = 96, p = Math.max(0, d.hp / d.maxHp);
      rr(d.x - w / 2 - 2, d.y - 206, w + 4, 14, 7); fillStroke('rgba(20,15,30,0.85)', OUT, 2.4);
      rr(d.x - w / 2, d.y - 204, (w) * p, 10, 5); fillStroke(p > 0.35 ? linGrad(d.x - w / 2, 0, d.x + w / 2, 0, [[0, '#ffb020'], [1, '#ffe066']]) : '#ff5c5c', null);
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
    /* v8.4: 보스 상시 오라 — 은은한 기운 + 발밑 룬 링 + 상승하는 영혼 불씨 */
    if (fxLevel > 0.05) {
      const idleA = (m.phase || 1) >= 4 ? 0.52 : 0.36;
      const colA = kind === 'suroKing' ? '125,242,208' : '255,80,80';
      ctx.save();
      const pA = idleA + Math.sin(t * 2.2 + uid) * 0.08;
      const rA = H * (0.78 + Math.sin(t * 1.6 + uid) * 0.05);
      const gI = ctx.createRadialGradient(0, -H * 0.48, H * 0.1, 0, -H * 0.48, rA);
      gI.addColorStop(0, 'rgba(' + colA + ',' + (0.36 * pA).toFixed(3) + ')');
      gI.addColorStop(0.6, 'rgba(' + colA + ',' + (0.16 * pA).toFixed(3) + ')');
      gI.addColorStop(1, 'rgba(' + colA + ',0)');
      ctx.fillStyle = gI; ctx.beginPath(); ctx.ellipse(0, -H * 0.46, rA, rA * 0.92, 0, 0, Math.PI * 2); ctx.fill();
      if (quality !== 'low') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(0, 2, 10, 0, 2, H * 0.86);
        gr.addColorStop(0, 'rgba(' + colA + ',' + (0.3 * pA).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + colA + ',0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 2, H * 0.86, H * 0.32, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(' + colA + ',' + (0.5 + Math.sin(t * 2.4 + uid) * 0.25).toFixed(3) + ')'; ctx.lineWidth = 3.4; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -t * 26;
        ctx.beginPath(); ctx.ellipse(0, 2, H * 0.84, H * 0.3, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        for (let k = 0; k < 7; k++) {
          const ph = ((t * 0.35 + k * 0.143) % 1);
          const ex = Math.sin(k * 2.4 + t * 0.8) * H * 0.7, ey = 4 - ph * H * 2.1;
          ctx.save(); ctx.globalAlpha = (1 - ph) * 0.75;
          star4(ex, ey, 4 + (k % 3) * 2, t * 2 + k, kind === 'suroKing' ? '#b8fff0' : '#ffb090', null); ctx.restore();
        }
      }
      ctx.restore();
    }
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
    if (m.hitKick > 0) sc *= 1 + m.hitKick * 0.09; // v8.3: 피격 시 탄력 있는 움찔 스쿼시

    // v7: 다층 접지 그림자 + 엘리트/보스 룬 오라 + 보스급 고에너지 글로우
    if (m.deadT <= 0) {
      drawGlow(0, 4, 46 * sc, 16 * sc, '#060914', '0:0.46;0.6:0.2;1:0', 1, false);
      if (def.tier !== 'normal') {
        const boss = def.tier === 'boss';
        drawGlow(0, -18, (boss ? 96 : 82) * sc, (boss ? 64 : 50) * sc, boss ? '#ff3c5a' : '#ffb020', boss ? '0:0.5;0.55:0.2;1:0' : '0:0.52;0.55:0.22;1:0', 1, true);
        if (fxLevel > 0.05) {
          spellCircle(0, 2, (boss ? 66 : 46) * sc, boss ? '#ff5c7a' : '#ffb347', t * (boss ? 1.2 : 1.6), 0.58, { squash: 0.36, ticks: boss ? 16 : 10, sides: boss ? 6 : 4 });
          if (!boss) {
            /* v8.4: 엘리트 이중 황금 룬 링 — 일반 몹과 한눈에 구분 */
            ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(t * 5) * 0.16;
            ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = t * 26;
            ctx.beginPath(); ctx.ellipse(0, 2, 64 * sc, 25 * sc, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
            ctx.restore();
          }
        }
        for (let k = 0; k < (boss ? 5 : 4); k++) {
          const a = t * (boss ? 1.4 : 1.9) + k * 1.6, rr2 = (boss ? 62 : 46) * sc;
          ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(t * 4 + k) * 0.3;
          star4(Math.cos(a) * rr2, -18 + Math.sin(a * 1.3) * 20, (boss ? 5 : 4.3) * sc, t * 2 + k, boss ? '#ff8fa8' : '#ffec8a', null); ctx.restore();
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
      /* v8.4: 광부 헬멧 + 램프 · 흙덩이 — 두더지 실루엣을 한눈에 */
      ctx.beginPath(); ctx.ellipse(0, -48 + bob, 24, 15, 0, Math.PI, Math.PI * 2); ctx.closePath(); fillStroke('#ffcf3f', OUT, 3.2);
      rr(-26, -49 + bob, 52, 6, 3); fillStroke('#f0a81a', OUT, 2.6);
      circ(16, -55 + bob, 6, '#fff8c8', OUT, 2.2); circ(16, -55 + bob, 2.6, '#fffbe8');
      for (let i = 0; i < 3; i++) { const da = t * 3 + i * 2.1; circ(Math.cos(da) * 30 - 14, -4 - Math.abs(Math.sin(da)) * 9, 3.4, '#6b4a2a', OUT, 1.6); }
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
      /* v8.4: 등털 갈기 + 콧김 — 멧돼지 실루엣 강조 */
      poly([[-18, -52 + bob], [-12, -68 + bob], [-4, -54 + bob]], shade(body, -0.32), OUT, 2.6);
      poly([[-2, -56 + bob], [6, -76 + bob], [12, -56 + bob]], shade(body, -0.32), OUT, 2.6);
      ctx.save(); ctx.globalAlpha = 0.55; circ(59, -31 + bob + Math.sin(t * 6) * 2, 5.5, '#ffffff'); circ(68, -39 + bob + Math.sin(t * 6 + 1) * 2, 3.6, '#ffffff'); ctx.restore();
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
      /* v8.4: 연잎 발판 + 물방울 — 두꺼비 실루엣 강조 */
      ell(0, 2, 48, 12, '#3f8f3a', OUT, 3);
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(30, 2); ctx.strokeStyle = '#2a6a2a'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.save(); ctx.globalAlpha = 0.6; circ(-28 + Math.sin(t * 2) * 4, -58 + Math.cos(t * 3) * 3, 5, 'rgba(200,240,255,0.6)', '#bfe8ff', 1.6); circ(26 + Math.cos(t * 2.4) * 4, -62 + Math.sin(t * 2.8) * 3, 3.6, 'rgba(200,240,255,0.6)', '#bfe8ff', 1.4); ctx.restore();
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
      /* v8.4: 목걸이 방울 + 자루 반짝임 — 도둑고양이 실루엣 강조 */
      circ(20, -27 + bob, 5, '#ffd24a', OUT, 2);
      star4(-30 + Math.sin(t * 4) * 3, -28 + Math.cos(t * 5) * 3, 4.6, t * 3, '#ffe066', OUT);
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
      ctx.save();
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
      ctx.save(); if (fxLevel > 0.05) drawGlow(0, hy, 56, 56, '#7df2d0', '0:0.4;1:0', 0.7, true);
      circ(0, hy, 38, '#f4efd8', OUT, 5); ctx.restore();
      rr(-24, hy + 14, 48, 24, 10); fillStroke('#eee8cf', OUT, 4);
      // jaw teeth
      for (let i = -2; i <= 2; i++) { rr(i * 9 - 4, hy + 22, 8, 12, 2); fillStroke('#fffbe8', OUT, 2); }
      // eye sockets + soul flame
      ctx.save(); if (fxLevel > 0.05) drawGlow(0, hy - 4, 46, 32, accent, '0:0.45;1:0', 0.8, true);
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
      ctx.save(); if (fxLevel > 0.05) drawGlow(0, fy + 4, 44 + Math.sin(t * 7) * 6, 44 + Math.sin(t * 7) * 6, enraged ? '#ff5c2a' : '#ff3b5c', '0:0.7;1:0', 0.8, true);
      circ(0, fy + 4, 18 + Math.sin(t * 7) * 3, enraged ? '#ff5c2a' : '#ff3b5c', OUT, 3.5); circ(0, fy + 4, 8, '#ffe066'); ctx.restore();
      // giant shoulders + claws
      rr(-104, fy - 26, 52, 44, 14); fillStroke('#3a2c52', OUT, 5); rr(52, fy - 26, 52, 44, 14); fillStroke('#3a2c52', OUT, 5);
      circ(-84, fy + 22, 22, '#3a2c52', OUT, 4.5); circ(84, fy + 22, 22, '#3a2c52', OUT, 4.5);
      for (let i = -1; i <= 1; i++) poly([[-84 + i * 14, fy + 34], [-84 + i * 14 + 5, fy + 56], [-84 + i * 14 + 10, fy + 34]], '#ff3b5c', OUT, 2.4);
      for (let i = -1; i <= 1; i++) poly([[84 + i * 14, fy + 34], [84 + i * 14 - 5, fy + 56], [84 + i * 14 - 10, fy + 34]], '#ff3b5c', OUT, 2.4);
      // horned skull mask
      const hy = fy - 70;
      ctx.save(); if (fxLevel > 0.05) drawGlow(0, hy, 62, 62, enraged ? '#ff5c2a' : '#ff3b5c', '0:0.4;1:0', 0.7, true);
      circ(0, hy, 42, '#20142c', OUT, 5.5); ctx.restore();
      // mask plate
      poly([[-24, hy - 26], [0, hy - 34], [24, hy - 26], [28, hy + 8], [0, hy + 32], [-28, hy + 8]], '#ddd6e8', OUT, 3.6);
      // horns
      ctx.save();
      poly([[-36, hy - 26], [-74, hy - 74], [-52, hy - 34], [-28, hy - 10]], '#ffd24a', OUT, 3.6);
      poly([[36, hy - 26], [74, hy - 74], [52, hy - 34], [28, hy - 10]], '#ffd24a', OUT, 3.6);
      ctx.restore();
      // eyes
      ctx.save(); if (fxLevel > 0.05) drawGlow(0, hy - 1, 36, 22, '#ff3b3b', '0:0.4;1:0', 0.8, true);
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

    if (m.preview) return; // v8.5: 도감 프리뷰 캔버스에는 이름표·HP바 없이 몬스터만
    if (m.deadT > 0 || m.spawnT > 0.2) return;

    // ---- name + hp bar
    const isPvpT = def.tier === 'pvp';
    const spriteBoss = (def.kind === 'suroKing' || def.kind === 'gosanLord') && bossReady[def.kind];
    const top = spriteBoss ? (m.y - (def.kind === 'suroKing' ? 120 : 106) * def.scale - 30) : (m.y - 92 * def.scale - (def.tier === 'boss' ? 70 : isPvpT ? 30 : def.tier === 'elite' ? 22 : 12));
    const label = (isPvpT ? '' : 'Lv.' + m.level + ' ') + def.name;
    const size = def.tier === 'boss' ? 26 : (def.tier === 'elite' || isPvpT) ? 21 : 18;
    /* v8.4: 몹 종류별 이름표 색 — 두더지·멧돼지·두꺼비·고양이를 작은 화면에서도 구분 */
    const normalCol = ({ mole: '#ffe4c4', boar: '#ffc2a0', toad: '#c6ff8a', cat: '#ffe08a' })[kind] || '#fff';
    const labelCol = def.tier === 'boss' ? '#ffd0d8' : isPvpT ? '#ffd0e8' : def.tier === 'elite' ? '#ffe066' : normalCol;
    txt(label, m.x, top, size, labelCol, OUT, 'center', 6);
    /* v8.4: 엘리트 왕관 — 이름표 위에 반짝이는 금빛 왕관과 회전 광선 */
    if (def.tier === 'elite') {
      const cX = m.x, cY = top - 42 + Math.sin(t * 3 + (m.uid || 0)) * 3;
      const crp = 0.85 + Math.sin(t * 5 + (m.uid || 0)) * 0.15;
      ctx.save();
      if (fxLevel > 0.05) drawGlow(cX, cY, 56 * crp, 40 * crp, '#ffd24a', '0:0.85;0.55:0.3;1:0', 1, true);
      ctx.save(); ctx.translate(cX, cY + 8); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.15;
      for (let r = 0; r < 6; r++) {
        const a = t * 1.1 + r * (Math.PI / 3);
        ctx.strokeStyle = r % 2 ? '#fff3a0' : '#ffd24a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 27); ctx.stroke();
      }
      ctx.restore();
      const cw = 34;
      poly([[cX - cw, cY + 12], [cX - cw - 4, cY - 12], [cX - cw * 0.45, cY - 2], [cX, cY - 20], [cX + cw * 0.45, cY - 2], [cX + cw + 4, cY - 12], [cX + cw, cY + 12]], linGrad(0, cY - 20, 0, cY + 12, [[0, '#fff6b0'], [0.5, '#ffd24a'], [1, '#e08a10']]), OUT, 3.6);
      rr(cX - cw - 2, cY + 7, cw * 2 + 4, 9, 4); fillStroke('#ffb020', OUT, 2.8);
      circ(cX, cY - 8, 5.5, '#ff3b5c', OUT, 2.2); circ(cX - cw + 4, cY + 2, 4, '#5ce0ff', OUT, 2); circ(cX + cw - 4, cY + 2, 4, '#5ce0ff', OUT, 2);
      star4(cX, cY - 26, 8 + Math.sin(t * 7) * 2, t * 4, '#ffffff', '#ffd24a');
      ctx.restore();
    }
    const hpFlash = m.hitFlash > 0 ? Math.min(0.85, m.hitFlash * 3) : 0;
    if (def.tier !== 'normal') {
      const bw = def.tier === 'boss' ? 200 : (isPvpT ? 140 : 118);
      const badgeW = def.tier === 'elite' ? 74 : 58;
      const badge = def.tier === 'boss' ? 'BOSS' : (isPvpT ? 'PVP' : '★ ELITE');
      const bc = def.tier === 'boss' ? '#ff3b5c' : (isPvpT ? '#ff4f8a' : '#ff9a2a');
      rr(m.x - bw / 2, top - 22, bw, 11, 5.5); fillStroke('rgba(20,15,30,0.9)', OUT, 2.4);
      const p = clamp(m.hp / m.maxHp, 0, 1);
      if (p > 0) { rr(m.x - bw / 2 + 1.5, top - 20.5, Math.max(3, (bw - 3) * p), 8, 4); fillStroke(bc, null); }
      if (hpFlash > 0 && p > 0) { rr(m.x - bw / 2 + 1.5, top - 20.5, Math.max(3, (bw - 3) * p), 8, 4); ctx.fillStyle = 'rgba(255,255,255,' + (hpFlash * 0.75).toFixed(3) + ')'; ctx.fill(); }
      ctx.save(); ctx.strokeStyle = 'rgba(10,8,20,0.6)'; ctx.lineWidth = 1.6;
      for (let q = 1; q <= 3; q++) { const tx = m.x - bw / 2 + (bw * q) / 4; ctx.beginPath(); ctx.moveTo(tx, top - 20.5); ctx.lineTo(tx, top - 12.5); ctx.stroke(); }
      ctx.restore();
      rr(m.x - bw / 2 - 2, top + (def.tier === 'boss' ? 16 : 10), badgeW, 20, 10); fillStroke(bc, OUT, 2.5);
      txt(badge, m.x - bw / 2 - 2 + badgeW / 2, top + (def.tier === 'boss' ? 26.5 : 20.5), 13, '#fff', null);
      if (isPvpT && def.pvpRating) txt('★ ' + def.pvpRating, m.x + bw / 2 + 4, top + 20, 14, '#ffe066', OUT, 'left', 4);
    } else {
      const bw = 100;
      rr(m.x - bw / 2, top + 14, bw, 11, 5.5); fillStroke('rgba(20,15,30,0.9)', OUT, 2.4);
      const p = clamp(m.hp / m.maxHp, 0, 1);
      if (p > 0) { rr(m.x - bw / 2 + 1.5, top + 15.5, Math.max(3, (bw - 3) * p), 8, 4); fillStroke(p > 0.35 ? '#ff6b6b' : '#ff3b3b', null); }
      if (hpFlash > 0 && p > 0) { rr(m.x - bw / 2 + 1.5, top + 15.5, Math.max(3, (bw - 3) * p), 8, 4); ctx.fillStyle = 'rgba(255,255,255,' + (hpFlash * 0.75).toFixed(3) + ')'; ctx.fill(); }
      ctx.save(); ctx.strokeStyle = 'rgba(10,8,20,0.55)'; ctx.lineWidth = 1.4;
      for (let q = 1; q <= 3; q++) { const tx = m.x - bw / 2 + (bw * q) / 4; ctx.beginPath(); ctx.moveTo(tx, top + 15.5); ctx.lineTo(tx, top + 23.5); ctx.stroke(); }
      ctx.restore();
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
    txt('Lv.' + a.lv + ' ' + a.name, a.x, a.y - 118, 17, '#fff', OUT, 'center', 5);
    txt(node.name, a.x, a.y - 100, 13, a.color || node.color || '#ffd24a', OUT, 'center', 3.5);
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
  function drawPet(petDef, x, y, t, dir, ext) {
    if (!petDef) return;
    ext = ext || {};
    const tier = PET_TIERS[petDef.tier];
    const sc = (petDef.scale || 1) * 0.72;
    /* v8.4: 통통 튀는 호핑 · 착지 스쿼시 · 이동 속도에 따른 에너지 · 지원 공격 반짝임 */
    const energy = ext.energy !== undefined ? ext.energy : 0.55;
    const hopPhase = ext.hopT !== undefined ? ext.hopT : t * (5.2 + energy * 2.6);
    const hop = Math.abs(Math.sin(hopPhase)) * (3.2 + 5.2 * energy);
    const land = Math.pow(Math.abs(Math.sin(hopPhase + Math.PI / 2)), 8) * (0.5 + energy * 0.5);
    const tilt = Math.sin(hopPhase * 0.5) * 0.06;
    const assist = ext.assistT !== undefined ? clamp(ext.assistT / 0.55, 0, 1) : 0;
    ctx.save();
    ctx.translate(x, y);
    // tier aura ring (지원 공격 순간 한 번 더 밝게!)
    const pulse = 0.8 + Math.sin(t * 4) * 0.2 + assist * 0.45;
    drawGlow(0, -2, 46 * pulse, 20 * pulse, tier.glow, '0:1;1:0', 1, false);
    if (fxLevel > 0.05) spellCircle(0, -2, 36 + tier.rank * 4, tier.color, t * 1.4, 0.5, { squash: 0.42, ticks: 10, sides: 4 });
    // sparkles for high tiers
    const nSp = (tier.rank >= 3 ? 5 : tier.rank === 2 ? 3 : 1) + (assist > 0 ? 4 : 0);
    for (let i = 0; i < nSp; i++) {
      const a = t * (2 + assist * 3) + i * 1.6;
      star4(Math.cos(a) * (32 + assist * 8), -24 + Math.sin(a * 1.3) * 13, 4.5 + tier.rank * 0.5 + assist * 2, t * 3 + i, i % 2 && assist > 0 ? '#ffffff' : tier.color, OUT);
    }
    // 그림자 — 뛰어오를수록 작아진다
    const shk = Math.max(0.55, 1 - hop * 0.045);
    const psh = ctx.createRadialGradient(0, 3, 2, 0, 3, 30 * sc * shk);
    psh.addColorStop(0, 'rgba(6,9,18,0.42)'); psh.addColorStop(0.6, 'rgba(6,9,18,0.18)'); psh.addColorStop(1, 'rgba(6,9,18,0)');
    ctx.fillStyle = psh; ctx.beginPath(); ctx.ellipse(0, 3, 30 * sc * shk, 10 * sc * shk, 0, 0, Math.PI * 2); ctx.fill();
    // 지원 공격 순간 퍼지는 등급색 파문
    if (assist > 0) {
      ctx.save(); ctx.globalAlpha = assist * 0.8; ctx.strokeStyle = tier.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, -4, (30 + (1 - assist) * 34) * sc, (14 + (1 - assist) * 16) * sc, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.translate(0, -hop);
    ctx.rotate(tilt * (dir < 0 ? -1 : 1));
    const sq = land * 0.07;
    ctx.scale(sc * (dir < 0 ? -1 : 1) * (1 + sq), sc * (1 - sq));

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
      ctx.save();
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
      ctx.save();  circ(22, -32, 4.4, eye, OUT, 2); ctx.restore(); circ(23, -33, 1.5, '#fff');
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
      ctx.save();  circ(26, -49, 3.6, eye, OUT, 1.5); ctx.restore(); circ(27, -50, 1.3, '#fff');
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
      ctx.save();  circ(44, -44 + bob2, 4.2, eye, OUT, 1.8); ctx.restore(); circ(45, -45 + bob2, 1.5, '#fff');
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
        ctx.save();  circ(42, -86, 3.6, eye, OUT, 1.5); ctx.restore();
        ell(26, -78, 10, 7, belly, null);
      } else {
        ell(30, -48, 22, 19, body, OUT, 4);
        // snout
        ell(46, -42, 15, 12, shade(body, 0.08), OUT, 3.5);
        if (petDef.teethed) for (let i = 0; i < 4; i++) poly([[38 + i * 6, -34], [41 + i * 6, -27], [44 + i * 6, -34]], '#fffbe8', OUT, 1.6);
        ctx.save();  circ(38, -54, 4.6, eye, OUT, 2); ctx.restore(); circ(39, -55, 1.6, '#fff');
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

    // v8.4: 지원 공격 반짝임 — 머리 위 별빛과 위쪽 반짝임
    if (assist > 0) {
      ctx.save();
      ctx.globalAlpha = assist;
      star4(x + Math.cos(t * 9) * 24, y - 74 - (1 - assist) * 16, 9, t * 5, '#ffffff', tier.color);
      star4(x - 16, y - 60 - (1 - assist) * 10, 5, t * 4 + 1, tier.color, OUT);
      ctx.restore();
    }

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
        // v8.3: shadowBlur 대신 넓은 반투명 언더 스트로크로 발광 표현 (소프트웨어 렌더링 60fps)
        if (fxLevel > 0.05) { ctx.globalAlpha = (1 - p) * 0.26; ctx.beginPath(); ctx.arc(e.x, e.y, rr0 * 1.02, a0, a1); ctx.strokeStyle = e.color; ctx.lineWidth = 36 * (1 - p * 0.45); ctx.stroke(); }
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
        blur(0);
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
        blur(0);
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
        // v8.3: 잔상(afterimage) 고스트 — 돌진 궤적을 따라 사라지는 반투명 실루엣
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 3; k++) {
          const tt = clamp(p * 0.8 + (2 - k) * -0.12, 0, 1);
          const gx = lerp(e.x1, e.x2, tt), gy = lerp(e.y1, e.y2, tt) - 34;
          drawGlow(gx, gy, 26, 38, e.color || '#bfe8ff', '0:0.5;1:0', (1 - p) * (0.75 - k * 0.18) * Math.max(0.3, fxLevel), false);
        }
        ctx.restore();
        ctx.globalAlpha = (1 - p) * 0.85;
        for (let k = 0; k < 5; k++) {
          const tt = Math.min(1, p + 0.2 + k * 0.07);
          const px = lerp(e.x1, e.x2, tt), py = lerp(e.y1, e.y2, tt) - 24 + (k - 2) * 7;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 26, py); ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 3.5; ctx.stroke();
        }
      } else if (e.kind === 'spark') {
        /* v8.3: 원소별 타격 스파크 (불·번개·신성·어둠·물리) */
        const elem = e.elem || 'physical';
        const R0 = e.radius || 38;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - p;
        if (elem === 'fire') {
          for (let k = 0; k < 7; k++) {
            const a = e.seed + (k / 7) * Math.PI * 2 + p * 0.6;
            const r1 = 8 + p * R0 * (k % 2 ? 0.9 : 1.16);
            ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r1 * 0.35, e.y + Math.sin(a) * r1 * 0.35);
            ctx.quadraticCurveTo(e.x + Math.cos(a + 0.5) * r1 * 0.72, e.y + Math.sin(a + 0.5) * r1 * 0.72, e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1);
            ctx.strokeStyle = k % 2 ? '#ffe066' : '#ff7a1a'; ctx.lineWidth = 7 * (1 - p) + 1; ctx.lineCap = 'round'; ctx.stroke();
          }
          circ(e.x, e.y, (1 - p) * 15 + 5, '#fff2a8'); circ(e.x, e.y, (1 - p) * 7 + 2, '#ff9a1c');
          for (let k = 0; k < 5; k++) { const a = e.seed * 2 + k * 1.26; const rr = R0 * (0.5 + p * 0.95); star4(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr * 0.8, 4 + (k % 2), t * 6 + k, k % 2 ? '#ffd24a' : '#ff5c2a', null); }
        } else if (elem === 'lightning') {
          for (let k = 0; k < 6; k++) {
            const a = e.seed + (k / 6) * Math.PI * 2;
            const r1 = 8 + p * R0 * (k % 2 ? 0.82 : 1.16);
            ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 6);
            for (let s = 1; s <= 3; s++) { const tt = s / 3; const off = (s < 3 ? 1 : 0) * (s % 2 ? 1 : -1) * 10 * (1 - p * 0.4); ctx.lineTo(e.x + Math.cos(a) * r1 * tt - Math.sin(a) * off, e.y + Math.sin(a) * r1 * tt + Math.cos(a) * off); }
            ctx.strokeStyle = k % 2 ? '#bff4ff' : '#4fd0ff'; ctx.lineWidth = 5 * (1 - p) + 1; ctx.lineJoin = 'miter'; ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * (1 - p) + 0.6; ctx.stroke();
          }
          star4(e.x, e.y, 15 * (1 - p) + 4, t * 8 + (e.seed || 0), '#e8fbff', null);
          ctx.globalAlpha = (1 - p) * 0.8; ctx.beginPath(); ctx.ellipse(e.x, e.y, R0 * 0.9 * p + 6, (R0 * 0.9 * p + 6) * 0.55, 0, 0, Math.PI * 2); ctx.strokeStyle = '#7fe0ff'; ctx.lineWidth = 3.5 * (1 - p) + 0.5; ctx.stroke();
        } else if (elem === 'holy') {
          const L1 = 10 + p * R0 * 1.15, L2 = 7 + p * R0 * 0.7;
          ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(-L1, 0); ctx.lineTo(0, -L2); ctx.lineTo(L1, 0); ctx.lineTo(0, L2); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.moveTo(0, -L1); ctx.lineTo(L2, 0); ctx.lineTo(0, L1); ctx.lineTo(-L2, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
          circ(e.x, e.y, 7 * (1 - p) + 3, '#fffef0');
          ctx.globalAlpha = (1 - p) * 0.9; ctx.beginPath(); ctx.ellipse(e.x, e.y, (R0 * 0.85 * p + 10), (R0 * 0.85 * p + 10) * 0.62, 0, 0, Math.PI * 2); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4 * (1 - p) + 0.5; ctx.stroke();
          for (let k = 0; k < 4; k++) { const a = e.seed + k * 1.571 + p; star4(e.x + Math.cos(a) * (R0 * 0.7 * p + 8), e.y + Math.sin(a) * (R0 * 0.5 * p + 6), 5 * (1 - p) + 2, t * 5 + k, '#fff6c2', null); }
        } else if (elem === 'shadow') {
          for (let k = 0; k < 3; k++) {
            const a = e.seed + k * 2.094 + p * 2.2;
            ctx.beginPath(); ctx.arc(e.x, e.y, 10 + p * R0 * 0.85, a, a + 1.5);
            ctx.strokeStyle = k === 0 ? '#c77dff' : '#7a2fb8'; ctx.lineWidth = 9 * (1 - p) + 1; ctx.lineCap = 'round'; ctx.stroke();
          }
          ctx.globalAlpha = (1 - p) * 0.9;
          for (let k = 0; k < 5; k++) { const a = e.seed + k * 1.257 - p * 1.6; star4(e.x + Math.cos(a) * (R0 * 0.75 * p + 8), e.y + Math.sin(a) * (R0 * 0.6 * p + 6), 5 * (1 - p) + 2, t * 6 + k, k % 2 ? '#e8c8ff' : '#9a4cff', null); }
          star4(e.x, e.y, 13 * (1 - p) + 4, t * 6 + (e.seed || 0), '#f0d8ff', null);
        } else {
          for (let k = 0; k < 8; k++) {
            const a = e.seed + (k / 8) * Math.PI * 2;
            const r1 = 6 + p * R0 * (k % 2 ? 1 : 0.72);
            ctx.strokeStyle = k % 2 ? '#fff' : (e.color || '#ffd24a'); ctx.lineWidth = 5 * (1 - p) + 0.5; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r1 * 0.45, e.y + Math.sin(a) * r1 * 0.45); ctx.lineTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1); ctx.stroke();
          }
          ctx.globalAlpha = (1 - p) * 0.75; ctx.beginPath(); ctx.arc(e.x, e.y, 8 + p * R0 * 0.66, 0, Math.PI * 2); ctx.strokeStyle = e.color || '#ffe066'; ctx.lineWidth = 3.6 * (1 - p) + 0.5; ctx.stroke(); ctx.globalAlpha = 1 - p;
          star4(e.x, e.y, 10 * (1 - p) + 3, t * 4 + (e.seed || 0), '#fff', null);
        }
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
        /* v8.3: 모바일에서 확실히 보이는 보스 위험 예고 — 맥동 충전면 + 경고 빗금 + 수렴 카운트다운 링 */
        const k = clamp(e.t / e.dur, 0, 1);
        const col = e.color || '#ff3b3b';
        const rx = e.radius || 120, ry = rx * 0.68, cx = e.x, cy = e.y;
        const urgency = k * k;
        ctx.save();
        if (fxLevel > 0.05) spellCircle(cx, cy, rx * 1.03, col, t * 2.2, 0.7 + urgency * 0.25, { squash: 0.68, ticks: 16, sides: 6 });
        // 위험 충전면 (시간이 흐를수록 진하고 빠르게 맥동)
        ctx.globalAlpha = Math.min(0.72, 0.2 + Math.sin(t * (10 + k * 22)) * 0.06 + urgency * 0.28) * (0.6 + fxLevel * 0.4);
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        // 움직이는 위험 사선 빗금
        ctx.save();
        ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2); ctx.clip();
        ctx.globalAlpha = 0.22 + urgency * 0.32;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(5, rx * 0.032);
        const step = Math.max(30, rx * 0.17); const shift = (t * 70) % (step * 2);
        ctx.beginPath();
        for (let hx = -rx - ry + shift; hx < rx + ry; hx += step * 2) { ctx.moveTo(cx + hx, cy - ry); ctx.lineTo(cx + hx + ry * 1.4, cy + ry); }
        ctx.stroke();
        ctx.restore();
        // 굵은 위험 테두리 (흰 테 + 컬러 테)
        ctx.globalAlpha = 0.96;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke();
        // 바깥 → 충돌 지점으로 수렴하는 카운트다운 링
        const conv = 1 + (1 - k) * 0.52;
        ctx.globalAlpha = 0.6 + Math.sin(t * 24) * 0.25;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.setLineDash([Math.max(14, rx * 0.16), Math.max(9, rx * 0.1)]); ctx.lineDashOffset = -t * 80;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx * conv, ry * conv, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        // 중앙 위험 X 표식
        ctx.globalAlpha = 0.92; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - 20, cy - 13); ctx.lineTo(cx + 20, cy + 13); ctx.moveTo(cx + 20, cy - 13); ctx.lineTo(cx - 20, cy + 13); ctx.stroke();
        // 임박 섬광
        if (k > 0.82) { ctx.globalAlpha = (k - 0.82) / 0.18 * (0.3 + Math.sin(t * 44) * 0.18); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      } else if (e.kind === 'telegraphLine') {
        /* v8.3: 돌진 위험 예고 — 충전면 + 흐르는 셰브론 + 수렴 게이트 라인 */
        const k = clamp((e.t || 0) / e.dur, 0, 1);
        const col = e.color || '#ff3b3b';
        const wL = e.width || 100, len = e.length || 500;
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir);
        const urgency = k * k;
        ctx.globalAlpha = Math.min(0.7, 0.22 + Math.sin(t * (10 + k * 22)) * 0.06 + urgency * 0.26) * (0.6 + fxLevel * 0.4);
        ctx.fillStyle = col; rr(0, -wL / 2, len, wL, 14); ctx.fill();
        ctx.save(); rr(0, -wL / 2, len, wL, 14); ctx.clip();
        ctx.globalAlpha = 0.3 + urgency * 0.35; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let kk = 0; kk < Math.floor(len / 70) + 2; kk++) {
          const cxx = kk * 70 + ((t * 170) % 70);
          ctx.beginPath(); ctx.moveTo(cxx - 16, -wL * 0.3); ctx.lineTo(cxx + 8, 0); ctx.lineTo(cxx - 16, wL * 0.3); ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 0.96; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; rr(0, -wL / 2, len, wL, 14); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 4; rr(0, -wL / 2, len, wL, 14); ctx.stroke();
        // 보스 쪽에서 출발점을 향해 수렴하는 카운트다운 게이트
        ctx.globalAlpha = 0.7 + Math.sin(t * 26) * 0.25; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10; ctx.lineCap = 'butt';
        const gx = len * (1 - k);
        ctx.beginPath(); ctx.moveTo(gx, -wL / 2 + 6); ctx.lineTo(gx, wL / 2 - 6); ctx.stroke();
        if (k > 0.82) { ctx.globalAlpha = (k - 0.82) / 0.18 * 0.32; ctx.fillStyle = '#ffffff'; rr(0, -wL / 2, len, wL, 14); ctx.fill(); }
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
        if (fxLevel > 0.05) { ctx.globalAlpha *= 0.3; ctx.beginPath(); ctx.ellipse(e.x, e.y, rad, rad * 0.7, 0, 0, Math.PI * 2); ctx.strokeStyle = e.color || '#ff3b5c'; ctx.lineWidth = (e.width || 34) * 1.9 * (1 - p * 0.5); ctx.stroke(); ctx.globalAlpha = (1 - p * 0.75) * 0.95; }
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
      if (e.kind === 'ruyiSlam') {
        /* 제천대성: 하늘 끝까지 뻗은 거대 여의봉 내려찍기 */
        const col = e.color || '#ffd24a'; const R = e.radius || 200;
        const fallP = clamp(p / 0.45, 0, 1); const hitP = clamp((p - 0.42) / 0.58, 0, 1);
        ctx.save(); ctx.globalAlpha = 0.6 * (1 - p * 0.4); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.setLineDash([16, 12]);
        ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        const tipY = e.y - 780 + fallP * 740;
        const sw = 44 + R * 0.16, sh = 720;
        ctx.save();
        const sg = linGrad(e.x - sw / 2, 0, e.x + sw / 2, 0, [[0, '#fff2a8'], [0.35, '#ffd24a'], [0.7, '#ff9a1c'], [1, '#b8401a']]);
        rr(e.x - sw / 2, tipY - sh, sw, sh, 16); fillStroke(sg, OUT, 6);
        ctx.strokeStyle = '#c42a1a'; ctx.lineWidth = 9;
        for (let k = 0; k < 6; k++) { const yy = tipY - 70 - k * 115; ctx.beginPath(); ctx.moveTo(e.x - sw / 2, yy); ctx.lineTo(e.x + sw / 2, yy); ctx.stroke(); }
        ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 3;
        for (let k = 0; k < 6; k++) { const yy = tipY - 80 - k * 115; ctx.beginPath(); ctx.moveTo(e.x - sw / 2 + 6, yy); ctx.lineTo(e.x + sw / 2 - 6, yy); ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(e.x, tipY, sw * 0.82, 22, 0, 0, Math.PI * 2); fillStroke('#ffe066', OUT, 5);
        blur(0);
        ctx.restore();
        if (p > 0.42) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - hitP) * 0.92;
          const rr3 = R * (0.4 + hitP * 0.92);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, rr3, rr3 * 0.5, 0, 0, Math.PI * 2); ctx.strokeStyle = col; ctx.lineWidth = 18 * (1 - hitP); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(e.x, e.y, rr3 * 0.72, rr3 * 0.36, 0, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * (1 - hitP); ctx.stroke();
          const bg = ctx.createLinearGradient(0, e.y - 540, 0, e.y);
          bg.addColorStop(0, 'rgba(255,220,120,0)'); bg.addColorStop(0.5, 'rgba(255,180,60,' + (0.55 * (1 - hitP)).toFixed(3) + ')'); bg.addColorStop(1, 'rgba(255,90,30,0)');
          ctx.fillStyle = bg; ctx.fillRect(e.x - R * 0.44 * (1 - hitP * 0.4), e.y - 540, R * 0.88 * (1 - hitP * 0.4), 540);
          for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; const fr = R * (0.35 + (k % 3) * 0.16); ctx.save(); ctx.translate(e.x + Math.cos(a) * fr, e.y + Math.sin(a) * fr * 0.5); ctx.rotate(a); flameShape(0, 0, 12 + (k % 2) * 6, 44 * (1 - hitP * 0.5), '#ff5c2a', '#ffe066'); ctx.restore(); }
          ctx.restore();
        }
      } else if (e.kind === 'cloneStrike') {
        /* 제천대성: 황금 분신이 사방에서 대시하며 내리치는 참격 */
        const col = e.color || '#ffd24a';
        const dx = e.tx - e.x, dy = e.ty - e.y; const dd = Math.hypot(dx, dy) || 1; const nx = dx / dd, ny = dy / dd;
        const tp = clamp(p * 1.35, 0, 1);
        const cx = e.x + dx * tp, cy = e.y + dy * tp;
        ctx.save(); ctx.globalAlpha = (1 - p) * 0.95;
        const grad = ctx.createLinearGradient(e.x, e.y, cx, cy);
        grad.addColorStop(0, 'rgba(255,200,80,0)'); grad.addColorStop(0.6, rgbaOf(col, 0.75)); grad.addColorStop(1, '#fff6c2');
        ctx.strokeStyle = grad; ctx.lineWidth = 26 * (1 - p * 0.4); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(e.x, e.y - 40); ctx.lineTo(cx, cy - 40); ctx.stroke();
        blur(0);
        ctx.save(); ctx.translate(cx, cy - 40);
        circ(0, -26, 17, linGrad(0, -44, 0, -8, [[0, '#fff2a8'], [1, '#ff9a1c']]), OUT, 3);
        circ(0, -26, 9, '#ffe2c4', OUT, 2);
        rr(-12, -16, 24, 26, 8); fillStroke(linGrad(0, -16, 0, 10, [[0, '#ffd24a'], [1, '#c4321a']]), OUT, 2.6);
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(nx * 10, 6); ctx.lineTo(nx * 46 - ny * 18, -18 - nx * 12); ctx.stroke();
        ctx.restore();
        if (p > 0.55) {
          ctx.globalAlpha = (1 - p) * 1.3; ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 10 * (1 - p) + 3; ctx.lineCap = 'round';
          const ba = Math.atan2(-ny, -nx);
          ctx.beginPath(); ctx.arc(e.tx, e.ty - 26, 58, ba - 1.1, ba + 1.1); ctx.stroke();
          ctx.globalAlpha *= 0.55; ctx.strokeStyle = col; ctx.lineWidth = 18 * (1 - p) + 4;
          ctx.beginPath(); ctx.arc(e.tx, e.ty - 26, 74, ba - 0.9, ba + 0.9); ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'fireTornado') {
        /* 제천대성: 근두운 화염 회오리 */
        const col = e.color || '#ff8a2a'; const R = e.radius || 200;
        ctx.save();
        const fade = p < 0.15 ? p / 0.15 : (p > 0.75 ? (1 - p) / 0.25 : 1);
        ctx.globalAlpha = 0.85 * fade; ctx.strokeStyle = col; ctx.lineWidth = 10; ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.6 + p * 0.35), R * (0.3 + p * 0.17), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.45 + p * 0.35), R * (0.22 + p * 0.17), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        const turns = 7;
        for (let k = 0; k < turns; k++) {
          const ph = t * 9 + k * 0.9;
          const yy = e.y - 10 - k * 34 * (0.5 + p * 0.7);
          const rad = R * (0.62 - k * 0.06) * (0.7 + p * 0.3);
          for (let s2 = 0; s2 < 5; s2++) {
            const a = ph + s2 * (Math.PI * 2 / 5);
            const fx = e.x + Math.cos(a) * rad, fy = yy + Math.sin(a) * rad * 0.42;
            ctx.save(); ctx.globalAlpha = 0.85 * fade * (1 - k / (turns + 2));
            flameShape(fx, fy, 15 + (k % 2) * 6 + p * 8, 46 + (s2 % 2) * 14, k % 2 ? col : '#ff5c2a', '#ffe066');
            ctx.restore();
          }
        }
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 12; i++) { const a = t * 6 + i * 0.52; const rr4 = R * (0.25 + (i % 5) * 0.14); ctx.globalAlpha = 0.8 * fade; circ(e.x + Math.cos(a) * rr4, e.y - 30 - ((t * 120 + i * 47) % (140 + R * 0.3)), 4 + (i % 2) * 2, i % 2 ? '#ffe066' : '#ff7a2a'); }
        ctx.globalAlpha = 0.7 * fade; cloudPuff(e.x - R * 0.2, e.y + 6, 30 + p * 8, '#ffd9a0', '#ff9a3c'); cloudPuff(e.x + R * 0.22, e.y + 8, 34 + p * 8, '#ffe9c0', '#ff8a2a'); cloudPuff(e.x, e.y - 2, 40 + p * 10, '#fff0d0', '#ffb347');
        ctx.restore();
      } else if (e.kind === 'fireBurst') {
        /* 제천대성: 화안금정 폭발 */
        const col = e.color || '#ff5c2a'; const R = e.radius || 260;
        ctx.save();
        if (p < 0.35) {
          const cp = p / 0.35;
          ctx.globalAlpha = 0.55 + cp * 0.35; ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(e.x, e.y, R * (0.9 - cp * 0.35), 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(e.x, e.y, R * (0.6 - cp * 0.25), 0, Math.PI * 2); ctx.stroke();
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.55);
          ctx.beginPath(); ctx.arc(0, 0, R * 0.46, 0, Math.PI * 2); fillStroke('rgba(255,90,40,' + (0.3 + cp * 0.3) + ')', '#ffe066', 6); ctx.restore();
        } else {
          const ip = (p - 0.35) / 0.65;
          ctx.globalCompositeOperation = 'lighter';
          const grad = ctx.createRadialGradient(e.x, e.y, 10, e.x, e.y, R * (0.5 + ip * 0.7));
          grad.addColorStop(0, 'rgba(255,250,210,' + (0.95 * (1 - ip)).toFixed(3) + ')'); grad.addColorStop(0.4, 'rgba(255,150,50,' + (0.8 * (1 - ip)).toFixed(3) + ')'); grad.addColorStop(1, 'rgba(255,60,20,0)');
          ctx.fillStyle = grad; ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.5 + ip * 0.75), R * (0.3 + ip * 0.45), 0, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1 - ip; ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 18 * (1 - ip); ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.45 + ip * 0.8), R * (0.27 + ip * 0.48), 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * (1 - ip); ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.3 + ip * 0.8), R * (0.18 + ip * 0.48), 0, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + k * 0.3; const fr = R * (0.35 + ip * 0.6); ctx.save(); ctx.translate(e.x + Math.cos(a) * fr, e.y + Math.sin(a) * fr * 0.55); ctx.rotate(a); flameShape(0, 0, 16, 56 * (1 - ip * 0.4), '#ff5c2a', '#ffe066'); ctx.restore(); }
        }
        ctx.restore();
      } else if (e.kind === 'heavenBolt') {
        /* 옥황상제: 천벌 낙뢰 (하늘에서 내리꽂히는 벼락) */
        const col = e.color || '#8ff4d0'; const R = e.radius || 140;
        ctx.save();
        if (p < 0.35) {
          const cp = p / 0.35;
          ctx.globalAlpha = 0.6 + cp * 0.3; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (1 - cp * 0.2), R * 0.55 * (1 - cp * 0.2), 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(e.x, e.y - 170, 4 + cp * 7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
        }
        if (p >= 0.3) {
          const bp = (p - 0.3) / 0.7;
          const top = e.y - 580;
          const segs = 9; const pts = [[e.x, top]];
          for (let s2 = 1; s2 < segs; s2++) { const yy = top + (e.y - top) * (s2 / segs); const j = (s2 % 2 ? 1 : -1) * (16 + (s2 % 3) * 10) * (1 - bp * 0.5); pts.push([e.x + j, yy]); }
          pts.push([e.x, e.y]);
          ctx.globalCompositeOperation = 'lighter';
          for (let layer = 3; layer >= 0; layer--) {
            ctx.globalAlpha = (1 - bp) * (layer ? 0.55 : 1) * (1 - bp * 0.2);
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
            for (let s2 = 1; s2 < pts.length; s2++) { const wob = layer ? (s2 % 2 ? layer * 7 : -layer * 6) : 0; ctx.lineTo(pts[s2][0] + wob, pts[s2][1]); }
            ctx.strokeStyle = layer === 0 ? '#ffffff' : col; ctx.lineWidth = layer === 0 ? 9 * (1 - bp * 0.4) : (22 - layer * 4) * (1 - bp * 0.5); ctx.lineJoin = 'miter'; ctx.stroke();
          }
          blur(0);
          for (let f = 0; f < 3; f++) {
            const fy = top + (e.y - top) * (0.25 + f * 0.2); const fx = e.x + (f % 2 ? 1 : -1) * 70 * (0.5 + bp * 0.5);
            ctx.globalAlpha = (1 - bp) * 0.8; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - bp * 0.5);
            ctx.beginPath(); ctx.moveTo(e.x, fy); ctx.lineTo(e.x + (f % 2 ? 34 : -34), fy + 30); ctx.lineTo(fx, fy + 70); ctx.stroke();
          }
          ctx.globalAlpha = (1 - bp) * 0.9;
          ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.5 + bp * 0.7), R * 0.28 * (0.5 + bp * 0.7), 0, 0, Math.PI * 2); ctx.strokeStyle = col; ctx.lineWidth = 14 * (1 - bp); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.3 + bp * 0.6), R * 0.17 * (0.3 + bp * 0.6), 0, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * (1 - bp); ctx.stroke();
          starBurst(e.x, e.y - 10, 40 + bp * 90, bp * 2, col, (1 - bp) * 0.8, 10);
        }
        ctx.restore();
      } else if (e.kind === 'jadeSeal') {
        /* 옥황상제: 거대 옥새 + 천명 마법진 */
        const col = e.color || '#7fe8ff'; const R = e.radius || 260;
        ctx.save();
        const cp = clamp(p / 0.3, 0, 1); const ip = clamp((p - 0.3) / 0.7, 0, 1);
        ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.56);
        ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, R * (0.9 + cp * 0.1), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + t * (p < 0.3 ? 2 : 0.3); ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74); ctx.lineTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88); ctx.strokeStyle = k % 2 ? '#fff' : '#ffe066'; ctx.lineWidth = 5; ctx.stroke(); }
        ctx.beginPath(); for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI * 2; const r0 = k % 2 === 0 ? R * 0.66 : R * 0.28; if (k === 0) ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); else ctx.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); } ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4; ctx.stroke();
        ctx.restore();
        if (p < 0.55) {
          const fp = clamp(p / 0.45, 0, 1); const ease = fp * fp;
          const sz = R * 0.62; const sy = e.y - 520 + ease * 470;
          const sx = e.x - sz / 2, sTop = sy - sz * 1.15;
          ctx.save(); ctx.globalAlpha = 0.96;
          rr(sx, sTop, sz, sz * 1.15, 12); fillStroke(linGrad(sx, sTop, sx + sz, sTop + sz, [[0, '#d8fff4'], [0.35, col], [0.75, '#1fa890'], [1, '#0c5a56']]), OUT, 6);
          rr(sx + sz * 0.28, sTop - sz * 0.28, sz * 0.44, sz * 0.34, 10); fillStroke(linGrad(0, sTop - sz * 0.28, 0, sTop + sz * 0.06, [[0, '#eafff8'], [0.6, '#5fdcc0'], [1, '#177a6a']]), OUT, 5);
          circ(e.x, sTop - sz * 0.1, sz * 0.09, '#ffe066', OUT, 4);
          ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 6; ctx.strokeRect(sx + 6, sTop + 6, sz - 12, sz * 1.15 - 12);
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
          ctx.strokeRect(sx + sz * 0.24, sTop + sz * 0.3, sz * 0.52, sz * 0.52);
          ctx.beginPath(); ctx.moveTo(sx + sz * 0.5, sTop + sz * 0.3); ctx.lineTo(sx + sz * 0.5, sTop + sz * 0.82); ctx.moveTo(sx + sz * 0.24, sTop + sz * 0.56); ctx.lineTo(sx + sz * 0.76, sTop + sz * 0.56); ctx.stroke();
          ctx.globalAlpha = 0.35; const lg = ctx.createLinearGradient(0, sTop, 0, e.y); lg.addColorStop(0, 'rgba(160,255,240,0)'); lg.addColorStop(1, 'rgba(160,255,240,0.8)'); ctx.fillStyle = lg; ctx.fillRect(sx, sTop + sz, sz, e.y - (sTop + sz));
          blur(0);
          ctx.restore();
        } else {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - ip);
          const gr = ctx.createRadialGradient(e.x, e.y - 30, 8, e.x, e.y - 30, R * (0.6 + ip * 0.8));
          gr.addColorStop(0, 'rgba(230,255,250,' + (0.9 * (1 - ip)).toFixed(3) + ')'); gr.addColorStop(0.45, 'rgba(120,240,220,' + (0.7 * (1 - ip)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(80,200,255,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(e.x, e.y - 20, R * (0.6 + ip * 0.8), R * (0.42 + ip * 0.55), 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 12 * (1 - ip); ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.6 + ip * 0.75), R * 0.34 * (0.6 + ip * 0.75), 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = 22 * (1 - ip); ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.75 + ip * 0.85), R * 0.42 * (0.75 + ip * 0.85), 0, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; star4(e.x + Math.cos(a) * R * (0.4 + ip * 0.6), e.y + Math.sin(a) * R * 0.25 * (0.4 + ip * 0.6), 6, t * 4 + k, k % 2 ? '#fff' : '#ffe066', null); }
        }
        ctx.restore();
      } else if (e.kind === 'starRay') {
        /* 옥황상제: 성좌 천상 광선 */
        const col = e.color || '#bff6ff'; const R = e.radius || 150;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const cp = clamp(p / 0.3, 0, 1); const ip = clamp((p - 0.25) / 0.75, 0, 1);
        ctx.globalAlpha = 0.9 * (1 - ip * 0.6);
        starBurst(e.x, e.y - 250, 26 + cp * 16, t * 1.5, col, 0.9, 8);
        if (p > 0.22) {
          const bw = R * (0.55 + 0.1 * Math.sin(t * 20));
          const bg = ctx.createLinearGradient(0, e.y - 620, 0, e.y + 10);
          bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(0.25, rgbaOf(col, 0.85 * (1 - ip))); bg.addColorStop(0.85, 'rgba(255,255,255,' + (0.9 * (1 - ip)).toFixed(3) + ')'); bg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = bg; ctx.globalAlpha = 1 - ip * 0.85;
          ctx.beginPath(); ctx.moveTo(e.x - bw * 0.28, e.y - 620); ctx.lineTo(e.x + bw * 0.28, e.y - 620); ctx.lineTo(e.x + bw, e.y); ctx.lineTo(e.x - bw, e.y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * (1 - ip)).toFixed(3) + ')'; ctx.fillRect(e.x - bw * 0.16, e.y - 620, bw * 0.32, 620);
          ctx.globalAlpha = (1 - ip); ctx.strokeStyle = col; ctx.lineWidth = 12 * (1 - ip); ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.5 + ip * 0.75), R * 0.3 * (0.5 + ip * 0.75), 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * (1 - ip); ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.3 + ip * 0.7), R * 0.18 * (0.3 + ip * 0.7), 0, 0, Math.PI * 2); ctx.stroke();
          star4(e.x, e.y - 40, 46 * (1 - ip * 0.4), t, '#ffffff', col);
        }
        ctx.restore();
      } else if (e.kind === 'constellation') {
        /* 옥황상제: 성좌 별자리 연결선 */
        const pts = e.points || []; const col = e.color || '#bff6ff';
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - p) * 0.9;
        ctx.strokeStyle = rgbaOf(col, 0.7); ctx.lineWidth = 3;
        ctx.beginPath(); pts.forEach(function (pt, i) { if (i === 0) ctx.moveTo(pt.x, pt.y - 260); else ctx.lineTo(pt.x, pt.y - 260); }); ctx.stroke();
        pts.forEach(function (pt, i) { star4(pt.x, pt.y - 260, 10 + Math.sin(t * 6 + i) * 3, t + i, '#ffffff', col); circ(pt.x, pt.y - 260, 3.5, col); });
        ctx.restore();
      } else if (e.kind === 'petAssist') {
        /* v8.4: 펫 지원 공격 — 등급색 빛줄기 + 머리 위 별 반짝임 */
        const dx = e.tx - e.x, dy = e.ty - e.y; const dd = Math.hypot(dx, dy) || 1;
        const nx = dx / dd, ny = dy / dd;
        const tp = clamp(p * 1.25, 0, 1);
        const hx = e.x + dx * tp, hy = e.y + dy * tp;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - p * 0.7);
        const grad = ctx.createLinearGradient(e.x, e.y, hx, hy);
        grad.addColorStop(0, rgbaOf(e.color, 0)); grad.addColorStop(0.55, rgbaOf(e.color, 0.7)); grad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = grad; ctx.lineWidth = 14 * (1 - p * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5 * (1 - p * 0.5);
        ctx.beginPath(); ctx.moveTo(e.x + nx * dd * tp * 0.45, e.y + ny * dd * tp * 0.45); ctx.lineTo(hx, hy); ctx.stroke();
        star4(hx, hy, 12 * (1 - p * 0.4), t * 6, '#ffffff', e.color);
        star4(hx - nx * 30, hy - ny * 30, 6 * (1 - p * 0.5), t * 5 + 1, e.color, null);
        ctx.restore();
        ctx.save(); ctx.globalAlpha = (1 - p) * 0.9; star4(e.x, e.y, 8 * (1 - p * 0.5), t * 7, e.color, OUT); ctx.restore();
      }
      ctx.restore();
    }
  }

  /* v8.3: 드롭 루팅 — 반짝이는 금화·물약, 자석처럼 날아오는 궤적 */
  function drawLoot(loot, t) {
    if (!loot || !loot.length) return;
    for (let i = 0; i < loot.length; i++) {
      const L = loot[i]; const z = L.z || 0;
      const bob = L.homing ? 0 : Math.sin(t * 6 + L.spin) * 3;
      ctx.save();
      // 바닥 그림자
      ctx.globalAlpha = Math.max(0.12, 0.36 - z * 0.0012); ctx.fillStyle = '#0a0a18';
      ctx.beginPath(); ctx.ellipse(L.x, L.y, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      // 자석 궤적 잔광
      if (L.homing && fxLevel > 0.05) drawGlow(L.x, L.y - 12 - z, 20, 14, L.kind === 'gold' ? '#ffe066' : '#7dffa0', '0:0.4;1:0', 0.55, true);
      ctx.translate(L.x, L.y - 12 - z + bob);
      if (L.kind === 'gold') {
        drawGlow(0, 0, 20, 20, '#ffe066', '0:0.42;1:0', Math.max(0.3, fxLevel), true);
        const sx = Math.abs(Math.cos(L.spin)) * 0.82 + 0.22;
        ctx.save(); ctx.scale(sx, 1);
        circ(0, 0, 9.5, linGrad(-6, -9, 6, 9, [[0, '#fff6c2'], [0.5, '#ffd24a'], [1, '#c98a10']]), OUT, 2.4);
        circ(0, 0, 4.6, '#fff0a0'); ctx.restore();
        star4(-6, -8 + Math.sin(t * 8 + L.spin) * 1.5, 3.4, t * 5 + L.spin, '#ffffff', null);
      } else {
        drawGlow(0, 0, 22, 22, '#7dffa0', '0:0.4;1:0', Math.max(0.3, fxLevel), true);
        potBottle(0, 6, '#ff5c6c', 0.82);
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
      if (p.item) {
        /* v8.4: 아이템 획득 팝업 — 반짝이는 알약 배지 */
        ctx.font = '900 ' + Math.round(size * 0.95) + 'px ' + FONT;
        const tw = ctx.measureText(p.text).width;
        const w = tw + size * 2.0, h = size * 1.55;
        rr(-w / 2, -h / 2, w, h, h / 2); fillStroke(linGrad(0, -h / 2, 0, h / 2, [[0, 'rgba(48,42,104,0.97)'], [1, 'rgba(18,14,44,0.97)']]), mainCol, 3.4);
        ctx.save(); ctx.globalAlpha = 0.32; rr(-w / 2 + 7, -h / 2 + 4, w - 14, h * 0.3, h * 0.15); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
        const icx = -w / 2 + h * 0.56;
        ctx.fillStyle = mainCol; ctx.beginPath(); ctx.arc(icx, 0, h * 0.24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
        star4(icx, 0, h * 0.15, p.t * 3, '#ffffff', null);
        ctx.fillStyle = '#fffbe8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.strokeText(p.text, h * 0.32, 1);
        ctx.fillText(p.text, h * 0.32, 1);
        ctx.restore();
        continue;
      }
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
  function fmtHudNum(n) { n = Math.round(n || 0); if (typeof fmtBig === 'function' && Math.abs(n) >= 1e9) return fmtBig(n); return fmtNum(n); }
  function drawTrainingArea(zone, t, stats) {
    const r = zone.trainingRect;
    if (!r) return;
    ctx.save();
    // v8.3: 모서리 깃대 + 펄럭이는 페넌트
    [[r.x - 6, r.y - 6, '#ffcf3f'], [r.x + r.w + 6, r.y - 6, '#ffcf3f'], [r.x - 6, r.y + r.h + 6, '#ff8a3c'], [r.x + r.w + 6, r.y + r.h + 6, '#ff8a3c']].forEach(function (c, ci) {
      rr(c[0] - 7, c[1] - 66, 14, 70, 5); fillStroke(linGrad(c[0] - 7, 0, c[0] + 7, 0, [[0, '#f4ecda'], [0.5, '#c9b797'], [1, '#7e6c50']]), OUT, 3.2);
      circ(c[0], c[1] - 70, 8, '#ffd24a', OUT, 2.8); circ(c[0] - 2, c[1] - 72, 2.4, '#fffbe0');
      const wv = Math.sin(t * 2.6 + ci * 1.4) * 6;
      ctx.beginPath(); ctx.moveTo(c[0] + 5, c[1] - 62); ctx.quadraticCurveTo(c[0] + 30 + wv * 0.4, c[1] - 58, c[0] + 52 + wv, c[1] - 52); ctx.lineTo(c[0] + 52 + wv, c[1] - 28); ctx.quadraticCurveTo(c[0] + 30 + wv * 0.4, c[1] - 34, c[0] + 5, c[1] - 26); ctx.closePath();
      fillStroke(linGrad(0, c[1] - 62, 0, c[1] - 26, [[0, shade(c[2], 0.28)], [1, shade(c[2], -0.1)]]), OUT, 2.8);
    });
    // v8.3: 세로 모바일(viewW<640)에서는 큰 월드 제목/현판이 HUD에 가리므로 그리지 않고, 플레이어 위 소형 DPS 표시를 사용한다
    const compactView = viewW < 640;
    if (!compactView) {
      txt('수련광장 (안전지대)', r.x + r.w / 2, r.y - 26, 34, '#fffbe8', OUT, 'center', 9);
      if (stats.total > 0) {
        const s1 = '누적 ' + fmtHudNum(stats.total) + '  ·  DPS ' + fmtHudNum(stats.dps);
        ctx.save();
        ctx.font = '900 30px ' + FONT;
        const tw = ctx.measureText(s1).width + 46;
        rr(r.x + r.w / 2 - tw / 2, r.y + 12, tw, 44, 22); fillStroke('rgba(20,18,36,0.78)', OUT, 3);
        ctx.restore();
        txt(s1, r.x + r.w / 2, r.y + 35, 30, '#ffe066', OUT, 'center', 7);
        txt('최고 DPS ' + fmtHudNum(stats.best || stats.dps), r.x + r.w / 2, r.y + 72, 18, '#ffffff', OUT, 'center', 5);
      }
    }
    ctx.restore();
  }

  /* ------------------------------------------------------- v8.4: 구역별 랜드마크 · 조명 · 오버레이 */
  function drawLightPools(zone, t) {
    if (fxLevel <= 0.05) return;
    const qMul = quality === 'low' ? 0.45 : quality === 'medium' ? 0.78 : 1;
    const decor = zone.decor || [];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < decor.length; i++) {
      const d = decor[i];
      if (d.type !== 'lantern' && d.type !== 'brazier') continue;
      if (d.x < camX - 280 || d.x > camX + viewW + 280 || d.y < camY - 280 || d.y > camY + viewH + 280) continue;
      const warm = d.type === 'brazier';
      const fl = warm ? 0.78 + Math.sin(t * 8 + d.x) * 0.2 : 0.84 + Math.sin(t * 2.6 + d.x * 0.05) * 0.16;
      const rad = warm ? 235 : 190;
      drawGlow(d.x, d.y, rad, rad * 0.56, warm ? '#ff9640' : '#ffce6e', warm ? '0:0.3;0.55:0.12;1:0' : '0:0.3;0.55:0.12;1:0', fl * qMul, false);
    }
    ctx.restore();
  }

  function drawZoneOverlay(zone, t) {
    const lowQ = quality === 'low';
    const ar = zone.arena;
    if (!ar) return;
    if (zone.kind === 'boss') {
      if (ar.x < camX - 1500 || ar.x > camX + viewW + 1500 || ar.y < camY - 1200 || ar.y > camY + viewH + 1200) return;
      const cx = ar.x, cy = ar.y, rx = ar.rx || 900, ry = ar.ry || 640;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.5 + Math.sin(t * 1.8) * 0.5;
      drawGlow(cx, cy, rx, ry, '#7df2d0', '0:1;0.55:0.4;1:0', (0.15 + pulse * 0.07 * (lowQ ? 0.4 : 1)) * (1 + pulse * 0.35), false);
      if (!lowQ) {
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
        const R0 = rx * 0.58;
        ctx.strokeStyle = 'rgba(140,255,225,' + (0.3 + pulse * 0.22).toFixed(3) + ')'; ctx.lineWidth = 8; ctx.setLineDash([46, 34]); ctx.lineDashOffset = -t * 46;
        ctx.beginPath(); ctx.arc(0, 0, R0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([18, 60]); ctx.lineDashOffset = t * 30; ctx.strokeStyle = 'rgba(255,226,150,0.42)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, R0 * 0.72, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        for (let k = 0; k < 6; k++) { const a = t * 0.5 + k * Math.PI / 3; star4(Math.cos(a) * R0, Math.sin(a) * R0, 9 + Math.sin(t * 4 + k) * 3, t + k, '#d8fff0', null); }
        ctx.restore();
      }
      ctx.restore();
    } else if (zone.kind === 'pvp') {
      if (ar.x < camX - 1500 || ar.x > camX + viewW + 1500 || ar.y < camY - 1200 || ar.y > camY + viewH + 1200) return;
      const cx = ar.x, cy = ar.y, rx = ar.rx || 1100, ry = ar.ry || 800;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cols = ['rgba(255,120,190,', 'rgba(255,220,130,', 'rgba(120,200,255,', 'rgba(255,220,130,'];
      for (let i = 0; i < 4; i++) {
        const sx = cx + (i % 2 ? 1 : -1) * (rx * 0.86), sy = cy + (i < 2 ? -1 : 1) * (ry * 0.82);
        const tx = cx + Math.sin(t * 0.3 + i * 2.1) * 320, ty = cy + Math.cos(t * 0.26 + i * 1.3) * 230;
        const ang = Math.atan2(ty - sy, tx - sx) + Math.sin(t * 0.43 + i * 1.7) * 0.42;
        const len = 1180, spread = 0.25;
        const grad = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        grad.addColorStop(0, cols[i] + (0.22 * fxLevel * (lowQ ? 0.45 : 1)).toFixed(3) + ')'); grad.addColorStop(1, cols[i] + '0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang - spread) * len, sy + Math.sin(ang - spread) * len);
        ctx.lineTo(sx + Math.cos(ang + spread) * len, sy + Math.sin(ang + spread) * len);
        ctx.closePath(); ctx.fill();
      }
      const poolA = 0.16 * (lowQ ? 0.5 : 1);
      drawGlow(cx, cy, rx * 0.7, ry * 0.7, '#ffecb4', '0:1;0.6:0.38;1:0', poolA, false);
      ctx.restore();
    } else if (zone.kind === 'final' && zone.bossSpawn) {
      const bx = zone.bossSpawn.x, by = zone.bossSpawn.y;
      if (bx < camX - 520 || bx > camX + viewW + 520 || by < camY - 420 || by > camY + viewH + 420) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.5 + Math.sin(t * 2.4) * 0.5;
      drawGlow(bx, by, 380, 240, '#ff3c46', '0:0.2;0.6:0.08;1:0', 1 + pulse * 0.5, false);
      if (!lowQ) {
        ctx.strokeStyle = 'rgba(255,90,90,' + (0.34 + pulse * 0.25).toFixed(3) + ')'; ctx.lineWidth = 6; ctx.setLineDash([28, 20]); ctx.lineDashOffset = t * 40;
        ctx.beginPath(); ctx.ellipse(bx, by, 240, 154, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,170,80,0.3)'; ctx.lineWidth = 4; ctx.setLineDash([10, 22]); ctx.lineDashOffset = -t * 30;
        ctx.beginPath(); ctx.ellipse(bx, by, 170, 106, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  /* 수련광장 중앙 가야 금란 분수 기념비 */
  function drawMonument(m, t) {
    ctx.save();
    ctx.translate(m.x, m.y);
    if (fxLevel > 0.05) {
      const pulse = 0.5 + Math.sin(t * 2) * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, 6, 230, 120, '#ffdc82', '0:0.28;0.55:0.12;1:0', 1 + pulse * 0.29, false);
      ctx.restore();
      ctx.save(); ctx.strokeStyle = 'rgba(255,208,90,' + (0.38 + pulse * 0.3).toFixed(3) + ')'; ctx.lineWidth = 6; ctx.setLineDash([18, 16]); ctx.lineDashOffset = -t * 26;
      ctx.beginPath(); ctx.ellipse(0, 4, 134, 58, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(0, 8, 132, 50, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,30,16,0.34)'; ctx.fill();
    // lower stone basin
    ctx.beginPath(); ctx.ellipse(0, -2, 118, 46, 0, 0, Math.PI * 2); fillStroke(linGrad(-118, -46, 118, 46, [[0, '#f0e4c0'], [0.5, '#cdb78a'], [1, '#8a6e46']]), OUT, 5);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, -6, 104, 38, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = linGrad(0, -44, 0, 32, [[0, '#9fe8ff'], [0.45, '#3fa8e0'], [1, '#1e5f96']]); ctx.fillRect(-110, -48, 220, 86);
    for (let k = 0; k < 3; k++) { const ph = ((t * 0.55 + k * 0.33) % 1); ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - ph)).toFixed(3) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(-20 + k * 26, -6, 20 + ph * 76, 8 + ph * 26, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, -2, 116, 45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    // Gaya stone pedestal
    rr(-34, -96, 68, 72, 10); fillStroke(linGrad(-34, 0, 34, 0, [[0, '#f4ecd4'], [0.45, '#cdb78e'], [1, '#7d6440']]), OUT, 4.5);
    ctx.save(); ctx.strokeStyle = 'rgba(196,70,60,0.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-20, -84); ctx.lineTo(20, -84); ctx.stroke(); ctx.strokeStyle = 'rgba(60,110,170,0.6)'; ctx.beginPath(); ctx.moveTo(-20, -72); ctx.lineTo(20, -72); ctx.stroke(); ctx.strokeStyle = 'rgba(255,236,170,0.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -40, 14, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    // lotus petals
    for (let k = -2; k <= 2; k++) {
      ctx.save(); ctx.translate(k * 22, -98); ctx.rotate(k * 0.34);
      ctx.beginPath(); ctx.ellipse(0, -8, 14, 26, 0, 0, Math.PI * 2); fillStroke(linGrad(0, -34, 0, 16, [[0, '#f7e7f0'], [0.5, '#e6a6c8'], [1, '#a64d84']]), OUT, 3); ctx.restore();
    }
    // floating golden egg (수로왕 금란)
    const bob = Math.sin(t * 1.7) * 4;
    if (fxLevel > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, -152 + bob, 110, 110, '#fff6aa', '0:0.75;0.45:0.28;1:0', 1, false);
      ctx.restore();
      const beam = ctx.createLinearGradient(0, -190 + bob, 0, -330 + bob);
      beam.addColorStop(0, 'rgba(255,236,150,0.4)'); beam.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(-34, -176 + bob); ctx.lineTo(-10, -330 + bob); ctx.lineTo(10, -330 + bob); ctx.lineTo(34, -176 + bob); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(0, -150 + bob);
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 44, 0, 0, Math.PI * 2);
    fillStroke(linGrad(-30, -40, 34, 40, [[0, '#fffbe0'], [0.35, '#ffe066'], [0.72, '#ffb61e'], [1, '#c8740a']]), OUT, 4.5);
    ctx.save(); ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.ellipse(-10, -16, 10, 16, -0.4, 0, Math.PI * 2); ctx.fillStyle = '#fffef0'; ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(190,100,10,0.55)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-8, -30); ctx.lineTo(0, -6); ctx.lineTo(-8, 16); ctx.lineTo(4, 36); ctx.moveTo(8, -28); ctx.lineTo(2, -4); ctx.lineTo(10, 18); ctx.stroke();
    ctx.strokeStyle = '#4a2a08'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-28, 4); ctx.quadraticCurveTo(0, 16, 28, 4); ctx.stroke();
    ctx.strokeStyle = '#ffef9a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-26, 3); ctx.quadraticCurveTo(0, 14, 26, 3); ctx.stroke();
    ctx.restore();
    // water jets + droplets
    if (fxLevel > 0.05 && quality !== 'low') {
      for (let s = -1; s <= 1; s += 2) {
        ctx.save(); ctx.strokeStyle = 'rgba(190,240,255,0.7)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s * 86, -28); ctx.quadraticCurveTo(s * 112, -96, s * 48, -112); ctx.stroke(); ctx.restore();
        for (let k = 0; k < 3; k++) {
          const ph = ((t * 1.3 + k * 0.33 + (s > 0 ? 0.5 : 0)) % 1);
          const px = (1 - ph) * (1 - ph) * (s * 86) + 2 * (1 - ph) * ph * (s * 112) + ph * ph * (s * 48);
          const py = (1 - ph) * (1 - ph) * (-28) + 2 * (1 - ph) * ph * (-96) + ph * ph * (-112);
          circ(px, py, 4.2, '#c8f4ff', OUT, 1.6);
        }
      }
      for (let k = 0; k < 5; k++) { const a = t * 1.2 + k * 1.26; star4(Math.cos(a) * 86, -128 + Math.sin(a) * 26, 6 + (k % 2) * 3, t * 2 + k, '#fff6c0', null); }
    }
    rr(-62, 18, 124, 26, 10); fillStroke('rgba(30,22,54,0.86)', '#ffcf3f', 3);
    txt('수로왕 금란 분수', 0, 31, 13, '#ffeaa0', null, 'center');
    ctx.restore();
  }

  function drawRuin(o, t) {
    const sc = o.s || 1; const hue = o.hue || '#8fe0c8';
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 4, 46, 16, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(12,18,14,0.32)'; ctx.fill();
    poly([[-40, 2], [-30, -14], [-6, -18], [12, -10], [40, 2], [24, 10], [-20, 10]], linGrad(-40, -18, 40, 10, [[0, '#d8d3ec'], [0.5, '#9892aa'], [1, '#504c64']]), OUT, 4);
    const hgt = o.variant === 0 ? 92 : o.variant === 1 ? 124 : 64;
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-22, -hgt + 14); ctx.lineTo(-10, -hgt + (o.variant === 1 ? 2 : 20)); ctx.lineTo(2, -hgt + 10); ctx.lineTo(14, -hgt - 4); ctx.lineTo(24, -hgt + 16); ctx.lineTo(26, 0); ctx.closePath();
    fillStroke(linGrad(-26, 0, 26, 0, [[0, '#dcd6ea'], [0.42, '#9a94ac'], [1, '#524e66']]), OUT, 4.2);
    ctx.save(); ctx.strokeStyle = rgbaOf(hue, 0.75); ctx.lineWidth = 2.6;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-16, -16 - k * 24); ctx.lineTo(16, -22 - k * 24); ctx.stroke(); }
    ctx.fillStyle = 'rgba(90,150,70,0.6)'; ctx.beginPath(); ctx.ellipse(-16, -hgt + 30, 12, 8, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(18, -hgt + 46, 9, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (fxLevel > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const glowA = 0.55 + Math.sin(t * 2.4 + o.x) * 0.3;
      drawGlow(0, -hgt * 0.5, 48, 48, hue, '0:0.55;1:0', glowA * alphaOf(hue, 1), false);
      ctx.globalAlpha = glowA * alphaOf(hue, 1); poly([[0, -hgt * 0.5 - 14], [10, -hgt * 0.5], [0, -hgt * 0.5 + 14], [-10, -hgt * 0.5]], hue, null);
      ctx.restore();
      if (quality !== 'low') for (let k = 0; k < 2; k++) { const yy = -hgt - 10 - ((t * 22 + k * 30) % 60); ctx.save(); ctx.globalAlpha = 0.6 * (1 - (-hgt - yy) / 60); star4(Math.sin(t * 2 + k * 3) * 12, yy, 3.5, t * 2 + k, shade(hue, 0.5), null); ctx.restore(); }
    }
    ctx.restore();
  }

  function drawGuardian(o, t) {
    const flip = o.flip || 1; const hue = o.hue || '#7df2d0';
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.beginPath(); ctx.ellipse(0, 6, 52, 18, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,12,16,0.36)'; ctx.fill();
    rr(-34, -22, 68, 28, 6); fillStroke(linGrad(0, -22, 0, 6, [[0, '#c9c4da'], [0.5, '#8e88a2'], [1, '#4c4860']]), OUT, 4);
    ctx.save(); ctx.scale(flip, 1);
    rr(-24, -84, 48, 66, 12); fillStroke(linGrad(-24, 0, 24, 0, [[0, '#d4cfe6'], [0.45, '#8f8aa6'], [1, '#4e4a64']]), OUT, 4.4);
    rr(-26, -70, 52, 12, 5); fillStroke('#8a5a3a', OUT, 3);
    ell(-26, -92, 16, 12, linGrad(0, -104, 0, -80, [[0, '#ece8f8'], [1, '#8c86a2']]), OUT, 3.6); ell(26, -92, 16, 12, linGrad(0, -104, 0, -80, [[0, '#ece8f8'], [1, '#8c86a2']]), OUT, 3.6);
    rr(-22, -128, 44, 52, 10); fillStroke(linGrad(-22, -128, 22, -76, [[0, '#e6e2f4'], [0.5, '#9c96b2'], [1, '#55506c']]), OUT, 4.2);
    ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(t * 2.2 + o.x) * 0.3; poly([[0, -110], [11, -96], [0, -82], [-11, -96]], hue, null); ctx.restore();
    rr(-18, -168, 36, 42, 12); fillStroke(linGrad(0, -168, 0, -126, [[0, '#f0ecfa'], [0.5, '#a8a2bc'], [1, '#5c5672']]), OUT, 4.2);
    poly([[-20, -164], [0, -196], [20, -164], [12, -158], [0, -176], [-12, -158]], '#c9b27a', OUT, 3.4);
    rr(-14, -146, 28, 14, 5); fillStroke('#8f8aa6', OUT, 3);
    ctx.save(); ctx.fillStyle = shade(hue, 0.5);
    ctx.beginPath(); ctx.arc(-8, -150, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(8, -150, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    rr(28, -206, 8, 200, 4); fillStroke(linGrad(28, 0, 36, 0, [[0, '#c08a50'], [0.5, '#84542c'], [1, '#4e311a']]), OUT, 3);
    poly([[32, -238], [46, -204], [32, -196], [18, -204]], linGrad(0, -238, 0, -196, [[0, '#f4f0ff'], [1, '#8f8aa6']]), OUT, 3.2);
    ctx.fillStyle = 'rgba(90,150,70,0.5)'; ctx.beginPath(); ctx.ellipse(-22, -34, 12, 7, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(18, -16, 10, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (fxLevel > 0.05) {
      drawGlow(0, 4, 78, 30, hue, '0:0.4;1:0', (0.4 + Math.sin(t * 2 + o.x * 0.02) * 0.18) / 0.4 * alphaOf(hue, 1), true);
    }
    ctx.restore();
  }

  /* 보스 제단 배경 — 서버별 가야 왕릉 · 월문 · 대장간 */
  function drawBossLandmark(o, t) {
    const w = o.w || 1300; const hue = o.hue || '#7df2d0';
    ctx.save(); ctx.translate(o.x, o.y);
    const pulse = 0.5 + Math.sin(t * 1.9) * 0.5;
    if (o.variant === 'tomb') {
      // giant misty glow behind the tomb
      drawGlow(0, -140, w * 0.62, 200, '#7df2d0', '0:0.16;0.6:0.06;1:0', 1 + pulse * 0.375, true);
      // stepped tumulus (5 tiers)
      const tiers = [[w, 46], [w * 0.85, 46], [w * 0.69, 46], [w * 0.53, 46], [w * 0.36, 52]];
      let yy = 0;
      tiers.forEach(function (tr, ti) {
        const tw = tr[0], th = tr[1];
        rr(-tw / 2, yy - th, tw, th + 6, 10);
        fillStroke(linGrad(0, yy - th, 0, yy, [[0, ti % 2 ? '#c9c4dc' : '#b8b3cc'], [0.55, ti % 2 ? '#9892ae' : '#8a85a0'], [1, '#5c5874']]), OUT, 5);
        ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(-tw / 2 + 8, yy - th + 3, tw - 16, 4); ctx.restore();
        // glowing rune seam on tier face
        ctx.save(); ctx.globalAlpha = 0.35 + pulse * 0.25; ctx.strokeStyle = hue; ctx.lineWidth = 3.5; ctx.setLineDash([28, 18]);
        ctx.beginPath(); ctx.moveTo(-tw / 2 + 40, yy - th / 2); ctx.lineTo(tw / 2 - 40, yy - th / 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        // moss patches
        for (let k = 0; k < Math.min(10, Math.floor(tw / 140)); k++) { ctx.fillStyle = 'rgba(80,140,74,0.5)'; ctx.beginPath(); ctx.ellipse(-tw / 2 + 60 + k * 132, yy - th + 8 + (k % 3) * 10, 26, 8, 0, 0, Math.PI * 2); ctx.fill(); }
        yy -= th;
      });
      // crown / Gaya golden crest on top
      const cy0 = yy;
      poly([[-90, cy0], [-70, cy0 - 44], [-34, cy0 - 22], [0, cy0 - 62], [34, cy0 - 22], [70, cy0 - 44], [90, cy0]], linGrad(0, cy0 - 62, 0, cy0, [[0, '#fff6c0'], [0.5, '#ffcf45'], [1, '#b8740a']]), OUT, 5);
      circ(0, cy0 - 16, 14, '#ff4a6a', OUT, 3.5);
      circ(-46, cy0 - 16, 9, '#5ab8ff', OUT, 3); circ(46, cy0 - 16, 9, '#5ab8ff', OUT, 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, cy0 - 30, 180, 180, '#fff0aa', '0:0.8;1:0', (0.5 + pulse * 0.35) / 0.8, false);
      ctx.restore();
    } else if (o.variant === 'moonGate') {
      drawGlow(0, -140, w * 0.6, 200, '#c8b8ff', '0:0.2;0.6:0.07;1:0', 1 + pulse * 0.4, true);
      // two carved pillars + giant arch
      rr(-w * 0.36, -240, 92, 246, 12); fillStroke(linGrad(-w * 0.36, 0, -w * 0.36 + 92, 0, [[0, '#d8d2f0'], [0.5, '#8e88b0'], [1, '#4a4668']]), OUT, 5);
      rr(w * 0.36 - 92, -240, 92, 246, 12); fillStroke(linGrad(w * 0.36 - 92, 0, w * 0.36, 0, [[0, '#d8d2f0'], [0.5, '#8e88b0'], [1, '#4a4668']]), OUT, 5);
      ctx.beginPath(); ctx.moveTo(-w * 0.36 - 10, -230); ctx.quadraticCurveTo(0, -360, w * 0.36 + 10, -230); ctx.lineTo(w * 0.36 - 74, -230); ctx.quadraticCurveTo(0, -300, -w * 0.36 + 74, -230); ctx.closePath();
      fillStroke(linGrad(0, -360, 0, -230, [[0, '#e6e0fa'], [1, '#6e68a0']]), OUT, 5);
      // hovering moon orb
      drawGlow(0, -250, 130, 130, '#fffff0', '0:0.8;0.4:0.4;1:0', 1 + pulse * 0.25, true);
      circ(0, -250, 46, linGrad(-30, -290, 30, -210, [[0, '#ffffff'], [0.6, '#e6dcff'], [1, '#a898f0']]), OUT, 4.5);
      circ(-14, -264, 14, 'rgba(170,150,240,0.4)'); circ(16, -240, 10, 'rgba(170,150,240,0.35)');
    } else {
      // forge temple — furnace with glowing mouth, chimneys, anvil
      drawGlow(0, -140, w * 0.58, 195, '#ff963c', '0:0.2;0.6:0.07;1:0', 1 + pulse * 0.4, true);
      rr(-w * 0.4, -250, w * 0.8, 256, 14); fillStroke(linGrad(0, -250, 0, 6, [[0, '#8a7a6e'], [0.55, '#5f5349'], [1, '#3a322c']]), OUT, 5.5);
      // chimneys
      rr(-w * 0.34, -340, 86, 100, 10); fillStroke(linGrad(0, -340, 0, -240, [[0, '#a39384'], [1, '#5a4f46']]), OUT, 4.5);
      rr(w * 0.34 - 86, -320, 86, 80, 10); fillStroke(linGrad(0, -320, 0, -240, [[0, '#a39384'], [1, '#5a4f46']]), OUT, 4.5);
      // furnace mouth with fire
      rr(-150, -170, 300, 130, 22); fillStroke('#2a1a12', OUT, 5);
      rr(-132, -156, 264, 100, 16); fillStroke(linGrad(0, -156, 0, -56, [[0, '#ffd24a'], [0.4, '#ff8a1e'], [1, '#9a2200']]), OUT, 4);
      for (let k = -2; k <= 2; k++) { ctx.save(); ctx.translate(k * 46, -76); ctx.fillStyle = k % 2 ? '#ffe066' : '#ff5c1e'; ctx.beginPath(); ctx.moveTo(-16, 20); ctx.bezierCurveTo(-20, -6, -4 - Math.sin(t * 9 + k) * 8, -26, k * 3, -52 - (Math.abs(k) % 2) * 14); ctx.bezierCurveTo(8, -22, 20, -6, 16, 20); ctx.closePath(); ctx.fill(); ctx.restore(); }
      // anvil
      poly([[-110, -4], [-100, -34], [-40, -34], [-40, -14], [-54, -14], [-60, -4]], linGrad(0, -34, 0, 0, [[0, '#c9d0e0'], [1, '#4a5060']]), OUT, 4);
      poly([[110, -4], [100, -34], [40, -34], [40, -14], [54, -14], [60, -4]], linGrad(0, -34, 0, 0, [[0, '#c9d0e0'], [1, '#4a5060']]), OUT, 4);
      // sparks
      if (quality !== 'low') for (let k = 0; k < 6; k++) { const yy = -180 - ((t * 60 + k * 40) % 140); const xx = Math.sin(t * 3 + k * 2.1) * 120; ctx.save(); ctx.globalAlpha = 0.8 * (1 - (-180 - yy) / 140); circ(xx, yy, 3 + (k % 2), k % 2 ? '#ffe066' : '#ff8a3c'); ctx.restore(); }
    }
    // name plaque
    const plW = Math.max(220, (o.title || '').length * 46 + 110);
    rr(-plW / 2, 14, plW, 52, 14); fillStroke(linGrad(0, 14, 0, 66, [[0, 'rgba(46,34,86,0.96)'], [1, 'rgba(16,12,38,0.97)']]), '#ffcf3f', 4);
    txt(o.title, 0, 41, 28, '#ffe680', OUT, 'center', 5.5);
    ctx.restore();
  }

  function drawSchoolGate(o, t) {
    const w = o.w || 860;
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.beginPath(); ctx.ellipse(0, 8, w * 0.56, 26, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(14,12,24,0.32)'; ctx.fill();
    for (let side = -1; side <= 1; side += 2) {
      const px = side * (w / 2 - 30);
      // brick pillar
      rr(px - 42, -416, 84, 424, 8); fillStroke(linGrad(px - 42, 0, px + 42, 0, [[0, '#f2e6cc'], [0.45, '#d2bf9e'], [1, '#8c7658']]), OUT, 5.5);
      ctx.save(); ctx.strokeStyle = 'rgba(120,90,60,0.35)'; ctx.lineWidth = 2.4;
      for (let k = 1; k < 10; k++) { ctx.beginPath(); ctx.moveTo(px - 40, -416 + k * 42); ctx.lineTo(px + 40, -416 + k * 42); ctx.stroke(); }
      ctx.restore();
      rr(px - 54, -434, 108, 26, 7); fillStroke(linGrad(0, -434, 0, -408, [[0, '#5c7cb8'], [1, '#253a62']]), OUT, 4.5);
      // red beacon
      if (fxLevel > 0.05) drawGlow(px, -446, 26, 26, '#ff4a5a', '0:0.9;1:0', 0.55 + Math.sin(t * 3 + side) * 0.3, true);
      ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 3 + side) * 0.3; ctx.fillStyle = '#ff4a5a'; ctx.beginPath(); ctx.arc(px, -446, 10, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      circ(px, -446, 6, '#ff8a94', OUT, 2.4);
      // folded gate bars
      ctx.save(); ctx.globalAlpha = 0.85; ctx.strokeStyle = '#3a4a6e'; ctx.lineWidth = 5;
      for (let k = 0; k < 4; k++) { const bx = px - side * (46 + k * 12); ctx.beginPath(); ctx.moveTo(bx, -330 + k * 8); ctx.lineTo(bx, -70); ctx.stroke(); }
      ctx.restore();
    }
    // top beam + sign
    rr(-w / 2 - 20, -470, w + 40, 70, 12); fillStroke(linGrad(0, -470, 0, -400, [[0, '#48639c'], [0.55, '#2c4372'], [1, '#162444']]), OUT, 5.5);
    rr(-w / 2 - 6, -462, w + 12, 10, 4); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fill();
    txt(o.title || '김해구산중학교', 26, -433, 34, '#ffe066', OUT, 'center', 6.5);
    // school crest (left of text)
    circ(-w / 2 + 74, -435, 26, linGrad(0, -461, 0, -409, [[0, '#fff8d8'], [1, '#ffcf45']]), OUT, 4);
    poly([[-w / 2 + 62, -440], [-w / 2 + 74, -452], [-w / 2 + 86, -440], [-w / 2 + 74, -446]], '#c2246c', null);
    circ(-w / 2 + 74, -432, 6, '#3a66c8', null);
    ctx.restore();
  }

  function drawGoal(o, t) {
    const f = o.flip || 1;
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.beginPath(); ctx.ellipse(0, 4, 78, 20, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,12,20,0.28)'; ctx.fill();
    const bw = 92, bh = 148, dep = 54;
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    for (let i = 0; i <= 6; i++) { const xx = -bw / 2 + i * (bw / 6); ctx.beginPath(); ctx.moveTo(xx, -bh); ctx.lineTo(xx + f * dep * 0.4, -bh + 16); ctx.lineTo(xx + f * dep * 0.4, 4); ctx.stroke(); }
    for (let j = 0; j <= 5; j++) { const yy = -bh + j * (bh / 5); ctx.beginPath(); ctx.moveTo(-bw / 2 + (j ? 8 : 0), yy); ctx.lineTo(bw / 2 + (j ? 8 : 0), yy); ctx.stroke(); }
    ctx.restore();
    rr(-bw / 2 - 6, -bh - 6, 12, bh + 10, 4); fillStroke(linGrad(-bw / 2 - 6, 0, -bw / 2 + 6, 0, [[0, '#ffffff'], [0.6, '#dfe6f2'], [1, '#94a0b8']]), OUT, 3.4);
    rr(bw / 2 - 6, -bh - 6, 12, bh + 10, 4); fillStroke(linGrad(bw / 2 - 6, 0, bw / 2 + 6, 0, [[0, '#ffffff'], [0.6, '#dfe6f2'], [1, '#94a0b8']]), OUT, 3.4);
    rr(-bw / 2 - 8, -bh - 10, bw + 16, 12, 5); fillStroke(linGrad(0, -bh - 10, 0, -bh + 2, [[0, '#ffffff'], [1, '#c8d2e4']]), OUT, 3.4);
    ctx.restore();
  }

  function drawBigFlag(o, t) {
    const col = o.color || '#ff4f8a';
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.beginPath(); ctx.ellipse(0, 4, 28, 10, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,10,20,0.32)'; ctx.fill();
    rr(-6, -236, 12, 240, 5); fillStroke(linGrad(-6, 0, 6, 0, [[0, '#f4ecda'], [0.5, '#c9b797'], [1, '#7e6c50']]), OUT, 3.4);
    circ(0, -240, 9, '#ffd24a', OUT, 3); circ(-2, -242, 3, '#fffbe0');
    const wv = Math.sin(t * 2.6 + o.x * 0.03) * 12;
    ctx.beginPath(); ctx.moveTo(6, -226); ctx.quadraticCurveTo(50 + wv * 0.4, -218, 104 + wv, -204); ctx.quadraticCurveTo(60 + wv * 0.5, -186, 88 + wv * 0.9, -160); ctx.quadraticCurveTo(46 + wv * 0.4, -158, 6, -150); ctx.closePath();
    fillStroke(linGrad(0, -226, 0, -150, [[0, shade(col, 0.3)], [1, shade(col, -0.14)]]), OUT, 3.4);
    ctx.save(); ctx.globalAlpha = 0.35; poly([[10, -218], [60 + wv * 0.5, -206], [56 + wv * 0.5, -190], [10, -198]], '#fff', null); ctx.restore();
    ctx.restore();
  }

  function drawRingPost(o, t) {
    const col = o.color || '#ffd24a';
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.beginPath(); ctx.ellipse(0, 3, 20, 8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,6,20,0.4)'; ctx.fill();
    rr(-8, -64, 16, 66, 5); fillStroke(linGrad(-8, 0, 8, 0, [[0, '#ffe9a8'], [0.5, '#e0a02a'], [1, '#8a5a10']]), OUT, 3);
    circ(0, -68, 11, linGrad(0, -80, 0, -56, [[0, shade(col, 0.5)], [1, shade(col, -0.2)]]), OUT, 3);
    ctx.save(); ctx.globalAlpha = 0.5 + Math.sin(t * 3 + o.x * 0.02) * 0.3; ctx.fillStyle = shade(col, 0.5); ctx.beginPath(); ctx.arc(0, -68, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.restore();
  }

  /* ------------------------------------------------------- v8.3: 환경 소품 */
  function drawDecor(o, t) {
    const ty = o.type;
    if (ty === 'landmark') { drawBossLandmark(o, t); return; }
    if (ty === 'guardian') { drawGuardian(o, t); return; }
    if (ty === 'ruin') { drawRuin(o, t); return; }
    if (ty === 'gate') { drawSchoolGate(o, t); return; }
    if (ty === 'goal') { drawGoal(o, t); return; }
    if (ty === 'flag') { drawBigFlag(o, t); return; }
    if (ty === 'ringpost') { drawRingPost(o, t); return; }
    ctx.save(); ctx.translate(o.x, o.y);
    if (ty === 'lantern') {
      ctx.beginPath(); ctx.ellipse(0, 3, 28, 10, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.32)'; ctx.fill();
      rr(-16, -12, 32, 14, 5); fillStroke(linGrad(-16, 0, 16, 0, [[0, '#d9d4e8'], [0.5, '#9892aa'], [1, '#5a566e']]), OUT, 3);
      rr(-6, -58, 12, 48, 4); fillStroke(linGrad(-6, 0, 6, 0, [[0, '#d9d4e8'], [0.5, '#9892aa'], [1, '#565068']]), OUT, 3);
      const glow = 0.75 + Math.sin(t * 3 + o.x * 0.05) * 0.25;
      drawGlow(0, -78, 76, 76, '#ffd678', '0:0.55;0.5:0.22;1:0', glow, false);
      rr(-17, -96, 34, 30, 6); fillStroke(linGrad(0, -96, 0, -66, [[0, '#fff3b8'], [0.5, '#ffc44a'], [1, '#e07a14']]), OUT, 3.2);
      rr(-12, -91, 24, 20, 4); ctx.fillStyle = 'rgba(255,250,210,' + (0.65 + glow * 0.28).toFixed(3) + ')'; ctx.fill();
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -66); ctx.moveTo(-17, -81); ctx.lineTo(17, -81); ctx.stroke();
      poly([[-25, -96], [0, -114], [25, -96]], linGrad(0, -114, 0, -96, [[0, '#e8e4f4'], [1, '#8a849e']]), OUT, 3.6);
      circ(0, -116, 4.5, '#ffd24a', OUT, 2.4);
      if (fxLevel > 0.05) { for (let k = 0; k < 2; k++) { const yy = -102 - ((t * 18 + k * 22) % 40); ctx.save(); ctx.globalAlpha = 0.55 * (1 - ((-102 - yy) / 40)); star4(Math.sin(t * 2 + k * 3) * 9, yy, 3, t * 2 + k, '#fff3c0', null); ctx.restore(); } }
    } else if (ty === 'banner') {
      const col = o.color || '#ffcf3f';
      ctx.beginPath(); ctx.ellipse(0, 3, 24, 9, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.3)'; ctx.fill();
      rr(-5, -164, 10, 166, 4); fillStroke(linGrad(-5, 0, 5, 0, [[0, '#f4ecda'], [0.5, '#c9b797'], [1, '#7e6c50']]), OUT, 3.2);
      circ(0, -168, 7, '#ffd24a', OUT, 2.8); circ(-2, -170, 2.2, '#fffbe0');
      const wv = Math.sin(t * 2.4 + o.x * 0.03) * 6;
      ctx.beginPath(); ctx.moveTo(5, -152); ctx.quadraticCurveTo(40 + wv * 0.5, -148, 64 + wv, -142); ctx.lineTo(64 + wv, -92); ctx.quadraticCurveTo(36 + wv * 0.5, -98, 5, -84); ctx.closePath();
      fillStroke(linGrad(0, -152, 0, -84, [[0, shade(col, 0.28)], [1, shade(col, -0.12)]]), OUT, 3.2);
      ctx.save(); ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(9, -146); ctx.quadraticCurveTo(36 + wv * 0.4, -142, 60 + wv, -136); ctx.lineTo(60 + wv, -122); ctx.quadraticCurveTo(34 + wv * 0.4, -128, 9, -132); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      if (o.text) txt(o.text, 35 + wv * 0.6, -116, o.text.length > 3 ? 12 : 15, '#fffbe8', OUT, 'center', 3.4);
    } else if (ty === 'sign') {
      ctx.beginPath(); ctx.ellipse(0, 3, 26, 9, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.3)'; ctx.fill();
      rr(-6, -80, 12, 82, 4); fillStroke(linGrad(-6, 0, 6, 0, [[0, '#b07a44'], [0.5, '#84542c'], [1, '#4e311a']]), OUT, 3.2);
      const dirn = o.dir || 1;
      const sw = Math.max(96, 30 + (o.text || '').length * 17);
      rr(-sw / 2, -118, sw, 42, 9); fillStroke(linGrad(0, -118, 0, -76, [[0, '#f0c67a'], [0.55, '#d9a45b'], [1, '#a8753a']]), OUT, 3.4);
      ctx.save(); ctx.strokeStyle = 'rgba(90,55,25,0.5)'; ctx.lineWidth = 1.6; for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(-sw / 2 + 8, -108 + k * 26); ctx.lineTo(sw / 2 - 8, -108 + k * 26); ctx.stroke(); } ctx.restore();
      txt(o.text, 0, -97, 15, '#4a2a10', null, 'center');
      poly([[dirn > 0 ? sw / 2 - 12 : -sw / 2 + 12, -68], [dirn > 0 ? sw / 2 + 2 : -sw / 2 - 2, -76], [dirn > 0 ? sw / 2 + 2 : -sw / 2 - 2, -60]], '#ffcf3f', OUT, 2.4);
    } else if (ty === 'bench') {
      ctx.beginPath(); ctx.ellipse(0, 4, 46, 13, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.28)'; ctx.fill();
      rr(-44, -30, 88, 13, 4); fillStroke(linGrad(0, -30, 0, -17, [[0, '#f0c67a'], [1, '#b07a44']]), OUT, 3);
      rr(-44, -48, 88, 12, 4); fillStroke(linGrad(0, -48, 0, -36, [[0, '#f6d190'], [1, '#c08a50']]), OUT, 3);
      rr(-38, -18, 10, 22, 3); fillStroke('#6e4a2a', OUT, 2.4); rr(28, -18, 10, 22, 3); fillStroke('#6e4a2a', OUT, 2.4);
    } else if (ty === 'crate') {
      ctx.beginPath(); ctx.ellipse(0, 4, 34, 12, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.3)'; ctx.fill();
      rr(-28, -46, 56, 50, 6); fillStroke(linGrad(0, -46, 0, 4, [[0, '#e0b070'], [0.55, '#b88048'], [1, '#7a4e26']]), OUT, 3.4);
      ctx.strokeStyle = 'rgba(60,35,12,0.65)'; ctx.lineWidth = 2.6; ctx.strokeRect(-22, -40, 44, 38); ctx.beginPath(); ctx.moveTo(-22, -40); ctx.lineTo(22, -2); ctx.moveTo(22, -40); ctx.lineTo(-22, -2); ctx.stroke();
      rr(-30, -52, 60, 10, 3); fillStroke('#c9965a', OUT, 2.6);
    } else if (ty === 'stump') {
      ctx.beginPath(); ctx.ellipse(0, 3, 32, 11, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.3)'; ctx.fill();
      rr(-22, -24, 44, 28, 8); fillStroke(linGrad(-22, 0, 22, 0, [[0, '#c08a50'], [0.5, '#8a5a34'], [1, '#4e311a']]), OUT, 3.4);
      ctx.beginPath(); ctx.ellipse(0, -24, 22, 9, 0, 0, Math.PI * 2); fillStroke(linGrad(0, -33, 0, -15, [[0, '#f4d8a8'], [1, '#d0a46a']]), OUT, 3);
      ctx.strokeStyle = 'rgba(120,80,40,0.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, -24, 14, 5.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -24, 6, 2.4, 0, 0, Math.PI * 2); ctx.stroke();
      circ(-21, -3, 6, '#e85050', OUT, 2); circ(-21, -5, 2, '#fff');
    } else if (ty === 'brazier') {
      ctx.beginPath(); ctx.ellipse(0, 4, 30, 11, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.36)'; ctx.fill();
      const fl = 0.8 + Math.sin(t * 9 + o.x) * 0.25;
      drawGlow(0, -56, 96, 96, '#ffaa50', '0:0.5;0.5:0.2;1:0', fl, false);
      rr(-26, -14, 52, 18, 5); fillStroke(linGrad(0, -14, 0, 4, [[0, '#8f8aa0'], [1, '#4a465c']]), OUT, 3.2);
      rr(-6, -48, 12, 36, 4); fillStroke('#6a657c', OUT, 2.8);
      poly([[-30, -52], [-20, -70], [20, -70], [30, -52], [20, -42], [-20, -42]], linGrad(0, -70, 0, -42, [[0, '#d8d3ec'], [1, '#55506a']]), OUT, 3.4);
      ctx.save(); ctx.translate(0, -68);
      ctx.fillStyle = '#ff5c1e'; ctx.beginPath(); ctx.moveTo(-16, 2); ctx.bezierCurveTo(-20, -18 - 6 * fl, -4, -22, -2 + Math.sin(t * 11) * 3, -38 - 10 * fl); ctx.bezierCurveTo(6, -22, 20, -18 - 6 * fl, 16, 2); ctx.quadraticCurveTo(0, 10, -16, 2); ctx.fill();
      ctx.fillStyle = '#ffb62a'; ctx.beginPath(); ctx.moveTo(-9, 2); ctx.bezierCurveTo(-11, -10, 0, -16, 1 + Math.sin(t * 13) * 2, -28 - 6 * fl); ctx.bezierCurveTo(7, -14, 11, -10, 9, 2); ctx.quadraticCurveTo(0, 7, -9, 2); ctx.fill();
      ctx.fillStyle = '#fff2a8'; ctx.beginPath(); ctx.ellipse(0, -3, 4.5, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (fxLevel > 0.05) { for (let k = 0; k < 3; k++) { const yy = -84 - ((t * 34 + k * 24) % 64); const xx = Math.sin(t * 3 + k * 2.4) * 12; ctx.save(); ctx.globalAlpha = 0.8 * (1 - (-84 - yy) / 64); circ(xx, yy, 2.2, '#ffd24a'); ctx.restore(); } }
    } else if (ty === 'fence') {
      ctx.save(); ctx.rotate(o.rot || 0);
      const w = o.w || 150;
      ctx.beginPath(); ctx.ellipse(0, 4, w * 0.52, 10, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,14,18,0.25)'; ctx.fill();
      for (let k = -1; k <= 1; k += 2) { rr(k * (w / 2 - 10) - 6, -40, 12, 44, 4); fillStroke(linGrad(-6, 0, 6, 0, [[0, '#c08a50'], [0.5, '#8a5a34'], [1, '#4e311a']]), OUT, 2.8); }
      rr(-w / 2, -34, w, 10, 4); fillStroke(linGrad(0, -34, 0, -24, [[0, '#e0b070'], [1, '#9a6a3a']]), OUT, 2.8);
      rr(-w / 2, -16, w, 9, 4); fillStroke(linGrad(0, -16, 0, -7, [[0, '#d6a468'], [1, '#8a5c30']]), OUT, 2.8);
      ctx.restore();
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

  /* v8.3: 신의 광선 — 화면 해상도 절반 크기 레이어에 1회 베이크 후 반투명 drawImage (lighter 블렌딩 면적 대폭 감소) */
  const RAYS = new Map();
  function drawGodRays(zone, t) {
    if (fxLevel <= 0.05) return;
    const kind = zone.kind;
    const key = kind + '|' + Math.round(vw) + 'x' + Math.round(vh) + '|' + (fxLevel > 0.05 ? 1 : 0);
    let cv = RAYS.get(key);
    if (!cv) {
      const W = Math.max(2, Math.round(vw * 0.5)), H = Math.max(2, Math.round(vh * 0.5));
      cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      g.scale(0.5, 0.5);
      g.globalCompositeOperation = 'lighter';
      const warm = kind === 'final' ? ['rgba(255,70,80,0.08)', 'rgba(255,140,90,0.05)'] :
                   kind === 'boss' ? ['rgba(125,242,208,0.075)', 'rgba(255,220,130,0.05)'] :
                   kind === 'pvp' ? ['rgba(255,150,200,0.07)', 'rgba(255,220,130,0.055)'] :
                   ['rgba(255,246,200,0.085)', 'rgba(170,240,255,0.05)'];
      for (let i = 0; i < 4; i++) {
        const bx = (vw * (0.12 + i * 0.27)) % (vw + 260) - 130;
        const bw = 90 + i * 48;
        const skew = 220 + i * 30;
        const grad = g.createLinearGradient(bx, 0, bx + skew * 0.55, vh);
        grad.addColorStop(0, warm[i % 2]); grad.addColorStop(0.55, warm[(i + 1) % 2]); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.beginPath(); g.moveTo(bx, -20); g.lineTo(bx + bw, -20); g.lineTo(bx + bw * 1.7 + skew, vh + 20); g.lineTo(bx + skew + bw * 0.4, vh + 20); g.closePath(); g.fill();
      }
      RAYS.set(key, cv);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const dx = Math.sin(t * 0.22) * 16;
    ctx.drawImage(cv, -20 + dx, 0, vw + 40, vh);
    ctx.restore();
  }

  /* ------------------------------------------------------------ ambient */
  function drawAmbient(flavor, t, zoneKind, zone) {
    if (fxLevel <= 0.05) return;
    ctx.save();
    const lowQ = quality === 'low';
    const qFrac = lowQ ? 0.55 : quality === 'medium' ? 0.8 : 1;
    const amb = (zone && zone.ambient) || '';
    const n = Math.round((zoneKind === 'final' || zoneKind === 'boss' ? 46 : 38) * fxLevel * qFrac);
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
        const rr2 = 12 + (i % 3) * 6;
        drawGlow(x, y, rr2, rr2, col[i % 3], '0:1;1:0', Math.max(0.05, a * 0.85), false);
      } else {
        x = seedx * vw + Math.sin(t * 0.7 + i * 2) * 60;
        y = ((seedy * vh - t * (10 + (i % 4) * 6)) % (vh + 40) + vh + 40) % (vh + 40) - 20;
        const p = 0.5 + Math.sin(t * 3 + i * 1.7) * 0.4;
        const rr3 = 14 + (i % 3) * 6;
        drawGlow(x, y, rr3, rr3, zoneKind === 'pvp' ? '#ff78aa' : '#ffd26e', '0:0.95;1:0', 0.5 * p + 0.18, false);
      }
    }
    /* v8.4: 구역별 대기 연출 — 반딧불 · 꽃잎 · 안개 · 잿불 · 수로왕릉 영혼 불씨 · 구산중 그림자 장막 */
    ctx.globalAlpha = 1;
    if (amb === 'fireflies' || amb === 'sparkle' || amb === 'petals') {
      const count = Math.round((amb === 'sparkle' ? 20 : 16) * fxLevel * qFrac);
      for (let k = 0; k < count; k++) {
        const sx = ((k * 0.6180339) % 1) * vw + Math.sin(t * 0.5 + k * 1.7) * 70;
        const sy = ((k * 0.381966) % 1) * vh + Math.cos(t * 0.42 + k) * 46;
        const pulse = 0.4 + Math.sin(t * 2.4 + k * 1.9) * 0.4;
        const fr3 = 14 + (k % 3) * 5;
        drawGlow(sx, sy, fr3, fr3, amb === 'sparkle' ? '#ffeea0' : amb === 'petals' ? '#ffc4e0' : '#beff96', '0:0.95;0.45:0.37;1:0', Math.max(0, pulse) * 0.75 * fxLevel, false);
      }
      if (amb === 'petals' && !lowQ) {
        const pc = Math.round(22 * fxLevel);
        for (let k = 0; k < pc; k++) {
          const px = ((k * 0.754877) % 1) * vw + Math.sin(t * 0.9 + k * 1.3) * 46;
          const py = ((((k * 0.236067) % 1) * vh) + t * (26 + (k % 4) * 10)) % (vh + 30) - 15;
          ctx.save(); ctx.translate(px, py); ctx.rotate(t * (0.8 + (k % 3) * 0.4) + k); ctx.globalAlpha = 0.82;
          ctx.fillStyle = ['#ffc0d6', '#ff9ac0', '#ffe0ec', '#fff5c8'][k % 4];
          ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
    }
    if (amb === 'mist' || amb === 'soul' || amb === 'shadow') {
      // 낮게 흐르는 안개 띠 (위로 천천히 흐름)
      const bands = lowQ ? 2 : 4;
      for (let k = 0; k < bands; k++) {
        const yy = vh * (0.42 + k * 0.16) + Math.sin(t * 0.5 + k * 1.9) * 22;
        const bx = ((t * (10 + k * 5) + k * 340) % (vw + 640)) - 320;
        const bandCol = amb === 'shadow' ? '#28082c' : amb === 'soul' ? '#7df2d0' : '#ffffff';
        const bandStops = amb === 'shadow' ? '0:0.26;0.55:0.12;1:0' : amb === 'soul' ? '0:0.14;0.55:0.07;1:0' : '0:0.16;0.55:0.07;1:0';
        drawGlow(bx, yy, 320, 78, bandCol, bandStops, 1, false);
      }
    }
    if (amb === 'embers') {
      const count = Math.round(26 * fxLevel * qFrac);
      for (let k = 0; k < count; k++) {
        const ex = ((k * 0.6180339) % 1) * vw + Math.sin(t * 1.1 + k * 2.2) * 34;
        const ey = ((((k * 0.381966) % 1) * vh) - t * (30 + (k % 4) * 12) + vh * 4) % (vh + 30) - 15;
        const er4 = 9 + (k % 3) * 4;
        drawGlow(ex, ey, er4, er4, '#ffc85a', '0:0.95;0.5:0.47;1:0', (0.45 + Math.sin(t * 5 + k * 1.8) * 0.35) * fxLevel, false);
      }
    }
    if (amb === 'shadow') {
      // 유령 같은 안개 덩어리 + 붉은 잿불
      const count = Math.round(16 * fxLevel * qFrac);
      for (let k = 0; k < count; k++) {
        const sx = ((k * 0.6180339) % 1) * vw + Math.sin(t * 0.45 + k * 1.7) * 80;
        const sy = ((k * 0.381966) % 1) * vh + Math.cos(t * 0.36 + k) * 40;
        const sr5 = 34 + (k % 3) * 14;
        drawGlow(sx, sy, sr5, sr5 * 0.6, '#9628be', '0:0.5;0.5:0.44;1:0', (0.35 + Math.sin(t * 1.8 + k * 1.3) * 0.25) * fxLevel, false);
      }
    }
    if (amb === 'spotlight') {
      const count = Math.round(18 * fxLevel * qFrac);
      for (let k = 0; k < count; k++) {
        const sx = ((k * 0.6180339) % 1) * vw + Math.sin(t * 0.8 + k * 1.7) * 60;
        const sy = ((((k * 0.381966) % 1) * vh) + t * (18 + (k % 3) * 9)) % (vh + 20) - 10;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 1.2 + k); ctx.globalAlpha = 0.6 * fxLevel;
        ctx.fillStyle = k % 3 === 0 ? '#ffd24a' : k % 3 === 1 ? '#ff7ab0' : '#8ad0ff';
        ctx.fillRect(-3, -6, 6, 12); ctx.restore();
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
      const lx = Math.max(560, Math.min(zone.w - 560, pt.x));
      const ly = Math.max(190, Math.min(zone.h - 190, pt.y - 140));
      c.lineWidth = 26; c.strokeStyle = '#0f0c1c'; c.strokeText(pt.label, lx, ly); c.fillText(pt.label, lx, ly);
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
    /* v8.3: 월드 지도 노드·라벨 재배치 — 서로 겹치지 않도록 상단은 오른쪽 라벨, 가운데는 위 라벨, 하단은 오른쪽 라벨 사용 */
    const nodes = [
      { kind: 'normal', x: w * 0.5, y: h * 0.21, icon: '🌳', c: '#57d06a', name: sv.zones.normal.name, sub: '일반 사냥터', side: 'right' },
      { kind: 'boss', x: w * 0.14, y: h * 0.51, icon: '👑', c: '#a35bff', name: sv.zones.boss.name, sub: '보스 · ' + (MONSTERS[sv.boss] ? MONSTERS[sv.boss].name : ''), side: 'below' },
      { kind: 'safe', x: w * 0.5, y: h * 0.51, icon: '🏯', c: '#ffd24a', name: '김해 수련광장', sub: '안전지대 · 시작', side: 'above' },
      { kind: 'elite', x: w * 0.86, y: h * 0.51, icon: '⚡', c: '#ff8a3c', name: sv.zones.elite.name, sub: '엘리트 사냥터', side: 'below' },
      { kind: 'pvp', x: w * 0.22, y: h * 0.86, icon: '🏆', c: '#ff4f8a', name: '온라인 아레나', sub: 'PVP 대전', side: 'right' },
      { kind: 'final', x: w * 0.62, y: h * 0.86, icon: '🏫', c: '#ff3b3b', name: '김해구산중학교', sub: '최종 보스 · 극악', side: 'right' },
    ];
    const safe = nodes[2];
    nodes.forEach(function (n) {
      if (n.kind === 'safe') return;
      c.beginPath(); c.moveTo(safe.x, safe.y); c.lineTo(n.x, n.y);
      c.strokeStyle = 'rgba(255,214,110,0.45)'; c.lineWidth = 3; c.setLineDash([8, 8]); c.stroke(); c.setLineDash([]);
    });
    nodes.forEach(function (n) {
      const cur = n.kind === curKind;
      const rad = cur ? 36 : 28;
      c.beginPath(); c.arc(n.x, n.y, rad, 0, Math.PI * 2);
      c.fillStyle = cur ? n.c : '#221c3c'; c.fill();
      c.strokeStyle = cur ? '#fff' : n.c; c.lineWidth = cur ? 5 : 3; c.stroke();
      c.font = '24px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n.icon, n.x, n.y + 1);
      c.font = '800 14px sans-serif'; c.fillStyle = cur ? '#fff' : '#e8e0ff';
      if (n.side === 'right') {
        c.textAlign = 'left'; c.fillText(n.name, n.x + rad + 10, n.y - 7);
        c.font = '700 11px sans-serif'; c.fillStyle = n.c; c.fillText(n.sub, n.x + rad + 10, n.y + 9);
      } else if (n.side === 'above') {
        c.textAlign = 'center'; c.fillText(n.name, n.x, n.y - rad - 26);
        c.font = '700 11px sans-serif'; c.fillStyle = n.c; c.fillText(n.sub, n.x, n.y - rad - 12);
      } else {
        c.textAlign = 'center'; c.fillText(n.name, n.x, n.y + rad + 16);
        c.font = '700 11px sans-serif'; c.fillStyle = n.c; c.fillText(n.sub, n.x, n.y + rad + 30);
      }
    });
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = '800 13px sans-serif'; c.textAlign = 'left';
    c.fillText('🌐 ' + sv.title + ' ' + sv.name + ' — 모든 서버 캐릭터 데이터 100% 공유', 12, 22);
    c.strokeStyle = '#ffcf3f'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
  }

  /* ============================================================ MAIN */
  /* v8.3: 무기 스윙 궤적 트레일 — 기본 공격·콤보마다 캐릭터 주위에 검광 아크가 쓸려 나간다 */
  function drawPlayerWeaponTrail(p, t) {
    if (!p || !(p.attackDur > 0) || !(p.attackAnim > 0) || fxLevel <= 0.05) return;
    const prog = clamp(1 - p.attackAnim / p.attackDur, 0, 1);
    const node = p.node || {};
    const col = (node.weapon && node.weapon.color) || node.color || '#ffd24a';
    const flip = p.dir < 0 ? -1 : 1;
    const dir = p.facing !== undefined ? p.facing : (flip > 0 ? 0 : Math.PI);
    const spin = p.comboIdx === 2;
    const arc = spin ? 2.5 : 1.45;
    const R0 = spin ? 150 : 128;
    const start = dir - flip * arc * 0.5;
    const end = start + flip * arc * Math.min(1, prog * 1.18);
    const lo = Math.min(start, end), hi = Math.max(start, end);
    const fade = Math.min(1, p.attackAnim / (p.attackDur * 0.5));
    ctx.save();
    ctx.translate(p.x, p.y - 26);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    if (hi - lo > 0.05) {
      ctx.globalAlpha = 0.26 * fade;
      ctx.beginPath(); ctx.arc(0, 0, R0 * 1.02, lo, hi); ctx.strokeStyle = col; ctx.lineWidth = 34 * (0.55 + prog * 0.45); ctx.stroke();
      ctx.globalAlpha = 0.72 * fade;
      ctx.beginPath(); ctx.arc(0, 0, R0 * 0.96, lo, hi); ctx.strokeStyle = rgbaOf(col, 0.85); ctx.lineWidth = 15 * (1 - prog * 0.45); ctx.stroke();
      const l0 = Math.min(end - flip * 0.32, end), l1 = Math.max(end - flip * 0.32, end);
      ctx.globalAlpha = 0.95 * fade;
      ctx.beginPath(); ctx.arc(0, 0, R0 * 0.99, l0, l1); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6.5 * (1 - prog * 0.35); ctx.stroke();
      ctx.globalAlpha = 0.9 * fade;
      for (let k = 0; k < 5; k++) {
        const aa = start + (end - start) * (0.12 + k * 0.2); const rr = R0 * (0.9 + (k % 2) * 0.08);
        star4(Math.cos(aa) * rr, Math.sin(aa) * rr, 4.5 + (k % 2) * 2.5, t * 9 + k, k % 2 ? '#ffffff' : shade(col, 0.4), null);
      }
    }
    ctx.restore();
  }

  function render(v) {
    if (!ctx) return;
    const zone = v.zone, t = v.t;
    const zk = zone.serverId + ':' + zone.key;
    if (zk !== lastSprZone) { SPR.clear(); lastSprZone = zk; }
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
    drawLightPools(zone, t);
    drawTufts(zone, t);
    drawPonds(zone, t);
    if (v.decals && v.decals.length) drawDecals(v.decals);
    drawZoneOverlay(zone, t);
    if (zone.kind === 'safe') drawTrainingArea(zone, t, v.dummyStats || { total: 0, dps: 0 });

    // portals below actors (v8.3: 뷰포트 컬링)
    (zone.portals || []).forEach(function (p) {
      if (p.x < camX - 240 || p.x > camX + viewW + 240 || p.y < camY - 240 || p.y > camY + viewH + 280) return;
      drawPortal(p, t, v.activePortal === p.id);
    });

    // v8.3: 자동 조준 대상 하이라이트 — 가장 가까운 적/허수아비 발밑에 회전하는 황금 링
    if (!v.dead) {
      let bt = null, bd = 420, bk = null; const pp0 = v.player;
      (v.enemies || []).forEach(function (e) { if (e.deadT > 0 || e.hp <= 0 || e.spawnT > 0.15) return; const d = Math.hypot(e.x - pp0.x, e.y - pp0.y) - (e.radius || 30); if (d < bd) { bd = d; bt = e; bk = 'e'; } });
      if (zone.kind === 'safe') (v.dummies || []).forEach(function (dm) { const d = Math.hypot(dm.x - pp0.x, dm.y - pp0.y) - 20; if (d < bd) { bd = d; bt = dm; bk = 'd'; } });
      if (bt) {
        const pu = 0.5 + Math.sin(t * 5) * 0.5;
        const rr0 = (bk === 'd' ? 46 : (bt.def && bt.def.tier === 'boss' ? 92 : 44 * Math.min(1.5, (bt.def && bt.def.scale) || 1))) + pu * 4;
        ctx.save();
        ctx.globalAlpha = 0.6 + pu * 0.3;
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 30;
        ctx.beginPath(); ctx.ellipse(bt.x, bt.y + 3, rr0, rr0 * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 0.35; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(bt.x, bt.y + 3, rr0 + 8, (rr0 + 8) * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // y-sorted world — v8.3: 구역별 정적 목록 1회 구성 + 뷰포트 컬링 (화면 밖 드로잉 제거)
    let stat = zone._rStatic;
    if (!stat) {
      stat = [];
      (zone.obstacles || []).forEach(function (o) {
        if (o.type === 'npc') return;
        if (o.type === 'tree') stat.push({ y: o.y, x: o.x, type: 'obs', o: o, mg: 150, tl: 240 });
        else if (o.type === 'rock') stat.push({ y: o.y, x: o.x, type: 'obs', o: o, mg: 100, tl: 90 });
        else if (o.type === 'bush') stat.push({ y: o.y, x: o.x, type: 'obs', o: o, mg: 90, tl: 80 });
        else if (o.type === 'pillar') stat.push({ y: o.y, x: o.x, type: 'obs', o: o, mg: 120, tl: 190 });
      });
      (zone.props || []).forEach(function (pr) {
        if (pr.type === 'school') stat.push({ y: pr.y, x: pr.x, type: 'school', o: pr, mg: (pr.w || 1400) / 2 + 90, tl: (pr.h || 460) + 330 });
        else if (pr.type === 'desk') stat.push({ y: pr.y, x: pr.x, type: 'desk', o: pr, mg: 110, tl: 90 });
      });
      (zone.decor || []).forEach(function (dc) {
        let mg = 180, tl = 240;
        if (dc.type === 'landmark') { mg = (dc.w || 1300) * 0.74 + 70; tl = 500; }
        else if (dc.type === 'gate') { mg = (dc.w || 860) / 2 + 100; tl = 540; }
        else if (dc.type === 'guardian') { mg = 140; tl = 290; }
        else if (dc.type === 'ruin') { mg = 130; tl = 200; }
        else if (dc.type === 'banner') { mg = 130; tl = 270; }
        else if (dc.type === 'lantern') { mg = 130; tl = 160; }
        else if (dc.type === 'brazier') { mg = 130; tl = 170; }
        else if (dc.type === 'sign') { mg = 150; tl = 170; }
        else if (dc.type === 'flag') { mg = 170; tl = 300; }
        else if (dc.type === 'ringpost') { mg = 100; tl = 110; }
        else if (dc.type === 'goal') { mg = 160; tl = 210; }
        else if (dc.type === 'fence') { mg = 150; tl = 90; }
        stat.push({ y: dc.y, x: dc.x, type: 'decor', d: dc, mg: mg, tl: tl });
      });
      if (zone.monument) stat.push({ y: zone.monument.y, x: zone.monument.x, type: 'monument', m: zone.monument, mg: 250, tl: 290 });
      (zone.npcs || []).forEach(function (n) { stat.push({ y: n.y + 30, x: n.x, type: 'npc', n: n, mg: 190, tl: 310, marker: null }); });
      zone._rStatic = stat;
    }
    const items = ITEM_POOL; items.length = 0;
    const vx0 = camX - 40, vx1 = camX + viewW + 40, vy0 = camY - 40, vy1 = camY + viewH + 40;
    for (let si = 0; si < stat.length; si++) {
      const it = stat[si];
      if (it.x < vx0 - it.mg || it.x > vx1 + it.mg || it.y < vy0 - it.tl || it.y > vy1 + it.mg) continue;
      if (it.type === 'npc') it.marker = v.npcMarkers ? (v.npcMarkers[it.n.id] || null) : null;
      items.push(it);
    }
    (v.dummies || []).forEach(function (d) { if (d.x > vx0 - 160 && d.x < vx1 + 160 && d.y > vy0 - 290 && d.y < vy1 + 180) items.push({ y: d.y, type: 'dummy', d: d }); });
    (v.adventurers || []).forEach(function (a) { if (a.x > vx0 - 200 && a.x < vx1 + 200 && a.y > vy0 - 260 && a.y < vy1 + 160) items.push({ y: a.y, type: 'adv', a: a }); });
    (v.enemies || []).forEach(function (e) { if (e.deadT <= 0 && e.spawnT < 0.3 && e.x > vx0 - 260 && e.x < vx1 + 260 && e.y > vy0 - 330 && e.y < vy1 + 180) items.push({ y: e.y, type: 'enemy', e: e }); });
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
      } else if (it.type === 'decor') {
        drawDecor(it.d, t);
      } else if (it.type === 'monument') {
        drawMonument(it.m, t);
      } else if (it.type === 'npc') {
        drawNPC(it.n, t, it.marker);
      } else if (it.type === 'dummy') {
        drawDummy(it.d, t);
      } else if (it.type === 'adv') {
        drawAdventurer(it.a, t);
        if (it.a.pet && PET_BY_ID[it.a.pet]) {
          const pd = PET_BY_ID[it.a.pet]; const dr = it.a.dir || 1;
          drawPet(pd, it.a.x - 42 * dr, it.a.y + 4, t, dr, { energy: it.a.moving ? 0.75 : 0.25 });
        }
      } else if (it.type === 'enemy') {
        drawMonster(it.e, t);
      } else if (it.type === 'pet') {
        drawPet(it.p.def, it.p.x, it.p.y, t, it.p.dir, it.p);
      } else if (it.type === 'player') {
        const p = v.player;
        // enemy attack telegraphs under player? drawn in effects
        if (p.invulnT > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.55;
        if (p.doge) drawDogeAura(p.x, p.y, t, 1);
        drawChibi(p.node, p.x, p.y, p.dir, t, {
          moving: p.moving, stage: p.stage, attack: p.attackAnim > 0 ? 1 - p.attackAnim / p.attackDur : 0,
          colors: p.hurtT > 0 ? { skin: '#ffb0b0', hair: '#3a2a20' } : null,
        });
        if (p.attackAnim > 0) drawPlayerWeaponTrail(p, t);
        ctx.globalAlpha = 1;
        // v8.4: 부활 무적 실드 돔 — 회전하는 별 반짝임과 황금 보호막
        if (p.invulnT > 0.35) {
          const ga = Math.min(1, (p.invulnT - 0.35) / 0.6);
          ctx.save();
          ctx.globalAlpha = (0.55 + Math.sin(t * 10) * 0.15) * ga;
          ctx.beginPath(); ctx.ellipse(p.x, p.y - 42, 58, 70, 0, 0, Math.PI * 2);
          const gg = ctx.createRadialGradient(p.x, p.y - 42, 10, p.x, p.y - 42, 70);
          gg.addColorStop(0, 'rgba(255,240,160,0.05)'); gg.addColorStop(0.72, 'rgba(255,220,100,0.24)'); gg.addColorStop(1, 'rgba(255,210,74,0)');
          ctx.fillStyle = gg; ctx.fill();
          ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 5; ctx.stroke();
          ctx.globalAlpha = 0.75 * ga; ctx.strokeStyle = '#fff8d0'; ctx.lineWidth = 2.2;
          ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 42; ctx.beginPath(); ctx.ellipse(p.x, p.y - 42, 64, 76, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          for (let k = 0; k < 3; k++) { const a = t * 2.8 + k * 2.09; star4(p.x + Math.cos(a) * 62, p.y - 42 + Math.sin(a) * 48, 6 + (k % 2) * 2, t * 3 + k, '#fff2a8', OUT); }
          ctx.restore();
        }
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
    drawLoot(v.loot || [], t);
    drawOrbs(v.orbs || [], t);
    drawParticles(v.particles || []);

    const p = v.player;
    if (fxLevel > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(p.x, p.y - 30, 190, 120, '#ffecaa', '0:0.16;1:0', 1, false);
      for (let i = 0; i < 4; i++) {
        const dx = ((t * (10 + i * 5) + i * 420) % (viewW + 400)) + camX - 200, dy = camY + viewH * (0.2 + i * 0.18) + Math.sin(t * 0.6 + i) * 30;
        const gr = 130 + i * 26;
        drawGlow(dx, dy, gr, gr * 0.6, '#fff6be', '0:0.085;1:0', 1, false);
      }
      ctx.restore();
    }
    if (p.caracal) drawCaracalOrbit(p.x, p.y, p.dir, t, 1);
    if (p.doge) drawDogeOrbit(p.x, p.y, p.dir, t, 1);
    // v8.3: 세로 모바일에서는 광장 큰 현판 대신 플레이어 위에 컴팩트 DPS 표시
    if (zone.kind === 'safe' && viewW < 640 && v.dummyStats && v.dummyStats.total > 0) {
      const s1 = '누적 ' + fmtHudNum(v.dummyStats.total) + ' · DPS ' + fmtHudNum(v.dummyStats.dps);
      ctx.save(); ctx.font = '900 15px ' + FONT; const tw = ctx.measureText(s1).width + 26;
      rr(p.x - tw / 2, p.y - 178, tw, 28, 14); fillStroke('rgba(20,18,36,0.84)', OUT, 2.6);
      ctx.restore();
      txt(s1, p.x, p.y - 163, 15, '#ffe066', null, 'center');
    }
    txt(p.node.name, p.x, p.y - 122, 15, p.node.color, OUT, 'center', 4.5);
    txt(p.name, p.x, p.y - 102, 19, '#fff', OUT, 'center', 5.5);

    drawPopups(v.popups || []);

    ctx.restore();

    // screen-space overlays
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // ambient + v7 god rays
    drawGodRays(zone, t);
    drawAmbient(SERVER_BY_ID[zone.serverId].flavor, t, zone.kind, zone);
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
    // soft vignette (v8.3: 해상도별 1회 캐시 후 drawImage)
    const vkey = vw + 'x' + vh + '@' + dpr;
    if (!vignetteCv || vignetteKey !== vkey) {
      vignetteCv = document.createElement('canvas');
      vignetteCv.width = Math.max(1, Math.round(vw * dpr)); vignetteCv.height = Math.max(1, Math.round(vh * dpr));
      const vg2 = vignetteCv.getContext('2d'); vg2.scale(dpr, dpr);
      const vg = vg2.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.45, vw / 2, vh / 2, Math.max(vw, vh) * 0.78);
      vg.addColorStop(0, 'rgba(10,10,25,0)'); vg.addColorStop(1, 'rgba(10,10,25,0.3)');
      vg2.fillStyle = vg; vg2.fillRect(0, 0, vw, vh);
      vignetteKey = vkey;
    }
    ctx.drawImage(vignetteCv, 0, 0, vw, vh);
  }

  return {
    setup: setup, resize: resize, render: render, previewJob: previewJob, previewPet: previewPet, previewMonster: previewMonster, setFx: setFx, setQuality: setQuality, get quality() { return quality; }, drawZoneMap: drawZoneMap, drawWorldMap: drawWorldMap, drawCaracalOrbit: drawCaracalOrbit, drawDogeAura: drawDogeAura, drawDogeOrbit: drawDogeOrbit, get caracalReady() { return caracalReady; }, get dogeReady() { return dogeReady; }, get bossReady() { return bossReady; },
    get scale() { return scale; }, get viewW() { return viewW; }, get viewH() { return viewH; },
    worldToScreen: function (x, y) { return { x: (x - camX) * scale, y: (y - camY) * scale }; },
    screenToWorld: function (x, y) { return { x: x / scale + camX, y: y / scale + camY }; },
    get vw() { return vw; }, get vh() { return vh; },
  };
})();
