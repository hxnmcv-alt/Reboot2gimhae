/* =====================================================================
   리부트 김해 2025 — 렌더러 (Canvas 2D)
   타일 · 건물 · 나무 · 물결 · NPC · 몬스터 · 배틀 장면을 전부 코드로 그립니다.
   ===================================================================== */
(function () {
  'use strict';
  const RG = (window.RG = window.RG || {});
  const TILE = 32;
  const VW = 960;
  const VH = 640;

  function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* =========================================================
     타일
     ========================================================= */
  function drawTile(ctx, zone, tx, ty, time) {
    const p = zone.palette;
    const c = zone.rows[ty][tx];
    const x = tx * TILE;
    const y = ty * TILE;
    const h = hash(tx, ty);

    // 기본 땅
    ctx.fillStyle = p.ground;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = p.groundAlt;
    ctx.fillRect(x + ((h * 24) | 0), y + (((h * 93) | 0) % 24), 4, 3);
    ctx.fillStyle = p.groundDot;
    ctx.fillRect(x + (((h * 57) | 0) % 26) + 2, y + (((h * 37) | 0) % 26) + 2, 2, 2);

    if (c === 't') {
      const sway = Math.sin(time * 1.1 + tx * 0.9 + ty * 0.6) * 1.6;
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 28, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.treeTrunk;
      ctx.fillRect(x + 13, y + 18, 6, 12);
      ctx.fillStyle = p.treeLeaf;
      ctx.beginPath();
      ctx.ellipse(x + 16 + sway * 0.4, y + 13, 17, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.treeLeaf2;
      ctx.beginPath();
      ctx.ellipse(x + 12 + sway, y + 8, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 22 + sway, y + 12, 7, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.treeLeafHi;
      ctx.beginPath();
      ctx.ellipse(x + 12 + sway, y + 7, 4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (c === 'f') {
      const cols = [p.deco, '#ffffff', '#ff9db0', '#ffe27a'];
      for (let i = 0; i < 3; i++) {
        const fx = x + 6 + ((h * (i + 2) * 20) | 0);
        const fy = y + 8 + ((hash(tx + i * 7, ty) * 20) | 0);
        ctx.fillStyle = cols[(i + tx) % cols.length];
        ctx.beginPath();
        ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe97a';
        ctx.fillRect(fx - 1, fy - 1, 2, 2);
      }
    } else if (c === 'c') {
      ctx.fillStyle = p.groundAlt;
      ctx.fillRect(x, y, TILE, TILE);
      for (let i = 0; i < 3; i++) {
        const gx = x + 6 + i * 9;
        const wob = Math.sin(time * 2.2 + tx + i + ty) * 1.6;
        ctx.strokeStyle = i % 2 ? p.tallGrass : p.tallGrass2;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx, y + 27);
        ctx.quadraticCurveTo(gx + wob, y + 16, gx + wob * 2, y + 5);
        ctx.stroke();
      }
    } else if (c === 'p') {
      ctx.fillStyle = p.path;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = p.pathAlt;
      ctx.fillRect(x + ((h * 20) | 0), y + (((h * 71) | 0) % 20) + 2, 5, 3);
      ctx.fillRect(x + (((h * 83) | 0) % 22) + 2, y + (((h * 53) | 0) % 22) + 2, 3, 2);
    } else if (c === 's') {
      ctx.fillStyle = p.plaza1;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = p.plaza2;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      ctx.fillStyle = p.plaza2;
      ctx.fillRect(x + ((h * 18) | 0) + 2, y + (((h * 61) | 0) % 18) + 2, 3, 2);
    } else if (c === 'a') {
      ctx.fillStyle = p.shore;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = p.pathAlt;
      ctx.fillRect(x + ((h * 22) | 0), y + (((h * 67) | 0) % 22), 3, 2);
      ctx.globalAlpha = 1;
    } else if (c === 'w') {
      ctx.fillStyle = p.water;
      ctx.fillRect(x, y, TILE, TILE);
      const t = time * 1.4 + tx * 0.6 + ty * 0.9;
      ctx.strokeStyle = p.waterHi;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) {
        const ry = y + 8 + i * 12 + Math.sin(t + i * 2) * 2;
        const rx = x + 4 + Math.sin(t * 0.7 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + 8, ry - 2, rx + 16, ry);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = p.waterDeep;
      ctx.fillRect(x, y + 26, TILE, 6);
      ctx.globalAlpha = 1;
      // 물가 거품 (육지와 맞닿은 가장자리)
      const rows = zone.rows;
      const fc = 'rgba(255,255,255,' + (0.34 + 0.16 * Math.sin(time * 2 + tx + ty)) + ')';
      ctx.fillStyle = fc;
      if (ty > 0 && rows[ty - 1][tx] !== 'w' && rows[ty - 1][tx] !== 'b') ctx.fillRect(x, y, TILE, 2.5);
      if (ty < rows.length - 1 && rows[ty + 1][tx] !== 'w' && rows[ty + 1][tx] !== 'b') ctx.fillRect(x, y + TILE - 2.5, TILE, 2.5);
      if (tx > 0 && rows[ty][tx - 1] !== 'w' && rows[ty][tx - 1] !== 'b') ctx.fillRect(x, y, 2.5, TILE);
      if (tx < rows[0].length - 1 && rows[ty][tx + 1] !== 'w' && rows[ty][tx + 1] !== 'b') ctx.fillRect(x + TILE - 2.5, y, 2.5, TILE);
    } else if (c === 'b') {
      ctx.fillStyle = p.water;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#b4854f';
      ctx.fillRect(x, y + 4, TILE, 24);
      ctx.fillStyle = '#8f6539';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + i * 8, y + 4, 1.5, 24);
      ctx.fillStyle = '#6e4c2b';
      ctx.fillRect(x, y + 2, TILE, 3);
      ctx.fillRect(x, y + 27, TILE, 3);
    } else if (c === 'r') {
      ctx.fillStyle = p.roof;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = p.roofLine;
      for (let i = 0; i < 4; i++) ctx.fillRect(x, y + i * 8 + 6, TILE, 2);
      ctx.fillStyle = p.roofAlt;
      ctx.fillRect(x + ((h * 20) | 0), y + 2, 2, 4);
      const above = ty > 0 ? zone.rows[ty - 1][tx] : 'g';
      if (above !== 'r') {
        ctx.fillRect(x, y, TILE, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(x, y, TILE, 2);
      }
    } else if (c === 'h') {
      ctx.fillStyle = p.wall;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = p.wallAlt;
      ctx.fillRect(x, y + 24, TILE, 8);
      const above = ty > 0 ? zone.rows[ty - 1][tx] : 'g';
      if (above === 'r') {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(x, y, TILE, 4);
      }
      if ((tx + ty) % 2 === 0) {
        ctx.fillStyle = p.wallLine;
        ctx.fillRect(x + 7, y + 7, 18, 14);
        ctx.fillStyle = '#bfe3f2';
        ctx.fillRect(x + 9, y + 9, 14, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(x + 10, y + 10, 5, 3);
        ctx.fillStyle = p.wallLine;
        ctx.fillRect(x + 15, y + 9, 1.5, 10);
      }
    } else if (c === 'd') {
      ctx.fillStyle = p.wall;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = p.wallAlt;
      ctx.fillRect(x, y + 24, TILE, 8);
      ctx.fillStyle = p.wallLine;
      ctx.fillRect(x + 5, y + 4, 22, 28);
      ctx.fillStyle = p.door;
      ctx.fillRect(x + 7, y + 6, 18, 26);
      ctx.fillStyle = p.doorDark;
      ctx.fillRect(x + 15, y + 6, 2, 26);
      ctx.fillRect(x + 9, y + 12, 5, 10);
      ctx.fillRect(x + 18, y + 12, 5, 10);
      ctx.fillStyle = '#ffd447';
      ctx.beginPath();
      ctx.arc(x + 19, y + 21, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (c === 'k') {
      ctx.fillStyle = p.rockDark;
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 22, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.rock;
      ctx.beginPath();
      ctx.ellipse(x + 15, y + 17, 11, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 11, y + 13, 4, 2.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (c === 'x') {
      ctx.fillStyle = '#9c7a4d';
      ctx.fillRect(x + 2, y + 12, TILE - 4, 4);
      ctx.fillRect(x + 2, y + 22, TILE - 4, 4);
      ctx.fillStyle = '#7a5c36';
      ctx.fillRect(x + 4, y + 6, 5, 24);
      ctx.fillRect(x + 23, y + 6, 5, 24);
    }
  }

  /* 수로왕릉 둥근 봉분 (타일 위에 덮어 그리는 장식) */
  function drawSuroMound(ctx, zone) {
    const m = zone.mound;
    if (!m) return;
    const p = zone.palette;
    const cx = m.cx;
    const cy = m.cy;

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, m.rx + 8, m.ry + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createLinearGradient(0, cy - m.ry, 0, cy + m.ry);
    g.addColorStop(0, p.mound);
    g.addColorStop(1, p.moundAlt);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + i * 8, m.rx - i * 20, m.ry - i * 11, 0, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
    }

    ctx.fillStyle = p.treeLeaf;
    ctx.beginPath();
    ctx.ellipse(cx, cy - m.ry * 0.44, m.rx * 0.5, m.ry * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.treeLeaf2;
    ctx.beginPath();
    ctx.ellipse(cx - 36, cy - m.ry * 0.52, m.rx * 0.28, m.ry * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.treeLeafHi;
    ctx.beginPath();
    ctx.ellipse(cx - 48, cy - m.ry * 0.58, m.rx * 0.1, m.ry * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d6ccba';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + m.ry * 0.6, m.rx * 0.86, m.ry * 0.5, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();

    // 입구 계단
    ctx.fillStyle = '#cfc4b1';
    ctx.fillRect(cx - 30, cy + m.ry - 14, 60, 26);
    ctx.fillStyle = '#b3a792';
    for (let i = 0; i < 3; i++) ctx.fillRect(cx - 30, cy + m.ry - 14 + i * 8, 60, 2);
    ctx.fillStyle = '#8d8271';
    ctx.fillRect(cx - 8, cy + m.ry - 14, 16, 26);
  }

  /* =========================================================
     캐릭터 (플레이어 · NPC 공용)
     ========================================================= */
  function drawCharacter(ctx, cx, by, dir, moving, time, look, isNpc) {
    const sm = look.small ? 0.86 : 1;
    const step = moving ? Math.sin(time * 11) : 0;
    const bob = moving ? Math.abs(Math.sin(time * 11)) * 2 : Math.sin(time * 2 + (isNpc ? cx * 0.1 : 0)) * 0.8;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, by, 11 * sm, 5 * sm, 0, 0, Math.PI * 2);
    ctx.fill();

    const sy = by - bob * 0.6;

    // 다리
    const l1 = step > 0.5 ? 2 : 0;
    const l2 = step < -0.5 ? 2 : 0;
    ctx.fillStyle = look.bottom;
    roundRect(ctx, cx - 7 * sm, sy - 10 * sm - l1, 5 * sm, 10 * sm, 2);
    ctx.fill();
    roundRect(ctx, cx + 2 * sm, sy - 10 * sm - l2, 5 * sm, 10 * sm, 2);
    ctx.fill();

    // 등 뒤 배낭 (위/옆을 볼 때)
    if (dir === 'up' && look.backpack) {
      ctx.fillStyle = look.backpack;
      roundRect(ctx, cx - 8 * sm, sy - 26 * sm - bob, 16 * sm, 14 * sm, 4);
      ctx.fill();
    }

    // 몸통
    ctx.fillStyle = look.shirt;
    roundRect(ctx, cx - 10 * sm, sy - 25 * sm - bob, 20 * sm, 17 * sm, 6 * sm);
    ctx.fill();
    ctx.fillStyle = look.shirt2 || look.shirt;
    ctx.fillRect(cx - 10 * sm, sy - 14 * sm - bob, 20 * sm, 5 * sm);

    if (look.accent && dir !== 'up') {
      ctx.fillStyle = look.accent;
      ctx.beginPath();
      ctx.arc(cx + (dir === 'left' ? -6 : 6) * sm, sy - 19 * sm - bob, 2.3 * sm, 0, Math.PI * 2);
      ctx.fill();
    }

    // 팔
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(cx - 11 * sm, sy - 16 * sm - bob + (step > 0.5 ? -2 : 0), 3.2 * sm, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 11 * sm, sy - 16 * sm - bob + (step < -0.5 ? -2 : 0), 3.2 * sm, 0, Math.PI * 2);
    ctx.fill();

    // 머리
    const hy = sy - 33 * sm - bob;
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(cx, hy, 9.5 * sm, 0, Math.PI * 2);
    ctx.fill();

    // 머리카락
    ctx.fillStyle = look.hair;
    if (look.hairStyle === 'long') {
      if (dir === 'up') {
        ctx.beginPath();
        ctx.arc(cx, hy, 9.9 * sm, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 9.5 * sm, hy, 19 * sm, 14 * sm);
      } else {
        ctx.beginPath();
        ctx.arc(cx, hy - 1, 10 * sm, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 11 * sm, hy - 2, 4 * sm, 16 * sm);
        ctx.fillRect(cx + 7 * sm, hy - 2, 4 * sm, 16 * sm);
      }
    } else if (dir === 'up') {
      ctx.beginPath();
      ctx.arc(cx, hy, 9.9 * sm, 0, Math.PI * 2);
      ctx.fill();
    } else if (dir === 'left') {
      ctx.beginPath();
      ctx.arc(cx, hy - 1, 10 * sm, Math.PI * 0.9, Math.PI * 2.05);
      ctx.fill();
      ctx.fillRect(cx + 1 * sm, hy - 8 * sm, 8 * sm, 7 * sm);
    } else if (dir === 'right') {
      ctx.beginPath();
      ctx.arc(cx, hy - 1, 10 * sm, Math.PI * 1.05, Math.PI * 2.2);
      ctx.fill();
      ctx.fillRect(cx - 9 * sm, hy - 8 * sm, 8 * sm, 7 * sm);
    } else {
      ctx.beginPath();
      ctx.arc(cx, hy - 1, 10 * sm, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 10 * sm, hy - 3 * sm, 3 * sm, 8 * sm);
      ctx.fillRect(cx + 7 * sm, hy - 3 * sm, 3 * sm, 8 * sm);
    }

    if (look.hairStyle === 'bun') {
      ctx.beginPath();
      ctx.arc(cx, hy - 11 * sm, 4 * sm, 0, Math.PI * 2);
      ctx.fill();
    } else if (look.hairStyle === 'cap') {
      ctx.fillStyle = look.capColor || '#e0a63c';
      ctx.beginPath();
      ctx.arc(cx, hy - 2 * sm, 9.8 * sm, Math.PI, Math.PI * 2);
      ctx.fill();
      if (dir === 'down') {
        roundRect(ctx, cx - 9 * sm, hy - 4 * sm, 18 * sm, 3.5 * sm, 1.5);
        ctx.fill();
      } else if (dir === 'left') {
        roundRect(ctx, cx - 17 * sm, hy - 4 * sm, 10 * sm, 3.5 * sm, 1.5);
        ctx.fill();
      } else if (dir === 'right') {
        roundRect(ctx, cx + 7 * sm, hy - 4 * sm, 10 * sm, 3.5 * sm, 1.5);
        ctx.fill();
      }
    }

    // 얼굴
    if (dir !== 'up') {
      ctx.fillStyle = '#2b2530';
      const ex = dir === 'left' ? -4 : dir === 'right' ? 4 : 0;
      if (dir === 'down') {
        ctx.beginPath();
        ctx.arc(cx - 3.6 * sm, hy + 2 * sm, 1.4 * sm, 0, Math.PI * 2);
        ctx.arc(cx + 3.6 * sm, hy + 2 * sm, 1.4 * sm, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8a5a4a';
        ctx.lineWidth = 1.2 * sm;
        ctx.beginPath();
        ctx.arc(cx, hy + 4 * sm, 2.4 * sm, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(cx + ex * sm, hy + 1.6 * sm, 1.5 * sm, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* =========================================================
     몬스터 스프라이트 (맵 · 배틀 공용)
     ========================================================= */
  function drawMonsterSprite(ctx, mon, cx, by, time, s) {
    const col = mon.colors;
    ctx.save();
    ctx.translate(cx, by);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 15 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = Math.sin(time * 3) * 2 * s;
    ctx.translate(0, bob);

    if (mon.kind === 'mole') {
      // 안개 구름
      ctx.fillStyle = 'rgba(200,210,225,0.4)';
      for (let i = 0; i < 3; i++) {
        const mx = (-16 + i * 16 + Math.sin(time + i) * 4) * s;
        ctx.beginPath();
        ctx.arc(mx, (-28 - (i % 2) * 5) * s, 7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.ellipse(0, -13 * s, 17 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.ellipse(0, -8 * s, 11 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.ellipse(0, -12 * s, 6.5 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.arc(0, -14 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
      // 졸린 눈
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.arc(-7 * s, -18 * s, 2.6 * s, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(7 * s, -18 * s, 2.6 * s, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      // 앞발
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.ellipse(-10 * s, -1 * s, 5 * s, 3 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(10 * s, -1 * s, 5 * s, 3 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mon.kind === 'boar') {
      ctx.fillStyle = col.dark;
      ctx.fillRect(-12 * s, -5 * s, 5 * s, 6 * s);
      ctx.fillRect(7 * s, -5 * s, 5 * s, 6 * s);
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.ellipse(0, -14 * s, 19 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -25 * s);
      ctx.lineTo(-6 * s, -36 * s);
      ctx.lineTo(-1 * s, -26 * s);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2 * s, -25 * s);
      ctx.lineTo(8 * s, -35 * s);
      ctx.lineTo(12 * s, -24 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.ellipse(16 * s, -12 * s, 6.5 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.arc(17 * s, -13 * s, 1.3 * s, 0, Math.PI * 2);
      ctx.arc(20 * s, -11 * s, 1.3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6df';
      ctx.beginPath();
      ctx.moveTo(13 * s, -8 * s);
      ctx.lineTo(16 * s, -13 * s);
      ctx.lineTo(17 * s, -8 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.arc(9 * s, -19 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(5 * s, -23 * s);
      ctx.lineTo(13 * s, -21 * s);
      ctx.stroke();
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(-19 * s, -17 * s, 4 * s, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
    } else if (mon.kind === 'shadow') {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.moveTo(-17 * s, -1 * s);
      ctx.quadraticCurveTo(-20 * s, -26 * s, 0, -28 * s);
      ctx.quadraticCurveTo(20 * s, -26 * s, 17 * s, -1 * s);
      const wig = Math.sin(time * 4) * 2 * s;
      ctx.quadraticCurveTo(12 * s, (-6 * s) + wig, 8 * s, -1 * s);
      ctx.quadraticCurveTo(3 * s, (-7 * s) - wig, -2 * s, -1 * s);
      ctx.quadraticCurveTo(-7 * s, (-6 * s) + wig, -12 * s, -1 * s);
      ctx.quadraticCurveTo(-15 * s, -5 * s, -17 * s, -1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.light;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(-4 * s, -18 * s, 9 * s, 7 * s, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.ellipse(-6 * s, -15 * s, 3.4 * s, 4.2 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(6 * s, -15 * s, 3.4 * s, 4.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.arc(-6 * s, -14 * s, 1.5 * s, 0, Math.PI * 2);
      ctx.arc(6 * s, -14 * s, 1.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col.light;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.arc(0, -7 * s, 3.5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      // 위로 피어오르는 연기
      ctx.fillStyle = col.light;
      ctx.globalAlpha = 0.45;
      for (let i = 0; i < 2; i++) {
        const wx = (-6 + i * 12 + Math.sin(time * 2 + i) * 3) * s;
        ctx.beginPath();
        ctx.arc(wx, (-33 - i * 4 + Math.sin(time * 3 + i) * 2) * s, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mon.kind === 'robot') {
      // 바퀴 (애벌레 궤도)
      ctx.fillStyle = col.dark;
      roundRect(ctx, -17 * s, -8 * s, 34 * s, 9 * s, 4 * s);
      ctx.fill();
      ctx.fillStyle = col.light;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc((-11 + i * 11) * s, -3.5 * s, 3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      // 몸통
      ctx.fillStyle = col.main;
      roundRect(ctx, -14 * s, -29 * s, 28 * s, 23 * s, 4 * s);
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.fillRect(-14 * s, -29 * s, 28 * s, 4 * s);
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 1.2 * s;
      ctx.strokeRect(-14 * s, -29 * s, 28 * s, 23 * s);
      // 바이저
      ctx.fillStyle = col.dark;
      roundRect(ctx, -10 * s, -24 * s, 20 * s, 9 * s, 3 * s);
      ctx.fill();
      const glow = 0.6 + 0.4 * Math.sin(time * 6);
      ctx.fillStyle = col.accent;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.arc(-4 * s, -19.5 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(4 * s, -19.5 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // 안테나
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(0, -29 * s);
      ctx.lineTo(0, -39 * s);
      ctx.stroke();
      ctx.fillStyle = col.accent;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.arc(0, -41 * s, 3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // 집게 팔
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 3.5 * s;
      ctx.beginPath();
      ctx.moveTo(-14 * s, -14 * s);
      ctx.lineTo(-23 * s, (-10 + Math.sin(time * 5) * 3) * s);
      ctx.stroke();
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.arc(-24 * s, (-10 + Math.sin(time * 5) * 3) * s, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (mon.kind === 'algae') {
      // 아래로 늘어진 조류
      ctx.fillStyle = col.dark;
      for (let i = 0; i < 3; i++) {
        const dx = (-9 + i * 9) * s;
        const len = (8 + Math.sin(time * 3 + i) * 2) * s;
        roundRect(ctx, dx - 2.5 * s, -6 * s, 5 * s, len, 2.5 * s);
        ctx.fill();
      }
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.ellipse(0, -19 * s, 18 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-13 * s, -26 * s, 9 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(12 * s, -27 * s, 8 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.arc(-8 * s, -28 * s, 4 * s, 0, Math.PI * 2);
      ctx.arc(9 * s, -22 * s, 3 * s, 0, Math.PI * 2);
      ctx.arc(-12 * s, -15 * s, 2.5 * s, 0, Math.PI * 2);
      ctx.fill();
      // 눈
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6 * s, -20 * s, 4.6 * s, 0, Math.PI * 2);
      ctx.arc(7 * s, -20 * s, 4.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.arc(-5 * s, -19 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(8 * s, -19 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(1 * s, -11 * s, 3.5 * s, 2.6 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = col.dark;
      ctx.fill();
      // 기포
      ctx.fillStyle = col.accent;
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 3; i++) {
        const bx = (-14 + i * 14 + Math.sin(time * 2 + i) * 4) * s;
        const byy = (-36 - ((time * 12 + i * 9) % 14)) * s;
        ctx.beginPath();
        ctx.arc(bx, byy, (2 + i * 0.6) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mon.kind === 'mosquito') {
      const flap = Math.sin(time * 38) * 0.6;
      ctx.fillStyle = 'rgba(225,235,250,0.65)';
      ctx.beginPath();
      ctx.ellipse(-5 * s, -26 * s, 10 * s, 4.5 * s, -0.5 + flap, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(5 * s, -26 * s, 10 * s, 4.5 * s, 0.5 - flap, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 1.6 * s;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo((-2 + i * 2) * s, -9 * s);
        ctx.lineTo((-8 + i * 7) * s, -1 * s);
        ctx.stroke();
      }
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.ellipse(0, -15 * s, 8 * s, 7 * s, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.fillRect(-4 * s, -19 * s, 7 * s, 2 * s);
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.arc(7 * s, -18 * s, 4.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.arc(8.5 * s, -19 * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(10 * s, -16 * s);
      ctx.lineTo(19 * s, -11 * s);
      ctx.stroke();
    } else if (mon.kind === 'wraith') {
      const float = Math.sin(time * 2.4) * 3 * s;
      ctx.translate(0, float * 0.4);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.ellipse(0, -2 * s, (18 + Math.sin(time * 3) * 2) * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.moveTo(0, -44 * s);
      ctx.quadraticCurveTo(17 * s, -40 * s, 16 * s, -14 * s);
      const tw = Math.sin(time * 5) * 3 * s;
      ctx.quadraticCurveTo(11 * s, (-4 * s) + tw, 5 * s, -10 * s);
      ctx.quadraticCurveTo(0, (2 * s) - tw, -5 * s, -10 * s);
      ctx.quadraticCurveTo(-11 * s, (-4 * s) + tw, -16 * s, -14 * s);
      ctx.quadraticCurveTo(-17 * s, -40 * s, 0, -44 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(0, -26 * s, 9 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.ellipse(-5.5 * s, -28 * s, 3.2 * s, 4.4 * s, 0.15, 0, Math.PI * 2);
      ctx.ellipse(5.5 * s, -28 * s, 3.2 * s, 4.4 * s, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.ellipse(-5.5 * s, -28 * s, 1.4 * s, 2.4 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(5.5 * s, -28 * s, 1.4 * s, 2.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.accent;
      for (let i = 0; i < 3; i++) {
        const ang = time * 2.2 + i * 2.1;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 19 * s, (-22 + Math.sin(ang) * 9) * s, 2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mon.kind === 'golem') {
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.ellipse(-10 * s, -3 * s, 8 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(10 * s, -3 * s, 8 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.ellipse(0, -18 * s, 18 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.ellipse(-20 * s, -16 * s, 7 * s, 9 * s, 0.2, 0, Math.PI * 2);
      ctx.ellipse(20 * s, -16 * s, 7 * s, 9 * s, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.ellipse(0, -35 * s, 11 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.accent;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(-7 * s, -22 * s, 5 * s, 4 * s, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.accent;
      ctx.beginPath();
      ctx.arc(-4 * s, -35 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(4 * s, -35 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col.dark;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(-8 * s, -39 * s);
      ctx.lineTo(-2 * s, -36 * s);
      ctx.moveTo(8 * s, -38 * s);
      ctx.lineTo(3 * s, -41 * s);
      ctx.stroke();
    } else if (mon.kind === 'boss') {
      // 어둠의 소용돌이
      ctx.strokeStyle = col.light;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 3 * s;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.ellipse(0, -2 * s, (26 + i * 7) * s, (8 + i * 2) * s, 0, time * 1.5 + i * 2, time * 1.5 + i * 2 + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // 망토
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.moveTo(0, -52 * s);
      ctx.quadraticCurveTo(26 * s, -46 * s, 24 * s, -4 * s);
      ctx.quadraticCurveTo(12 * s, -10 * s + Math.sin(time * 4) * 3 * s, 0, -2 * s);
      ctx.quadraticCurveTo(-12 * s, -10 * s - Math.sin(time * 4) * 3 * s, -24 * s, -4 * s);
      ctx.quadraticCurveTo(-26 * s, -46 * s, 0, -52 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.beginPath();
      ctx.ellipse(0, -28 * s, 13 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // 뿔
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.moveTo(-13 * s, -46 * s);
      ctx.quadraticCurveTo(-26 * s, -60 * s, -20 * s, -68 * s);
      ctx.quadraticCurveTo(-15 * s, -57 * s, -6 * s, -50 * s);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(13 * s, -46 * s);
      ctx.quadraticCurveTo(26 * s, -60 * s, 20 * s, -68 * s);
      ctx.quadraticCurveTo(15 * s, -57 * s, 6 * s, -50 * s);
      ctx.closePath();
      ctx.fill();
      // 눈
      const glow = 0.65 + 0.35 * Math.sin(time * 5);
      ctx.fillStyle = col.accent;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.ellipse(-6 * s, -36 * s, 4.4 * s, 2.6 * s, 0.25, 0, Math.PI * 2);
      ctx.ellipse(6 * s, -36 * s, 4.4 * s, 2.6 * s, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col.light;
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.arc(0, -28 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* =========================================================
     오브젝트
     ========================================================= */
  function drawGlow(ctx, cx, cy, r, color, alpha) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawObject(ctx, obj, G, time) {
    const cx = obj.x * TILE + 16;
    const by = obj.y * TILE + 28;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const flags = G.flags;
    const q = G.quests[G.zoneId];

    if (obj.kind === 'spring') {
      const active = !!flags.spring;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // 돌 우물
      ctx.fillStyle = '#a9a396';
      ctx.beginPath();
      ctx.ellipse(cx, by - 8, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = active ? '#4fc3f7' : '#8fa6a0';
      ctx.beginPath();
      ctx.ellipse(cx, by - 10, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a8478';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, by - 9, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 기둥과 작은 지붕
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(cx + 14, by - 46, 5, 36);
      ctx.fillStyle = '#b04632';
      ctx.beginPath();
      ctx.moveTo(cx - 2, by - 46);
      ctx.lineTo(cx + 16, by - 58);
      ctx.lineTo(cx + 34, by - 46);
      ctx.closePath();
      ctx.fill();
      // 양동이
      ctx.strokeStyle = '#5e4126';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + 16, by - 44);
      ctx.lineTo(cx + 4, by - 32);
      ctx.stroke();
      ctx.fillStyle = '#c08a3e';
      ctx.fillRect(cx - 3, by - 32, 12, 10);
      if (active) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = 0; i < 3; i++) {
          const tw = 0.5 + 0.5 * Math.sin(time * 5 + i * 2);
          ctx.globalAlpha = tw;
          ctx.beginPath();
          ctx.arc(cx - 10 + i * 10, by - 22 - tw * 8, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawGlow(ctx, cx, by - 12, 34, 'rgba(120,210,255,0.5)', 0.5 + pulse * 0.2);
      }
    } else if (obj.kind === 'lantern') {
      const lit = !!flags.lantern;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 석등 받침
      ctx.fillStyle = '#b9b2a2';
      roundRect(ctx, cx - 14, by - 10, 28, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#8f897b';
      roundRect(ctx, cx - 9, by - 16, 18, 7, 2);
      ctx.fill();
      // 기둥
      ctx.fillStyle = '#6b4a2c';
      ctx.fillRect(cx - 3.5, by - 58, 7, 42);
      // 가로대
      ctx.fillRect(cx - 20, by - 60, 40, 5);
      // 등불
      const lx = cx - 15;
      const ly = by - 56;
      if (lit) drawGlow(ctx, cx, ly + 16, 76 + pulse * 6, 'rgba(255,150,70,0.55)', 0.6);
      ctx.fillStyle = lit ? '#ff5a3c' : '#7d6a6a';
      roundRect(ctx, lx, ly, 30, 34, 11);
      ctx.fill();
      ctx.strokeStyle = lit ? '#c9341d' : '#5e4f4f';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(lx + i * 7.5, ly + 2);
        ctx.lineTo(lx + i * 7.5, ly + 32);
        ctx.stroke();
      }
      // 위아래 장식
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(lx + 4, ly - 5, 22, 6);
      ctx.fillRect(lx + 4, ly + 33, 22, 5);
      // 술
      ctx.strokeStyle = lit ? '#ffd447' : '#8a7a5a';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - 6 + i * 6, ly + 38);
        ctx.lineTo(cx - 6 + i * 6, ly + 48);
        ctx.stroke();
      }
      if (lit) {
        ctx.fillStyle = 'rgba(255,240,180,' + (0.65 + 0.3 * pulse) + ')';
        ctx.beginPath();
        ctx.ellipse(cx, ly + 17, 6, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(120,120,130,0.5)';
        ctx.beginPath();
        ctx.arc(cx + 1, ly - 12, 4, 0, Math.PI * 2);
        ctx.arc(cx + 6, ly - 20, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (obj.kind === 'fountain') {
      const on = !!flags.fountain;
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 28, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // 분수대
      ctx.fillStyle = '#cfc8b8';
      ctx.beginPath();
      ctx.ellipse(cx, by - 8, 26, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = on ? '#5fd0f0' : '#7e9d86';
      ctx.beginPath();
      ctx.ellipse(cx, by - 10, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b5ae9e';
      ctx.fillRect(cx - 5, by - 34, 10, 26);
      ctx.beginPath();
      ctx.ellipse(cx, by - 34, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = on ? '#8fe6fb' : '#8aa898';
      ctx.beginPath();
      ctx.ellipse(cx, by - 35, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (on) {
        drawGlow(ctx, cx, by - 36, 50, 'rgba(130,220,255,0.5)', 0.55 + pulse * 0.15);
        ctx.strokeStyle = 'rgba(220,248,255,0.9)';
        ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i++) {
          const h = 22 + Math.sin(time * 5 + i * 1.3) * 5;
          ctx.beginPath();
          ctx.moveTo(cx + i * 6, by - 38);
          ctx.quadraticCurveTo(cx + i * 14, by - 38 - h * 0.7, cx + i * 13, by - 38 - h);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 5; i++) {
          const a = time * 2.2 + i * 1.26;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 18, by - 30 + Math.sin(a) * 9, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(95,166,74,0.55)';
        ctx.beginPath();
        ctx.arc(cx - 10, by - 8, 5, 0, Math.PI * 2);
        ctx.arc(cx + 9, by - 13, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (obj.kind === 'memorial') {
      const lit = !!flags.memorial;
      const ready = G.zoneId === 'suro' && q && q.stage === 2 && !lit;
      if (lit) drawGlow(ctx, cx, by - 40, 74 + pulse * 8, 'rgba(255,214,110,0.6)', 0.65);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // 계단식 받침
      ctx.fillStyle = '#b9b2a4';
      roundRect(ctx, cx - 26, by - 14, 52, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#9d9688';
      roundRect(ctx, cx - 20, by - 23, 40, 11, 3);
      ctx.fill();
      // 비석
      ctx.fillStyle = lit ? '#ffe08a' : '#a9a5b4';
      roundRect(ctx, cx - 15, by - 76, 30, 56, 12);
      ctx.fill();
      ctx.strokeStyle = lit ? '#c98a1e' : '#7d7a8c';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - 8, by - 64 + i * 12);
        ctx.lineTo(cx + 8, by - 64 + i * 12);
        ctx.stroke();
      }
      ctx.fillStyle = lit ? '#ff9a3c' : '#8f8b9e';
      ctx.beginPath();
      ctx.arc(cx, by - 44, 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,250,220,0.9)';
        for (let i = 0; i < 4; i++) {
          const a = time * 1.8 + i * 1.6;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 22, by - 46 + Math.sin(a) * 12, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (ready) {
        ctx.strokeStyle = 'rgba(255,240,160,' + (0.5 + 0.5 * pulse) + ')';
        ctx.lineWidth = 3;
        roundRect(ctx, cx - 18, by - 79, 36, 62, 14);
        ctx.stroke();
      }
    } else if (obj.kind === 'bench') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 24, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6e4c2b';
      ctx.fillRect(cx - 20, by - 8, 5, 8);
      ctx.fillRect(cx + 15, by - 8, 5, 8);
      ctx.fillStyle = '#b4854f';
      roundRect(ctx, cx - 22, by - 16, 44, 8, 3);
      ctx.fill();
      ctx.fillStyle = '#8f6539';
      ctx.fillRect(cx - 20, by - 30, 4, 16);
      ctx.fillRect(cx + 16, by - 30, 4, 16);
      ctx.fillStyle = '#b4854f';
      roundRect(ctx, cx - 22, by - 32, 44, 8, 3);
      ctx.fill();
    } else if (obj.kind === 'sign') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6e4c2b';
      ctx.fillRect(cx - 3, by - 26, 6, 26);
      ctx.fillStyle = '#8f6539';
      roundRect(ctx, cx - 21, by - 46, 42, 24, 4);
      ctx.fill();
      ctx.fillStyle = '#e3c58b';
      roundRect(ctx, cx - 19, by - 44, 38, 20, 3);
      ctx.fill();
      ctx.fillStyle = '#7a5c36';
      ctx.fillRect(cx - 14, by - 39, 28, 2.5);
      ctx.fillRect(cx - 14, by - 33, 20, 2.5);
      ctx.fillRect(cx - 14, by - 28, 24, 2.5);
    } else if (obj.kind === 'chest') {
      const opened = !!(flags.chests && flags.chests[obj.id]);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 17, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a5a1e';
      roundRect(ctx, cx - 16, by - 17, 32, 17, 3);
      ctx.fill();
      if (!opened) {
        ctx.fillStyle = '#c08a3e';
        roundRect(ctx, cx - 16, by - 26, 32, 12, 5);
        ctx.fill();
        ctx.fillStyle = '#ffd447';
        ctx.fillRect(cx - 3, by - 20, 6, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(cx - 12, by - 24, 10, 2.5);
        const tw = 0.5 + 0.5 * Math.sin(time * 5 + obj.x);
        ctx.fillStyle = 'rgba(255,240,150,' + tw + ')';
        ctx.beginPath();
        ctx.arc(cx + 13, by - 30, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#3b2a16';
        ctx.fillRect(cx - 13, by - 16, 26, 5);
        ctx.fillStyle = '#a9782f';
        roundRect(ctx, cx - 16, by - 33, 32, 8, 3);
        ctx.fill();
      }
    } else if (obj.kind === 'lamp') {
      const h = flags.lantern ? 1 : 0.72;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, by - 2, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a5f6a';
      ctx.fillRect(cx - 2.5, by - 46, 5, 44);
      ctx.fillRect(cx - 8, by - 48, 16, 4);
      ctx.fillStyle = '#ffe08a';
      ctx.globalAlpha = 0.75 * h + 0.15 * pulse;
      ctx.beginPath();
      ctx.arc(cx, by - 45, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawGlow(ctx, cx, by - 45, 26, 'rgba(255,224,138,0.45)', 0.5 * h);
    }
  }

  /* NPC 머리 위 퀘스트 마커 */
  function drawMarker(ctx, cx, y, ch, bg, time) {
    const bob = Math.sin(time * 5) * 4;
    const my = y + bob;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, my, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#2b2530';
    ctx.font = 'bold 15px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, cx, my + 1);
    ctx.restore();
  }

  /* 포탈 (지역 이동 지점) */
  function drawPortal(ctx, portal, time, camera, zone) {
    const x1 = portal.rect[0] * TILE;
    const y1 = portal.rect[1] * TILE;
    const x2 = (portal.rect[2] + 1) * TILE;
    const y2 = (portal.rect[3] + 1) * TILE;
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
    const arrow = portal.arrow || 'right';

    ctx.save();
    // 발밑 빛나는 고리
    ctx.strokeStyle = 'rgba(255,242,160,' + (0.45 + 0.35 * pulse) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 22 + pulse * 3, 10 + pulse * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 화살표
    ctx.fillStyle = 'rgba(255,246,190,' + (0.65 + 0.3 * pulse) + ')';
    ctx.save();
    ctx.translate(cx, cy + 10);
    const ang = { right: 0, left: Math.PI, up: -Math.PI / 2, down: Math.PI / 2 }[arrow] || 0;
    ctx.rotate(ang);
    const off = (time * 26) % 18;
    for (let i = 0; i < 2; i++) {
      const ax = -6 + i * 10 + off * 0.4;
      ctx.beginPath();
      ctx.moveTo(ax - 6, -8);
      ctx.lineTo(ax + 3, 0);
      ctx.lineTo(ax - 6, 8);
      ctx.lineTo(ax - 1, 0);
      ctx.closePath();
      ctx.globalAlpha = i === 0 ? 0.55 : 0.9;
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 이름표
    const label = portal.label + ' ' + ({ right: '→', left: '←', up: '↑', down: '↓' }[arrow] || '');
    ctx.font = 'bold 12px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    const tw = ctx.measureText(label).width;
    const lx = cx;
    let ly = y1 < 96 ? y2 + 10 : y1 - 26;
    ly = Math.max(24 + camera.y, Math.min(camera.y + VH - 24, ly));
    ctx.fillStyle = 'rgba(26,30,44,0.82)';
    roundRect(ctx, lx - tw / 2 - 9, ly - 11, tw + 18, 22, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,242,160,0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff6d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly + 1);
    ctx.restore();
  }

  /* =========================================================
     분위기 연출 — 지역별 떠다니는 입자, 비네트
     ========================================================= */
  function drawAmbient(ctx, zoneId, time, mode) {
    const N = mode === 'battle' ? 16 : 26;
    ctx.save();
    for (let i = 0; i < N; i++) {
      const s1 = hash(i * 7 + 3, 11);
      const s2 = hash(i * 13 + 5, 29);
      const s3 = hash(i * 3 + 1, 47);
      if (zoneId === 'gusan') {
        // 흩날리는 꽃잎과 나뭇잎
        const x = ((s1 * (VW + 120) + time * (18 + s2 * 26)) % (VW + 120)) - 60;
        const y = ((s2 * (VH + 60) + Math.sin(time * 0.8 + i * 1.7) * 26 + time * 14) % (VH + 60)) - 30;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * (0.6 + s3) + i);
        ctx.globalAlpha = 0.3 + s3 * 0.35;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#d8f5a6' : '#ffe27a';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4 + s3 * 2.5, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (zoneId === 'bonghwang') {
        // 피어오르는 불티
        const x = (s1 * VW + Math.sin(time * 0.6 + i * 2.1) * 24 + VW) % VW;
        const y = VH - ((s2 * VH + time * (14 + s3 * 26)) % (VH + 40));
        const tw = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.9);
        ctx.globalAlpha = (0.22 + s3 * 0.4) * tw;
        ctx.fillStyle = i % 2 ? '#ffcf7a' : '#ff9a5c';
        ctx.beginPath();
        ctx.arc(x, y, 1.6 + s3 * 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (zoneId === 'yeonji') {
        // 물빛 반짝임
        const x = ((s1 * (VW + 80) + Math.sin(time * 0.5 + i) * 40 + time * 10) % (VW + 80)) - 40;
        const y = ((s2 * (VH + 80) + Math.cos(time * 0.7 + i * 1.3) * 30) % (VH + 80)) - 40;
        const tw = 0.5 + 0.5 * Math.sin(time * 4 + i * 2.3);
        ctx.globalAlpha = 0.2 + tw * 0.5;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#b6f4ff';
        ctx.beginPath();
        ctx.arc(x, y, 1.4 + s3 * 2.2, 0, Math.PI * 2);
        ctx.fill();
        if (i % 4 === 0) drawGlow(ctx, x, y, 10 + s3 * 12, 'rgba(160,235,255,0.55)', 0.5 * tw);
      } else {
        // 가야광장 — 금빛 꽃잎
        const x = (((s1 * (VW + 120) + Math.sin(time * 0.7 + i * 1.5) * 34 - time * (10 + s2 * 18)) % (VW + 120)) + (VW + 120)) % (VW + 120) - 60;
        const y = ((s2 * (VH + 60) + time * (16 + s3 * 22)) % (VH + 60)) - 30;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * (0.5 + s3) + i);
        ctx.globalAlpha = 0.3 + s3 * 0.35;
        ctx.fillStyle = i % 3 === 0 ? '#ffe08a' : i % 3 === 1 ? '#ffd36b' : '#f2b85c';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4 + s3 * 2.5, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawVignette(ctx) {
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VW * 0.74);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(8,12,26,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  /* =========================================================
     오버월드 전체
     ========================================================= */
  function drawOverworld(ctx, G, time) {
    const zone = RG.DATA.ZONES[G.zoneId];
    const cam = G.camera;
    ctx.clearRect(0, 0, VW, VH);
    ctx.save();
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

    const tx0 = Math.max(0, Math.floor(cam.x / TILE));
    const ty0 = Math.max(0, Math.floor(cam.y / TILE));
    const tx1 = Math.min(zone.rows[0].length - 1, Math.floor((cam.x + VW) / TILE));
    const ty1 = Math.min(zone.rows.length - 1, Math.floor((cam.y + VH) / TILE));

    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        drawTile(ctx, zone, tx, ty, time);
      }
    }

    if (zone.mound) drawSuroMound(ctx, zone);

    // 포탈 (바닥 장식)
    zone.portals.forEach(function (p) { drawPortal(ctx, p, time, cam, zone); });

    // 엔티티 y 정렬
    const ents = [];
    zone.objects.forEach(function (o) {
      ents.push({ y: o.y * TILE + 28, type: 'obj', ref: o });
    });
    zone.npcs.forEach(function (n) {
      ents.push({ y: n.y * TILE + 24, type: 'npc', ref: n });
    });
    const mons = G.monsters[G.zoneId] || [];
    mons.forEach(function (m) {
      if (m.alive) ents.push({ y: m.y, type: 'mon', ref: m });
    });
    ents.push({ y: G.player.y, type: 'player' });
    ents.sort(function (a, b) { return a.y - b.y; });

    const quest = RG.DATA.QUESTS[G.zoneId];
    const q = G.quests[G.zoneId];

    ents.forEach(function (e) {
      if (e.type === 'obj') {
        drawObject(ctx, e.ref, G, time);
        if (e.ref.id === quest.objectiveId && q.stage === 2) {
          const oy = e.ref.y * TILE + 20 - (e.ref.kind === 'memorial' ? 92 : 80);
          drawMarker(ctx, e.ref.x * TILE + 16, oy, '!', '#ffe08a', time);
        }
      } else if (e.type === 'npc') {
        const n = e.ref;
        drawCharacter(ctx, n.x * TILE + 16, n.y * TILE + 24, n.dir || 'down', false, time, n.look, true);
        if (n.role === 'giver') {
          if (q.stage === 0) drawMarker(ctx, n.x * TILE + 16, n.y * TILE + 24 - 58, '!', '#ffe08a', time);
          else if (q.stage === 3) drawMarker(ctx, n.x * TILE + 16, n.y * TILE + 24 - 58, '?', '#9ef2a8', time);
        } else if (n.role === 'shop') {
          drawMarker(ctx, n.x * TILE + 16, n.y * TILE + 24 - 58, '₩', '#ffe08a', time);
        }
      } else if (e.type === 'mon') {
        const mon = RG.DATA.MONSTERS[e.ref.enemyId];
        const owS = 0.8 + (mon.size || 0.8) * 0.55;
        drawMonsterSprite(ctx, mon, e.ref.x, e.ref.y, time + e.ref.seed, owS);
      } else if (e.type === 'player') {
        const p = G.player;
        drawCharacter(ctx, p.x, p.y, p.dir, p.moving, time, RG.DATA.LOOK.player, false);
      }
    });

    ctx.restore();
    drawVignette(ctx);
    drawAmbient(ctx, G.zoneId, time, 'overworld');
  }

  /* =========================================================
     배틀 장면
     ========================================================= */
  function drawBattleBackground(ctx, zone, time) {
    const p = zone.palette;
    // 하늘
    const sky = ctx.createLinearGradient(0, 0, 0, 380);
    sky.addColorStop(0, p.battleSky[0]);
    sky.addColorStop(1, p.battleSky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VW, VH);

    // 해
    ctx.save();
    ctx.globalAlpha = 0.7;
    const sun = ctx.createRadialGradient(790, 110, 10, 790, 110, 120);
    sun.addColorStop(0, 'rgba(255,252,220,0.95)');
    sun.addColorStop(0.35, 'rgba(255,240,180,0.55)');
    sun.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(790, 110, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 먼 풍경 실루엣
    ctx.fillStyle = p.battleFar;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 370);
    ctx.quadraticCurveTo(140, 280, 320, 345);
    ctx.quadraticCurveTo(470, 290, 640, 350);
    ctx.quadraticCurveTo(800, 285, 960, 345);
    ctx.lineTo(960, 400);
    ctx.lineTo(0, 400);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // 지역별 실루엣 디테일
    ctx.fillStyle = p.battleAccent;
    ctx.globalAlpha = 0.4;
    if (zone.id === 'bonghwang') {
      // 건물 지붕 실루엣
      for (let i = 0; i < 6; i++) {
        const bx = 40 + i * 160;
        const bh = 60 + (i % 3) * 22;
        ctx.fillRect(bx, 370 - bh, 84, bh);
        ctx.beginPath();
        ctx.moveTo(bx - 8, 370 - bh);
        ctx.lineTo(bx + 42, 370 - bh - 26);
        ctx.lineTo(bx + 92, 370 - bh);
        ctx.closePath();
        ctx.fill();
      }
    } else if (zone.id === 'suro') {
      // 왕릉 봉분 실루엣 + 기둥
      ctx.beginPath();
      ctx.ellipse(480, 370, 240, 86, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(120, 250, 14, 120);
      ctx.fillRect(230, 250, 14, 120);
      ctx.fillRect(730, 250, 14, 120);
      ctx.fillRect(840, 250, 14, 120);
    } else if (zone.id === 'yeonji') {
      // 호수와 정자
      ctx.fillRect(0, 340, 960, 46);
      ctx.fillRect(660, 270, 10, 80);
      ctx.fillRect(790, 270, 10, 80);
      ctx.beginPath();
      ctx.moveTo(640, 272);
      ctx.lineTo(730, 236);
      ctx.lineTo(820, 272);
      ctx.closePath();
      ctx.fill();
    } else {
      // 나무 숲 실루엣
      for (let i = 0; i < 9; i++) {
        const bx = 30 + i * 112 + (i % 2) * 20;
        ctx.beginPath();
        ctx.arc(bx, 335, 34, 0, Math.PI * 2);
        ctx.arc(bx + 26, 350, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 땅
    const gr = ctx.createLinearGradient(0, 360, 0, VH);
    gr.addColorStop(0, p.battleGround[0]);
    gr.addColorStop(1, p.battleGround[1]);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 368, VW, VH - 368);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 368, VW, 4);

    // 발판 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(668, 448, 160, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(262, 500, 128, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // 풀숲 장식
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const gx = 20 + i * 70 + ((i * 37) % 30);
      const gy = 600 - ((i * 53) % 34);
      const wob = Math.sin(time * 2 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + wob, gy - 9, gx + wob * 2, gy - 16);
      ctx.moveTo(gx + 6, gy);
      ctx.quadraticCurveTo(gx + 8 - wob, gy - 7, gx + 6 - wob * 2, gy - 12);
      ctx.stroke();
    }
  }

  function drawHeroBattle(ctx, cx, by, time, hop) {
    const L = RG.DATA.LOOK.player;
    const bob = Math.sin(time * 2.6) * 3;
    const y0 = by - (hop || 0);
    ctx.save();
    ctx.translate(cx, y0);

    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    // 지팡이 (뒤쪽)
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(42, -104);
    ctx.stroke();
    ctx.fillStyle = '#ffd447';
    ctx.beginPath();
    ctx.arc(41, -112, 12, 0, Math.PI * 2);
    ctx.fill();
    drawGlow(ctx, 41, -112, 30, 'rgba(255,236,140,0.7)', 0.55 + 0.2 * Math.sin(time * 4));

    // 다리
    ctx.fillStyle = L.bottom;
    roundRect(ctx, -25, -34, 20, 34, 8);
    ctx.fill();
    roundRect(ctx, 5, -34, 20, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#1d2740';
    roundRect(ctx, -27, -12, 24, 12, 5);
    ctx.fill();
    roundRect(ctx, 3, -12, 24, 12, 5);
    ctx.fill();

    // 몸통
    ctx.fillStyle = L.shirt;
    roundRect(ctx, -32, -88, 64, 60, 18);
    ctx.fill();
    ctx.fillStyle = L.shirt2;
    roundRect(ctx, -32, -48, 64, 20, 10);
    ctx.fill();
    // 배지 & 벨트
    ctx.fillStyle = L.accent;
    ctx.beginPath();
    ctx.arc(-14, -68, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2530';
    ctx.font = 'bold 10px "Noto Sans KR",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', -14, -67);
    ctx.fillStyle = '#1d2740';
    ctx.fillRect(-32, -44, 64, 6);

    // 왼팔
    ctx.fillStyle = L.shirt2;
    roundRect(ctx, -44, -82, 16, 42, 8);
    ctx.fill();
    ctx.fillStyle = L.skin;
    ctx.beginPath();
    ctx.arc(-36, -36, 9, 0, Math.PI * 2);
    ctx.fill();
    // 오른팔 (지팡이를 잡음)
    ctx.fillStyle = L.shirt2;
    roundRect(ctx, 28, -84, 16, 42, 8);
    ctx.fill();
    ctx.fillStyle = L.skin;
    ctx.beginPath();
    ctx.arc(38, -40, 9, 0, Math.PI * 2);
    ctx.fill();

    // 머리
    ctx.fillStyle = L.skin;
    ctx.beginPath();
    ctx.arc(0, -110, 24, 0, Math.PI * 2);
    ctx.fill();
    // 머리카락
    ctx.fillStyle = L.hair;
    ctx.beginPath();
    ctx.arc(0, -112, 25, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(22, -108);
    ctx.quadraticCurveTo(8, -120, -22, -106);
    ctx.closePath();
    ctx.fill();
    // 눈
    ctx.fillStyle = '#2b2530';
    ctx.beginPath();
    ctx.ellipse(-8, -108, 3.4, 4.6, 0, 0, Math.PI * 2);
    ctx.ellipse(8, -108, 3.4, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-9, -110, 1.5, 0, Math.PI * 2);
    ctx.arc(7, -110, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // 볼 & 입
    ctx.fillStyle = 'rgba(255,150,130,0.55)';
    ctx.beginPath();
    ctx.arc(-14, -99, 4, 0, Math.PI * 2);
    ctx.arc(14, -99, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a3a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -100, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  function drawBattle(ctx, G, time) {
    const b = G.battle;
    if (!b) return;
    const zone = RG.DATA.ZONES[b.zoneId];
    const mon = b.mon;
    const p = zone.palette;
    const nowMs = time * 1000;

    ctx.save();
    // 화면 흔들림
    if (b.shake) {
      const k = 1 - (nowMs - b.shake.t0) / b.shake.dur;
      if (k > 0) {
        const m = b.shake.mag * k;
        ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
      }
    }

    drawBattleBackground(ctx, zone, time);

    // 영웅 이동(돌진)
    let heroDx = 0;
    let enemyDx = 0;
    if (b.lunge) {
      const prog = (nowMs - b.lunge.t0) / b.lunge.dur;
      if (prog >= 0 && prog <= 1) {
        const ease = Math.sin(Math.min(1, prog) * Math.PI);
        if (b.lunge.side === 'hero') heroDx = ease * (b.lunge.dist || 90);
        else enemyDx = -ease * (b.lunge.dist || 90);
      }
    }

    // 영웅
    const heroBlink = nowMs < (b.blinkHeroUntil || 0) && Math.floor(nowMs / 70) % 2 === 0;
    if (!heroBlink) drawHeroBattle(ctx, 262 + heroDx, 500, time, heroDx * 0.08);

    // 적
    const enemyBlink = nowMs < (b.blinkEnemyUntil || 0) && Math.floor(nowMs / 70) % 2 === 0;
    const enemyBaseY = 448;
    if (!enemyBlink) {
      drawMonsterSprite(ctx, mon, 668 + enemyDx, enemyBaseY, time, mon.bscale || 2.6);
      // 적 발밑 링
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(668 + enemyDx, enemyBaseY + 4, 96, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawAmbient(ctx, zone.id, time, 'battle');

    // FX
    const enemyAnchor = { x: 668, y: 250 };
    const heroAnchor = { x: 262, y: 330 };
    (b.fx || []).forEach(function (f) {
      const age = (nowMs - f.t0) / f.dur;
      if (age < 0 || age > 1) return;
      const a = f.side === 'enemy' ? enemyAnchor : heroAnchor;
      if (f.type === 'dmg') {
        const y = a.y - age * 70 - (f.side === 'enemy' ? 60 : 0);
        const alpha = age < 0.75 ? 1 : 1 - (age - 0.75) / 0.25;
        const scale = age < 0.15 ? 1.5 - age * 3 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(a.x + (f.jitter || 0), y);
        ctx.scale(scale, scale);
        ctx.font = 'bold ' + (f.crit ? 46 : 36) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(30,24,40,0.9)';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color || (f.crit ? '#ffe066' : '#ffffff');
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      } else if (f.type === 'slash') {
        const cx = a.x + (f.side === 'enemy' ? 0 : 0);
        const cy = f.side === 'enemy' ? 330 : 400;
        const len = f.side === 'enemy' ? 150 : 110;
        ctx.save();
        ctx.globalAlpha = 1 - age;
        ctx.strokeStyle = f.color || '#ffffff';
        ctx.lineWidth = 8 * (1 - age * 0.5);
        ctx.lineCap = 'round';
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.moveTo(cx - len / 2, cy - len / 3 + i * len * 0.55);
          ctx.lineTo(cx + len / 2, cy + len / 3 - i * len * 0.55 - len * 0.1);
          ctx.stroke();
        }
        ctx.restore();
      } else if (f.type === 'heal') {
        ctx.save();
        ctx.globalAlpha = 1 - age;
        ctx.fillStyle = '#8ff0a8';
        for (let i = 0; i < 6; i++) {
          const hx = a.x - 60 + i * 24 + Math.sin(i * 2) * 8;
          const hy = a.y + 90 - age * 110 - (i % 3) * 16;
          ctx.fillRect(hx - 2.5, hy - 9, 5, 18);
          ctx.fillRect(hx - 9, hy - 2.5, 18, 5);
        }
        ctx.restore();
      } else if (f.type === 'ring') {
        ctx.save();
        ctx.globalAlpha = 1 - age;
        ctx.strokeStyle = f.color || '#ffffff';
        ctx.lineWidth = 6 * (1 - age);
        ctx.beginPath();
        ctx.ellipse(a.x, a.y + 60, 40 + age * 170, 16 + age * 50, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    });

    drawVignette(ctx);
    ctx.restore();
  }

  RG.Render = {
    drawOverworld: drawOverworld,
    drawBattle: drawBattle,
    drawTile: drawTile
  };
})();
