/* =====================================================================
   리부트 김해 2025 — 게임 본체
   상태 · 입력 · 이동 · 대화 · 퀘스트 · 전투 · 상점 · 저장/불러오기 · 엔딩
   ===================================================================== */
(function () {
  'use strict';
  const RG = window.RG;
  const D = RG.DATA;
  const TILE = RG.TILE;
  const VW = 960;
  const VH = 640;
  const SAVE_KEY = 'reboot-gimhae-save-v1';
  const SOUND_KEY = 'reboot-gimhae-sound';
  const SOLID = new Set(['w', 't', 'x', 'h', 'r', 'd', 'k', 'm']);

  const $ = function (id) { return document.getElementById(id); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const now = function () { return performance.now(); };

  /* ------------------------------------------------------------------
     상태
     ------------------------------------------------------------------ */
  const G = {
    screen: 'title',
    zoneId: 'gusan',
    player: {
      x: 0, y: 0, dir: 'down', moving: false, animT: 0,
      lvl: 1, xp: 0, hp: 60, mp: 18, gold: 60,
      maxHp: 60, maxMp: 18, atk: 10, def: 5
    },
    quests: makeQuests(),
    items: {},
    flags: { spring: false, lantern: false, fountain: false, memorial: false, boss: false, endingSeen: false, chests: {} },
    soundOn: true,
    stats: { wins: 0, playTime: 0 },
    monsters: {},
    camera: { x: 0, y: 0 },
    keys: { up: false, down: false, left: false, right: false },
    dialogue: null,
    battle: null,
    transitioning: false,
    portalCooldownUntil: 0,
    immunityUntil: 0,
    menuTab: 'quest',
    shopId: null
  };
  RG.G = G;

  let ctx = null;
  let toastTimer = null;
  let lastTs = 0;

  function makeQuests() {
    return {
      gusan: { stage: 0, kills: 0 },
      bonghwang: { stage: 0, kills: 0 },
      yeonji: { stage: 0, kills: 0 },
      suro: { stage: 0, kills: 0 }
    };
  }

  function statsFor(lvl) {
    return {
      maxHp: 60 + (lvl - 1) * 14,
      maxMp: 18 + (lvl - 1) * 5,
      atk: 10 + (lvl - 1) * 3,
      def: 5 + (lvl - 1) * 2
    };
  }
  function xpToNext(lvl) { return 35 + (lvl - 1) * 25; }

  function applyStats(p) {
    const s = statsFor(p.lvl);
    p.maxHp = s.maxHp; p.maxMp = s.maxMp; p.atk = s.atk; p.def = s.def;
  }

  function currentZone() { return D.ZONES[G.zoneId]; }
  function recovery() {
    return D.QUEST_ORDER.reduce(function (acc, z) {
      return acc + (G.quests[z] && G.quests[z].stage === 4 ? 25 : 0);
    }, 0);
  }

  /* ------------------------------------------------------------------
     새 게임 / 화면 전환
     ------------------------------------------------------------------ */
  function initNewGame() {
    G.zoneId = 'gusan';
    const p = G.player;
    p.lvl = 1; p.xp = 0; p.gold = 60;
    applyStats(p);
    p.hp = p.maxHp; p.mp = p.maxMp;
    p.dir = 'down'; p.moving = false; p.animT = 0;
    const sp = D.ZONES.gusan.spawnPoint;
    p.x = sp.x * TILE + 16;
    p.y = sp.y * TILE + 22;
    G.quests = makeQuests();
    G.items = { water: 2, tea: 1 };
    G.flags = { spring: false, lantern: false, fountain: false, memorial: false, boss: false, endingSeen: false, chests: {} };
    G.stats = { wins: 0, playTime: 0 };
    G.monsters = {};
    initZoneMonsters('gusan');
    G.battle = null;
    G.dialogue = null;
    G.portalCooldownUntil = 0;
    G.immunityUntil = 0;
    snapCamera();
    updateHud();
  }

  function setScreen(name) {
    G.screen = name;
    document.body.dataset.screen = name;
  }

  function hideAllModals() {
    ['titleScreen', 'helpModal', 'menuModal', 'shopModal', 'endingScreen'].forEach(function (id) {
      $(id).classList.add('hidden');
    });
  }

  function anyModalOpen() {
    return ['menuModal', 'shopModal', 'helpModal'].some(function (id) {
      return !$(id).classList.contains('hidden');
    });
  }

  /* ------------------------------------------------------------------
     토스트 · 페이드
     ------------------------------------------------------------------ */
  function toast(text, ms) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2600);
  }

  function fadeSwitch(cb, hold) {
    if (G.transitioning) return;
    G.transitioning = true;
    $('transition').classList.add('on');
    setTimeout(function () {
      try { cb(); } finally {
        setTimeout(function () {
          $('transition').classList.remove('on');
          G.transitioning = false;
        }, hold || 150);
      }
    }, 290);
  }

  /* ------------------------------------------------------------------
     HUD
     ------------------------------------------------------------------ */
  function updateHud() {
    const p = G.player;
    $('zoneName').textContent = D.ZONES[G.zoneId] ? D.ZONES[G.zoneId].name : '';
    const rec = recovery();
    $('recoveryFill').style.width = rec + '%';
    $('recoveryPct').textContent = rec + '%';
    $('hudLevel').textContent = 'Lv.' + p.lvl;
    $('hudHpFill').style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%';
    $('hudHpText').textContent = Math.ceil(p.hp) + '/' + p.maxHp;
    $('hudMpFill').style.width = clamp(p.mp / p.maxMp * 100, 0, 100) + '%';
    $('hudMpText').textContent = Math.ceil(p.mp) + '/' + p.maxMp;
    $('hudGold').textContent = '🪙 ' + p.gold;
    $('btnSound').textContent = G.soundOn ? '🔊' : '🔇';
    const hasNew = D.QUEST_ORDER.some(function (z) {
      return G.quests[z].stage === 1 || G.quests[z].stage === 2 || G.quests[z].stage === 3;
    });
    $('btnQuest').classList.toggle('has-new', hasNew);
  }

  /* ------------------------------------------------------------------
     충돌 · 카메라
     ------------------------------------------------------------------ */
  function feetBlocked(x, y) {
    const zone = currentZone();
    const pts = [[x - 7, y - 2], [x + 7, y - 2], [x - 7, y - 9], [x + 7, y - 9], [x, y - 2], [x, y - 9]];
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0];
      const py = pts[i][1];
      const tx = Math.floor(px / TILE);
      const ty = Math.floor(py / TILE);
      if (tx < 0 || ty < 0 || ty >= zone.rows.length || tx >= zone.rows[0].length) return true;
      if (SOLID.has(zone.rows[ty][tx])) return true;
    }
    for (let i = 0; i < zone.npcs.length; i++) {
      const n = zone.npcs[i];
      const nx = n.x * TILE + 16;
      const ny = n.y * TILE + 22;
      if (Math.abs(x - nx) < 15 && Math.abs(y - ny) < 15) return true;
    }
    for (let i = 0; i < zone.objects.length; i++) {
      const o = zone.objects[i];
      if (!o.solid) continue;
      const ox = o.x * TILE;
      const oy = o.y * TILE;
      if (x + 7 > ox + 3 && x - 7 < ox + 29 && y - 2 > oy + 4 && y - 9 < oy + 29) return true;
    }
    return false;
  }

  function updateCamera() {
    const zone = currentZone();
    const mw = zone.rows[0].length * TILE;
    const mh = zone.rows.length * TILE;
    const p = G.player;
    let cx = p.x - VW / 2;
    let cy = p.y - VH / 2 - 12;
    cx = clamp(cx, 0, Math.max(0, mw - VW));
    cy = clamp(cy, 0, Math.max(0, mh - VH));
    G.camera.x = cx;
    G.camera.y = cy;
  }
  function snapCamera() { updateCamera(); }

  /* ------------------------------------------------------------------
     대화 시스템
     ------------------------------------------------------------------ */
  function startDialogue(opts) {
    const lines = (opts.lines || []).map(function (l) {
      return (typeof l === 'string') ? { s: '', t: l } : l;
    }).filter(function (l) { return l && l.t; });
    if (!lines.length) {
      if (opts.onEnd) opts.onEnd();
      return;
    }
    G.keys.up = G.keys.down = G.keys.left = G.keys.right = false;
    G.player.moving = false;
    G.dialogue = {
      lines: lines,
      idx: 0,
      chars: 0,
      lastRendered: -1,
      choices: opts.choices || null,
      choicesShown: false,
      onEnd: opts.onEnd || null
    };
    $('dialogue').classList.remove('hidden');
    $('dlgChoices').innerHTML = '';
    showDialogueLine();
  }

  function showDialogueLine() {
    const d = G.dialogue;
    if (!d) return;
    const line = d.lines[d.idx];
    $('dlgSpeaker').textContent = line.s || '';
    $('dlgText').textContent = '';
    $('dlgNext').classList.add('hidden');
    $('dlgChoices').innerHTML = '';
    d.chars = 0;
    d.lastRendered = -1;
    d.choicesShown = false;
  }

  function updateDialogue(dt) {
    const d = G.dialogue;
    if (!d) return;
    const line = d.lines[d.idx];
    if (!line) return;
    const full = line.t.length;
    if (d.chars < full) {
      d.chars = Math.min(full, d.chars + dt * 46);
      const n = Math.floor(d.chars);
      if (n !== d.lastRendered) {
        d.lastRendered = n;
        $('dlgText').textContent = line.t.slice(0, n);
      }
    }
    if (d.chars >= full) finishLine(d);
  }

  function finishLine(d) {
    const line = d.lines[d.idx];
    if (d.lastRendered !== line.t.length) {
      $('dlgText').textContent = line.t;
      d.lastRendered = line.t.length;
    }
    const isLast = d.idx === d.lines.length - 1;
    if (isLast && d.choices && d.choices.length) {
      if (!d.choicesShown) {
        d.choicesShown = true;
        $('dlgNext').classList.add('hidden');
        renderChoices(d);
      }
    } else if (!d.choicesShown) {
      $('dlgNext').classList.remove('hidden');
    }
  }

  function renderChoices(d) {
    const wrap = $('dlgChoices');
    wrap.innerHTML = '';
    d.choices.forEach(function (c) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-btn';
      b.textContent = c.label;
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        RG.Audio.play('confirm');
        const fn = c.fn;
        endDialogue(false);
        if (fn) fn();
      });
      wrap.appendChild(b);
    });
  }

  function advanceDialogue() {
    const d = G.dialogue;
    if (!d) return;
    const line = d.lines[d.idx];
    if (!line) return;
    if (d.chars < line.t.length) {
      d.chars = line.t.length;
      return;
    }
    if (d.choicesShown) return;
    if (d.idx < d.lines.length - 1) {
      d.idx++;
      showDialogueLine();
      RG.Audio.play('blip');
    } else {
      endDialogue();
    }
  }

  function endDialogue(runCallback) {
    const d = G.dialogue;
    if (!d) return;
    G.dialogue = null;
    $('dialogue').classList.add('hidden');
    $('dlgChoices').innerHTML = '';
    if (runCallback !== false && d.onEnd) d.onEnd();
  }

  /* ------------------------------------------------------------------
     몬스터 (필드)
     ------------------------------------------------------------------ */
  function initZoneMonsters(zid) {
    if (G.monsters[zid]) return;
    const zone = D.ZONES[zid];
    G.monsters[zid] = zone.spawns.map(function (s, i) {
      return {
        uid: zid + '_' + i,
        enemyId: s.enemy,
        hx: s.x * TILE + 16, hy: s.y * TILE + 20,
        x: s.x * TILE + 16, y: s.y * TILE + 20,
        tx: s.x * TILE + 16, ty: s.y * TILE + 20,
        alive: true, respawnAt: 0, nextWander: 0, seed: i * 1.7 + 0.5
      };
    });
  }

  function canWalkMonster(x, y) {
    const zone = currentZone();
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || ty >= zone.rows.length || tx >= zone.rows[0].length) return false;
    return !SOLID.has(zone.rows[ty][tx]);
  }

  function updateMonsters(dt, ms) {
    const list = G.monsters[G.zoneId] || [];
    const p = G.player;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (!m.alive) {
        if (ms >= m.respawnAt) {
          const dx = m.hx - p.x;
          const dy = m.hy - p.y;
          if (dx * dx + dy * dy > 80 * 80) {
            m.alive = true; m.x = m.hx; m.y = m.hy; m.tx = m.hx; m.ty = m.hy;
          } else {
            m.respawnAt = ms + 1500;
          }
        }
        continue;
      }
      if (ms >= m.nextWander) {
        m.nextWander = ms + 1600 + Math.random() * 2300;
        const htx = Math.floor(m.hx / TILE);
        const hty = Math.floor(m.hy / TILE);
        for (let tries = 0; tries < 8; tries++) {
          const dxT = Math.round(Math.random() * 4 - 2);
          const dyT = Math.round(Math.random() * 4 - 2);
          const nx = (htx + dxT) * TILE + 16;
          const ny = (hty + dyT) * TILE + 20;
          if (Math.abs(dxT) > 2 || Math.abs(dyT) > 2) continue;
          if (canWalkMonster(nx, ny)) { m.tx = nx; m.ty = ny; break; }
        }
      }
      const dx = m.tx - m.x;
      const dy = m.ty - m.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        const sp = 40 * dt;
        const step = Math.min(sp, d);
        const nx = m.x + dx / d * step;
        const ny = m.y + dy / d * step;
        if (canWalkMonster(nx, ny)) { m.x = nx; m.y = ny; }
        else { m.tx = m.x; m.ty = m.y; }
      }
    }
  }

  function checkMonsterContact() {
    if (G.screen !== 'overworld' || G.dialogue || G.transitioning) return;
    if (now() < G.immunityUntil) return;
    const list = G.monsters[G.zoneId] || [];
    const p = G.player;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (!m.alive) continue;
      const dx = m.x - p.x;
      const dy = (m.y - 4) - (p.y - 8);
      if (dx * dx + dy * dy < 23 * 23) {
        startBattle(m.enemyId, { mapRef: m });
        return;
      }
    }
  }

  /* ------------------------------------------------------------------
     지역 이동
     ------------------------------------------------------------------ */
  function travel(portal) {
    if (G.transitioning) return;
    G.portalCooldownUntil = now() + 1300;
    RG.Audio.play('door');
    fadeSwitch(function () {
      G.zoneId = portal.to;
      initZoneMonsters(portal.to);
      const p = G.player;
      p.x = portal.spawn.x * TILE + 16;
      p.y = portal.spawn.y * TILE + 22;
      p.dir = portal.spawn.dir || 'down';
      p.moving = false;
      G.keys.up = G.keys.down = G.keys.left = G.keys.right = false;
      snapCamera();
      updateHud();
      toast(D.ZONES[portal.to].name + '에 도착했다');
      autosave();
    }, 180);
  }

  function checkPortals() {
    if (now() < G.portalCooldownUntil || G.transitioning) return;
    const zone = currentZone();
    const p = G.player;
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor((p.y - 6) / TILE);
    for (let i = 0; i < zone.portals.length; i++) {
      const portal = zone.portals[i];
      const r = portal.rect;
      if (tx >= r[0] && tx <= r[2] && ty >= r[1] && ty <= r[3]) {
        travel(portal);
        return;
      }
    }
  }

  /* ------------------------------------------------------------------
     조사 · 대화 · 퀘스트
     ------------------------------------------------------------------ */
  function pressAction() {
    if (anyModalOpen()) return;
    if (G.screen !== 'overworld') return;
    if (G.transitioning) return;
    if (!G.dialogue) RG.Audio.unlock();
    if (G.dialogue) { advanceDialogue(); return; }
    tryInteract();
  }

  function tryInteract() {
    const zone = currentZone();
    const p = G.player;
    const cands = [];
    zone.npcs.forEach(function (n) {
      cands.push({ type: 'npc', ref: n, x: n.x * TILE + 16, y: n.y * TILE + 20 });
    });
    zone.objects.forEach(function (o) {
      if (o.kind === 'lamp') return;
      cands.push({ type: 'obj', ref: o, x: o.x * TILE + 16, y: o.y * TILE + 22 });
    });
    const fdx = p.dir === 'left' ? -1 : p.dir === 'right' ? 1 : 0;
    const fdy = p.dir === 'up' ? -1 : p.dir === 'down' ? 1 : 0;
    let best = null;
    let bestScore = 1e9;
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      const dx = c.x - p.x;
      const dy = c.y - (p.y - 8);
      const d = Math.hypot(dx, dy);
      if (d > 56) continue;
      const dot = (dx * fdx + dy * fdy) / (d || 1);
      const score = d - dot * 14;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    if (!best) return;
    if (best.type === 'npc') talkToNpc(best.ref);
    else useObject(best.ref);
  }

  function talkToNpc(npc) {
    const quest = D.QUESTS[G.zoneId];
    if (npc.role === 'giver') { talkGiver(npc, quest); return; }
    if (npc.role === 'shop') {
      startDialogue({
        lines: [{ s: npc.name, t: (npc.lines && npc.lines[0]) || '어서 오세요!' }],
        choices: [
          { label: '🛒 상점 보기', fn: function () { openShop(npc.shopId); } },
          { label: '그냥 간다', fn: function () {} }
        ]
      });
      return;
    }
    if (npc.role === 'restshop') {
      startDialogue({
        lines: [{ s: npc.name, t: (npc.lines && npc.lines[0]) || '어서 오세요!' }],
        choices: [
          { label: '🍜 라면 한 그릇 먹기 (HP·MP 회복)', fn: function () { healAtNpc(npc); } },
          { label: '🛒 물건 사기', fn: function () { openShop(npc.shopId); } },
          { label: '그냥 간다', fn: function () {} }
        ]
      });
      return;
    }
    const q = G.quests[G.zoneId];
    const done = q.stage === 4;
    const src = (done && npc.linesDone) ? npc.linesDone : (npc.lines || ['...']);
    startDialogue({ lines: src.map(function (t) { return { s: npc.name, t: t }; }) });
  }

  function healAtNpc(npc) {
    const p = G.player;
    if (p.hp >= p.maxHp && p.mp >= p.maxMp) {
      startDialogue({ lines: [{ s: npc.name, t: '어머, 기운이 넘치는데? 배가 고프면 언제든 라면 먹으러 오렴!' }] });
      return;
    }
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    RG.Audio.play('heal');
    updateHud();
    autosave();
    startDialogue({
      lines: [
        { s: npc.name, t: '따뜻한 국물 라면 한 그릇! 몸속까지 녹는다~ 기운이 다 났지? 힘내!' },
        { s: '', t: 'HP와 MP가 가득 회복되었다.' }
      ]
    });
  }

  function talkGiver(npc, quest) {
    const zid = G.zoneId;
    const q = G.quests[zid];
    const S = function (t) { return { s: npc.name, t: t }; };
    if (q.stage === 0) {
      startDialogue({
        lines: quest.intro,
        onEnd: function () {
          q.stage = 1;
          RG.Audio.play('quest');
          toast('새 퀘스트: 「' + quest.title + '」', 3000);
          updateHud();
          autosave();
        }
      });
    } else if (q.stage === 1) {
      const lines = [S('「' + quest.title + '」 진행 중 — ' + quest.monsterName + ' 처치 (' + q.kills + '/' + quest.needKills + ')')];
      quest.progress.forEach(function (t) { lines.push(S(t)); });
      startDialogue({ lines: lines });
    } else if (q.stage === 2) {
      startDialogue({ lines: quest.ready.map(S) });
    } else if (q.stage === 3) {
      startDialogue({
        lines: quest.turnIn.map(S),
        onEnd: function () { completeQuest(zid); }
      });
    } else {
      if (zid === 'suro') {
        startDialogue({
          lines: quest.done.map(S),
          choices: [
            { label: "🎵 '김해의 노래' 다시 보기", fn: function () { showEnding(true); } },
            { label: '돌아가기', fn: function () {} }
          ]
        });
      } else {
        startDialogue({ lines: quest.done.map(S) });
      }
    }
  }

  function completeQuest(zid) {
    const q = G.quests[zid];
    const quest = D.QUESTS[zid];
    if (q.stage !== 3) return;
    q.stage = 4;
    gainXp(quest.reward.xp, true);
    gainGold(quest.reward.gold);
    addItem(quest.reward.item, 1);
    RG.Audio.play('fanfare');
    updateHud();
    const rec = recovery();
    toast('김해 회복도 ' + rec + '% 달성! ' + quest.reward.badgeName + ' 획득', 3800);
    autosave();
    if (rec >= 100 && !G.flags.endingSeen) {
      G.flags.endingSeen = true;
      setTimeout(function () { showEnding(false); }, 1000);
    }
  }

  function useObject(obj) {
    const zid = G.zoneId;
    const quest = D.QUESTS[zid];
    const q = G.quests[zid];
    const S = function (t) { return { s: '', t: t }; };

    if (obj.kind === 'sign') {
      startDialogue({ lines: obj.text.map(S) });
      return;
    }

    if (obj.kind === 'chest') {
      if (G.flags.chests[obj.id]) {
        startDialogue({ lines: [S('상자는 텅 비어 있다.')] });
        return;
      }
      G.flags.chests[obj.id] = true;
      RG.Audio.play('chest');
      let got = '';
      if (obj.loot.item) {
        addItem(obj.loot.item, obj.loot.n || 1);
        got = D.ITEMS[obj.loot.item].name + ' ×' + (obj.loot.n || 1);
      }
      if (obj.loot.gold) {
        gainGold(obj.loot.gold);
        got = obj.loot.gold + ' 잼';
      }
      updateHud();
      autosave();
      startDialogue({ lines: [S('상자를 열었다! ' + got + ' 획득!')] });
      return;
    }

    if (obj.kind === 'bench') {
      const p = G.player;
      const base = obj.restText || '잠시 쉬었다.';
      if (p.hp >= p.maxHp && p.mp >= p.maxMp) {
        startDialogue({ lines: [S(base + ' (이미 기운이 넘친다)')] });
        return;
      }
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      RG.Audio.play('heal');
      updateHud();
      autosave();
      startDialogue({ lines: [S(base + ' HP와 MP가 가득 찼다!')] });
      return;
    }

    if (obj.kind === 'spring') {
      if (q.stage === 2) {
        q.stage = 3;
        RG.Audio.play('quest');
        toast('샘터에 맑은 물이 차오른다! 이장 순덕에게 보고하자', 3400);
        updateHud();
        autosave();
        startDialogue({ lines: [S(quest.objectiveDoneText)] });
      } else if (q.stage === 1) {
        startDialogue({ lines: [S('샘터의 물이 회색 안개에 흐려져 있다. 먼저 안개 두더지들을 쫓아내야 할 것 같다. (' + q.kills + '/' + quest.needKills + ')')] });
      } else if (q.stage === 0) {
        startDialogue({ lines: [S('연못가에 샘터가 있다. 맑은 물이 솟아나지만 수로가 막혀 논으로 흐르지 못한다. 마을 회관 앞의 이장님을 만나 보자.')] });
      } else if (q.stage === 3) {
        startDialogue({ lines: [S('물이 논으로 흐르고 있다. 이장 순덕에게 보고하자.')] });
      } else {
        startDialogue({ lines: [S('샘터의 물이 맑게 솟아난다.')] });
      }
      return;
    }

    if (obj.kind === 'lantern') {
      if (q.stage === 2) {
        q.stage = 3;
        G.flags.lantern = true;
        RG.Audio.play('quest');
        toast('봉황 등불에 불이 밝혀졌다! 상인회장에게 보고하자', 3400);
        updateHud();
        autosave();
        startDialogue({ lines: [S(quest.objectiveDoneText)] });
      } else if (q.stage === 1) {
        startDialogue({ lines: [S('봉황 등불은 꺼져 있다. 먼저 무기력 그림자들을 몰아내야 불을 밝힐 수 있을 것 같다. (' + q.kills + '/' + quest.needKills + ')')] });
      } else if (q.stage === 0) {
        startDialogue({ lines: [S('불이 꺼진 봉황 등불. 광장 북쪽의 상인회장을 만나 보자.')] });
      } else if (q.stage === 3) {
        startDialogue({ lines: [S('봉황 등불이 환하게 빛나고 있다. 상인회장에게 보고하자.')] });
      } else {
        startDialogue({ lines: [S('봉황 등불이 골목을 따뜻하게 비춘다.')] });
      }
      return;
    }

    if (obj.kind === 'fountain') {
      if (q.stage === 2) {
        q.stage = 3;
        G.flags.fountain = true;
        RG.Audio.play('quest');
        toast('정화 분수가 가동되었다! 한별에게 보고하자', 3400);
        updateHud();
        autosave();
        startDialogue({ lines: [S(quest.objectiveDoneText)] });
      } else if (q.stage === 1) {
        startDialogue({ lines: [S('정화 분수는 멈춰 있다. 먼저 녹조 괴물들을 정화해야 한다. (' + q.kills + '/' + quest.needKills + ')')] });
      } else if (q.stage === 0) {
        startDialogue({ lines: [S('호수 한가운데 정화 분수가 멈춰 있다. 북쪽 호숫가의 생태 해설사 한별을 만나 보자.')] });
      } else if (q.stage === 3) {
        startDialogue({ lines: [S('분수가 힘차게 물을 뿜고 있다. 한별에게 보고하자.')] });
      } else {
        startDialogue({ lines: [S('정화 분수가 반짝이며 맑은 물을 뿜어낸다.')] });
      }
      return;
    }

    if (obj.kind === 'memorial') {
      if (q.stage === 2) {
        G.items.shard = 0;
        startDialogue({
          lines: D.QUESTS.suro.memorialLines,
          onEnd: function () {
            updateHud();
            startBattle('boss', { boss: true });
          }
        });
      } else if (q.stage === 1) {
        startDialogue({ lines: [S('기억비는 차갑게 식어 있다. 기억의 불씨가 더 필요하다. (' + q.kills + '/' + quest.needKills + ')\n가야 망령을 정화해 불씨를 모으자.')] });
      } else if (q.stage === 0) {
        startDialogue({ lines: [S('차갑게 식은 기억비. 광장 남쪽의 가야 수호자 서하를 만나 보자.')] });
      } else if (q.stage === 3) {
        startDialogue({ lines: [S('기억비가 황금빛으로 빛난다. 가야 수호자 서하에게 보고하자.')] });
      } else {
        startDialogue({
          lines: [S('기억비가 환하게 빛나며 김해의 기억이 살아 숨 쉰다.')],
          choices: [
            { label: "🎵 '김해의 노래' 다시 보기", fn: function () { showEnding(true); } },
            { label: '돌아가기', fn: function () {} }
          ]
        });
      }
      return;
    }
  }

  /* ------------------------------------------------------------------
     아이템 · 경험치
     ------------------------------------------------------------------ */
  function addItem(id, n) {
    if (!D.ITEMS[id]) return;
    G.items[id] = (G.items[id] || 0) + (n || 1);
    updateHud();
  }

  function gainGold(n) {
    G.player.gold += n;
    updateHud();
  }

  function gainXp(n, deferNotice) {
    const p = G.player;
    p.xp += n;
    let levelUps = 0;
    let newSkill = null;
    while (p.xp >= xpToNext(p.lvl) && p.lvl < 30) {
      p.xp -= xpToNext(p.lvl);
      p.lvl++;
      levelUps++;
      applyStats(p);
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      const sk = D.SKILLS.find(function (s) { return s.lvl === p.lvl; });
      if (sk) newSkill = sk;
    }
    if (levelUps > 0) {
      RG.Audio.play('levelup');
      if (!deferNotice) toast('레벨 업! Lv.' + p.lvl + (newSkill ? ' — ' + newSkill.name + ' 해금!' : ''), 3400);
    }
    updateHud();
    return { levelUps: levelUps, newSkill: newSkill };
  }

  function useConsumableField(id) {
    const it = D.ITEMS[id];
    const p = G.player;
    if (!it || it.kind !== 'consumable' || !(G.items[id] > 0)) return;
    let msg = '';
    if (it.healHp && p.hp < p.maxHp) {
      const h = Math.min(it.healHp, p.maxHp - p.hp);
      p.hp += h;
      msg += 'HP +' + h;
    }
    if (it.healMp && p.mp < p.maxMp) {
      const h = Math.min(it.healMp, p.maxMp - p.mp);
      p.mp += h;
      msg += (msg ? ', ' : '') + 'MP +' + h;
    }
    if (!msg) return;
    G.items[id]--;
    RG.Audio.play('heal');
    toast(it.name + ' 사용 — ' + msg, 2200);
    updateHud();
    autosave();
    renderMenu();
  }

  /* ------------------------------------------------------------------
     전투
     ------------------------------------------------------------------ */
  function calcDamage(atk, def, mult) {
    const base = Math.max(1, atk * mult - def * 0.6);
    const roll = 0.9 + Math.random() * 0.2;
    const crit = mult <= 1.0 && Math.random() < 0.08;
    return { dmg: Math.max(1, Math.round(base * roll * (crit ? 1.5 : 1))), crit: crit };
  }

  function bTimer(fn, ms) {
    const b = G.battle;
    if (!b) return;
    const id = setTimeout(function () { if (G.battle === b) fn(); }, ms);
    b.timers.push(id);
  }

  function flashScreen(color) {
    const el = $('hitFlash');
    if (!el) return;
    el.style.background = color || 'rgba(255,255,255,0.85)';
    el.classList.add('on');
    setTimeout(function () { el.classList.remove('on'); }, 90);
  }

  function startBattle(enemyId, opts) {
    opts = opts || {};
    const mon = D.MONSTERS[enemyId];
    if (!mon) return;
    flashScreen('rgba(255,255,255,0.8)');
    setScreen('battle');
    G.keys.up = G.keys.down = G.keys.left = G.keys.right = false;
    G.player.moving = false;
    G.battle = {
      enemyId: enemyId,
      mon: mon,
      hp: mon.hp,
      maxHp: mon.hp,
      zoneId: G.zoneId,
      isBoss: !!mon.boss,
      mapRef: opts.mapRef || null,
      turn: 'busy',
      sub: null,
      fx: [],
      lunge: null,
      shake: null,
      blinkEnemyUntil: 0,
      blinkHeroUntil: 0,
      log: '',
      prompt: '',
      timers: [],
      startedAt: now()
    };
    $('enemyBanner').classList.remove('hidden');
    $('battleUI').classList.remove('hidden');
    $('battleSubmenu').classList.add('hidden');
    $('enemyName').textContent = mon.name;
    updateBattleUi();
    setBattleLog(mon.name + ' 등장!');
    RG.Audio.play('encounter');
    bTimer(function () {
      if (!G.battle) return;
      G.battle.turn = 'menu';
      updateBattleUi();
    }, 700);
  }

  function setBattleLog(text) {
    if (!G.battle) return;
    G.battle.log = text;
    updateBattleUi();
  }

  function battleNotice(msg) {
    const b = G.battle;
    if (!b) return;
    b.prompt = msg;
    updateBattleUi();
    bTimer(function () {
      if (G.battle === b && b.turn === 'menu' && !b.sub) {
        b.prompt = '';
        updateBattleUi();
      }
    }, 1300);
  }

  function addFx(f) {
    if (!G.battle) return;
    G.battle.fx.push(f);
  }

  function updateBattleUi() {
    const b = G.battle;
    if (!b) return;
    $('enemyHpFill').style.width = clamp(b.hp / b.maxHp * 100, 0, 100) + '%';
    $('enemyHpText').textContent = Math.max(0, b.hp) + '/' + b.maxHp;
    let prompt = b.prompt;
    if (!prompt) {
      if (b.turn === 'menu') prompt = b.sub ? (b.sub === 'skill' ? '필살기를 고르자' : '아이템을 고르자') : '무엇을 할까?';
      else prompt = '…';
    }
    $('battlePrompt').textContent = prompt;
    $('battleLog').textContent = b.log || '';
    const actionable = b.turn === 'menu' && !b.sub;
    ['btnAttack', 'btnSkill', 'btnItem', 'btnRun'].forEach(function (id) {
      $(id).disabled = !actionable;
    });
    const sub = $('battleSubmenu');
    if (b.sub) {
      sub.classList.remove('hidden');
      renderSubmenu();
    } else {
      sub.classList.add('hidden');
    }
    updateHud();
  }

  function renderSubmenu() {
    const b = G.battle;
    if (!b || !b.sub) return;
    const p = G.player;
    const title = $('subTitle');
    const list = $('subList');
    list.innerHTML = '';
    if (b.sub === 'skill') {
      title.textContent = '필살기';
      const unlocked = D.SKILLS.filter(function (s) { return p.lvl >= s.lvl; });
      unlocked.forEach(function (sk) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sub-item';
        btn.disabled = p.mp < sk.mp;
        btn.innerHTML = '<span class="si-main"><span class="si-name">' + sk.name + '</span><span class="si-desc">' + sk.desc + '</span></span><span class="si-cost">MP ' + sk.mp + '</span>';
        btn.addEventListener('click', function () {
          if (G.battle && G.battle.sub === 'skill') battleUseSkill(sk.id);
        });
        list.appendChild(btn);
      });
      const next = D.SKILLS.find(function (s) { return p.lvl < s.lvl; });
      if (next) {
        const note = document.createElement('div');
        note.className = 'empty-note';
        note.textContent = '다음 필살기 「' + next.name + '」 — Lv.' + next.lvl + '에 해금';
        list.appendChild(note);
      }
    } else if (b.sub === 'item') {
      title.textContent = '아이템';
      const owned = Object.keys(G.items).filter(function (id) {
        return D.ITEMS[id] && D.ITEMS[id].kind === 'consumable' && G.items[id] > 0;
      });
      if (!owned.length) {
        const note = document.createElement('div');
        note.className = 'empty-note';
        note.textContent = '사용할 수 있는 아이템이 없다.';
        list.appendChild(note);
      }
      owned.forEach(function (id) {
        const it = D.ITEMS[id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sub-item';
        btn.innerHTML = '<span class="si-main"><span class="si-name">' + it.icon + ' ' + it.name + ' ×' + G.items[id] + '</span><span class="si-desc">' + it.desc + '</span></span><span class="si-cost">사용</span>';
        btn.addEventListener('click', function () {
          if (G.battle && G.battle.sub === 'item') battleUseItem(id);
        });
        list.appendChild(btn);
      });
    }
  }

  function applyHitToEnemy(res, textPrefix, skillFx) {
    const b = G.battle;
    if (!b) return;
    b.hp = Math.max(0, b.hp - res.dmg);
    const col = skillFx === 'flame' ? '#ffb347' : skillFx === 'wave' ? '#8fe6ff' : skillFx === 'leaf' ? '#b9f28f' : '#ffffff';
    addFx({ type: 'slash', side: 'enemy', t0: now(), dur: 280, color: col });
    if (skillFx === 'flame') addFx({ type: 'ring', side: 'enemy', t0: now(), dur: 540, color: '#ff9a3c' });
    if (skillFx === 'wave') addFx({ type: 'ring', side: 'enemy', t0: now(), dur: 540, color: '#8fe6ff' });
    if (skillFx === 'leaf') addFx({ type: 'ring', side: 'enemy', t0: now(), dur: 540, color: '#b9f28f' });
    addFx({ type: 'dmg', side: 'enemy', text: '' + res.dmg, crit: res.crit, t0: now(), dur: 900, jitter: Math.random() * 40 - 20 });
    b.blinkEnemyUntil = now() + 400;
    b.shake = { t0: now(), dur: 260, mag: res.crit ? 12 : 7 };
    if (res.crit) flashScreen('rgba(255,236,150,0.55)');
    RG.Audio.play('hit');
    b.log = textPrefix + ' ' + b.mon.name + '에게 ' + res.dmg + '의 피해!' + (res.crit ? ' ★회심의 일격!' : '');
    updateBattleUi();
    bTimer(function () {
      if (b.hp <= 0) battleEnemyDefeated();
      else enemyTurn();
    }, 640);
  }

  function battleAttack() {
    const b = G.battle;
    if (!b || b.turn !== 'menu' || b.sub) return;
    b.turn = 'busy';
    b.sub = null;
    b.prompt = '';
    b.log = '회복 요원의 공격!';
    updateBattleUi();
    b.lunge = { side: 'hero', t0: now(), dur: 380, dist: 90 };
    RG.Audio.play('swing');
    const res = calcDamage(G.player.atk, b.mon.def, 1.0);
    bTimer(function () { applyHitToEnemy(res, '회복 요원의 공격!', null); }, 220);
  }

  function battleOpenSkills() {
    const b = G.battle;
    if (!b || b.turn !== 'menu' || b.sub) return;
    b.sub = 'skill';
    RG.Audio.play('blip');
    updateBattleUi();
  }

  function battleOpenItems() {
    const b = G.battle;
    if (!b || b.turn !== 'menu' || b.sub) return;
    b.sub = 'item';
    RG.Audio.play('blip');
    updateBattleUi();
  }

  function battleCloseSub() {
    const b = G.battle;
    if (!b || !b.sub) return;
    b.sub = null;
    RG.Audio.play('blip');
    updateBattleUi();
  }

  function battleUseSkill(id) {
    const b = G.battle;
    if (!b || b.turn !== 'menu' || b.sub !== 'skill') return;
    const sk = D.SKILLS.find(function (s) { return s.id === id; });
    if (!sk) return;
    const p = G.player;
    if (p.lvl < sk.lvl) return;
    if (p.mp < sk.mp) {
      RG.Audio.play('deny');
      battleNotice('MP가 부족하다!');
      return;
    }
    p.mp -= sk.mp;
    b.sub = null;
    b.turn = 'busy';
    b.prompt = '';
    if (sk.type === 'heal') {
      const heal = Math.round(p.maxHp * sk.healPct);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      addFx({ type: 'heal', side: 'hero', t0: now(), dur: 800 });
      RG.Audio.play('heal');
      b.log = sk.name + '! HP를 ' + heal + ' 회복했다.';
      updateBattleUi();
      bTimer(function () {
        if (!G.battle) return;
        b.turn = 'menu';
        updateBattleUi();
      }, 780);
    } else {
      b.log = sk.name + '!';
      updateBattleUi();
      b.lunge = { side: 'hero', t0: now(), dur: 440, dist: 110 };
      RG.Audio.play(sk.fx === 'wave' ? 'wave' : sk.fx === 'flame' ? 'flame' : 'swing');
      const res = calcDamage(p.atk, b.mon.def, sk.mult);
      bTimer(function () { applyHitToEnemy(res, sk.name + '!', sk.fx); }, 260);
    }
  }

  function battleUseItem(id) {
    const b = G.battle;
    if (!b || b.turn !== 'menu' || b.sub !== 'item') return;
    const it = D.ITEMS[id];
    if (!it || it.kind !== 'consumable' || !(G.items[id] > 0)) return;
    const p = G.player;
    if (it.healHp && p.hp >= p.maxHp && !it.healMp) {
      RG.Audio.play('deny');
      battleNotice('HP가 이미 가득 찼다!');
      return;
    }
    if (it.healMp && p.mp >= p.maxMp && !it.healHp) {
      RG.Audio.play('deny');
      battleNotice('MP가 이미 가득 찼다!');
      return;
    }
    G.items[id]--;
    let msg = it.name + ' 사용! ';
    if (it.healHp) {
      const h = Math.min(it.healHp, p.maxHp - p.hp);
      p.hp += h;
      msg += 'HP +' + h;
    }
    if (it.healMp) {
      const h = Math.min(it.healMp, p.maxMp - p.mp);
      p.mp += h;
      msg += (it.healHp ? ', ' : '') + 'MP +' + h;
    }
    b.sub = null;
    b.turn = 'busy';
    b.prompt = '';
    b.log = msg;
    addFx({ type: 'heal', side: 'hero', t0: now(), dur: 750 });
    RG.Audio.play('heal');
    updateBattleUi();
    bTimer(function () { enemyTurn(); }, 720);
  }

  function battleRun() {
    const b = G.battle;
    if (!b || b.turn !== 'menu' || b.sub) return;
    if (b.isBoss) {
      RG.Audio.play('deny');
      battleNotice('망각의 대장에게서는 도망칠 수 없다!');
      return;
    }
    b.turn = 'busy';
    b.prompt = '';
    b.log = '도망친다…';
    updateBattleUi();
    bTimer(function () {
      if (Math.random() < 0.72) {
        b.log = '무사히 도망쳤다!';
        updateBattleUi();
        RG.Audio.play('confirm');
        bTimer(function () { endBattle({ escaped: true }); }, 480);
      } else {
        b.log = '도망치지 못했다!';
        updateBattleUi();
        RG.Audio.play('deny');
        bTimer(function () { enemyTurn(); }, 480);
      }
    }, 350);
  }

  function enemyTurn() {
    const b = G.battle;
    if (!b || b.turn === 'over') return;
    b.turn = 'busy';
    const sp = b.mon.special;
    const useSp = !!(sp && Math.random() < sp.chance);
    const mult = useSp ? sp.mult : 1.0;
    const res = calcDamage(b.mon.atk, G.player.def, mult);
    const atkName = useSp ? sp.name : '공격';
    b.lunge = { side: 'enemy', t0: now(), dur: 380, dist: 90 };
    b.log = b.mon.name + '의 ' + atkName + '!';
    b.prompt = '';
    updateBattleUi();
    bTimer(function () {
      const p = G.player;
      p.hp = Math.max(0, p.hp - res.dmg);
      addFx({ type: 'slash', side: 'hero', t0: now(), dur: 280, color: '#ff8a7a' });
      addFx({ type: 'dmg', side: 'hero', text: '' + res.dmg, crit: false, t0: now(), dur: 900, color: '#ffb0b0', jitter: Math.random() * 30 - 15 });
      b.blinkHeroUntil = now() + 400;
      b.shake = { t0: now(), dur: 240, mag: 7 };
      RG.Audio.play('hurt');
      b.log = b.mon.name + '의 ' + atkName + '! ' + res.dmg + '의 피해를 입었다.';
      updateBattleUi();
      bTimer(function () {
        if (p.hp <= 0) battlePlayerDown();
        else {
          b.turn = 'menu';
          updateBattleUi();
        }
      }, 620);
    }, 240);
  }

  function handleQuestKill(mon) {
    if (!mon.quest) return null;
    const zid = mon.quest;
    const q = G.quests[zid];
    const quest = D.QUESTS[zid];
    if (q.stage !== 1 || q.kills >= quest.needKills) return null;
    q.kills++;
    if (zid === 'suro') addItem('shard', 1);
    if (q.kills >= quest.needKills) {
      q.stage = 2;
      RG.Audio.play('quest');
      setTimeout(function () { toast('목표 달성! ' + quest.objectiveHint, 3800); }, 1000);
      return '목표 달성!';
    }
    return quest.monsterName + ' ' + q.kills + '/' + quest.needKills;
  }

  function battleEnemyDefeated() {
    const b = G.battle;
    if (!b) return;
    b.turn = 'over';
    b.sub = null;
    b.prompt = '';
    const mon = b.mon;
    addFx({ type: 'ring', side: 'enemy', t0: now(), dur: 650, color: '#fff6c8' });
    RG.Audio.play('victory');
    G.stats.wins++;

    const xpRes = gainXp(mon.xp, true);
    gainGold(mon.gold);
    let info = '경험치 +' + mon.xp + ' · 잼 +' + mon.gold;
    if (xpRes.levelUps > 0) {
      info += ' · 레벨 업! Lv.' + G.player.lvl + (xpRes.newSkill ? ' (' + xpRes.newSkill.name + ' 해금)' : '');
    }
    const qMsg = handleQuestKill(mon);
    if (qMsg) info += ' · ' + qMsg;

    b.log = mon.name + ' 격파! ' + info;

    if (b.isBoss) {
      G.flags.boss = true;
      G.flags.memorial = true;
      if (G.quests.suro.stage === 2) G.quests.suro.stage = 3;
      b.log = '망각의 대장 격파! 기억비에 황금빛이 번진다!';
    }
    if (b.mapRef) {
      b.mapRef.alive = false;
      b.mapRef.respawnAt = now() + 15000;
    }
    updateBattleUi();
    bTimer(function () { endBattle({ won: true, boss: b.isBoss }); }, 1550);
  }

  function battlePlayerDown() {
    const b = G.battle;
    if (!b) return;
    b.turn = 'over';
    b.sub = null;
    b.prompt = '';
    b.log = b.mon.name + '에게 큰 상처를 입고 쓰러졌다…';
    RG.Audio.play('down');
    updateBattleUi();
    bTimer(function () {
      fadeSwitch(function () {
        endBattle({ lost: true });
        const zone = D.ZONES[G.zoneId];
        const r = zone.respawn;
        const p = G.player;
        p.x = r.x * TILE + 16;
        p.y = r.y * TILE + 22;
        p.dir = 'down';
        p.hp = Math.ceil(p.maxHp * 0.5);
        p.mp = Math.ceil(p.maxMp * 0.5);
        G.immunityUntil = now() + 3200;
        snapCamera();
        updateHud();
        autosave();
        startDialogue({
          lines: [{ s: '', t: '정신을 차려 보니 ' + zone.name + '의 쉬는 곳이었다. 사람들이 따뜻하게 쉬게 해 주었다. HP와 MP를 절반까지 회복했다.' }]
        });
      });
    }, 1100);
  }

  function endBattle(result) {
    const b = G.battle;
    const wasBossWin = !!(b && b.isBoss && result && result.won);
    const wasLost = !!(result && result.lost);
    if (b) b.timers.forEach(clearTimeout);
    G.battle = null;
    $('enemyBanner').classList.add('hidden');
    $('battleUI').classList.add('hidden');
    $('battleSubmenu').classList.add('hidden');
    setScreen('overworld');
    G.immunityUntil = now() + 1700;
    updateHud();
    if (!wasLost) autosave();
    if (wasBossWin) {
      setTimeout(function () {
        if (!G.dialogue && G.screen === 'overworld') {
          startDialogue({ lines: D.QUESTS.suro.bossWinLines });
        }
      }, 380);
    }
  }

  /* ------------------------------------------------------------------
     상점
     ------------------------------------------------------------------ */
  function openShop(shopId) {
    const shop = D.SHOPS[shopId];
    if (!shop) return;
    G.shopId = shopId;
    $('shopTitle').textContent = shop.title;
    renderShop();
    $('shopModal').classList.remove('hidden');
    RG.Audio.play('open');
  }
  function closeShop() { $('shopModal').classList.add('hidden'); }

  function renderShop() {
    const shop = D.SHOPS[G.shopId];
    if (!shop) return;
    $('shopGold').textContent = G.player.gold;
    const list = $('shopList');
    list.innerHTML = '';
    shop.items.forEach(function (id) {
      const it = D.ITEMS[id];
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML = '<div class="item-info"><div class="item-name">' + it.icon + ' ' + it.name + '<small>' + it.price + ' 잼</small></div><div class="item-desc">' + it.desc + '</div></div>';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buy-btn';
      btn.textContent = '구매 (보유 ' + (G.items[id] || 0) + ')';
      btn.disabled = G.player.gold < it.price;
      btn.addEventListener('click', function () { buyItem(id); });
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function buyItem(id) {
    const it = D.ITEMS[id];
    const p = G.player;
    if (!it || p.gold < it.price) { RG.Audio.play('deny'); return; }
    p.gold -= it.price;
    addItem(id, 1);
    RG.Audio.play('coin');
    updateHud();
    renderShop();
    toast(it.name + ' 구매 완료!', 1800);
    autosave();
  }

  /* ------------------------------------------------------------------
     메뉴 (퀘스트 · 가방 · 저장)
     ------------------------------------------------------------------ */
  function openMenu(tab) {
    if (G.screen !== 'overworld' || G.dialogue || G.transitioning) return;
    RG.Audio.unlock();
    G.menuTab = tab || 'quest';
    renderMenu();
    $('menuModal').classList.remove('hidden');
    RG.Audio.play('open');
  }
  function closeMenu() { $('menuModal').classList.add('hidden'); }
  function switchMenuTab(tab) {
    G.menuTab = tab;
    renderMenu();
    RG.Audio.play('blip');
  }

  function renderMenu() {
    const ql = $('questList');
    ql.innerHTML = '';
    D.QUEST_ORDER.forEach(function (zid) {
      const quest = D.QUESTS[zid];
      const q = G.quests[zid];
      const zoneName = D.ZONE_NAMES[zid];
      let status = '';
      let badge = '';
      let pct = 0;
      let cls = '';
      if (q.stage === 0) {
        status = zoneName + '의 ' + quest.giverName + '님을 만나 의뢰를 받아 보세요.';
        badge = '미시작';
        pct = 0;
        cls = 'locked';
      } else if (q.stage === 1) {
        status = quest.monsterName + ' 처치 (' + q.kills + '/' + quest.needKills + ')\n' + quest.progress[0];
        badge = '진행 중';
        pct = Math.max(6, q.kills / quest.needKills * 40);
      } else if (q.stage === 2) {
        status = '목표: ' + quest.objectiveName + ' — ' + quest.objectiveHint;
        badge = '목표 달성';
        pct = 72;
        cls = 'ready';
      } else if (q.stage === 3) {
        status = zoneName + '의 ' + quest.giverName + '님에게 돌아가 보고하세요.';
        badge = '보고하기';
        pct = 92;
        cls = 'ready';
      } else {
        status = '완료! 김해 회복도 +25%';
        badge = '완료';
        pct = 100;
        cls = 'done';
      }
      const div = document.createElement('div');
      div.className = 'qcard ' + cls;
      div.innerHTML =
        '<div class="qhead"><span class="qzone">' + zoneName + '</span><span class="qbadge">' + badge + '</span></div>' +
        '<div class="qtitle">' + quest.title + '</div>' +
        '<div class="qstatus">' + status.replace(/\n/g, '<br>') + '</div>' +
        '<div class="qbar"><div style="width:' + pct + '%"></div></div>';
      ql.appendChild(div);
    });

    const bl = $('bagList');
    bl.innerHTML = '';
    const consumables = Object.keys(G.items).filter(function (id) {
      return D.ITEMS[id] && D.ITEMS[id].kind === 'consumable' && G.items[id] > 0;
    });
    if (!consumables.length) {
      bl.innerHTML = '<div class="empty-note">소지품이 비어 있다. 상점에서 아이템을 구입해 보자.</div>';
    }
    consumables.forEach(function (id) {
      const it = D.ITEMS[id];
      const p = G.player;
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = '<div class="item-info"><div class="item-name">' + it.icon + ' ' + it.name + '<small>×' + G.items[id] + '</small></div><div class="item-desc">' + it.desc + '</div></div>';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'use-btn';
      btn.textContent = '사용';
      btn.disabled = !((it.healHp && p.hp < p.maxHp) || (it.healMp && p.mp < p.maxMp));
      btn.addEventListener('click', function () { useConsumableField(id); });
      row.appendChild(btn);
      bl.appendChild(row);
    });

    const kl = $('keyList');
    kl.innerHTML = '';
    const keys = Object.keys(G.items).filter(function (id) {
      return D.ITEMS[id] && D.ITEMS[id].kind === 'key' && G.items[id] > 0;
    });
    if (!keys.length) {
      kl.innerHTML = '<div class="empty-note">아직 주요 아이템이 없다.</div>';
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'key-list';
      keys.forEach(function (id) {
        const it = D.ITEMS[id];
        const chip = document.createElement('span');
        chip.className = 'key-chip';
        chip.title = it.desc;
        chip.textContent = it.icon + ' ' + it.name + (G.items[id] > 1 ? ' ×' + G.items[id] : '');
        wrap.appendChild(chip);
      });
      kl.appendChild(wrap);
    }

    const showQuest = G.menuTab !== 'bag';
    $('tabQuest').classList.toggle('on', showQuest);
    $('tabBag').classList.toggle('on', !showQuest);
    $('questPane').classList.toggle('hidden', !showQuest);
    $('bagPane').classList.toggle('hidden', showQuest);
    $('btnMenuLoad').disabled = !hasSave();
  }

  /* ------------------------------------------------------------------
     저장 · 불러오기
     ------------------------------------------------------------------ */
  function serialize() {
    const p = G.player;
    return {
      v: 1,
      savedAt: Date.now(),
      zoneId: G.zoneId,
      player: { x: p.x, y: p.y, dir: p.dir, lvl: p.lvl, xp: p.xp, hp: p.hp, mp: p.mp, gold: p.gold },
      quests: JSON.parse(JSON.stringify(G.quests)),
      items: JSON.parse(JSON.stringify(G.items)),
      flags: JSON.parse(JSON.stringify(G.flags)),
      stats: { wins: G.stats.wins, playTime: Math.round(G.stats.playTime) },
      soundOn: G.soundOn
    };
  }

  function hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  }

  function readSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || !D.ZONES[s.zoneId] || !s.player) return null;
      return s;
    } catch (e) { return null; }
  }

  function writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(serialize()));
      return true;
    } catch (e) { return false; }
  }

  function saveGame(silent) {
    if (G.screen === 'battle' || G.screen === 'title') {
      if (!silent) toast('지금은 저장할 수 없다', 1800);
      return;
    }
    const ok = writeSave();
    if (!ok) {
      if (!silent) toast('저장에 실패했다 (저장 공간을 확인해 주세요)', 2400);
      return;
    }
    if (!silent) toast('게임을 저장했습니다 ✔', 2200);
    refreshTitle();
  }

  function autosave() {
    if (G.screen === 'battle' || G.screen === 'title') return;
    writeSave();
    refreshTitle();
  }

  function loadGame() {
    const s = readSave();
    if (!s) { toast('불러올 저장 기록이 없다', 2000); return false; }
    RG.Audio.unlock();
    G.zoneId = s.zoneId;
    const p = G.player;
    p.lvl = Math.max(1, s.player.lvl | 0);
    p.xp = Math.max(0, s.player.xp | 0);
    p.gold = Math.max(0, s.player.gold | 0);
    applyStats(p);
    p.hp = clamp(s.player.hp, 1, p.maxHp);
    p.mp = clamp(s.player.mp, 0, p.maxMp);
    p.x = Number(s.player.x) || (D.ZONES[G.zoneId].spawnPoint.x * TILE + 16);
    p.y = Number(s.player.y) || (D.ZONES[G.zoneId].spawnPoint.y * TILE + 22);
    p.dir = s.player.dir || 'down';
    p.moving = false;
    const baseQuests = makeQuests();
    G.quests = Object.assign(baseQuests, JSON.parse(JSON.stringify(s.quests || {})));
    G.items = Object.assign({}, JSON.parse(JSON.stringify(s.items || {})));
    const baseFlags = { spring: false, lantern: false, fountain: false, memorial: false, boss: false, endingSeen: false, chests: {} };
    G.flags = Object.assign(baseFlags, JSON.parse(JSON.stringify(s.flags || {})));
    if (!G.flags.chests) G.flags.chests = {};
    G.stats = {
      wins: (s.stats && s.stats.wins) || 0,
      playTime: (s.stats && s.stats.playTime) || 0
    };
    G.soundOn = s.soundOn !== false;
    RG.Audio.setEnabled(G.soundOn);
    G.monsters = {};
    initZoneMonsters(G.zoneId);
    G.battle = null;
    G.dialogue = null;
    G.transitioning = false;
    $('transition').classList.remove('on');
    if (feetBlocked(p.x, p.y)) {
      const r = D.ZONES[G.zoneId].respawn;
      p.x = r.x * TILE + 16;
      p.y = r.y * TILE + 22;
    }
    snapCamera();
    hideAllModals();
    setScreen('overworld');
    updateHud();
    toast(D.ZONES[G.zoneId].name + '에서 이어서 시작합니다', 2600);
    return true;
  }

  function refreshTitle() {
    const s = readSave();
    const info = $('titleSaveInfo');
    if (s) {
      const rec = D.QUEST_ORDER.reduce(function (acc, z) {
        return acc + ((s.quests && s.quests[z] && s.quests[z].stage === 4) ? 25 : 0);
      }, 0);
      const zone = D.ZONES[s.zoneId] ? D.ZONES[s.zoneId].name : '';
      info.textContent = '저장된 기록 — ' + zone + ' · Lv.' + s.player.lvl + ' · 김해 회복도 ' + rec + '%';
      info.classList.remove('hidden');
      $('btnContinue').classList.remove('hidden');
    } else {
      info.classList.add('hidden');
      $('btnContinue').classList.add('hidden');
    }
  }

  /* ------------------------------------------------------------------
     타이틀 · 엔딩
     ------------------------------------------------------------------ */
  function showTitle() {
    setScreen('title');
    hideAllModals();
    G.battle = null;
    G.dialogue = null;
    G.transitioning = false;
    $('transition').classList.remove('on');
    $('dialogue').classList.add('hidden');
    $('battleUI').classList.add('hidden');
    $('enemyBanner').classList.add('hidden');
    $('titleScreen').classList.remove('hidden');
    refreshTitle();
  }

  function startNewGame() {
    RG.Audio.unlock();
    RG.Audio.setEnabled(G.soundOn);
    initNewGame();
    hideAllModals();
    setScreen('overworld');
    updateHud();
    RG.Audio.play('confirm');
    setTimeout(function () {
      startDialogue({
        lines: D.INTRO_LINES,
        onEnd: function () {
          toast('마을 회관 앞 이장 순덕님께 말을 걸어 보자', 3400);
          autosave();
        }
      });
    }, 420);
  }

  function continueGame() {
    if (loadGame()) RG.Audio.play('confirm');
  }

  function showEnding(replay) {
    G.flags.endingSeen = true;
    setScreen('ending');
    $('endingStory').textContent = D.ENDING.story;
    const p = G.player;
    const mins = Math.floor(G.stats.playTime / 60);
    const secs = Math.floor(G.stats.playTime % 60);
    const badges = D.QUEST_ORDER.filter(function (z) { return G.quests[z].stage === 4; }).length;
    const rows = [
      ['김해 회복도', recovery() + '%'],
      ['레벨', 'Lv.' + p.lvl],
      ['모은 배지', badges + ' / 4'],
      ['물리친 몬스터', G.stats.wins + '마리'],
      ['플레이 시간', mins + '분 ' + String(secs).padStart(2, '0') + '초']
    ];
    const wrap = $('endingStats');
    wrap.innerHTML = '';
    rows.forEach(function (r) {
      const d = document.createElement('div');
      d.className = 'stat';
      const k = document.createElement('span');
      k.textContent = r[0];
      const v = document.createElement('b');
      v.textContent = r[1];
      d.appendChild(k);
      d.appendChild(v);
      wrap.appendChild(d);
    });
    $('endingScreen').classList.remove('hidden');
    RG.Audio.play('fanfare');
    if (!replay) writeSave();
    refreshTitle();
  }

  function closeEnding() {
    $('endingScreen').classList.add('hidden');
    setScreen('overworld');
  }

  /* ------------------------------------------------------------------
     소리 · 메뉴 토글
     ------------------------------------------------------------------ */
  function toggleSound() {
    G.soundOn = !G.soundOn;
    RG.Audio.setEnabled(G.soundOn);
    try { localStorage.setItem(SOUND_KEY, G.soundOn ? '1' : '0'); } catch (e) { /* ignore */ }
    updateHud();
    toast(G.soundOn ? '소리를 켰습니다 🔊' : '소리를 껐습니다 🔇', 1600);
    if (G.screen === 'overworld' && !G.dialogue) autosave();
  }

  function toggleMenu() {
    if (G.screen !== 'overworld') return;
    if (!$('shopModal').classList.contains('hidden')) { closeShop(); return; }
    if (!$('helpModal').classList.contains('hidden')) { $('helpModal').classList.add('hidden'); return; }
    if (!$('menuModal').classList.contains('hidden')) { closeMenu(); return; }
    if (G.dialogue || G.transitioning) return;
    openMenu(G.menuTab || 'quest');
  }

  /* ------------------------------------------------------------------
     업데이트 루프
     ------------------------------------------------------------------ */
  function updateOverworld(dt, ms) {
    const p = G.player;
    const zone = currentZone();
    const blocked = G.dialogue || G.transitioning || anyModalOpen();
    if (!blocked) G.stats.playTime += dt;

    let vx = 0;
    let vy = 0;
    if (!blocked) {
      if (G.keys.left) vx -= 1;
      if (G.keys.right) vx += 1;
      if (G.keys.up) vy -= 1;
      if (G.keys.down) vy += 1;
    }
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
      if (vx < 0) p.dir = 'left';
      else if (vx > 0) p.dir = 'right';
      else if (vy < 0) p.dir = 'up';
      else if (vy > 0) p.dir = 'down';
      const speed = 140;
      if (vx !== 0) {
        const nx = p.x + vx * speed * dt;
        if (!feetBlocked(nx, p.y)) p.x = nx;
      }
      if (vy !== 0) {
        const ny = p.y + vy * speed * dt;
        if (!feetBlocked(p.x, ny)) p.y = ny;
      }
      p.moving = true;
      p.animT = (p.animT || 0) + dt;
    } else {
      p.moving = false;
    }

    const mw = zone.rows[0].length * TILE;
    const mh = zone.rows.length * TILE;
    p.x = clamp(p.x, 12, mw - 12);
    p.y = clamp(p.y, 26, mh - 2);

    updateCamera();

    if (!blocked) {
      updateMonsters(dt, ms);
      checkPortals();
      checkMonsterContact();
    }
  }

  function pruneFx(ms) {
    const b = G.battle;
    if (!b || !b.fx.length) return;
    b.fx = b.fx.filter(function (f) { return ms - f.t0 < f.dur + 80; });
  }

  function render(ts) {
    if (!ctx) return;
    const t = ts / 1000;
    if (G.screen === 'battle' && G.battle) {
      RG.Render.drawBattle(ctx, G, t);
    } else {
      RG.Render.drawOverworld(ctx, G, t);
    }
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.06) dt = 0.06;
    if (dt < 0) dt = 0;
    const ms = now();

    if (G.screen === 'overworld') updateOverworld(dt, ms);
    if (G.dialogue) updateDialogue(dt);
    if (G.battle) {
      pruneFx(ms);
      if (G.battle.lunge && ms - G.battle.lunge.t0 > G.battle.lunge.dur + 50) G.battle.lunge = null;
      if (G.battle.shake && ms - G.battle.shake.t0 > G.battle.shake.dur + 50) G.battle.shake = null;
    }
    render(ts);
  }

  /* ------------------------------------------------------------------
     입력
     ------------------------------------------------------------------ */
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right'
  };

  function bindHold(btn, key) {
    if (!btn) return;
    const on = function (e) {
      e.preventDefault();
      RG.Audio.unlock();
      G.keys[key] = true;
      btn.classList.add('active');
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    const off = function () {
      G.keys[key] = false;
      btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('lostpointercapture', off);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function bindInput() {
    window.addEventListener('keydown', function (e) {
      const tag = e.target && e.target.tagName;
      if (tag && /input|textarea|select/i.test(tag)) return;
      const k = KEYMAP[e.code];
      if (k) {
        e.preventDefault();
        G.keys[k] = true;
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyE') {
        if (e.repeat) return;
        if (G.screen === 'overworld' && !G.battle) {
          e.preventDefault();
          pressAction();
        }
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyM') {
        e.preventDefault();
        if (e.repeat) return;
        toggleMenu();
      }
    });
    window.addEventListener('keyup', function (e) {
      const k = KEYMAP[e.code];
      if (k) G.keys[k] = false;
    });
    window.addEventListener('blur', function () {
      G.keys.up = G.keys.down = G.keys.left = G.keys.right = false;
    });

    bindHold($('btnUp'), 'up');
    bindHold($('btnDown'), 'down');
    bindHold($('btnLeft'), 'left');
    bindHold($('btnRight'), 'right');

    $('btnAct').addEventListener('pointerdown', function (e) {
      e.preventDefault();
      pressAction();
    });
    $('btnMenu').addEventListener('click', function () { RG.Audio.unlock(); toggleMenu(); });

    // 대화 상자 클릭으로 진행
    $('dlgBox').addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      advanceDialogue();
    });

    // 상단 HUD 버튼
    $('btnQuest').addEventListener('click', function () { RG.Audio.unlock(); openMenu('quest'); });
    $('btnBag').addEventListener('click', function () { RG.Audio.unlock(); openMenu('bag'); });
    $('btnSave').addEventListener('click', function () { saveGame(false); });
    $('btnSound').addEventListener('click', function () { RG.Audio.unlock(); toggleSound(); });

    // 타이틀
    $('btnNewGame').addEventListener('click', startNewGame);
    $('btnContinue').addEventListener('click', continueGame);
    $('btnHelp').addEventListener('click', function () { $('helpModal').classList.remove('hidden'); RG.Audio.play('open'); });
    $('btnHelpClose').addEventListener('click', function () { $('helpModal').classList.add('hidden'); });

    // 메뉴 모달
    $('btnMenuClose').addEventListener('click', closeMenu);
    $('tabQuest').addEventListener('click', function () { switchMenuTab('quest'); });
    $('tabBag').addEventListener('click', function () { switchMenuTab('bag'); });
    $('btnMenuSave').addEventListener('click', function () { saveGame(false); renderMenu(); });
    $('btnMenuLoad').addEventListener('click', function () {
      if (loadGame()) { closeMenu(); RG.Audio.play('confirm'); }
    });
    $('btnMenuTitle').addEventListener('click', function () {
      saveGame(true);
      closeMenu();
      showTitle();
    });

    // 상점
    $('btnShopClose').addEventListener('click', closeShop);

    // 배틀
    $('btnAttack').addEventListener('click', battleAttack);
    $('btnSkill').addEventListener('click', battleOpenSkills);
    $('btnItem').addEventListener('click', battleOpenItems);
    $('btnRun').addEventListener('click', battleRun);
    $('btnSubBack').addEventListener('click', battleCloseSub);

    // 엔딩
    $('btnEndingContinue').addEventListener('click', function () { closeEnding(); RG.Audio.play('confirm'); });
    $('btnEndingTitle').addEventListener('click', function () { closeEnding(); showTitle(); RG.Audio.play('confirm'); });

    // 모달 바깥(배경) 클릭으로 닫기
    ['menuModal', 'shopModal', 'helpModal'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        if (e.target === $(id)) {
          if (id === 'menuModal') closeMenu();
          else if (id === 'shopModal') closeShop();
          else $(id).classList.add('hidden');
        }
      });
    });
  }

  /* ------------------------------------------------------------------
     초기화
     ------------------------------------------------------------------ */
  function init() {
    ctx = $('game').getContext('2d');
    try {
      const pref = localStorage.getItem(SOUND_KEY);
      if (pref === '0') G.soundOn = false;
    } catch (e) { /* ignore */ }
    RG.Audio.setEnabled(G.soundOn);
    initNewGame();
    bindInput();
    setScreen('title');
    $('titleScreen').classList.remove('hidden');
    refreshTitle();
    updateHud();
    if (/[?&]debug=1/.test(location.search)) {
      RG.debug = {
        ending: function () { showEnding(true); },
        battle: function (id) { startBattle(id || 'boss', {}); },
        setQuest: function (zid, stage, kills) {
          if (G.quests[zid]) { G.quests[zid].stage = stage | 0; G.quests[zid].kills = kills | 0; }
          updateHud();
        },
        travel: function (zid, x, y) {
          G.zoneId = zid; initZoneMonsters(zid);
          G.player.x = x * TILE + 16; G.player.y = y * TILE + 22;
          snapCamera(); updateHud();
        }
      };
    }
    requestAnimationFrame(loop);
  }

  init();
})();
