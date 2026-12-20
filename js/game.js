/* =========================================================================
   리부트 김해: 각성 — game.js
   게임 상태 · 실시간 전투 · 스킬 · 몬스터 AI · 상점 · 가챠 · 퀘스트 · 전직 ·
   서버(공유 계정) · 저장(localStorage) · UI 바인딩
   ========================================================================= */
'use strict';

(function () {
  /* ------------------------------------------------------------ helpers */
  const $ = function (id) { return document.getElementById(id); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  const dist2 = function (ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); };
  function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function setText(el, s) { if (!el) return; if (el.__t !== s) { el.__t = s; el.textContent = s; } }
  function setWidth(el, pct) { const s = pct.toFixed(1) + '%'; if (el.__w !== s) { el.__w = s; el.style.width = s; } }

  /* ------------------------------------------------------ game state */
  const G = {
    screen: 'title', acc: null, H: null,
    serverId: 1, zoneKind: 'safe', zone: null,
    player: null,
    buffs: { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } },
    enemies: [], dummies: [], adventurers: [], effects: [], popups: [], particles: [], orbs: [], shots: [], pending: [],
    pet: { x: 0, y: 0, dir: 1, def: null },
    time: 0, cam: null, shake: 0, flash: 0,
    portalDwell: 0, portalCooldown: 0, activePortal: null,
    dummyTotal: 0, dummyRecent: [], dummyLastHit: -99, dummyWindowStart: 0, dummyBest: 0,
    dead: false, deadTimer: 0, lastHurt: -99,
    modalOpen: null, dialogue: null, gacha: null, advSel: -1, advOptions: [], advCanvases: [],
    selJob: 'sword', selServer: 1, jobCards: [], petCards: [], petPreviewDef: null, gachaTimers: [], cutinTimer: null,
    dpad: { up: false, down: false, left: false, right: false }, holdAtk: false, nearNpc: null,
    keys: {}, saveT: 4, lastHitSfx: 0, uid: 1,
  };

  const SAVE_KEY = CFG.SAVE_KEY;

  /* ------------------------------------------------------- account data */
  function newAccount(name, jobId) {
    return {
      v: 2, name: name, jobId: jobId, nodeId: jobId,
      level: 1, exp: 0, gold: 600, sp: 0,
      spAlloc: { atk: 0, hp: 0, crit: 0, def: 0, spd: 0 },
      hp: null, mp: null,
      inv: { potions: { hp1: 6 }, accessories: [], pets: {}, eggs: {} },
      equipped: { ring: null, necklace: null, earring: null, charm: null, bracelet: null },
      pet: null, quickPotion: 'hp1',
      quest: { activeId: 'q1', prog: 0, doneIds: [] },
      stats: { kills: 0, elite: 0, boss: 0, deaths: 0, totalDmg: 0, bestDps: 0 },
      serverId: 1, sound: true, created: Date.now(), savedAt: Date.now(),
    };
  }

  function loadAccount() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const a = JSON.parse(raw);
      if (!a || !a.name || !JOBS[a.jobId]) return null;
      if (!a.nodeId || !JOBS[a.nodeId]) a.nodeId = a.jobId;
      // fill defaults for any missing field
      const def = newAccount(a.name, a.jobId);
      for (const k in def) if (a[k] === undefined || a[k] === null && k !== 'hp' && k !== 'mp' && k !== 'pet') a[k] = def[k];
      a.spAlloc = Object.assign({}, def.spAlloc, a.spAlloc || {});
      a.inv = Object.assign({}, def.inv, a.inv || {});
      a.inv.potions = Object.assign({ hp1: 0 }, a.inv.potions || {});
      a.inv.pets = a.inv.pets || {};
      a.inv.eggs = a.inv.eggs || {};
      a.inv.accessories = a.inv.accessories || [];
      a.equipped = Object.assign({}, def.equipped, a.equipped || {});
      a.quest = Object.assign({}, def.quest, a.quest || {});
      a.stats = Object.assign({}, def.stats, a.stats || {});
      if (typeof a.level !== 'number' || a.level < 1) a.level = 1;
      a.level = Math.min(CFG.MAX_LEVEL, Math.floor(a.level));
      if (a.serverId !== 1 && a.serverId !== 2 && a.serverId !== 3) a.serverId = 1;
      if (!QUEST_BY_ID[a.quest.activeId]) a.quest.activeId = 'q1';
      if (a.pet && !PET_BY_ID[a.pet]) a.pet = null;
      return a;
    } catch (e) { return null; }
  }

  function saveAcc() {
    if (!G.acc) return;
    try {
      G.acc.savedAt = Date.now();
      G.acc.hp = Math.round(G.acc.hp);
      G.acc.mp = Math.round(G.acc.mp);
      G.acc.exp = Math.round(G.acc.exp);
      G.acc.gold = Math.round(G.acc.gold);
      localStorage.setItem(SAVE_KEY, JSON.stringify(G.acc));
    } catch (e) { /* storage may be unavailable */ }
  }

  /* ------------------------------------------------------- hero stats */
  function computeHero() {
    const acc = G.acc;
    if (!acc) return null;
    const node = JOBS[acc.nodeId] || JOBS[acc.jobId];
    const base = node.base;
    const lvF = levelFactor(acc.level);
    let atkM = 1, hpM = 1, mpM = 1, critAdd = 0, defAdd = 0, spdAdd = 0;
    let cur = node, guard = 0;
    while (cur && guard < 8) { guard++; const b = cur.boost; atkM *= b.atk; hpM *= b.hp; mpM *= b.mp; critAdd += b.crit; defAdd += b.def; spdAdd += b.spd; cur = cur.parent ? JOBS[cur.parent] : null; }
    let atkPct = 0, hpPct = 0, spdPct = 0, critGear = 0, defGear = 0;
    ACC_SLOTS.forEach(function (slot) {
      const id = acc.equipped[slot];
      if (id && ACC_BY_ID[id]) { const b = ACC_BY_ID[id].bonus; atkPct += b.atkPct || 0; hpPct += b.hpPct || 0; critGear += b.crit || 0; defGear += b.def || 0; spdPct += b.spdPct || 0; }
    });
    let pet = { atkPct: 0, hpPct: 0, crit: 0, def: 0, spdPct: 0 };
    let petDef = null;
    if (acc.pet && PET_BY_ID[acc.pet] && acc.inv.pets[acc.pet]) { petDef = PET_BY_ID[acc.pet]; pet = petDef.bonus; }
    const sa = acc.spAlloc;
    const atk = base.atk * lvF * atkM * (1 + sa.atk * 0.01) * (1 + (atkPct + pet.atkPct) / 100);
    const hpMax = Math.round(base.hp * lvF * hpM * (1 + sa.hp * 0.015) * (1 + (hpPct + pet.hpPct) / 100));
    const mpMax = Math.round(base.mp * (1 + 0.07 * (acc.level - 1)) * mpM);
    const crit = Math.round((base.crit + critAdd + sa.crit * 0.25 + critGear + pet.crit) * 10) / 10;
    const def = Math.round(base.def + defAdd + sa.def * 1.5 + defGear + pet.def);
    const spd = Math.min(2.3, base.spd + spdAdd + sa.spd * 0.004 + (spdPct + pet.spdPct) / 100);
    const critDmg = base.critDmg + (node.stage >= 2 ? 0.15 : 0) + (petDef && petDef.tier === 'myth' ? 0.15 : petDef && petDef.tier === 'legend' ? 0.08 : 0);
    const atkSpeed = 1 + Math.max(0, spd - base.spd) * 1.0 + (node.stage >= 1 ? 0.06 * node.stage : 0);
    const H = { node: node, petDef: petDef, atk: atk, hpMax: hpMax, mpMax: mpMax, crit: crit, def: def, spd: spd, critDmg: critDmg, atkSpeed: atkSpeed, moveSpeed: 222 * spd };
    if (acc.hp == null) acc.hp = hpMax;
    if (acc.mp == null) acc.mp = mpMax;
    acc.hp = clamp(acc.hp, 0, hpMax);
    acc.mp = clamp(acc.mp, 0, mpMax);
    G.H = H;
    return H;
  }

  function recalc() { computeHero(); }

  /* --------------------------------------------------------- advancement */
  function nextAdvInfo() {
    const acc = G.acc; const node = JOBS[acc.nodeId];
    if (!node || !node.next || node.next.length === 0) return null;
    const need = CFG.ADV_LEVELS[node.stage] !== undefined ? CFG.ADV_LEVELS[node.stage] : 60;
    return { need: need, options: node.next.map(function (id) { return JOBS[id]; }), can: acc.level >= need, stage: node.stage + 1 };
  }

  /* ------------------------------------------------------------ toasts */
  function toast(msg, cls, ms) {
    const wrap = $('toastWrap'); if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.innerHTML = msg;
    wrap.appendChild(el);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380); }, ms || 2200);
  }

  /* ============================================================= AUDIO */
  let audioUnlocked = false;
  function unlockAudio() {
    if (audioUnlocked) return; audioUnlocked = true;
    SFX.unlock();
    if (G.acc) SFX.setEnabled(G.acc.sound !== false);
    SFX.bgmStart();
  }
  window.addEventListener('pointerdown', unlockAudio, { once: false });
  window.addEventListener('keydown', unlockAudio, { once: false });

  /* ============================================================ SCREENS */
  function showScreen(name) {
    ['screenTitle', 'screenCreate', 'screenServer'].forEach(function (id) { $(id).classList.add('hidden'); });
    const map = { title: 'screenTitle', create: 'screenCreate', server: 'screenServer' };
    if (map[name]) $(map[name]).classList.remove('hidden');
    document.body.dataset.screen = name;
    G.screen = name;
    $('hud').classList.toggle('hidden', name !== 'game');
    if (name === 'title') renderTitle();
    if (name === 'create') renderCreate();
    if (name === 'server') renderServerScreen();
  }

  function renderTitle() {
    const acc = G.acc;
    if (acc) {
      const node = JOBS[acc.nodeId];
      $('titleAccount').classList.remove('hidden');
      $('titleAccount').innerHTML = '내 캐릭터: <b>Lv.' + acc.level + ' ' + esc(acc.name) + '</b> · ' + esc(node.name) + ' · 🪙 ' + fmtNum(acc.gold) +
        '<br><span style="font-size:12px;color:#c9d2ff">' + SERVER_BY_ID[acc.serverId].title + ' ' + SERVER_BY_ID[acc.serverId].name + '에서 마지막 접속</span>';
      $('btnContinue').classList.remove('hidden');
      $('btnContinue').textContent = '이어하기 — Lv.' + acc.level + ' ' + acc.name;
      $('btnNewChar').textContent = '새 캐릭터 만들기 (초기화)';
    } else {
      $('titleAccount').classList.add('hidden');
      $('btnContinue').classList.add('hidden');
      $('btnNewChar').textContent = '새 캐릭터 만들기';
    }
  }

  /* -------------------------------------------------------- create screen */
  function renderCreate() {
    const list = $('jobList');
    list.innerHTML = '';
    G.jobCards = [];
    JOB_LIST.forEach(function (jid) {
      const j = JOBS[jid];
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'job-card' + (jid === G.selJob ? ' sel' : ''); card.dataset.job = jid;
      card.innerHTML = '<canvas width="180" height="156"></canvas><div class="jc-name">' + j.name + '</div><div class="jc-role">' + j.role + '</div>';
      card.addEventListener('click', function () { G.selJob = jid; SFX.click(); renderCreate(); });
      list.appendChild(card);
      G.jobCards.push({ id: jid, cv: card.querySelector('canvas') });
    });
    updateJobDetail();
  }

  function updateJobDetail() {
    const j = JOBS[G.selJob];
    $('jobSelName').textContent = j.name;
    $('jobSelTag').textContent = j.role + ' · ' + j.tagline;
    $('jobSelDesc').textContent = j.desc;
    const b = j.base;
    const cells = [
      ['공격력', fmtNum(b.atk)], ['최대 HP', fmtNum(b.hp)], ['최대 MP', fmtNum(b.mp)],
      ['치명타', b.crit + '%'], ['방어력', b.def], ['이동속도', b.spd.toFixed(2) + 'x'],
    ];
    $('jobSelStats').innerHTML = cells.map(function (c) { return '<div class="stat-cell"><span class="sc-k">' + c[0] + '</span><span class="sc-v">' + c[1] + '</span></div>'; }).join('');
    $('jobSelSkills').innerHTML = j.skills.map(function (s, i) {
      return '<div class="skill-row"><div class="sr-top"><span class="sr-name"><span class="sr-key">' + ['Q', 'W'][i] + '</span>' + esc(s.name) + '</span><span class="sr-meta">MP ' + s.mp + ' · 재사용 대기 ' + s.cd + '초</span></div><div class="sr-desc">' + esc(s.desc) + '</div></div>';
    }).join('') + '<div class="skill-row" style="opacity:.75"><div class="sr-top"><span class="sr-name"><span class="sr-key" style="background:#d88a1c">Lv.20</span>전직 시 스킬 3개로 각성!</span></div><div class="sr-desc">두 갈래 전직 중 하나를 선택해 새로운 외형과 스킬을 얻으세요.</div></div>';
  }

  function goCreate() {
    G.selJob = G.selJob || 'sword';
    $('inpNick').value = '';
    showScreen('create');
    setTimeout(function () { try { $('inpNick').focus(); } catch (e) { /* ignore */ } }, 60);
  }

  function createCharacter() {
    const name = ($('inpNick').value || '').trim();
    if (name.length < 2 || name.length > 10) { toast('닉네임은 2~10글자로 적어 주세요!', 'bad'); $('inpNick').focus(); return; }
    if (!/^[^\s]+$/.test(name)) { toast('닉네임에는 공백을 넣을 수 없어요!', 'bad'); return; }
    G.acc = newAccount(name, G.selJob);
    G.acc.sound = SFX.isEnabled();
    computeHero();
    saveAcc();
    SFX.levelup();
    showScreen('server');
  }

  /* -------------------------------------------------------- server select */
  function onlineNow(server) {
    const t = G.time;
    return Math.round(server.online + Math.sin(t * 0.35 + server.id * 2) * 26 + Math.sin(t * 1.1 + server.id) * 9);
  }
  function serverCardHtml(server, selected, currentId, withEnter) {
    const s = server;
    const players = s.players.map(function (p) { return p.name + '(Lv.' + p.lv + ')'; }).join(', ');
    return '<div class="server-card' + (selected ? ' sel' : '') + '" data-sid="' + s.id + '" style="--sc:' + s.color + ';--sc2:' + s.accent + '" role="button" tabindex="0">' +
      '<div class="sc-top"><div class="sc-title">' + s.title + '</div><div class="sc-name">' + s.name + '</div></div>' +
      (currentId === s.id ? '<span class="sc-here">현재 접속 중</span>' : '') +
      '<div class="sc-tag">' + s.tag + '</div>' +
      '<div class="sc-desc">' + s.desc + '</div>' +
      '<div class="sc-buff">' + s.buffText + '</div>' +
      '<div class="sc-online"><i></i>접속 중 ' + fmtNum(onlineNow(s)) + '명</div>' +
      '<div class="sc-players">모험가: ' + players + '</div>' +
      '</div>';
  }

  function renderServerScreen() {
    const acc = G.acc;
    if (!acc) { showScreen('title'); return; }
    const node = JOBS[acc.nodeId];
    $('serverAccount').innerHTML = '내 캐릭터: <b>Lv.' + acc.level + ' ' + esc(acc.name) + '</b> · <b>' + esc(node.name) + '</b> · 🪙 ' + fmtNum(acc.gold) + ' · 🐾 ' + (H0PetName(acc)) + ' <span style="margin-left:auto;color:#2f6a3a;font-size:12px">모든 서버 100% 공유</span>';
    if (!G.selServer || !SERVER_BY_ID[G.selServer]) G.selServer = acc.serverId || 1;
    $('serverCards').innerHTML = SERVERS.map(function (s) { return serverCardHtml(s, s.id === G.selServer, acc.serverId, true); }).join('');
    Array.prototype.forEach.call($('serverCards').querySelectorAll('.server-card'), function (el) {
      el.addEventListener('click', function () {
        G.selServer = +el.dataset.sid; SFX.click(); renderServerScreen();
      });
    });
  }
  function H0PetName(acc) { return acc.pet && PET_BY_ID[acc.pet] ? PET_BY_ID[acc.pet].name : '펫 없음'; }

  /* =============================================================== GAME */
  function buildPlayerState() {
    return {
      x: 900, y: 600, dir: 1, moving: false, walkT: 0, facing: -Math.PI / 2, lastMoveAngle: -Math.PI / 2,
      attackCd: 0, attackAnim: 0, attackDur: 0.26, comboIdx: -1, comboTimer: 0,
      dashT: 0, dashVx: 0, dashVy: 0, dashCd: 0, invulnT: 0, hurtT: 0,
      shield: 0, shieldUntil: 0, cds: { q: 0, w: 0, e: 0 }, potionCd: 0,
    };
  }

  function enterGame(serverId, mode, fromKind) {
    let acc = G.acc;
    acc.serverId = serverId;
    G.serverId = serverId;
    computeHero();
    G.player = buildPlayerState();
    G.buffs = { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } };
    G.dead = false; G.deadTimer = 0;
    G.cam = null; G.flash = 0.5; G.shake = 0;
    closeDialogue(); closeAllModals();
    showScreen('game');
    loadZone(mode || 'safe', fromKind);
    if (mode === 'safe' && !fromKind) {
      G.player.x = G.zone.playerSpawn.x; G.player.y = G.zone.playerSpawn.y;
    }
    const sv = SERVER_BY_ID[serverId];
    $('btnSound').textContent = acc.sound !== false ? '🔊' : '🔇';
    SFX.setEnabled(acc.sound !== false);
    toast('🌐 <b>' + sv.title + ' ' + sv.name + '</b>에 접속했습니다 · ' + G.zone.name + (G.zone.subtitle ? ' (' + G.zone.subtitle + ')' : ''), 'good', 2600);
    if (mode && mode !== 'safe') toast('📍 ' + G.zone.name + ' — ' + G.zone.subtitle, 'gold', 2200);
    const dh = $('desktopHint'); if (dh) { dh.classList.remove('fade'); clearTimeout(G.hintTimer); G.hintTimer = setTimeout(function () { dh.classList.add('fade'); }, 15000); }
    saveAcc();
    syncSkillsHud();
  }

  function safeReturnPos(fromKind) {
    if (fromKind === 'normal') return { x: 900, y: 235 };
    if (fromKind === 'elite') return { x: 1585, y: 650 };
    if (fromKind === 'boss') return { x: 220, y: 650 };
    return { x: 900, y: 600 };
  }

  function loadZone(kind, fromKind) {
    const acc = G.acc;
    G.zoneKind = kind;
    G.zone = buildZone(G.serverId, kind);
    G.effects = []; G.popups = []; G.particles = []; G.orbs = []; G.shots = []; G.pending = [];
    G.enemies = []; G.adventurers = []; G.dummies = [];
    G.portalDwell = 0; G.portalCooldown = 1.0; G.activePortal = null;
    G.dummyTotal = 0; G.dummyRecent = []; G.dummyLastHit = -99; G.dummyBest = 0;
    G.nearNpc = null;

    const p = G.player;
    const spawnPt = kind === 'safe' ? safeReturnPos(fromKind) : G.zone.playerSpawn;
    p.x = spawnPt.x; p.y = spawnPt.y; p.dashT = 0; p.facing = kind === 'safe' ? Math.PI / 2 : -Math.PI / 2; p.dir = 1;
    p.comboIdx = -1; p.comboTimer = 0; p.attackCd = 0; p.attackAnim = 0;

    if (kind === 'safe') {
      const dh = Math.round(2000000 * levelFactor(acc.level));
      G.dummies = G.zone.dummies.map(function (d) { return Object.assign({}, d, { hp: dh, maxHp: dh, wobble: 0, flash: 0, resetT: 0 }); });
      G.adventurers = (G.zone.adventurers || []).map(function (a) { return Object.assign({}, a); });
    } else {
      spawnEnemies(kind);
    }
    // pet placement
    G.pet.def = (acc.pet && PET_BY_ID[acc.pet]) ? PET_BY_ID[acc.pet] : null;
    G.pet.x = p.x - 46; G.pet.y = p.y + 4; G.pet.dir = 1;
    G.cam = null;
    $('bossBar').classList.toggle('hidden', kind !== 'boss');
    SFX.setBgmTempo(kind !== 'safe');
    updateZoneLabels();
  }

  function updateZoneLabels() {
    const sv = SERVER_BY_ID[G.serverId];
    setText($('hudServer'), sv.title + ' ' + sv.name);
    setText($('hudZone'), G.zone.name + (G.zone.subtitle ? ' · ' + G.zone.subtitle : ''));
  }

  function spawnEnemies(kind) {
    const acc = G.acc; const sv = SERVER_BY_ID[G.serverId]; const zone = G.zone;
    const density = sv.buffs.density || 1;
    if (kind === 'boss') {
      const def = MONSTERS[sv.boss];
      addEnemy(def, zone.bossSpawn.x, zone.bossSpawn.y, Math.min(CFG.MAX_LEVEL, acc.level + 3));
      return;
    }
    const points = zone.spawns.slice();
    for (let i = points.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = points[i]; points[i] = points[j]; points[j] = t; }
    let pi = 0;
    const nextPoint = function () {
      for (let k = 0; k < points.length; k++) {
        const pt = points[(pi++) % points.length];
        if (dist2(pt.x, pt.y, zone.playerSpawn.x, zone.playerSpawn.y) > 260) return pt;
      }
      return points[0];
    };
    if (kind === 'normal') {
      const count = Math.max(5, Math.round(8 * density));
      for (let i = 0; i < count; i++) {
        const pt = nextPoint();
        const def = MONSTERS[Math.random() < 0.05 ? 'boar' : pick(NORMAL_ROSTER)];
        addEnemy(def, pt.x + rand(-20, 20), pt.y + rand(-14, 14), acc.level);
      }
    } else {
      const elites = Math.max(3, Math.round(3 * density));
      for (let i = 0; i < elites; i++) { const pt = nextPoint(); addEnemy(MONSTERS[pick(ELITE_ROSTER)], pt.x, pt.y, Math.min(CFG.MAX_LEVEL, acc.level + 2)); }
      for (let i = 0; i < 2; i++) { const pt = nextPoint(); addEnemy(MONSTERS[pick(NORMAL_ROSTER)], pt.x, pt.y, acc.level); }
    }
  }

  function addEnemy(def, x, y, level) {
    const hp = monsterMaxHp(def, level);
    const e = {
      uid: G.uid++, def: def, x: x, y: y, homeX: x, homeY: y, level: level, hp: hp, maxHp: hp,
      radius: def.radius, facing: 1, state: 'idle', stateT: 0, windupDur: def.windup, atkCd: 0, specialCd: rand(2.5, 4.5),
      hitFlash: 0, spawnT: 0.4, deadT: 0, respawnT: 0, stunT: 0, phase: 1, bossCd: 1.6, patternIdx: 0,
      animT: Math.random() * 5, wanderT: rand(1, 3), tx: x, ty: y, chargeDir: 0, chargeHit: false, hpShowT: 0,
    };
    G.enemies.push(e);
    return e;
  }

  function respawnEnemy(e) {
    e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; e.state = 'idle'; e.stateT = 0; e.deadT = 0; e.spawnT = 0.4;
    e.stunT = 0; e.phase = 1; e.bossCd = 1.6; e.patternIdx = 0; e.specialCd = rand(2.5, 4.5); e.hitFlash = 0;
  }

  /* ---------------------------------------------------------- targets */
  function targetPoint(t, k) { return k === 'dummy' ? { x: t.x, y: t.y - 84 } : { x: t.x, y: t.y - 26 }; }

  function forEachTarget(cb) {
    for (let i = 0; i < G.enemies.length; i++) { const e = G.enemies[i]; if (e.deadT <= 0 && e.hp > 0 && e.spawnT <= 0.15) cb(e, 'enemy'); }
    if (G.zoneKind === 'safe') for (let i = 0; i < G.dummies.length; i++) cb(G.dummies[i], 'dummy');
  }

  function nearestTarget(x, y, maxDist, preferEnemy) {
    let best = null, bd = maxDist;
    forEachTarget(function (t, k) {
      const tp = targetPoint(t, k);
      let d = dist2(x, y - 26, tp.x, tp.y) - (k === 'dummy' ? 30 : t.radius * 0.5);
      if (preferEnemy && k === 'dummy') d += 18;
      if (d < bd) { bd = d; best = { t: t, k: k }; }
    });
    return best;
  }

  function targetsInCone(ox, oy, dir, arc, range) {
    const res = [];
    const cy = oy - 26;
    forEachTarget(function (t, k) {
      const tp = targetPoint(t, k);
      const dx = tp.x - ox, dy = tp.y - cy;
      let d = Math.hypot(dx, dy) - (k === 'dummy' ? 34 : t.radius * 0.6);
      if (d > range) return;
      if (d < 46 || arc >= Math.PI * 2 - 0.01) { res.push({ t: t, k: k }); return; }
      if (Math.abs(angDiff(Math.atan2(dy, dx), dir)) <= arc / 2 + 0.12) res.push({ t: t, k: k });
    });
    return res;
  }

  function targetsInCircle(cx, cy, radius) {
    const res = [];
    forEachTarget(function (t, k) {
      const tp = targetPoint(t, k);
      const d = Math.hypot(tp.x - cx, tp.y - cy) - (k === 'dummy' ? 26 : t.radius * 0.4);
      if (d <= radius) res.push({ t: t, k: k });
    });
    return res;
  }

  function targetsOnLine(x1, y1, x2, y2, width) {
    const res = [];
    const vx = x2 - x1, vy = y2 - y1; const len2 = vx * vx + vy * vy || 1;
    forEachTarget(function (t, k) {
      const tp = targetPoint(t, k);
      const tt = clamp(((tp.x - x1) * vx + (tp.y - y1) * vy) / len2, 0, 1);
      const px = x1 + vx * tt, py = y1 + vy * tt;
      const d = Math.hypot(tp.x - px, tp.y - py) - (k === 'dummy' ? 26 : t.radius * 0.4);
      if (d <= width / 2) res.push({ t: t, k: k });
    });
    return res;
  }

  /* ---------------------------------------------------------- fx utils */
  function addEffect(o) { if (o.t === undefined) o.t = 0; G.effects.push(o); return o; }
  function popup(x, y, text, color, size, crit, label, extra) {
    const o = { x: x, y: y, text: String(text), color: color || '#fff36b', size: size || 30, crit: !!crit, label: label || null, t: 0, dur: 0.92, rise: 78, drift: rand(-18, 18), tilt: rand(-0.1, 0.1) };
    if (extra) Object.assign(o, extra);
    G.popups.push(o);
    if (G.popups.length > 90) G.popups.shift();
  }
  function burst(x, y, color, count, speed, size, square) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(speed * 0.3, speed);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * 0.3, life: rand(0.25, 0.6), maxLife: 0.6, size: size || 6, color: color, gravity: 320, square: !!square });
    }
    if (G.particles.length > 260) G.particles.splice(0, G.particles.length - 260);
  }
  function playHit(crit) {
    if (G.time - G.lastHitSfx < 0.04) return;
    G.lastHitSfx = G.time;
    SFX.hit(crit);
  }

  function damagePopupAt(x, y, amount, crit, opts) {
    const col = (opts && opts.color) || '#fff36b';
    popup(x + rand(-46, 46), y + rand(-26, 10), fmtNum(amount), crit ? '#fff36b' : col, crit ? 46 : 32, crit, crit ? 'CRITICAL!' : null, { drift: rand(-26, 26), rise: rand(74, 100) });
  }

  function rollDamage(baseMult, sk) {
    const acc = G.acc; const H = G.H; const p = G.player; const now = G.time;
    let dmg = H.atk * baseMult * rand(0.92, 1.08);
    if (now < G.buffs.atk.until) dmg *= 1 + G.buffs.atk.v;
    let crit = Math.random() * 100 < H.crit + ((sk && sk.critBonus) || 0);
    if (crit) dmg *= H.critDmg;
    return { amount: dmg, crit: crit };
  }

  function applyHit(target, amount, crit, opts, sk) {
    if (target.k === 'dummy') { hitDummy(target.t, amount, crit, opts, sk); return; }
    const e = target.t;
    if (e.deadT > 0 || e.hp <= 0) return;
    amount = Math.max(1, Math.round(amount));
    e.hp -= amount;
    e.hitFlash = 0.14; e.hpShowT = 3;
    G.acc.stats.totalDmg += amount;
    const top = e.y - 78 * e.def.scale - (e.def.tier === 'boss' ? 40 : 0);
    damagePopupAt(e.x, top, amount, crit, opts);
    addEffect({ kind: 'spark', x: e.x + rand(-14, 14), y: e.y - 42 * e.def.scale + rand(-12, 12), color: crit ? '#ffe066' : (opts && opts.fxColor) || (sk && sk.color) || '#fff', radius: crit ? 52 : 38, dur: 0.22, seed: Math.random() * 6 });
    playHit(crit);
    if (sk) {
      if (sk.knock && e.def.tier === 'normal') { e.stunT = Math.max(e.stunT, 0.45); e.knockT = 0.16; e.knockVx = Math.cos(opts.dir) * sk.knock * 2.2; e.knockVy = Math.sin(opts.dir) * sk.knock * 2.2; }
      if (sk.freeze && e.def.tier !== 'boss') e.stunT = Math.max(e.stunT, sk.freeze);
    }
    if (e.hp <= 0) killEnemy(e);
  }

  function hitDummy(d, amount, crit, opts, sk) {
    const now = G.time; const acc = G.acc;
    amount = Math.max(1, Math.round(amount));
    if (now - G.dummyLastHit > 12) { G.dummyTotal = 0; G.dummyRecent = []; G.dummyWindowStart = now; }
    if (G.dummyRecent.length === 0) G.dummyWindowStart = now;
    G.dummyTotal += amount;
    G.dummyRecent.push({ t: now, dmg: amount });
    G.dummyLastHit = now;
    const dps = currentDps();
    if (dps > G.dummyBest) G.dummyBest = dps;
    if (dps > (acc.stats.bestDps || 0)) acc.stats.bestDps = Math.round(dps);
    d.flash = 0.16; d.wobble = Math.max(d.wobble, crit ? 1.2 : 0.85); d.hp -= amount; d.resetT = 1.6;
    if (d.hp <= 0) { d.hp = d.maxHp; burst(d.x, d.y - 110, '#ffe066', 16, 240, 7); popup(d.x, d.y - 220, '으앙!', '#ffd0d8', 24, false, null); }
    popup(d.x + rand(-46, 46), d.y - 130 + rand(-26, 10), fmtNum(amount), crit ? '#fff36b' : '#fff36b', crit ? 46 : 32, crit, crit ? 'CRITICAL!' : null, { drift: rand(-26, 26), rise: rand(74, 100) });
    addEffect({ kind: 'spark', x: d.x + rand(-18, 18), y: d.y - 110 + rand(-20, 16), color: crit ? '#ffe066' : (sk && sk.color) || '#fff', radius: crit ? 54 : 38, dur: 0.22, seed: Math.random() * 6 });
    acc.stats.totalDmg += amount;
    playHit(crit);
    questAdd('dummy', amount);
  }

  function currentDps() {
    const now = G.time;
    while (G.dummyRecent.length && now - G.dummyRecent[0].t > 5) G.dummyRecent.shift();
    if (!G.dummyRecent.length) return 0;
    let sum = 0; for (let i = 0; i < G.dummyRecent.length; i++) sum += G.dummyRecent[i].dmg;
    const win = Math.max(0.6, Math.min(5, now - G.dummyWindowStart));
    return sum / win;
  }

  /* ----------------------------------------------------------- rewards */
  function healPlayer(pct, silent) {
    const acc = G.acc, H = G.H, p = G.player;
    const amt = Math.round(H.hpMax * pct);
    const before = acc.hp;
    acc.hp = Math.min(H.hpMax, acc.hp + amt);
    const real = Math.round(acc.hp - before);
    if (real > 0 && !silent) popup(p.x + rand(-10, 10), p.y - 118, '+' + fmtNum(real), '#7dff9a', 28, false, null);
    if (real > 0) addEffect({ kind: 'spark', x: p.x, y: p.y - 50, color: '#8dffb0', radius: 46, dur: 0.3, seed: Math.random() * 6 });
  }
  function addShield(pct, dur) {
    const p = G.player; const H = G.H;
    p.shield = Math.max(p.shield, Math.round(H.hpMax * pct));
    p.shieldUntil = G.time + (dur || 6);
  }

  function addExp(amount) {
    const acc = G.acc;
    if (!acc || acc.level >= CFG.MAX_LEVEL) return;
    acc.exp += amount;
    let leveled = 0;
    while (acc.level < CFG.MAX_LEVEL && acc.exp >= expNeed(acc.level)) {
      acc.exp -= expNeed(acc.level); acc.level += 1; acc.sp += CFG.SP_PER_LEVEL; leveled++;
    }
    if (acc.level >= CFG.MAX_LEVEL) acc.exp = 0;
    computeHero();
    if (leveled > 0) {
      acc.hp = G.H.hpMax; acc.mp = G.H.mpMax;
      SFX.levelup();
      const p = G.player;
      addEffect({ kind: 'levelup', x: p.x, y: p.y + 10, color: '#ffe066', dur: 1.1 });
      burst(p.x, p.y - 50, '#ffe066', 24, 300, 8, true);
      showLevelUpFx(acc.level);
      toast('🎉 레벨 업! <b>Lv.' + acc.level + '</b> · SP +' + (leveled * CFG.SP_PER_LEVEL), 'lvl', 2600);
      const ni = nextAdvInfo();
      if (ni && ni.can) setTimeout(function () { toast('⚡ 전직이 가능합니다! 수련장 안내원 강산 또는 캐릭터 창에서 전직하세요.', 'gold', 3200); }, 1000);
      syncSkillsHud();
      saveAcc();
    }
  }

  function showLevelUpFx(lv) {
    const el = $('levelupFx');
    el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden');
    $('lvText').textContent = 'Lv.' + lv + (lv === CFG.MAX_LEVEL ? ' · 만렙 달성!' : '');
    clearTimeout(el.__tm);
    el.__tm = setTimeout(function () { el.classList.add('hidden'); }, 1800);
  }

  function killEnemy(e) {
    const acc = G.acc; const def = e.def; const tier = def.tier;
    const sv = SERVER_BY_ID[G.serverId];
    e.hp = 0; e.deadT = 0.5; e.state = 'dead';
    const gold = Math.round(monsterGold(def, e.level) * (1 + sv.buffs.gold));
    const exp = Math.round(monsterExp(def, e.level) * (1 + sv.buffs.exp));
    acc.gold += gold;
    popup(e.x + rand(-16, 16), e.y - 40, '+' + fmtNum(gold) + ' G', '#ffd24a', 24, false, null, { rise: 56, dur: 1.0 });
    addExp(exp);
    if (tier !== 'normal') popup(e.x, e.y - 100, 'EXP +' + fmtNum(exp), '#8fe0ff', 22, false, null, { rise: 60, dur: 1.05 });
    if (Math.random() < 0.15) {
      acc.inv.potions.hp1 = (acc.inv.potions.hp1 || 0) + 1;
      popup(e.x, e.y - 130, '💊 초롱 HP 물약 +1', '#9fffb0', 20, false, null, { rise: 70, dur: 1.1 });
    }
    acc.stats.kills++;
    if (tier === 'elite') acc.stats.elite++;
    if (tier === 'boss') acc.stats.boss++;
    questAdd(tier === 'normal' ? 'killNormal' : tier === 'elite' ? 'killElite' : 'killBoss', 1);
    burst(e.x, e.y - 40, def.accent, tier === 'boss' ? 40 : 14, tier === 'boss' ? 460 : 260, 8, true);
    burst(e.x, e.y - 40, def.body, tier === 'boss' ? 30 : 10, 220, 7, false);
    G.shake = Math.max(G.shake, tier === 'boss' ? 20 : tier === 'elite' ? 9 : 4);
    if (tier === 'boss') {
      SFX.boom(); G.flash = 0.55;
      toast('🏆 <b>' + def.name + '</b> 격파! 보상 +' + fmtNum(gold) + ' G', 'gold', 3400);
    } else if (tier === 'elite') {
      SFX.boom();
      toast('💥 엘리트 <b>' + def.name + '</b> 처치! +' + fmtNum(gold) + ' G', 'gold', 2000);
    }
    e.respawnT = tier === 'boss' ? 8 : tier === 'elite' ? 7 : 5;
    saveAcc();
  }

  /* ----------------------------------------------------------- quests */
  function questAdd(type, amount) {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId];
    if (!q || q.type !== type) return;
    const before = acc.quest.prog;
    acc.quest.prog = Math.min(q.goal, before + amount);
    if (before < q.goal && acc.quest.prog >= q.goal) {
      toast('📜 퀘스트 완료! <b>' + q.title + '</b> — 수련장 안내원에게 보고하세요!', 'gold', 3000);
      SFX.buy();
      saveAcc();
    }
  }
  function questReady() { const q = QUEST_BY_ID[G.acc.quest.activeId]; return q && G.acc.quest.prog >= q.goal; }

  function claimQuest() {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId];
    if (!q || acc.quest.prog < q.goal) return false;
    acc.gold += q.reward.gold;
    if (q.reward.items) for (const id in q.reward.items) acc.inv.potions[id] = (acc.inv.potions[id] || 0) + q.reward.items[id];
    if (q.reward.eggs) for (const id in q.reward.eggs) acc.inv.eggs[id] = (acc.inv.eggs[id] || 0) + q.reward.eggs[id];
    if (!acc.quest.doneIds.includes(q.id)) acc.quest.doneIds.push(q.id);
    let nextId = 'qr1';
    if (q.id === 'q1') nextId = 'q2'; else if (q.id === 'q2') nextId = 'q3'; else if (q.id === 'q3') nextId = 'q4'; else if (q.id === 'q4') nextId = 'qr1'; else if (q.id === 'qr1') nextId = 'qr2'; else nextId = 'qr1';
    acc.quest.activeId = nextId; acc.quest.prog = 0;
    computeHero();
    addExp(expNeed(acc.level) * q.reward.expLevels);
    SFX.levelup();
    toast('🎁 퀘스트 보상 획득! +' + fmtNum(q.reward.gold) + ' G · ' + q.rewardText.replace(/^[^·]*·\s*/, ''), 'gold', 3200);
    saveAcc();
    return true;
  }

  /* -------------------------------------------------------- player acts */
  function aimDirection(target) {
    const p = G.player;
    if (target) {
      const tp = targetPoint(target.t, target.k);
      return Math.atan2(tp.y - (p.y - 26), tp.x - p.x);
    }
    return p.facing;
  }

  function doAttack() {
    const p = G.player; const H = G.H; const acc = G.acc;
    if (G.dead || p.attackCd > 0 || p.dashT > 0 || G.modalOpen || G.dialogue) return;
    const now = G.time;
    if (p.comboTimer <= 0) p.comboIdx = 0; else p.comboIdx = (p.comboIdx + 1) % 3;
    const combo = p.comboIdx;
    const spdBuff = now < G.buffs.spd.until ? 1 + G.buffs.spd.v : 1;
    const interval = 0.30 / (H.atkSpeed * spdBuff);
    p.attackCd = interval; p.comboTimer = 1.15;
    p.attackDur = Math.min(0.28, interval * 0.92); p.attackAnim = p.attackDur;
    const tgt = nearestTarget(p.x, p.y, 260, false);
    const dir = aimDirection(tgt);
    p.facing = dir; p.dir = Math.cos(dir) >= 0 ? 1 : -1;
    if (!tgt) p.lastMoveAngle = dir;
    const mult = [1.0, 1.12, 1.7][combo];
    const range = [158, 158, 186][combo];
    const arc = [1.4, 1.4, 2.5][combo];
    const color = (H.node.weapon && H.node.weapon.color) || H.node.color;
    SFX.slash();
    G.pending.push({
      at: now + p.attackDur * 0.38, fn: function () {
        const targets = targetsInCone(p.x, p.y, dir, arc, range);
        targets.forEach(function (tg) {
          const r = rollDamage(mult, null);
          applyHit(tg, r.amount, r.crit, { dir: dir, color: '#fff36b', fxColor: color }, null);
        });
        addEffect({ kind: combo === 2 ? 'spin' : 'slash', x: p.x, y: p.y - 26, dir: dir, radius: range, arc: arc, color: color, dur: combo === 2 ? 0.32 : 0.24 });
        if (targets.length) addEffect({ kind: 'impact', x: p.x + Math.cos(dir) * range * 0.62, y: p.y - 30 + Math.sin(dir) * range * 0.4, dur: 0.24, color: color });
        if (combo === 2) G.shake = Math.max(G.shake, 6);
      },
    });
  }

  function doDash() {
    const p = G.player;
    if (G.dead || p.dashCd > 0 || p.dashT > 0 || G.modalOpen || G.dialogue) return;
    const mv = inputVector();
    let ang = p.facing;
    if (mv.x || mv.y) ang = Math.atan2(mv.y, mv.x);
    p.dashT = 0.17; p.dashVx = Math.cos(ang) * 820; p.dashVy = Math.sin(ang) * 820; p.dashCd = 1.25;
    p.invulnT = Math.max(p.invulnT, 0.34); p.dir = Math.cos(ang) >= 0 ? 1 : -1;
    SFX.dash();
    addEffect({ kind: 'dash', x1: p.x, y1: p.y, x2: p.x + Math.cos(ang) * 150, y2: p.y + Math.sin(ang) * 150, color: '#bfe8ff', dur: 0.32 });
    burst(p.x, p.y - 18, '#d6f0ff', 8, 140, 6);
  }

  function quickPotion() {
    const acc = G.acc; const p = G.player;
    if (G.dead || p.potionCd > 0) return;
    let id = acc.quickPotion;
    if (!id || !(acc.inv.potions[id] > 0) || POTION_BY_ID[id].kind !== 'hp') {
      id = ['hp1', 'hp2'].find(function (k) { return (acc.inv.potions[k] || 0) > 0; });
    }
    if (!id) { toast('HP 물약이 없습니다! 수련광장의 초롱 약초방에서 구매하세요.', 'bad'); SFX.deny(); return; }
    usePotion(id);
    p.potionCd = 0.55;
  }

  function usePotion(id) {
    const acc = G.acc; const H = G.H; const p = G.player;
    const def = POTION_BY_ID[id];
    if (!def) return false;
    if (!((acc.inv.potions[id] || 0) > 0)) { SFX.deny(); return false; }
    if (def.kind === 'hp') {
      if (acc.hp >= H.hpMax - 1) { if (!G.dialogue) toast('HP가 이미 가득 차 있어요', 'bad', 1300); SFX.deny(); return false; }
      acc.inv.potions[id]--; healPlayer(def.healPct); SFX.potion();
    } else if (def.kind === 'mp') {
      if (acc.mp >= H.mpMax - 1) { if (!G.dialogue) toast('MP가 이미 가득 차 있어요', 'bad', 1300); SFX.deny(); return false; }
      acc.inv.potions[id]--; const amt = Math.round(H.mpMax * def.healPct); acc.mp = Math.min(H.mpMax, acc.mp + amt);
      popup(p.x + rand(-10, 10), p.y - 118, '+' + fmtNum(amt) + ' MP', '#8fd0ff', 26, false, null);
      addEffect({ kind: 'spark', x: p.x, y: p.y - 50, color: '#8fd0ff', radius: 46, dur: 0.3, seed: Math.random() * 6 }); SFX.potion();
    } else if (def.kind === 'buff') {
      acc.inv.potions[id]--;
      G.buffs[def.buff] = { v: def.value, until: G.time + def.duration };
      addEffect({ kind: 'spark', x: p.x, y: p.y - 50, color: def.color, radius: 60, dur: 0.35, seed: Math.random() * 6 });
      burst(p.x, p.y - 40, def.color, 14, 200, 7);
      toast((def.buff === 'atk' ? '💪 공격력' : '💨 이동·공격 속도') + ' +' + Math.round(def.value * 100) + '% (' + def.duration + '초)', 'good', 2000);
      SFX.potion();
    }
    saveAcc();
    return true;
  }

  function castSkill(slot) {
    const p = G.player; const acc = G.acc; const H = G.H;
    if (G.dead || G.modalOpen || G.dialogue) return;
    const idx = slot === 'q' ? 0 : slot === 'w' ? 1 : 2;
    const sk = H.node.skills[idx];
    if (!sk) { toast('Lv.' + (CFG.ADV_LEVELS[H.node.stage] || 20) + ' 전직 후 해금되는 스킬입니다!', 'bad', 1600); return; }
    if (p.cds[slot] > 0 || p.dashT > 0) return;
    if (acc.mp < sk.mp) { toast('MP가 부족합니다! (필요 MP ' + sk.mp + ')', 'bad', 1400); SFX.deny(); return; }
    const now = G.time;
    acc.mp -= sk.mp;
    p.cds[slot] = sk.cd * (now < G.buffs.spd.until ? 0.9 : 1);
    p.attackDur = 0.26; p.attackAnim = 0.26;
    const tgt = nearestTarget(p.x, p.y, Math.max(sk.range || 0, 460), true);
    const dir = aimDirection(tgt);
    p.facing = dir; p.dir = Math.cos(dir) >= 0 ? 1 : -1;
    executeSkill(sk, dir, tgt);
    saveAcc();
  }

  function skillHitAll(targets, sk, dir, delayEach, count) {
    const now = G.time; count = count || 1;
    for (let h = 0; h < count; h++) {
      G.pending.push({
        at: now + (delayEach || 0) + h * 0.075, fn: function () {
          targets.forEach(function (tg) {
            if (tg.k === 'enemy' && (tg.t.deadT > 0 || tg.t.hp <= 0)) return;
            const r = rollDamage(sk.mult, sk);
            applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color, color: '#fff36b' }, sk);
          });
        },
      });
    }
  }

  function executeSkill(sk, dir, primary) {
    const p = G.player; const now = G.time; const H = G.H;
    const ox = p.x, oyBase = p.y - 26;
    const t = sk.type;
    const selfTargets = function () { const tp = targetPoint(primary.t, primary.k); return { x: tp.x, y: tp.y }; };

    if (t === 'slash' || t === 'uppercut') {
      const targets = targetsInCone(ox, p.y, dir, sk.arc, sk.range);
      if (t === 'slash') {
        addEffect({ kind: 'slash', x: ox, y: oyBase, dir: dir, radius: sk.range, arc: sk.arc, color: sk.color, dur: 0.30 });
        G.pending.push({ at: now + 0.06, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
      } else {
        addEffect({ kind: 'uppercut', x: ox, y: oyBase, dir: dir, radius: sk.range + 30, color: sk.color, dur: 0.36 });
        G.pending.push({ at: now + 0.07, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
        G.shake = Math.max(G.shake, 8);
      }
    } else if (t === 'multi') {
      const dur = sk.hits >= 8 ? 0.62 : sk.hits >= 5 ? 0.42 : 0.34;
      const gap = dur / sk.hits;
      for (let i = 0; i < sk.hits; i++) {
        const d2 = dir + rand(-0.18, 0.18);
        G.pending.push({
          at: now + i * gap, fn: function () {
            const targets = targetsInCone(p.x, p.y, dir, sk.arc, sk.range + rand(-6, 14));
            targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); });
            addEffect({ kind: 'slash', x: p.x, y: p.y - 26, dir: d2, radius: sk.range * rand(0.82, 1.06), arc: sk.arc * 0.75, color: i % 2 ? '#ffffff' : sk.color, dur: 0.22 });
            if (i === sk.hits - 1) { addEffect({ kind: 'impact', x: p.x + Math.cos(dir) * sk.range * 0.6, y: p.y - 30 + Math.sin(dir) * sk.range * 0.4, dur: 0.26, color: sk.color }); G.shake = Math.max(G.shake, 7); }
          },
        });
      }
    } else if (t === 'spin') {
      const targets = targetsInCircle(p.x, p.y - 26, sk.radius);
      addEffect({ kind: 'spin', x: p.x, y: p.y - 26, dir: dir, radius: sk.radius, color: sk.color, dur: 0.38 });
      G.pending.push({ at: now + 0.08, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - (p.y - 26), targetPoint(tg.t, tg.k).x - p.x), fxColor: sk.color }, sk); }); } });
      G.shake = Math.max(G.shake, 6);
    } else if (t === 'wave') {
      const targets = targetsInCone(ox, p.y, dir, sk.arc, sk.range);
      addEffect({ kind: 'wave', x: ox, y: oyBase, dir: dir, range: sk.range, arc: sk.arc, color: sk.color, dur: 0.42 });
      G.pending.push({ at: now + 0.12, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
    } else if (t === 'beam') {
      const ex = ox + Math.cos(dir) * sk.length, ey = p.y - 26 + Math.sin(dir) * sk.length;
      const targets = targetsOnLine(ox, p.y - 26, ex, ey, sk.width);
      addEffect({ kind: 'beam', x: ox, y: oyBase, dir: dir, length: sk.length, width: sk.width, color: sk.color, dur: 0.46 });
      const hits = sk.hits || 1;
      for (let h = 0; h < hits; h++) {
        G.pending.push({ at: now + 0.06 + h * 0.08, fn: function () {
          targets.forEach(function (tg) { if (tg.k === 'enemy' && (tg.t.deadT > 0 || tg.t.hp <= 0)) return; const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); });
        } });
      }
      G.shake = Math.max(G.shake, 10);
    } else if (t === 'nova') {
      const targets = targetsInCircle(p.x, p.y - 26, sk.radius);
      addEffect({ kind: 'nova', x: p.x, y: p.y - 10, radius: sk.radius, color: sk.color, dur: 0.52 });
      G.pending.push({ at: now + 0.07, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - (p.y - 26), targetPoint(tg.t, tg.k).x - p.x), fxColor: sk.color }, sk); }); } });
      G.shake = Math.max(G.shake, 11);
      burst(p.x, p.y - 20, sk.color, 22, 320, 8, true);
      SFX.boom();
    } else if (t === 'aoe') {
      let tx, ty;
      if (primary) { const tp = selfTargets(); tx = tp.x; ty = tp.y; } else { tx = ox + Math.cos(dir) * 150; ty = p.y + Math.sin(dir) * 120; }
      addEffect({ kind: 'aoe', x: ox, y: oyBase, tx: tx, ty: ty, radius: sk.radius, color: sk.color, dur: 0.55, seed: Math.random() * 6 });
      G.pending.push({ at: now + 0.2, fn: function () {
        const targets = targetsInCircle(tx, ty, sk.radius);
        targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - ty, targetPoint(tg.t, tg.k).x - tx), fxColor: sk.color }, sk); });
        burst(tx, ty, sk.color, 20, 340, 8, true); addEffect({ kind: 'impact', x: tx, y: ty, dur: 0.3, color: sk.color });
        G.shake = Math.max(G.shake, 12); SFX.boom();
      } });
    } else if (t === 'projectile') {
      let tx, ty;
      if (primary) { const tp = selfTargets(); tx = tp.x; ty = tp.y; } else { tx = ox + Math.cos(dir) * 280; ty = p.y - 26 + Math.sin(dir) * 280; }
      G.shots.push({ x: ox, y: oyBase, sx: ox, sy: oyBase, tx: tx, ty: ty, speed: 900, r: 18, color: sk.color, sk: sk, dir: dir, hitIds: {}, travel: 0, pierceLeft: sk.pierce || 0, exploded: false });
      // launch flash
      addEffect({ kind: 'spark', x: ox + Math.cos(dir) * 30, y: oyBase + Math.sin(dir) * 30, color: sk.color, radius: 40, dur: 0.2, seed: Math.random() * 6 });
    } else if (t === 'chain') {
      const start = primary || nearestTarget(p.x, p.y, sk.range, true);
      if (!start) { addEffect({ kind: 'spark', x: ox + Math.cos(dir) * 60, y: oyBase + Math.sin(dir) * 60, color: sk.color, radius: 70, dur: 0.3, seed: 2 }); return; }
      const points = [{ x: p.x, y: p.y }];
      const hitSet = new Set(); let cur = start;
      for (let i = 0; i < sk.targets && cur; i++) {
        hitSet.add(cur.t); points.push({ x: cur.t.x, y: cur.t.y });
        let bn = null, bd = 250;
        forEachTarget(function (t2, k2) { if (hitSet.has(t2)) return; const tp = targetPoint(t2, k2); const d = dist2(tp.x, tp.y, cur.t.x, cur.t.y); if (d < bd) { bd = d; bn = { t: t2, k: k2 }; } });
        cur = bn;
      }
      addEffect({ kind: 'chain', points: points, color: sk.color, dur: 0.38 });
      G.pending.push({ at: now + 0.06, fn: function () {
        points.slice(1).forEach(function (pt, i) {
          const tg = { t: null, k: 'enemy' };
          // find the target object near point among hit set
          forEachTarget(function (t2, k2) { if (hitSet.has(t2) && Math.abs(t2.x - pt.x) < 1 && Math.abs(t2.y - pt.y) < 1) { tg.t = t2; tg.k = k2; } });
          if (tg.t) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }
        });
      } });
    } else if (t === 'meteors') {
      const spots = [];
      const others = [];
      forEachTarget(function (t2, k2) { others.push({ t: t2, k: k2 }); });
      if (primary) { const tp = selfTargets(); spots.push({ x: tp.x, y: tp.y }); }
      // add more spots on other targets within range
      for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = others[i]; others[i] = others[j]; others[j] = tmp; }
      for (let i = 0; i < others.length && spots.length < sk.count; i++) {
        const tp = targetPoint(others[i].t, others[i].k);
        if (Math.hypot(tp.x - p.x, tp.y - p.y) > (sk.range || 460) + 40) continue;
        if (spots.some(function (s) { return Math.hypot(s.x - tp.x, s.y - tp.y) < 40; })) continue;
        spots.push({ x: tp.x, y: tp.y });
      }
      while (spots.length < sk.count) {
        const a = Math.random() * Math.PI * 2, rd = rand(60, 260);
        spots.push({ x: clamp(p.x + Math.cos(a) * rd, 40, G.zone.w - 40), y: clamp(p.y + Math.sin(a) * rd * 0.7, 60, G.zone.h - 40) });
      }
      spots.forEach(function (s, i) {
        const dly = i * 0.13;
        addEffect({ kind: 'meteor', tx: s.x, ty: s.y, radius: sk.radius, color: sk.color, dur: 0.62, t: -dly, seed: Math.random() * 6 });
        G.pending.push({ at: now + dly + 0.28, fn: function () {
          const targets = targetsInCircle(s.x, s.y, sk.radius);
          targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - s.y, targetPoint(tg.t, tg.k).x - s.x), fxColor: sk.color }, sk); });
          burst(s.x, s.y, sk.color, 12, 280, 7, true); SFX.boom(); G.shake = Math.max(G.shake, 8);
        } });
      });
    } else if (t === 'dashStrike') {
      const ex = ox + Math.cos(dir) * sk.length, ey = p.y + Math.sin(dir) * sk.length;
      const targets = targetsOnLine(ox, p.y - 26, ex, ey - 26, sk.width);
      addEffect({ kind: 'dash', x1: ox, y1: p.y, x2: ex, y2: ey, color: sk.color, dur: 0.34 });
      G.pending.push({ at: now + 0.08, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); G.shake = Math.max(G.shake, 8); } });
      // move player there quickly
      p.dashT = 0.15; p.dashVx = (ex - ox) / 0.15; p.dashVy = (ey - p.y) / 0.15; p.invulnT = Math.max(p.invulnT, 0.25);
      burst(ox, p.y - 20, sk.color, 10, 200, 7);
    }

    // self effects
    if (sk.healPct) healPlayer(sk.healPct);
    if (sk.shieldPct) addShield(sk.shieldPct, sk.buffDur || 6);
    if (sk.atkBuff) { G.buffs.atk = { v: Math.max(G.buffs.atk.v, sk.atkBuff), until: Math.max(G.buffs.atk.until, now + (sk.buffDur || 8)) }; toast('🔥 공격력 폭주 +' + Math.round(sk.atkBuff * 100) + '%!', 'gold', 1800); }
    SFX.skill(t);
  }

  function updateShots(dt) {
    const p = G.player;
    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i]; const sk = s.sk;
      const dx = s.tx - s.x, dy = s.ty - s.y; const d = Math.hypot(dx, dy); const step = s.speed * dt;
      s.travel += step;
      if (d <= step + 4) {
        // arrive
        const targets = targetsInCircle(s.tx, s.ty, sk.radius);
        targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: s.dir, fxColor: sk.color }, sk); });
        addEffect({ kind: 'impact', x: s.tx, y: s.ty, dur: 0.3, color: sk.color });
        addEffect({ kind: 'aoe', x: s.tx, y: s.ty, tx: s.tx, ty: s.ty, radius: sk.radius, color: sk.color, dur: 0.3, t: 0.18, seed: Math.random() * 6 });
        burst(s.tx, s.ty, sk.color, 14, 280, 7, true);
        G.shake = Math.max(G.shake, 6); SFX.boom();
        G.shots.splice(i, 1);
        continue;
      }
      s.x += (dx / d) * step; s.y += (dy / d) * step;
      if (s.travel % 60 < step) addEffect({ kind: 'spark', x: s.x, y: s.y, color: sk.color, radius: 22, dur: 0.2, seed: Math.random() * 6 });
      if (s.travel > 900) { G.shots.splice(i, 1); }
    }
  }

  /* --------------------------------------------------------- enemy AI */
  function enrageMul(e) { return e.def.tier === 'boss' ? (e.phase === 3 ? 1.25 : e.phase === 2 ? 1.12 : 1) : 1; }

  function damagePlayer(raw, opts) {
    const acc = G.acc; const H = G.H; const p = G.player;
    if (G.dead) return;
    if (p.invulnT > 0) { popup(p.x + rand(-10, 10), p.y - 120, 'MISS', '#bfe8ff', 24, false, null, { dur: 0.6, rise: 40 }); return; }
    opts = opts || {};
    let dmg = raw * (100 / (100 + H.def));
    if (p.shield > 0) {
      const ab = Math.min(p.shield, dmg); p.shield -= ab; dmg -= ab;
      if (p.shield <= 0) { p.shield = 0; addEffect({ kind: 'impact', x: p.x, y: p.y - 40, dur: 0.3, color: '#bfe8ff' }); }
    }
    dmg = Math.max(1, Math.round(dmg));
    if (dmg > 0) {
      acc.hp -= dmg;
      popup(p.x + rand(-14, 14), p.y - 112, '-' + fmtNum(dmg), '#ff5c6c', opts.big ? 36 : 28, false, null, { dur: 0.8, rise: 60, stroke: '#3a0a10' });
      p.hurtT = 0.3; p.invulnT = Math.max(p.invulnT, 0.22); G.lastHurt = G.time;
      G.shake = Math.max(G.shake, opts.shake || 6);
      SFX.hurt();
      if (acc.hp <= 0) { acc.hp = 0; playerDie(); }
    }
  }

  function playerDie() {
    const acc = G.acc; const p = G.player;
    G.dead = true; G.deadTimer = 1.7; acc.stats.deaths++;
    $('deathFx').classList.remove('hidden');
    SFX.death();
    burst(p.x, p.y - 40, '#ff8fa3', 20, 240, 8);
    saveAcc();
  }

  function revivePlayer() {
    const acc = G.acc;
    G.dead = false; G.deadTimer = 0;
    computeHero();
    acc.hp = G.H.hpMax; acc.mp = Math.round(G.H.mpMax * 0.6);
    G.buffs = { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } };
    $('deathFx').classList.add('hidden');
    loadZone('safe');
    G.player.x = G.zone.playerSpawn.x; G.player.y = G.zone.playerSpawn.y;
    G.flash = 0.6;
    toast('💫 김해 수련광장에서 다시 일어났습니다. HP가 회복되었어요.', 'good', 2600);
    saveAcc();
  }

  function updateEnemies(dt) {
    const p = G.player; const zone = G.zone;
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i]; const def = e.def;
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      if (e.deadT > 0) { e.deadT -= dt; if (e.deadT <= 0) e.hp = 0; continue; }
      if (e.hp <= 0) { e.respawnT -= dt; if (e.respawnT <= 0) respawnEnemy(e); continue; }
      e.animT += dt; if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      // knock movement
      if (e.knockT > 0) { e.knockT -= dt; e.x = clamp(e.x + e.knockVx * dt, 60, zone.w - 60); e.y = clamp(e.y + e.knockVy * dt, 80, zone.h - 60); }
      if (e.stunT > 0) { e.stunT -= dt; if (e.stunT <= 0 && e.state === 'stunned') e.state = 'chase'; else if (e.stunT > 0 && def.tier !== 'boss') { if (e.state !== 'windup' && e.state !== 'recover') e.state = 'stunned'; } }

      const dx = p.x - e.x, dy = p.y - e.y; const d = Math.hypot(dx, dy);
      if (def.tier === 'boss') { updateBoss(e, dt, d, dx, dy); continue; }

      if (e.state === 'stunned') { continue; }
      if (e.state === 'windup') {
        e.stateT += dt;
        if (e.stateT >= e.windupDur) {
          e.state = 'recover'; e.stateT = 0;
          addEffect({ kind: 'enemySlash', x: e.x, y: e.y - 26, dir: Math.atan2(dy, dx), radius: e.range + 8, color: '#ff5c5c', dur: 0.26 });
          if (Math.hypot(p.x - e.x, p.y - e.y) <= e.range + 30) damagePlayer(monsterAtk(def, e.level) * enrageMul(e), { shake: def.tier === 'elite' ? 9 : 5 });
        }
        continue;
      }
      if (e.state === 'recover') { e.stateT += dt; if (e.stateT >= 0.42) { e.state = 'chase'; } continue; }
      if (e.state === 'idle') {
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = rand(1.8, 4); const a = Math.random() * Math.PI * 2; e.tx = clamp(e.homeX + Math.cos(a) * 90, 60, zone.w - 60); e.ty = clamp(e.homeY + Math.sin(a) * 90, 80, zone.h - 60); }
        const wd = Math.hypot(e.tx - e.x, e.ty - e.y);
        if (wd > 8) { e.x += (e.tx - e.x) / wd * def.spd * 0.35 * dt; e.y += (e.ty - e.y) / wd * def.spd * 0.35 * dt; e.facing = e.tx >= e.x ? 1 : -1; }
        if (d < (def.tier === 'elite' ? 520 : 380)) { e.state = 'chase'; }
        continue;
      }
      // chase
      e.atkCd = Math.max(0, e.atkCd - dt);
      e.specialCd -= dt;
      e.facing = dx >= 0 ? 1 : -1;
      const aggro = def.tier === 'elite' ? 640 : 460;
      if (d > aggro && Math.hypot(e.x - e.homeX, e.y - e.homeY) > 40) {
        // leashed: walk home
        const hd = Math.hypot(e.homeX - e.x, e.homeY - e.y);
        e.x += (e.homeX - e.x) / hd * def.spd * 0.7 * dt; e.y += (e.homeY - e.y) / hd * def.spd * 0.7 * dt;
        if (hd < 14) e.state = 'idle';
        continue;
      }
      e.range = def.range;
      if (d <= def.range + 6) {
        if (e.atkCd <= 0) { e.state = 'windup'; e.stateT = 0; e.windupDur = def.windup; e.atkCd = def.atkCd; }
      } else {
        const sp = def.spd * (def.tier === 'elite' ? 1.05 : 1);
        e.x += dx / d * sp * dt; e.y += dy / d * sp * dt;
        if (def.tier === 'elite' && e.specialCd <= 0 && d < 430) {
          e.specialCd = rand(4.6, 6.2);
          const tx = p.x, ty = p.y, R = 138;
          addEffect({ kind: 'telegraphCircle', x: tx, y: ty, radius: R, dur: 0.95, color: '#ff7a3c', t: 0 });
          e.state = 'recover'; e.stateT = -0.4; // brief pause
          G.pending.push({ at: G.time + 0.95, fn: function () {
            addEffect({ kind: 'impact', x: tx, y: ty, dur: 0.32, color: '#ff9a3c' });
            burst(tx, ty, '#ff9a3c', 16, 300, 8, true); SFX.boom(); G.shake = Math.max(G.shake, 10);
            if (Math.hypot(p.x - tx, p.y - ty) < R + 6) damagePlayer(monsterAtk(def, e.level) * 1.65, { shake: 12, big: true });
          } });
        }
      }
      // soft separation
      for (let j = i + 1; j < G.enemies.length && j < i + 4; j++) {
        const o = G.enemies[j]; if (o.deadT > 0 || o.hp <= 0) continue;
        const sx = e.x - o.x, sy = e.y - o.y; const sd = Math.hypot(sx, sy);
        const minD = e.radius + o.radius + 8;
        if (sd > 0 && sd < minD) { const push = (minD - sd) * 0.5; e.x += sx / sd * push; e.y += sy / sd * push; o.x -= sx / sd * push; o.y -= sy / sd * push; }
      }
    }
  }

  function updateBoss(e, dt, d, dx, dy) {
    const p = G.player; const def = e.def; const zone = G.zone; const now = G.time;
    const atk = monsterAtk(def, e.level);
    if (e.state === 'charge') {
      e.stateT += dt;
      const sp = 1150;
      e.x = clamp(e.x + Math.cos(e.chargeDir) * sp * dt, 100, zone.w - 100);
      e.y = clamp(e.y + Math.sin(e.chargeDir) * sp * dt, 100, zone.h - 100);
      if (Math.random() < 0.6) G.particles.push({ x: e.x + rand(-20, 20), y: e.y - 20 + rand(-20, 20), vx: -Math.cos(e.chargeDir) * 80, vy: -Math.sin(e.chargeDir) * 80, life: 0.4, maxLife: 0.4, size: 12, color: '#ff6b8a', gravity: 0, square: true });
      if (!e.chargeHit && Math.hypot(p.x - e.x, p.y - e.y) < def.radius + 30) { e.chargeHit = true; damagePlayer(atk * 1.8 * enrageMul(e), { shake: 14, big: true }); }
      if (e.stateT >= 0.42) { e.state = 'recover'; e.stateT = 0; }
      return;
    }
    if (e.state === 'stunned') { return; }
    if (e.state === 'windup') { e.stateT += dt; if (e.stateT >= e.windupDur) { e.state = 'recover'; e.stateT = 0; } return; }
    if (e.state === 'recover') { e.stateT += dt; if (e.stateT >= 0.5) { e.state = 'idle'; } return; }

    const ratio = e.hp / e.maxHp;
    e.phase = ratio > 0.6 ? 1 : ratio > 0.3 ? 2 : 3;
    e.facing = dx >= 0 ? 1 : -1;
    // keep reasonable distance
    const sp = def.spd * (0.85 + e.phase * 0.15);
    if (d > 210) { e.x += dx / d * sp * dt; e.y += dy / d * sp * dt; }
    else if (d < 120) { e.x -= dx / d * sp * 0.6 * dt; e.y -= dy / d * sp * 0.6 * dt; }
    e.bossCd -= dt;
    if (e.bossCd <= 0) {
      const seq = e.phase === 1 ? ['slam', 'orbs'] : e.phase === 2 ? ['slam', 'charge', 'orbs'] : ['slam', 'orbs', 'charge', 'slam'];
      const pat = seq[e.patternIdx % seq.length]; e.patternIdx++;
      e.bossCd = e.phase === 1 ? 2.2 : e.phase === 2 ? 1.65 : 1.25;
      const em = enrageMul(e);
      if (pat === 'slam') {
        const R = e.phase === 3 ? 205 : 172; const tx = p.x, ty = p.y;
        e.state = 'windup'; e.stateT = 0; e.windupDur = 0.95;
        addEffect({ kind: 'telegraphCircle', x: tx, y: ty, radius: R, dur: 0.95, color: '#ff3b5c', t: 0 });
        G.pending.push({ at: now + 0.95, fn: function () {
          addEffect({ kind: 'impact', x: tx, y: ty, dur: 0.36, color: '#ff5c7a' });
          addEffect({ kind: 'nova', x: tx, y: ty, radius: R, color: '#ff3b5c', dur: 0.4, t: 0.1 });
          burst(tx, ty, '#ff5c7a', 22, 360, 9, true); SFX.boom(); G.shake = Math.max(G.shake, 16);
          if (Math.hypot(p.x - tx, p.y - ty) < R + 8) damagePlayer(atk * (e.phase === 3 ? 2.3 : 1.95) * em, { shake: 16, big: true });
        } });
      } else if (pat === 'orbs') {
        const count = e.phase === 1 ? 10 : e.phase === 2 ? 12 : 14;
        const base = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < count; i++) {
          const a = base + (i / count) * Math.PI * 2;
          if (e.phase === 1 && i % 2 === 1) continue;
          G.orbs.push({ x: e.x + Math.cos(a) * 40, y: e.y - 40 + Math.sin(a) * 40, vx: Math.cos(a) * (250 + e.phase * 22), vy: Math.sin(a) * (250 + e.phase * 22), r: 17, color: '#ff6b8a', life: 3.4, dmg: atk * 0.85 * em });
        }
        e.state = 'windup'; e.stateT = 0; e.windupDur = 0.45;
        SFX.skill('projectile');
      } else {
        const ang = Math.atan2(p.y - e.y, p.x - e.x); const len = 580;
        addEffect({ kind: 'telegraphLine', x: e.x, y: e.y - 30, dir: ang, length: len, width: 112, dur: 0.8, color: '#ff3b5c', t: 0 });
        G.pending.push({ at: now + 0.8, fn: function () { if (e.deadT > 0 || e.hp <= 0) return; e.state = 'charge'; e.stateT = 0; e.chargeDir = Math.atan2(p.y - e.y, p.x - e.x); e.chargeHit = false; SFX.dash(); } });
      }
    }
  }

  function updateOrbs(dt) {
    const p = G.player; const zone = G.zone;
    for (let i = G.orbs.length - 1; i >= 0; i--) {
      const o = G.orbs[i]; o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
      if (Math.hypot(p.x - o.x, p.y - 26 - o.y) < o.r + 22) { damagePlayer(o.dmg, { shake: 5 }); G.orbs.splice(i, 1); continue; }
      if (o.life <= 0 || o.x < 20 || o.x > zone.w - 20 || o.y < 20 || o.y > zone.h - 20) G.orbs.splice(i, 1);
    }
  }

  /* ----------------------------------------------------- adventurers AI */
  function updateAdventurers(dt) {
    const sv = SERVER_BY_ID[G.serverId];
    for (let i = 0; i < G.adventurers.length; i++) {
      const a = G.adventurers[i];
      if (a.bubbleT > 0) a.bubbleT -= dt;
      a.chatT -= dt;
      if (a.chatT <= 0) { a.bubble = pick(sv.chat); a.bubbleT = 3.2; a.chatT = rand(6, 11); }
      if (a.wait > 0) { a.wait -= dt; a.moving = false; continue; }
      const dx = a.tx - a.x, dy = a.ty - a.y; const d = Math.hypot(dx, dy);
      if (d < 8) {
        a.wait = rand(1.2, 3.5);
        // pick new waypoint on the lawn around the training area (never inside the dashed training rect)
        const wps = a.wp || [[260, 250], [1560, 240], [240, 620], [1620, 760], [480, 1030], [1300, 1040], [640, 1120], [1160, 1120], [430, 480], [1400, 470], [500, 760], [1330, 820]];
        let best = wps[Math.floor(Math.random() * wps.length)];
        for (let k = 0; k < 3; k++) { const c = wps[Math.floor(Math.random() * wps.length)]; if (Math.hypot(c[0] - a.x, c[1] - a.y) > 180) { best = c; break; } }
        a.tx = best[0] + rand(-24, 24); a.ty = best[1] + rand(-16, 16);
        a.moving = false;
      } else {
        a.x += dx / d * a.speed * dt; a.y += dy / d * a.speed * dt;
        a.dir = dx >= 0 ? 1 : -1; a.moving = true;
      }
    }
  }

  /* ------------------------------------------------------ zone travel */
  function travelTo(kind) {
    if (G.dead) return;
    G.portalCooldown = 1.0; G.portalDwell = 0; G.activePortal = null;
    G.flash = 0.55;
    SFX.portal();
    const here = G.zone, px = G.player.x, py = G.player.y;
    addEffect({ kind: 'portalRing', x: px, y: py, color: '#ffffff', dur: 0.5 });
    if (kind === 'safe') {
      loadZone('safe', G.zoneKind);
      toast('🏯 <b>' + G.zone.name + '</b> (' + G.zone.subtitle + ') — 안전지대에 도착했습니다', 'good', 2400);
    } else {
      loadZone(kind);
      toast('📍 <b>' + G.zone.name + '</b> — ' + G.zone.subtitle + ' (Lv.' + (kind === 'boss' ? Math.min(60, G.acc.level + 3) : kind === 'elite' ? Math.min(60, G.acc.level + 2) : G.acc.level) + ' 몬스터)', kind === 'boss' ? 'bad' : 'gold', 2600);
    }
    saveAcc();
  }

  /* ------------------------------------------------------------ input */
  function inputVector() {
    let x = 0, y = 0;
    const k = G.keys, dp = G.dpad;
    // 이동: 방향키 또는 WASD (W는 길게 누르면 위로 이동, 짧게 톡 누르면 스킬 W / D는 길게 누르면 오른쪽 이동, 톡 누르면 구르기)
    if (k['a'] || k['arrowleft'] || dp.left) x -= 1;
    if (k['d'] || k['arrowright'] || dp.right) x += 1;
    if (k['w'] || k['arrowup'] || dp.up) y -= 1;
    if (k['s'] || k['arrowdown'] || dp.down) y += 1;
    return { x: x, y: y };
  }

  /* ------------------------------------------------------------ update */
  function update(dt) {
    const acc = G.acc; const H = G.H; const p = G.player; const now = G.time; const zone = G.zone;
    if (!acc || !H || !zone) return;

    // timers
    p.attackCd = Math.max(0, p.attackCd - dt); p.comboTimer = Math.max(0, p.comboTimer - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt); p.dashCd = Math.max(0, p.dashCd - dt);
    p.invulnT = Math.max(0, p.invulnT - dt); p.hurtT = Math.max(0, p.hurtT - dt);
    p.potionCd = Math.max(0, p.potionCd - dt);
    for (const s in p.cds) p.cds[s] = Math.max(0, p.cds[s] - dt);
    if (p.shield > 0 && now > p.shieldUntil) p.shield = 0;
    G.portalCooldown = Math.max(0, G.portalCooldown - dt);
    G.shake = Math.max(0, G.shake - dt * 46);
    G.flash = Math.max(0, G.flash - dt * 1.7);

    // pending hits
    for (let i = G.pending.length - 1; i >= 0; i--) { if (G.pending[i].at <= now) { const fn = G.pending[i].fn; G.pending.splice(i, 1); try { fn(); } catch (e) { console.error(e); } } }

    // effects / popups / particles
    for (let i = G.effects.length - 1; i >= 0; i--) { const e = G.effects[i]; e.t += dt; if (e.t >= e.dur) G.effects.splice(i, 1); }
    for (let i = G.popups.length - 1; i >= 0; i--) { const q = G.popups[i]; q.t += dt; if (q.t >= q.dur) G.popups.splice(i, 1); }
    for (let i = G.particles.length - 1; i >= 0; i--) { const pt = G.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.gravity * dt; pt.life -= dt; if (pt.life <= 0) G.particles.splice(i, 1); }

    if (G.dead) { G.deadTimer -= dt; if (G.deadTimer <= 0) revivePlayer(); return; }

    // ---- movement
    const mv = inputVector();
    const spdBuff = now < G.buffs.spd.until ? 1 + G.buffs.spd.v : 1;
    if (p.dashT > 0) {
      p.dashT -= dt; p.x += p.dashVx * dt; p.y += p.dashVy * dt; p.moving = false;
    } else {
      const len = Math.hypot(mv.x, mv.y);
      if (len > 0) {
        const nx = mv.x / len, ny = mv.y / len;
        p.x += nx * H.moveSpeed * spdBuff * dt; p.y += ny * H.moveSpeed * spdBuff * dt;
        p.moving = true; p.walkT += dt;
        if (Math.abs(mv.x) > 0.1) p.dir = mv.x > 0 ? 1 : -1;
        p.facing = Math.atan2(ny, nx); p.lastMoveAngle = p.facing;
      } else { p.moving = false; p.walkT += dt * 0.4; }
    }
    // bounds + obstacles
    p.x = clamp(p.x, 34, zone.w - 34); p.y = clamp(p.y, 56, zone.h - 26);
    const obs = zone.obstacles || [];
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i]; if (!o.r) continue;
      const ox = o.x, oy = o.y + (o.type === 'npc' ? 8 : 0); const minD = o.r + 20;
      let dx = p.x - ox, dy = (p.y - 4) - oy; const d = Math.hypot(dx, dy);
      if (d < minD) { if (d < 0.01) { dx = 1; dy = 0; } p.x = ox + (dx / (d || 1)) * minD; p.y = 4 + oy + (dy / (d || 1)) * minD; }
    }

    // hold attack (space or attack button)
    if ((G.holdAtk || G.keys[' ']) && p.attackCd <= 0) doAttack();

    // pet follow
    if (G.pet.def) {
      const tx = p.x - p.dir * 44, ty = p.y - 6;
      const d = Math.hypot(tx - G.pet.x, ty - G.pet.y);
      if (d > 320) { G.pet.x = tx; G.pet.y = ty; }
      else { G.pet.x += (tx - G.pet.x) * Math.min(1, dt * 7); G.pet.y += (ty - G.pet.y) * Math.min(1, dt * 7); }
      if (Math.abs(G.pet.x - tx) > 2) G.pet.dir = G.pet.x < tx ? 1 : -1;
    }

    // dummies decay
    for (let i = 0; i < G.dummies.length; i++) {
      const dm = G.dummies[i];
      if (dm.wobble > 0) dm.wobble = Math.max(0, dm.wobble - dt * 3.2);
      if (dm.flash > 0) dm.flash = Math.max(0, dm.flash - dt * 7);
      if (dm.hp < dm.maxHp) { dm.resetT -= dt; if (dm.resetT <= 0) dm.hp = Math.min(dm.maxHp, dm.hp + dm.maxHp * dt * 0.6); }
    }

    // portal dwell
    G.activePortal = null;
    if (G.portalCooldown <= 0 && !G.modalOpen && !G.dialogue) {
      const portals = zone.portals || [];
      for (let i = 0; i < portals.length; i++) {
        const pt = portals[i];
        if (Math.hypot(p.x - pt.x, p.y - pt.y) < 60) {
          G.activePortal = pt.id; G.portalDwell += dt;
          if (G.portalDwell >= 0.42) { travelTo(pt.to); return; }
          break;
        }
      }
      if (!G.activePortal) G.portalDwell = 0;
    }

    // nearby NPC
    G.nearNpc = null; let bestD = 142;
    (zone.npcs || []).forEach(function (n) { const d = Math.hypot(p.x - n.x, p.y - n.y); if (d < bestD) { bestD = d; G.nearNpc = n; } });
    updateContextButton();

    // world
    updateEnemies(dt);
    updateOrbs(dt);
    updateShots(dt);
    if (zone.kind === 'safe') updateAdventurers(dt);

    // regen
    if (zone.kind === 'safe') {
      acc.hp = Math.min(H.hpMax, acc.hp + H.hpMax * 0.12 * dt);
      acc.mp = Math.min(H.mpMax, acc.mp + H.mpMax * 0.10 * dt);
    } else {
      acc.mp = Math.min(H.mpMax, acc.mp + H.mpMax * 0.025 * dt);
      if (now - G.lastHurt > 5) acc.hp = Math.min(H.hpMax, acc.hp + H.hpMax * 0.012 * dt);
    }

    // autosave
    G.saveT -= dt; if (G.saveT <= 0) { G.saveT = 5; saveAcc(); }
  }

  /* ============================================================ RENDER */
  function computeNpcMarkers() {
    const m = {};
    if (G.zoneKind === 'safe') {
      const q = QUEST_BY_ID[G.acc.quest.activeId];
      if (q) m.quest = G.acc.quest.prog >= q.goal ? '?' : (G.acc.quest.prog === 0 ? '!' : null);
    }
    return m;
  }

  let frameCount = 0;
  function renderFrame() {
    const acc = G.acc; const H = G.H; const p = G.player; const node = H.node;
    let focusY = p.y; let bossRef = null;
    if (G.zoneKind === 'boss') {
      const b = G.enemies[0];
      if (b && b.hp > 0) { focusY = p.y * 0.55 + b.y * 0.45; bossRef = b; }
    }
    const view = {
      t: G.time, zone: G.zone, focusY: focusY,
      player: { x: p.x, y: p.y, dir: p.dir, moving: p.moving, node: node, stage: node.stage, attackAnim: p.attackAnim, attackDur: p.attackDur, hurtT: p.hurtT, invulnT: p.invulnT, shield: p.shield, name: acc.name },
      pet: G.pet.def ? { def: G.pet.def, x: G.pet.x, y: G.pet.y, dir: G.pet.dir } : null,
      enemies: G.enemies, dummies: G.dummies, adventurers: G.adventurers,
      activePortal: G.activePortal, npcMarkers: computeNpcMarkers(),
      effects: G.effects, popups: G.popups, particles: G.particles,
      orbs: G.orbs.concat(G.shots.map(function (s) { return { x: s.x, y: s.y, r: s.r, color: s.color }; })),
      dummyStats: { total: G.dummyTotal, dps: currentDps(), best: Math.max(G.dummyBest, acc.stats.bestDps || 0) },
      cam: G.cam, shake: G.shake, flash: G.flash,
    };
    R.render(view);
    G.cam = view.cam;
  }

  /* ------------------------------------------------------------- HUD */
  function syncSkillsHud() {
    const acc = G.acc; if (!acc) return;
    const node = JOBS[acc.nodeId];
    const sk = node.skills;
    setText($('qName'), sk[0] ? sk[0].name : '스킬 Q');
    setText($('wName'), sk[1] ? sk[1].name : '스킬 W');
    setText($('eName'), sk[2] ? sk[2].name : 'Lv.20 전직');
    const be = $('btnE');
    be.classList.toggle('locked', !sk[2]);
    if (sk[2]) { $('eIcon').textContent = '✨'; be.style.background = 'radial-gradient(circle at 35% 28%, #fff, ' + sk[2].color + ' 58%, #4a2a8a)'; }
    else { $('eIcon').textContent = '🔒'; be.style.background = ''; }
    $('qIcon').textContent = sk[0] && sk[0].healPct ? '💫' : '⚔';
    $('wIcon').textContent = sk[1] && sk[1].type === 'spin' ? '🌀' : sk[1] && sk[1].type === 'beam' ? '💠' : sk[1] && sk[1].type === 'nova' ? '🌟' : sk[1] && sk[1].type === 'uppercut' ? '👊' : sk[1] && sk[1].type === 'chain' ? '⚡' : sk[1] && sk[1].type === 'meteors' ? '☄' : sk[1] && sk[1].type === 'aoe' ? '💥' : sk[1] && sk[1].type === 'projectile' ? '🔥' : '⚔';
    if (sk[0]) $('btnQ').style.background = 'radial-gradient(circle at 35% 28%, #fff8d0, ' + sk[0].color + ' 60%, #8a4a10)';
    if (sk[1]) $('btnW').style.background = 'radial-gradient(circle at 35% 28%, #fff0f8, ' + sk[1].color + ' 60%, #6a1a4a)';
    // HUD portrait
    try { R.previewJob($('hudPortraitCv'), acc.nodeId, 0.6); } catch (e) { /* ignore */ }
    $('hudJob').textContent = node.name + (node.stage >= 1 ? ' (Lv.' + CFG.ADV_LEVELS[node.stage - 1] + ' 전직)' : '');
  }

  function setCd(el, btn, remain, total) {
    if (remain > 0.02 && total > 0) {
      const pct = Math.ceil((remain / total) * 20) * 5;
      const key = pct;
      if (el.__cd !== key) { el.__cd = key; el.style.background = 'conic-gradient(rgba(8,6,20,0.72) ' + pct + '%, transparent 0)'; btn.classList.add('cool'); }
    } else if (el.__cd !== 0) { el.__cd = 0; el.style.background = 'none'; btn.classList.remove('cool'); }
  }

  function syncHud() {
    const acc = G.acc; if (!acc) return;
    const H = G.H; const p = G.player; const node = H.node; const now = G.time;
    setText($('hudLv'), 'Lv.' + acc.level);
    setText($('hudName'), acc.name);
    setText($('hudHpText'), fmtNum(Math.ceil(acc.hp)) + ' / ' + fmtNum(H.hpMax));
    setWidth($('hudHpFill'), clamp(acc.hp / H.hpMax * 100, 0, 100));
    setText($('hudMpText'), fmtNum(Math.floor(acc.mp)) + ' / ' + fmtNum(H.mpMax));
    setWidth($('hudMpFill'), clamp(acc.mp / H.mpMax * 100, 0, 100));
    const need = expNeed(acc.level);
    const expPct = acc.level >= CFG.MAX_LEVEL ? 100 : clamp(acc.exp / need * 100, 0, 100);
    setWidth($('hudExpFill'), expPct);
    setText($('hudExpText'), acc.level >= CFG.MAX_LEVEL ? 'MAX LEVEL' : 'EXP ' + expPct.toFixed(1) + '%  (' + fmtNum(acc.exp) + ' / ' + fmtNum(need) + ')');
    setText($('hudGold'), '🪙 ' + fmtNum(acc.gold));
    setText($('hudSp'), '⭐ SP ' + acc.sp);
    $('hudSpend').classList.toggle('pulse', acc.sp > 0);

    // potion quick count
    let qid = acc.quickPotion;
    if (!qid || !(acc.inv.potions[qid] > 0) || POTION_BY_ID[qid].kind !== 'hp') qid = ['hp1', 'hp2'].find(function (k) { return (acc.inv.potions[k] || 0) > 0; }) || acc.quickPotion;
    setText($('potionCount'), String((acc.inv.potions[qid] || 0)));

    // skill buttons
    const sk = node.skills;
    const slots = [['btnQ', 'q', 0, 'qCd'], ['btnW', 'w', 1, 'wCd'], ['btnE', 'e', 2, 'eCd']];
    for (let i = 0; i < slots.length; i++) {
      const btn = $(slots[i][0]); const s = sk[slots[i][2]]; const cdEl = $(slots[i][3]);
      if (!s) { setCd(cdEl, btn, 0, 1); btn.classList.remove('nomp'); continue; }
      setCd(cdEl, btn, p.cds[slots[i][1]], s.cd);
      btn.classList.toggle('nomp', acc.mp < s.mp);
    }
    setCd($('dashCd'), $('btnDash'), p.dashCd, 1.25);
    setCd($('potionCd'), $('btnPotion'), p.potionCd, 0.55);

    // buff strip
    const chips = [];
    if (now < G.buffs.atk.until) chips.push('<span class="buff-chip">💪 공격력 +' + Math.round(G.buffs.atk.v * 100) + '% · ' + Math.ceil(G.buffs.atk.until - now) + '초</span>');
    if (now < G.buffs.spd.until) chips.push('<span class="buff-chip spd">💨 속도 +' + Math.round(G.buffs.spd.v * 100) + '% · ' + Math.ceil(G.buffs.spd.until - now) + '초</span>');
    if (p.shield > 0) chips.push('<span class="buff-chip shield">🛡 보호막 ' + fmtNum(p.shield) + '</span>');
    const bh = chips.join('');
    const bs = $('buffStrip'); if (bs.__h !== bh) { bs.__h = bh; bs.innerHTML = bh; }

    // quest tracker
    const q = QUEST_BY_ID[acc.quest.activeId];
    if (q) {
      const ready = acc.quest.prog >= q.goal;
      setText($('questTrackName'), q.title);
      setText($('questTrackDesc'), q.desc);
      setWidth($('questTrackFill'), clamp(acc.quest.prog / q.goal * 100, 0, 100));
      let progTxt;
      if (q.type === 'dummy') progTxt = fmtNum(acc.quest.prog) + ' / ' + fmtNum(q.goal) + (ready ? ' · 완료! 안내원에게 보고' : '');
      else progTxt = acc.quest.prog + ' / ' + q.goal + (ready ? ' · 완료! 안내원에게 보고' : '');
      setText($('questTrackProg'), progTxt);
      $('questTracker').classList.toggle('done', ready);
    }

    // advancement alert
    const ni = nextAdvInfo();
    const canAdv = ni && ni.can;
    $('advAlert').classList.toggle('hidden', !canAdv);
    $('btnChar').classList.toggle('alert', !!canAdv);
    if (canAdv) setText($('advAlert'), '⬆ Lv.' + ni.need + ' 전직 가능! 눌러서 전직하기');

    // boss bar
    if (G.zoneKind === 'boss') {
      const b = G.enemies[0];
      if (b && b.hp > 0) {
        setText($('bossName'), b.def.name);
        setText($('bossLv'), 'Lv.' + b.level + ' · 페이즈 ' + (b.phase || 1));
        setWidth($('bossFill'), clamp(b.hp / b.maxHp * 100, 0, 100));
        setText($('bossHpText'), fmtNum(Math.ceil(b.hp)) + ' / ' + fmtNum(b.maxHp));
      } else if (b) {
        setWidth($('bossFill'), 0); setText($('bossHpText'), '처치됨 — 곧 다시 나타납니다…');
      }
    }
  }

  function updateContextButton() {
    const btn = $('btnInteract');
    if (G.nearNpc && !G.modalOpen && !G.dialogue && !G.dead) {
      btn.classList.remove('hidden');
      const label = G.nearNpc.kind === 'shop' ? '대화' : G.nearNpc.kind === 'quest' ? '대화' : '대화';
      const lb = btn.querySelector('.lb'); if (lb.__t !== label) { lb.__t = label; lb.textContent = label; }
    } else btn.classList.add('hidden');
  }

  /* ========================================================== DIALOGUE */
  function openDialogueFor(npc) {
    const acc = G.acc;
    const box = $('dialogue'); const opts = $('dlgOpts');
    G.dialogue = { npc: npc };
    box.classList.remove('hidden');
    $('dlgRole').textContent = npc.roleShort || npc.role;
    $('dlgRole').style.background = npc.color;
    $('dlgName').textContent = npc.name;
    opts.innerHTML = '';
    const addOpt = function (label, cls, fn) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dlg-opt ' + (cls || ''); b.textContent = label;
      b.addEventListener('click', function () { SFX.click(); fn(); });
      opts.appendChild(b); return b;
    };
    const say = function (html) { $('dlgText').innerHTML = html; };

    if (npc.kind === 'shop') {
      if (npc.id === 'acc') {
        say('어서 오게! 가야의 숨결이 담긴 <b>악세사리</b>라네. 장착하면 공격력 · 체력 · 치명타 · 방어 · 속도가 단번에 올라가지!');
        addOpt('💍 악세사리 상점 열기', 'primary', function () { closeDialogue(); openShop('accessory'); });
        addOpt('닫기', '', closeDialogue);
      } else if (npc.id === 'pot') {
        say('초롱 약초방입니다! 상처엔 <b>회복 물약</b>, 사냥엔 <b>질풍 · 힘의 물약</b>이지요. 여유 있을 때 미리 쟁여 두세요!');
        addOpt('🧪 물약 상점 열기', 'primary', function () { closeDialogue(); openShop('potion'); });
        addOpt('닫기', '', closeDialogue);
      } else {
        say('도담의 알 부화장에 오신 걸 환영해요! 골드로 <b>알</b>을 사서 부화하면 최대 <b>역사 등급</b> 펫까지 나온답니다!');
        addOpt('🥚 알 부화 상점 열기', 'primary', function () { closeDialogue(); openShop('pet'); });
        addOpt('🐾 보유 펫 보기', '', function () { closeDialogue(); openPetModal(); });
        addOpt('닫기', '', closeDialogue);
      }
      return;
    }
    if (npc.kind === 'guide') {
      const idx = (G.guideIdx = ((G.guideIdx || 0) % GUIDE_LINES.length));
      say(GUIDE_LINES[idx]);
      addOpt('더 듣기 ▸', 'primary', function () { G.guideIdx = idx + 1; openDialogueFor(npc); });
      addOpt('닫기', '', closeDialogue);
      return;
    }
    // quest NPC (강산)
    const q = QUEST_BY_ID[acc.quest.activeId];
    const ni = nextAdvInfo();
    const ready = q && acc.quest.prog >= q.goal;
    const lines = [];
    if (ready) {
      say('호오, <b>' + q.title + '</b>을(를) 해냈군요! 정말 대단해요, ' + esc(acc.name) + ' 모험가님!<br><span style="color:#a05a00">보상: ' + q.rewardText + '</span>');
      addOpt('🎁 보상 받기', 'gold', function () { claimQuest(); openDialogueFor(npc); });
    } else {
      const progStr = q.type === 'dummy' ? fmtNum(acc.quest.prog) + ' / ' + fmtNum(q.goal) : acc.quest.prog + ' / ' + q.goal;
      say('<b>' + q.title + '</b><br>' + q.desc + '<br><span style="color:#1f5fbf">진행도: ' + progStr + ' · 보상: ' + q.rewardText + '</span>' +
        (q.type === 'dummy' ? '<br><span style="color:#7a6a8a;font-size:13px">수련광장 가운데 허수아비를 때려 보세요!</span>' : '') +
        (q.type === 'killNormal' ? '<br><span style="color:#7a6a8a;font-size:13px">북쪽 포탈 → 일반 사냥터</span>' : '') +
        (q.type === 'killElite' ? '<br><span style="color:#7a6a8a;font-size:13px">오른쪽 포탈 → 엘리트 사냥터</span>' : '') +
        (q.type === 'killBoss' ? '<br><span style="color:#7a6a8a;font-size:13px">왼쪽 포탈 → 보스 사냥터</span>' : ''));
    }
    if (ni && ni.can) {
      addOpt('⚡ 전직하기 (Lv.' + ni.need + ' 달성!)', 'primary', function () { closeDialogue(); openAdvModal(); });
    } else if (ni) {
      lines.push('다음 전직은 <b>Lv.' + ni.need + '</b>에 가능하답니다. (현재 Lv.' + acc.level + ')');
    }
    if (!ready) addOpt('알겠습니다!', 'primary', closeDialogue);
    if (ni && ni.can) addOpt('닫기', '', closeDialogue);
    if (lines.length) $('dlgText').innerHTML += '<br><span style="color:#7a6a8a;font-size:13px">' + lines.join(' ') + '</span>';
  }

  function closeDialogue() { G.dialogue = null; $('dialogue').classList.add('hidden'); }

  function interact() {
    if (G.modalOpen || G.dead || G.dialogue) return;
    if (G.nearNpc) { SFX.click(); openDialogueFor(G.nearNpc); return; }
    // fast portal
    const portals = G.zone.portals || [];
    for (let i = 0; i < portals.length; i++) { if (Math.hypot(G.player.x - portals[i].x, G.player.y - portals[i].y) < 80) { travelTo(portals[i].to); return; } }
  }

  /* =========================================================== MODALS */
  function openModal(id) { G.modalOpen = id; $(id).classList.remove('hidden'); }
  function closeModal(id) {
    if (id === 'modalGacha' && G.gacha && G.gacha.stage === 'shake') return; // cannot close mid animation
    $(id).classList.add('hidden');
    if (G.modalOpen === id) G.modalOpen = null;
    if (id === 'modalGacha') { clearGachaTimers(); }
  }
  function closeAllModals() {
    ['modalChar', 'modalBag', 'modalPet', 'modalQuest', 'modalServer', 'modalShop', 'modalGacha', 'modalAdv', 'modalHelp'].forEach(function (id) { $(id).classList.add('hidden'); });
    G.modalOpen = null; clearGachaTimers();
  }
  function anyModalOpen() { return !!G.modalOpen; }

  /* --------------------------------------------------- character modal */
  function openCharModal() {
    if (G.dead) return; SFX.click(); closeDialogue();
    renderCharModal(); openModal('modalChar');
  }
  function renderCharModal() {
    const acc = G.acc; const H = G.H; const node = H.node;
    R.previewJob($('charPreviewCv'), acc.nodeId, G.time);
    $('charTitle').textContent = 'Lv.' + acc.level + ' ' + acc.name;
    $('charPath').textContent = node.pathNames.join(' → ');
    const cells = [
      ['공격력', fmtNum(H.atk)], ['최대 HP', fmtNum(H.hpMax)], ['최대 MP', fmtNum(H.mpMax)],
      ['치명타', H.crit + '%'], ['치명타 피해', Math.round(H.critDmg * 100) + '%'], ['방어력', H.def + ' (' + Math.round((1 - 100 / (100 + H.def)) * 100) + '% 감소)'],
      ['이동속도', H.spd.toFixed(2) + 'x'], ['공격속도', H.atkSpeed.toFixed(2) + 'x'], ['펫', H.petDef ? H.petDef.name : '없음'],
    ];
    $('charSummary').innerHTML = cells.map(function (c) { return '<div class="stat-cell"><span class="sc-k">' + c[0] + '</span><span class="sc-v">' + c[1] + '</span></div>'; }).join('');
    $('charSp').textContent = acc.sp;
    const rows = [
      ['atk', '공격력', 'SP 1당 공격력 +1%'],
      ['hp', '생명력', 'SP 1당 최대 HP +1.5%'],
      ['crit', '치명타', 'SP 1당 치명타 +0.25%'],
      ['def', '방어력', 'SP 1당 방어력 +1.5'],
      ['spd', '속도', 'SP 1당 이동속도 +0.4%'],
    ];
    $('spRows').innerHTML = rows.map(function (r) {
      return '<div class="sp-row"><span class="sp-name">' + r[1] + '</span><span class="sp-desc">' + r[2] + '</span><span class="sp-val">' + acc.spAlloc[r[0]] + '</span>' +
        '<button type="button" class="sp-btn" data-sp="' + r[0] + '"' + (acc.sp <= 0 ? ' disabled' : '') + '>+</button></div>';
    }).join('');
    Array.prototype.forEach.call($('spRows').querySelectorAll('.sp-btn'), function (b) {
      b.addEventListener('click', function () {
        const k = b.dataset.sp; if (acc.sp <= 0) return;
        acc.sp--; acc.spAlloc[k]++; computeHero(); SFX.buy(); saveAcc(); renderCharModal();
      });
    });
    // advancement box
    const ni = nextAdvInfo();
    const box = $('advBox');
    if (!ni) {
      box.innerHTML = '<h4>🌟 초월 완료</h4>더 이상의 전직은 없습니다. 당신은 이미 최고의 경지에 올랐습니다!';
    } else {
      const names = ni.options.map(function (o) { return '<b>' + o.name + '</b>'; }).join(' / ');
      if (ni.can) {
        box.innerHTML = '<h4>⚡ 전직 가능! (Lv.' + ni.need + ' 달성)</h4>선택지: ' + names + '<br>전직하면 외형 · 스킬 · 능력치가 크게 강화됩니다.' +
          '<button type="button" class="adv-go" id="btnAdvGo">전직하기! ⚡</button>';
        $('btnAdvGo').addEventListener('click', function () { SFX.click(); openAdvModal(); });
      } else {
        box.innerHTML = '<h4>다음 전직: Lv.' + ni.need + '</h4>현재 Lv.' + acc.level + ' — ' + (ni.need - acc.level) + '레벨 더 올리면 <b>' + names + '</b> 중 하나로 전직할 수 있어요!' +
          '<div style="margin-top:5px;color:#8a6a3a">현재 외형·스킬: ' + node.skills.map(function (s) { return s.name; }).join(', ') + '</div>';
      }
    }
  }

  /* -------------------------------------------------------- bag modal */
  function openBagModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderBag(); openModal('modalBag'); }
  function bonusText(b) {
    const parts = [];
    if (b.atkPct) parts.push('공격력 +' + b.atkPct + '%');
    if (b.hpPct) parts.push('최대 HP +' + b.hpPct + '%');
    if (b.crit) parts.push('치명타 +' + b.crit + '%');
    if (b.def) parts.push('방어력 +' + b.def);
    if (b.spdPct) parts.push('이동속도 +' + b.spdPct + '%');
    return parts.join(' · ');
  }
  function accEmoji(a) { return ({ ring: '💍', necklace: '📿', earring: '💎', charm: '🧿', bracelet: '🔮' })[a.slot] || '💠'; }

  function renderBag() {
    const acc = G.acc;
    // equipped slots
    $('equipSlots').innerHTML = ACC_SLOTS.map(function (slot) {
      const id = acc.equipped[slot]; const a = id ? ACC_BY_ID[id] : null;
      const slotName = ({ ring: '반지', necklace: '목걸이', earring: '귀걸이', charm: '부적', bracelet: '팔찌' })[slot];
      if (!a) return '<div class="eq-slot empty"><span class="es-kind">' + slotName + '</span><div class="es-ring" style="border-color:#ddd6e6"></div><span class="es-name" style="color:#a99cba">비어 있음</span></div>';
      return '<button type="button" class="eq-slot on" data-unequip="' + slot + '" title="눌러서 해제"><span class="es-kind">' + slotName + '</span><div class="es-ring" style="border-color:' + a.color + '"></div><span class="es-name">' + a.name + '</span><span class="es-name" style="color:#c2246c">해제</span></button>';
    }).join('');
    Array.prototype.forEach.call($('equipSlots').querySelectorAll('[data-unequip]'), function (b) { b.addEventListener('click', function () { unequipSlot(b.dataset.unequip); }); });

    // owned accessories
    if (!acc.inv.accessories.length) {
      $('accList').innerHTML = '<div class="item-row"><div class="it-main"><div class="it-desc">보유한 악세사리가 없습니다. 수련광장의 <b>가야 보석상</b>에서 구매해 보세요!</div></div></div>';
    } else {
      $('accList').innerHTML = acc.inv.accessories.map(function (id) {
        const a = ACC_BY_ID[id]; const equipped = acc.equipped[a.slot] === id;
        return '<div class="item-row owned"><div class="it-icon" style="background:' + a.color + '">' + accEmoji(a) + '</div><div class="it-main"><div class="it-name">' + a.name + ' <span class="it-tag">' + a.slotName + '</span></div><div class="it-bonus">' + bonusText(a.bonus) + '</div></div>' +
          '<div class="it-side"><button type="button" class="it-btn ' + (equipped ? 'gray' : 'blue') + '" data-acc="' + id + '">' + (equipped ? '장착 중 ✓' : '장착') + '</button></div></div>';
      }).join('');
      Array.prototype.forEach.call($('accList').querySelectorAll('[data-acc]'), function (b) {
        b.addEventListener('click', function () { const id = b.dataset.acc; const a = ACC_BY_ID[id]; if (acc.equipped[a.slot] === id) unequipSlot(a.slot); else equipAcc(id); });
      });
    }

    // potions
    $('potionList').innerHTML = POTIONS.map(function (pt) {
      const cnt = acc.inv.potions[pt.id] || 0;
      const isQuick = acc.quickPotion === pt.id;
      let btns = '<button type="button" class="it-btn ' + (cnt > 0 ? '' : 'gray') + ' small" data-use="' + pt.id + '"' + (cnt > 0 ? '' : ' disabled') + '>사용</button>';
      if (pt.kind === 'hp') btns += '<button type="button" class="it-btn ' + (isQuick ? 'gold' : 'gray') + ' small" data-quick="' + pt.id + '">' + (isQuick ? '빠른 슬롯 ✓' : '빠른 슬롯') + '</button>';
      return '<div class="item-row"><div class="it-icon" style="background:' + pt.color + '">' + (pt.kind === 'hp' ? '♥' : pt.kind === 'mp' ? '✦' : pt.kind === 'buff' ? '▲' : '?') + '</div><div class="it-main"><div class="it-name">' + pt.name + ' <span class="it-tag" style="background:#efe6ff">보유 ' + cnt + '개</span></div><div class="it-desc">' + pt.desc + '</div></div><div class="it-side">' + btns + '</div></div>';
    }).join('');
    Array.prototype.forEach.call($('potionList').querySelectorAll('[data-use]'), function (b) { b.addEventListener('click', function () { if (usePotion(b.dataset.use)) { renderBag(); } }); });
    Array.prototype.forEach.call($('potionList').querySelectorAll('[data-quick]'), function (b) {
      b.addEventListener('click', function () { acc.quickPotion = b.dataset.quick; SFX.click(); saveAcc(); renderBag(); toast('물약 버튼에 <b>' + POTION_BY_ID[b.dataset.quick].name + '</b>을(를) 등록했습니다', 'good', 1600); });
    });
  }

  function equipAcc(id) {
    const acc = G.acc; const a = ACC_BY_ID[id];
    if (!acc.inv.accessories.includes(id)) return;
    acc.equipped[a.slot] = id; computeHero(); SFX.buy(); saveAcc();
    toast('✨ <b>' + a.name + '</b> 장착! (' + bonusText(a.bonus) + ')', 'good', 1800);
    renderBag(); syncSkillsHud();
  }
  function unequipSlot(slot) {
    const acc = G.acc; const id = acc.equipped[slot]; acc.equipped[slot] = null; computeHero(); SFX.click(); saveAcc();
    if (id) toast(ACC_BY_ID[id].name + ' 해제', '', 1200);
    renderBag(); syncSkillsHud();
  }

  /* ------------------------------------------------------- pet modal */
  function openPetModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderPetModal(); openModal('modalPet'); }
  function petBonusText(b) { return bonusText({ atkPct: b.atkPct, hpPct: b.hpPct, crit: b.crit, def: b.def, spdPct: b.spdPct }); }

  function renderPetModal() {
    const acc = G.acc;
    const eq = acc.pet && PET_BY_ID[acc.pet] ? PET_BY_ID[acc.pet] : null;
    G.petPreviewDef = eq;
    if (eq) {
      const tier = PET_TIERS[eq.tier];
      $('petEquippedInfo').innerHTML = '<div class="pi-name">' + eq.name + '<span class="pi-tier" style="background:' + tier.color + '">' + tier.name + '</span></div>' +
        '<div>' + eq.desc + '</div><div class="it-bonus" style="font-size:13px;margin-top:4px">' + petBonusText(eq.bonus) + '</div>';
    } else {
      $('petEquippedInfo').innerHTML = '<div class="pi-name">장착한 펫이 없어요</div><div>펫 상점에서 알을 부화해 펫을 얻고 장착해 보세요! 펫은 전투력을 크게 올려 줍니다.</div>';
    }
    const owned = Object.keys(acc.inv.pets).filter(function (id) { return acc.inv.pets[id] > 0 && PET_BY_ID[id]; });
    $('petCount').textContent = '(' + owned.length + '종 / 18종)';
    if (!owned.length) {
      $('petGrid').innerHTML = '<div class="item-row" style="grid-column:1/-1"><div class="it-main"><div class="it-desc">아직 보유한 펫이 없습니다. 수련광장의 <b>도담의 알 부화장</b>에서 알을 사서 부화해 보세요!</div></div></div>';
    } else {
      $('petGrid').innerHTML = owned.map(function (id) {
        const p = PET_BY_ID[id]; const tier = PET_TIERS[p.tier]; const eqp = acc.pet === id;
        return '<div class="pet-card' + (eqp ? ' equipped' : '') + '"><span class="pc-count">×' + acc.inv.pets[id] + '</span><canvas width="220" height="168" data-pet-cv="' + id + '"></canvas>' +
          '<div class="pc-name">' + p.name + '</div><div class="pc-tier" style="background:' + tier.color + '">' + tier.name + '</div><div class="pc-bonus">' + petBonusText(p.bonus) + '</div>' +
          '<button type="button" class="it-btn ' + (eqp ? 'gray' : 'blue') + '" data-pet="' + id + '">' + (eqp ? '장착 중 ✓' : '장착') + '</button></div>';
      }).join('');
      Array.prototype.forEach.call($('petGrid').querySelectorAll('[data-pet]'), function (b) {
        b.addEventListener('click', function () { const id = b.dataset.pet; acc.pet = (acc.pet === id) ? null : id; computeHero(); SFX.buy(); saveAcc(); renderPetModal(); if (G.player) { G.pet.def = acc.pet ? PET_BY_ID[acc.pet] : null; } });
      });
    }
    $('eggOdds').innerHTML = EGGS.map(function (egg) {
      const pills = ['rare', 'epic', 'legend', 'myth'].map(function (t) { return '<span class="odds-pill" style="background:' + PET_TIERS[t].color + '">' + PET_TIERS[t].name + ' ' + egg.odds[t] + '%</span>'; }).join('');
      return '<div class="egg-odd"><b>' + egg.name + '</b> <span class="muted">🪙 ' + fmtNum(egg.price) + '</span><div class="odds-row">' + pills + '</div><div style="font-size:10.5px;color:#7a6a8a;margin-top:3px">보유 알 ' + (acc.inv.eggs[egg.id] || 0) + '개</div></div>';
    }).join('');
    drawPetCanvases();
  }
  function drawPetCanvases() {
    const acc = G.acc; if (!acc) return;
    const eq = acc.pet && PET_BY_ID[acc.pet] ? PET_BY_ID[acc.pet] : null;
    if (eq) R.previewPet($('petPreviewCv'), eq, G.time);
    else { const c = $('petPreviewCv').getContext('2d'); c.clearRect(0, 0, $('petPreviewCv').width, $('petPreviewCv').height); }
    if (G.modalOpen === 'modalPet') {
      Array.prototype.forEach.call($('petGrid').querySelectorAll('canvas[data-pet-cv]'), function (cv) { R.previewPet(cv, PET_BY_ID[cv.dataset.petCv], G.time); });
    }
  }

  /* ----------------------------------------------------- quest modal */
  function openQuestModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderQuestModal(); openModal('modalQuest'); }
  function renderQuestModal() {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId];
    let html = '';
    if (q) {
      const ready = acc.quest.prog >= q.goal;
      const prog = q.type === 'dummy' ? fmtNum(acc.quest.prog) + ' / ' + fmtNum(q.goal) : acc.quest.prog + ' / ' + q.goal;
      html += '<div class="quest-card ' + (ready ? 'ready' : 'active') + '"><h4>' + (ready ? '✅ ' : '📌 ') + q.title + (ready ? ' — 완료! 안내원에게 보고' : '') + '</h4><div class="qc-desc">' + q.desc + '</div>' +
        '<div class="bar-mini"><div style="width:' + clamp(acc.quest.prog / q.goal * 100, 0, 100) + '%;background:linear-gradient(90deg,#56e06a,#b9ff5a)"></div></div>' +
        '<div class="qc-prog">' + prog + '</div><div class="qc-rew">보상: ' + q.rewardText + '</div></div>';
    }
    html += '<h3 class="sec-title">다음 퀘스트</h3>';
    const order = ['q1', 'q2', 'q3', 'q4', 'qr1', 'qr2'];
    const idx = order.indexOf(acc.quest.activeId);
    let shown = 0;
    for (let i = idx + 1; i < order.length && shown < 2; i++) {
      const nq = QUEST_BY_ID[order[i]];
      html += '<div class="quest-card cleared"><h4>🔒 ' + nq.title + '</h4><div class="qc-desc">' + nq.desc + '</div><div class="qc-rew">보상: ' + nq.rewardText + '</div></div>'; shown++;
    }
    html += '<h3 class="sec-title">완료한 퀘스트</h3>';
    const done = acc.quest.doneIds || [];
    if (!done.length) html += '<div class="quest-card"><div class="qc-desc">아직 완료한 퀘스트가 없습니다.</div></div>';
    else done.forEach(function (id) { const dq = QUEST_BY_ID[id]; if (dq) html += '<div class="quest-card cleared"><h4>✔ ' + dq.title + '</h4><div class="qc-rew">보상: ' + dq.rewardText + '</div></div>'; });
    $('questList').innerHTML = html;
  }

  /* ---------------------------------------------------- server modal */
  function openServerModal() {
    if (G.dead) return; SFX.click(); closeDialogue();
    renderServerModal(); openModal('modalServer');
  }
  function renderServerModal() {
    const acc = G.acc; const node = JOBS[acc.nodeId];
    $('serverModalAccount').innerHTML = '내 캐릭터: <b>Lv.' + acc.level + ' ' + esc(acc.name) + '</b> · <b>' + esc(node.name) + '</b> · 🪙 ' + fmtNum(acc.gold) + ' · 🐾 ' + H0PetName(acc) + ' <span style="margin-left:auto;color:#2f6a3a;font-size:12px">모든 서버 100% 공유 · 자동 저장됨</span>';
    $('serverModalCards').innerHTML = SERVERS.map(function (s) { return serverCardHtml(s, false, G.serverId, true); }).join('');
    Array.prototype.forEach.call($('serverModalCards').querySelectorAll('.server-card'), function (el) {
      el.addEventListener('click', function () {
        const sid = +el.dataset.sid;
        if (sid === G.serverId) { closeModal('modalServer'); return; }
        SFX.portal();
        closeModal('modalServer');
        G.serverId = sid; G.acc.serverId = sid;
        saveAcc();
        loadZone('safe');
        G.serverId = sid; G.acc.serverId = sid;
        G.player.x = G.zone.playerSpawn.x; G.player.y = G.zone.playerSpawn.y;
        G.flash = 0.6; G.cam = null;
        updateZoneLabels();
        const sv = SERVER_BY_ID[sid];
        toast('🌐 <b>' + sv.title + ' ' + sv.name + '</b>으로 이동했습니다 — ' + G.zone.name + ' (안전지대) · 캐릭터 데이터 100% 공유', 'good', 2800);
        saveAcc();
      });
    });
  }

  /* --------------------------------------------------------- shops */
  function openShop(kind) {
    SFX.click();
    const def = SHOPS[kind];
    $('shopTitle').textContent = def.title + ' · ' + def.sub;
    G.shopKind = kind;
    renderShop();
    openModal('modalShop');
  }
  function renderShop() {
    const acc = G.acc; const kind = G.shopKind; const def = SHOPS[kind];
    $('shopGold').textContent = fmtNum(acc.gold);
    const list = $('shopList');
    if (kind === 'accessory') {
      list.innerHTML = ACCESSORIES.map(function (a) {
        const owned = acc.inv.accessories.includes(a.id);
        const eq = acc.equipped[a.slot] === a.id;
        const afford = acc.gold >= a.price;
        let side;
        if (owned) {
          side = '<span class="it-price">보유 중</span><button type="button" class="it-btn ' + (eq ? 'gray' : 'blue') + '" data-buy-acc="' + a.id + '">' + (eq ? '장착 중 ✓' : '장착하기') + '</button>';
        } else {
          side = '<span class="it-price">🪙 ' + fmtNum(a.price) + '</span><button type="button" class="it-btn gold" data-buy-acc="' + a.id + '"' + (afford ? '' : ' disabled') + '>' + (afford ? '구매' : '골드 부족') + '</button>';
        }
        return '<div class="item-row' + (owned ? ' owned' : '') + '"><div class="it-icon" style="background:' + a.color + '">' + accEmoji(a) + '</div><div class="it-main"><div class="it-name">' + a.name + ' <span class="it-tag">' + a.slotName + '</span></div><div class="it-bonus">' + bonusText(a.bonus) + '</div><div class="it-desc">' + a.desc + '</div></div><div class="it-side">' + side + '</div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-buy-acc]'), function (b) {
        b.addEventListener('click', function () {
          const a = ACC_BY_ID[b.dataset.buyAcc];
          if (acc.inv.accessories.includes(a.id)) { if (acc.equipped[a.slot] === a.id) unequipSlot(a.slot); else equipAcc(a.id); renderShop(); return; }
          if (acc.gold < a.price) { toast('골드가 부족합니다!', 'bad'); SFX.deny(); return; }
          acc.gold -= a.price; acc.inv.accessories.push(a.id); acc.equipped[a.slot] = a.id;
          computeHero(); SFX.buy(); saveAcc();
          toast('🎉 <b>' + a.name + '</b> 구매 & 장착 완료! ' + bonusText(a.bonus), 'gold', 2400);
          renderShop(); syncSkillsHud();
        });
      });
    } else if (kind === 'potion') {
      list.innerHTML = POTIONS.map(function (pt) {
        const cnt = acc.inv.potions[pt.id] || 0; const afford = acc.gold >= pt.price;
        return '<div class="item-row"><div class="it-icon" style="background:' + pt.color + '">' + (pt.kind === 'hp' ? '♥' : pt.kind === 'mp' ? '✦' : '▲') + '</div><div class="it-main"><div class="it-name">' + pt.name + ' <span class="it-tag" style="background:#efe6ff">보유 ' + cnt + '개</span></div><div class="it-desc">' + pt.desc + '</div></div>' +
          '<div class="it-side"><span class="it-price">🪙 ' + fmtNum(pt.price) + '</span><div style="display:flex;gap:4px"><button type="button" class="it-btn gold small" data-buy-pot="' + pt.id + '" data-qty="1"' + (afford ? '' : ' disabled') + '>구매</button><button type="button" class="it-btn small" data-buy-pot="' + pt.id + '" data-qty="10"' + (acc.gold >= pt.price * 10 ? '' : ' disabled') + '>×10</button></div></div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-buy-pot]'), function (b) {
        b.addEventListener('click', function () {
          const pt = POTION_BY_ID[b.dataset.buyPot]; const qty = +b.dataset.qty; const cost = pt.price * qty;
          if (acc.gold < cost) { toast('골드가 부족합니다!', 'bad'); SFX.deny(); return; }
          acc.gold -= cost; acc.inv.potions[pt.id] = (acc.inv.potions[pt.id] || 0) + qty;
          SFX.buy(); saveAcc();
          toast('🧪 <b>' + pt.name + '</b> ×' + qty + ' 구매! (보유 ' + acc.inv.potions[pt.id] + '개)', 'good', 1700);
          renderShop();
        });
      });
    } else {
      // pet eggs
      list.innerHTML = EGGS.map(function (egg) {
        const ownedEggs = acc.inv.eggs[egg.id] || 0; const afford = acc.gold >= egg.price;
        const pills = ['rare', 'epic', 'legend', 'myth'].map(function (t) { return '<span class="odds-pill" style="background:' + PET_TIERS[t].color + '">' + PET_TIERS[t].name + ' ' + egg.odds[t] + '%</span>'; }).join('');
        return '<div class="item-row"><div class="it-icon" style="background:linear-gradient(160deg,#fff,' + egg.color + ' 55%, ' + egg.ring + ')">🥚</div><div class="it-main"><div class="it-name">' + egg.name + ' <span class="it-tag" style="background:' + egg.color + '">보유 알 ' + ownedEggs + '개</span></div><div class="odds-row">' + pills + '</div><div class="it-desc">' + egg.desc + '</div></div>' +
          '<div class="it-side"><span class="it-price">🪙 ' + fmtNum(egg.price) + '</span><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">' +
          '<button type="button" class="it-btn gold small" data-buy-egg="' + egg.id + '"' + (afford ? '' : ' disabled') + '>구매</button>' +
          '<button type="button" class="it-btn small" data-hatch-egg="' + egg.id + '"' + (ownedEggs > 0 ? '' : ' disabled') + '>부화하기</button></div></div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-buy-egg]'), function (b) {
        b.addEventListener('click', function () {
          const egg = EGG_BY_ID[b.dataset.buyEgg];
          if (acc.gold < egg.price) { toast('골드가 부족합니다!', 'bad'); SFX.deny(); return; }
          acc.gold -= egg.price; acc.inv.eggs[egg.id] = (acc.inv.eggs[egg.id] || 0) + 1;
          SFX.buy(); saveAcc(); toast('🥚 <b>' + egg.name + '</b> 구매! (보유 ' + acc.inv.eggs[egg.id] + '개) — 이제 부화해 보세요!', 'good', 2000);
          renderShop(); SFX.gachaOpen();
        });
      });
      Array.prototype.forEach.call(list.querySelectorAll('[data-hatch-egg]'), function (b) {
        b.addEventListener('click', function () { startGacha(b.dataset.hatchEgg); });
      });
    }
  }

  /* ---------------------------------------------------------- gacha */
  function clearGachaTimers() { G.gachaTimers.forEach(function (t) { clearTimeout(t); }); G.gachaTimers = []; }

  function startGacha(eggId) {
    const acc = G.acc; const egg = EGG_BY_ID[eggId];
    if (!egg || !(acc.inv.eggs[egg.id] > 0)) return;
    acc.inv.eggs[egg.id]--; saveAcc();
    G.gacha = { eggId: eggId, stage: 'shake', pet: null, tier: null };
    if (G.modalOpen && G.modalOpen !== 'modalShop' && G.modalOpen !== 'modalGacha') closeModal(G.modalOpen);
    if (G.modalOpen === 'modalShop') { $('modalShop').classList.add('hidden'); G.modalOpen = null; }
    $('gachaTitle').textContent = '🥚 ' + egg.name + ' 부화';
    $('gachaStage').classList.remove('hidden');
    $('gachaResult').classList.add('hidden');
    $('btnGachaEquip').classList.add('hidden'); $('btnGachaAgain').classList.add('hidden');
    const e = $('gachaEgg');
    e.className = 'gacha-egg'; void e.offsetWidth; e.classList.add('shake');
    e.style.background = 'radial-gradient(circle at 35% 28%, #fff, ' + egg.color + ' 40%, ' + egg.ring + ' 92%)';
    openModal('modalGacha');
    SFX.gachaOpen();
    clearGachaTimers();
    G.gachaTimers.push(setTimeout(function () { if (!G.gacha) return; e.classList.remove('shake'); e.classList.add('crack'); }, 1150));
    G.gachaTimers.push(setTimeout(function () { revealGacha(); }, 1580));
  }

  function revealGacha() {
    const acc = G.acc; const g = G.gacha; if (!g) return;
    const roll = rollPetFromEgg(g.eggId);
    const pdef = roll.pet; const tier = PET_TIERS[roll.tier];
    const isNew = !(acc.inv.pets[pdef.id] > 0);
    acc.inv.pets[pdef.id] = (acc.inv.pets[pdef.id] || 0) + 1;
    g.stage = 'reveal'; g.pet = pdef; g.tier = roll.tier; g.isNew = isNew;
    let autoEquipped = false;
    if (!acc.pet) { acc.pet = pdef.id; G.pet.def = pdef; autoEquipped = true; }
    computeHero(); saveAcc();
    $('gachaStage').classList.add('hidden');
    $('gachaResult').classList.remove('hidden');
    const tierEl = $('gachaTier'); tierEl.textContent = tier.name + ' 등급' + (isNew ? ' · NEW!' : ' · 중복');
    tierEl.style.background = tier.color;
    $('gachaName').textContent = pdef.name;
    $('gachaName').style.color = tier.color === '#3fa9f5' ? '#1f6fb8' : tier.color;
    $('gachaDesc').textContent = pdef.desc;
    $('gachaBonus').textContent = '💪 ' + petBonusText(pdef.bonus);
    $('gachaDupe').textContent = autoEquipped ? '🐾 펫이 없어서 자동으로 장착되었습니다!' : (isNew ? '🎉 새로운 펫을 얻었습니다!' : '이미 보유 중인 펫입니다 (보유 ×' + acc.inv.pets[pdef.id] + ')');
    // sparkle burst on canvas
    R.previewPet($('gachaPetCv'), pdef, G.time);
    const eqBtn = $('btnGachaEquip');
    eqBtn.classList.remove('hidden');
    eqBtn.textContent = acc.pet === pdef.id ? '장착 중 ✓' : '장착하기';
    eqBtn.disabled = acc.pet === pdef.id;
    const again = $('btnGachaAgain');
    if ((acc.inv.eggs[g.eggId] || 0) > 0) { again.classList.remove('hidden'); again.textContent = '한 번 더 부화! (보유 알 ' + acc.inv.eggs[g.eggId] + '개)'; }
    else again.classList.add('hidden');
    SFX.gachaReveal(roll.tier);
    for (let i = 0; i < 12; i++) setTimeout(function () { addFloatSparkle(tier.color); }, i * 70);
    G.flash = Math.max(G.flash, 0.12);
  }
  function addFloatSparkle(color) {
    const st = $('gachaSparkles'); if (!st) return;
    const s = document.createElement('span');
    s.style.cssText = 'position:absolute;left:' + rand(10, 90) + '%;top:' + rand(10, 90) + '%;width:' + rand(8, 16) + 'px;height:' + rand(8, 16) + 'px;background:' + color + ';border-radius:50%;box-shadow:0 0 12px ' + color + ';opacity:1;transition:opacity .8s, transform .8s;transform:translateY(0) scale(1);pointer-events:none';
    st.appendChild(s);
    requestAnimationFrame(function () { s.style.opacity = '0'; s.style.transform = 'translateY(' + rand(-40, 40) + 'px) scale(0.3)'; });
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 900);
  }

  /* ----------------------------------------------------- adv modal */
  function openAdvModal() {
    const ni = nextAdvInfo();
    if (!ni) return;
    if (!ni.can) { toast('Lv.' + ni.need + '가 되면 전직할 수 있습니다! (현재 Lv.' + G.acc.level + ')', 'bad', 1800); return; }
    G.advOptions = ni.options; G.advSel = -1; G.advCanvases = [];
    const node = JOBS[G.acc.nodeId];
    $('advTitle').textContent = '⚡ ' + (ni.stage === 3 ? '초월' : ni.stage + '차 전직') + ' — Lv.' + ni.need + ' 달성!';
    $('advSub').innerHTML = '<b>' + node.name + '</b>의 운명이 갈라집니다! ' + (ni.options.length > 1 ? '두 갈래 길 중 하나를 선택하세요. ' : '') + '전직하면 <b>외형 · 무기 · 오라 · 스킬</b>이 바뀌고 능력치가 크게 상승합니다.';
    $('advCards').innerHTML = ni.options.map(function (o, i) {
      const boost = o.boost;
      const boostTxt = '공격력 ×' + boost.atk + ' · 최대 HP ×' + boost.hp + ' · MP ×' + boost.mp + ' · 치명타 +' + boost.crit + '% · 방어 +' + boost.def + ' · 속도 +' + Math.round(boost.spd * 100) + '%';
      const skillsHtml = o.skills.map(function (s, k) {
        return '<div class="ac-skill"><b>' + ['Q', 'W', 'E'][k] + ' · ' + esc(s.name) + '</b> <span>MP ' + s.mp + ' · ' + s.cd + '초</span><br>' + esc(s.desc) + '</div>';
      }).join('');
      return '<div class="adv-card" data-adv="' + i + '"><canvas width="440" height="300" data-adv-cv="' + i + '"></canvas><h3>' + o.name + '</h3><div class="ac-desc">' + o.desc + '</div><div class="ac-boost">' + boostTxt + '</div><div class="ac-skills">' + skillsHtml + '</div></div>';
    }).join('');
    Array.prototype.forEach.call($('advCards').querySelectorAll('.adv-card'), function (card) {
      card.addEventListener('click', function () {
        G.advSel = +card.dataset.adv; SFX.click();
        Array.prototype.forEach.call($('advCards').querySelectorAll('.adv-card'), function (c) { c.classList.toggle('sel', +c.dataset.adv === G.advSel); });
        $('btnAdvConfirm').disabled = false;
        $('btnAdvConfirm').textContent = '⚡ ' + ni.options[G.advSel].name + '(으)로 전직 확정!';
      });
    });
    Array.prototype.forEach.call($('advCards').querySelectorAll('canvas[data-adv-cv]'), function (cv) { R.previewJob(cv, ni.options[+cv.dataset.advCv].id, G.time); });
    $('btnAdvConfirm').disabled = true;
    $('btnAdvConfirm').textContent = '전직할 길을 선택하세요';
    openModal('modalAdv');
  }

  function confirmAdvance() {
    if (G.advSel < 0 || !G.advOptions[G.advSel]) return;
    const target = G.advOptions[G.advSel];
    const acc = G.acc; const p = G.player;
    acc.nodeId = target.id;
    computeHero();
    acc.hp = G.H.hpMax; acc.mp = G.H.mpMax;
    p.cds = { q: 0, w: 0, e: 0 }; p.attackCd = 0; p.attackAnim = 0;
    G.buffs = { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } };
    closeModal('modalAdv');
    syncSkillsHud();
    SFX.advance();
    G.flash = 0.85; G.shake = 14;
    if (p) { addEffect({ kind: 'levelup', x: p.x, y: p.y + 10, color: target.weapon.color, dur: 1.3 }); burst(p.x, p.y - 50, target.weapon.color, 36, 420, 9, true); }
    // cutin
    const cut = $('cutin'); cut.classList.remove('hidden');
    $('cutinSmall').textContent = (JOBS[acc.nodeId].stage === 3 ? '초월 전직' : JOBS[acc.nodeId].stage + '차 전직') + ' · ' + acc.name;
    $('cutinBig').textContent = target.name;
    clearTimeout(G.cutinTimer);
    G.cutinTimer = setTimeout(function () { cut.classList.add('hidden'); }, 2300);
    toast('⚡ <b>' + target.name + '</b>(으)로 전직했습니다! 스킬과 외형이 각성했습니다.', 'lvl', 3200);
    addExp(0);
    saveAcc();
  }

  /* ========================================================== EVENTS */
  // Title buttons
  $('btnContinue').addEventListener('click', function () { if (!G.acc) return; SFX.click(); G.selServer = G.acc.serverId || 1; showScreen('server'); });
  $('btnNewChar').addEventListener('click', function () {
    if (G.acc) {
      const ok = window.confirm('기존 캐릭터(' + G.acc.name + ', Lv.' + G.acc.level + ')가 있습니다.\n새 캐릭터를 만들면 기존 캐릭터 데이터는 사라집니다. 계속할까요?');
      if (!ok) return;
      G.acc = null; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    }
    SFX.click(); goCreate();
  });
  $('btnTitleHelp').addEventListener('click', function () { SFX.click(); openModal('modalHelp'); });

  // Create screen
  $('btnCreateClose').addEventListener('click', function () { SFX.click(); showScreen('title'); });
  $('btnRandNick').addEventListener('click', function () {
    const names = ['가야의후예', '수련장지존', '허수아비킬러', '금관전사', '봉황날개', '구지봉주먹', '초롱약초꾼', '달빛검객', '펫부화왕', '김해최강', '분홍늪악어', '용맹한호랑이'];
    $('inpNick').value = pick(names); SFX.click();
  });
  $('btnCreateGo').addEventListener('click', function () { createCharacter(); });
  $('inpNick').addEventListener('keydown', function (e) { if (e.key === 'Enter') createCharacter(); });

  // Server screen
  $('btnServerClose').addEventListener('click', function () { SFX.click(); showScreen(G.acc ? 'title' : 'title'); });
  $('btnServerEnter').addEventListener('click', function () {
    unlockAudio(); SFX.portal();
    enterGame(G.selServer, 'safe');
  });

  // modal close buttons
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
    b.addEventListener('click', function () { SFX.click(); const id = b.dataset.close; if (id === 'modalShop' && G.gacha) return; closeModal(id); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    m.addEventListener('pointerdown', function (e) { if (e.target === m && m.id !== 'modalGacha') closeModal(m.id); });
  });

  // HUD buttons
  $('btnChar').addEventListener('click', openCharModal);
  $('hudSpend').addEventListener('click', openCharModal);
  $('btnBag').addEventListener('click', openBagModal);
  $('btnPet').addEventListener('click', openPetModal);
  $('btnQuest').addEventListener('click', openQuestModal);
  $('btnServer').addEventListener('click', openServerModal);
  $('btnSound').addEventListener('click', function () {
    const acc = G.acc; if (!acc) return;
    acc.sound = !(acc.sound !== false);
    SFX.setEnabled(acc.sound);
    $('btnSound').textContent = acc.sound ? '🔊' : '🔇';
    saveAcc(); SFX.click();
  });
  $('advAlert').addEventListener('click', function () { SFX.click(); openAdvModal(); });
  $('btnAdvConfirm').addEventListener('click', confirmAdvance);
  $('btnSaveNow').addEventListener('click', function () { saveAcc(); SFX.buy(); toast('💾 저장 완료! (골드 · 레벨 · 장비 · 펫 모두 저장됨)', 'good', 1800); });
  $('btnSaveTitle').addEventListener('click', function () { saveAcc(); SFX.click(); closeAllModals(); closeDialogue(); showScreen('title'); });

  // Gacha buttons
  $('btnGachaEquip').addEventListener('click', function () {
    if (!G.gacha || !G.gacha.pet) return; const acc = G.acc;
    acc.pet = G.gacha.pet.id; G.pet.def = PET_BY_ID[acc.pet]; computeHero(); saveAcc();
    SFX.buy(); toast('🐾 <b>' + G.gacha.pet.name + '</b> 장착 완료!', 'good', 1800);
    $('btnGachaEquip').textContent = '장착 중 ✓'; $('btnGachaEquip').disabled = true;
  });
  $('btnGachaAgain').addEventListener('click', function () {
    if (!G.gacha) return; const eggId = G.gacha.eggId;
    if (!(G.acc.inv.eggs[eggId] > 0)) return;
    SFX.click(); startGacha(eggId);
  });
  $('btnGachaClose').addEventListener('click', function () {
    if (G.gacha && G.gacha.stage === 'shake') return;
    SFX.click(); closeModal('modalGacha'); G.gacha = null;
    if (G.shopKind === 'pet') { try { openShop('pet'); } catch (e) { /* ignore */ } }
  });

  // Action buttons
  function bindHold(el, onDown, onUp) {
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } onDown(e); });
    el.addEventListener('pointerup', function (e) { onUp(e); });
    el.addEventListener('pointercancel', function (e) { onUp(e); });
    el.addEventListener('lostpointercapture', function (e) { onUp(e); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  bindHold($('btnAtk'), function () { G.holdAtk = true; doAttack(); }, function () { G.holdAtk = false; });
  bindHold($('btnQ'), function () { castSkill('q'); }, function () { });
  bindHold($('btnW'), function () { castSkill('w'); }, function () { });
  bindHold($('btnE'), function () { castSkill('e'); }, function () { });
  bindHold($('btnDash'), function () { doDash(); }, function () { });
  bindHold($('btnPotion'), function () { quickPotion(); }, function () { });
  $('btnInteract').addEventListener('click', function () { interact(); });

  // D-pad
  Array.prototype.forEach.call(document.querySelectorAll('#dpad .dbtn'), function (b) {
    const dir = b.dataset.dir;
    const down = function (e) { e.preventDefault(); G.dpad[dir] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } };
    const up = function () { G.dpad[dir] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  // Canvas click = aim + attack
  const canvasEl = $('game');
  canvasEl.addEventListener('pointerdown', function (e) {
    if (G.screen !== 'game' || G.dead || G.modalOpen || G.dialogue) return;
    const rect = canvasEl.getBoundingClientRect();
    const wp = R.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const p = G.player;
    // aim at clicked target if close, otherwise toward the click
    let best = null, bd = 150;
    forEachTarget(function (t, k) { const tp = targetPoint(t, k); const d = Math.hypot(tp.x - wp.x, tp.y - wp.y); if (d < bd) { bd = d; best = { t: t, k: k }; } });
    let ang = Math.atan2(wp.y - (p.y - 26), wp.x - p.x);
    if (best) ang = aimDirection(best);
    p.facing = ang; p.dir = Math.cos(ang) >= 0 ? 1 : -1; p.lastMoveAngle = ang;
    doAttack();
  });
  canvasEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // Keyboard
  let keyTapTimers = { w: null, d: null };
  function clearTapTimers() { if (keyTapTimers.w) { clearTimeout(keyTapTimers.w); keyTapTimers.w = null; } if (keyTapTimers.d) { clearTimeout(keyTapTimers.d); keyTapTimers.d = null; } }

  window.addEventListener('keydown', function (e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
    if (G.keys[k]) return;
    G.keys[k] = true;
    if (G.screen !== 'game') {
      if (k === 'escape') {
        if (G.modalOpen) closeModal(G.modalOpen);
        else if (G.screen === 'create' || G.screen === 'server') showScreen('title');
      }
      return;
    }
    if (G.modalOpen) { if (k === 'escape') { if (G.modalOpen === 'modalGacha') { if (G.gacha && G.gacha.stage !== 'shake') { closeModal('modalGacha'); G.gacha = null; } } else closeModal(G.modalOpen); } return; }
    if (G.dialogue) { if (k === 'escape' || k === 'f') closeDialogue(); return; }
    if (G.dead) return;
    // W / D: 길게 누르면 이동, 짧게 톡 누르면 각각 스킬 W / 구르기
    if (k === 'w') { clearTapTimers(); keyTapTimers.w = setTimeout(function () { keyTapTimers.w = null; }, 160); return; }
    if (k === 'd') { clearTapTimers(); keyTapTimers.d = setTimeout(function () { keyTapTimers.d = null; }, 130); return; }
    if (k === 'q') castSkill('q');
    else if (k === 'e') castSkill('e');
    else if (k === '1') quickPotion();
    else if (k === 'f' || k === 'enter') interact();
    else if (k === 'c') openCharModal();
    else if (k === 'b') openBagModal();
    else if (k === 'p') openPetModal();
    else if (k === 'j') openQuestModal();
    else if (k === 'h') { openModal('modalHelp'); }
    else if (k === 'escape') { closeDialogue(); }
  });
  window.addEventListener('keyup', function (e) {
    const k = e.key.toLowerCase();
    G.keys[k] = false;
    if (G.screen === 'game' && !G.modalOpen && !G.dialogue && !G.dead) {
      if (k === 'w' && keyTapTimers.w) { clearTimeout(keyTapTimers.w); keyTapTimers.w = null; castSkill('w'); }
      else if (k === 'd' && keyTapTimers.d) { clearTimeout(keyTapTimers.d); keyTapTimers.d = null; doDash(); }
    }
  });
  window.addEventListener('blur', function () { G.keys = {}; G.dpad = { up: false, down: false, left: false, right: false }; G.holdAtk = false; clearTapTimers(); });

  window.addEventListener('resize', function () { R.resize(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveAcc(); });
  window.addEventListener('pagehide', function () { saveAcc(); });

  /* ============================================================ LOOP */
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    G.time += dt;
    frameCount++;

    if (G.screen === 'game') {
      const paused = anyModalOpen() || !!G.dialogue || G.dead;
      if (!paused) { try { update(dt); } catch (err) { console.error(err); } }
      else if (G.dead) { G.deadTimer -= dt; if (G.deadTimer <= 0) revivePlayer(); }
      try { renderFrame(); syncHud(); } catch (err) { console.error(err); }
    } else {
      animatePreviews();
    }
    if (G.modalOpen === 'modalAdv') animateAdvCards();
    else if (G.modalOpen === 'modalChar' && frameCount % 2 === 0) { try { R.previewJob($('charPreviewCv'), G.acc.nodeId, G.time); } catch (e) { /* ignore */ } }
    else if (G.modalOpen === 'modalPet' && frameCount % 2 === 0) drawPetCanvases();
    else if (G.modalOpen === 'modalGacha' && G.gacha && G.gacha.revealPet && frameCount % 2 === 0) R.previewPet($('gachaPetCv'), G.gacha.revealPet, G.time);
    if (G.modalOpen === 'modalGacha' && G.gacha && G.gacha.pet && G.gacha.stage === 'reveal' && frameCount % 2 === 0) R.previewPet($('gachaPetCv'), G.gacha.pet, G.time);

    requestAnimationFrame(frame);
  }

  function animatePreviews() {
    if (G.screen === 'create') {
      R.previewJob($('jobPreviewBig'), G.selJob, G.time);
      for (let i = 0; i < G.jobCards.length; i++) R.previewJob(G.jobCards[i].cv, G.jobCards[i].id, G.time + i * 0.6);
    }
  }
  function animateAdvCards() {
    for (let i = 0; i < G.advOptions.length; i++) {
      const cv = $('advCards').querySelector('canvas[data-adv-cv="' + i + '"]');
      if (cv) R.previewJob(cv, G.advOptions[i].id, G.time + i);
    }
  }

  /* ============================================================ BOOT */
  function boot() {
    R.setup($('game'));
    G.acc = loadAccount();
    if (G.acc) { computeHero(); }
    G.selJob = 'sword';
    showScreen('title');
    requestAnimationFrame(frame);
  }

  // expose small hooks for automated verification (read-only state inspection)
  window.RebootGimhae = {
    get state() {
      return {
        screen: G.screen, modal: G.modalOpen, zone: G.zone ? G.zone.kind : null, serverId: G.serverId,
        acc: G.acc, hero: G.H, enemies: G.enemies.length, dummies: G.dummies.length,
        player: G.player ? { x: Math.round(G.player.x), y: Math.round(G.player.y), hp: G.acc ? Math.round(G.acc.hp) : 0, mp: G.acc ? Math.round(G.acc.mp) : 0 } : null,
        nearNpc: G.nearNpc ? G.nearNpc.id : null, dialogue: !!G.dialogue,
        dummy: { total: G.dummyTotal, dps: Math.round(currentDps()), best: Math.round(G.dummyBest) },
        fx: G.effects.length, popups: G.popups.length, dead: G.dead,
        enemiesAlive: G.enemies.filter(function (e) { return e.hp > 0; }).length,
        enemyList: G.enemies.map(function (e) { return { x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp), maxHp: e.maxHp, name: e.def.name, tier: e.def.tier, state: e.state, level: e.level }; }),
        shots: G.shots.length,
      };
    },
    version: '2.0.0',
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
