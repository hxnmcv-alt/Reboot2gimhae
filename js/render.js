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

  function setup(cv) {
    canvas = cv;
    ctx = cv.getContext('2d');
    resize();
  }

  function resize() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    vw = Math.max(320, Math.round(r.width || window.innerWidth));
    vh = Math.max(320, Math.round(r.height || window.innerHeight));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    computeScale();
  }

  function computeScale() {
    const aspect = vw / vh;
    if (aspect >= 1.05) scale = Math.max(0.5, Math.min(vh / 760, vw / 1190));
    else scale = Math.max(0.5, Math.min(vw / 560, vh / 900));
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
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* --------------------------------------------------- preview (menus) */
  function previewJob(cv, jobId, t) {
    const c = cv.getContext('2d');
    const oldCtx = ctx, oldCanvas = canvas;
    const w = cv.width, h = cv.height;
    ctx = c; canvas = cv;
    c.clearRect(0, 0, w, h);
    const node = JOBS[jobId];
    if (!node) { ctx = oldCtx; canvas = oldCanvas; return; }
    c.save();
    c.translate(w / 2, h * 0.97);
    const s = Math.min(w / 118, h / 150);
    c.scale(s, s);
    drawChibi(node, 0, 0, 1, t || 0, { idle: true, preview: true });
    c.restore();
    ctx = oldCtx; canvas = oldCanvas;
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

    // shadow
    ctx.beginPath(); ctx.ellipse(0, 2, 22, 8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,10,0.3)'; ctx.fill();

    // cape for advanced stages
    if (stage >= 2) {
      const capeC = stage >= 3 ? '#fff4c2' : node.color;
      ctx.save();
      ctx.translate(-flip * 4, -44 - bob);
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.quadraticCurveTo(-flip * 24, 10, -flip * 14 + Math.sin(t * 6) * 3, 34);
      ctx.quadraticCurveTo(0, 26, 14, 34);
      ctx.quadraticCurveTo(flip * 20, 12, 12, -6);
      ctx.closePath();
      fillStroke(shade(capeC, -0.05), OUT, 3);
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
    // ---- torso
    rr(-16, -44, 32, 32, 10); fillStroke(outfit, OUT, 3.5);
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
    // crown for stage 3
    if (stage >= 3 || o.crown) {
      poly([[hx - 13, hy - 18], [hx - 15, hy - 31], [hx - 6, hy - 24], [hx, hy - 34], [hx + 6, hy - 24], [hx + 15, hy - 31], [hx + 13, hy - 18]], '#ffd24a', OUT, 2.5);
      circ(hx, hy - 24, 2.6, '#ff3b5c', OUT, 1.5);
    } else if (stage >= 1) {
      // headband / circlet
      rr(hx - 20, hy - 14, 40, 5, 2.5); fillStroke(stage >= 2 ? '#ffd24a' : '#fff2b0', OUT, 2);
    }
    // eyes
    const eyeY = hy + 3;
    ctx.beginPath(); ctx.ellipse(hx - 7 + flip * 1.5, eyeY, 3.6, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#2a1a2e'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx + 8 + flip * 1.5, eyeY, 3.6, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#2a1a2e'; ctx.fill();
    circ(hx - 8 + flip * 1.5, eyeY - 2, 1.5, '#fff'); circ(hx + 7 + flip * 1.5, eyeY - 2, 1.5, '#fff');
    // blush
    ctx.globalAlpha = 0.55;
    circ(hx - 13, hy + 9, 3.4, '#ff9aa8'); circ(hx + 14, hy + 9, 3.4, '#ff9aa8');
    ctx.globalAlpha = 1;
    // mouth
    ctx.beginPath(); ctx.arc(hx + flip * 1.5, hy + 10, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = '#8a3a3a'; ctx.lineWidth = 2; ctx.stroke();

    // ---- front arm + weapon
    drawWeapon(weapon, flip, t, stage, o);

    ctx.restore(); // -bob
    ctx.restore(); // translate/scale
  }

  function drawWeapon(weapon, flip, t, stage, o) {
    if (!weapon) return;
    const kind = weapon.kind, col = weapon.color || '#ffd24a';
    const ax = flip * 17, ay = -36;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(flip, 1);
    const swing = o.attack ? o.attack : 0; // 0..1 progress of swing
    if (swing > 0) ctx.rotate(-0.9 + swing * 1.9);
    const glow = stage >= 1;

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
      // blade
      poly([[0, -6], [bw, -10], [bw, -len + 6], [bw / 2, -len - 6], [0, -len + 6]].map(function (p) { return [p[0] - bw / 2, p[1]]; }), kind === 'sword' ? '#e8f1ff' : col, OUT, 3);
      poly([[2, -10], [bw - 3, -12], [bw - 3, -len + 8], [bw / 2, -len - 1]].map(function (p) { return [p[0] - bw / 2, p[1]]; }), 'rgba(255,255,255,0.55)', null);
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
      ell(0, 0, 15, 18, shade(col, 0.05), OUT, 3.5);
      ell(0, 0, 9, 11, shade(col, 0.35), OUT, 2.5);
      star4(0, 0, 5, 0, '#fff6d0', OUT);
      ctx.restore();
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

  /* ----------------------------------------------------------- ground */
  function buildZoneCache(zone) {
    const rnd = seededRand(zone.w + zone.h + zone.serverId * 31 + (zone.key === 'safe' ? 0 : zone.key === 'normal' ? 3 : zone.key === 'elite' ? 5 : 9));
    const patches = [];
    for (let i = 0; i < 46; i++) patches.push({ x: rnd() * zone.w, y: rnd() * zone.h, r: 70 + rnd() * 130, dark: rnd() > 0.5 });
    return { patches: patches };
  }

  function drawGround(zone) {
    const th = zone.theme;
    const key = zone.serverId + ':' + zone.key;
    if (zoneCacheKey !== key) { zoneCache = buildZoneCache(zone); zoneCacheKey = key; }
    // base
    ctx.fillStyle = th.ground;
    ctx.fillRect(-200, -200, zone.w + 400, zone.h + 400);
    // organic patches
    zoneCache.patches.forEach(function (p) {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.68, 0, 0, Math.PI * 2);
      ctx.fillStyle = p.dark ? th.groundAlt : shade(th.ground, 0.07); ctx.fill();
    });
    // subtle checker tiles
    const T = 96;
    ctx.save();
    ctx.globalAlpha = 0.09;
    for (let ty = 0; ty < zone.h / T; ty++) {
      for (let tx = (ty % 2); tx < zone.w / T; tx += 2) {
        ctx.fillStyle = '#000';
        ctx.fillRect(tx * T, ty * T, T, T);
      }
    }
    ctx.restore();

    // dirt path for hunting maps: from portal up to center
    if (zone.key !== 'safe' && zone.kind !== 'boss') {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = th.path;
      ctx.beginPath(); ctx.ellipse(900, 1010, 150, 200, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(900, 620, 210, 250, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // boss arena floor
    if (zone.kind === 'boss') {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(900, 620, 560, 430, 0, 0, Math.PI * 2);
      ctx.fillStyle = th.groundAlt; ctx.fill();
      ctx.strokeStyle = th.border; ctx.lineWidth = 12; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(900, 620, 420, 320, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,210,90,0.35)'; ctx.lineWidth = 6; ctx.setLineDash([20, 16]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(900, 620, 250, 190, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,210,90,0.25)'; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
    }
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
    // trunk
    rr(-13, -58, 26, 60, 8); fillStroke('#8a5a34', OUT, 4);
    rr(-6, -46, 12, 30, 5); fillStroke('#a06c40', null);
    // canopy (layered)
    const leaves = ['#2f7d3a', '#3c9a45', '#52b755', '#7ad066'];
    const blobs = [[0, -108, 50], [-36, -84, 38], [36, -84, 38], [-20, -124, 34], [22, -126, 34], [0, -70, 34]];
    blobs.forEach(function (b, i) { circ(b[0] + sway * (i / 3), b[1], b[2], leaves[Math.min(i, 1)], OUT, 4.5); });
    blobs.forEach(function (b, i) { circ(b[0] - 2 + sway * (i / 3), b[1] - 3, b[2] * 0.82, i >= 4 ? leaves[3] : leaves[2], null); });
    circ(-14 + sway, -120, 16, 'rgba(255,255,255,0.18)');
    // fruit / highlights
    circ(-24, -96, 5, '#ff6b6b', OUT, 2); circ(26, -104, 5, '#ffd24a', OUT, 2); circ(8, -76, 4.5, '#ff6b6b', OUT, 2);
    ctx.restore();
  }

  function drawRock(o) {
    const sc = o.scale || 1;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 2, 34, 12, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.25)'; ctx.fill();
    poly([[-30, 0], [-24, -26], [-4, -36], [20, -28], [32, -4], [20, 6], [-18, 6]], '#a7adb8', OUT, 4);
    poly([[-18, -24], [-4, -32], [8, -26], [-6, -16]], '#c9ced8', null);
    ctx.restore();
  }
  function drawBush(o, t) {
    const sc = o.scale || 1;
    const sway = Math.sin(t * 1.4 + o.x) * 1.2;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.ellipse(0, 2, 34, 12, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.25)'; ctx.fill();
    circ(-18, -14, 20, '#3f9a48', OUT, 4); circ(18, -14, 20, '#3f9a48', OUT, 4); circ(sway, -28, 24, '#58b957', OUT, 4);
    circ(-6 + sway, -34, 10, '#7ad066');
    circ(-20, -20, 4, '#ff8fb3', OUT, 1.8); circ(14, -22, 4, '#ffe066', OUT, 1.8);
    ctx.restore();
  }
  function drawPillar(o, t) {
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.beginPath(); ctx.ellipse(0, 4, 44, 15, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,15,25,0.3)'; ctx.fill();
    rr(-28, -120, 56, 124, 8); fillStroke('#8f8a9e', OUT, 4.5);
    rr(-34, -16, 68, 20, 6); fillStroke('#a7a2b8', OUT, 4);
    rr(-36, -136, 72, 22, 8); fillStroke('#b8b3c8', OUT, 4);
    // rune glow
    ctx.save();
    ctx.globalAlpha = 0.6 + Math.sin(t * 3 + o.x) * 0.3;
    ctx.fillStyle = '#ff8a3c';
    poly([[0, -104], [12, -86], [0, -66], [-12, -86]], '#ffb347', null);
    ctx.restore();
    ctx.restore();
  }

  /* ------------------------------------------------------------ portals */
  function drawPortal(p, t, active) {
    ctx.save(); ctx.translate(p.x, p.y);
    const pulse = 1 + Math.sin(t * 3) * 0.06;
    // shadow pad
    ctx.beginPath(); ctx.ellipse(0, 0, 52, 24, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,15,35,0.35)'; ctx.fill();
    // glow
    const g = ctx.createRadialGradient(0, -20, 4, 0, -20, 80 * pulse);
    g.addColorStop(0, rgbaOf(p.color, 0.75)); g.addColorStop(0.55, rgbaOf(p.color, 0.32)); g.addColorStop(1, rgbaOf(p.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, -26, 64 * pulse, 86 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    // swirl
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(0, -26);
      ctx.rotate(t * (1.3 + i * 0.35) * (i % 2 ? -1 : 1));
      ctx.beginPath(); ctx.ellipse(0, 0, 34 - i * 8, 48 - i * 10, 0.5, 0, Math.PI * 1.35);
      ctx.strokeStyle = i === 0 ? '#ffffff' : shade(p.color, 0.45); ctx.lineWidth = 6 - i; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    }
    circ(0, -26, 15, shade(p.color, 0.55), OUT, 3);
    circ(0, -26, 8, '#ffffff');
    // label
    const ly = p.labelBelow ? 34 : -148;
    rr(-70, ly, 140, 40, 12); fillStroke('rgba(25,22,40,0.82)', OUT, 3);
    txt(p.label, 0, ly + 15, 20, '#fff', null);
    txt(p.sub, 0, ly + 31, 13, p.color, null);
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
    // shadow
    ctx.beginPath(); ctx.ellipse(0, 4, 30, 10, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.28)'; ctx.fill();

    if (n.kind === 'shop') {
      // stall: awning & counter
      const col = n.stall;
      // poles
      rr(-70, -128, 8, 120, 3); fillStroke('#8a5a34', OUT, 3);
      rr(62, -128, 8, 120, 3); fillStroke('#8a5a34', OUT, 3);
      // counter
      rr(-76, -42, 152, 48, 10); fillStroke('#b07a45', OUT, 4);
      rr(-76, -42, 152, 14, 6); fillStroke('#d39a5e', OUT, 3);
      // awning stripes
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        const x0 = -84 + i * 24;
        rr(x0, -170, 24, 40, 6);
        fillStroke(i % 2 ? '#fff7ea' : col, OUT, 3);
      }
      // scallops
      for (let i = 0; i < 7; i++) {
        const x0 = -84 + i * 24 + 12;
        ctx.beginPath(); ctx.arc(x0, -130, 12, 0, Math.PI);
        fillStroke(i % 2 ? '#fff7ea' : col, OUT, 3);
      }
      // goods on counter
      if (n.id === 'acc') { circ(-38, -50, 11, '#ffcf3f', OUT, 3); circ(-38, -50, 5, '#fff3a0'); circ(-10, -46, 8, '#4fd68a', OUT, 3); circ(18, -50, 10, '#b06bff', OUT, 3); circ(18, -50, 4, '#fff'); }
      else if (n.id === 'pot') { potBottle(-44, -52, '#ff5c6c', 1.0); potBottle(-14, -52, '#3f9bff', 0.9); potBottle(16, -52, '#46d5ff', 0.95); potBottle(42, -52, '#ff9a3d', 0.8); }
      else if (n.id === 'pet') { eggShape(-40, -52, 1.0, '#8fd0ff'); eggShape(-8, -52, 0.9, '#c9a2ff'); eggShape(26, -52, 1.05, '#ffd36b'); }
    } else if (n.kind === 'quest') {
      // banner pole
      rr(60, -170, 7, 170, 3); fillStroke('#8a5a34', OUT, 3);
      poly([[67, -168], [128, -156], [67, -132]], n.color, OUT, 3.5);
      star4(86, -151, 8, 0, '#fff', OUT);
    } else if (n.kind === 'guide') {
      // little wooden sign
      rr(-40, -84, 80, 30, 6); fillStroke('#d39a5e', OUT, 3);
      txt('길잡이', 0, -69, 17, '#5a3a1a', null);
      rr(-4, -54, 8, 54, 3); fillStroke('#8a5a34', OUT, 3);
    }

    // NPC chibi (standing behind counter / in front)
    const cy = n.kind === 'shop' ? -124 : -8;
    ctx.save();
    ctx.translate(0, cy - bob);
    // simple npc body
    rr(-22, -52, 44, 56, 14); fillStroke(n.robe, OUT, 4);
    rr(-24, -26, 48, 8, 3); fillStroke(shade(n.robe, -0.3), OUT, 2.5);
    circ(0, -76, 26, '#ffe2c4', OUT, 4);
    // hair
    ctx.beginPath(); ctx.arc(0, -76, 26, Math.PI * 1.0, Math.PI * 2.0); ctx.lineTo(22, -74);
    ctx.quadraticCurveTo(8, -86, 0, -80); ctx.quadraticCurveTo(-10, -86, -22, -74); ctx.closePath();
    fillStroke(n.hair, OUT, 3.5);
    // bun for some
    if (n.id === 'guide') circ(0, -104, 10, n.hair, OUT, 3);
    // eyes & smile
    ctx.beginPath(); ctx.ellipse(-9, -76, 4, 5.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#2a1a2e'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -76, 4, 5.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#2a1a2e'; ctx.fill();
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
    ctx.beginPath(); ctx.ellipse(0, 4, 40, 13, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(15,25,10,0.3)'; ctx.fill();
    // post
    rr(-7, -58, 14, 62, 4); fillStroke('#8a5a34', OUT, 4);
    // base
    rr(-30, -8, 60, 12, 6); fillStroke('#a06c40', OUT, 3.5);
    // crossbar arms
    rr(-62, -88, 124, 13, 6); fillStroke('#c98b4f', OUT, 4);
    // straw hands
    poly([[-80, -92], [-62, -92], [-68, -76]], '#ffe066', OUT, 3);
    poly([[80, -92], [62, -92], [68, -76]], '#ffe066', OUT, 3);
    // body box
    rr(-30, -112, 60, 62, 8); fillStroke('#a63a4e', OUT, 4.5);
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

    // elite / boss aura
    if (def.tier !== 'normal' && m.deadT <= 0) {
      const ac = def.tier === 'boss' ? 'rgba(255,60,90,0.5)' : 'rgba(255,170,60,0.45)';
      const g = ctx.createRadialGradient(0, -20, 6, 0, -20, 78 * sc);
      g.addColorStop(0, ac); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, -18, 74 * sc, 44 * sc, 0, 0, Math.PI * 2); ctx.fill();
    }
    shadow(0, 4, 34 * sc, 11 * sc);
    ctx.scale(sc * (m.facing < 0 ? -1 : 1), sc);

    const kind = def.kind;
    const body = def.body, accent = def.accent;

    if (kind === 'mole') {
      ell(0, -22 + bob, 34, 28, body, OUT, 4);
      ell(0, -14 + bob, 22, 16, shade(body, 0.2), null);
      // dirt mound
      ell(0, 0, 36, 9, '#6b4a2a', OUT, 3);
      // nose & eyes
      circ(26, -24 + bob, 8, accent, OUT, 3);
      circ(14, -34 + bob, 4, '#2a1a10'); circ(-6, -34 + bob, 4, '#2a1a10');
      circ(15, -36 + bob, 1.5, '#fff');
      // claws
      poly([[8, 0], [22, -4], [26, 4]], '#ffe8c8', OUT, 2.5);
      poly([[-10, 0], [4, -4], [10, 4]], '#ffe8c8', OUT, 2.5);
      // tail
      ell(-34, -16, 10, 5, body, OUT, 3);
    } else if (kind === 'boar') {
      ell(0, -26 + bob, 42, 30, body, OUT, 4);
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
      ell(0, -20 + bob, 40, 26, body, OUT, 4);
      ell(0, -12 + bob, 26, 13, accent, null);
      circ(-20, -44 + bob, 12, body, OUT, 3.5); circ(20, -44 + bob, 12, body, OUT, 3.5);
      circ(-20, -45 + bob, 6, '#fff', OUT, 2.5); circ(20, -45 + bob, 6, '#fff', OUT, 2.5);
      circ(-19, -45 + bob, 3, '#1f3a12'); circ(21, -45 + bob, 3, '#1f3a12');
      ctx.beginPath(); ctx.arc(0, -24 + bob, 16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; ctx.stroke();
      // spots
      circ(-16, -22 + bob, 4, shade(body, -0.25)); circ(14, -18 + bob, 5, shade(body, -0.25)); circ(-30, -18 + bob, 3, shade(body, -0.25));
      ell(-30, -2, 14, 6, shade(body, -0.15), OUT, 3); ell(30, -2, 14, 6, shade(body, -0.15), OUT, 3);
    } else if (kind === 'cat') {
      ell(0, -22 + bob, 28, 22, body, OUT, 4);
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
      ell(0, -52 + bob, 40, 38, body, OUT, 4.5);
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
      // floating cloak
      const fy = -46 + Math.sin(t * 2.5) * 5;
      ctx.beginPath();
      ctx.moveTo(-44, fy + 30);
      ctx.quadraticCurveTo(-56, fy - 30, -30, fy - 50);
      ctx.quadraticCurveTo(0, fy - 76, 30, fy - 50);
      ctx.quadraticCurveTo(56, fy - 30, 44, fy + 30);
      ctx.quadraticCurveTo(26, fy + 16, 12, fy + 32);
      ctx.quadraticCurveTo(0, fy + 16, -12, fy + 32);
      ctx.quadraticCurveTo(-26, fy + 16, -44, fy + 30);
      ctx.closePath();
      fillStroke(body, OUT, 5);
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
    } else {
      // fallback blob
      ell(0, -26 + bob, 32, 28, body, OUT, 4);
      circ(-10, -32, 4, '#fff'); circ(10, -32, 4, '#fff');
    }

    // hit flash overlay
    if (m.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.75, m.hitFlash * 3);
      ctx.beginPath(); ctx.ellipse(0, -44 * sc / sc, 52, 60, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (m.deadT > 0 || m.spawnT > 0.2) return;

    // ---- name + hp bar
    const top = m.y - 92 * def.scale - (def.tier === 'boss' ? 70 : def.tier === 'elite' ? 22 : 12);
    const label = 'Lv.' + m.level + ' ' + def.name;
    const size = def.tier === 'boss' ? 26 : def.tier === 'elite' ? 21 : 18;
    txt(label, m.x, top, size, def.tier === 'boss' ? '#ffd0d8' : '#fff', OUT, 'center', 6);
    if (def.tier !== 'normal') {
      const bw = def.tier === 'boss' ? 190 : 110;
      const badge = def.tier === 'boss' ? 'BOSS' : 'ELITE';
      const bc = def.tier === 'boss' ? '#ff3b5c' : '#ff9a2a';
      rr(m.x - bw / 2, top - 20, bw, 8, 4); fillStroke('rgba(20,15,30,0.85)', OUT, 2);
      const p = clamp(m.hp / m.maxHp, 0, 1);
      rr(m.x - bw / 2 + 1.5, top - 18.5, (bw - 3) * p, 5, 2.5); fillStroke(bc, null);
      rr(m.x - bw / 2 - 2, top + (def.tier === 'boss' ? 16 : 10), 58, 20, 10); fillStroke(bc, OUT, 2.5);
      txt(badge, m.x - bw / 2 + 27, top + (def.tier === 'boss' ? 26.5 : 20.5), 13, '#fff', null);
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
  function drawAdventurer(a, t) {
    const node = JOBS[a.job] || JOBS.sword;
    const variant = { color: a.color || node.color, aura: null, weapon: node.weapon, stage: 0 };
    drawChibi(variant, a.x, a.y, a.dir || 1, t + (a.name.charCodeAt(0) % 10), { moving: a.moving, noAura: true, colors: { hair: a.hair || '#4a3324' } });
    // label
    txt('Lv.' + a.lv + ' ' + a.name, a.x, a.y - 104, 17, '#fff', OUT, 'center', 5);
    txt(node.name, a.x, a.y - 88, 13, a.color || '#ffd24a', OUT, 'center', 3.5);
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
    // sparkles for high tiers
    const nSp = tier.rank >= 3 ? 4 : tier.rank === 2 ? 2 : 0;
    for (let i = 0; i < nSp; i++) {
      const a = t * 2 + i * 1.6;
      star4(Math.cos(a) * 30, -24 + Math.sin(a * 1.3) * 12, 4.5, t * 3 + i, tier.color, OUT);
    }
    ctx.beginPath(); ctx.ellipse(0, 2, 26 * sc, 8 * sc, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,10,0.28)'; ctx.fill();
    ctx.translate(0, bob);
    ctx.scale(sc * (dir < 0 ? -1 : 1), sc);

    const body = petDef.body, belly = petDef.belly, accent = petDef.accent, eye = petDef.eye || '#fff';
    const kind = petDef.kind;

    if (kind === 'beast' || (kind === 'mythic' && petDef.id === 'haetae')) {
      // quadruped: body, legs, head, ears, tail
      rr(-26, -10, 12, 18, 5); fillStroke(shade(body, -0.15), OUT, 3.5);
      rr(14, -10, 12, 18, 5); fillStroke(shade(body, -0.15), OUT, 3.5);
      rr(-10, -8, 12, 16, 5); fillStroke(shade(body, -0.3), OUT, 3.5);
      rr(2, -8, 12, 16, 5); fillStroke(shade(body, -0.3), OUT, 3.5);
      ell(-2, -30, 32, 24, body, OUT, 4);
      ell(-2, -22, 18, 13, belly, null);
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
      if (petDef.crescent) ell(24, -32, 12, 9, belly, null);
      if (petDef.crescent) { ctx.save(); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(24, -33, 8, 0.2 * Math.PI, 1.35 * Math.PI); ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); }
      // muzzle
      ell(36, -38, 11, 8, belly, OUT, 2.8);
      circ(42, -40, 3.4, accent, OUT, 1.5);
      // eyes
      circ(22, -50, 4.4, eye, OUT, 2); circ(36, -50, 4.4, eye, OUT, 2);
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
      circ(22, -32, 4.4, eye, OUT, 2); circ(23, -33, 1.5, '#fff');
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
      ell(0, -32, 22, 20, body, OUT, 4);
      ell(4, -26, 12, 11, belly, null);
      // head
      circ(22, -46, 15, body, OUT, 4);
      poly([[28, -46], [48, -40], [30, -36]], '#ffd24a', OUT, 3);
      if (petDef.crest) { for (let i = 0; i < 3; i++) poly([[10 + i * 6, -58], [16 + i * 6, -76], [22 + i * 6, -58]], accent, OUT, 2.8); }
      circ(26, -49, 3.6, eye, OUT, 1.5); circ(27, -50, 1.3, '#fff');
      // feet
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-10, -4); ctx.moveTo(8, -14); ctx.lineTo(12, -4); ctx.stroke();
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
      ell(0, -30, 32, 24, body, OUT, 4);
      ell(0, -22, 20, 12, belly, null);
      // back spikes
      if (petDef.teethed) for (let i = 0; i < 3; i++) poly([[-22 + i * 12, -46], [-16 + i * 12, -60], [-10 + i * 12, -44]], shade(body, 0.2), OUT, 2.8);
      // neck & head
      if (longNeck) {
        rr(14, -76, 14, 54, 7); fillStroke(body, OUT, 4);
        ell(34, -82, 20, 15, body, OUT, 4);
        circ(42, -86, 3.6, eye, OUT, 1.5);
        ell(26, -78, 10, 7, belly, null);
      } else {
        ell(30, -48, 22, 19, body, OUT, 4);
        // snout
        ell(46, -42, 15, 12, shade(body, 0.08), OUT, 3.5);
        if (petDef.teethed) for (let i = 0; i < 4; i++) poly([[38 + i * 6, -34], [41 + i * 6, -27], [44 + i * 6, -34]], '#fffbe8', OUT, 1.6);
        circ(38, -54, 4.6, eye, OUT, 2); circ(39, -55, 1.6, '#fff');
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
        ctx.globalAlpha = (1 - p) * 0.95;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(e.x, e.y, r * (0.68 + p * 0.32), a0, a1);
        ctx.strokeStyle = rgbaOf(e.color, 0.45); ctx.lineWidth = 34 * (1 - p * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(e.x, e.y, r * (0.68 + p * 0.32), a0, a1);
        ctx.strokeStyle = e.color; ctx.lineWidth = 17 * (1 - p * 0.4); ctx.stroke();
        ctx.beginPath(); ctx.arc(e.x, e.y, r * (0.68 + p * 0.32), a0 + (a1 - a0) * 0.2, a1);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6 * (1 - p * 0.3); ctx.stroke();
      } else if (e.kind === 'spin') {
        const r = (e.radius || 150) * (0.55 + p * 0.55);
        ctx.globalAlpha = (1 - p) * 0.95;
        for (let k = 0; k < 3; k++) {
          const a = e.dir + p * 4.4 + (k * Math.PI * 2) / 3;
          ctx.beginPath(); ctx.arc(e.x, e.y, r, a, a + 1.1);
          ctx.strokeStyle = k === 0 ? '#fff' : e.color; ctx.lineWidth = 14 * (1 - p * 0.5); ctx.lineCap = 'round'; ctx.stroke();
        }
        ctx.globalAlpha = (1 - p) * 0.5;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, r, r * 0.62, 0, 0, Math.PI * 2); ctx.strokeStyle = e.color; ctx.lineWidth = 7; ctx.stroke();
      } else if (e.kind === 'uppercut') {
        const r = (e.radius || 130);
        ctx.globalAlpha = (1 - p) * 0.95;
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir - Math.PI / 2);
        ctx.beginPath(); ctx.ellipse(0, -r * (0.35 + p * 0.65), r * 0.62, r * 1.0, 0, 0, Math.PI * 2);
        ctx.strokeStyle = e.color; ctx.lineWidth = 20 * (1 - p * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -r * (0.35 + p * 0.65), r * 0.4, r * 0.74, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * (1 - p * 0.5); ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'wave') {
        // travelling crescent
        const dist = (e.range || 300) * (0.15 + p * 0.85);
        const wx = e.x + Math.cos(e.dir) * dist, wy = e.y + Math.sin(e.dir) * dist;
        ctx.globalAlpha = (1 - p * 0.7) * 0.95;
        ctx.save(); ctx.translate(wx, wy); ctx.rotate(e.dir);
        ctx.beginPath(); ctx.ellipse(0, 0, 26 + p * 10, 70 + p * 22, 0, -1.2, 1.2);
        ctx.strokeStyle = rgbaOf(e.color, 0.5); ctx.lineWidth = 30; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, 26 + p * 10, 70 + p * 22, 0, -1.2, 1.2);
        ctx.strokeStyle = e.color; ctx.lineWidth = 15; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, 20 + p * 10, 62 + p * 22, 0, -0.9, 0.9);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'beam') {
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.dir);
        const len = e.length || 500, wid = (e.width || 80);
        const grow = Math.min(1, p / 0.15);
        const fade = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        ctx.globalAlpha = fade;
        const g = ctx.createLinearGradient(0, 0, len * grow, 0);
        g.addColorStop(0, rgbaOf(e.color, 0.95)); g.addColorStop(0.7, rgbaOf(e.color, 0.75)); g.addColorStop(1, rgbaOf(e.color, 0));
        ctx.fillStyle = rgbaOf(e.color, 0.35);
        rr(0, -wid * 0.7, len * grow, wid * 1.4, wid * 0.7); ctx.fill();
        ctx.fillStyle = g;
        rr(0, -wid * 0.42, len * grow, wid * 0.84, wid * 0.42); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        rr(0, -wid * 0.16, len * grow * 0.96, wid * 0.32, wid * 0.16); ctx.fill();
        // leading ring
        ctx.beginPath(); ctx.ellipse(len * grow - 8, 0, 20, wid * 0.62, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke();
        for (let k = 0; k < 5; k++) {
          const lx = (k + 0.5) / 5 * len * grow;
          star4(lx, (k % 2 ? 1 : -1) * wid * 0.42, 12 + (k % 3) * 4, t * 6 + k, '#fff', null);
        }
        ctx.restore();
      } else if (e.kind === 'nova') {
        const R0 = e.radius || 200;
        for (let k = 0; k < 2; k++) {
          const rr2 = R0 * (0.25 + p * 0.85) * (1 - k * 0.22);
          ctx.globalAlpha = (1 - p) * (k === 0 ? 0.9 : 0.55);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, rr2, rr2 * 0.68, 0, 0, Math.PI * 2);
          ctx.strokeStyle = k === 0 ? e.color : '#fff'; ctx.lineWidth = (26 - k * 12) * (1 - p * 0.5); ctx.stroke();
        }
        ctx.globalAlpha = (1 - p) * 0.22;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, R0 * (0.25 + p * 0.85), R0 * 0.68 * (0.25 + p * 0.85), 0, 0, Math.PI * 2);
        ctx.fillStyle = e.color; ctx.fill();
        // rising rays
        ctx.globalAlpha = (1 - p) * 0.8;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + 0.3;
          const rx = e.x + Math.cos(a) * R0 * 0.8 * p, ry = e.y + Math.sin(a) * R0 * 0.55 * p;
          star4(rx, ry - p * 60, 12 * (1 - p) + 4, t * 4 + k, e.color, null);
        }
      } else if (e.kind === 'aoe') {
        const x = e.tx, y = e.ty, R0 = e.radius || 150;
        if (p < 0.35) {
          // telegraph
          ctx.globalAlpha = 0.55;
          ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * 0.68, 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.25); ctx.fill();
          ctx.strokeStyle = e.color; ctx.lineWidth = 5; ctx.stroke();
        } else {
          const q = (p - 0.35) / 0.65;
          ctx.globalAlpha = (1 - q) * 0.95;
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (0.6 + q * 0.5), R0 * 0.68 * (0.6 + q * 0.5), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.45); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * (1 - q * 0.5); ctx.stroke();
          // burst rays
          for (let k = 0; k < 7; k++) {
            const a = k * 0.9 + e.seed;
            const r1 = R0 * (0.3 + q * 0.8);
            ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r1 * 0.4, y + Math.sin(a) * r1 * 0.3);
            ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.68);
            ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 8 * (1 - q); ctx.lineCap = 'round'; ctx.stroke();
          }
        }
      } else if (e.kind === 'chain') {
        ctx.globalAlpha = (1 - p) * 0.95;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          for (let k = 0; k < e.points.length - 1; k++) {
            const a = e.points[k], b = e.points[k + 1];
            ctx.moveTo(a.x, a.y - 26);
            const seg = 4;
            for (let s = 1; s <= seg; s++) {
              const tt = s / seg;
              const jx = (s < seg) ? Math.sin(k * 7 + s * 13 + t * 30) * 14 : 0;
              const jy = (s < seg) ? Math.cos(k * 5 + s * 11 + t * 30) * 12 : 0;
              ctx.lineTo(lerp(a.x, b.x, tt) + jx, lerp(a.y - 26, b.y - 26, tt) + jy);
            }
          }
          ctx.strokeStyle = pass === 0 ? rgbaOf(e.color, 0.5) : '#fff';
          ctx.lineWidth = pass === 0 ? 20 * (1 - p * 0.5) : 6; ctx.stroke();
        }
      } else if (e.kind === 'meteor') {
        const x = e.tx, y = e.ty, R0 = e.radius || 120;
        if (p < 0.45) {
          ctx.globalAlpha = 0.6;
          ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * 0.68, 0, 0, Math.PI * 2);
          ctx.strokeStyle = e.color; ctx.lineWidth = 5; ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (p / 0.45), R0 * 0.68 * (p / 0.45), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.25); ctx.fill();
          // falling meteor
          const q = p / 0.45;
          const mx = x - (1 - q) * 140, my = y - (1 - q) * 460;
          ctx.globalAlpha = 0.9;
          const g = ctx.createLinearGradient(mx, my, mx + 70, my + 110);
          g.addColorStop(0, rgbaOf(e.color, 0)); g.addColorStop(1, e.color);
          ctx.strokeStyle = g; ctx.lineWidth = 26; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(mx - 60, my - 90); ctx.lineTo(mx, my); ctx.stroke();
          circ(mx, my, 22, e.color, OUT, 4); circ(mx - 6, my - 6, 8, '#fff');
        } else {
          const q = (p - 0.45) / 0.55;
          ctx.globalAlpha = (1 - q) * 0.95;
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (0.5 + q * 0.6), R0 * 0.68 * (0.5 + q * 0.6), 0, 0, Math.PI * 2);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 14 * (1 - q * 0.6); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x, y, R0 * (0.3 + q * 0.4), R0 * 0.68 * (0.3 + q * 0.4), 0, 0, Math.PI * 2);
          ctx.fillStyle = rgbaOf(e.color, 0.4 * (1 - q)); ctx.fill();
          for (let k = 0; k < 6; k++) {
            const a = k * 1.05 + e.seed;
            star4(x + Math.cos(a) * R0 * q, y - 20 + Math.sin(a) * R0 * 0.5 * q, 10 * (1 - q), t * 5 + k, e.color, OUT);
          }
        }
      } else if (e.kind === 'dash') {
        ctx.globalAlpha = (1 - p) * 0.8;
        ctx.strokeStyle = e.color; ctx.lineWidth = 22 * (1 - p); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(e.x1, e.y1 - 30); ctx.lineTo(lerp(e.x1, e.x2, p + 0.25), lerp(e.y1, e.y2, p + 0.25) - 30); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * (1 - p);
        ctx.beginPath(); ctx.moveTo(e.x1, e.y1 - 30); ctx.lineTo(lerp(e.x1, e.x2, p + 0.25), lerp(e.y1, e.y2, p + 0.25) - 30); ctx.stroke();
      } else if (e.kind === 'spark') {
        ctx.globalAlpha = 1 - p;
        for (let k = 0; k < 5; k++) {
          const a = e.seed + (k / 5) * Math.PI * 2;
          const r1 = 6 + p * (e.radius || 38);
          ctx.strokeStyle = k % 2 ? '#fff' : e.color; ctx.lineWidth = 5 * (1 - p); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r1 * 0.5, e.y + Math.sin(a) * r1 * 0.5); ctx.lineTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1); ctx.stroke();
        }
      } else if (e.kind === 'levelup') {
        const q = p;
        ctx.globalAlpha = (1 - q) * 0.95;
        for (let k = 0; k < 3; k++) {
          const rx = e.x + (k - 1) * 34;
          const g = ctx.createLinearGradient(rx, e.y - 200 * q, rx, e.y);
          g.addColorStop(0, 'rgba(255,240,150,0)'); g.addColorStop(1, 'rgba(255,240,150,0.85)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.ellipse(rx, e.y - 110 * q, 20 * (1 - q * 0.4), 130 * q + 20, 0, 0, Math.PI * 2); ctx.fill();
        }
        for (let k = 0; k < 8; k++) {
          const a = k * 0.8 + t * 2;
          star4(e.x + Math.cos(a) * (40 + q * 100), e.y - 30 - q * 150 + Math.sin(a * 1.5) * 20, 12 * (1 - q) + 3, t * 4 + k, '#ffe066', OUT);
        }
      } else if (e.kind === 'portalRing') {
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 20 + p * 90, 12 + p * 44, 0, 0, Math.PI * 2);
        ctx.strokeStyle = e.color; ctx.lineWidth = 14 * (1 - p); ctx.stroke();
      } else if (e.kind === 'telegraphCircle') {
        // enemy attack warning: filled circle with shrinking inner + crosshair
        const k = clamp(e.t / e.dur, 0, 1);
        ctx.globalAlpha = 0.42 + Math.sin(t * 16) * 0.1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fillStyle = e.color || '#ff3b3b'; ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.strokeStyle = e.color || '#ff3b3b'; ctx.lineWidth = 7; ctx.stroke();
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
        ctx.restore();
      } else if (e.kind === 'enemySlash') {
        ctx.globalAlpha = (1 - p) * 0.95;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius || 90, e.dir - 0.9, e.dir + 0.9);
        ctx.strokeStyle = e.color || '#ff4a4a'; ctx.lineWidth = 18 * (1 - p); ctx.lineCap = 'round'; ctx.stroke();
      } else if (e.kind === 'impact') {
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 16 + p * 50, (16 + p * 50) * 0.6, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * (1 - p); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawOrbs(orbs, t) {
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      ctx.save();
      ctx.globalAlpha = 0.45; circ(o.x, o.y, o.r * 1.7, o.color); ctx.globalAlpha = 1;
      circ(o.x, o.y, o.r, o.color, OUT, 3.5);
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
      const popScale = p.t < 0.09 ? 0.55 + (p.t / 0.09) * 0.7 : p.t < 0.16 ? 1.25 - ((p.t - 0.09) / 0.07) * 0.25 : 1;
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
      if (p.crit) {
        // crit: double outline + glow
        ctx.strokeStyle = '#3a0a00'; ctx.lineWidth = size * 0.3; ctx.strokeText(p.text, 0, 0);
        ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = size * 0.14; ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = '#ff7a1a'; ctx.fillText(p.text, 0, 0);
        ctx.fillStyle = p.color || '#fff36b'; ctx.fillText(p.text, 0, -1.5);
        if (p.label) {
          ctx.font = '900 ' + (size * 0.42) + 'px ' + FONT;
          ctx.strokeStyle = '#3a0a00'; ctx.lineWidth = 6; ctx.strokeText(p.label, 0, -size * 0.72);
          ctx.fillStyle = '#ffe066'; ctx.fillText(p.label, 0, -size * 0.72);
        }
      } else {
        ctx.strokeStyle = p.stroke || '#2a1208'; ctx.lineWidth = size * 0.26; ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color || '#fff36b'; ctx.fillText(p.text, 0, 0);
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

  /* ------------------------------------------------------------ ambient */
  function drawAmbient(flavor, t) {
    // screen-space particles
    const s = SFX; // not used; just shapes
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const seedx = (i * 0.6180339) % 1, seedy = (i * 0.381966) % 1;
      let x, y, a = 0.75;
      if (flavor === 'leaf') {
        x = (seedx * vw + t * (18 + (i % 5) * 8)) % (vw + 60) - 30;
        y = (seedy * vh + Math.sin(t * 1.2 + i) * 30 + t * 22) % (vh + 40) - 20;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + i) * 1.2);
        ctx.fillStyle = ['#b5d86a', '#ffe066', '#8fd06a'][i % 3]; ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.ellipse(0, 0, 7 + (i % 3), 3.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (flavor === 'petal') {
        x = (seedx * vw * 1.4 + t * (24 + (i % 4) * 10) + Math.sin(t + i) * 40) % (vw + 80) - 40;
        y = (seedy * vh + t * (36 + (i % 6) * 8)) % (vh + 40) - 20;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + (i % 3) * 0.5) + i);
        ctx.fillStyle = ['#ffc0d6', '#ff9ac0', '#ffe0ec'][i % 3]; ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // lantern motes
        x = seedx * vw + Math.sin(t * 0.7 + i * 2) * 60;
        y = ((seedy * vh - t * (10 + (i % 4) * 6)) % (vh + 40) + vh + 40) % (vh + 40) - 20;
        const p = 0.5 + Math.sin(t * 3 + i * 1.7) * 0.4;
        ctx.globalAlpha = 0.55 * p + 0.2;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 14 + (i % 3) * 6);
        g.addColorStop(0, 'rgba(255,210,110,0.95)'); g.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 14 + (i % 3) * 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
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
    if (zone.kind === 'safe') drawTrainingArea(zone, t, v.dummyStats || { total: 0, dps: 0 });

    // portals below actors
    (zone.portals || []).forEach(function (p) { drawPortal(p, t, v.activePortal === p.id); });

    // y-sorted world
    const items = [];
    (zone.obstacles || []).forEach(function (o) {
      if (o.type === 'npc') return;
      items.push({ y: o.y, o: o, type: 'obs' });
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
      } else if (it.type === 'npc') {
        drawNPC(it.n, t, it.marker);
      } else if (it.type === 'dummy') {
        drawDummy(it.d, t);
      } else if (it.type === 'adv') {
        drawAdventurer(it.a, t);
      } else if (it.type === 'enemy') {
        drawMonster(it.e, t);
      } else if (it.type === 'pet') {
        drawPet(it.p.def, it.p.x, it.p.y, t, it.p.dir);
      } else if (it.type === 'player') {
        const p = v.player;
        // enemy attack telegraphs under player? drawn in effects
        if (p.invulnT > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.55;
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

    // player name tag (always on top)
    const p = v.player;
    txt(p.node.name, p.x, p.y - 108, 17, p.node.color, OUT, 'center', 5);
    txt(p.name, p.x, p.y - 90, 19, '#fff', OUT, 'center', 5.5);

    drawPopups(v.popups || []);

    ctx.restore();

    // screen-space overlays
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // ambient
    drawAmbient(SERVER_BY_ID[zone.serverId].flavor, t);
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
    setup: setup, resize: resize, render: render, previewJob: previewJob, previewPet: previewPet,
    get scale() { return scale; }, get viewW() { return viewW; }, get viewH() { return viewH; },
    worldToScreen: function (x, y) { return { x: (x - camX) * scale, y: (y - camY) * scale }; },
    screenToWorld: function (x, y) { return { x: x / scale + camX, y: y / scale + camY }; },
    get vw() { return vw; }, get vh() { return vh; },
  };
})();
