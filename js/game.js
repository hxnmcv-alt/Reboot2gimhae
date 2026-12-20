/* =========================================================================
   리부트 김해: 각성 v3 — game.js
   다중 계정 · 4단 초월 제천대성 · 카라칼 액세서리 · PVP 아레나 · 최종 보스
   Lv.300 · 설정(볼륨/이펙트/화면 모드) · 지도 · 가상 조이스틱
   ========================================================================= */
'use strict';

(function () {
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
    screen: 'title', accountId: null, acc: null, H: null,
    settings: { bgm: 0.55, sfx: 0.8, fx: 1, orientation: 'auto', damageNumbers: true, quality: 'high', autoPotion: false, layout: { preset: 'default' } },
    serverId: 1, zoneKind: 'safe', zone: null, player: null,
    buffs: { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } },
    enemies: [], dummies: [], effects: [], popups: [], particles: [], orbs: [], shots: [], pending: [], rings: [], decals: [], loot: [],
    pet: { x: 0, y: 0, dir: 1, def: null, hopT: 0, spd: 0, assistCd: 0, assistT: 0 },
    time: 0, cam: null, shake: 0, flash: 0, hitStop: 0,
    portalDwell: 0, portalCooldown: 0, activePortal: null, nearPortal: null,
    pvpMatch: null, pvpQueue: { active: false, joinedAt: 0, busy: false, lastPoll: 0 },
    autoSaveT: 20, lastAutoSave: 0, autoSaves: 0, pvpLastResult: null,
    dummyTotal: 0, dummyRecent: [], dummyLastHit: -99, dummyWindowStart: 0, dummyBest: 0,
    dead: false, deadTimer: 0, lastHurt: -99,
    modalOpen: null, dialogue: null, gacha: null, advSel: -1, advOptions: [], advCanvases: [],
    selJob: 'sword', selServer: 1, jobCards: [], gachaTimers: [], cutinTimer: null,
    dpad: { up: false, down: false, left: false, right: false },
    joy: { active: false, id: null, x: 0, y: 0, sx: 0, sy: 0, startX: 0, startY: 0, cx: 0, cy: 0 },
    holdAtk: false, atkBuffer: 0, nearNpc: null, keys: {}, saveT: 4, lastHitSfx: 0, uid: 1,
    guideIdx: 0, shopKind: 'accessory', hintTimer: null, frameNo: 0,
    idChecked: { id: '', name: '', ok: false },
    pvpTimer: 0, pvpState: 'idle', pvpNotice: '', pvpBannerT: 0,
    pvpRemote: [], pvpSyncSig: '', pvpSyncT: 0, pvpResultOpen: false,
    lastSkill: null, lastAttackT: 0, lastSkillDeny: null, skillDenyCount: 0, petAssistCount: 0, lastPetAssist: 0, chat: { open: false, bubble: null },
    fanfare: null, achSeen: {}, codexTab: 'ach', achClaimFx: null,
    layoutEditing: null, layoutEditItems: null, ctrlScale: 1, joyR: 52, joyKnobMax: 42, splashDone: false, tutCache: '',
    serverConfig: {}, serverConfigAt: 0, serverConfigBusy: false, serverConfigDirtyUntil: 0, serverCloseNoticed: false,
    admin: { filter: 'all', target: null, players: [], lastRefresh: 0, lastConfigRefresh: 0 },
    giftsApplied: [], giftBannerTimer: null, giftBusy: false,
  };

  /* v7: 회전/프레임 모드에서도 올바른 로컬(스테이지) 좌표계를 제공 */
  function getLocalViewport() {
    const b = document.body;
    if (b && b.classList.contains('rot-landscape')) return { w: window.innerHeight, h: window.innerWidth };
    if (b && b.classList.contains('frame-portrait')) {
      const r = b.getBoundingClientRect();
      return { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
    }
    return { w: window.innerWidth, h: window.innerHeight };
  }
  function localPointer(e) {
    const b = document.body;
    if (b && b.classList.contains('rot-landscape')) {
      // body.rot-landscape: local (x, y) -> viewport (innerWidth - y, x)
      return { x: e.clientY, y: window.innerWidth - e.clientX };
    }
    if (b && b.classList.contains('frame-portrait')) {
      const r = b.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    return { x: e.clientX, y: e.clientY };
  }

  /* ============================================= v5: 컨트롤 배치 프리셋 */
  const CTRL_DEFS = {
    joy: { sel: '#joyBase', size: 132 },
    atk: { sel: '#btnAtk', size: 108 },
    q: { sel: '#btnQ', size: 72 },
    w: { sel: '#btnW', size: 72 },
    e: { sel: '#btnE', size: 72 },
    dash: { sel: '#btnDash', size: 64 },
    pot: { sel: '#btnPotion', size: 64 },
  };
  const CTRL_KEYS = ['joy', 'atk', 'q', 'w', 'e', 'dash', 'pot'];
  const LAYOUT_PRESETS = {
    default: { label: '기본형', scale: 1, items: {
      joy: { side: 'left', x: 12, y: 14 }, atk: { side: 'right', x: 10, y: 22 }, q: { side: 'right', x: 126, y: 10 },
      w: { side: 'right', x: 150, y: 96 }, e: { side: 'right', x: 74, y: 136 }, dash: { side: 'right', x: 230, y: 64 }, pot: { side: 'right', x: 226, y: 146 },
    } },
    wide: { label: '넓게', scale: 1, items: {
      joy: { side: 'left', x: 6, y: 8 }, atk: { side: 'right', x: 8, y: 14 }, q: { side: 'right', x: 140, y: 4 },
      w: { side: 'right', x: 172, y: 100 }, e: { side: 'right', x: 78, y: 146 }, dash: { side: 'right', x: 246, y: 50 }, pot: { side: 'right', x: 246, y: 150 },
    } },
    compact: { label: '컴팩트', scale: 0.88, items: {
      joy: { side: 'left', x: 14, y: 16 }, atk: { side: 'right', x: 10, y: 18 }, q: { side: 'right', x: 118, y: 10 },
      w: { side: 'right', x: 134, y: 86 }, e: { side: 'right', x: 52, y: 126 }, dash: { side: 'right', x: 208, y: 56 }, pot: { side: 'right', x: 204, y: 122 },
    } },
    lefty: { label: '왼손·오른손 반전', scale: 1, items: {
      joy: { side: 'right', x: 12, y: 14 }, atk: { side: 'left', x: 10, y: 22 }, q: { side: 'left', x: 126, y: 10 },
      w: { side: 'left', x: 150, y: 96 }, e: { side: 'left', x: 74, y: 136 }, dash: { side: 'left', x: 230, y: 64 }, pot: { side: 'left', x: 226, y: 146 },
    } },
  };
  function sanitizeLayout(lay) {
    if (!lay || typeof lay !== 'object') return { preset: 'default' };
    const preset = (lay.preset === 'custom' || LAYOUT_PRESETS[lay.preset]) ? lay.preset : 'default';
    if (preset !== 'custom') return { preset: preset };
    const items = {};
    CTRL_KEYS.forEach(function (k) {
      const it = lay.items && lay.items[k];
      if (it && (it.side === 'left' || it.side === 'right') && typeof it.x === 'number' && typeof it.y === 'number' && isFinite(it.x) && isFinite(it.y)) items[k] = { side: it.side, x: it.x, y: it.y };
    });
    if (Object.keys(items).length < CTRL_KEYS.length) return { preset: 'default' };
    return { preset: 'custom', scale: typeof lay.scale === 'number' ? lay.scale : 1, items: items };
  }
  function getActiveLayout() {
    const lay = G.settings.layout;
    if (G.layoutEditing && G.layoutEditItems) return { scale: 1, items: G.layoutEditItems };
    if (lay && lay.preset === 'custom' && lay.items) return { scale: lay.scale || 1, items: lay.items };
    const p = LAYOUT_PRESETS[(lay && lay.preset) || 'default'] || LAYOUT_PRESETS.default;
    return { scale: p.scale || 1, items: p.items };
  }
  function layoutScaleForPreset(preset, base, vp) {
    vp = vp || getLocalViewport();
    let f = 1;
    if (vp.h <= 460) {
      // 모바일 가로(네이티브 844x390 & 회전 가로 390x844 모두): 컴팩트 스케일
      f = preset === 'wide' ? 0.76 : preset === 'compact' ? 0.8 : 0.8;
    } else if (vp.w <= 430) {
      f = preset === 'wide' ? 0.8 : preset === 'compact' ? 0.9 : 0.86;
    }
    return base * f;
  }
  function applyControlLayout() {
    const lay = getActiveLayout();
    const preset = (G.settings.layout && G.settings.layout.preset) || 'default';
    const base = G.layoutEditing ? (G.layoutEditBaseScale || 1) : (lay.scale || 1);
    const vp = getLocalViewport();
    const scale = layoutScaleForPreset(G.layoutEditing ? 'default' : preset, base, vp);
    G.ctrlScale = scale;
    CTRL_KEYS.forEach(function (k) {
      const el = $(CTRL_DEFS[k].sel.slice(1)); if (!el) return;
      const it = lay.items[k] || LAYOUT_PRESETS.default.items[k];
      const size = Math.round(CTRL_DEFS[k].size * scale);
      el.style.width = size + 'px'; el.style.height = size + 'px';
      const xOff = Math.round(it.x * scale), yOff = Math.round(it.y * scale);
      if (it.side === 'left') { el.style.left = xOff + 'px'; el.style.right = 'auto'; }
      else { el.style.right = xOff + 'px'; el.style.left = 'auto'; }
      el.style.bottom = yOff + 'px'; el.style.top = 'auto'; el.style.transform = 'none';
    });
    const joyIt = lay.items.joy || LAYOUT_PRESETS.default.items.joy;
    const zone = $('joyZone');
    if (zone) {
      if (joyIt.side === 'left') { zone.style.left = '0'; zone.style.right = 'auto'; }
      else { zone.style.right = '0'; zone.style.left = 'auto'; }
      zone.style.width = '46%'; zone.style.height = '62%';
    }
    const knob = $('joyKnob');
    if (knob) { const ks = Math.max(42, Math.round(62 * scale)); knob.style.width = ks + 'px'; knob.style.height = ks + 'px'; }
    G.joyR = Math.max(36, 52 * scale);
    G.joyKnobMax = Math.max(28, 42 * scale);
  }

  /* ------------------------------------------------------ settings */
  function loadSettings() {
    try {
      const raw = localStorage.getItem(CFG.SETTINGS_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          G.settings.bgm = clamp(typeof d.bgm === 'number' ? d.bgm : 0.55, 0, 1);
          G.settings.sfx = clamp(typeof d.sfx === 'number' ? d.sfx : 0.8, 0, 1);
          G.settings.fx = clamp(typeof d.fx === 'number' ? d.fx : 1, 0, 1);
          if (['auto', 'portrait', 'landscape'].indexOf(d.orientation) >= 0) G.settings.orientation = d.orientation;
          if (typeof d.damageNumbers === 'boolean') G.settings.damageNumbers = d.damageNumbers;
          if (typeof d.autoPotion === 'boolean') G.settings.autoPotion = d.autoPotion;
          if (['high', 'medium', 'low'].indexOf(d.quality) >= 0) G.settings.quality = d.quality;
          G.settings.layout = sanitizeLayout(d.layout);
        }
      }
    } catch (e) { /* ignore */ }
  }
  function saveSettings() {
    try { localStorage.setItem(CFG.SETTINGS_KEY, JSON.stringify(G.settings)); } catch (e) { /* ignore */ }
  }
  function applyAudioSettings() {
    SFX.setVolumes(G.settings.bgm, G.settings.sfx);
    if (R.setFx) R.setFx(G.settings.fx);
    applyQuality();
  }
  function applyQuality() {
    const q = G.settings.quality || 'high';
    document.body.dataset.quality = q;
    if (R.setQuality) R.setQuality(q);
  }
  function applyOrientation() {
    const s = G.settings.orientation || 'auto';
    const w = window.innerWidth, h = window.innerHeight;
    const phys = w >= h ? 'landscape' : 'portrait';
    const want = s === 'auto' ? phys : s;
    const b = document.body;
    b.classList.remove('rot-landscape', 'frame-portrait', 'frame-landscape');
    b.dataset.orient = want;
    b.dataset.orientSetting = s;
    if (phys === 'portrait' && want === 'landscape') b.classList.add('rot-landscape');
    else if (phys === 'landscape' && want === 'portrait') b.classList.add('frame-portrait');
    b.dataset.phys = phys;
    // v7: 실제 로컬 스테이지 크기 기준으로 UI 클래스/변수 동기화 (회전 가로에서도 미디어쿼리 한계 보완)
    const lvp = getLocalViewport();
    b.classList.toggle('landscape-ui', lvp.w >= lvp.h);
    b.classList.toggle('portrait-ui', lvp.w < lvp.h);
    b.classList.toggle('compact-h', lvp.h <= 560);
    b.classList.toggle('tiny-h', lvp.h <= 430);
    document.documentElement.style.setProperty('--lvw', lvp.w + 'px');
    document.documentElement.style.setProperty('--lvh', lvp.h + 'px');
    updateOrientButtons();
    applyControlLayout();
    if (R.resize) R.resize();
  }
  function setOrientation(mode) {
    if (['auto', 'portrait', 'landscape'].indexOf(mode) < 0) return;
    G.settings.orientation = mode; saveSettings(); applyOrientation(); renderSettings();
  }
  function updateOrientButtons() {
    const s = G.settings.orientation || 'auto';
    const w = window.innerWidth, h = window.innerHeight; const phys = w >= h ? 'landscape' : 'portrait';
    const cur = s === 'auto' ? phys : s;
    const bo = $('btnOrient');
    if (bo) { bo.textContent = cur === 'portrait' ? '◫ 가로' : '▯ 세로'; bo.title = cur === 'portrait' ? '가로모드로 전환' : '세로모드로 전환'; }
    /* v8.3: <body data-orient>까지 선택되어 화면 아무 곳이나 탭하면 orientation이 'portrait'으로 덮여쓰이던 버그 수정 — 실제 버튼만 바인딩 */
    Array.prototype.forEach.call(document.querySelectorAll('button[data-orient]'), function (b) {
      b.classList.toggle('on', b.dataset.orient === s);
    });
  }
  function toggleOrientationQuick() {
    const w = window.innerWidth, h = window.innerHeight; const phys = w >= h ? 'landscape' : 'portrait';
    const s = G.settings.orientation || 'auto';
    const cur = s === 'auto' ? phys : s;
    setOrientation(cur === 'portrait' ? 'landscape' : 'portrait');
    SFX.click();
    toast(cur === 'portrait' ? '◫ 가로모드로 전환했습니다' : '▯ 세로모드로 전환했습니다', 'good', 1300);
  }

  /* ------------------------------------------------------- account data */
  function newAccount(name, jobId, studentId) {
    return {
      v: 5, studentId: studentId || '', name: name, jobId: jobId, nodeId: jobId,
      level: 1, exp: 0, gold: 600, sp: 0,
      spAlloc: { atk: 0, hp: 0, crit: 0, def: 0, spd: 0 }, hp: null, mp: null,
      inv: { potions: { hp1: 6 }, accessories: [], pets: {}, eggs: {} },
      equipped: { ring: null, necklace: null, earring: null, charm: null, bracelet: null, special: null },
      pet: null, quickPotion: 'hp1',
      quest: { activeId: 'q1', prog: 0, doneIds: [] },
      stats: { kills: 0, elite: 0, boss: 0, deaths: 0, totalDmg: 0, bestDps: 0 },
      pvp: { rating: 1000, wins: 0, losses: 0, streak: 0, best: 1000 },
      codex: { kills: {} }, ach: { claimed: [] },
      tutorial: { active: true, step: 0, moved: 0, hits: 0, done: false, skipped: false },
      serverId: 1, sound: true, created: Date.now(), savedAt: Date.now(),
      adminDmgMult: 1, adminHpMult: 1, expBuff: { v: 0, until: 0 },
    };
  }
  function normalizeSave(a) {
    if (!a) return null;
    const hadTutorial = a.tutorial && typeof a.tutorial === 'object';
    const def = newAccount(a.name || '모험가', JOBS[a.jobId] ? a.jobId : 'sword', a.studentId || '');
    for (const k in def) if (a[k] === undefined || (a[k] === null && k !== 'hp' && k !== 'mp' && k !== 'pet')) a[k] = def[k];
    if (!hadTutorial) a.tutorial = { active: false, step: 0, done: true };
    else a.tutorial = Object.assign({ active: false, step: 0, moved: 0, hits: 0, done: false, skipped: false }, a.tutorial);
    a.spAlloc = Object.assign({}, def.spAlloc, a.spAlloc || {});
    a.inv = Object.assign({}, def.inv, a.inv || {});
    a.inv.potions = Object.assign({ hp1: 0 }, a.inv.potions || {});
    a.inv.pets = a.inv.pets || {}; a.inv.eggs = a.inv.eggs || {}; a.inv.accessories = a.inv.accessories || [];
    a.equipped = Object.assign({}, def.equipped, a.equipped || {});
    a.quest = Object.assign({}, def.quest, a.quest || {}); a.quest.doneIds = a.quest.doneIds || [];
    a.stats = Object.assign({}, def.stats, a.stats || {});
    a.pvp = Object.assign({}, def.pvp, a.pvp || {});
    /* v8.5: 업적·도감 — 기존 저장본과 호환 (없으면 새로 만들고, 예전 퀘스트 기록으로 보스 도감을 살짝 채워 준다) */
    if (!a.codex || typeof a.codex !== 'object') a.codex = { kills: {} };
    if (!a.codex.kills || typeof a.codex.kills !== 'object') a.codex.kills = {};
    CODEX_ORDER.forEach(function (id) { const v = Number(a.codex.kills[id]); a.codex.kills[id] = (isFinite(v) && v > 0) ? Math.floor(v) : 0; });
    if (!a.codex.kills.suroKing && Array.isArray(a.quest.doneIds) && a.quest.doneIds.indexOf('q4') >= 0) a.codex.kills.suroKing = 1;
    if (!a.codex.kills.gosanLord && Array.isArray(a.quest.doneIds) && a.quest.doneIds.indexOf('q5') >= 0) a.codex.kills.gosanLord = 1;
    if (!a.ach || typeof a.ach !== 'object') a.ach = { claimed: [] };
    if (!Array.isArray(a.ach.claimed)) a.ach.claimed = [];
    a.ach.claimed = a.ach.claimed.filter(function (id) { return !!ACH_BY_ID[id]; });
    if (typeof a.adminDmgMult !== 'number' || !isFinite(a.adminDmgMult) || a.adminDmgMult <= 0) a.adminDmgMult = 1;
    if (typeof a.adminHpMult !== 'number' || !isFinite(a.adminHpMult) || a.adminHpMult <= 0) a.adminHpMult = 1;
    if (!a.expBuff || typeof a.expBuff !== 'object') a.expBuff = { v: 0, until: 0 };
    a.expBuff.v = Math.max(0, Number(a.expBuff.v) || 0); a.expBuff.until = Number(a.expBuff.until) || 0;
    if (typeof a.level !== 'number' || a.level < 1) a.level = 1;
    a.level = Math.min(CFG.MAX_LEVEL, Math.floor(a.level));
    if ([1, 2, 3].indexOf(a.serverId) < 0) a.serverId = 1;
    if (!JOBS[a.jobId]) a.jobId = 'sword';
    if (!JOBS[a.nodeId]) a.nodeId = a.jobId;
    if (a.nodeId === 'jechon') a.nodeId = 'jecheon';
    if (!QUEST_BY_ID[a.quest.activeId]) a.quest.activeId = 'q1';
    if (a.pet && !PET_BY_ID[a.pet]) a.pet = null;
    return a;
  }
  function saveAcc() {
    if (!G.acc || !G.accountId) return;
    try {
      G.acc.savedAt = Date.now();
      G.acc.hp = Math.round(G.acc.hp); G.acc.mp = Math.round(G.acc.mp);
      G.acc.exp = Math.round(G.acc.exp); G.acc.gold = Math.round(G.acc.gold);
      AccountStore.save(G.accountId, G.acc);
      syncPvpProfile(false);
    } catch (e) { /* ignore */ }
  }
  function loginSuccess(account) {
    G.accountId = account.id;
    G.acc = normalizeSave(account.save);
    G.selServer = G.acc.serverId || 1;
    computeHero();
    G.acc.sound = G.acc.sound !== false;
    SFX.setEnabled(G.acc.sound);
    ensureAchSeen();
    recentLoginRemember(account); // v8.7: 실제 로그인에 성공한 계정만 이 기기에 기억
  }

  /* ------------------------------------------------------- hero stats */
  function specialLabel(node) { return node && node.special === 'okhwang' ? '옥황상제' : (node && node.special === 'jecheon' ? '제천대성' : ''); }
  function specialStage(node) {
    if (!node) return undefined;
    if (node.special === 'okhwang') return node.okhwang || 0;
    if (node.special === 'jecheon') return node.jechon || 0;
    return undefined;
  }
  function computeHero() {
    const acc = G.acc;
    if (!acc) return null;
    const node = JOBS[acc.nodeId] || JOBS[acc.jobId];
    const base = node.base;
    const lvF = levelFactor(acc.level);
    let atkM = 1, hpM = 1, mpM = 1, critAdd = 0, defAdd = 0, spdAdd = 0;
    let cur = node, guard = 0;
    while (cur && guard < 8) { guard++; const b = cur.boost; atkM *= b.atk; hpM *= b.hp; mpM *= b.mp; critAdd += b.crit; defAdd += b.def; spdAdd += b.spd; cur = cur.parent ? JOBS[cur.parent] : null; }
    let atkPct = 0, hpPct = 0, spdPct = 0, critGear = 0, defGear = 0, defPct = 0, mpPct = 0;
    let hasCaracal = false, hasDoge = false;
    ACC_SLOTS.forEach(function (slot) {
      const id = acc.equipped[slot];
      if (id && ACC_BY_ID[id]) {
        const b = ACC_BY_ID[id].bonus;
        atkPct += (b.atkPct || 0) + (b.dmgPct || 0); hpPct += b.hpPct || 0; critGear += b.crit || 0; defGear += b.def || 0; spdPct += b.spdPct || 0;
        defPct += b.defPct || 0; mpPct += b.mpPct || 0;
        if (id === 'caracalAcc') hasCaracal = true;
        if (id === 'dogeAcc') hasDoge = true;
      }
    });
    let pet = { atkPct: 0, hpPct: 0, crit: 0, def: 0, spdPct: 0 };
    let petDef = null;
    if (acc.pet && PET_BY_ID[acc.pet] && acc.inv.pets[acc.pet]) { petDef = PET_BY_ID[acc.pet]; pet = petDef.bonus; }
    const sa = acc.spAlloc;
    const adminHpMult = Math.max(0.1, Number(acc.adminHpMult) || 1);
    const adminDmgMult = Math.max(0.1, Number(acc.adminDmgMult) || 1);
    const atk = base.atk * lvF * atkM * (1 + sa.atk * 0.01) * (1 + (atkPct + pet.atkPct) / 100);
    const hpMax = Math.round(base.hp * lvF * hpM * (1 + sa.hp * 0.015) * (1 + (hpPct + pet.hpPct) / 100) * adminHpMult);
    const mpMax = Math.round(base.mp * (1 + 0.07 * (acc.level - 1)) * mpM * (1 + (mpPct + (pet.mpPct || 0)) / 100));
    const crit = Math.round((base.crit + critAdd + sa.crit * 0.25 + critGear + pet.crit) * 10) / 10;
    const def = Math.round((base.def + defAdd + sa.def * 1.5 + defGear + pet.def) * (1 + defPct / 100));
    const spd = Math.min(2.5, base.spd + spdAdd + sa.spd * 0.004 + (spdPct + pet.spdPct) / 100);
    const critDmg = base.critDmg + (node.stage >= 2 ? 0.15 : 0) + ((specialStage(node) || 0) >= 1 ? (specialStage(node) || 0) * 0.06 : 0) + (petDef && petDef.tier === 'myth' ? 0.15 : petDef && petDef.tier === 'legend' ? 0.08 : 0);
    const atkSpeed = 1 + Math.max(0, spd - base.spd) * 1.0 + (node.stage >= 1 ? 0.06 * node.stage : 0);
    const H = { node: node, petDef: petDef, atk: atk, hpMax: hpMax, mpMax: mpMax, crit: crit, def: def, spd: spd, critDmg: critDmg, atkSpeed: atkSpeed, moveSpeed: 226 * spd, caracal: hasCaracal, doge: hasDoge, dmgMult: adminDmgMult, hpMult: adminHpMult };
    if (acc.hp == null) acc.hp = hpMax;
    if (acc.mp == null) acc.mp = mpMax;
    acc.hp = clamp(acc.hp, 0, hpMax); acc.mp = clamp(acc.mp, 0, mpMax);
    G.H = H;
    return H;
  }
  function recalc() { computeHero(); }

  /* --------------------------------------------------------- advancement */
  function nextAdvInfo() {
    const acc = G.acc; const node = JOBS[acc.nodeId];
    if (!node || !node.next || node.next.length === 0) return null;
    let need;
    if (node.advLevel !== undefined) need = node.advLevel;
    else need = CFG.ADV_LEVELS[node.stage] !== undefined ? CFG.ADV_LEVELS[node.stage] : 60;
    return { need: need, options: node.next.map(function (id) { return JOBS[id]; }), can: acc.level >= need, stage: node.stage + 1, jechon: node.jechon !== undefined, special: node.special || null };
  }

  /* ------------------------------------------------------------ toasts */
  function toast(msg, cls, ms) {
    const wrap = $('toastWrap'); if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || ''); el.innerHTML = msg; wrap.appendChild(el);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380); }, ms || 2200);
  }

  /* ============================================================= AUDIO */
  let audioUnlocked = false;
  function unlockAudio() {
    const first = !audioUnlocked; audioUnlocked = true;
    try { SFX.unlock(); } catch (e) { /* ignore */ }
    if (!first) return;
    applyAudioSettings();
    if (G.acc) SFX.setEnabled(G.acc.sound !== false);
    SFX.bgmStart();
  }
  window.addEventListener('pointerdown', unlockAudio, { once: false });
  window.addEventListener('touchstart', unlockAudio, { once: false, passive: true });
  window.addEventListener('click', unlockAudio, { once: false });
  window.addEventListener('keydown', unlockAudio, { once: false });

  /* ============================================================ SCREENS */
  function showScreen(name) {
    ['screenTitle', 'screenLogin', 'screenCreate', 'screenServer'].forEach(function (id) { if ($(id)) $(id).classList.add('hidden'); });
    const map = { title: 'screenTitle', login: 'screenLogin', create: 'screenCreate', server: 'screenServer' };
    if (map[name]) $(map[name]).classList.remove('hidden');
    document.body.dataset.screen = name;
    G.screen = name;
    if (name !== 'game' && G.chat.open) closeChat();
    $('hud').classList.toggle('hidden', name !== 'game');
    if (name === 'title') { renderTitle(); Online.stop(); }
    if (name === 'create') { Online.stop(); renderCreate(); }
    if (name === 'login') { Online.stop(); $('loginError').textContent = ''; fillRecentLogin(); }
    if (name === 'server') { renderServerScreen(); ServerConfig.refresh(); }
  }

  /* ============================================== v8.7: 최근 로그인 원탭 (기기 로컬 전용)
     이 기기의 localStorage에 '마지막으로 로그인에 성공한 계정' 하나만 기억한다.
     · 학번 · 이름만 저장하고 비밀번호는 저장하지 않는다.
     · Firebase /accounts 로 동기화하지 않으므로 다른 기기·다른 사람에게 노출되지 않는다.
     · 시드/특수 계정(10327·10517)은 실제 로그인 전에는 저장되지 않고, 로그인 화면에도
       직업·관리자 여부 같은 특별 계정 힌트를 표시하지 않는다 (v5 규칙 유지). */
  function recentLoginGet() {
    try {
      const raw = localStorage.getItem(CFG.RECENT_LOGIN_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || !d.id || !d.name) return null;
      return { id: String(d.id), name: String(d.name), at: Number(d.at) || 0 };
    } catch (e) { return null; }
  }
  function recentLoginRemember(acc) {
    if (!acc || !acc.id || !acc.name) return;
    try {
      localStorage.setItem(CFG.RECENT_LOGIN_KEY, JSON.stringify({ id: String(acc.id), name: String(acc.name), at: Date.now() }));
    } catch (e) { /* storage unavailable */ }
  }
  function recentLoginForget() {
    try { localStorage.removeItem(CFG.RECENT_LOGIN_KEY); } catch (e) { /* ignore */ }
  }
  function fillRecentLogin() {
    const box = $('recentLogin'); if (!box) return;
    const r = recentLoginGet();
    if (!r) {
      box.classList.add('hidden');
      setTimeout(function () { try { $('inpLoginId').focus(); } catch (e) { } }, 60);
      return;
    }
    $('rlName').textContent = r.name; $('rlId').textContent = r.id;
    box.classList.remove('hidden');
    $('inpLoginId').value = r.id; $('inpLoginName').value = r.name; $('inpLoginPw').value = '';
    setTimeout(function () { try { $('inpLoginPw').focus(); } catch (e) { } }, 60);
  }

  function renderTitle() {
    /* v5: 저장된 계정 목록/최근 계정 UI 제거 — 특별 계정이 타이틀에 드러나지 않는다. */
  }

  /* ============================================================ TUTORIAL (v5) */
  const TUT_STEPS = [
    { id: 'move', title: '이동하기', desc: '왼쪽 아래 조이스틱을 드래그하거나 WASD/방향키로 이리저리 움직여 보세요!' },
    { id: 'hit', title: '허수아비 공격하기', desc: '가운데 허수아비에게 다가가 Space/공격 버튼으로 3번 때려 보세요!' },
    { id: 'skill', title: '스킬 사용하기', desc: 'Q 또는 W 스킬 버튼(또는 키보드 Q/W)을 눌러 스킬을 발동해 보세요!' },
    { id: 'ui', title: '가방/상점 확인하기', desc: '가방(B)을 열어 보거나, 수련광장의 상점 NPC와 대화해 상점을 열어 보세요!' },
    { id: 'portal', title: '사냥터 포탈 입장하기', desc: '북쪽 초록 포탈(안개 들판)로 걸어 들어가 사냥터로 이동해 보세요!' },
  ];
  function tutorialActive() { return !!(G.acc && G.acc.tutorial && G.acc.tutorial.active); }
  function tutorialStepDef() { const t = G.acc && G.acc.tutorial; if (!t || !t.active) return null; return TUT_STEPS[Math.min(TUT_STEPS.length - 1, t.step || 0)]; }
  function tutorialPartial() {
    const t = G.acc && G.acc.tutorial; if (!t) return 0;
    const id = TUT_STEPS[Math.min(TUT_STEPS.length - 1, t.step || 0)].id;
    if (id === 'move') return clamp((t.moved || 0) / 140, 0, 1);
    if (id === 'hit') return clamp((t.hits || 0) / 3, 0, 1);
    return 0;
  }
  function syncTutorial() {
    const box = $('tutorialBox'); if (!box) return;
    const active = tutorialActive();
    box.classList.toggle('hidden', !active || !!G.layoutEditing);
    if (!active) return;
    const t = G.acc.tutorial; const def = tutorialStepDef(); const idx = Math.min(TUT_STEPS.length - 1, t.step || 0);
    const pct = Math.round(((idx + tutorialPartial()) / TUT_STEPS.length) * 100);
    const key = idx + '|' + pct;
    if (G.tutCache !== key) {
      G.tutCache = key;
      setText($('tutStepNum'), (idx + 1) + ' / ' + TUT_STEPS.length);
      setText($('tutTitle'), def.title);
      setText($('tutDesc'), def.desc);
      setWidth($('tutFill'), pct);
    }
  }
  function advanceTutorial() {
    const t = G.acc && G.acc.tutorial; if (!t || !t.active) return;
    const doneIdx = Math.min(TUT_STEPS.length - 1, t.step || 0);
    t.step = (t.step || 0) + 1;
    G.tutCache = '';
    if (t.step >= TUT_STEPS.length) { finishTutorial(false); return; }
    SFX.buy();
    toast('🎓 튜토리얼 (' + (doneIdx + 1) + '/' + TUT_STEPS.length + ') <b>' + TUT_STEPS[doneIdx].title + '</b> 완료! 다음: ' + TUT_STEPS[t.step].title, 'gold', 2300);
    syncTutorial(); saveAcc();
  }
  function finishTutorial(skipped) {
    const acc = G.acc; if (!acc || !acc.tutorial) return;
    acc.tutorial.active = false; acc.tutorial.step = TUT_STEPS.length; acc.tutorial.done = !skipped; acc.tutorial.skipped = !!skipped;
    G.tutCache = ''; syncTutorial();
    if (!skipped) {
      acc.gold += 5000; acc.inv.potions.hp1 = (acc.inv.potions.hp1 || 0) + 5;
      let need = 0;
      for (let l = acc.level; l < 5; l++) need += Math.max(0, expNeed(l) - (l === acc.level ? acc.exp : 0));
      if (need > 0) addExp(need);
      if (G.player) { const p = G.player; addEffect({ kind: 'levelup', x: p.x, y: p.y + 10, color: '#ffe066', dur: 1.2 }); burst(p.x, p.y - 50, '#ffe066', 30, 360, 9, true); }
      SFX.levelup(); flash(0.45);
      toast('🎓 <b>튜토리얼 완료!</b> Lv.5 달성 보상 +5,000 G · 초롱 HP 물약 ×5', 'gold', 3600);
    } else {
      toast('🎓 튜토리얼을 건너뛰었습니다 — 언제든 자유롭게 모험하세요!', 'good', 2200);
    }
    saveAcc(); syncSkillsHud();
  }
  function tutorialEvent(type, amount) {
    const t = G.acc && G.acc.tutorial; if (!t || !t.active) return;
    const def = TUT_STEPS[Math.min(TUT_STEPS.length - 1, t.step || 0)];
    if (type === 'hit' && def.id === 'hit') { t.hits = (t.hits || 0) + (amount || 1); if (t.hits >= 3) advanceTutorial(); }
    else if (type === 'skill' && def.id === 'skill') advanceTutorial();
    else if (type === 'ui' && def.id === 'ui') advanceTutorial();
    else if (type === 'portal' && def.id === 'portal') { t.step = TUT_STEPS.length - 1; advanceTutorial(); }
    else if (type === 'move' && def.id === 'move') { t.moved = (t.moved || 0) + (amount || 0); if (t.moved >= 140) advanceTutorial(); }
  }

  /* -------------------------------------------------------- create screen */
  function renderCreate() {
    const list = $('jobList'); list.innerHTML = ''; G.jobCards = [];
    JOB_LIST.forEach(function (jid) {
      const j = JOBS[jid];
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'job-card' + (jid === G.selJob ? ' sel' : ''); card.dataset.job = jid;
      card.innerHTML = '<canvas width="180" height="156"></canvas><div class="jc-name">' + j.name + '</div><div class="jc-role">' + j.role + '</div>';
      card.addEventListener('click', function () { G.selJob = jid; SFX.click(); renderCreate(); });
      list.appendChild(card); G.jobCards.push({ id: jid, cv: card.querySelector('canvas') });
    });
    updateJobDetail();
  }
  function updateJobDetail() {
    const j = JOBS[G.selJob];
    $('jobSelName').textContent = j.name; $('jobSelTag').textContent = j.role + ' · ' + j.tagline; $('jobSelDesc').textContent = j.desc;
    const b = j.base;
    const cells = [['공격력', fmtNum(b.atk)], ['최대 HP', fmtNum(b.hp)], ['최대 MP', fmtNum(b.mp)], ['치명타', b.crit + '%'], ['방어력', b.def], ['이동속도', b.spd.toFixed(2) + 'x']];
    $('jobSelStats').innerHTML = cells.map(function (c) { return '<div class="stat-cell"><span class="sc-k">' + c[0] + '</span><span class="sc-v">' + c[1] + '</span></div>'; }).join('');
    $('jobSelSkills').innerHTML = j.skills.map(function (s, i) {
      return '<div class="skill-row"><div class="sr-top"><span class="sr-name"><span class="sr-key">' + ['Q', 'W'][i] + '</span>' + esc(s.name) + '</span><span class="sr-meta">MP ' + s.mp + ' · ' + s.cd + '초</span></div><div class="sr-desc">' + esc(s.desc) + '</div></div>';
    }).join('') + '<div class="skill-row" style="opacity:.75"><div class="sr-top"><span class="sr-name"><span class="sr-key" style="background:#d88a1c">전직</span>Lv.20부터 전직 · 최고 Lv.300!</span></div><div class="sr-desc">Lv.20·40·60에 전직하며 외형과 스킬이 크게 각성합니다.</div></div>';
  }
  function refreshIdCheck() {
    const id = $('inpStudentId').value.trim(), nm = $('inpName').value.trim();
    if (!(G.idChecked.ok && G.idChecked.id === id && G.idChecked.name === nm)) {
      $('idCheckMsg').textContent = ''; $('idCheckMsg').className = 'check-msg';
      $('btnCheckId').classList.remove('ok');
    }
  }
  function applyDupResult(id, nm, res) {
    G.idChecked = { id: id, name: nm, ok: res.ok };
    $('idCheckMsg').textContent = res.msg + (res.ok ? ' (중복 확인 완료' + (onlineConnected() ? ' · Firebase 실시간 확인' : '') + ')' : '');
    $('idCheckMsg').className = 'check-msg ' + (res.ok ? 'good' : 'bad');
    $('btnCheckId').classList.toggle('ok', res.ok);
    if (res.ok) SFX.buy(); else SFX.deny();
  }
  function checkDuplicate() {
    const id = $('inpStudentId').value.trim(), nm = $('inpName').value.trim();
    const e1 = AccountStore.getIdError(id); if (e1) { $('idCheckMsg').textContent = e1; $('idCheckMsg').className = 'check-msg bad'; SFX.deny(); return; }
    const e2 = AccountStore.getNameError(nm); if (e2) { $('idCheckMsg').textContent = e2; $('idCheckMsg').className = 'check-msg bad'; SFX.deny(); return; }
    const btn = $('btnCheckId');
    if (!onlineConnected()) { applyDupResult(id, nm, AccountStore.checkDuplicate(id, nm)); return; }
    // v6: Firebase /accounts 전체 사용자와 실시간 대조 (학번 · 이름 중복)
    btn.disabled = true; $('idCheckMsg').textContent = '⏳ Firebase에서 학번 · 이름을 확인하는 중…'; $('idCheckMsg').className = 'check-msg';
    AccountStore.checkDuplicateRemote(id, nm).then(function (res) {
      btn.disabled = false;
      if ($('inpStudentId').value.trim() !== id || $('inpName').value.trim() !== nm) { $('idCheckMsg').textContent = ''; return; }
      applyDupResult(id, nm, res);
    }).catch(function () { btn.disabled = false; applyDupResult(id, nm, AccountStore.checkDuplicate(id, nm)); });
  }
  function createAccount() {
    const id = $('inpStudentId').value.trim(), nm = $('inpName').value.trim(), pw = $('inpPw').value;
    const e1 = AccountStore.getIdError(id); if (e1) { toast(e1, 'bad'); return; }
    const e2 = AccountStore.getNameError(nm); if (e2) { toast(e2, 'bad'); return; }
    const e3 = AccountStore.getPwError(pw); if (e3) { toast(e3, 'bad'); return; }
    if (!(G.idChecked.ok && G.idChecked.id === id && G.idChecked.name === nm)) {
      toast('먼저 <b>중복 확인</b>을 눌러 학번·이름을 확인해 주세요!', 'bad', 2000); SFX.deny(); return;
    }
    const save = newAccount(nm, G.selJob, id);
    save.sound = G.acc ? G.acc.sound !== false : true;
    const account = AccountStore.create(id, nm, pw, save);
    loginSuccess(account);
    SFX.levelup();
    toast('🎉 계정이 생성되었습니다! 학번 <b>' + esc(id) + '</b> · ' + esc(nm), 'gold', 2400);
    G.selServer = 1;
    showScreen('server');
  }
  function submitLogin() {
    const id = $('inpLoginId').value.trim(), nm = $('inpLoginName').value.trim(), pw = $('inpLoginPw').value;
    const err = $('loginError');
    if (!id || !nm || !pw) { err.textContent = '학번 · 이름 · 비밀번호를 모두 입력해 주세요. 다시 시도해 주세요.'; err.classList.add('show'); SFX.deny(); return; }
    AccountStore.verifyRemote(id, nm, pw).then(function (res) {
      if (!res.ok) { err.textContent = '✕ ' + res.msg; err.classList.add('show'); SFX.deny(); $('loginBox').classList.remove('shake'); void $('loginBox').offsetWidth; $('loginBox').classList.add('shake'); return; }
      err.classList.remove('show');
      loginSuccess(res.account);
      SFX.portal();
      toast('👋 <b>' + esc(G.acc.name) + '</b>님, 다시 오신 것을 환영합니다! (Lv.' + G.acc.level + ' ' + JOBS[G.acc.nodeId].name + ')', 'gold', 2400);
      showScreen('server');
    });
  }

  /* -------------------------------------------------------- server select */
  /* v6: 진짜 온라인 멀티플레이 — Firebase RTDB /presence/{serverId}/{clientId}.json
     · 접속 중인 서버의 실시간 접속자 수(45초 이상 오래된 기록 제외)를 표시
     · 내 위치 · 직업 · 펫 · 스킬 · 채팅을 350ms마다 동기화하고
       같은 서버 · 같은 지역의 다른 실제 플레이어를 부드럽게 보간해 렌더링
     · 서버 변경 · 페이지 이탈 시 내 presence 기록 삭제 (keepalive) */
  const Online = (function () {
    const clientId = 'c' + Math.random().toString(36).slice(2, 10);
    const counts = {};
    const remoteMap = new Map();
    let tracking = 0;
    let putTimer = null, pollTimer = null, countTimer = null;
    let inflightPut = false, inflightPoll = false;
    function staleMs() { return CFG.PRESENCE_STALE_MS || 45000; }
    function syncMs() { return CFG.PRESENCE_SYNC_MS || 350; }
    function pUrl(serverId) { return fbUrl('/presence/' + serverId + '.json'); }
    function meUrl(serverId) { return fbUrl('/presence/' + serverId + '/' + clientId + '.json'); }
    function isActive(p, now) { return !!p && typeof p === 'object' && (now - (p.t || p.ts || 0)) < staleMs(); }

    function buildState() {
      const acc = G.acc, p = G.player;
      if (!acc || !p || !tracking || !G.zoneKind) return null;
      const node = JOBS[acc.nodeId] || JOBS[acc.jobId] || JOBS.sword;
      const now = Date.now();
      return {
        t: now, ts: now, clientId: clientId,
        name: acc.name, lv: acc.level, level: acc.level,
        studentId: String(acc.studentId || G.accountId || ''), accId: String(G.accountId || acc.studentId || ''),
        jobId: acc.nodeId || acc.jobId || 'sword', stage: node.stage || 0,
        petId: acc.pet || null,
        specialAcc: (acc.equipped && acc.equipped.special) || null,
        server: tracking, zone: G.zoneKind,
        x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
        dir: p.dir >= 0 ? 1 : -1, facing: Math.round((p.facing || 0) * 100) / 100,
        moving: !!p.moving,
        attacking: !!(G.lastAttackT && (now - G.lastAttackT) < 320),
        lastSkill: (G.lastSkill && (now - G.lastSkill.t) < 1400) ? { k: G.lastSkill.k, n: G.lastSkill.n, t: G.lastSkill.t } : null,
        bubble: (G.chat && G.chat.bubble && (now - G.chat.bubble.t) < 4500) ? { text: G.chat.bubble.text, t: G.chat.bubble.t } : null,
        pvp: acc.pvp ? acc.pvp.rating : 1000,
      };
    }
    function putNow() {
      if (!onlineConnected() || !tracking || G.screen !== 'game' || inflightPut) return;
      const st = buildState(); if (!st) return;
      inflightPut = true;
      fbPut('/presence/' + tracking + '/' + clientId + '.json', st).then(function () { inflightPut = false; });
    }
    function ingest(list, now) {
      const seen = {};
      list.forEach(function (it) {
        const key = it.key, p = it.p;
        if (key === clientId) return;
        seen[key] = 1;
        let r = remoteMap.get(key);
        if (!r) {
          r = { key: key, rx: Number(p.x) || 0, ry: Number(p.y) || 0, attackT: 0, skillT: 0, bubbleT: 0, bubble: null, skill: null, _skillT: 0, _bubbleT: 0, _wasAttacking: false };
          remoteMap.set(key, r);
        }
        r.x = Number(p.x) || 0; r.y = Number(p.y) || 0;
        r.dir = p.dir < 0 ? -1 : 1; r.facing = Number(p.facing) || 0;
        r.zone = p.zone || 'safe'; r.name = String(p.name || '모험가').slice(0, 12);
        r.lv = Number(p.lv || p.level) || 1; r.level = r.lv;
        r.jobId = p.jobId || 'sword'; r.stage = p.stage || 0;
        r.petId = p.petId || null; r.specialAcc = p.specialAcc || null;
        r.moving = !!p.moving;
        if (p.attacking && !r._wasAttacking) r.attackT = 0.26;
        r._wasAttacking = !!p.attacking;
        if (p.lastSkill && p.lastSkill.t && p.lastSkill.t !== r._skillT) {
          r._skillT = p.lastSkill.t; r.skill = p.lastSkill.n || '스킬';
          r.skillT = Math.max(0, 1.5 - (now - p.lastSkill.t) / 1000);
        }
        if (p.bubble && p.bubble.text && p.bubble.t !== r._bubbleT) { r._bubbleT = p.bubble.t; r.bubble = String(p.bubble.text).slice(0, 60); }
        r.bubbleT = (p.bubble && p.bubble.text) ? Math.max(0, 4.5 - (now - p.bubble.t) / 1000) : 0;
        r.seenAt = now; r.ts = p.t || p.ts || now;
      });
      remoteMap.forEach(function (r, key) { if (!seen[key]) remoteMap.delete(key); });
    }
    function fetchCount(serverId, forRender) {
      if (!onlineConnected()) return Promise.resolve(0);
      try {
        return fetch(pUrl(serverId), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
          const now = Date.now(); const list = [];
          if (data && typeof data === 'object') Object.keys(data).forEach(function (k) { const p = data[k]; if (isActive(p, now)) list.push({ key: k, p: p }); });
          if (data === null || (data && typeof data === 'object')) counts[serverId] = list.length;
          if (forRender && serverId === tracking) ingest(list, now);
          return list.length;
        }).catch(function () { return counts[serverId] || 0; });
      } catch (e) { return Promise.resolve(0); }
    }
    function start(serverId) {
      serverId = +serverId || 1;
      if (!onlineConnected()) { tracking = serverId; return; }
      if (tracking && tracking !== serverId) remove(tracking);
      tracking = serverId; remoteMap.clear();
      if (putTimer) clearInterval(putTimer); if (pollTimer) clearInterval(pollTimer);
      putNow();
      fetchCount(tracking, true).then(applyOnlineUI);
      putTimer = setInterval(putNow, syncMs());
      pollTimer = setInterval(function () {
        if (!tracking || inflightPoll) return;
        inflightPoll = true;
        fetchCount(tracking, true).then(function () { inflightPoll = false; applyOnlineUI(); });
      }, syncMs());
    }
    function remove(serverId) {
      if (!onlineConnected()) return;
      const sid = serverId || tracking; if (!sid) return;
      try { fetch(meUrl(sid), { method: 'DELETE', keepalive: true }).catch(function () { }); } catch (e) { /* ignore */ }
    }
    function stop() {
      if (putTimer) clearInterval(putTimer); putTimer = null;
      if (pollTimer) clearInterval(pollTimer); pollTimer = null;
      if (tracking) remove(tracking);
      tracking = 0; remoteMap.clear();
    }
    function refresh() {
      if (!onlineConnected()) { applyOnlineUI(); return Promise.resolve(); }
      return Promise.all(SERVERS.map(function (s) { return fetchCount(s.id, false); })).then(applyOnlineUI);
    }
    function init() {
      if (countTimer) return;
      // 서버 선택 화면 · 서버 변경 모달이 열려 있으면 3초마다 3개 서버의 실시간 접속자 갱신
      countTimer = setInterval(function () {
        if (G.screen === 'server' || G.modalOpen === 'modalServer') { refresh(); ServerConfig.refresh(); }
      }, 3000);
    }
    /* 매 프레임: 원격 플레이어 위치 보간 + 스킬/공격/말풍선 타이머 감소 */
    function tick(dt) {
      if (!remoteMap.size) return;
      const k = 1 - Math.exp(-Math.max(0, dt) * 14);
      const now = Date.now();
      remoteMap.forEach(function (r, key) {
        r.rx += (r.x - r.rx) * k; r.ry += (r.y - r.ry) * k;
        if (r.attackT > 0) r.attackT = Math.max(0, r.attackT - dt);
        if (r.skillT > 0) r.skillT = Math.max(0, r.skillT - dt);
        if (r.bubbleT > 0) r.bubbleT = Math.max(0, r.bubbleT - dt);
        if (now - r.seenAt > staleMs()) remoteMap.delete(key);
      });
    }
    /* 렌더러에 넘길 같은 지역 원격 플레이어 목록 */
    function adventurers() {
      const out = [];
      const now = Date.now();
      remoteMap.forEach(function (r) {
        if (r.zone !== G.zoneKind || now - r.seenAt > staleMs()) return;
        const node = JOBS[r.jobId] || JOBS.sword;
        out.push({
          key: r.key, job: r.jobId, x: r.rx, y: r.ry, dir: r.dir || 1, moving: !!r.moving,
          name: r.name, lv: r.lv, color: node.color,
          pet: r.petId || null,
          caracal: r.specialAcc === 'caracalAcc', doge: r.specialAcc === 'dogeAcc',
          attack: r.attackT > 0 ? Math.max(0, Math.min(1, 1 - r.attackT / 0.26)) : 0,
          skill: (r.skill && r.skillT > 0) ? r.skill : null, skillT: r.skillT || 0,
          bubble: (r.bubble && r.bubbleT > 0) ? r.bubble : null, bubbleT: r.bubbleT || 0,
        });
      });
      return out;
    }
    function snapshot() {
      const out = []; const now = Date.now();
      remoteMap.forEach(function (r) {
        out.push({ key: r.key, name: r.name, lv: r.lv, jobId: r.jobId, zone: r.zone, x: Math.round(r.x), y: Math.round(r.y), rx: Math.round(r.rx), ry: Math.round(r.ry), moving: !!r.moving, petId: r.petId || null, specialAcc: r.specialAcc || null, attack: r.attackT > 0, skill: (r.skill && r.skillT > 0) ? r.skill : null, bubble: (r.bubble && r.bubbleT > 0) ? r.bubble : null, msSinceSeen: now - r.seenAt });
      });
      return out;
    }
    return {
      counts: counts, start: start, stop: stop, remove: remove, refresh: refresh, init: init, tick: tick,
      adventurers: adventurers, snapshot: snapshot, fetchCount: fetchCount, putNow: putNow, base: fbBase,
      get tracking() { return tracking; }, clientId: clientId,
    };
  })();
  function applyOnlineUI() {
    const conn = onlineConnected();
    ['serverConn', 'serverModalConn'].forEach(function (id) {
      const el = $(id); if (!el) return;
      const sid = (id === 'serverModalConn') ? G.serverId : G.selServer;
      el.textContent = onlineStatusText(conn ? (Online.counts[sid] || 0) : 0);
      el.classList.toggle('on', conn);
    });
    ['serverCards', 'serverModalCards'].forEach(function (id) {
      const wrap = $(id); if (!wrap) return;
      Array.prototype.forEach.call(wrap.querySelectorAll('.server-card'), function (card) {
        const sid = +card.dataset.sid; const box = card.querySelector('.sc-online'); if (!box) return;
        if (!ServerConfig.isOpen(sid)) return; // 닫힌 서버는 점검 중 UI 유지
        box.classList.toggle('db-on', conn);
        box.innerHTML = '<i></i>' + (conn ? ('실시간 접속자: ' + fmtNum(Online.counts[sid] || 0) + '명') : '실시간 접속자: DB 미연결 (로컬 플레이)');
      });
    });
    const ho = $('hudOnline');
    if (ho) setText(ho, conn ? ('👥 ' + fmtNum(Online.counts[G.serverId] || 0) + '명') : '👥 로컬');
  }

  /* ===================================================== v7: 서버 열기 / 닫기
     Firebase /serverConfig/{serverId}.json = { open: boolean, notice: string } */
  const ServerConfig = (function () {
    function norm(data) {
      const out = {};
      SERVERS.forEach(function (s) {
        const raw = data && data[s.id] ? data[s.id] : null;
        out[s.id] = { open: !(raw && raw.open === false), notice: raw && raw.notice ? String(raw.notice).slice(0, 120) : '' };
      });
      return out;
    }
    function ensureLocal() {
      if (!G.serverConfig || !G.serverConfig[1]) G.serverConfig = norm(null);
      return G.serverConfig;
    }
    function isOpen(sid) { ensureLocal(); const c = G.serverConfig[sid]; return !c || c.open !== false; }
    function noticeOf(sid) { ensureLocal(); const c = G.serverConfig[sid]; return c && c.notice ? c.notice : ''; }
    function refresh() {
      if (!onlineConnected()) { ensureLocal(); return Promise.resolve(ensureLocal()); }
      if (G.serverConfigBusy) return Promise.resolve(ensureLocal());
      // v7: 방금 로컬에서 서버 설정을 변경한 직후에는 폴링 응답이 최신 입력을 덮어쓰지 않도록 잠시 유지
      if (G.modalOpen === 'modalAdmin' && Date.now() < (G.serverConfigDirtyUntil || 0)) return Promise.resolve(ensureLocal());
      G.serverConfigBusy = true;
      return fbGet('/serverConfig.json').then(function (data) {
        G.serverConfigBusy = false; G.serverConfigAt = Date.now(); G.serverConfig = norm(data);
        applyOnlineUI();
        if (G.screen === 'server') renderServerScreen();
        if (G.modalOpen === 'modalServer') renderServerModal();
        if (G.modalOpen === 'modalAdmin') renderAdminServers();
        checkCurrentServerOpen();
        return G.serverConfig;
      });
    }
    function setServer(sid, open, notice) {
      ensureLocal();
      G.serverConfig[sid] = { open: !!open, notice: String(notice || '').slice(0, 120) };
      G.serverConfigAt = Date.now(); G.serverConfigDirtyUntil = Date.now() + 1800;
      return fbPut('/serverConfig/' + sid + '.json', { open: !!open, notice: G.serverConfig[sid].notice, updatedAt: Date.now(), updatedBy: G.acc ? G.acc.name : '' });
    }
    function checkCurrentServerOpen() {
      if (G.screen !== 'game' || !G.acc || !G.serverId) return;
      if (isOpen(G.serverId)) { G.serverCloseNoticed = false; return; }
      const sv = SERVER_BY_ID[G.serverId];
      if (isSpecialAccount(G.acc)) {
        if (!G.serverCloseNoticed) {
          G.serverCloseNoticed = true;
          toast('🔧 <b>' + sv.title + ' ' + sv.name + '</b>이(가) 닫혔지만 관리자 권한으로 접속을 유지합니다.', 'gold', 2800);
        }
        return;
      }
      // 일반 플레이어: 알림 후 서버 선택 화면으로 복귀
      if (G.serverCloseNoticed) return;
      G.serverCloseNoticed = true;
      Online.stop(); closeAllModals(); closeDialogue(); G.dead = false;
      showScreen('server');
      SFX.deny();
      const notice = noticeOf(G.serverId);
      toast('🚧 <b>' + sv.title + ' ' + sv.name + '</b>이(가) <b>점검 중 (닫힘)</b> 상태가 되었습니다.' + (notice ? '<br><span style="opacity:.88">' + esc(notice) + '</span>' : '') + '<br>서버 선택 화면으로 이동했습니다.', 'bad', 4600);
    }
    return { norm: norm, ensureLocal: ensureLocal, isOpen: isOpen, noticeOf: noticeOf, refresh: refresh, setServer: setServer, checkCurrentServerOpen: checkCurrentServerOpen };
  })();

  /* ===================================================== v7: 실시간 지원/선물
     Firebase /gifts/{대상학번}/{giftId}.json → 대상 클라이언트가 폴링 후 즉시 적용·삭제 */
  const GiftService = (function () {
    function myUrl() { return fbUrl('/gifts/' + encodeURIComponent(String(G.accountId || '')) + '.json'); }
    function send(targetId, gift) {
      if (!onlineConnected() || !G.acc) return Promise.resolve(false);
      const tid = String(targetId || '').trim(); if (!tid) return Promise.resolve(false);
      const gid = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const body = Object.assign({ id: gid, targetId: tid, from: String(G.accountId || ''), fromName: G.acc.name || '', at: Date.now() }, gift);
      return fbPut('/gifts/' + encodeURIComponent(tid) + '/' + gid + '.json', body).then(function () { return true; });
    }
    function showBanner(html, color) {
      const el = $('giftBanner'), tx = $('giftBannerText'); if (!el || !tx) return;
      tx.innerHTML = html; el.style.setProperty('--gbc', color || '#ffd24a');
      el.classList.remove('hidden', 'go'); void el.offsetWidth; el.classList.add('go');
      document.body.classList.add('gift-on');
      clearTimeout(G.giftBannerTimer);
      G.giftBannerTimer = setTimeout(function () { el.classList.remove('go'); document.body.classList.remove('gift-on'); setTimeout(function () { el.classList.add('hidden'); }, 420); }, 3800);
    }
    function applyOne(gift) {
      const acc = G.acc; if (!acc || !gift || typeof gift !== 'object') return;
      const kind = gift.kind || gift.type;
      const fromTxt = gift.fromName ? esc(gift.fromName) + ' 님' : '관리자';
      if (kind === 'exp') {
        const pct = Math.max(10, Math.min(1000, Math.round(Number(gift.percent) || 100)));
        const mins = Math.max(1, Math.min(180, Math.round(Number(gift.minutes) || 10)));
        const cur = acc.expBuff || (acc.expBuff = { v: 0, until: 0 });
        acc.expBuff = { v: Math.max(Number(cur.v) || 0, pct / 100), until: Math.max(Number(cur.until) || 0, Date.now() + mins * 60000) };
        G.giftsApplied.push({ kind: kind, percent: pct, minutes: mins, from: gift.fromName || '', at: Date.now() });
        showBanner('⚡ <b>경험치 +' + pct + '% 버프</b> ' + mins + '분 지급! <span class="gb-from">— ' + fromTxt + '</span>', '#ffd24a');
        toast('🎁 <b>' + fromTxt + '</b>의 지원! ⚡ 경험치 +' + pct + '% (' + mins + '분)', 'lvl', 3600);
        SFX.gift();
        if (G.player && G.zone) { burst(G.player.x, G.player.y - 40, '#ffe066', 34, 340, 9, true); addEffect({ kind: 'levelup', x: G.player.x, y: G.player.y + 10, color: '#ffe066', dur: 1.2 }); flash(0.3); }
      } else if (kind === 'gold') {
        const amt = Math.max(1, Math.min(999999999, Math.round(Number(gift.amount) || 100000)));
        acc.gold = (Number(acc.gold) || 0) + amt;
        G.giftsApplied.push({ kind: kind, amount: amt, from: gift.fromName || '', at: Date.now() });
        showBanner('🪙 <b>골드 +' + fmtNum(amt) + ' G</b> 지원 도착! <span class="gb-from">— ' + fromTxt + '</span>', '#ffcf3f');
        toast('🎁 <b>' + fromTxt + '</b>의 지원! 🪙 골드 +' + fmtNum(amt) + ' G', 'gold', 3400);
        SFX.gift(); SFX.coin();
        if (G.player) { burst(G.player.x, G.player.y - 30, '#ffd24a', 30, 320, 8, true); popup(G.player.x, G.player.y - 130, '+' + fmtNum(amt) + ' G', '#ffd24a', 30, false, null); }
      } else if (kind === 'pet') {
        const pdef = PET_BY_ID[gift.petId]; if (!pdef) return;
        acc.inv.pets[pdef.id] = (acc.inv.pets[pdef.id] || 0) + 1;
        let eq = false; if (!acc.pet) { acc.pet = pdef.id; eq = true; if (G.player) G.pet.def = pdef; }
        computeHero();
        G.giftsApplied.push({ kind: kind, petId: pdef.id, petName: pdef.name, from: gift.fromName || '', at: Date.now() });
        const tc = PET_TIERS[pdef.tier].color;
        showBanner('🐾 <b>' + pdef.name + '</b> (' + PET_TIERS[pdef.tier].name + ') 증정! ' + (eq ? '자동 장착!' : '보유 펫에 추가!') + ' <span class="gb-from">— ' + fromTxt + '</span>', tc);
        toast('🎁 <b>' + fromTxt + '</b>의 선물! 🐾 <b>' + pdef.name + '</b> (' + PET_TIERS[pdef.tier].name + ' 등급)', 'gold', 3400);
        SFX.gift();
        if (G.player) { burst(G.player.x, G.player.y - 40, tc, 38, 360, 9, true); addEffect({ kind: 'spark', x: G.player.x, y: G.player.y - 50, color: tc, radius: 80, dur: 0.4, seed: Math.random() * 6 }); }
        if (G.modalOpen === 'modalPet') renderPetModal();
      } else if (kind === 'acc') {
        const a = ACC_BY_ID[gift.accId]; if (!a) return;
        let added = false; if (!acc.inv.accessories.includes(a.id)) { acc.inv.accessories.push(a.id); added = true; }
        let eq = false; if (!acc.equipped[a.slot]) { acc.equipped[a.slot] = a.id; eq = true; }
        computeHero();
        G.giftsApplied.push({ kind: kind, accId: a.id, accName: a.name, from: gift.fromName || '', at: Date.now() });
        showBanner('💍 <b>' + a.name + '</b> 증정! ' + (eq ? '자동 장착!' : '가방에 추가!') + ' <span class="gb-from">— ' + fromTxt + '</span>', a.color);
        toast('🎁 <b>' + fromTxt + '</b>의 선물! 💍 <b>' + a.name + '</b>' + (added ? '' : ' (이미 보유)'), 'gold', 3400);
        SFX.gift();
        if (G.player) { burst(G.player.x, G.player.y - 40, a.color, 38, 360, 9, true); }
        if (G.modalOpen === 'modalBag') renderBag();
        syncSkillsHud();
      } else return;
      saveAcc(); checkAchUnlocks();
      if (G.modalOpen === 'modalChar') renderCharModal();
    }
    function poll() {
      if (!onlineConnected() || !G.accountId || G.giftBusy) return Promise.resolve(0);
      G.giftBusy = true;
      try {
        return fetch(myUrl(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
          G.giftBusy = false;
          if (!data || typeof data !== 'object') return 0;
          let n = 0;
          Object.keys(data).forEach(function (k) {
            const g = data[k];
            try { if (g && typeof g === 'object') { applyOne(g); n++; } } catch (e) { console.error(e); }
            fbDelete('/gifts/' + encodeURIComponent(String(G.accountId)) + '/' + encodeURIComponent(k) + '.json');
          });
          return n;
        }).catch(function () { G.giftBusy = false; return 0; });
      } catch (e) { G.giftBusy = false; return Promise.resolve(0); }
    }
    return { send: send, poll: poll, applyOne: applyOne, showBanner: showBanner };
  })();

  function serverCardHtml(server, selected, currentId) {
    const s = server; const conn = onlineConnected();
    const open = ServerConfig.isOpen(s.id); const notice = ServerConfig.noticeOf(s.id); const isAdmin = isSpecialAccount(G.acc);
    const onlineTxt = conn ? ('실시간 접속자: ' + fmtNum(Online.counts[s.id] || 0) + '명') : '실시간 접속자: DB 미연결 (로컬 플레이)';
    const statusHtml = open
      ? '<div class="sc-online' + (conn ? ' db-on' : '') + '"><i></i>' + onlineTxt + '</div>'
      : '<div class="sc-closed-tag">🚧 점검 중 (닫힘)</div>' + (notice ? '<div class="sc-closed-notice">' + esc(notice) + '</div>' : '') +
        '<div class="sc-online sc-online-off"><i></i>' + (isAdmin ? '🔧 관리자 입장 가능' : '현재 입장 불가') + (conn ? ' · 접속자 ' + fmtNum(Online.counts[s.id] || 0) + '명' : '') + '</div>';
    return '<div class="server-card' + (selected ? ' sel' : '') + (open ? '' : ' closed') + '" data-sid="' + s.id + '" style="--sc:' + s.color + ';--sc2:' + s.accent + '" role="button" tabindex="0">' +
      '<div class="sc-top"><div class="sc-title">' + s.title + '</div><div class="sc-name">' + s.name + '</div></div>' +
      (currentId === s.id ? '<span class="sc-here">현재 서버</span>' : '') +
      '<div class="sc-tag">' + s.tag + '</div><div class="sc-desc">' + s.desc + '</div>' +
      '<div class="sc-buff">' + s.buffText + '</div>' +
      statusHtml +
      '<div class="sc-players">보스: ' + (MONSTERS[s.boss] ? MONSTERS[s.boss].name : '-') + ' · 최종 보스: 구산중 원혼왕</div></div>';
  }
  function renderServerScreen() {
    const acc = G.acc; if (!acc) { showScreen('title'); return; }
    const node = JOBS[acc.nodeId];
    $('serverAccount').innerHTML = '내 캐릭터: <b>Lv.' + acc.level + ' ' + esc(acc.name) + '</b> · <b>' + esc(node.name) + '</b> · 🪙 ' + fmtNum(acc.gold) + ' · 🐾 ' + H0PetName(acc) + ' <span style="margin-left:auto;color:#2f6a3a;font-size:12px">모든 서버 100% 공유</span>';
    if (!G.selServer || !SERVER_BY_ID[G.selServer]) G.selServer = acc.serverId || 1;
    if (!ServerConfig.isOpen(G.selServer) && !isSpecialAccount(acc)) { const alt = SERVERS.find(function (s) { return ServerConfig.isOpen(s.id); }); if (alt) G.selServer = alt.id; }
    $('serverCards').innerHTML = SERVERS.map(function (s) { return serverCardHtml(s, s.id === G.selServer, acc.serverId); }).join('');
    const selOpen = ServerConfig.isOpen(G.selServer); const canEnter = selOpen || isSpecialAccount(acc);
    const enterBtn = $('btnServerEnter'); enterBtn.disabled = !canEnter; enterBtn.textContent = canEnter ? (selOpen ? '이 서버로 접속 →' : '🔧 관리자로 점검 입장 →') : '🚧 점검 중 (닫힘)';
    applyOnlineUI(); Online.refresh();
    Array.prototype.forEach.call($('serverCards').querySelectorAll('.server-card'), function (el) {
      el.addEventListener('click', function () {
        const sid = +el.dataset.sid;
        if (!ServerConfig.isOpen(sid) && !isSpecialAccount(G.acc)) {
          const sv = SERVER_BY_ID[sid]; const notice = ServerConfig.noticeOf(sid);
          SFX.deny(); toast('🚧 <b>' + sv.title + ' ' + sv.name + '</b>은(는) <b>점검 중 (닫힘)</b>입니다.' + (notice ? '<br>' + esc(notice) : ''), 'bad', 2600);
          return;
        }
        G.selServer = sid; SFX.click(); renderServerScreen();
      });
    });
  }
  function H0PetName(acc) { return acc.pet && PET_BY_ID[acc.pet] ? PET_BY_ID[acc.pet].name : '펫 없음'; }

  /* =============================================================== GAME */
  function buildPlayerState() {
    return {
      x: 2200, y: 1600, dir: 1, moving: false, walkT: 0, facing: -Math.PI / 2, lastMoveAngle: -Math.PI / 2,
      attackCd: 0, attackAnim: 0, attackDur: 0.26, comboIdx: -1, comboTimer: 0,
      dashT: 0, dashVx: 0, dashVy: 0, dashCd: 0, invulnT: 0, hurtT: 0,
      shield: 0, shieldUntil: 0, cds: { q: 0, w: 0, e: 0 }, potionCd: 0,
    };
  }
  function enterGame(serverId, mode, fromKind) {
    let acc = G.acc;
    acc.serverId = serverId; G.serverId = serverId; G.serverCloseNoticed = false;
    computeHero();
    G.player = buildPlayerState();
    G.buffs = { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } };
    G.dead = false; G.deadTimer = 0; G.cam = null; G.flash = 0.5; G.shake = 0;
    closeDialogue(); closeAllModals();
    showScreen('game');
    loadZone(mode || 'safe', fromKind);
    if (mode === 'safe' && !fromKind) { G.player.x = G.zone.playerSpawn.x; G.player.y = G.zone.playerSpawn.y; }
    const sv = SERVER_BY_ID[serverId];
    $('btnSound').textContent = acc.sound !== false ? '🔊' : '🔇';
    SFX.setEnabled(acc.sound !== false);
    Online.start(serverId);
    ServerConfig.refresh(); GiftService.poll();
    syncPvpProfile(); refreshPvpRemote();
    toast('🌐 <b>' + sv.title + ' ' + sv.name + '</b>에 접속했습니다 · ' + G.zone.name + (G.zone.subtitle ? ' (' + G.zone.subtitle + ')' : ''), 'good', 2600);
    if (tutorialActive()) { G.tutCache = ''; syncTutorial(); setTimeout(function () { if (tutorialActive()) toast('🎓 <b>튜토리얼 시작!</b> 안내를 따라 Lv.1 → Lv.5까지 성장해 보세요. (언제든 스킵 가능)', 'gold', 3000); }, 900); }
    const dh = $('desktopHint'); if (dh) { dh.classList.remove('fade'); clearTimeout(G.hintTimer); G.hintTimer = setTimeout(function () { dh.classList.add('fade'); }, 15000); }
    saveAcc(); syncSkillsHud();
  }
  function safeReturnPos(fromKind) {
    if (fromKind === 'normal') return { x: 2200, y: 330 };
    if (fromKind === 'elite') return { x: 4160, y: 1600 };
    if (fromKind === 'boss') return { x: 260, y: 1600 };
    if (fromKind === 'pvp') return { x: 2200, y: 2930 };
    if (fromKind === 'final') return { x: 830, y: 2870 };
    return { x: 2200, y: 1990 };
  }
  function loadZone(kind, fromKind) {
    const acc = G.acc;
    G.zoneKind = kind;
    G.zone = buildZone(G.serverId, kind);
    G.effects = []; G.popups = []; G.particles = []; G.orbs = []; G.shots = []; G.pending = []; G.rings = []; G.decals = []; G.loot = [];
    G.enemies = []; G.dummies = [];
    G.portalDwell = 0; G.portalCooldown = 1.0; G.activePortal = null;
    G.dummyTotal = 0; G.dummyRecent = []; G.dummyLastHit = -99; G.dummyBest = 0;
    G.nearNpc = null; G.pvpTimer = 0;
    const p = G.player;
    const spawnPt = kind === 'safe' ? safeReturnPos(fromKind) : G.zone.playerSpawn;
    p.x = spawnPt.x; p.y = spawnPt.y; p.dashT = 0; p.facing = kind === 'safe' ? Math.PI / 2 : -Math.PI / 2; p.dir = 1;
    p.comboIdx = -1; p.comboTimer = 0; p.attackCd = 0; p.attackAnim = 0;
    if (kind === 'safe') {
      const dh = Math.round(2000000 * levelFactor(acc.level));
      G.dummies = G.zone.dummies.map(function (d) { return Object.assign({}, d, { hp: dh, maxHp: dh, wobble: 0, flash: 0, resetT: 0 }); });
    } else if (kind === 'pvp') {
      G.pvpTimer = 0; G.pvpState = G.pvpMatch ? 'fight' : 'lobby';
    } else {
      spawnEnemies(kind);
    }
    G.pet.def = (acc.pet && PET_BY_ID[acc.pet]) ? PET_BY_ID[acc.pet] : null;
    G.pet.x = p.x - 46; G.pet.y = p.y + 4; G.pet.dir = 1;
    G.pet.hopT = 0; G.pet.spd = 0; G.pet.assistCd = 0; G.pet.assistT = 0;
    G.cam = null;
    $('bossBar').classList.toggle('hidden', !(kind === 'boss' || kind === 'final'));
    if (kind === 'pvp') { $('bossBar').classList.remove('hidden'); }
    /* v5: 맵별 BGM — 안전지대 · 일반 · 엘리트 · 수로왕릉 · 구산중 · PVP 6종 자동 전환 */
    SFX.setBgmTrack(kind);
    updateZoneLabels();
    /* v8.7: 구역 이동 시 보스 격파 배너·황금 섬광 정리 */
    const bv = $('bossVictory'); if (bv) { bv.classList.remove('show'); clearTimeout(bv.__tm); }
    const bvf = $('bossVictoryFlash'); if (bvf) bvf.classList.remove('go');
    document.body.classList.remove('boss-victory-on');
    if (kind === 'boss' || kind === 'final') showBossIntro(kind);
    else document.body.classList.remove('boss-intro-on');
  }
  /* v8.7: 보스 격파 승리 연출 — 황금 섬광 + 격파 배너 + 보상 요약 (+ 레벨업 통합) */
  function showBossVictory(def, gold, exp, lvInfo) {
    const el = $('bossVictory'); if (!el) return;
    const isFinal = !!def.finalBoss;
    const gained = (lvInfo && lvInfo.levelsGained) || 0;
    $('bvSub').textContent = isFinal ? '👑 최종 보스 격파!' : '🏆 BOSS 격파!';
    $('bvName').textContent = def.name;
    $('bvGold').textContent = '🪙 +' + fmtBig(gold) + ' G';
    $('bvExp').textContent = '⚡ EXP +' + fmtBig(exp);
    const extra = $('bvExtra');
    if (gained > 0) {
      extra.textContent = '🎉 LEVEL UP! Lv.' + lvInfo.newLevel + ' · SP +' + (gained * CFG.SP_PER_LEVEL);
      extra.className = 'bv-chip lvl';
    } else if (isFinal) {
      extra.textContent = '🏫 구산중 원혼왕 토벌 완료!';
      extra.className = 'bv-chip extra';
    } else {
      extra.textContent = '🏆 ' + SERVER_BY_ID[G.serverId].name + ' 보스 토벌!';
      extra.className = 'bv-chip extra';
    }
    el.classList.toggle('final', isFinal);
    document.body.classList.add('boss-victory-on'); // 배너 동안 보스 HP바를 잠시 숨겨 겹침 방지
    const fl = $('bossVictoryFlash');
    if (fl) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(el.__tm);
    el.__tm = setTimeout(function () { el.classList.remove('show'); document.body.classList.remove('boss-victory-on'); }, 2800);
  }
  /* v8.4: 보스 등장 연출 배너 */
  function showBossIntro(kind) {
    const el = $('bossIntro'); if (!el) return;
    let sub = '', name = '';
    if (kind === 'final') { sub = '최종 결전지 · 김해구산중학교'; name = '구산중 원혼왕'; }
    else if (kind === 'boss') { const sv = SERVER_BY_ID[G.serverId]; const def = MONSTERS[sv.boss]; sub = sv.zones.boss.name + ' · 최종 보스'; name = def ? def.name : '보스'; }
    if (!name) return;
    $('biSub').textContent = sub; $('biName').textContent = name;
    /* v8.6: 보스 등장 연출 배너 — 세로 모바일에서 보스 HP바와 겹치지 않도록 body.boss-intro-on으로 HP바를 잠시 숨김 */
    document.body.classList.add('boss-intro-on');
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(el.__tm); el.__tm = setTimeout(function () { el.classList.remove('show'); document.body.classList.remove('boss-intro-on'); }, 2500);
  }
  function updateZoneLabels() {
    const sv = SERVER_BY_ID[G.serverId];
    setText($('hudServer'), sv.title + ' ' + sv.name);
    setText($('hudZone'), G.zone.name + (G.zone.subtitle ? ' · ' + G.zone.subtitle : ''));
    const ah = $('arenaHud'); if (ah) ah.classList.toggle('hidden', G.zoneKind !== 'pvp');
  }
  function spawnEnemies(kind) {
    const acc = G.acc; const sv = SERVER_BY_ID[G.serverId]; const zone = G.zone;
    const density = sv.buffs.density || 1;
    if (kind === 'boss') { const def = MONSTERS[sv.boss]; addEnemy(def, zone.bossSpawn.x, zone.bossSpawn.y, Math.min(CFG.MAX_LEVEL, acc.level + 3)); return; }
    if (kind === 'final') { addEnemy(MONSTERS.gosanLord, zone.bossSpawn.x, zone.bossSpawn.y, Math.min(CFG.MAX_LEVEL, acc.level + 5)); return; }
    const points = zone.spawns.slice();
    for (let i = points.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = points[i]; points[i] = points[j]; points[j] = t; }
    let pi = 0;
    const nextPoint = function () {
      for (let k = 0; k < points.length; k++) { const pt = points[(pi++) % points.length]; if (dist2(pt.x, pt.y, zone.playerSpawn.x, zone.playerSpawn.y) > 260) return pt; }
      return points[0];
    };
    if (kind === 'normal') {
      // v8: 넓어진 들판에 잡몹이 가득! (밀도 × 22마리)
      const count = Math.max(12, Math.round(22 * density));
      for (let i = 0; i < count; i++) { const pt = nextPoint(); const def = MONSTERS[Math.random() < 0.07 ? 'boar' : pick(NORMAL_ROSTER)]; addEnemy(def, pt.x + rand(-20, 20), pt.y + rand(-14, 14), acc.level); }
    } else {
      const elites = Math.max(4, Math.round(6 * density));
      for (let i = 0; i < elites; i++) { const pt = nextPoint(); addEnemy(MONSTERS[pick(ELITE_ROSTER)], pt.x, pt.y, Math.min(CFG.MAX_LEVEL, acc.level + 2)); }
      const normals = Math.max(6, Math.round(9 * density));
      for (let i = 0; i < normals; i++) { const pt = nextPoint(); addEnemy(MONSTERS[pick(NORMAL_ROSTER)], pt.x, pt.y, acc.level); }
    }
  }
  function addEnemy(def, x, y, level) {
    const hp = monsterMaxHp(def, level);
    const e = {
      uid: G.uid++, def: def, x: x, y: y, homeX: x, homeY: y, level: level, hp: hp, maxHp: hp,
      radius: def.radius, facing: 1, state: 'idle', stateT: 0, windupDur: def.windup, atkCd: 0, specialCd: rand(2.5, 4.5),
      hitFlash: 0, spawnT: 0.4, deadT: 0, respawnT: 0, stunT: 0, phase: 1, bossCd: 1.6, patternIdx: 0, hitKick: 0,
      aggro: false, wakeT: 0,
      animT: Math.random() * 5, wanderT: rand(1, 3), tx: x, ty: y, chargeDir: 0, chargeHit: false, hpShowT: 0,
    };
    G.enemies.push(e); return e;
  }
  function respawnEnemy(e) {
    e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; e.state = 'idle'; e.stateT = 0; e.deadT = 0; e.spawnT = 0.4;
    e.stunT = 0; e.phase = 1; e.bossCd = 1.6; e.patternIdx = 0; e.specialCd = rand(2.5, 4.5); e.hitFlash = 0;
    e.aggro = false; e.wakeT = 0;
    if (e.def.pvp) { e.state = 'intro'; e.stateT = 0; }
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
    const res = []; const cy = oy - 26;
    forEachTarget(function (t, k) {
      const tp = targetPoint(t, k); const dx = tp.x - ox, dy = tp.y - cy;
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
      const tp = targetPoint(t, k); const d = Math.hypot(tp.x - cx, tp.y - cy) - (k === 'dummy' ? 26 : t.radius * 0.4);
      if (d <= radius) res.push({ t: t, k: k });
    });
    return res;
  }
  function targetsOnLine(x1, y1, x2, y2, width) {
    const res = []; const vx = x2 - x1, vy = y2 - y1; const len2 = vx * vx + vy * vy || 1;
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
  function addDecal(o) {
    if (G.settings.fx <= 0.02) return null;
    if (o.t === undefined) o.t = 0; if (!o.dur) o.dur = 6;
    G.decals.push(o); if (G.decals.length > 28) G.decals.shift();
    return o;
  }
  function popup(x, y, text, color, size, crit, label, extra) {
    const o = { x: x, y: y, text: String(text), color: color || '#fff36b', size: size || 30, crit: !!crit, label: label || null, t: 0, dur: 0.92, rise: 78, drift: rand(-18, 18), tilt: rand(-0.1, 0.1) };
    if (extra) Object.assign(o, extra);
    G.popups.push(o); if (G.popups.length > 90) G.popups.shift();
  }
  function burst(x, y, color, count, speed, size, square) {
    if (G.settings.fx <= 0.02) return;
    count = Math.max(1, Math.round(count * (0.4 + G.settings.fx * 0.6)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(speed * 0.3, speed);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * 0.3, life: rand(0.25, 0.6), maxLife: 0.6, size: size || 6, color: color, gravity: 320, square: !!square });
    }
    if (G.particles.length > 260) G.particles.splice(0, G.particles.length - 260);
  }
  function shake(v) { G.shake = Math.max(G.shake, v * (0.35 + G.settings.fx * 0.65)); }
  function flash(v) { G.flash = Math.max(G.flash, v * (0.25 + G.settings.fx * 0.75)); }
  function playHit(crit) { if (G.time - G.lastHitSfx < 0.04) return; G.lastHitSfx = G.time; SFX.hit(crit); }
  function damagePopupAt(x, y, amount, crit, opts) {
    const col = (opts && opts.color) || '#fff36b';
    popup(x + rand(-46, 46), y + rand(-26, 10), fmtNum(amount), crit ? '#fff36b' : col, crit ? 46 : 32, crit, crit ? 'CRITICAL!' : null, { drift: rand(-26, 26), rise: rand(74, 100) });
  }
  function rollDamage(baseMult, sk) {
    const H = G.H; const now = G.time;
    let dmg = H.atk * baseMult * rand(0.92, 1.08) * (H.dmgMult || 1);
    if (now < G.buffs.atk.until) dmg *= 1 + G.buffs.atk.v;
    let crit = Math.random() * 100 < H.crit + ((sk && sk.critBonus) || 0);
    if (crit) dmg *= H.critDmg;
    return { amount: dmg, crit: crit };
  }
  /* v8.3: 직업별 원소 — 불·번개·신성·어둠·물리 타격 스파크와 연출을 결정 */
  function jobElement(node) {
    if (!node) return 'physical';
    if (node.special === 'jecheon') return 'fire';
    if (node.special === 'okhwang') return 'lightning';
    const line = node.lineId || node.id;
    if (line === 'mage' || line === 'cannon') return 'fire';
    if (line === 'summoner') return 'lightning';
    if (line === 'healer' || line === 'bard') return 'holy';
    if (line === 'assassin') return 'shadow';
    return 'physical';
  }
  const ELEM_COLORS = { fire: '#ff8a2a', lightning: '#7fe8ff', holy: '#ffe27a', shadow: '#b06bff', physical: '#ffe066' };
  function applyHit(target, amount, crit, opts, sk) {
    opts = opts || {};
    if (target.k === 'dummy') { hitDummy(target.t, amount, crit, opts, sk); return; }
    const e = target.t;
    if (e.deadT > 0 || e.hp <= 0) return;
    amount = Math.max(1, Math.round(amount));
    e.hp -= amount; e.hitFlash = 0.14; e.hpShowT = 3; e.hitKick = 1; // v8.3: 피격 플래시 + 움찔 스쿼시
    const elem = (sk && sk.elem) || opts.elem || jobElement(G.H && G.H.node);
    const dirH = opts.dir !== undefined ? opts.dir : Math.atan2(e.y - G.player.y, e.x - G.player.x);
    if (e.def.tier === 'normal' && !e.def.pvp && !e.def.pvpRemote) {
      const kp = crit ? 210 : 130;
      e.knockT = Math.max(e.knockT || 0, 0.085); e.knockVx = Math.cos(dirH) * kp; e.knockVy = Math.sin(dirH) * kp;
    } else if (e.def.tier === 'elite' && !e.def.pvp) {
      e.knockT = Math.max(e.knockT || 0, 0.05); e.knockVx = Math.cos(dirH) * 55; e.knockVy = Math.sin(dirH) * 55;
    }
    if (crit) { G.hitStop = Math.max(G.hitStop, 0.04); shake(5); addEffect({ kind: 'critBurst', x: e.x, y: e.y - 44 * e.def.scale, color: (opts && opts.fxColor) || (sk && sk.color) || '#ffe066', dur: 0.36, seed: Math.random() * 6 }); }
    else { if (Math.random() < 0.4) shake(1.6); if (sk && (sk.mult || 0) >= 2.5) G.hitStop = Math.max(G.hitStop, 0.02); }
    G.acc.stats.totalDmg += amount;
    tutorialEvent('hit', 1);
    const top = e.y - 78 * e.def.scale - (e.def.tier === 'boss' ? 40 : 0);
    damagePopupAt(e.x, top, amount, crit, opts);
    addEffect({ kind: 'spark', elem: elem, x: e.x + rand(-14, 14), y: e.y - 42 * e.def.scale + rand(-12, 12), color: crit ? '#ffe066' : (opts && opts.fxColor) || (sk && sk.color) || ELEM_COLORS[elem] || '#fff', radius: crit ? 54 : 40, dur: 0.24, seed: Math.random() * 6 });
    G.lastSparkElem = elem; G.sparkCount = (G.sparkCount || 0) + 1;
    if (G.settings.fx > 0.05 && (crit || Math.random() < 0.3)) burst(e.x, e.y - 40 * e.def.scale, ELEM_COLORS[elem] || '#ffe066', crit ? 8 : 4, 190, 6, elem === 'physical');
    playHit(crit);
    if (sk) {
      if (sk.knock && e.def.tier === 'normal') { e.stunT = Math.max(e.stunT, 0.45); e.knockT = 0.16; e.knockVx = Math.cos(opts.dir) * sk.knock * 2.2; e.knockVy = Math.sin(opts.dir) * sk.knock * 2.2; }
      if (sk.freeze && e.def.tier !== 'boss' && e.def.tier !== 'pvp') e.stunT = Math.max(e.stunT, sk.freeze);
    }
    if (e.def.pvpRemote) {
      // v8: 실시간 1v1 PVP — 로컬 상대에게 피해 이벤트를 전송 (상대 HP는 상대 클라이언트가 결정)
      sendPvpDamage(amount, crit);
      e.hp = Math.max(1, e.hp - amount);
      return;
    }
    if (e.hp <= 0) killEnemy(e);
  }
  function hitDummy(d, amount, crit, opts, sk) {
    const now = G.time; const acc = G.acc;
    amount = Math.max(1, Math.round(amount));
    if (now - G.dummyLastHit > 12) { G.dummyTotal = 0; G.dummyRecent = []; G.dummyWindowStart = now; }
    if (G.dummyRecent.length === 0) G.dummyWindowStart = now;
    G.dummyTotal += amount; G.dummyRecent.push({ t: now, dmg: amount }); G.dummyLastHit = now;
    const dps = currentDps();
    if (dps > G.dummyBest) G.dummyBest = dps;
    if (dps > (acc.stats.bestDps || 0)) acc.stats.bestDps = Math.round(dps);
    d.flash = 0.16; d.wobble = Math.max(d.wobble, crit ? 1.2 : 0.85); d.hp -= amount; d.resetT = 1.6;
    if (crit) { G.hitStop = Math.max(G.hitStop, 0.028); addEffect({ kind: 'critBurst', x: d.x, y: d.y - 112, color: (sk && sk.color) || '#ffe066', dur: 0.34, seed: Math.random() * 6 }); }
    if (d.hp <= 0) { d.hp = d.maxHp; burst(d.x, d.y - 110, '#ffe066', 16, 240, 7); popup(d.x, d.y - 220, '으앙!', '#ffd0d8', 24, false, null); }
    popup(d.x + rand(-46, 46), d.y - 130 + rand(-26, 10), fmtNum(amount), '#fff36b', crit ? 46 : 32, crit, crit ? 'CRITICAL!' : null, { drift: rand(-26, 26), rise: rand(74, 100) });
    const dElem = jobElement(G.H && G.H.node);
    addEffect({ kind: 'spark', elem: dElem, x: d.x + rand(-18, 18), y: d.y - 110 + rand(-20, 16), color: crit ? '#ffe066' : (sk && sk.color) || ELEM_COLORS[dElem] || '#fff', radius: crit ? 56 : 40, dur: 0.24, seed: Math.random() * 6 });
    G.lastSparkElem = dElem; G.sparkCount = (G.sparkCount || 0) + 1;
    acc.stats.totalDmg += amount; playHit(crit); questAdd('dummy', amount); tutorialEvent('hit', 1);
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
    const amt = Math.round(H.hpMax * pct); const before = acc.hp;
    acc.hp = Math.min(H.hpMax, acc.hp + amt); const real = Math.round(acc.hp - before);
    if (real > 0 && !silent) popup(p.x + rand(-10, 10), p.y - 118, '+' + fmtNum(real), '#7dff9a', 28, false, null);
    if (real > 0) addEffect({ kind: 'spark', x: p.x, y: p.y - 50, color: '#8dffb0', radius: 46, dur: 0.3, seed: Math.random() * 6 });
  }
  function addShield(pct, dur) { const p = G.player; const H = G.H; p.shield = Math.max(p.shield, Math.round(H.hpMax * pct)); p.shieldUntil = G.time + (dur || 6); }
  function expBuffMult() {
    const eb = G.acc && G.acc.expBuff;
    return (eb && Date.now() < eb.until) ? (1 + Math.max(0, Number(eb.v) || 0)) : 1;
  }
  function addExp(amount) {
    const acc = G.acc; if (!acc || acc.level >= CFG.MAX_LEVEL) return;
    amount = Math.round(amount * expBuffMult());
    acc.exp += amount; let leveled = 0;
    while (acc.level < CFG.MAX_LEVEL && acc.exp >= expNeed(acc.level)) { acc.exp -= expNeed(acc.level); acc.level += 1; acc.sp += CFG.SP_PER_LEVEL; leveled++; }
    if (acc.level >= CFG.MAX_LEVEL) acc.exp = 0;
    computeHero();
    if (leveled > 0) {
      acc.hp = G.H.hpMax; acc.mp = G.H.mpMax; SFX.levelup();
      const p = G.player;
      addEffect({ kind: 'levelup', x: p.x, y: p.y + 10, color: '#ffe066', dur: 1.1 });
      burst(p.x, p.y - 50, '#ffe066', 24, 300, 8, true);
      /* v8.7: 보스 격파 순간에는 레벨업 단독 연출·토스트를 보스 승리 배너에 통합 (겹침 방지) */
      if (!G.bossKillFx) {
        showLevelUpFx(acc.level);
        toast('🎉 레벨 업! <b>Lv.' + acc.level + '</b> · SP +' + (leveled * CFG.SP_PER_LEVEL), 'lvl', 2600);
      }
      const ni = nextAdvInfo();
      if (ni && ni.can) setTimeout(function () { toast(ni.special ? '🌟 ' + specialLabel(JOBS[acc.nodeId]) + ' 초월이 가능합니다! 캐릭터 창에서 초월하세요.' : '⚡ 전직이 가능합니다. 수련장 안내원 강산 또는 캐릭터 창에서 전직하세요.', 'gold', 3200); }, 1000);
      syncSkillsHud(); saveAcc();
      checkAchUnlocks();
    }
  }
  function showLevelUpFx(lv) {
    const el = $('levelupFx'); el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden');
    $('lvText').textContent = 'Lv.' + lv + (lv === CFG.MAX_LEVEL ? ' · Lv.300 만렙 달성!' : '');
    const sub = $('lvSub'); if (sub) sub.textContent = 'SP +' + CFG.SP_PER_LEVEL + ' · HP/MP 완전 회복!';
    clearTimeout(el.__tm); el.__tm = setTimeout(function () { el.classList.add('hidden'); }, 2000);
  }
  function killEnemy(e) {
    const acc = G.acc; const def = e.def; const tier = def.tier;
    if (def.pvp) { pvpVictory(e); return; }
    const sv = SERVER_BY_ID[G.serverId];
    e.hp = 0; e.deadT = 0.5; e.state = 'dead';
    const gold = Math.round(monsterGold(def, e.level) * (1 + sv.buffs.gold));
    const exp = Math.round(monsterExp(def, e.level) * (1 + sv.buffs.exp));
    const lvBefore = acc.level;
    G.bossKillFx = (tier === 'boss');
    addExp(exp);
    G.bossKillFx = false;
    const levelsGained = acc.level - lvBefore;
    if (tier !== 'normal') popup(e.x, e.y - 100, 'EXP +' + fmtNum(exp), '#8fe0ff', 22, false, null, { rise: 60, dur: 1.05 });
    spawnLoot(e.x, e.y, gold, tier, def); // v8.3: 골드·물약은 바닥에 떨어져 자석처럼 빨려와 수집된다
    acc.stats.kills++; if (tier === 'elite') acc.stats.elite++; if (tier === 'boss') acc.stats.boss++;
    /* v8.5: 몬스터 도감 처치 수 누적 + 업적 달성 알림 */
    if (acc.codex && acc.codex.kills) acc.codex.kills[def.id] = (acc.codex.kills[def.id] || 0) + 1;
    checkAchUnlocks();
    questAdd(tier === 'normal' ? 'killNormal' : tier === 'elite' ? 'killElite' : 'killBoss', 1);
    if (def.finalBoss) questAdd('killFinalBoss', 1);
    burst(e.x, e.y - 40, def.accent, tier === 'boss' ? 40 : 14, tier === 'boss' ? 460 : 260, 8, true);
    burst(e.x, e.y - 40, def.body, tier === 'boss' ? 30 : 10, 220, 7, false);
    shake(tier === 'boss' ? 20 : tier === 'elite' ? 9 : 4);
    if (tier === 'boss') {
      SFX.boom(); SFX.bossVictory(!!def.finalBoss); flash(0.45);
      showBossVictory(def, gold, exp, { levelsGained: levelsGained, newLevel: acc.level });
      if (def.finalBoss) { addEffect({ kind: 'levelup', x: e.x, y: e.y, color: '#ff5c6a', dur: 1.6 }); }
    } else if (tier === 'elite') { SFX.boom(); toast('💥 엘리트 <b>' + def.name + '</b> 처치! +' + fmtNum(gold) + ' G', 'gold', 2000); }
    e.respawnT = tier === 'boss' ? 8 : tier === 'elite' ? 7 : 5;
    saveAcc();
  }

  /* ======================================================= v8.3: 드롭 루팅 자석
     몬스터가 떨군 골드·물약이 바닥에 튀어나와 잠시 후 플레이어에게 자석처럼 빨려오며 반짝이는 궤적을 남긴다. */
  function spawnLoot(x, y, gold, tier, def) {
    const n = tier === 'boss' ? 8 : tier === 'elite' ? 4 : (Math.random() < 0.5 ? 1 : 2);
    const part = Math.floor(gold / n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(90, 250);
      const val = i === n - 1 ? gold - part * (n - 1) : part;
      G.loot.push({ kind: 'gold', x: x, y: y - 30, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 130, z: 0, vz: rand(150, 260), t: 0, value: Math.max(0, val), homing: false, spin: Math.random() * 6 });
    }
    if (Math.random() < 0.15) G.loot.push({ kind: 'potion', x: x + rand(-14, 14), y: y - 20, vx: rand(-80, 80), vy: rand(-110, -30), z: 0, vz: rand(150, 220), t: 0, value: 1, homing: false, spin: Math.random() * 6 });
    if (G.loot.length > 140) G.loot.splice(0, G.loot.length - 140);
  }
  function updateLoot(dt) {
    const p = G.player; const acc = G.acc; if (!p || !acc) return;
    for (let i = G.loot.length - 1; i >= 0; i--) {
      const L = G.loot[i]; L.t += dt; L.spin += dt * 9;
      if (L.t < 0.32) {
        L.x += L.vx * dt; L.y += L.vy * dt; L.vx *= Math.pow(0.02, dt); L.vy *= Math.pow(0.02, dt);
        L.z += L.vz * dt; L.vz -= 620 * dt; if (L.z < 0) { L.z = 0; L.vz = Math.abs(L.vz) * 0.32; if (L.vz < 30) L.vz = 0; }
      } else {
        const tx = p.x, ty = p.y - 36; const dx = tx - L.x, dy = ty - L.y; const d = Math.hypot(dx, dy) || 1;
        L.homing = true;
        const sp = Math.min(1700, 300 + (L.t - 0.32) * 1900);
        L.x += (dx / d) * sp * dt; L.y += (dy / d) * sp * dt;
        if (L.z > 0) L.z = Math.max(0, L.z - 300 * dt);
        if (G.settings.fx > 0.05 && Math.random() < 0.75) {
          G.particles.push({ x: L.x + rand(-4, 4), y: L.y - L.z - rand(0, 8), vx: rand(-22, 22), vy: rand(-34, 8), life: 0.28, maxLife: 0.28, size: L.kind === 'gold' ? 4 : 5, color: L.kind === 'gold' ? '#ffe066' : '#9fffb0', gravity: -40, square: false });
        }
        if (d < 34) {
          if (L.kind === 'gold') {
            if (L.value > 0) { acc.gold += L.value; G.goldBuf = (G.goldBuf || 0) + L.value; G.goldBufT = 0.22; }
          } else {
            acc.inv.potions.hp1 = (acc.inv.potions.hp1 || 0) + 1;
            popup(p.x + rand(-10, 10), p.y - 138, '초롱 HP 물약 +1', '#9fffb0', 19, false, null, { rise: 70, dur: 1.3, item: true });
          }
          addEffect({ kind: 'spark', x: p.x, y: p.y - 52, color: L.kind === 'gold' ? '#ffe066' : '#9fffb0', radius: 26, dur: 0.2, seed: Math.random() * 6 });
          G.loot.splice(i, 1); G.lootSaveT = 1.0;
        } else if (L.t > 14) {
          if (L.kind === 'gold') acc.gold += L.value; else acc.inv.potions.hp1 = (acc.inv.potions.hp1 || 0) + 1;
          G.loot.splice(i, 1);
        }
      }
    }
  }

  /* ------------------------------------------------------------- PVP */
  function pvpData() { return G.acc.pvp || (G.acc.pvp = { rating: 1000, wins: 0, losses: 0, streak: 0, best: 1000 }); }

  /* v6: 온라인 PVP 랭킹 · 도전자 풀 — Firebase /pvp/{accountId}.json 동기화 */
  function refreshPvpRemote() {
    if (!onlineConnected()) { G.pvpRemote = []; return Promise.resolve([]); }
    return fbGet('/pvp.json').then(function (data) {
      const list = [];
      if (data && typeof data === 'object') {
        Object.keys(data).forEach(function (k) {
          const p = data[k]; if (!p || typeof p !== 'object' || !p.id || !p.name) return;
          if (String(p.id) === String(G.accountId)) return;
          if (!JOBS[p.jobId]) return;
          list.push({ id: String(p.id), name: String(p.name), jobId: p.jobId, level: Number(p.level) || 1, rating: Math.max(800, Math.round(Number(p.rating) || 1000)), wins: Number(p.wins) || 0, losses: Number(p.losses) || 0, best: Number(p.best) || 1000, updatedAt: Number(p.updatedAt) || 0 });
        });
      }
      list.sort(function (a, b) { return b.rating - a.rating; });
      G.pvpRemote = list;
      return list;
    });
  }
  function syncPvpProfile(force) {
    if (!onlineConnected() || !G.acc || !G.accountId) return;
    const pv = pvpData();
    const sig = [G.acc.name, G.acc.nodeId, G.acc.level, pv.rating, pv.wins, pv.losses, pv.streak, pv.best].join('|');
    const now = Date.now();
    if (!force && sig === G.pvpSyncSig && (now - G.pvpSyncT) < 15000) return;
    if (!force && (now - G.pvpSyncT) < 3000) return;
    G.pvpSyncSig = sig; G.pvpSyncT = now;
    const body = { id: G.accountId, name: G.acc.name, jobId: G.acc.nodeId, level: G.acc.level, rating: pv.rating, wins: pv.wins, losses: pv.losses, streak: pv.streak, best: pv.best, serverId: G.serverId, updatedAt: now };
    fbPut('/pvp/' + encodeURIComponent(G.accountId) + '.json', body);
  }
  /* =====================================================================
     v8: 실시간 온라인 1v1 PVP (AI 없음 · 실제 Firebase 플레이어 전용)
     · 대기열 /pvpQueue/{serverId}/{accountId}.json
     · 매칭 포인터 /pvpMatchOf/{accountId}.json → /pvpMatches/{matchId}.json
     · 실시간 전투 동기화: state/{id}, dmg/{id}, result
     ===================================================================== */
  function pvpEnc(v) { return encodeURIComponent(String(v == null ? '' : v)); }
  function pvpQueuePath(serverId, id) { return '/pvpQueue/' + serverId + '/' + pvpEnc(id) + '.json'; }
  function pvpPointerPath(id) { return '/pvpMatchOf/' + pvpEnc(id) + '.json'; }
  function pvpMatchBase(mid) { return '/pvpMatches/' + pvpEnc(mid); }
  function pvpMatchPath(mid) { return pvpMatchBase(mid) + '.json'; }

  function pvpRewardWin(opp, reason) {
    const acc = G.acc; const pv = pvpData(); const sv = SERVER_BY_ID[G.serverId];
    const before = pv.rating;
    const gain = 24 + Math.min(24, pv.streak * 3) + ((opp && opp.level > acc.level) ? 6 : 0);
    pv.rating += gain; pv.wins++; pv.streak++; if (pv.rating > pv.best) pv.best = pv.rating;
    const gold = Math.round(560 * 14 * levelFactor(acc.level) * (1 + (sv.buffs.gold || 0)));
    const exp = Math.round(expNeed(acc.level) * 0.9);
    acc.gold += gold; addExp(exp);
    const p = G.player;
    if (p) { popup(p.x, p.y - 110, '+' + fmtNum(gold) + ' G', '#ffd24a', 28, false, null); burst(p.x, p.y - 40, '#ffd24a', 36, 380, 9, true); }
    shake(14); SFX.levelup(); flash(0.4);
    toast('🏆 <b>PVP 승리!</b> ' + esc(opp ? opp.name : '상대') + ' 격파 · 랭크 +' + gain + ' (' + before + ' → <b>' + pv.rating + '</b>)', 'gold', 3400);
    G.pvpState = 'won';
    saveAcc(); checkAchUnlocks(); syncPvpProfile(true); refreshPvpRemote();
    return { win: true, before: before, after: pv.rating, gain: gain, gold: gold, exp: exp };
  }
  function pvpRewardLose(opp) {
    const acc = G.acc; const pv = pvpData();
    const before = pv.rating;
    pv.losses++; pv.streak = 0; pv.rating = Math.max(800, pv.rating - 16);
    toast('💀 <b>PVP 패배…</b> ' + esc(opp ? opp.name : '상대') + '에게 패배 · 랭크 ' + before + ' → <b>' + pv.rating + '</b>', 'bad', 3200);
    G.pvpState = 'lost';
    saveAcc(); syncPvpProfile(true); refreshPvpRemote();
    return { win: false, before: before, after: pv.rating, gain: pv.rating - before };
  }
  function pvpVictory(e) { return pvpRewardWin(e && e.def ? { name: e.def.name, level: e.level } : null, 'win'); }
  function pvpDefeat() { return pvpRewardLose(null); }

  /* ---- 대기열 & 매칭 ---- */
  function startPvpQueue() {
    if (G.dead) return;
    if (!onlineConnected()) { toast('🌐 온라인 연결이 필요합니다 (Firebase 미연결).', 'bad', 2400); SFX.deny(); return; }
    if (G.pvpMatch) { toast('이미 PVP 대전 중입니다!', 'bad', 1600); return; }
    if (G.pvpQueue.active) return;
    const acc = G.acc; if (!acc) return;
    const pv = pvpData(); const id = String(G.accountId); const now = Date.now();
    computeHero();
    const payload = { id: id, name: acc.name, jobId: acc.nodeId, level: acc.level, rating: pv.rating, hpMax: G.H.hpMax, serverId: G.serverId, ts: now };
    G.pvpQueue = { active: true, joinedAt: now, busy: false, lastPoll: 0 };
    G.pvpLastResult = null;
    closeModal('modalPvp'); closeAllModals();
    fbDelete(pvpPointerPath(id));
    fbPut(pvpQueuePath(G.serverId, id), payload);
    const sv = SERVER_BY_ID[G.serverId];
    setText($('pwServer'), sv.title + ' ' + sv.name + ' · ' + acc.name + ' (Lv.' + acc.level + ')');
    setText($('pwStatus'), '대기열에 입장했습니다. 다른 플레이어가 PVP 플레이를 누르면 바로 매칭됩니다!');
    $('pvpWait').classList.remove('hidden');
    $('pvpExitBtn').classList.add('hidden');
    GeoGame.start();
    SFX.portal(); G.pvpState = 'queue';
  }
  function stopPvpQueue(userLeave) {
    const was = G.pvpQueue.active;
    G.pvpQueue.active = false; G.pvpQueue.busy = false;
    GeoGame.stop();
    const w = $('pvpWait'); if (w) w.classList.add('hidden');
    if (G.accountId && onlineConnected()) fbDelete(pvpQueuePath(G.serverId, G.accountId));
    if (G.pvpState === 'queue') G.pvpState = G.pvpMatch ? 'fight' : 'idle';
    if (G.zoneKind === 'pvp' && G.screen === 'game' && !G.pvpMatch) $('pvpExitBtn').classList.remove('hidden');
    if (userLeave && was) { toast('🚪 PVP 대기열에서 나왔습니다.', 'good', 1800); SFX.click(); }
  }
  function pvpQueueTick() {
    const q = G.pvpQueue; if (!q.active || q.busy) return;
    const now = Date.now();
    if (now - q.lastPoll < 550) return;
    q.lastPoll = now; q.busy = true;
    const id = String(G.accountId);
    const done = function () { q.busy = false; };
    fbGet(pvpPointerPath(id)).then(function (mid) {
      if (!q.active) { done(); return null; }
      if (mid && typeof mid === 'string') {
        return fbGet(pvpMatchPath(mid)).then(function (match) {
          if (!q.active || !match || typeof match !== 'object') return 'scan';
          const isMine = (match.host && String(match.host.id) === id) || (match.guest && String(match.guest.id) === id);
          if (isMine && match.status === 'live') { joinPvpMatch(mid, match); return null; }
          if (isMine && match.status !== 'live') fbDelete(pvpPointerPath(id));
          if (!isMine) fbDelete(pvpPointerPath(id));
          return 'scan';
        });
      }
      return 'scan';
    }).then(function (r) {
      if (r !== 'scan' || !q.active) { done(); return null; }
      return fbGet('/pvpQueue/' + G.serverId + '.json').then(function (data) {
        if (!q.active || !data || typeof data !== 'object') { done(); return; }
        const now2 = Date.now();
        const others = [];
        Object.keys(data).forEach(function (k) {
          const p = data[k]; if (!p || typeof p !== 'object') return;
          if (String(p.id || k) === id) return;
          if (!p.name || !JOBS[p.jobId]) return;
          if (now2 - (Number(p.ts) || 0) > (CFG.PVP_QUEUE_STALE_MS || 15000)) return;
          others.push({ id: String(p.id || k), name: String(p.name), jobId: p.jobId, level: Number(p.level) || 1, rating: Number(p.rating) || 1000, hpMax: Number(p.hpMax) || 1000, ts: Number(p.ts) || 0 });
        });
        if (!others.length) {
          if (q.active) setText($('pwStatus'), '상대를 찾는 중… (' + Math.floor((now2 - q.joinedAt) / 1000) + '초 경과) · 지오메트릭스로 실력을 뽐내 보세요!');
          done(); return;
        }
        others.sort(function (a, b) { return a.ts - b.ts || String(a.id).localeCompare(String(b.id)); });
        const other = others[0];
        const iAmHost = q.joinedAt < other.ts || (q.joinedAt === other.ts && id < other.id);
        if (!iAmHost) { setText($('pwStatus'), '🎯 상대 발견! 매칭 연결 중… (' + other.name + ')'); done(); return; }
        const pv = pvpData();
        const mid = 'm' + G.serverId + '_' + now2.toString(36) + '_' + id + '_' + other.id;
        const meProf = { id: id, name: G.acc.name, jobId: G.acc.nodeId, level: G.acc.level, rating: pv.rating, hpMax: G.H.hpMax };
        const match = { status: 'live', serverId: G.serverId, createdAt: now2, host: meProf, guest: other, seed: Math.floor(Math.random() * 1e9) };
        q.busy = true;
        return fbPut(pvpMatchPath(mid), match).then(function () {
          return Promise.all([fbPut(pvpPointerPath(id), mid), fbPut(pvpPointerPath(other.id), mid)]);
        }).then(function () {
          fbDelete(pvpQueuePath(G.serverId, id)); fbDelete(pvpQueuePath(G.serverId, other.id));
          if (q.active) joinPvpMatch(mid, match);
          done();
        });
      });
    }).catch(function () { done(); });
  }
  function joinPvpMatch(matchId, match) {
    const id = String(G.accountId);
    const isHost = !!(match.host && String(match.host.id) === id);
    const oppP = isHost ? match.guest : match.host;
    if (!oppP || !oppP.id) return;
    G.pvpQueue.active = false; G.pvpQueue.busy = false;
    GeoGame.stop(); $('pvpWait').classList.add('hidden');
    fbDelete(pvpQueuePath(G.serverId, id));
    const acc = G.acc; computeHero();
    G.pvpMatch = {
      id: matchId, role: isHost ? 'host' : 'guest', oppId: String(oppP.id), opp: oppP, me: isHost ? match.host : match.guest,
      startedAt: Date.now(), lastSend: 0, lastPoll: 0, sending: false, polling: false,
      incoming: [], dmgSeq: 0, seenDmg: {}, oppState: null, lastOppTs: Date.now(), oppSkillSeen: 0,
      pendingSkill: null, result: null, doneAt: 0, seed: match.seed || 0,
    };
    G.pvpState = 'fight'; G.dead = false; G.deadTimer = 0;
    closeAllModals(); closeDialogue(); $('deathFx').classList.add('hidden'); $('pvpResult').classList.add('hidden');
    G.player.invulnT = 0; G.player.dashT = 0; G.player.cds = { q: 0, w: 0, e: 0 };
    loadZone('pvp');
    const p = G.player; const cx = G.zone.arena.x, cy = G.zone.arena.y;
    // v8: 양쪽 클라이언트가 같은 월드 좌표를 공유한다 (host = 왼쪽, guest = 오른쪽)
    const myX = isHost ? cx - 360 : cx + 360, oppX = isHost ? cx + 360 : cx - 360;
    p.x = myX; p.y = cy + 40; p.dir = isHost ? 1 : -1; p.facing = isHost ? 0 : Math.PI;
    acc.hp = G.H.hpMax; acc.mp = G.H.mpMax;
    const chibi = JOBS[oppP.jobId] || JOBS.sword;
    const oppMaxHp = Math.max(1, Math.round(Number(oppP.hpMax) || 1000));
    const def = {
      id: 'pvpOpp', name: oppP.name, title: '실시간 1v1', tier: 'pvp', kind: 'challenger', chibi: chibi,
      body: chibi.color, accent: chibi.color, eye: '#fff', scale: 1.05, hpMult: 1, atkMult: 1, spd: 168, radius: 34,
      expMult: 1, goldMult: 1, range: 80, atkCd: 1, windup: 0.4, pvp: true, pvpRemote: true, realPlayer: true, realId: String(oppP.id),
      pvpRating: Math.round(Number(oppP.rating) || 1000), pvpTitle: 'Lv.' + (Number(oppP.level) || 1) + ' · ' + chibi.name,
    };
    const e = addEnemy(def, oppX, cy + 40, clamp(Number(oppP.level) || 1, 1, CFG.MAX_LEVEL));
    e.maxHp = oppMaxHp; e.hp = oppMaxHp; e.spawnT = 0; e.state = 'chase'; e.stateT = 0;
    e.rx = oppX; e.ry = cy + 40; e.remote = true; e.remoteAtk = 0; e.remoteMoving = false; e.remoteFacing = isHost ? Math.PI : 0;
    G.enemies = [e];
    $('bossBar').classList.remove('hidden'); $('pvpExitBtn').classList.remove('hidden'); $('arenaHud').classList.remove('hidden');
    updateZoneLabels(); $('arenaHud').classList.remove('hidden');
    flash(0.5); SFX.portal(); shake(8);
    toast('⚔ <b>실시간 1v1 매칭 성공!</b> vs <b>' + esc(oppP.name) + '</b> (' + chibi.name + ' Lv.' + (oppP.level || 1) + ') — 쓰러뜨려라!', 'gold', 3200);
    pvpSendState(true);
  }
  function pvpSendState(force) {
    const m = G.pvpMatch; if (!m || m.result || !onlineConnected()) return;
    const now = Date.now();
    if (!force) { if (m.sending) return; if (now - m.lastSend < (CFG.PVP_SYNC_MS || 130)) return; }
    const p = G.player, acc = G.acc, H = G.H;
    m.sending = true; m.lastSend = now;
    const sk = (m.pendingSkill && now - m.pendingSkill.ts < 900) ? m.pendingSkill : null;
    const body = {
      id: String(G.accountId), x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, facing: Math.round((p.facing || 0) * 100) / 100,
      hp: Math.max(0, Math.round(acc.hp)), hpMax: H.hpMax, moving: p.moving ? 1 : 0,
      atk: (p.attackAnim > 0 && p.attackDur > 0) ? Math.round((p.attackAnim / p.attackDur) * 100) / 100 : 0,
      skill: sk, dead: acc.hp <= 0 ? 1 : 0, ts: now,
    };
    if (sk && now - sk.ts > 650) m.pendingSkill = null;
    fbPut(pvpMatchBase(m.id) + '/state/' + pvpEnc(G.accountId) + '.json', body).then(function () { m.sending = false; }, function () { m.sending = false; });
  }
  function notifyPvpSkill(sk, dir) {
    const m = G.pvpMatch; if (!m || m.result) return;
    m.pendingSkill = { name: sk.name || '', type: sk.type || 'slash', color: sk.color || '#ffe066', dir: Math.round((dir || 0) * 100) / 100, ts: Date.now() };
    pvpSendState(true);
  }
  function sendPvpDamage(amount, crit) {
    const m = G.pvpMatch; if (!m || m.result || !onlineConnected()) return;
    m.dmgSeq = (m.dmgSeq || 0) + 1;
    const ev = { dmg: Math.max(1, Math.round(amount)), crit: !!crit, from: String(G.accountId), ts: Date.now() };
    fbPut(pvpMatchBase(m.id) + '/dmg/' + pvpEnc(m.oppId) + '/' + Date.now() + '_' + m.dmgSeq + '.json', ev);
  }
  function castRemoteSkillFx(sk, e) {
    const dir = Number(sk.dir) || (Number(e.remoteFacing) || 0);
    const col = sk.color || '#ffe066';
    const t = sk.type || 'slash';
    const kind = (t === 'nova' || t === 'aoe' || t === 'meteors' || t === 'fireBurst' || t === 'jadeSeal' || t === 'fireTornado') ? 'nova' : (t === 'beam' || t === 'starRay') ? 'beam' : (t === 'projectile') ? 'spark' : (t === 'chain') ? 'chain' : (t === 'heavenBolts') ? 'nova' : 'slash';
    if (kind === 'chain') {
      const pts = [{ x: e.x, y: e.y - 26 }, { x: e.x + Math.cos(dir) * 220, y: e.y - 26 + Math.sin(dir) * 120 }, { x: e.x + Math.cos(dir) * 360, y: e.y - 26 + Math.sin(dir) * 200 }];
      addEffect({ kind: 'chain', points: pts, color: col, dur: 0.36 });
    } else {
      addEffect({ kind: kind, x: e.x, y: e.y - 26, dir: dir, radius: 210, arc: 1.7, range: 260, length: 480, width: 84, color: col, dur: 0.36, seed: Math.random() * 6 });
    }
    addEffect({ kind: 'spellCircle', x: e.x, y: e.y - 6, radius: 74, color: col, dur: 0.42 });
    const m = G.pvpMatch;
    const oj = (m && m.opp && JOBS[m.opp.jobId]) || JOBS.sword;
    SFX.skill(t, (oj.weapon && oj.weapon.kind) || 'sword', oj.special || null);
    popup(e.x, e.y - 122, sk.name || '스킬!', col, 22, false, null, { dur: 0.8, rise: 40 });
  }
  function pvpPoll() {
    const m = G.pvpMatch; if (!m || m.polling) return;
    m.polling = true;
    const myId = String(G.accountId);
    fbGet(pvpMatchPath(m.id)).then(function (data) {
      m.polling = false;
      if (G.pvpMatch !== m) return;
      if (!data || typeof data !== 'object') {
        if (!m.result) finishPvpMatch(true, '상대가 나갔습니다 — 승리!', null);
        return;
      }
      const st = data.state && data.state[m.oppId];
      if (st) {
        m.lastOppTs = Date.now(); m.oppState = st;
        const e = G.enemies[0];
        if (e && e.def && e.def.pvpRemote) {
          const nx = Number(st.x), ny = Number(st.y);
          if (isFinite(nx)) e.rx = nx; if (isFinite(ny)) e.ry = ny;
          e.dir = st.dir >= 0 ? 1 : -1;
          e.remoteFacing = Number(st.facing) || 0;
          const prevAtk = e.remoteAtk || 0; e.remoteAtk = Number(st.atk) || 0;
          if (prevAtk === 0 && e.remoteAtk > 0) addEffect({ kind: 'slash', x: e.x, y: e.y - 26, dir: e.remoteFacing, radius: 120, arc: 1.2, color: (e.def.chibi && e.def.chibi.color) || '#ffd0e8', dur: 0.2 });
          e.remoteMoving = !!st.moving;
          e.hp = Math.max(0, Number(st.hp) || 0); e.maxHp = Math.max(1, Number(st.hpMax) || e.maxHp);
          if (st.skill && Number(st.skill.ts) > (m.oppSkillSeen || 0)) { m.oppSkillSeen = Number(st.skill.ts); castRemoteSkillFx(st.skill, e); }
        }
      }
      const dmgAll = data.dmg && data.dmg[myId];
      if (dmgAll && typeof dmgAll === 'object' && !m.result) {
        Object.keys(dmgAll).forEach(function (k) {
          if (m.seenDmg[k]) return; m.seenDmg[k] = 1;
          const ev = dmgAll[k]; if (!ev) return;
          m.incoming.push({ dmg: Math.max(1, Number(ev.dmg) || 1), crit: !!ev.crit, at: G.time + m.incoming.length * 0.04 });
        });
      }
      if (!m.result && data.result && data.result.winner) {
        const win = String(data.result.winner) === myId;
        finishPvpMatch(win, win ? '상대를 쓰러뜨렸습니다!' : '상대에게 패배했습니다…', data.result);
        return;
      }
      if (!m.result && data.status === 'done' && data.winner) {
        const win = String(data.winner) === myId;
        finishPvpMatch(win, win ? '상대를 쓰러뜨렸습니다!' : '상대에게 패배했습니다…', data);
        return;
      }
      if (!m.result && Date.now() - m.lastOppTs > 9000 && Date.now() - m.startedAt > 5000) {
        finishPvpMatch(true, '상대와의 연결이 끊겨 승리!', null);
      }
    }, function () { m.polling = false; });
  }
  function updatePvpMatch(dt) {
    const m = G.pvpMatch; if (!m) return;
    const e = G.enemies[0];
    if (e && e.def && e.def.pvpRemote) {
      const k = Math.min(1, dt * 14);
      const tx = e.rx === undefined ? e.x : e.rx, ty = e.ry === undefined ? e.y : e.ry;
      const dx = tx - e.x, dy = ty - e.y;
      if (Math.abs(dx) > 280 || Math.abs(dy) > 280) { e.x = tx; e.y = ty; }
      else { e.x += dx * k; e.y += dy * k; }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.animT = (e.animT || 0) + dt;
      e.state = 'chase';
    }
    if (!m.result) {
      for (let i = m.incoming.length - 1; i >= 0; i--) {
        const ev = m.incoming[i];
        if (ev.at <= G.time) {
          m.incoming.splice(i, 1);
          if (!m.result && !G.dead) {
            damagePlayer(ev.dmg, { shake: ev.crit ? 13 : 7, big: true });
            if (G.acc.hp <= 0 && !m.result) { finishPvpMatch(false, '상대에게 패배했습니다…', null); return; }
          }
        }
      }
    }
    if (m.result) return;
    pvpSendState(false);
    const now = Date.now();
    if (now - m.lastPoll >= (CFG.PVP_POLL_MS || 140)) { m.lastPoll = now; pvpPoll(); }
  }
  function finishPvpMatch(win, msg, result) {
    const m = G.pvpMatch; if (!m || m.result) return;
    m.result = win ? 'win' : 'lose'; m.doneAt = Date.now();
    const myId = String(G.accountId);
    if (!result && onlineConnected()) {
      fbPut(pvpMatchBase(m.id) + '/result.json', { winner: win ? myId : m.oppId, loser: win ? m.oppId : myId, endedAt: Date.now(), reason: msg });
    }
    const e = G.enemies[0];
    if (win && e) { e.hp = 0; e.deadT = 0.6; e.state = 'dead'; }
    let reward;
    if (win) reward = pvpRewardWin(m.opp, msg); else reward = pvpRewardLose(m.opp);
    G.pvpLastResult = { win: win, msg: msg, opp: m.opp ? m.opp.name : '', at: Date.now(), before: reward.before, after: reward.after, gain: reward.gain };
    const rt = $('prTitle'), rs = $('prSub');
    if (rt) { rt.textContent = win ? '🏆 승리!' : '💀 패배…'; rt.classList.toggle('lose', !win); }
    if (rs) {
      let s = msg + '<br>vs <b>' + esc(m.opp ? m.opp.name : '상대') + '</b> · 랭크 ' + reward.before + ' → <b>' + reward.after + '</b>';
      if (win) s += '<br>🪙 +' + fmtNum(reward.gold) + ' G · ⚡ EXP +' + fmtNum(reward.exp);
      rs.innerHTML = s;
    }
    const pr = $('pvpResult'); if (pr) pr.classList.remove('hidden');
    G.pvpResultOpen = true;
    const ex = $('pvpExitBtn'); if (ex) ex.classList.remove('hidden');
    if (win) { flash(0.4); shake(14); burst(G.player.x, G.player.y - 40, '#ffd24a', 36, 420, 9, true); }
    G.dead = false; G.deadTimer = 0; $('deathFx').classList.add('hidden');
    syncPvpProfile(true);
  }
  function cleanupPvpOnLeave() {
    const m = G.pvpMatch;
    if (m) {
      const myId = String(G.accountId);
      if (onlineConnected()) {
        if (!m.result) fbPut(pvpMatchBase(m.id) + '/result.json', { winner: m.oppId, loser: myId, endedAt: Date.now(), reason: '상대가 나갔습니다' });
        fbDelete(pvpMatchBase(m.id) + '/state/' + pvpEnc(myId) + '.json');
        fbDelete(pvpPointerPath(myId));
        if (m.role === 'host') {
          const mid = m.id, opp = m.oppId;
          setTimeout(function () { fbDelete(pvpMatchPath(mid)); fbDelete(pvpPointerPath(opp)); }, 1600);
        }
      }
      G.pvpMatch = null; G.pvpState = 'idle'; G.enemies = [];
    }
    const pr = $('pvpResult'); if (pr) pr.classList.add('hidden');
    const ex = $('pvpExitBtn'); if (ex) ex.classList.add('hidden');
    G.pvpResultOpen = false;
    G.dead = false; G.deadTimer = 0; $('deathFx').classList.add('hidden');
  }
  function leavePvpToSafe() {
    stopPvpQueue(false);
    cleanupPvpOnLeave();
    computeHero();
    if (G.acc) { G.acc.hp = G.H.hpMax; G.acc.mp = G.H.mpMax; }
    loadZone('safe', 'pvp');
    G.player.x = safeReturnPos('pvp').x; G.player.y = safeReturnPos('pvp').y;
    $('bossBar').classList.add('hidden');
    flash(0.6); SFX.portal();
    toast('🏯 <b>김해 수련광장</b>으로 돌아왔습니다. PVP 전적이 저장되었습니다!', 'good', 2400);
    saveAcc();
  }
  function pvpRankList() {
    const pv = pvpData();
    const me = { name: '나 · ' + G.acc.name, rating: pv.rating, me: true, jobId: G.acc.nodeId, level: G.acc.level };
    // v8: 실제 Firebase 플레이어만 (AI·가짜 전설 없음)
    const players = (G.pvpRemote || []).filter(function (p) { return p && String(p.id) !== String(G.accountId); }).map(function (p) {
      return { name: p.name, rating: p.rating, real: true, jobId: p.jobId, level: p.level, id: p.id };
    });
    const all = players.concat([me]).sort(function (a, b) { return b.rating - a.rating; });
    const top = all.slice(0, 15);
    if (!top.some(function (x) { return x.me; })) top.push(me);
    return top;
  }

  /* =====================================================================
     v8: 지오메트릭스 (Geometry Dash-style) 대기 미니게임
     ===================================================================== */
  const GeoGame = (function () {
    let cv = null, g = null, raf = 0, running = false, last = 0;
    const S = { t: 0, y: 0, vy: 0, jumps: 0, onGround: true, canDouble: true, speed: 420, dist: 0, score: 0, best: 0, obs: [], nextObs: 560, trail: [], dead: false, deadT: 0, sparks: [], attempts: 0, W: 720, H: 360 };
    const GRAV = 2600, JUMP = -860, GROUND = 0.82;
    try { S.best = Number(localStorage.getItem('reboot_gimhae_geo_best') || 0) || 0; } catch (e) { }
    function reset() {
      S.t = 0; S.y = 0; S.vy = 0; S.onGround = true; S.canDouble = true; S.speed = 420; S.dist = 0; S.score = 0; S.obs = []; S.nextObs = 560; S.trail = []; S.sparks = []; S.dead = false; S.deadT = 0; S.attempts++;
    }
    function jump() {
      if (!running) return;
      if (S.dead) { if (S.deadT > 0.35) reset(); return; }
      if (S.onGround) { S.vy = JUMP; S.onGround = false; S.jumps++; S.sparks.push({ x: 120, y: 0, life: 0.3, t: 0 }); }
      else if (S.canDouble) { S.vy = JUMP * 0.86; S.canDouble = false; S.jumps++; S.sparks.push({ x: 120, y: 0, life: 0.25, t: 0 }); }
    }
    function start() {
      cv = $('geoCanvas'); if (!cv) return;
      g = cv.getContext('2d'); S.W = cv.width; S.H = cv.height;
      running = true; reset(); last = performance.now(); updateHud();
      if (!cv.__geoBound) {
        cv.__geoBound = true;
        cv.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
      }
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }
    function updateHud() {
      const sc = $('geoScore'); if (sc) setText(sc, String(Math.floor(S.score)));
      const bs = $('geoBest'); if (bs) setText(bs, '최고 ' + Math.floor(S.best));
    }
    function spawnObs() {
      const r = Math.random();
      const kind = r < 0.5 ? 'spike' : r < 0.82 ? 'block' : 'double';
      const w = kind === 'block' ? 50 : kind === 'double' ? 78 : 40, h = kind === 'block' ? 66 : kind === 'double' ? 46 : 46;
      S.obs.push({ x: S.W + 40, kind: kind, w: w, h: h, passed: false });
    }
    function loop(now) {
      if (!running) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000)); last = now;
      step(dt); draw();
      raf = requestAnimationFrame(loop);
    }
    function step(dt) {
      S.t += dt;
      if (S.dead) { S.deadT += dt; if (S.deadT > 1.2) reset(); updateHud(); return; }
      S.speed = Math.min(760, 420 + S.t * 14);
      const dx = S.speed * dt; S.dist += dx; S.score += dx * 0.02;
      S.vy += GRAV * dt; S.y += S.vy * dt;
      if (S.y >= 0) { S.y = 0; S.vy = 0; if (!S.onGround) { S.onGround = true; S.canDouble = true; } }
      else S.onGround = false;
      S.trail.push({ x: 120, y: S.y, life: 0.35 });
      if (S.trail.length > 30) S.trail.shift();
      for (let i = S.trail.length - 1; i >= 0; i--) { const tr = S.trail[i]; tr.life -= dt; tr.x -= dx; if (tr.life <= 0) S.trail.splice(i, 1); }
      for (let i = S.sparks.length - 1; i >= 0; i--) { const sp = S.sparks[i]; sp.t += dt; sp.x -= dx; if (sp.t >= sp.life) S.sparks.splice(i, 1); }
      S.nextObs -= dx;
      if (S.nextObs <= 0) {
        spawnObs();
        S.nextObs = Math.max(230, rand(330, 560) * (420 / S.speed) + 120);
        if (Math.random() < 0.26) S.obs.push({ x: S.W + 40 + rand(190, 250), kind: 'spike', w: 40, h: 46, passed: false });
      }
      for (let i = S.obs.length - 1; i >= 0; i--) {
        const o = S.obs[i]; o.x -= dx;
        if (!o.passed && o.x + o.w < 120 - 20) { o.passed = true; S.sparks.push({ x: 120, y: 0, life: 0.45, t: 0 }); }
        const top = -o.h;
        if (120 + 19 > o.x && 120 - 19 < o.x + o.w) {
          if (S.y > top + 6) { S.dead = true; S.deadT = 0; S.vy = -320; break; }
        }
        if (o.x < -140) S.obs.splice(i, 1);
      }
      if (S.score > S.best) { S.best = S.score; try { localStorage.setItem('reboot_gimhae_geo_best', String(Math.floor(S.best))); } catch (e) { } }
      updateHud();
    }
    function draw() {
      if (!g || !cv) return;
      const W = S.W, H = S.H, gy = Math.round(H * GROUND);
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#140c3a'); bg.addColorStop(0.55, '#2a1660'); bg.addColorStop(1, '#0a0620');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const off = (S.dist * 0.9) % 80;
      g.strokeStyle = 'rgba(120,200,255,0.16)'; g.lineWidth = 2;
      for (let x = -off; x < W + 80; x += 80) { g.beginPath(); g.moveTo(x, gy); g.lineTo(x - 130, H); g.stroke(); }
      for (let i = 1; i <= 4; i++) { const y = gy + (H - gy) * (i / 4); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const pulse = 0.5 + 0.5 * Math.sin(S.t * 6.2);
      g.fillStyle = 'rgba(255,120,200,' + (0.25 + pulse * 0.22) + ')'; g.fillRect(0, gy - 4, W, 6);
      g.fillStyle = '#0b0724'; g.fillRect(0, gy + 2, W, H - gy);
      g.strokeStyle = 'rgba(255,210,90,0.38)'; g.lineWidth = 3;
      for (let x = -(S.dist % 160); x < W + 160; x += 160) { g.beginPath(); g.moveTo(x, gy + 14); g.lineTo(x + 44, gy + 14); g.stroke(); }
      for (let i = 0; i < S.obs.length; i++) {
        const o = S.obs[i];
        g.save();
        const grad = g.createLinearGradient(0, gy - o.h, 0, gy);
        grad.addColorStop(0, '#ff7ad0'); grad.addColorStop(1, '#7a1a8a');
        g.fillStyle = grad; g.strokeStyle = '#fff'; g.lineWidth = 3;
        if (o.kind === 'spike') { g.beginPath(); g.moveTo(o.x, gy); g.lineTo(o.x + o.w / 2, gy - o.h); g.lineTo(o.x + o.w, gy); g.closePath(); g.fill(); g.stroke(); }
        else if (o.kind === 'double') {
          for (let k = 0; k < 2; k++) { const bx = o.x + k * 39; g.beginPath(); g.moveTo(bx, gy); g.lineTo(bx + 19.5, gy - o.h); g.lineTo(bx + 39, gy); g.closePath(); g.fill(); g.stroke(); }
        } else { g.fillRect(o.x, gy - o.h, o.w, o.h); g.strokeRect(o.x, gy - o.h, o.w, o.h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(o.x + 6, gy - o.h + 6, o.w - 12, 6); }
        g.restore();
      }
      for (let i = 0; i < S.trail.length; i++) { const tr = S.trail[i]; g.save(); g.globalAlpha = (tr.life / 0.35) * 0.38; g.fillStyle = '#7fe8ff'; g.fillRect(tr.x - 14, gy + tr.y - 40, 28, 28); g.restore(); }
      const py = gy + S.y - 44;
      g.save(); g.translate(120, py + 20);
      g.rotate(S.dead ? S.deadT * 9 : (S.onGround ? 0 : S.t * 7));
      const pg = g.createLinearGradient(-20, -20, 20, 20); pg.addColorStop(0, '#9ff3ff'); pg.addColorStop(1, '#3f8bff');
      g.fillStyle = pg; g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.fillRect(-20, -20, 40, 40); g.strokeRect(-20, -20, 40, 40);
      g.fillStyle = 'rgba(255,255,255,.78)'; g.fillRect(-11, -11, 9, 9);
      g.restore();
      for (let i = 0; i < S.sparks.length; i++) {
        const s = S.sparks[i]; g.save(); g.globalAlpha = Math.max(0, 1 - s.t / s.life);
        g.fillStyle = '#ffe066'; g.font = '900 22px sans-serif'; g.textAlign = 'center'; g.fillText('✦', s.x, gy - 54 - s.t * 50);
        g.restore();
      }
      if (S.dead) {
        g.fillStyle = 'rgba(255,60,90,' + Math.max(0, 0.42 - S.deadT * 0.35) + ')'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#fff'; g.font = '900 40px sans-serif'; g.textAlign = 'center'; g.fillText('GAME OVER', W / 2, H / 2 - 26);
        g.fillStyle = '#ffe066'; g.font = '800 20px sans-serif'; g.fillText('탭 / Space 로 다시 도전!', W / 2, H / 2 + 10);
      }
    }
    return { start: start, stop: stop, jump: jump, reset: reset, get running() { return running; }, get state() { return { running: running, score: Math.floor(S.score), best: Math.floor(S.best), jumps: S.jumps, dead: S.dead, attempts: S.attempts, speed: S.speed }; } };
  })();

  /* ----------------------------------------------------------- quests */
  function questAvailable() {
    const acc = G.acc; const done = acc.quest.doneIds || [];
    const out = []; const order = QUEST_ORDER;
    for (let i = 0; i < order.length; i++) {
      const id = order[i]; const q = QUEST_BY_ID[id]; if (!q) continue;
      if (id === acc.quest.activeId) continue;
      if (q.repeat) { if (done.indexOf('q4') >= 0 || done.some(function (x) { return String(x).indexOf('qr') === 0; })) out.push(q); } // v8.3: 반복 퀘스트는 스토리(q4) 완료 후 해금
      else {
        if (done.indexOf(id) >= 0) continue;
        if (i === 0) out.push(q);
        else if (done.indexOf(order[i - 1]) >= 0) out.push(q);
      }
    }
    return out;
  }
  function acceptQuest(id) {
    const acc = G.acc; const q = QUEST_BY_ID[id]; if (!q) return false;
    acc.quest.activeId = id; acc.quest.prog = 0;
    toast('📜 퀘스트 수락: <b>' + q.title + '</b><br>' + q.desc, 'gold', 2800);
    SFX.buy(); saveAcc(); return true;
  }
  function cancelQuest() {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId]; if (!q) return false;
    acc.quest.activeId = null; acc.quest.prog = 0;
    toast('❌ <b>' + q.title + '</b> 퀘스트를 취소했습니다. 왼쪽 HUD의 <b>🔄 퀘스트 다시받기</b>로 다시 받을 수 있어요!', 'bad', 2800);
    SFX.click(); saveAcc(); return true;
  }
  function acceptBestQuest() {
    const acc = G.acc; const cur = QUEST_BY_ID[acc.quest.activeId];
    if (cur && cur.repeat && acc.quest.prog >= cur.goal) { claimQuest(); return true; }
    const avail = questAvailable();
    if (!avail.length) { toast('받을 수 있는 퀘스트가 없습니다.', 'bad', 1600); SFX.deny(); return false; }
    const story = avail.find(function (x) { return !x.repeat; });
    const repeat = avail.find(function (x) { return x.repeat; });
    return acceptQuest((story || repeat || avail[0]).id);
  }
  function questAdd(type, amount) {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId];
    if (!q || q.type !== type) return;
    const before = acc.quest.prog; acc.quest.prog = Math.min(q.goal, before + amount);
    if (before < q.goal && acc.quest.prog >= q.goal) { toast('📜 퀘스트 완료! <b>' + q.title + '</b> — 왼쪽 HUD의 <b>✨ 완료! 눌러서 보상</b>을 누르거나 안내원에게 보고하세요!', 'gold', 3000); SFX.buy(); saveAcc(); }
  }
  function claimQuest() {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId];
    if (!q || acc.quest.prog < q.goal) return false;
    acc.gold += q.reward.gold;
    if (q.reward.items) for (const id in q.reward.items) acc.inv.potions[id] = (acc.inv.potions[id] || 0) + q.reward.items[id];
    if (q.reward.eggs) for (const id in q.reward.eggs) acc.inv.eggs[id] = (acc.inv.eggs[id] || 0) + q.reward.eggs[id];
    if (!acc.quest.doneIds.includes(q.id)) acc.quest.doneIds.push(q.id);
    let nextId = 'qr1';
    if (q.id === 'q1') nextId = 'q2'; else if (q.id === 'q2') nextId = 'q3'; else if (q.id === 'q3') nextId = 'q4'; else if (q.id === 'q4') nextId = 'q5';
    else if (q.id === 'q5') nextId = 'qr1'; else if (q.id === 'qr1') nextId = 'qr2'; else nextId = 'qr1';
    acc.quest.activeId = nextId; acc.quest.prog = 0;
    computeHero(); addExp(expNeed(acc.level) * q.reward.expLevels); SFX.levelup();
    toast('🎁 퀘스트 보상 획득! +' + fmtNum(q.reward.gold) + ' G · ' + q.rewardText.replace(/^[^·]*·\s*/, ''), 'gold', 3200);
    saveAcc(); return true;
  }

  /* -------------------------------------------------------- player acts */
  function aimDirection(target) {
    const p = G.player;
    if (target) { const tp = targetPoint(target.t, target.k); return Math.atan2(tp.y - (p.y - 26), tp.x - p.x); }
    return p.facing;
  }
  function doAttack() {
    const p = G.player; const H = G.H; const acc = G.acc;
    if (G.dead || p.dashT > 0 || G.modalOpen || G.dialogue) return;
    if (p.attackCd > 0) { if (!G.holdAtk) G.atkBuffer = 0.22; return; } // v8.3: 터치 연타 버퍼 — 쿨다운 중 탭해도 다음 공격으로 자동 연결
    const now = G.time;
    if (p.comboTimer <= 0) p.comboIdx = 0; else p.comboIdx = (p.comboIdx + 1) % 3;
    const combo = p.comboIdx;
    const spdBuff = now < G.buffs.spd.until ? 1 + G.buffs.spd.v : 1;
    const interval = 0.30 / (H.atkSpeed * spdBuff);
    p.attackCd = interval; p.comboTimer = 1.15;
    p.attackDur = Math.min(0.28, interval * 0.92); p.attackAnim = p.attackDur;
    G.lastAttackT = Date.now();
    if (G.pvpMatch) pvpSendState(true);
    const tgt = nearestTarget(p.x, p.y, 260, false);
    const dir = aimDirection(tgt);
    p.facing = dir; p.dir = Math.cos(dir) >= 0 ? 1 : -1;
    if (!tgt) p.lastMoveAngle = dir;
    const mult = [1.0, 1.12, 1.7][combo];
    const range = [158, 158, 186][combo];
    const arc = [1.4, 1.4, 2.5][combo];
    const color = (H.node.weapon && H.node.weapon.color) || H.node.color;
    SFX.slash();
    G.pending.push({ at: now + p.attackDur * 0.38, fn: function () {
      const targets = targetsInCone(p.x, p.y, dir, arc, range);
      targets.forEach(function (tg) { const r = rollDamage(mult, null); applyHit(tg, r.amount, r.crit, { dir: dir, color: '#fff36b', fxColor: color }, null); });
      addEffect({ kind: combo === 2 ? 'spin' : 'slash', x: p.x, y: p.y - 26, dir: dir, radius: range, arc: arc, color: color, dur: combo === 2 ? 0.32 : 0.24 });
      if (targets.length) addEffect({ kind: 'impact', x: p.x + Math.cos(dir) * range * 0.62, y: p.y - 30 + Math.sin(dir) * range * 0.4, dur: 0.24, color: color });
      if (combo === 2) shake(6);
    } });
  }
  function doDash() {
    const p = G.player;
    if (G.dead || p.dashCd > 0 || p.dashT > 0 || G.modalOpen || G.dialogue) return;
    const mv = inputVector(); let ang = p.facing;
    if (mv.x || mv.y) ang = Math.atan2(mv.y, mv.x);
    p.dashT = 0.17; p.dashVx = Math.cos(ang) * 860; p.dashVy = Math.sin(ang) * 860; p.dashCd = 1.25;
    p.invulnT = Math.max(p.invulnT, 0.34); p.dir = Math.cos(ang) >= 0 ? 1 : -1;
    G.lastSkill = { k: 'dash', n: '구르기', t: Date.now() }; G.lastAttackT = Date.now();
    if (G.pvpMatch) pvpSendState(true);
    SFX.dash();
    addEffect({ kind: 'dash', x1: p.x, y1: p.y, x2: p.x + Math.cos(ang) * 150, y2: p.y + Math.sin(ang) * 150, color: '#bfe8ff', dur: 0.32 });
    burst(p.x, p.y - 18, '#d6f0ff', 8, 140, 6);
  }
  function quickPotion() {
    const acc = G.acc; const p = G.player;
    if (G.dead || p.potionCd > 0) return;
    let id = acc.quickPotion;
    if (!id || !(acc.inv.potions[id] > 0) || POTION_BY_ID[id].kind !== 'hp') id = ['hp1', 'hp2'].find(function (k) { return (acc.inv.potions[k] || 0) > 0; });
    if (!id) { toast('HP 물약이 없습니다! 수련광장의 초롱 약초방에서 구매하세요.', 'bad'); SFX.deny(); return; }
    usePotion(id); p.potionCd = 0.55;
  }
  function usePotion(id) {
    const acc = G.acc; const H = G.H; const p = G.player;
    const def = POTION_BY_ID[id]; if (!def) return false;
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
      acc.inv.potions[id]--; G.buffs[def.buff] = { v: def.value, until: G.time + def.duration };
      addEffect({ kind: 'spark', x: p.x, y: p.y - 50, color: def.color, radius: 60, dur: 0.35, seed: Math.random() * 6 });
      burst(p.x, p.y - 40, def.color, 14, 200, 7);
      toast((def.buff === 'atk' ? '💪 공격력' : '💨 이동·공격 속도') + ' +' + Math.round(def.value * 100) + '% (' + def.duration + '초)', 'good', 2000); SFX.potion();
    }
    saveAcc(); return true;
  }
  
  /* v8.4: 스킬 버튼 거부 피드백 — MP 부족 시 파란 섬광, 쿨다운 중에는 짧은 흔들림 */
  function skillDenyPulse(slot, reason) {
    const btn = $(slot === 'q' ? 'btnQ' : slot === 'w' ? 'btnW' : 'btnE');
    if (btn) {
      const cls = reason === 'mp' ? 'mpflash' : reason === 'cd' ? 'cdfail' : 'lockflash';
      btn.classList.remove('mpflash', 'cdfail', 'lockflash'); void btn.offsetWidth; btn.classList.add(cls);
      clearTimeout(btn.__denyT); btn.__denyT = setTimeout(function () { btn.classList.remove('mpflash', 'cdfail', 'lockflash'); }, 650);
    }
    /* v8.4: 버튼 위에 떠오르는 짧은 알약 안내 — 다른 버튼에 가려지지 않는다 */
    const nt = $('skillNotice');
    if (nt && btn) {
      nt.textContent = reason === 'mp' ? '💧 MP 부족!' : reason === 'cd' ? '⏳ 쿨다운 중' : '🔒 아직 잠김';
      nt.classList.toggle('cd', reason !== 'mp');
      nt.style.left = (btn.offsetLeft + btn.offsetWidth / 2) + 'px';
      nt.style.top = (btn.offsetTop - 8) + 'px';
      nt.classList.remove('hidden'); nt.style.animation = 'none'; void nt.offsetWidth; nt.style.animation = '';
      clearTimeout(nt.__t); nt.__t = setTimeout(function () { nt.classList.add('hidden'); }, 760);
    }
    G.lastSkillDeny = { slot: slot, reason: reason, at: Date.now(), time: G.time }; G.skillDenyCount = (G.skillDenyCount || 0) + 1;
  }
  function castSkill(slot) {
    const p = G.player; const acc = G.acc; const H = G.H;
    if (G.dead || G.modalOpen || G.dialogue) return;
    const idx = slot === 'q' ? 0 : slot === 'w' ? 1 : 2;
    const sk = H.node.skills[idx];
    if (!sk) { skillDenyPulse(slot, 'locked'); toast('Lv.' + (CFG.ADV_LEVELS[H.node.stage] || 20) + ' 전직 후 해금되는 스킬입니다!', 'bad', 1600); return; }
    if (p.cds[slot] > 0 || p.dashT > 0) { skillDenyPulse(slot, 'cd'); return; }
    if (acc.mp < sk.mp) { skillDenyPulse(slot, 'mp'); toast('💧 MP가 부족합니다! (필요 MP ' + sk.mp + ' · 현재 ' + fmtNum(Math.floor(acc.mp)) + ')', 'bad', 1400); SFX.deny(); return; }
    const now = G.time; acc.mp -= sk.mp;
    p.cds[slot] = sk.cd * (now < G.buffs.spd.until ? 0.9 : 1);
    p.attackDur = 0.26; p.attackAnim = 0.26;
    const tgt = nearestTarget(p.x, p.y, Math.max(sk.range || 0, 460), true);
    const dir = aimDirection(tgt);
    p.facing = dir; p.dir = Math.cos(dir) >= 0 ? 1 : -1;
    executeSkill(sk, dir, tgt); tutorialEvent('skill', 1); saveAcc();
    if (G.pvpMatch) notifyPvpSkill(sk, dir);
    G.lastSkill = { k: slot, n: sk.name, t: Date.now() }; G.lastAttackT = Date.now();
  }
  function executeSkill(sk, dir, primary) {
    const p = G.player; const now = G.time;
    const ox = p.x, oyBase = p.y - 26; const t = sk.type;
    const fxOn = G.settings.fx > 0.05;
    if (fxOn) {
      addDecal({ kind: 'rune', x: p.x, y: p.y, radius: Math.max(52, Math.min(118, (sk.radius || sk.range || 90) * 0.5)), color: sk.color, dur: 0.85, rot: dir });
      addEffect({ kind: 'spellCircle', x: p.x, y: p.y - 6, radius: Math.max(44, Math.min(100, (sk.radius || 90) * 0.5)), color: sk.color, dur: 0.46 });
    }
    const selfTargets = function () { const tp = targetPoint(primary.t, primary.k); return { x: tp.x, y: tp.y }; };
    if (t === 'slash' || t === 'uppercut') {
      const targets = targetsInCone(ox, p.y, dir, sk.arc, sk.range);
      if (t === 'slash') {
        addEffect({ kind: 'slash', x: ox, y: oyBase, dir: dir, radius: sk.range, arc: sk.arc, color: sk.color, dur: 0.30 });
        G.pending.push({ at: now + 0.06, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
      } else {
        addEffect({ kind: 'uppercut', x: ox, y: oyBase, dir: dir, radius: sk.range + 30, color: sk.color, dur: 0.36 });
        G.pending.push({ at: now + 0.07, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
        shake(8);
      }
    } else if (t === 'multi') {
      const dur = sk.hits >= 8 ? 0.62 : sk.hits >= 5 ? 0.42 : 0.34; const gap = dur / sk.hits;
      for (let i = 0; i < sk.hits; i++) {
        const d2 = dir + rand(-0.18, 0.18);
        G.pending.push({ at: now + i * gap, fn: function () {
          const targets = targetsInCone(p.x, p.y, dir, sk.arc, sk.range + rand(-6, 14));
          targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); });
          addEffect({ kind: 'slash', x: p.x, y: p.y - 26, dir: d2, radius: sk.range * rand(0.82, 1.06), arc: sk.arc * 0.75, color: i % 2 ? '#ffffff' : sk.color, dur: 0.22 });
          if (i === sk.hits - 1) { addEffect({ kind: 'impact', x: p.x + Math.cos(dir) * sk.range * 0.6, y: p.y - 30 + Math.sin(dir) * sk.range * 0.4, dur: 0.26, color: sk.color }); shake(7); }
        } });
      }
    } else if (t === 'spin') {
      const targets = targetsInCircle(p.x, p.y - 26, sk.radius);
      addEffect({ kind: 'spin', x: p.x, y: p.y - 26, dir: dir, radius: sk.radius, color: sk.color, dur: 0.42 });
      if (fxOn) addDecal({ kind: 'rune', x: p.x, y: p.y, radius: sk.radius * 0.72, color: sk.color, dur: 1.5 });
      G.pending.push({ at: now + 0.08, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - (p.y - 26), targetPoint(tg.t, tg.k).x - p.x), fxColor: sk.color }, sk); }); } });
      shake(6); burst(p.x, p.y - 20, sk.color, 14, 240, 7, true);
    } else if (t === 'wave') {
      const targets = targetsInCone(ox, p.y, dir, sk.arc, sk.range);
      addEffect({ kind: 'wave', x: ox, y: oyBase, dir: dir, range: sk.range, arc: sk.arc, color: sk.color, dur: 0.42 });
      G.pending.push({ at: now + 0.12, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
    } else if (t === 'beam') {
      const ex = ox + Math.cos(dir) * sk.length, ey = p.y - 26 + Math.sin(dir) * sk.length;
      const targets = targetsOnLine(ox, p.y - 26, ex, ey, sk.width);
      addEffect({ kind: 'beam', x: ox, y: oyBase, dir: dir, length: sk.length, width: sk.width, color: sk.color, dur: 0.46 });
      const hits = sk.hits || 1;
      for (let h = 0; h < hits; h++) G.pending.push({ at: now + 0.06 + h * 0.08, fn: function () { targets.forEach(function (tg) { if (tg.k === 'enemy' && (tg.t.deadT > 0 || tg.t.hp <= 0)) return; const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
      shake(10);
    } else if (t === 'nova') {
      const targets = targetsInCircle(p.x, p.y - 26, sk.radius);
      addEffect({ kind: 'nova', x: p.x, y: p.y - 10, radius: sk.radius, color: sk.color, dur: 0.56 });
      if (fxOn) addDecal({ kind: 'scorch', x: p.x, y: p.y, radius: sk.radius * 0.78, color: sk.color, dur: 5.2 });
      G.pending.push({ at: now + 0.07, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - (p.y - 26), targetPoint(tg.t, tg.k).x - p.x), fxColor: sk.color }, sk); }); } });
      shake(11); burst(p.x, p.y - 20, sk.color, 30, 360, 9, true); SFX.boom();
    } else if (t === 'aoe') {
      let tx, ty;
      if (primary) { const tp = selfTargets(); tx = tp.x; ty = tp.y; } else { tx = ox + Math.cos(dir) * 150; ty = p.y + Math.sin(dir) * 120; }
      addEffect({ kind: 'aoe', x: ox, y: oyBase, tx: tx, ty: ty, radius: sk.radius, color: sk.color, dur: 0.58, seed: Math.random() * 6 });
      G.pending.push({ at: now + 0.2, fn: function () {
        const targets = targetsInCircle(tx, ty, sk.radius);
        targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - ty, targetPoint(tg.t, tg.k).x - tx), fxColor: sk.color }, sk); });
        if (fxOn) addDecal({ kind: 'scorch', x: tx, y: ty, radius: sk.radius * 0.78, color: sk.color, dur: 6.2 });
        burst(tx, ty, sk.color, 26, 380, 9, true); addEffect({ kind: 'impact', x: tx, y: ty, dur: 0.34, color: sk.color });
        shake(12); SFX.boom();
      } });
    } else if (t === 'projectile') {
      let tx, ty;
      if (primary) { const tp = selfTargets(); tx = tp.x; ty = tp.y; } else { tx = ox + Math.cos(dir) * 280; ty = p.y - 26 + Math.sin(dir) * 280; }
      G.shots.push({ x: ox, y: oyBase, sx: ox, sy: oyBase, tx: tx, ty: ty, speed: 900, r: 18, color: sk.color, sk: sk, dir: dir, hitIds: {}, travel: 0, pierceLeft: sk.pierce || 0, exploded: false });
      addEffect({ kind: 'spark', x: ox + Math.cos(dir) * 30, y: oyBase + Math.sin(dir) * 30, color: sk.color, radius: 40, dur: 0.2, seed: Math.random() * 6 });
    } else if (t === 'chain') {
      const start = primary || nearestTarget(p.x, p.y, sk.range, true);
      if (!start) { addEffect({ kind: 'spark', x: ox + Math.cos(dir) * 60, y: oyBase + Math.sin(dir) * 60, color: sk.color, radius: 70, dur: 0.3, seed: 2 }); return; }
      const points = [{ x: p.x, y: p.y }]; const hitSet = new Set(); let cur = start;
      for (let i = 0; i < sk.targets && cur; i++) {
        hitSet.add(cur.t); points.push({ x: cur.t.x, y: cur.t.y });
        let bn = null, bd = 260;
        forEachTarget(function (t2, k2) { if (hitSet.has(t2)) return; const tp = targetPoint(t2, k2); const d = dist2(tp.x, tp.y, cur.t.x, cur.t.y); if (d < bd) { bd = d; bn = { t: t2, k: k2 }; } });
        cur = bn;
      }
      addEffect({ kind: 'chain', points: points, color: sk.color, dur: 0.38 });
      const hitList = Array.from(hitSet);
      G.pending.push({ at: now + 0.06, fn: function () { hitList.forEach(function (t2) { const tg = { t: t2, k: (G.zoneKind === 'safe' && G.dummies.indexOf(t2) >= 0) ? 'dummy' : 'enemy' }; const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); } });
    } else if (t === 'meteors') {
      const spots = []; const others = [];
      forEachTarget(function (t2, k2) { others.push({ t: t2, k: k2 }); });
      if (primary) { const tp = selfTargets(); spots.push({ x: tp.x, y: tp.y }); }
      for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = others[i]; others[i] = others[j]; others[j] = tmp; }
      for (let i = 0; i < others.length && spots.length < sk.count; i++) {
        const tp = targetPoint(others[i].t, others[i].k);
        if (Math.hypot(tp.x - p.x, tp.y - p.y) > (sk.range || 460) + 40) continue;
        if (spots.some(function (s) { return Math.hypot(s.x - tp.x, s.y - tp.y) < 40; })) continue;
        spots.push({ x: tp.x, y: tp.y });
      }
      while (spots.length < sk.count) { const a = Math.random() * Math.PI * 2, rd = rand(60, 260); spots.push({ x: clamp(p.x + Math.cos(a) * rd, 40, G.zone.w - 40), y: clamp(p.y + Math.sin(a) * rd * 0.7, 60, G.zone.h - 40) }); }
      spots.forEach(function (s, i) {
        const dly = i * 0.13;
        addEffect({ kind: 'meteor', tx: s.x, ty: s.y, radius: sk.radius, color: sk.color, dur: 0.62, t: -dly, seed: Math.random() * 6 });
        G.pending.push({ at: now + dly + 0.28, fn: function () {
          const targets = targetsInCircle(s.x, s.y, sk.radius);
          targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(targetPoint(tg.t, tg.k).y - s.y, targetPoint(tg.t, tg.k).x - s.x), fxColor: sk.color }, sk); });
          if (fxOn) addDecal({ kind: 'scorch', x: s.x, y: s.y, radius: sk.radius * 0.82, color: sk.color, dur: 5.5 });
          burst(s.x, s.y, sk.color, 18, 320, 8, true); SFX.boom(); shake(8);
        } });
      });
    } else if (t === 'dashStrike') {
      const ex = ox + Math.cos(dir) * sk.length, ey = p.y + Math.sin(dir) * sk.length;
      const targets = targetsOnLine(ox, p.y - 26, ex, ey - 26, sk.width);
      addEffect({ kind: 'dash', x1: ox, y1: p.y, x2: ex, y2: ey, color: sk.color, dur: 0.34 });
      G.pending.push({ at: now + 0.08, fn: function () { targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: dir, fxColor: sk.color }, sk); }); shake(8); } });
      p.dashT = 0.15; p.dashVx = (ex - ox) / 0.15; p.dashVy = (ey - p.y) / 0.15; p.invulnT = Math.max(p.invulnT, 0.25);
      burst(ox, p.y - 20, sk.color, 10, 200, 7);
    } else if (t === 'ruyiSlam') {
      /* 제천대성: 여의봉이 하늘 끝까지 뻗었다가 지면을 내려찍는 신축 강타 */
      let tx, ty;
      if (primary) { const tp = targetPoint(primary.t, primary.k); tx = tp.x; ty = tp.y + 26; }
      else { tx = ox + Math.cos(dir) * Math.min(sk.range || 320, 320); ty = p.y + Math.sin(dir) * Math.min(sk.range || 320, 320) * 0.72; }
      tx = clamp(tx, 90, G.zone.w - 90); ty = clamp(ty, 100, G.zone.h - 60);
      const dlyS = sk.delay || 0.24;
      addEffect({ kind: 'ruyiSlam', x: tx, y: ty, radius: sk.radius, color: sk.color, dur: 0.66 });
      addEffect({ kind: 'telegraphCircle', x: tx, y: ty, radius: sk.radius, dur: dlyS, color: sk.color, t: 0 });
      G.pending.push({ at: now + dlyS, fn: function () {
        const targets = targetsInCircle(tx, ty, sk.radius);
        targets.forEach(function (tg) { const tp2 = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp2.y - (p.y - 26), tp2.x - p.x), fxColor: sk.color }, sk); });
        if (fxOn) addDecal({ kind: 'scorch', x: tx, y: ty, radius: sk.radius * 0.85, color: '#ff5c2a', dur: 5.5 });
        burst(tx, ty - 10, sk.color, 26, 380, 9, true); burst(tx, ty - 10, '#ff5c2a', 16, 260, 8, false);
        addEffect({ kind: 'impact', x: tx, y: ty - 20, dur: 0.34, color: sk.color });
        shake(16); SFX.boom();
      } });
    } else if (t === 'clones') {
      /* 제천대성: 분신들이 사방에서 동시에 여의봉을 내리치는 분신술 */
      let cx, cy;
      if (primary) { const tp = targetPoint(primary.t, primary.k); cx = tp.x; cy = tp.y + 20; }
      else { cx = ox + Math.cos(dir) * 170; cy = p.y + Math.sin(dir) * 110; }
      cx = clamp(cx, 110, G.zone.w - 110); cy = clamp(cy, 120, G.zone.h - 80);
      const hitsN = Math.max(2, sk.hits || 5);
      for (let i = 0; i < hitsN; i++) {
        const ang = dir + (i / hitsN) * Math.PI * 2 + 0.35;
        const sx = clamp(cx + Math.cos(ang) * (sk.radius * 0.6), 80, G.zone.w - 80), sy = clamp(cy + Math.sin(ang) * (sk.radius * 0.42), 90, G.zone.h - 60);
        const dlyC = 0.04 + i * 0.085;
        G.pending.push({ at: now + dlyC, fn: function () {
          addEffect({ kind: 'cloneStrike', x: sx, y: sy, tx: cx + Math.cos(ang + Math.PI) * 24, ty: cy + Math.sin(ang + Math.PI) * 14, color: sk.color, dur: 0.38 });
          addEffect({ kind: 'slash', x: cx, y: cy - 20, dir: ang + Math.PI, radius: sk.radius * 0.52, arc: 1.7, color: i % 2 ? '#fff6c2' : sk.color, dur: 0.26 });
          const targets = targetsInCircle(cx, cy - 20, sk.radius);
          targets.forEach(function (tg) { const tp = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp.y - cy, tp.x - cx), fxColor: sk.color }, sk); });
          if (i % 2 === 0) shake(5);
          burst(cx, cy - 20, sk.color, 8, 220, 6, true);
        } });
      }
    } else if (t === 'fireTornado') {
      /* 제천대성: 근두운 화염 회오리 — 3연속 회전 타격 */
      addEffect({ kind: 'fireTornado', x: p.x, y: p.y, radius: sk.radius, color: sk.color, dur: 0.9 });
      if (fxOn) addDecal({ kind: 'scorch', x: p.x, y: p.y, radius: sk.radius * 0.6, color: '#ff5c2a', dur: 4.2 });
      for (let i = 0; i < 3; i++) {
        G.pending.push({ at: now + 0.12 + i * 0.22, fn: function () {
          const targets = targetsInCircle(p.x, p.y - 10, sk.radius * (0.78 + i * 0.11));
          targets.forEach(function (tg) { const tp = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult / 3, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp.y - (p.y - 26), tp.x - p.x), fxColor: sk.color }, sk); });
          if (i === 1) { shake(8); burst(p.x, p.y - 20, sk.color, 16, 300, 8, true); }
        } });
      }
    } else if (t === 'fireBurst') {
      /* 제천대성: 화안금정 폭발 — 금빛 화안이 모였다가 대폭발 */
      let tx, ty;
      if (primary) { const tp = targetPoint(primary.t, primary.k); tx = tp.x; ty = tp.y + 26; }
      else { tx = ox + Math.cos(dir) * Math.min(sk.range || 300, 330); ty = p.y + Math.sin(dir) * Math.min(sk.range || 300, 330) * 0.75; }
      tx = clamp(tx, 90, G.zone.w - 90); ty = clamp(ty, 110, G.zone.h - 60);
      addEffect({ kind: 'fireBurst', x: tx, y: ty, radius: sk.radius, color: sk.color, dur: 0.78 });
      G.pending.push({ at: now + 0.27, fn: function () {
        const targets = targetsInCircle(tx, ty, sk.radius);
        targets.forEach(function (tg) { const tp = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp.y - ty, tp.x - tx), fxColor: sk.color }, sk); });
        if (fxOn) addDecal({ kind: 'scorch', x: tx, y: ty, radius: sk.radius * 0.9, color: '#ff5c2a', dur: 7 });
        addEffect({ kind: 'ringShock', x: tx, y: ty, r: 30, maxR: sk.radius * 1.25, color: '#ffd24a', width: 46, dur: 0.5, t: 0 });
        burst(tx, ty - 10, '#ff7a2a', 30, 440, 10, true); burst(tx, ty - 10, '#ffe066', 20, 300, 8, false);
        shake(18); flash(0.18); SFX.boom();
      } });
    } else if (t === 'heavenBolts') {
      /* 옥황상제: 하늘에서 내리꽂히는 다중 천벌 벼락 */
      let cx, cy;
      if (primary) { const tp = targetPoint(primary.t, primary.k); cx = tp.x; cy = tp.y + 26; }
      else { cx = ox + Math.cos(dir) * 270; cy = p.y + Math.sin(dir) * 200; }
      cx = clamp(cx, 90, G.zone.w - 90); cy = clamp(cy, 110, G.zone.h - 60);
      const n = Math.max(1, sk.count || 4);
      const others = []; forEachTarget(function (t2, k2) { if (primary && t2 === primary.t) return; const tp = targetPoint(t2, k2); if (Math.hypot(tp.x - cx, tp.y - cy) < (sk.range || 480)) others.push(tp); });
      const spots = [{ x: cx, y: cy }];
      for (let i = 1; i < n; i++) {
        if (others.length && i - 1 < others.length && Math.random() < 0.75) spots.push({ x: others[i - 1].x, y: others[i - 1].y + 24 });
        else { const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2), rd = rand(95, 195); spots.push({ x: clamp(cx + Math.cos(a) * rd, 90, G.zone.w - 90), y: clamp(cy + Math.sin(a) * rd * 0.72, 110, G.zone.h - 60) }); }
      }
      spots.forEach(function (sp2, i) {
        const dlyB = 0.18 + i * 0.08;
        addEffect({ kind: 'telegraphCircle', x: sp2.x, y: sp2.y, radius: sk.radius, dur: dlyB, color: sk.color, t: 0 });
        G.pending.push({ at: now + dlyB, fn: function () {
          addEffect({ kind: 'heavenBolt', x: sp2.x, y: sp2.y, radius: sk.radius, color: sk.color, dur: 0.44 });
          const targets = targetsInCircle(sp2.x, sp2.y, sk.radius);
          targets.forEach(function (tg) { const tp = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp.y - sp2.y, tp.x - sp2.x), fxColor: sk.color }, sk); });
          burst(sp2.x, sp2.y - 10, sk.color, 10, 260, 7, true);
          shake(7); SFX.boom();
        } });
      });
    } else if (t === 'jadeSeal') {
      /* 옥황상제: 거대 옥새 + 천명 마법진 소환 폭발 */
      let tx, ty;
      if (primary) { const tp = targetPoint(primary.t, primary.k); tx = tp.x; ty = tp.y + 26; }
      else { tx = ox + Math.cos(dir) * 200; ty = p.y + Math.sin(dir) * 150; }
      tx = clamp(tx, 100, G.zone.w - 100); ty = clamp(ty, 130, G.zone.h - 60);
      addEffect({ kind: 'jadeSeal', x: tx, y: ty, radius: sk.radius, color: sk.color, dur: 0.9 });
      G.pending.push({ at: now + 0.42, fn: function () {
        const targets = targetsInCircle(tx, ty, sk.radius);
        targets.forEach(function (tg) { const tp = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp.y - ty, tp.x - tx), fxColor: sk.color }, sk); });
        if (fxOn) addDecal({ kind: 'rune', x: tx, y: ty, radius: sk.radius * 0.78, color: sk.color, dur: 6 });
        addEffect({ kind: 'ringShock', x: tx, y: ty, r: 30, maxR: sk.radius * 1.3, color: sk.color, width: 48, dur: 0.55, t: 0 });
        burst(tx, ty - 20, '#9ff6ff', 30, 420, 9, true); burst(tx, ty - 20, '#ffffff', 16, 280, 7, false);
        shake(16); SFX.boom();
      } });
    } else if (t === 'starRay') {
      /* 옥황상제: 성좌 정렬 + 천상 광선 다중 심판 */
      let cx, cy;
      if (primary) { const tp = targetPoint(primary.t, primary.k); cx = tp.x; cy = tp.y + 26; }
      else { cx = ox + Math.cos(dir) * 290; cy = p.y + Math.sin(dir) * 220; }
      cx = clamp(cx, 100, G.zone.w - 100); cy = clamp(cy, 140, G.zone.h - 60);
      const n = Math.max(1, sk.count || 3);
      const others = []; forEachTarget(function (t2, k2) { if (primary && t2 === primary.t) return; const tp = targetPoint(t2, k2); if (Math.hypot(tp.x - cx, tp.y - cy) < (sk.range || 520)) others.push(tp); });
      const spots = [{ x: cx, y: cy }];
      for (let i = 1; i < n; i++) {
        if (others.length && i - 1 < others.length && Math.random() < 0.7) spots.push({ x: others[i - 1].x, y: others[i - 1].y + 24 });
        else { const a = (i / n) * Math.PI * 2 + rand(-0.15, 0.15), rd = rand(125, 245); spots.push({ x: clamp(cx + Math.cos(a) * rd, 100, G.zone.w - 100), y: clamp(cy + Math.sin(a) * rd * 0.7, 140, G.zone.h - 60) }); }
      }
      if (fxOn && spots.length > 1) addEffect({ kind: 'constellation', points: spots, color: sk.color, dur: 0.75 });
      spots.forEach(function (sp2, i) {
        const dlyR = 0.22 + i * 0.07;
        addEffect({ kind: 'telegraphCircle', x: sp2.x, y: sp2.y, radius: sk.radius, dur: dlyR, color: sk.color, t: 0 });
        G.pending.push({ at: now + dlyR, fn: function () {
          addEffect({ kind: 'starRay', x: sp2.x, y: sp2.y, radius: sk.radius, color: sk.color, dur: 0.56 });
          const targets = targetsInCircle(sp2.x, sp2.y, sk.radius);
          targets.forEach(function (tg) { const tp = targetPoint(tg.t, tg.k); const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: Math.atan2(tp.y - sp2.y, tp.x - sp2.x), fxColor: sk.color }, sk); });
          burst(sp2.x, sp2.y - 20, '#ffffff', 12, 280, 7, true);
          shake(8);
        } });
      });
    }
    if (sk.healPct) healPlayer(sk.healPct);
    if (sk.shieldPct) addShield(sk.shieldPct, sk.buffDur || 6);
    if (sk.atkBuff) { G.buffs.atk = { v: Math.max(G.buffs.atk.v, sk.atkBuff), until: Math.max(G.buffs.atk.until, now + (sk.buffDur || 8)) }; toast('🔥 공격력 폭주 +' + Math.round(sk.atkBuff * 100) + '%!', 'gold', 1800); }
    const _H = G.H || {};
    const _wk = (_H.node && _H.node.weapon && _H.node.weapon.kind) || 'sword';
    SFX.skill(t, _wk, (_H.node && _H.node.special) || (G.acc && G.acc.nodeId));
  }
  function updateShots(dt) {
    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i]; const sk = s.sk;
      const dx = s.tx - s.x, dy = s.ty - s.y; const d = Math.hypot(dx, dy); const step = s.speed * dt;
      s.travel += step;
      if (d <= step + 4) {
        const targets = targetsInCircle(s.tx, s.ty, sk.radius);
        targets.forEach(function (tg) { const r = rollDamage(sk.mult, sk); applyHit(tg, r.amount, r.crit, { dir: s.dir, fxColor: sk.color }, sk); });
        addEffect({ kind: 'impact', x: s.tx, y: s.ty, dur: 0.3, color: sk.color });
        addEffect({ kind: 'aoe', x: s.tx, y: s.ty, tx: s.tx, ty: s.ty, radius: sk.radius, color: sk.color, dur: 0.3, t: 0.18, seed: Math.random() * 6 });
        addDecal({ kind: 'scorch', x: s.tx, y: s.ty, radius: (sk.radius || 80) * 0.72, color: sk.color, dur: 4.8 });
        burst(s.tx, s.ty, sk.color, 18, 320, 8, true); shake(6); SFX.boom(); G.shots.splice(i, 1); continue;
      }
      s.x += (dx / d) * step; s.y += (dy / d) * step;
      if (s.travel % 60 < step) addEffect({ kind: 'spark', x: s.x, y: s.y, color: sk.color, radius: 22, dur: 0.2, seed: Math.random() * 6 });
      if (s.travel > 1000) G.shots.splice(i, 1);
    }
  }

  /* --------------------------------------------------------- enemy AI */
  function enrageMul(e) { return e.def.tier === 'boss' ? (e.phase >= 4 ? 1.45 : e.phase === 3 ? 1.25 : e.phase === 2 ? 1.12 : 1) : e.def.pvp ? 1 : 1; }
  /* v8.6: 보스 어그로 거리 — 현재 화면 세로 크기에 맞춰 보스가 화면에 보이는 거리에서만 깨어난다 */
  function bossAggroRange() {
    const vh = (typeof R !== 'undefined' && R && R.viewH) ? R.viewH : 600;
    return clamp(vh * (CFG.BOSS_AGGRO_VIEW || 0.55), CFG.BOSS_AGGRO_MIN || 300, CFG.BOSS_AGGRO_MAX || 620);
  }
  function damagePlayer(raw, opts) {
    const acc = G.acc; const H = G.H; const p = G.player;
    if (G.dead) return;
    if (p.invulnT > 0) { popup(p.x + rand(-10, 10), p.y - 120, 'MISS', '#bfe8ff', 24, false, null, { dur: 0.6, rise: 40 }); return; }
    opts = opts || {};
    let dmg = raw * (100 / (100 + H.def));
    if (p.shield > 0) { const ab = Math.min(p.shield, dmg); p.shield -= ab; dmg -= ab; if (p.shield <= 0) { p.shield = 0; addEffect({ kind: 'impact', x: p.x, y: p.y - 40, dur: 0.3, color: '#bfe8ff' }); } }
    dmg = Math.max(1, Math.round(dmg));
    if (dmg > 0) {
      acc.hp -= dmg;
      popup(p.x + rand(-14, 14), p.y - 112, '-' + fmtNum(dmg), '#ff5c6c', opts.big ? 36 : 28, false, null, { dur: 0.8, rise: 60, stroke: '#3a0a10' });
      p.hurtT = 0.3; p.invulnT = Math.max(p.invulnT, 0.22); G.lastHurt = G.time;
      shake(opts.shake || 6); SFX.hurt();
      /* v8.3: 모바일 햅틱 — 피격 시 짧은 진동 */
      if (navigator.vibrate && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) { try { navigator.vibrate(opts.big ? 34 : 16); } catch (e) { /* ignore */ } }
      if (acc.hp <= 0) { acc.hp = 0; playerDie(); }
    }
  }
  function playerDie() {
    const acc = G.acc; const p = G.player;
    if (G.zoneKind === 'pvp' && G.pvpMatch) { finishPvpMatch(false, '상대에게 패배했습니다…'); }
    else if (G.zoneKind === 'pvp') pvpDefeat();
    G.dead = true; G.deadTimer = 1.7; acc.stats.deaths++;
    $('deathFx').classList.remove('hidden');
    const sub = document.querySelector('.death-sub'); if (sub) sub.textContent = G.zoneKind === 'pvp' ? '아레나에서 다시 일어난다' : (G.zoneKind === 'final' ? '수련광장에서 다시 일어난다 (최종 결전지는 다시 도전!)' : '김해 수련광장에서 다시 일어난다');
    SFX.death(); burst(p.x, p.y - 40, '#ff8fa3', 20, 240, 8); saveAcc();
  }
  function revivePlayer() {
    const acc = G.acc;
    G.dead = false; G.deadTimer = 0; computeHero();
    acc.hp = G.H.hpMax; acc.mp = Math.round(G.H.mpMax * 0.6);
    G.buffs = { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } };
    $('deathFx').classList.add('hidden');
    if (G.zoneKind === 'pvp') { flash(0.6); leavePvpToSafe(true); }
    else { loadZone('safe'); G.player.x = G.zone.playerSpawn.x; G.player.y = G.zone.playerSpawn.y; flash(0.6); toast('💫 김해 수련광장에서 다시 일어났습니다. HP가 회복되었어요.', 'good', 2600); }
    /* v8.4: 부활 직후 1.8초 무적 — 보스·엘리트 구역에서 즉사하지 않도록 */
    const grace = CFG.REVIVE_INVULN || 1.8;
    G.player.invulnT = Math.max(G.player.invulnT || 0, grace);
    G.player.hurtT = 0;
    G.reviveGraceUntil = G.time + grace; G.reviveCount = (G.reviveCount || 0) + 1;
    addEffect({ kind: 'ringShock', x: G.player.x, y: G.player.y, r: 20, maxR: 170, color: '#ffe066', width: 30, dur: 0.45, t: 0 });
    addEffect({ kind: 'spark', x: G.player.x, y: G.player.y - 50, color: '#ffe066', radius: 90, dur: 0.45, seed: Math.random() * 6 });
    popup(G.player.x, G.player.y - 128, '무적 ' + grace.toFixed(1) + '초!', '#ffe066', 28, false, null, { dur: 1.2, rise: 50 });
    toast('🛡️ 부활 무적 <b>' + grace.toFixed(1) + '초</b> — 잠시 동안 어떤 공격도 통하지 않아요!', 'good', 2200);
    saveAcc();
  }

  /* ---- shared boss hazard helpers */
  function spawnTelegraphCircle(x, y, R, dmg, delay, color) {
    addEffect({ kind: 'telegraphCircle', x: x, y: y, radius: R, dur: delay, color: color || '#ff3b5c', t: 0 });
    G.pending.push({ at: G.time + delay, fn: function () {
      addEffect({ kind: 'impact', x: x, y: y, dur: 0.34, color: color || '#ff5c7a' });
      addEffect({ kind: 'nova', x: x, y: y, radius: R, color: color || '#ff3b5c', dur: 0.4, t: 0.1 });
      burst(x, y, color || '#ff5c7a', 18, 320, 9, true); SFX.boom(); shake(12);
      if (!G.dead && Math.hypot(G.player.x - x, G.player.y - y) < R + 8) damagePlayer(dmg, { shake: 14, big: true });
    } });
  }
  function spawnRing(x, y, maxR, speed, dmg, delay, color, width) {
    G.pending.push({ at: G.time + delay, fn: function () {
      G.rings.push({ x: x, y: y, r: 24, maxR: maxR, speed: speed || 520, dmg: dmg, color: color || '#ff3b5c', width: width || 40, hit: false });
      addEffect({ kind: 'ringShock', x: x, y: y, r: 24, maxR: maxR, color: color || '#ff3b5c', width: width || 40, dur: maxR / (speed || 520), t: 0 });
      SFX.boom(); shake(8);
    } });
  }
  function spawnOrbRing(x, y, count, speed, dmg, color, offset) {
    for (let i = 0; i < count; i++) {
      const a = (offset || 0) + (i / count) * Math.PI * 2;
      G.orbs.push({ x: x + Math.cos(a) * 44, y: y - 40 + Math.sin(a) * 44, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 17, color: color || '#ff6b8a', life: 4.2, dmg: dmg });
    }
  }
  function telegraphDash(e, delay, dmg, len, speed) {
    const ang = Math.atan2(G.player.y - e.y, G.player.x - e.x);
    addEffect({ kind: 'telegraphLine', x: e.x, y: e.y - 30, dir: ang, length: len || 620, width: 100, dur: delay, color: '#ff3b5c', t: 0 });
    G.pending.push({ at: G.time + delay, fn: function () {
      if (e.deadT > 0 || e.hp <= 0) return;
      e.state = 'charge'; e.stateT = 0; e.chargeDir = Math.atan2(G.player.y - e.y, G.player.x - e.x);
      e.chargeHit = false; e.chargeSpeed = speed || 1200; e.chargeDur = 0.34; e.chargeDmg = dmg; e.chargeLeft = len || 520; SFX.dash();
    } });
  }

  function updateEnemies(dt) {
    const p = G.player; const zone = G.zone;
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i]; const def = e.def;
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      if (e.deadT > 0) { e.deadT -= dt; if (e.deadT <= 0) e.hp = 0; continue; }
      if (e.hp <= 0) {
        if (def.pvp) continue;
        e.respawnT -= dt; if (e.respawnT <= 0) respawnEnemy(e); continue;
      }
      e.animT += dt; if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitKick > 0) e.hitKick = Math.max(0, e.hitKick - dt * 6);
      if (e.knockT > 0) { e.knockT -= dt; e.x = clamp(e.x + e.knockVx * dt, 60, zone.w - 60); e.y = clamp(e.y + e.knockVy * dt, 80, zone.h - 60); }
      if (e.stunT > 0) { e.stunT -= dt; if (e.stunT <= 0 && e.state === 'stunned') e.state = 'chase'; else if (e.stunT > 0 && def.tier !== 'boss' && !def.pvp) { if (e.state !== 'windup' && e.state !== 'recover') e.state = 'stunned'; } }
      const dx = p.x - e.x, dy = p.y - e.y; const d = Math.hypot(dx, dy);
      if (def.pvpRemote) { continue; }
      if (def.pvp) { updateChallenger(e, dt, d, dx, dy); continue; }
      if (def.tier === 'boss') { updateBoss(e, dt, d, dx, dy); continue; }
      if (e.state === 'stunned') continue;
      if (e.state === 'windup') {
        e.stateT += dt;
        if (e.stateT >= e.windupDur) {
          e.state = 'recover'; e.stateT = 0;
          addEffect({ kind: 'enemySlash', x: e.x, y: e.y - 26, dir: Math.atan2(dy, dx), radius: e.range + 8, color: '#ff5c5c', dur: 0.26 });
          if (Math.hypot(p.x - e.x, p.y - e.y) <= e.range + 30) damagePlayer(monsterAtk(def, e.level) * enrageMul(e), { shake: def.tier === 'elite' ? 9 : 5 });
        }
        continue;
      }
      if (e.state === 'recover') { e.stateT += dt; if (e.stateT >= 0.42) e.state = 'chase'; continue; }
      if (e.state === 'idle') {
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = rand(1.8, 4); const a = Math.random() * Math.PI * 2; e.tx = clamp(e.homeX + Math.cos(a) * 90, 60, zone.w - 60); e.ty = clamp(e.homeY + Math.sin(a) * 90, 80, zone.h - 60); }
        const wd = Math.hypot(e.tx - e.x, e.ty - e.y);
        if (wd > 8) { e.x += (e.tx - e.x) / wd * def.spd * 0.35 * dt; e.y += (e.ty - e.y) / wd * def.spd * 0.35 * dt; e.facing = e.tx >= e.x ? 1 : -1; }
        if (d < (def.tier === 'elite' ? 520 : 380)) e.state = 'chase';
        continue;
      }
      e.atkCd = Math.max(0, e.atkCd - dt); e.specialCd -= dt; e.facing = dx >= 0 ? 1 : -1;
      const aggro = def.tier === 'elite' ? 640 : 460;
      if (d > aggro && Math.hypot(e.x - e.homeX, e.y - e.homeY) > 40) {
        const hd = Math.hypot(e.homeX - e.x, e.homeY - e.y);
        e.x += (e.homeX - e.x) / hd * def.spd * 0.7 * dt; e.y += (e.homeY - e.y) / hd * def.spd * 0.7 * dt;
        if (hd < 14) e.state = 'idle'; continue;
      }
      e.range = def.range;
      if (d <= def.range + 6) { if (e.atkCd <= 0) { e.state = 'windup'; e.stateT = 0; e.windupDur = def.windup; e.atkCd = def.atkCd; } }
      else {
        const sp = def.spd * (def.tier === 'elite' ? 1.05 : 1);
        e.x += dx / d * sp * dt; e.y += dy / d * sp * dt;
        if (def.tier === 'elite' && e.specialCd <= 0 && d < 430) {
          e.specialCd = rand(4.6, 6.2);
          const tx = p.x, ty = p.y, R = 138;
          e.state = 'recover'; e.stateT = -0.4;
          spawnTelegraphCircle(tx, ty, R, monsterAtk(def, e.level) * 1.65, 0.95, '#ff7a3c');
        }
      }
      for (let j = i + 1; j < G.enemies.length && j < i + 4; j++) {
        const o = G.enemies[j]; if (o.deadT > 0 || o.hp <= 0 || o.def.pvp) continue;
        const sx = e.x - o.x, sy = e.y - o.y; const sd = Math.hypot(sx, sy); const minD = e.radius + o.radius + 8;
        if (sd > 0 && sd < minD) { const push = (minD - sd) * 0.5; e.x += sx / sd * push; e.y += sy / sd * push; o.x -= sx / sd * push; o.y -= sy / sd * push; }
      }
    }
  }

  function bossMove(e, dt, d, dx, dy, spMul) {
    const def = e.def; const p = G.player;
    const sp = def.spd * (spMul || 1) * (0.85 + e.phase * 0.15);
    if (d > 230) { e.x += dx / d * sp * dt; e.y += dy / d * sp * dt; }
    else if (d < 130) { e.x -= dx / d * sp * 0.6 * dt; e.y -= dy / d * sp * 0.6 * dt; }
    e.x = clamp(e.x, 120, G.zone.w - 120); e.y = clamp(e.y, 160, G.zone.h - 80);
  }
  function handleBossCharge(e, dt) {
    const p = G.player; const def = e.def;
    e.stateT += dt;
    const sp = e.chargeSpeed || 1150;
    const step = sp * dt;
    e.x = clamp(e.x + Math.cos(e.chargeDir) * step, 100, G.zone.w - 100);
    e.y = clamp(e.y + Math.sin(e.chargeDir) * step, 100, G.zone.h - 100);
    e.chargeLeft = (e.chargeLeft === undefined ? 600 : e.chargeLeft) - step;
    if (G.settings.fx > 0.05 && Math.random() < 0.7) G.particles.push({ x: e.x + rand(-20, 20), y: e.y - 20 + rand(-20, 20), vx: -Math.cos(e.chargeDir) * 80, vy: -Math.sin(e.chargeDir) * 80, life: 0.4, maxLife: 0.4, size: 12, color: e.chargeColor || '#ff6b8a', gravity: 0, square: true });
    if (!e.chargeHit && Math.hypot(p.x - e.x, p.y - e.y) < def.radius + 34) { e.chargeHit = true; damagePlayer(e.chargeDmg || monsterAtk(def, e.level) * 1.8 * enrageMul(e), { shake: 14, big: true }); }
    if (e.stateT >= (e.chargeDur || 0.42) || e.chargeLeft <= 0) { e.state = e.chargeNext ? 'windup' : 'recover'; e.stateT = 0; if (e.chargeNext) { e.chargeNext--; telegraphDash(e, 0.42, e.chargeDmg, 620, e.chargeSpeed); } }
  }

  function updateBoss(e, dt, d, dx, dy) {
    const def = e.def; const now = G.time;
    e.facing = dx >= 0 ? 1 : -1;
    /* v8.6: 보스 어그로 게이트 — 플레이어가 전투 범위에 들어오기 전에는 제단/교정 홈에서 대기하고
       공격 패턴(해골 폭발·탄막·돌진 등)을 쓰지 않는다. 범위를 크게 벗어나면 진정하고 홈으로 복귀. */
    const aggroR = bossAggroRange();
    if (!e.aggro) {
      if ((d <= aggroR || e.hp < e.maxHp) && e.hp > 0) {
        e.aggro = true; e.wakeT = now; e.state = 'idle'; e.stateT = 0;
        e.bossCd = CFG.BOSS_WAKE_GRACE || 0.9;
        toast('⚔ <b>' + def.name + '</b>이(가) 깨어났다!', 'bad', 1500);
      } else {
        const hd = Math.hypot(e.homeX - e.x, e.homeY - e.y);
        if (hd > 8) { const sp = Math.min(def.spd * 0.8 * dt, hd); e.x += (e.homeX - e.x) / hd * sp; e.y += (e.homeY - e.y) / hd * sp; }
        e.bossCd = Math.max(e.bossCd, CFG.BOSS_WAKE_GRACE || 0.9);
        return;
      }
    } else if (d > aggroR * (CFG.BOSS_AGGRO_LEAVE || 1.35)) {
      e.aggro = false; e.state = 'idle'; e.stateT = 0; e.chargeNext = 0; e.bossCd = CFG.BOSS_WAKE_GRACE || 0.9;
      return;
    }
    if (e.state === 'charge') { handleBossCharge(e, dt); return; }
    if (e.state === 'stunned') return;
    if (e.state === 'windup') { e.stateT += dt; if (e.stateT >= e.windupDur) { e.state = 'recover'; e.stateT = 0; } return; }
    if (e.state === 'recover') { e.stateT += dt; if (e.stateT >= 0.5) { e.state = 'idle'; } return; }
    if (def.bossAI === 'gosan') return updateGosanBoss(e, dt, d, dx, dy);
    if (def.bossAI === 'suro') return updateSuroBoss(e, dt, d, dx, dy);
    // generic bosses (fogLord / smithGhost)
    const p = G.player; const atk = monsterAtk(def, e.level);
    const ratio = e.hp / e.maxHp;
    const prevPh = e.phase;
    e.phase = ratio > 0.6 ? 1 : ratio > 0.35 ? 2 : ratio > 0.15 ? 3 : 4;
    if (e.phase === 4 && prevPh !== 4) { toast('🔥 <b>' + def.name + ' 격노!</b> — 공격이 더욱 거세진다!!', 'bad', 2400); flash(0.3); shake(16); SFX.boom(); }
    e.facing = dx >= 0 ? 1 : -1;
    bossMove(e, dt, d, dx, dy, 1 + (e.phase - 1) * 0.06);
    e.bossCd -= dt;
    if (e.bossCd <= 0) {
      const seq = e.phase === 1 ? ['slam', 'orbs'] : e.phase === 2 ? ['slam', 'charge', 'orbs'] : e.phase === 3 ? ['slam', 'orbs', 'charge', 'slam', 'spiral'] : ['spiral', 'slam', 'orbs', 'charge', 'slam', 'ring'];
      const pat = seq[e.patternIdx % seq.length]; e.patternIdx++;
      e.bossCd = e.phase === 1 ? 2.0 : e.phase === 2 ? 1.5 : e.phase === 3 ? 1.15 : 0.95;
      const em = enrageMul(e);
      if (pat === 'slam') { e.state = 'windup'; e.stateT = 0; e.windupDur = 0.95; spawnTelegraphCircle(p.x, p.y, e.phase >= 3 ? 205 : 172, atk * (e.phase >= 3 ? 2.3 : 1.95) * em, 0.95, '#ff3b5c'); if (e.phase >= 2) spawnTelegraphCircle(clamp(p.x + (p.x - e.x) * 0.35, 120, G.zone.w - 120), clamp(p.y + (p.y - e.y) * 0.35, 150, G.zone.h - 80), 140, atk * 1.5 * em, 1.25, '#ff7a6a'); }
      else if (pat === 'orbs') {
        const count = e.phase === 1 ? 10 : e.phase === 2 ? 14 : e.phase === 3 ? 18 : 22;
        const base = Math.atan2(p.y - e.y, p.x - e.x);
        const waves = e.phase >= 3 ? 2 : 1;
        for (let w = 0; w < waves; w++) G.pending.push({ at: now + w * 0.26, fn: function () {
          if (e.deadT > 0 || e.hp <= 0) return;
          for (let i = 0; i < count; i++) { const a = base + (i / count) * Math.PI * 2 + w * 0.15; if (e.phase === 1 && i % 2 === 1) continue; G.orbs.push({ x: e.x + Math.cos(a) * 40, y: e.y - 40 + Math.sin(a) * 40, vx: Math.cos(a) * (250 + e.phase * 24), vy: Math.sin(a) * (250 + e.phase * 24), r: 17, color: w % 2 ? '#ffd0e8' : '#ff6b8a', life: 3.4, dmg: atk * 0.85 * em }); }
          SFX.skill('projectile');
        } });
        e.state = 'windup'; e.stateT = 0; e.windupDur = 0.45;
      } else if (pat === 'spiral') {
        e.state = 'windup'; e.stateT = 0; e.windupDur = 0.5;
        const base = Math.atan2(p.y - e.y, p.x - e.x);
        for (let w = 0; w < 2; w++) G.pending.push({ at: now + w * 0.22, fn: function () { if (e.deadT > 0 || e.hp <= 0) return; spawnOrbRing(e.x, e.y, 16, 250 + e.phase * 24 + w * 14, atk * 0.8 * em, w ? '#ffd0e8' : '#c8b8ff', base + w * 0.2); SFX.skill('projectile'); } });
      } else if (pat === 'ring') {
        e.state = 'windup'; e.stateT = 0; e.windupDur = 0.6;
        spawnRing(e.x, e.y, 780, 520, atk * 1.3 * em, 0.5, '#c8b8ff', 40);
        spawnRing(e.x, e.y, 860, 440, atk * 1.3 * em, 1.0, '#ff6b8a', 36);
      } else telegraphDash(e, 0.75, atk * 1.8 * em, 640, 1200);
    }
  }

  /* ---- 김수로왕: 해골 · 영혼 군주 (훨씬 어려운 공격 패턴) */
  function updateSuroBoss(e, dt, d, dx, dy) {
    const p = G.player; const def = e.def; const now = G.time;
    const atk = monsterAtk(def, e.level);
    const ratio = e.hp / e.maxHp;
    const prevPhS = e.phase;
    e.phase = ratio > 0.65 ? 1 : ratio > 0.35 ? 2 : ratio > 0.15 ? 3 : 4;
    if (e.phase === 4 && prevPhS !== 4) { toast('🔥 <b>김수로왕 격노!</b> — 영혼의 폭풍이 몰아친다!!', 'bad', 2600); flash(0.35); shake(18); SFX.boom(); }
    e.facing = dx >= 0 ? 1 : -1;
    bossMove(e, dt, d, dx, dy, 1.08);
    e.bossCd -= dt;
    if (e.bossCd > 0) return;
    const em = enrageMul(e);
    const seq = e.phase === 1 ? ['skulls', 'orbs', 'dash']
      : e.phase === 2 ? ['skulls', 'soulRing', 'orbs', 'dash']
      : e.phase === 3 ? ['skulls', 'soulRing', 'graveDash', 'orbs', 'slam']
      : ['skulls', 'soulRing', 'graveDash', 'orbs', 'slam', 'soulRing'];
    const pat = seq[e.patternIdx % seq.length]; e.patternIdx++;
    e.bossCd = e.phase === 1 ? 1.7 : e.phase === 2 ? 1.35 : e.phase === 3 ? 1.1 : 0.85;
    if (pat === 'skulls') {
      // 해골 폭발 3연속 (플레이어 주변 + 좌우 예측)
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.5;
      const n = e.phase >= 3 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const off = i === 0 ? 0 : (i % 2 ? 1 : -1) * (120 + Math.floor(i / 2) * 110);
        spawnTelegraphCircle(clamp(p.x + off, 120, G.zone.w - 120), clamp(p.y + rand(-40, 40), 160, G.zone.h - 80), e.phase >= 3 ? 150 : 130, atk * 1.45 * em, 0.85 + i * 0.16, '#7df2d0');
      }
      SFX.skill('nova');
    } else if (pat === 'orbs') {
      const count = e.phase === 1 ? 14 : e.phase === 2 ? 18 : 22;
      const base = Math.atan2(p.y - e.y, p.x - e.x);
      for (let k = 0; k < (e.phase >= 3 ? 2 : 1); k++) {
        G.pending.push({ at: now + k * 0.28, fn: function () {
          if (e.deadT > 0 || e.hp <= 0) return;
          for (let i = 0; i < count; i++) {
            const a = base + (i / count) * Math.PI * 2 + k * 0.14;
            G.orbs.push({ x: e.x + Math.cos(a) * 46, y: e.y - 40 + Math.sin(a) * 46, vx: Math.cos(a) * (270 + e.phase * 26), vy: Math.sin(a) * (270 + e.phase * 26), r: 18, color: '#7df2d0', life: 3.6, dmg: atk * 0.9 * em });
          }
          SFX.skill('projectile');
        } });
      }
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.45;
    } else if (pat === 'soulRing') {
      // 영혼 충격파 링 2겹
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.6;
      spawnRing(e.x, e.y, 760, 560, atk * 1.3 * em, 0.5, '#7df2d0', 42);
      if (e.phase >= 2) spawnRing(e.x, e.y, 680, 470, atk * 1.3 * em, 1.05, '#a8ffe8', 38);
    } else if (pat === 'graveDash') {
      e.chargeNext = e.phase >= 4 ? 3 : e.phase === 3 ? 2 : 1;
      e.chargeDmg = atk * 1.5 * em; e.chargeSpeed = 1100;
      telegraphDash(e, 0.55, e.chargeDmg, 620, 1100);
    } else if (pat === 'dash') {
      e.chargeNext = 0; e.chargeDmg = atk * 1.5 * em; e.chargeSpeed = 1000;
      telegraphDash(e, 0.65, e.chargeDmg, 560, 1000);
    } else if (pat === 'slam') {
      // 대왕의 심판 — 넓은 원형 강타 + 링
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.9;
      spawnTelegraphCircle(p.x, p.y, 230, atk * 2.1 * em, 0.9, '#a35bff');
      if (e.phase >= 3) spawnRing(e.x, e.y, 700, 500, atk * 1.2 * em, 1.25, '#7df2d0', 38);
    }
  }

  /* ---- 구산중 원혼왕: 극악(Extreme/Hell) 패턴 */
  function updateGosanBoss(e, dt, d, dx, dy) {
    const p = G.player; const def = e.def; const now = G.time;
    const atk = monsterAtk(def, e.level);
    const ratio = e.hp / e.maxHp;
    const prevPhase = e.phase;
    e.phase = ratio > 0.7 ? 1 : ratio > 0.4 ? 2 : ratio > 0.15 ? 3 : 4;
    if (e.phase === 4 && prevPhase !== 4) { toast('🔥 <b>구산중 원혼왕 격노!</b> — 더욱 거세진다!!', 'bad', 2600); flash(0.35); shake(18); SFX.boom(); }
    e.facing = dx >= 0 ? 1 : -1;
    bossMove(e, dt, d, dx, dy, 1.0 + e.phase * 0.08);
    e.bossCd -= dt;
    if (e.bossCd > 0) return;
    const em = enrageMul(e);
    const enr = e.phase === 4;
    const seq = e.phase === 1 ? ['multi', 'spiral', 'rapidDash', 'ring']
      : e.phase === 2 ? ['multi', 'spiral', 'rapidDash', 'ring', 'slam']
      : e.phase === 3 ? ['spiral', 'multi', 'ring', 'rapidDash', 'slam', 'spiral']
      : ['spiral', 'multi', 'ring', 'rapidDash', 'slam', 'ring', 'spiral'];
    const pat = seq[e.patternIdx % seq.length]; e.patternIdx++;
    e.bossCd = e.phase === 1 ? 1.55 : e.phase === 2 ? 1.3 : e.phase === 3 ? 1.05 : 0.8;
    if (pat === 'multi') {
      // 다중 붉은 장판 예고 (전방위)
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.5;
      const n = enr ? 8 : e.phase >= 3 ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + e.patternIdx * 0.7;
        const rad = i === 0 ? 0 : 150 + (i % 3) * 90;
        const tx = clamp(p.x + Math.cos(a) * rad, 130, G.zone.w - 130), ty = clamp(p.y + Math.sin(a) * rad * 0.8, 170, G.zone.h - 90);
        spawnTelegraphCircle(tx, ty, 140 + (enr ? 20 : 0), atk * 1.5 * em, 0.8 + i * 0.11, '#ff3b3c');
      }
      SFX.skill('nova');
    } else if (pat === 'spiral') {
      // 방사형 탄막 (회전하며 여러 겹)
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.5;
      const waves = enr ? 4 : e.phase >= 3 ? 3 : 2;
      const count = enr ? 24 : e.phase >= 3 ? 20 : 16;
      for (let w = 0; w < waves; w++) {
        G.pending.push({ at: now + w * 0.24, fn: function () {
          if (e.deadT > 0 || e.hp <= 0) return;
          const base = Math.atan2(G.player.y - e.y, G.player.x - e.x);
          spawnOrbRing(e.x, e.y, count, 250 + e.phase * 28 + w * 14, atk * 0.8 * em, w % 2 ? '#ff5c2a' : '#ff3b5c', base + w * 0.22);
          SFX.skill('projectile');
        } });
      }
    } else if (pat === 'ring') {
      // 충격파 링 연속
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.6;
      spawnRing(e.x, e.y, 820, 560, atk * 1.4 * em, 0.5, '#ff3b5c', 44);
      spawnRing(e.x, e.y, 900, 480, atk * 1.4 * em, 1.0, '#ff8a3c', 40);
      if (enr) spawnRing(e.x, e.y, 820, 560, atk * 1.4 * em, 1.55, '#ffd24a', 36);
    } else if (pat === 'rapidDash') {
      // 연속 돌진
      e.chargeNext = enr ? 4 : e.phase === 3 ? 3 : 2;
      e.chargeDmg = atk * 1.7 * em; e.chargeSpeed = enr ? 1350 : 1200; e.chargeColor = '#ff3b5c';
      telegraphDash(e, enr ? 0.38 : 0.5, e.chargeDmg, 660, e.chargeSpeed);
    } else if (pat === 'slam') {
      // 대형 강타 + 사방 탄막
      e.state = 'windup'; e.stateT = 0; e.windupDur = 0.9;
      spawnTelegraphCircle(p.x, p.y, 250, atk * 2.3 * em, 0.9, '#ff3b3c');
      if (e.phase >= 2) spawnOrbRing(e.x, e.y, 14, 300, atk * 0.75 * em, '#ff5c2a', 0.1);
    }
  }

  function updateChallenger(e, dt, d, dx, dy) {
    const p = G.player; const def = e.def; const now = G.time; const zone = G.zone;
    const atk = e.arenaAtk || monsterAtk(def, e.level);
    e.atkCd = Math.max(0, e.atkCd - dt);
    if (e.state === 'intro') { e.stateT += dt; e.facing = dx >= 0 ? 1 : -1; if (e.stateT > 1.1) { e.state = 'chase'; e.stateT = 0; } return; }
    if (e.state === 'stunned') return;
    if (e.state === 'charge') {
      e.stateT += dt;
      e.x = clamp(e.x + Math.cos(e.chargeDir) * 900 * dt, 100, zone.w - 100);
      e.y = clamp(e.y + Math.sin(e.chargeDir) * 900 * dt, 100, zone.h - 100);
      if (!e.chargeHit && Math.hypot(p.x - e.x, p.y - e.y) < 68) { e.chargeHit = true; damagePlayer(atk * 1.5, { shake: 10, big: true }); }
      if (e.stateT > 0.26) { e.state = 'recover'; e.stateT = 0; }
      return;
    }
    if (e.state === 'windup') {
      e.stateT += dt;
      if (e.stateT >= e.windupDur) {
        e.state = 'recover'; e.stateT = 0;
        addEffect({ kind: 'enemySlash', x: e.x, y: e.y - 26, dir: Math.atan2(dy, dx), radius: 98, color: '#ff6fa5', dur: 0.26 });
        if (Math.hypot(p.x - e.x, p.y - e.y) <= 112) damagePlayer(atk * 1.15, { shake: 8 });
      }
      return;
    }
    if (e.state === 'recover') { e.stateT += dt; if (e.stateT >= 0.45) e.state = 'chase'; return; }
    // chase
    e.facing = dx >= 0 ? 1 : -1;
    e.pvpSkillCd -= dt;
    if (d > 78) { e.x += dx / d * def.spd * dt; e.y += dy / d * def.spd * dt; }
    if (d <= 96 && e.atkCd <= 0) { e.state = 'windup'; e.stateT = 0; e.windupDur = def.windup; e.atkCd = def.atkCd; return; }
    if (e.pvpSkillCd <= 0 && d < 470) {
      e.pvpSkillCd = rand(2.6, 4.2);
      const roll = Math.random();
      if (roll < 0.45) { spawnTelegraphCircle(p.x, p.y, 128, atk * 1.5, 0.7, '#ff4f8a'); e.state = 'recover'; e.stateT = -0.35; }
      else if (roll < 0.8) { const base = Math.atan2(p.y - e.y, p.x - e.x); spawnOrbRing(e.x, e.y, 8, 280, atk * 0.75, '#ff6fa5', base); e.state = 'windup'; e.stateT = 0; e.windupDur = 0.4; SFX.skill('projectile'); }
      else { const ang = Math.atan2(p.y - e.y, p.x - e.x); addEffect({ kind: 'telegraphLine', x: e.x, y: e.y - 30, dir: ang, length: 480, width: 80, dur: 0.55, color: '#ff4f8a', t: 0 }); e.state = 'recover'; e.stateT = -0.2;
        G.pending.push({ at: now + 0.55, fn: function () { if (e.deadT > 0 || e.hp <= 0) return; e.state = 'charge'; e.stateT = 0; e.chargeDir = Math.atan2(G.player.y - e.y, G.player.x - e.x); e.chargeHit = false; SFX.dash(); } }); }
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
  function updateRings(dt) {
    const p = G.player;
    for (let i = G.rings.length - 1; i >= 0; i--) {
      const r = G.rings[i]; r.r += r.speed * dt;
      if (!r.hit) {
        const dp = Math.hypot(p.x - r.x, p.y - r.y);
        if (Math.abs(dp * 0.92 - r.r) < (r.width || 40) * 0.5 + 22) { r.hit = true; damagePlayer(r.dmg, { shake: 12, big: true }); }
      }
      if (r.r >= r.maxR) G.rings.splice(i, 1);
    }
  }

  /* ------------------------------------------------------ zone travel */
  function finalUnlocked() {
    // v8: 구산중학교는 Lv.80 이상부터 개방 (보스 레벨 제한)
    return !!G.acc && G.acc.level >= zoneLevelReq('final');
  }
  function zoneLockReason(kind) {
    const need = zoneLevelReq(kind);
    const lv = G.acc ? G.acc.level : 1;
    if (lv < need) return 'Lv.' + need + ' 이상 입장 가능 (현재 Lv.' + lv + ')';
    return null;
  }
  function travelTo(kind) {
    if (G.dead) return;
    const lock = zoneLockReason(kind);
    if (lock) {
      const nm = kind === 'final' ? '김해구산중학교' : kind === 'boss' ? '수로왕릉 제단' : kind === 'elite' ? '엘리트 사냥터' : '이 구역';
      toast('🔒 <b>' + nm + '</b>은(는) ' + lock + ' — 잡몹을 사냥해 레벨을 올리세요!', 'bad', 2800);
      SFX.deny(); return;
    }
    if (G.zoneKind === 'pvp' && kind !== 'pvp') cleanupPvpOnLeave();
    G.portalCooldown = 1.0; G.portalDwell = 0; G.activePortal = null; G.nearPortal = null;
    flash(0.55); SFX.portal();
    if (kind === 'pvp') { refreshPvpRemote(); if (!G.pvpMatch) toast('⚔ <b>온라인 아레나</b> — PVP 버튼을 눌러 실시간 1v1 매칭을 시작하세요!', 'gold', 2400); }
    if (kind !== 'safe') tutorialEvent('portal');
    addEffect({ kind: 'portalRing', x: G.player.x, y: G.player.y, color: '#ffffff', dur: 0.5 });
    if (kind === 'safe') { loadZone('safe', G.zoneKind); toast('🏯 <b>' + G.zone.name + '</b> (' + G.zone.subtitle + ') — 안전지대에 도착했습니다', 'good', 2400); }
    else {
      loadZone(kind);
      const lvTxt = kind === 'final' ? 'Lv.' + Math.min(CFG.MAX_LEVEL, G.acc.level + 5) + ' · 극악' : kind === 'pvp' ? 'PVP 아레나' : 'Lv.' + (kind === 'boss' ? Math.min(CFG.MAX_LEVEL, G.acc.level + 3) : kind === 'elite' ? Math.min(CFG.MAX_LEVEL, G.acc.level + 2) : G.acc.level) + ' 몬스터';
      toast('📍 <b>' + G.zone.name + '</b> — ' + G.zone.subtitle + ' (' + lvTxt + ')', (kind === 'boss' || kind === 'final' || kind === 'pvp') ? 'bad' : 'gold', 2600);
    }
    saveAcc();
  }

  /* ------------------------------------------------------------ input */
  function inputVector() {
    let x = 0, y = 0;
    const k = G.keys, dp = G.dpad;
    if (k['a'] || k['arrowleft'] || dp.left) x -= 1;
    if (k['d'] || k['arrowright'] || dp.right) x += 1;
    if (k['w'] || k['arrowup'] || dp.up) y -= 1;
    if (k['s'] || k['arrowdown'] || dp.down) y += 1;
    if (Math.hypot(G.joy.sx, G.joy.sy) > 0.1) { x += G.joy.sx; y += G.joy.sy; }
    return { x: x, y: y };
  }

  /* ------------------------------------------------------------ update */
  /* v8.4: 펫 지원 공격 — 전투 중 근처 적에게 등급색 반짝이는 지원탄을 날린다 */
  function petAssistStrike(e) {
    const pd = G.pet.def; if (!pd) return;
    const tier = PET_TIERS[pd.tier]; const p = G.player;
    const ang = Math.atan2(e.y - G.pet.y, e.x - G.pet.x);
    G.pet.dir = Math.cos(ang) >= 0 ? 1 : -1;
    G.pet.assistT = 0.55; G.pet.assistCd = Math.max(0.9, (CFG.PET_ASSIST_CD || 1.9) - tier.rank * 0.12);
    G.petAssistCount = (G.petAssistCount || 0) + 1; G.lastPetAssist = G.time;
    const r = rollDamage(0.30 + tier.rank * 0.06, null);
    addEffect({ kind: 'petAssist', x: G.pet.x, y: G.pet.y - 30, tx: e.x, ty: e.y - 42 * (e.def.scale || 1), color: tier.color, dur: 0.26, t: 0 });
    addEffect({ kind: 'spark', x: G.pet.x, y: G.pet.y - 32, color: tier.color, radius: 50, dur: 0.3, seed: Math.random() * 6 });
    applyHit({ t: e, k: 'enemy' }, r.amount, r.crit, { dir: ang, fxColor: tier.color }, null);
  }
  function update(dt) {
    const acc = G.acc; const H = G.H; const p = G.player; const now = G.time; const zone = G.zone;
    if (!acc || !H || !zone) return;
    p.attackCd = Math.max(0, p.attackCd - dt); p.comboTimer = Math.max(0, p.comboTimer - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt); p.dashCd = Math.max(0, p.dashCd - dt);
    p.invulnT = Math.max(0, p.invulnT - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.potionCd = Math.max(0, p.potionCd - dt);
    for (const s in p.cds) p.cds[s] = Math.max(0, p.cds[s] - dt);
    if (p.shield > 0 && now > p.shieldUntil) p.shield = 0;
    G.portalCooldown = Math.max(0, G.portalCooldown - dt);
    G.shake = Math.max(0, G.shake - dt * 46); G.flash = Math.max(0, G.flash - dt * 1.7);
    G.pvpBannerT = Math.max(0, G.pvpBannerT - dt);

    for (let i = G.pending.length - 1; i >= 0; i--) { if (G.pending[i].at <= now) { const fn = G.pending[i].fn; G.pending.splice(i, 1); try { fn(); } catch (e) { console.error(e); } } }
    for (let i = G.effects.length - 1; i >= 0; i--) { const e = G.effects[i]; e.t += dt; if (e.t >= e.dur) G.effects.splice(i, 1); }
    for (let i = G.decals.length - 1; i >= 0; i--) { const dc = G.decals[i]; dc.t += dt; if (dc.t >= dc.dur) G.decals.splice(i, 1); }
    for (let i = G.popups.length - 1; i >= 0; i--) { const q = G.popups[i]; q.t += dt; if (q.t >= q.dur) G.popups.splice(i, 1); }
    for (let i = G.particles.length - 1; i >= 0; i--) { const pt = G.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.gravity * dt; pt.life -= dt; if (pt.life <= 0) G.particles.splice(i, 1); }

    if (G.dead) { G.deadTimer -= dt; if (G.deadTimer <= 0) revivePlayer(); return; }

    // v8: 실시간 1v1 PVP (실제 플레이어 전용 · AI 없음)
    if (G.zoneKind === 'pvp' && G.pvpMatch) updatePvpMatch(dt);

    // movement (v5: 조이스틱 360° 부드러운 스티어링 — 스무딩된 아날로그 벡터)
    const jTx = G.joy.active ? G.joy.x : 0, jTy = G.joy.active ? G.joy.y : 0;
    const jk = Math.min(1, dt * 22);
    G.joy.sx += (jTx - G.joy.sx) * jk; G.joy.sy += (jTy - G.joy.sy) * jk;
    if (!G.joy.active && Math.hypot(G.joy.sx, G.joy.sy) < 0.02) { G.joy.sx = 0; G.joy.sy = 0; }
    const mv = inputVector();
    const spdBuff = now < G.buffs.spd.until ? 1 + G.buffs.spd.v : 1;
    if (p.dashT > 0) { p.dashT -= dt; p.x += p.dashVx * dt; p.y += p.dashVy * dt; p.moving = false; }
    else {
      const len = Math.hypot(mv.x, mv.y);
      if (len > 0.05) {
        const nx = mv.x / Math.max(1, len), ny = mv.y / Math.max(1, len);
        const stepLen = Math.min(1, len) * H.moveSpeed * spdBuff * dt;
        p.x += nx * stepLen; p.y += ny * stepLen;
        p.moving = true; p.walkT += dt;
        if (tutorialActive()) tutorialEvent('move', stepLen);
        if (Math.abs(mv.x) > 0.12) p.dir = mv.x > 0 ? 1 : -1;
        p.facing = Math.atan2(ny, nx); p.lastMoveAngle = p.facing;
      } else { p.moving = false; p.walkT += dt * 0.4; }
    }
    p.x = clamp(p.x, 34, zone.w - 34); p.y = clamp(p.y, 56, zone.h - 26);
    const obs = zone.obstacles || [];
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i]; if (!o.r) continue;
      const ox = o.x, oy = o.y + (o.type === 'npc' ? 8 : 0); const minD = o.r + 20;
      let dx = p.x - ox, dy = (p.y - 4) - oy; const d = Math.hypot(dx, dy);
      if (d < minD) { if (d < 0.01) { dx = 1; dy = 0; } p.x = ox + (dx / (d || 1)) * minD; p.y = 4 + oy + (dy / (d || 1)) * minD; }
    }
    if (G.atkBuffer > 0) { G.atkBuffer -= dt; if (p.attackCd <= 0 && !G.holdAtk) { G.atkBuffer = 0; doAttack(); } }
    if ((G.holdAtk || G.keys[' ']) && p.attackCd <= 0) doAttack();

    // pet follow (v8.4: 통통 튀는 추적 + 전투 지원)
    if (G.pet.def) {
      const tx = p.x - p.dir * 46, ty = p.y - 6;
      const pdx = tx - G.pet.x, pdy = ty - G.pet.y;
      const d = Math.hypot(pdx, pdy);
      if (d > 320) { G.pet.x = tx; G.pet.y = ty; G.pet.spd = 0; }
      else { const k = Math.min(1, dt * 7.5); G.pet.x += pdx * k; G.pet.y += pdy * k; const sp = d / Math.max(0.016, dt); G.pet.spd += (sp - G.pet.spd) * Math.min(1, dt * 6); }
      if (Math.abs(pdx) > 2) G.pet.dir = pdx > 0 ? 1 : -1;
      G.pet.hopT += dt * (6.5 + Math.min(8, G.pet.spd * 0.035));
      if (G.pet.assistCd > 0) G.pet.assistCd = Math.max(0, G.pet.assistCd - dt);
      if (G.pet.assistT > 0) G.pet.assistT = Math.max(0, G.pet.assistT - dt);
      if (G.pet.assistCd <= 0 && G.zoneKind !== 'safe' && G.zoneKind !== 'pvp' && G.enemies.length) {
        let tgt = null, bd = 440;
        for (let i = 0; i < G.enemies.length; i++) {
          const en = G.enemies[i]; if (en.hp <= 0 || en.deadT > 0 || en.spawnT > 0.2 || (en.def && en.def.pvp)) continue;
          const dd = Math.hypot(en.x - p.x, en.y - p.y) - ((en.def && en.def.radius) || 30);
          if (dd < bd) { bd = dd; tgt = en; }
        }
        if (tgt) petAssistStrike(tgt);
      }
    }
    for (let i = 0; i < G.dummies.length; i++) {
      const dm = G.dummies[i];
      if (dm.wobble > 0) dm.wobble = Math.max(0, dm.wobble - dt * 3.2);
      if (dm.flash > 0) dm.flash = Math.max(0, dm.flash - dt * 7);
      if (dm.hp < dm.maxHp) { dm.resetT -= dt; if (dm.resetT <= 0) dm.hp = Math.min(dm.maxHp, dm.hp + dm.maxHp * dt * 0.6); }
    }
    // v8: 포탈은 자동 워프하지 않는다 — 가까이 가면 '입장하기' 버튼이 나타난다
    G.activePortal = null; G.nearPortal = null;
    if (!G.modalOpen && !G.dialogue) {
      const portals = zone.portals || [];
      let bestP = null, bestPD = 96;
      for (let i = 0; i < portals.length; i++) {
        const pt = portals[i]; const pd = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (pd < bestPD) { bestPD = pd; bestP = pt; }
      }
      if (bestP) { G.nearPortal = bestP; G.activePortal = bestP.id; }
    }
    G.nearNpc = null; let bestD = 146;
    (zone.npcs || []).forEach(function (n) { const d = Math.hypot(p.x - n.x, p.y - n.y); if (d < bestD) { bestD = d; G.nearNpc = n; } });
    updateContextButton();
    updateEnemies(dt); updateOrbs(dt); updateRings(dt); updateShots(dt); updateLoot(dt);
    if (zone.kind === 'safe') {
      acc.hp = Math.min(H.hpMax, acc.hp + H.hpMax * 0.12 * dt);
      acc.mp = Math.min(H.mpMax, acc.mp + H.mpMax * 0.10 * dt);
    } else {
      acc.mp = Math.min(H.mpMax, acc.mp + H.mpMax * 0.025 * dt);
      if (now - G.lastHurt > 5) acc.hp = Math.min(H.hpMax, acc.hp + H.hpMax * 0.012 * dt);
    }
    // v8.3: 자동 물약 — HP 35% 이하 시 보유 HP 물약을 자동으로 사용 (설정·HUD 토글)
    if (G.settings.autoPotion && !G.dead && G.zoneKind !== 'safe' && acc.hp > 0 && acc.hp <= H.hpMax * 0.35 && p.potionCd <= 0) {
      let apId = acc.quickPotion;
      if (!apId || !(acc.inv.potions[apId] > 0) || POTION_BY_ID[apId].kind !== 'hp') apId = ['hp1', 'hp2'].find(function (k) { return (acc.inv.potions[k] || 0) > 0; });
      if (apId) {
        usePotion(apId); p.potionCd = Math.max(p.potionCd, 0.9);
        G.autoPotCount = (G.autoPotCount || 0) + 1; G.lastAutoPotion = G.time;
        if (!G.autoPotToastT || now - G.autoPotToastT > 8) { G.autoPotToastT = now; toast('🧪 <b>자동 물약</b> 발동! HP 35% 이하 → ' + POTION_BY_ID[apId].name + ' 사용', 'good', 1600); }
      }
    }
    if (G.lootSaveT > 0) { G.lootSaveT -= dt; if (G.lootSaveT <= 0) saveAcc(); }
    if (G.goldBufT > 0) { G.goldBufT -= dt; if (G.goldBufT <= 0 && G.goldBuf > 0) { popup(p.x + rand(-16, 16), p.y - 128, '+' + fmtNum(G.goldBuf) + ' G', '#ffd24a', 24, false, null, { rise: 48, dur: 0.8 }); G.goldBuf = 0; } }
    G.saveT -= dt; if (G.saveT <= 0) { G.saveT = 5; saveAcc(); }
    // v8: 20초 자동 저장 (localStorage + Firebase)
    G.autoSaveT -= dt;
    if (G.autoSaveT <= 0) {
      G.autoSaveT = CFG.AUTOSAVE_MS || 20; G.autoSaves++; G.lastAutoSave = Date.now();
      saveAcc();
    }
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
  function renderFrame() {
    const acc = G.acc; const H = G.H; const p = G.player; const node = H.node;
    let focusY = p.y;
    if (G.zoneKind === 'boss' || G.zoneKind === 'final' || G.zoneKind === 'pvp') {
      const b = G.enemies[0];
      if (b && b.hp > 0) {
        /* v8.6: 카메라 프레이밍 개선 — 시야 상한(viewH의 24%/18%) 안에서만 위로 당겨
           플레이어가 화면 아래 조작 버튼에 가려지지 않고 보스·제단이 함께 보이도록 */
        const dist = Math.hypot(b.x - p.x, b.y - p.y);
        const viewH = (typeof R !== 'undefined' && R && R.viewH) ? R.viewH : 600;
        if (G.zoneKind === 'pvp') {
          const maxPull = viewH * 0.18;
          const blend = clamp((1000 - dist) / 300, 0, 1);
          const pull = clamp((p.y - b.y) * 0.5, -maxPull, maxPull) * blend;
          focusY = p.y - pull;
        } else {
          const maxPull = viewH * 0.24;
          const blend = clamp((1300 - dist) / 400, 0, 1);
          const pull = clamp((p.y - b.y) * 0.5 + 140, -maxPull, maxPull) * blend;
          focusY = p.y - pull;
        }
      }
    }
    const ringFx = G.rings.length ? G.rings.map(function (r) { const pr = clamp((r.r - 24) / Math.max(1, r.maxR - 24), 0, 1); return { kind: 'ringShock', x: r.x, y: r.y, r: r.r, maxR: r.maxR, color: r.color, width: r.width, t: pr, dur: 1 }; }) : [];
    const view = {
      t: G.time, zone: G.zone, focusY: focusY,
      player: { x: p.x, y: p.y, dir: p.dir, moving: p.moving, node: node, stage: node.stage, jechon: node.jechon, attackAnim: p.attackAnim, attackDur: p.attackDur, comboIdx: p.comboIdx, hurtT: p.hurtT, invulnT: p.invulnT, shield: p.shield, name: acc.name, caracal: !!H.caracal, doge: !!H.doge, facing: p.facing },
      pet: G.pet.def ? { def: G.pet.def, x: G.pet.x, y: G.pet.y, dir: G.pet.dir, hopT: G.pet.hopT || 0, energy: clamp((G.pet.spd || 0) / 220, 0, 1), assistT: G.pet.assistT || 0 } : null,
      enemies: G.enemies, dummies: G.dummies, adventurers: Online.adventurers(),
      activePortal: G.activePortal, npcMarkers: computeNpcMarkers(),
      effects: ringFx.length ? G.effects.concat(ringFx) : G.effects, popups: G.popups, particles: G.particles, decals: G.decals, loot: G.loot,
      orbs: G.shots.length ? G.orbs.concat(G.shots.map(function (s) { return { x: s.x, y: s.y, r: s.r, color: s.color }; })) : G.orbs,
      dummyStats: { total: G.dummyTotal, dps: currentDps(), best: Math.max(G.dummyBest, acc.stats.bestDps || 0) },
      cam: G.cam, shake: G.shake, flash: G.flash, dead: G.dead,
    };
    R.render(view);
    G.cam = view.cam;
  }

  /* ------------------------------------------------------------- HUD */
  function shortSkillLabel(n, fallback) {
    if (!n) return fallback;
    let s = String(n).replace(/^(대성|태상)·\s*/, '');
    if (s.length > 6) s = s.slice(0, 5) + '…';
    return s;
  }
  function syncSkillsHud() {
    const acc = G.acc; if (!acc) return;
    const node = JOBS[acc.nodeId]; const sk = node.skills;
    setText($('qName'), shortSkillLabel(sk[0] && sk[0].name, '스킬 Q'));
    setText($('wName'), shortSkillLabel(sk[1] && sk[1].name, '스킬 W'));
    setText($('eName'), shortSkillLabel(sk[2] && sk[2].name, 'Lv.20 전직'));
    $('btnQ').title = sk[0] ? sk[0].name : ''; $('btnW').title = sk[1] ? sk[1].name : ''; $('btnE').title = sk[2] ? sk[2].name : '';
    const be = $('btnE'); be.classList.toggle('locked', !sk[2]);
    if (sk[2]) { $('eIcon').textContent = '✨'; be.style.background = 'radial-gradient(circle at 35% 28%, #fff, ' + sk[2].color + ' 58%, #4a2a8a)'; }
    else { $('eIcon').textContent = '🔒'; be.style.background = ''; }
    const wk = (node.weapon && node.weapon.kind) || 'sword';
    const wIconMap = { sword: '⚔', magicSword: '🗡', holySword: '⚔', fist: '👊', gauntlet: '👊', staff: '🪄', holyStaff: '✨', spear: '🔱', lance: '🔱', shield: '🛡', ruyi: '🪄', jade: '👑', gun: '🔫', launcher: '🚀', bow: '🏹', dagger: '🗡', tome: '📖', cannon: '💣', cutlass: '⚔', lute: '🎵' };
    $('qIcon').textContent = sk[0] && sk[0].healPct ? '💫' : (node.special === 'okhwang' ? '👑' : node.special === 'jecheon' ? '🪄' : (wIconMap[wk] || '⚔'));
    $('wIcon').textContent = sk[1] && sk[1].type === 'spin' ? '🌀' : sk[1] && sk[1].type === 'beam' ? '💠' : sk[1] && sk[1].type === 'nova' ? '🌟' : sk[1] && sk[1].type === 'uppercut' ? '👊' : sk[1] && sk[1].type === 'chain' ? '⚡' : sk[1] && sk[1].type === 'meteors' ? '☄' : sk[1] && sk[1].type === 'aoe' ? '💥' : sk[1] && sk[1].type === 'projectile' ? '🔥' : '⚔';
    if (sk[0]) $('btnQ').style.background = 'radial-gradient(circle at 35% 28%, #fff8d0, ' + sk[0].color + ' 60%, #8a4a10)';
    if (sk[1]) $('btnW').style.background = 'radial-gradient(circle at 35% 28%, #fff0f8, ' + sk[1].color + ' 60%, #6a1a4a)';
    try { R.previewJob($('hudPortraitCv'), acc.nodeId, 0.6, { caracal: !!G.H.caracal, doge: !!G.H.doge }); } catch (e) { /* ignore */ }
    let jt = node.name;
    if (node.special) { const ss = specialStage(node) || 0; jt = specialLabel(node) + (ss > 0 ? ' · ' + ss + '초월' : ''); }
    else if (node.stage >= 1) jt = node.name + ' (Lv.' + CFG.ADV_LEVELS[node.stage - 1] + ' 전직)';
    $('hudJob').textContent = jt;
  }
  function setCd(el, btn, remain, total) {
    if (!el) return;
    if (remain > 0.02 && total > 0) {
      const frac = clamp(remain / total, 0, 1);
      const pct = Math.max(1, Math.min(100, Math.round(frac * 100)));
      const secTxt = remain >= 1 ? String(Math.ceil(remain)) : remain.toFixed(1);
      if (el.__cd !== pct || el.__sec !== secTxt) {
        el.__cd = pct; el.__sec = secTxt;
        el.style.background = 'conic-gradient(rgba(6,4,18,0.8) 0% ' + pct + '%, rgba(255,255,255,0.07) ' + pct + '% 100%)';
        el.dataset.sec = secTxt; btn.classList.add('cool');
      }
    } else if (el.__cd !== 0) {
      const wasCool = !!el.__cd; el.__cd = 0; el.__sec = ''; el.style.background = 'none'; el.removeAttribute('data-sec'); btn.classList.remove('cool');
      /* v8.4: 쿨다운 종료 순간 버튼이 팝 bounce — 스킬 준비 완료 피드백 */
      if (wasCool) { btn.classList.remove('cdready'); void btn.offsetWidth; btn.classList.add('cdready'); clearTimeout(el.__rdT); el.__rdT = setTimeout(function () { btn.classList.remove('cdready'); }, 480); }
    }
  }
  function syncHud() {
    const acc = G.acc; if (!acc) return;
    const H = G.H; const p = G.player; const node = H.node; const now = G.time;
    setText($('hudLv'), 'Lv.' + acc.level);
    setText($('hudName'), acc.name);
    setText($('hudHpText'), fmtBig(Math.ceil(acc.hp)) + ' / ' + fmtBig(H.hpMax));
    setWidth($('hudHpFill'), clamp(acc.hp / H.hpMax * 100, 0, 100));
    setText($('hudMpText'), fmtBig(Math.floor(acc.mp)) + ' / ' + fmtBig(H.mpMax));
    setWidth($('hudMpFill'), clamp(acc.mp / H.mpMax * 100, 0, 100));
    const need = expNeed(acc.level);
    const expPct = acc.level >= CFG.MAX_LEVEL ? 100 : clamp(acc.exp / need * 100, 0, 100);
    setWidth($('hudExpFill'), expPct);
    setText($('hudExpText'), acc.level >= CFG.MAX_LEVEL ? 'Lv.300 MAX' : 'EXP ' + expPct.toFixed(1) + '% (' + fmtBig(acc.exp) + ' / ' + fmtBig(need) + ')');
    setText($('hudGold'), '🪙 ' + fmtBig(acc.gold));
    setText($('hudSp'), '⭐ SP ' + acc.sp);
    $('hudSpend').classList.toggle('pulse', acc.sp > 0);
    let qid = acc.quickPotion;
    if (!qid || !(acc.inv.potions[qid] > 0) || POTION_BY_ID[qid].kind !== 'hp') qid = ['hp1', 'hp2'].find(function (k) { return (acc.inv.potions[k] || 0) > 0; }) || acc.quickPotion;
    setText($('potionCount'), String((acc.inv.potions[qid] || 0)));
    const sk = node.skills;
    const slots = [['btnQ', 'q', 0, 'qCd'], ['btnW', 'w', 1, 'wCd'], ['btnE', 'e', 2, 'eCd']];
    for (let i = 0; i < slots.length; i++) {
      const btn = $(slots[i][0]); const s = sk[slots[i][2]]; const cdEl = $(slots[i][3]);
      if (!s) { setCd(cdEl, btn, 0, 1); btn.classList.remove('nomp'); continue; }
      setCd(cdEl, btn, p.cds[slots[i][1]], s.cd); btn.classList.toggle('nomp', acc.mp < s.mp);
    }
    setCd($('dashCd'), $('btnDash'), p.dashCd, 1.25); setCd($('potionCd'), $('btnPotion'), p.potionCd, 0.55);
    const chips = [];
    if (now < G.buffs.atk.until) chips.push('<span class="buff-chip">💪 공격력 +' + Math.round(G.buffs.atk.v * 100) + '% · ' + Math.ceil(G.buffs.atk.until - now) + '초</span>');
    if (now < G.buffs.spd.until) chips.push('<span class="buff-chip spd">💨 속도 +' + Math.round(G.buffs.spd.v * 100) + '% · ' + Math.ceil(G.buffs.spd.until - now) + '초</span>');
    if (acc.expBuff && Date.now() < acc.expBuff.until) chips.push('<span class="buff-chip exp">⚡ 경험치 +' + Math.round(acc.expBuff.v * 100) + '% · ' + Math.ceil((acc.expBuff.until - Date.now()) / 1000) + '초</span>');
    if ((acc.adminDmgMult || 1) > 1.001) chips.push('<span class="buff-chip admin">⚔ 데미지 ×' + (Math.round(acc.adminDmgMult * 100) / 100) + '</span>');
    if (p.shield > 0) chips.push('<span class="buff-chip shield">🛡 보호막 ' + fmtBig(p.shield) + '</span>');
    if (p.invulnT > 0.35) chips.push('<span class="buff-chip grace">✨ 부활 무적 ' + p.invulnT.toFixed(1) + '초</span>');
    if (H.caracal) chips.push('<span class="buff-chip caracal">🐱 카라칼 +1000%</span>');
    if (H.doge) chips.push('<span class="buff-chip caracal">🐶 도지 +127%</span>');
    const bh = chips.join(''); const bs = $('buffStrip'); if (bs.__h !== bh) { bs.__h = bh; bs.innerHTML = bh; }
    // v7: 특별 계정(10327·10517)에만 관리자 버튼 표시. 일반 계정에는 절대 노출하지 않는다.
    const admBtn = $('btnAdmin');
    if (admBtn) { const showAdm = isSpecialAccount(acc); if (admBtn.__show !== showAdm) { admBtn.__show = showAdm; admBtn.classList.toggle('hidden', !showAdm); } }
    const q = QUEST_BY_ID[acc.quest.activeId];
    const againBtn = $('questAgainBtn');
    const qt = $('questTracker'); const cue = $('questTrackCue');
    if (q) {
      const ready = acc.quest.prog >= q.goal;
      setText($('questTrackName'), q.title); setText($('questTrackDesc'), q.desc);
      setWidth($('questTrackFill'), clamp(acc.quest.prog / q.goal * 100, 0, 100));
      const progTxt = (q.type === 'dummy' ? fmtNum(acc.quest.prog) + ' / ' + fmtNum(q.goal) : acc.quest.prog + ' / ' + q.goal) + (ready ? (q.repeat ? ' · 완료! 다시받기 가능' : ' · 완료! 안내원에게 보고') : '');
      setText($('questTrackProg'), progTxt);
      /* v8.4: 완료 시 골드 펄스/글로우 + "✨ 완료! 눌러서 보상" 안내 칩 */
      if (qt.__done !== ready) {
        qt.__done = ready; qt.classList.toggle('done', ready);
        if (ready) { qt.classList.remove('justdone'); void qt.offsetWidth; qt.classList.add('justdone'); clearTimeout(qt.__jdT); qt.__jdT = setTimeout(function () { qt.classList.remove('justdone'); }, 780); }
        else qt.classList.remove('justdone');
      }
      if (cue) { setText(cue, q.repeat ? '✨ 완료! 눌러서 다시받기' : '✨ 완료! 눌러서 보상'); const hideCue = !ready; if (cue.__h !== hideCue) { cue.__h = hideCue; cue.classList.toggle('hidden', hideCue); } }
      if (againBtn) { const showAgain = !!(q.repeat && ready); if (againBtn.__show !== showAgain) { againBtn.__show = showAgain; againBtn.classList.toggle('hidden', !showAgain); } }
    } else {
      setText($('questTrackName'), '퀘스트 없음');
      setText($('questTrackDesc'), '아래 버튼을 눌러 퀘스트를 다시 받아 보세요!');
      setWidth($('questTrackFill'), 0);
      setText($('questTrackProg'), '');
      if (qt.__done !== false) { qt.__done = false; qt.classList.remove('done', 'justdone'); }
      if (cue && cue.__h !== true) { cue.__h = true; cue.classList.add('hidden'); }
      if (againBtn) { const canAny = questAvailable().length > 0; if (againBtn.__show !== canAny) { againBtn.__show = canAny; againBtn.classList.toggle('hidden', !canAny); } }
    }
    const ni = nextAdvInfo(); const canAdv = ni && ni.can;
    $('advAlert').classList.toggle('hidden', !canAdv);
    $('btnChar').classList.toggle('alert', !!canAdv);
    /* v8.5: 업적·도감 버튼 — 받을 보상이 있으면 금빛 알림, 진행 변화를 주기적으로 점검 */
    const btnAch = $('btnAch');
    if (btnAch) {
      const claimN = achClaimableCount(acc);
      if (btnAch.__n !== claimN) { btnAch.__n = claimN; btnAch.classList.toggle('alert', claimN > 0); btnAch.title = claimN > 0 ? claimN + '개 업적 보상 수령 가능! (U)' : '업적 & 몬스터 도감 (U)'; }
    }
    if (G.frameNo % 12 === 0) checkAchUnlocks();
    if (canAdv) setText($('advAlert'), (ni.special ? '🌟 ' + specialLabel(node) + ' ' + ni.stage + '초월 가능! 눌러서 초월하기' : '⬆ Lv.' + ni.need + ' 전직 가능! 눌러서 전직하기'));
    if (G.zoneKind === 'boss' || G.zoneKind === 'final' || G.zoneKind === 'pvp') {
      const b = G.enemies[0];
      if (b && b.hp > 0) {
        setText($('bossName'), b.def.name + (b.def.pvp ? ' · ' + (b.def.pvpTitle || b.def.title) : ''));
        setText($('bossLv'), G.zoneKind === 'pvp' ? '★ ' + b.def.pvpRating : ('Lv.' + b.level + ' · 페이즈 ' + (b.phase || 1) + (b.phase >= 4 ? ' 격노!' : '')));
        setWidth($('bossFill'), clamp(b.hp / b.maxHp * 100, 0, 100));
        setText($('bossHpText'), fmtBig(Math.ceil(b.hp)) + ' / ' + fmtBig(b.maxHp));
        $('bossBadge').textContent = b.def.pvp ? 'PVP' : (b.def.finalBoss ? '극악' : 'BOSS');
      } else if (b || G.zoneKind === 'pvp') {
        setWidth($('bossFill'), 0);
        setText($('bossHpText'), G.zoneKind === 'pvp' ? '다음 챌린저를 기다리는 중…' : '처치됨 — 곧 다시 나타납니다…');
      }
    }
    if (G.zoneKind === 'pvp') {
      const pv = pvpData(); const tier = pvpTier(pv.rating);
      setText($('arenaTier'), tier.name); $('arenaTier').style.background = tier.color;
      setText($('arenaRating'), '★ ' + pv.rating);
      setText($('arenaRecord'), pv.wins + '승 ' + pv.losses + '패' + (pv.streak > 1 ? ' · ' + pv.streak + '연승' : ''));
      if (!G.pvpMatch && !G.pvpQueue.active) {
        setText($('bossName'), '실시간 1v1 PVP 대기 중');
        setText($('bossLv'), '실제 플레이어 전용');
        setWidth($('bossFill'), 0);
        setText($('bossHpText'), '⚔ PVP 버튼을 눌러 실시간 1v1 매칭을 시작하세요!');
        $('bossBadge').textContent = 'PVP';
      }
    }
    const pex = $('pvpExitBtn');
    if (pex) { const showEx = (G.zoneKind === 'pvp' && !G.pvpQueue.active); if (pex.__show !== showEx) { pex.__show = showEx; pex.classList.toggle('hidden', !showEx); } }
    if (document.body.classList.contains('pvp-zone') !== (G.zoneKind === 'pvp')) document.body.classList.toggle('pvp-zone', G.zoneKind === 'pvp'); // v8.3: PVP 전용 모바일 HUD 배치
    syncTutorial();
  }
  function updateContextButton() {
    const btn = $('btnInteract');
    const pp = $('portalPrompt');
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    if (G.nearPortal && !G.modalOpen && !G.dialogue && !G.dead) {
      // v8.3: 터치 기기에서는 하단 중앙 '입장' 버튼 대신 입장 프롬프트가 같은 역할을 한다 (튜토리얼 박스·조작 버튼과 겹침 방지)
      if (coarse) btn.classList.add('hidden');
      else {
        btn.classList.remove('hidden'); const lb = btn.querySelector('.lb'); if (lb.__t !== '입장') { lb.__t = '입장'; lb.textContent = '입장'; }
      }
      if (pp) {
        const lock = zoneLockReason(G.nearPortal.to);
        pp.classList.remove('hidden'); pp.classList.toggle('locked', !!lock);
        setText($('ppLabel'), lock ? '🔒 ' + G.nearPortal.label + ' — 입장 불가' : '🌀 입장하기 — ' + G.nearPortal.label);
        setText($('ppSub'), lock ? lock : (G.nearPortal.sub || '탭 또는 F 키로 입장'));
        try {
          const lv = getLocalViewport();
          if (lv.w <= 760 && lv.h > lv.w) {
            // 세로 모바일: HUD·튜토리얼 박스와 겹치지 않는 고정 위치 (CSS가 배치)
            pp.classList.add('pinned'); pp.style.left = ''; pp.style.top = '';
          } else {
            pp.classList.remove('pinned');
            const sp = R.worldToScreen(G.nearPortal.x, G.nearPortal.y);
            const bx = clamp(sp.x, 130, lv.w - 130), by = clamp(sp.y - 74, 92, lv.h - 150);
            if (pp.__x !== Math.round(bx) || pp.__y !== Math.round(by)) { pp.__x = Math.round(bx); pp.__y = Math.round(by); pp.style.left = bx + 'px'; pp.style.top = by + 'px'; }
          }
        } catch (e) { /* ignore */ }
      }
    } else {
      btn.classList.add('hidden');
      if (pp) { pp.classList.add('hidden'); pp.classList.remove('pinned'); }
    }
  }

  /* ========================================================== DIALOGUE */
  function openDialogueFor(npc) {
    const acc = G.acc;
    const box = $('dialogue'); const opts = $('dlgOpts');
    G.dialogue = { npc: npc }; box.classList.remove('hidden');
    $('dlgRole').textContent = npc.roleShort || npc.role; $('dlgRole').style.background = npc.color; $('dlgName').textContent = npc.name;
    opts.innerHTML = '';
    const addOpt = function (label, cls, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'dlg-opt ' + (cls || ''); b.textContent = label; b.addEventListener('click', function () { SFX.click(); fn(); }); opts.appendChild(b); return b; };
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
        say(isSpecialAccount(acc) ? '도담의 알 부화장에 오신 걸 환영해요! 골드로 <b>알</b>을 사서 부화하면 최대 <b>역사 등급(사신수: 청룡·주작·현무·백호)</b>까지 나온답니다!' : '도담의 알 부화장에 오신 걸 환영해요! 골드로 <b>알</b>을 사서 부화하면 최대 <b>전설 등급</b>까지 나온답니다!');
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
    const q = QUEST_BY_ID[acc.quest.activeId]; const ni = nextAdvInfo(); const ready = q && acc.quest.prog >= q.goal; const lines = []; const JOB_BY_NODE = JOBS[acc.nodeId];
    if (!q) {
      say('진행 중인 퀘스트가 없군요! <b>받을 수 있는 퀘스트</b>를 골라 다시 시작해 보세요.');
      const av = questAvailable();
      av.slice(0, 3).forEach(function (nq) {
        addOpt((nq.repeat ? '🔄 다시받기: ' : '📜 받기: ') + nq.title, 'primary', function () { closeDialogue(); acceptQuest(nq.id); openDialogueFor(npc); });
      });
      addOpt('📜 퀘스트 목록 열기', '', function () { closeDialogue(); openQuestModal(); });
      addOpt('닫기', '', closeDialogue);
      if (ni && ni.can) addOpt(ni.special ? '🌟 ' + specialLabel(JOB_BY_NODE) + ' ' + ni.stage + '초월하기 (Lv.' + ni.need + ' 달성!)' : '⚡ 전직하기 (Lv.' + ni.need + ' 달성!)', 'gold', function () { closeDialogue(); openAdvModal(); });
      return;
    }
    if (ready) {
      say('호오, <b>' + q.title + '</b>을(를) 해냈군요! 정말 대단해요, ' + esc(acc.name) + ' 모험가님!<br><span style="color:#a05a00">보상: ' + q.rewardText + '</span>');
      addOpt('🎁 보상 받기', 'gold', function () { claimQuest(); openDialogueFor(npc); });
    } else {
      const progStr = q.type === 'dummy' ? fmtNum(acc.quest.prog) + ' / ' + fmtNum(q.goal) : acc.quest.prog + ' / ' + q.goal;
      say('<b>' + q.title + '</b><br>' + q.desc + '<br><span style="color:#1f5fbf">진행도: ' + progStr + ' · 보상: ' + q.rewardText + '</span>' +
        (q.type === 'dummy' ? '<br><span style="color:#7a6a8a;font-size:13px">수련광장 가운데 허수아비를 때려 보세요!</span>' : '') +
        (q.type === 'killNormal' ? '<br><span style="color:#7a6a8a;font-size:13px">북쪽 포탈 → 일반 사냥터</span>' : '') +
        (q.type === 'killElite' ? '<br><span style="color:#7a6a8a;font-size:13px">오른쪽 포탈 → 엘리트 사냥터</span>' : '') +
        (q.type === 'killBoss' ? '<br><span style="color:#7a6a8a;font-size:13px">왼쪽 포탈 → 수로왕릉 제단(김수로왕)</span>' : '') +
        (q.type === 'killFinalBoss' ? '<br><span style="color:#7a6a8a;font-size:13px">남서쪽 붉은 포탈 → 김해구산중학교(극악)</span>' : ''));
    }
    if (ni && ni.can) addOpt(ni.special ? '🌟 ' + specialLabel(JOB_BY_NODE) + ' ' + ni.stage + '초월하기 (Lv.' + ni.need + ' 달성!)' : '⚡ 전직하기 (Lv.' + ni.need + ' 달성!)', 'primary', function () { closeDialogue(); openAdvModal(); });
    else if (ni) lines.push((ni.special ? specialLabel(JOB_BY_NODE) + ' ' + ni.stage + '초월' : '다음 전직') + '은 <b>Lv.' + ni.need + '</b>에 가능하답니다. (현재 Lv.' + acc.level + ')');
    if (!ready) addOpt('알겠습니다!', 'primary', closeDialogue);
    addOpt('📜 퀘스트 목록 · 취소', '', function () { closeDialogue(); openQuestModal(); });
    if (ni && ni.can) addOpt('닫기', '', closeDialogue);
    if (lines.length) $('dlgText').innerHTML += '<br><span style="color:#7a6a8a;font-size:13px">' + lines.join(' ') + '</span>';
  }
  function closeDialogue() { G.dialogue = null; $('dialogue').classList.add('hidden'); }
  function interact() {
    if (G.modalOpen || G.dead || G.dialogue) return;
    if (G.nearPortal) { SFX.click(); travelTo(G.nearPortal.to); return; }
    if (G.nearNpc) { SFX.click(); openDialogueFor(G.nearNpc); return; }
  }

  /* ========================================================== CHAT (v6)
     같은 서버 · 같은 지역의 온라인 플레이어에게 말풍선을 띄우는 간단 채팅.
     메시지는 presence 상태의 bubble로 4.5초간 공유된다. (T 키 또는 💬 버튼) */
  function openChat() {
    if (G.screen !== 'game' || G.modalOpen || G.dead || G.dialogue || G.layoutEditing) return;
    const bar = $('chatBar'); if (!bar) return;
    bar.classList.remove('hidden'); G.chat.open = true;
    const inp = $('chatInput'); inp.value = '';
    setTimeout(function () { try { inp.focus(); } catch (e) { /* ignore */ } }, 30);
  }
  function closeChat() {
    const bar = $('chatBar'); if (bar) bar.classList.add('hidden');
    G.chat.open = false;
    try { $('chatInput').blur(); } catch (e) { /* ignore */ }
  }
  function sendChat() {
    const inp = $('chatInput'); const text = String((inp && inp.value) || '').trim().slice(0, 40);
    closeChat();
    if (!text) return;
    G.chat.bubble = { text: text, t: Date.now() };
    Online.putNow();
    toast('💬 <b>' + esc(text) + '</b>', 'good', 1600);
    SFX.click();
  }
  if ($('btnChat')) $('btnChat').addEventListener('click', function () { SFX.click(); if (G.chat.open) closeChat(); else openChat(); });
  if ($('chatSend')) $('chatSend').addEventListener('click', sendChat);
  if ($('chatInput')) $('chatInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeChat(); }
  });

  /* ===================================================== v8.5: 업적 & 몬스터 도감 */
  function codexKills(acc, id) { return (acc && acc.codex && acc.codex.kills && acc.codex.kills[id]) || 0; }
  function codexDiscovered(acc) { return CODEX_ORDER.filter(function (id) { return codexKills(acc, id) > 0; }).length; }
  function achMetricValue(acc, metric) {
    if (!acc) return 0;
    switch (metric) {
      case 'kills': return acc.stats.kills || 0;
      case 'elites': return acc.stats.elite || 0;
      case 'level': return acc.level || 1;
      case 'pets': return Object.keys(acc.inv.pets || {}).filter(function (id) { return acc.inv.pets[id] > 0; }).length;
      case 'accessories': return (acc.inv.accessories || []).length;
      case 'pvpWins': return (acc.pvp && acc.pvp.wins) || 0;
      case 'discovered': return codexDiscovered(acc);
      case 'suroKing': return codexKills(acc, 'suroKing');
      case 'gosanLord': return codexKills(acc, 'gosanLord');
      default: return 0;
    }
  }
  function achProgress(acc, a) { return Math.min(achMetricValue(acc, a.metric), a.goal); }
  function achComplete(acc, a) { return achMetricValue(acc, a.metric) >= a.goal; }
  function achClaimed(acc, id) { return !!(acc && acc.ach && Array.isArray(acc.ach.claimed) && acc.ach.claimed.indexOf(id) >= 0); }
  function achState(acc, a) {
    if (achClaimed(acc, a.id)) return 'claimed';
    return achComplete(acc, a) ? 'claimable' : 'locked';
  }
  function achClaimableList(acc) { return ACHIEVEMENTS.filter(function (a) { return achState(acc, a) === 'claimable'; }); }
  function achClaimableCount(acc) { let n = 0; for (let i = 0; i < ACHIEVEMENTS.length; i++) if (achState(acc, ACHIEVEMENTS[i]) === 'claimable') n++; return n; }
  function ensureAchSeen() {
    G.achSeen = {};
    if (!G.acc) return;
    ACHIEVEMENTS.forEach(function (a) { if (achState(G.acc, a) === 'claimable') G.achSeen[a.id] = 1; });
  }
  function checkAchUnlocks() {
    if (!G.acc || G.screen !== 'game') return;
    const newly = [];
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const a = ACHIEVEMENTS[i];
      if (!G.achSeen[a.id] && achComplete(G.acc, a) && !achClaimed(G.acc, a.id)) { G.achSeen[a.id] = 1; newly.push(a); }
    }
    if (!newly.length) return;
    const first = newly[0];
    toast('🏆 업적 달성! <b>' + esc(first.name) + '</b>' + (newly.length > 1 ? ' 외 ' + (newly.length - 1) + '개' : '') + ' — 🏆 업적·도감에서 보상 받으세요!', 'gold', 3400);
    SFX.gift();
    const btn = $('btnAch');
    if (btn) { btn.classList.remove('achpulse'); void btn.offsetWidth; btn.classList.add('achpulse'); setTimeout(function () { btn.classList.remove('achpulse'); }, 1500); }
  }
  function achMetricText(acc, a) {
    const v = achMetricValue(acc, a.metric);
    if (a.metric === 'level') return '현재 Lv.' + acc.level + ' / 목표 Lv.' + a.goal;
    if (a.metric === 'pets') return '보유 펫 ' + v + '종 / ' + a.goal + '종';
    if (a.metric === 'accessories') return '악세사리 ' + v + '종 / ' + a.goal + '종';
    if (a.metric === 'pvpWins') return 'PVP ' + v + '승 / ' + a.goal + '승';
    if (a.metric === 'discovered') return '도감 ' + v + '종 / ' + a.goal + '종';
    if (a.metric === 'elites') return '엘리트 ' + fmtNum(v) + '마리 / ' + a.goal + '마리';
    if (a.metric === 'suroKing') return '김수로왕 ' + fmtNum(v) + '회 / ' + a.goal + '회 격파';
    if (a.metric === 'gosanLord') return '원혼왕 ' + fmtNum(v) + '회 / ' + a.goal + '회 격파';
    return '처치 ' + fmtNum(achProgress(acc, a)) + ' / ' + fmtNum(a.goal);
  }
  function achRewardText(r) { return '🪙 ' + fmtNum(r.gold || 0) + ' G' + (r.sp ? ' · ⭐ SP +' + r.sp : ''); }

  function renderCodex() {
    const acc = G.acc; if (!acc || !$('achList')) return;
    if (!acc.ach || !Array.isArray(acc.ach.claimed)) acc.ach = { claimed: [] };
    const tab = G.codexTab === 'bestiary' ? 'bestiary' : 'ach';
    /* 업적 */
    $('achList').innerHTML = ACHIEVEMENTS.map(function (a) {
      const stt = achState(acc, a);
      const pct = clamp(achProgress(acc, a) / a.goal * 100, 0, 100);
      const stateLabel = stt === 'claimed' ? '✓ 수령 완료' : stt === 'claimable' ? '🎁 보상 받기 가능!' : '진행 중 ' + Math.floor(pct) + '%';
      const side = stt === 'claimable'
        ? '<button type="button" class="it-btn gold small ach-claim-btn" data-claim-ach="' + a.id + '">🎁 보상 받기</button>'
        : stt === 'claimed' ? '<span class="ach-claimed-mark">✓ 완료</span>' : '<span class="ach-lock-mark">🔒 ' + Math.floor(pct) + '%</span>';
      return '<div class="ach-card ' + stt + '" data-ach="' + a.id + '" data-ach-state="' + stt + '">' +
        '<div class="ach-ico">' + a.icon + '</div>' +
        '<div class="ach-main">' +
          '<div class="ach-top"><span class="ach-name">' + esc(a.name) + '</span><span class="ach-state">' + stateLabel + '</span></div>' +
          '<div class="ach-desc">' + esc(a.desc) + '</div>' +
          '<div class="ach-bar"><div class="ach-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
          '<div class="ach-meta"><span>' + esc(achMetricText(acc, a)) + '</span><span class="ach-reward">' + achRewardText(a.reward) + '</span></div>' +
        '</div>' +
        '<div class="ach-side">' + side + '</div>' +
      '</div>';
    }).join('');
    /* 몬스터 도감 */
    $('bestiaryGrid').innerHTML = CODEX_SECTIONS.map(function (sec) {
      const cards = sec.ids.map(function (id) {
        const def = MONSTERS[id]; const info = CODEX_INFO[id] || { name: def.name, icon: '❓', desc: '' };
        const kills = codexKills(acc, id); const found = kills > 0;
        const tierTxt = def.tier === 'boss' ? 'BOSS' : def.tier === 'elite' ? 'ELITE' : 'NORMAL';
        if (!found) {
          return '<div class="beast-card locked ' + def.tier + '" data-beast="' + id + '" data-beast-found="0">' +
            '<div class="beast-art"><span class="beast-q">?</span></div>' +
            '<div class="beast-body"><span class="beast-tier ' + def.tier + '">' + tierTxt + '</span>' +
            '<div class="beast-name">미발견</div><div class="beast-kills">아직 만나지 못한 몬스터</div></div></div>';
        }
        return '<div class="beast-card found ' + def.tier + '" data-beast="' + id + '" data-beast-found="1">' +
          '<div class="beast-art"><canvas width="240" height="180" data-beast-cv="' + id + '"></canvas></div>' +
          '<div class="beast-body"><span class="beast-tier ' + def.tier + '">' + tierTxt + '</span>' +
          '<div class="beast-name">' + info.icon + ' ' + esc(info.name) + '</div>' +
          '<div class="beast-desc">' + esc(info.desc) + '</div>' +
          '<div class="beast-kills">⚔ 처치 <b>' + fmtNum(kills) + '</b>마리</div></div></div>';
      }).join('');
      const foundN = sec.ids.filter(function (id) { return codexKills(acc, id) > 0; }).length;
      return '<div class="bestiary-sec"><div class="bestiary-head"><span>' + sec.icon + ' ' + sec.title + '</span><em>' + foundN + ' / ' + sec.ids.length + '</em></div><div class="bestiary-cards">' + cards + '</div></div>';
    }).join('');
    /* 탭 · 요약 · 배지 */
    const states = ACHIEVEMENTS.map(function (a) { return achState(acc, a); });
    const claimedN = states.filter(function (s) { return s === 'claimed'; }).length;
    const claimN = states.filter(function (s) { return s === 'claimable'; }).length;
    const discN = codexDiscovered(acc);
    $('codexSummary').innerHTML = '<span class="cs-item">🏆 업적 <b>' + claimedN + '/' + ACHIEVEMENTS.length + '</b></span>' +
      '<span class="cs-item cs-ready' + (claimN ? ' on' : '') + '">🎁 받을 보상 <b>' + claimN + '</b>개</span>' +
      '<span class="cs-item">📖 도감 <b>' + discN + '/' + CODEX_ORDER.length + '</b> 발견</span>';
    const badge = $('achTabBadge'); if (badge) { badge.textContent = String(claimN); badge.classList.toggle('hidden', claimN <= 0); }
    const bbadge = $('bestiaryTabBadge'); if (bbadge) bbadge.textContent = discN + '/' + CODEX_ORDER.length;
    if ($('tabAch')) $('tabAch').classList.toggle('on', tab === 'ach');
    if ($('tabBestiary')) $('tabBestiary').classList.toggle('on', tab === 'bestiary');
    if ($('achPane')) $('achPane').classList.toggle('hidden', tab !== 'ach');
    if ($('bestiaryPane')) $('bestiaryPane').classList.toggle('hidden', tab !== 'bestiary');
  }
  function drawCodexPreviews() {
    if (!G.acc || !$('bestiaryGrid')) return;
    const cvs = $('bestiaryGrid').querySelectorAll('canvas[data-beast-cv]');
    for (let i = 0; i < cvs.length; i++) { const cv = cvs[i]; const def = MONSTERS[cv.dataset.beastCv]; if (def) R.previewMonster(cv, def, G.time + i * 0.85); }
  }
  function openCodexModal(tab) {
    if (G.dead) return;
    SFX.click(); closeDialogue();
    const rw = $('codexRewardToast'); if (rw) { rw.classList.add('hidden'); rw.classList.remove('show'); clearTimeout(rw.__t); }
    if (tab) G.codexTab = tab;
    if (G.codexTab !== 'bestiary') G.codexTab = 'ach';
    renderCodex(); openModal('modalCodex');
    if (G.codexTab === 'bestiary') { try { drawCodexPreviews(); } catch (e) { } }
  }
  function claimAchievement(id) {
    const acc = G.acc; const a = ACH_BY_ID[id]; if (!acc || !a) return false;
    if (achState(acc, a) !== 'claimable') { SFX.deny(); return false; }
    if (!acc.ach || !Array.isArray(acc.ach.claimed)) acc.ach = { claimed: [] };
    acc.ach.claimed.push(id);
    acc.gold = (Number(acc.gold) || 0) + (a.reward.gold || 0);
    acc.sp = (Number(acc.sp) || 0) + (a.reward.sp || 0);
    G.achSeen[id] = 1;
    computeHero(); saveAcc(); SFX.gift();
    G.achClaimFx = { id: id, at: G.time };
    toast('🏆 <b>' + esc(a.name) + '</b> 보상 수령! 🪙 +' + fmtNum(a.reward.gold) + ' G' + (a.reward.sp ? ' · ⭐ SP +' + a.reward.sp : ''), 'gold', 2800);
    /* v8.5: 모달 안에서도 바로 보이는 보상 수령 배너 (토스트는 모달 뒤에 가려짐) */
    const rw = $('codexRewardToast');
    if (rw) {
      rw.innerHTML = '🎁 <b>' + esc(a.name) + '</b> 보상 수령! 🪙 <b>+' + fmtNum(a.reward.gold) + ' G</b>' + (a.reward.sp ? ' · ⭐ <b>SP +' + a.reward.sp + '</b>' : '');
      rw.classList.remove('hidden'); rw.classList.remove('show'); void rw.offsetWidth; rw.classList.add('show');
      clearTimeout(rw.__t); rw.__t = setTimeout(function () { rw.classList.remove('show'); setTimeout(function () { rw.classList.add('hidden'); }, 230); }, 2600);
    }
    renderCodex();
    return true;
  }

  /* =========================================================== MODALS */
  const MODAL_IDS = ['modalChar', 'modalBag', 'modalPet', 'modalQuest', 'modalCodex', 'modalServer', 'modalShop', 'modalGacha', 'modalAdv', 'modalHelp', 'modalSettings', 'modalMap', 'modalPvp', 'modalAdmin'];
  function openModal(id) { G.modalOpen = id; if (G.chat.open) closeChat(); $(id).classList.remove('hidden'); }
  function closeModal(id) {
    if (id === 'modalGacha' && G.gacha && G.gacha.stage === 'shake') return;
    $(id).classList.add('hidden');
    if (G.modalOpen === id) G.modalOpen = null;
    if (id === 'modalGacha') { clearGachaTimers(); resetGachaFx(); }
  }
  function closeAllModals() { MODAL_IDS.forEach(function (id) { if ($(id)) $(id).classList.add('hidden'); }); G.modalOpen = null; clearGachaTimers(); resetGachaFx(); }

  /* ===================================================== v7: 관리자 패널
     특별 계정(10327 황정민 · 10517 이승빈) 전용. 일반 계정은 절대 열 수 없다. */
  function adminStatus(msg, cls) {
    const el = $('adminStatus'); if (!el) return;
    el.textContent = msg || ''; el.className = 'admin-status' + (cls ? ' ' + cls : '');
    if (msg) { clearTimeout(adminStatus._t); adminStatus._t = setTimeout(function () { if (el.textContent === msg) { el.textContent = ''; el.className = 'admin-status'; } }, 4200); }
  }
  function fillAdminSelects() {
    if (!$('admGrantPet')) return;
    const petOpts = PETS.map(function (p) { const t = PET_TIERS[p.tier]; return '<option value="' + p.id + '">[' + t.name + '] ' + p.name + '</option>'; }).join('');
    ['admGrantPet', 'admGiftPet'].forEach(function (id) {
      const el = $(id); if (!el) return;
      if (el.__h !== petOpts) { el.innerHTML = petOpts; el.__h = petOpts; el.value = id === 'admGrantPet' ? 'baekho' : 'azure'; }
    });
    const accOpts = ACCESSORIES.map(function (a) { return '<option value="' + a.id + '">[' + a.slotName + '] ' + a.name + (a.hidden ? ' ★특별' : '') + '</option>'; }).join('');
    ['admGrantAcc', 'admGiftAcc'].forEach(function (id) {
      const el = $(id); if (!el) return;
      if (el.__h !== accOpts) { el.innerHTML = accOpts; el.__h = accOpts; el.value = id === 'admGrantAcc' ? 'caracalAcc' : 'dogeAcc'; }
    });
  }
  function renderAdminSelf() {
    const acc = G.acc; if (!acc) return;
    setText($('adminSelfName'), '— Lv.' + acc.level + ' ' + acc.name + ' (' + acc.studentId + ')');
    if (document.activeElement !== $('admLevel')) $('admLevel').value = acc.level;
    if (document.activeElement !== $('admDmgMult')) $('admDmgMult').value = acc.adminDmgMult || 1;
    if (document.activeElement !== $('admHpMult')) $('admHpMult').value = acc.adminHpMult || 1;
  }
  function renderAdminServers(force) {
    const wrap = $('adminServerList'); if (!wrap) return;
    ServerConfig.ensureLocal();
    // 입력 중인 점검 안내 문구는 폴링으로 덮어쓰지 않는다.
    if (!force && wrap.querySelector && wrap.querySelector('.admin-notice-inp:focus')) return;
    const sig = SERVERS.map(function (s) { const c = G.serverConfig[s.id] || { open: true, notice: '' }; return s.id + ':' + (c.open ? 1 : 0) + ':' + c.notice; }).join('|');
    if (!force && wrap.__sig === sig) return;
    wrap.__sig = sig;
    wrap.innerHTML = SERVERS.map(function (s) {
      const c = G.serverConfig[s.id] || { open: true, notice: '' };
      return '<div class="admin-server-row' + (c.open ? ' open' : ' closed') + '" data-sid="' + s.id + '" style="--sc:' + s.color + '">' +
        '<div class="asr-info"><div class="asr-title"><span class="asr-badge">' + s.title + '</span> ' + s.name + '</div>' +
        '<div class="asr-state">' + (c.open ? '🟢 운영 중' : '🔴 점검 중 (닫힘)') + '</div></div>' +
        '<div class="asr-controls"><input type="text" class="admin-notice-inp" data-sr-notice="' + s.id + '" maxlength="120" placeholder="점검 안내 문구 (예: 점검 중입니다)" value="' + esc(c.notice) + '">' +
        '<button type="button" class="admin-btn ' + (c.open ? 'danger' : 'green') + '" data-sr-toggle="' + s.id + '">' + (c.open ? '🚧 닫기' : '✅ 열기') + '</button></div></div>';
    }).join('');
    Array.prototype.forEach.call(wrap.querySelectorAll('[data-sr-toggle]'), function (btn) {
      btn.addEventListener('click', function () {
        const sid = +btn.dataset.srToggle; ServerConfig.ensureLocal();
        const cur = G.serverConfig[sid] || { open: true, notice: '' };
        const inp = wrap.querySelector('[data-sr-notice="' + sid + '"]');
        const notice = inp ? inp.value.trim() : cur.notice;
        const nextOpen = !cur.open;
        SFX.click(); btn.disabled = true;
        ServerConfig.setServer(sid, nextOpen, notice).then(function () {
          btn.disabled = false; renderAdminServers(true);
          adminStatus((nextOpen ? '🟢 ' : '🚧 ') + SERVER_BY_ID[sid].title + ' ' + SERVER_BY_ID[sid].name + (nextOpen ? ' 서버를 열었습니다.' : ' 서버를 닫았습니다 (점검 중).'), nextOpen ? 'good' : 'bad');
          SFX.buy();
        });
      });
    });
    Array.prototype.forEach.call(wrap.querySelectorAll('[data-sr-notice]'), function (inp) {
      inp.addEventListener('change', function () {
        const sid = +inp.dataset.srNotice; const c = G.serverConfig[sid] || { open: true, notice: '' };
        ServerConfig.setServer(sid, c.open, inp.value.trim()).then(function () { renderAdminServers(true); adminStatus('점검 안내 문구를 저장했습니다.', 'good'); });
      });
    });
  }
  function adminFetchPlayers() {
    if (!onlineConnected() || G.screen !== 'game') { G.admin.players = []; return Promise.resolve([]); }
    return fbGet('/presence.json').then(function (data) {
      const now = Date.now(); const out = [];
      if (data && typeof data === 'object') {
        SERVERS.forEach(function (s) {
          const dict = data[s.id]; if (!dict || typeof dict !== 'object') return;
          Object.keys(dict).forEach(function (k) {
            const p = dict[k]; if (!p || typeof p !== 'object') return;
            if (now - (p.t || p.ts || 0) >= (CFG.PRESENCE_STALE_MS || 45000)) return;
            const jobId = p.jobId || 'sword'; const node = JOBS[jobId] || JOBS.sword;
            out.push({ key: s.id + ':' + k, clientId: k, serverId: s.id, serverLabel: s.title + ' ' + s.name, serverColor: s.color,
              name: String(p.name || '모험가'), studentId: String(p.studentId || p.accId || ''), level: Number(p.lv || p.level) || 1,
              jobId: jobId, jobName: node.name, zone: p.zone || 'safe', t: p.t || p.ts || 0 });
          });
        });
      }
      // v7: 같은 계정의 중복/잔여 presence(서버 이동 직후 옛 기록 등)는 최신 항목만 유지
      const dedup = {};
      out.forEach(function (p) {
        const dk = p.studentId ? ('id:' + p.studentId) : ('anon:' + p.clientId);
        if (!dedup[dk] || p.t > dedup[dk].t) dedup[dk] = p;
      });
      let out2 = Object.keys(dedup).map(function (k) { return dedup[k]; });
      const identifiedNames = {};
      out2.forEach(function (p) { if (p.studentId) identifiedNames[p.name] = 1; });
      out2 = out2.filter(function (p) { return p.studentId || !identifiedNames[p.name]; });
      out.length = 0;
      out2.sort(function (a, b) { return a.serverId - b.serverId || b.level - a.level || String(a.name).localeCompare(String(b.name)); }).forEach(function (p) { out.push(p); });
      G.admin.players = out;
      if (G.admin.target && !out.some(function (p) { return String(p.studentId) === String(G.admin.target.targetId); })) G.admin.target = null;
      return out;
    });
  }
  function renderAdminPlayers() {
    const wrap = $('adminPlayerList'); if (!wrap) return;
    const filter = G.admin.filter || 'all';
    const list = (G.admin.players || []).filter(function (p) { return filter === 'all' || p.serverId === G.serverId; });
    setText($('adminOnlineCount'), '(' + list.length + '명' + (filter === 'cur' ? ' · 현재 서버' : ' · 전체 서버') + ')');
    if (!list.length) {
      wrap.innerHTML = '<div class="admin-empty">' + (onlineConnected() ? '현재 접속 중인 플레이어가 없습니다.' : 'Firebase 미연결 상태입니다.') + '</div>';
    } else {
      wrap.innerHTML = list.map(function (p, i) {
        const sel = G.admin.target && String(G.admin.target.targetId) === String(p.studentId);
        const isMe = String(p.studentId) === String(G.accountId) || p.clientId === Online.clientId;
        const jc = JOBS[p.jobId] ? JOBS[p.jobId].color : '#ffd24a';
        return '<button type="button" class="admin-player-row' + (sel ? ' sel' : '') + (isMe ? ' me' : '') + '" data-player="' + i + '">' +
          '<span class="apr-dot" style="background:' + p.serverColor + '"></span>' +
          '<span class="apr-name">' + esc(p.name) + (isMe ? ' <em>(나)</em>' : '') + '</span>' +
          '<span class="apr-id">학번 ' + esc(p.studentId || p.clientId) + '</span>' +
          '<span class="apr-server" style="background:' + p.serverColor + '">' + esc(p.serverLabel) + '</span>' +
          '<span class="apr-lv">Lv.' + p.level + '</span>' +
          '<span class="apr-job" style="color:' + jc + '">' + esc(p.jobName) + '</span>' +
          '<span class="apr-go">' + (isMe ? '본인' : '선물 ▸') + '</span></button>';
      }).join('');
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-player]'), function (btn) {
        btn.addEventListener('click', function () {
          const p = list[+btn.dataset.player]; if (!p) return;
          const tid = p.studentId || p.clientId;
          if (String(tid) === String(G.accountId)) { adminStatus('자기 자신에게는 선물을 보낼 수 없습니다. (내 캐릭터 조작을 사용하세요)', 'bad'); SFX.deny(); return; }
          G.admin.target = { targetId: tid, name: p.name, serverId: p.serverId, clientId: p.clientId };
          SFX.click(); renderAdminPlayers(); renderAdminGiftTarget();
          adminStatus('🎯 ' + p.name + ' (학번 ' + tid + ') 님을 지원 대상으로 선택했습니다.', 'good');
        });
      });
    }
  }
  function renderAdminGiftTarget() {
    const sec = $('adminGiftSec'); if (!sec) return;
    const t = G.admin.target;
    if (!t) { sec.classList.add('hidden'); return; }
    sec.classList.remove('hidden');
    setText($('adminGiftTarget'), t.name + ' (학번 ' + t.targetId + ')');
  }
  function openAdminModal() {
    if (!G.acc || !isSpecialAccount(G.acc)) { SFX.deny(); return; }
    if (G.dead) return;
    SFX.click(); closeDialogue();
    G.admin.target = null; G.admin.filter = 'all';
    Array.prototype.forEach.call(document.querySelectorAll('[data-admin-filter]'), function (b) { b.classList.toggle('on', b.dataset.adminFilter === 'all'); });
    fillAdminSelects(); renderAdminSelf(); renderAdminServers(true); renderAdminPlayers(); renderAdminGiftTarget();
    $('admLevel').value = G.acc.level; $('admGold').value = 100000; $('admGiftGold').value = 100000;
    $('admGiftExpPct').value = 100; $('admGiftExpMin').value = 10;
    G.admin.players = [];
    openModal('modalAdmin');
    ServerConfig.refresh();
    adminFetchPlayers().then(function () { if (G.modalOpen === 'modalAdmin') renderAdminPlayers(); });
    adminStatus('관리자 패널이 열렸습니다. 실시간 접속자와 서버 상태를 불러오는 중…', '');
  }
  function adminSetLevel() {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    const v = clamp(Math.floor(Number($('admLevel').value) || 1), 1, CFG.MAX_LEVEL);
    acc.level = v; acc.exp = 0; computeHero(); acc.hp = G.H.hpMax; acc.mp = G.H.mpMax;
    saveAcc(); syncSkillsHud(); renderAdminSelf(); SFX.buy();
    toast('⚙️ 레벨을 <b>Lv.' + v + '</b>(으)로 설정했습니다.', 'gold', 2200); adminStatus('레벨 → Lv.' + v + ' 적용 완료', 'good');
  }
  function adminApplyGold(add) {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    const v = Math.max(0, Math.round(Number($('admGold').value) || 0));
    if (add) acc.gold = (Number(acc.gold) || 0) + v; else acc.gold = v;
    saveAcc(); renderAdminSelf(); SFX.buy();
    if (G.modalOpen === 'modalShop') $('shopGold').textContent = fmtNum(acc.gold);
    toast('⚙️ 골드 ' + (add ? '+' + fmtNum(v) : '→ ' + fmtNum(v)) + ' G (현재 ' + fmtNum(acc.gold) + ' G)', 'gold', 2200);
    adminStatus('골드 ' + (add ? '추가' : '설정') + ' 완료 → ' + fmtNum(acc.gold) + ' G', 'good');
  }
  function adminSetDmg(reset) {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    acc.adminDmgMult = reset ? 1 : clamp(Number($('admDmgMult').value) || 1, 0.1, 9999);
    computeHero(); saveAcc(); renderAdminSelf(); SFX.buy();
    toast('⚙️ 데미지 배율 <b>×' + acc.adminDmgMult + '</b> 적용!', 'gold', 2200); adminStatus('데미지 배율 ×' + acc.adminDmgMult + ' 적용 완료', 'good');
  }
  function adminSetHpMult() {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    acc.adminHpMult = clamp(Number($('admHpMult').value) || 1, 0.1, 9999);
    computeHero(); acc.hp = G.H.hpMax; acc.mp = G.H.mpMax; saveAcc(); renderAdminSelf(); SFX.buy();
    toast('⚙️ 최대 HP ×' + acc.adminHpMult + ' 적용 · 전체 회복 (' + fmtNum(G.H.hpMax) + ')', 'gold', 2400);
    adminStatus('최대 HP ×' + acc.adminHpMult + ' → ' + fmtNum(G.H.hpMax) + ' (풀회복)', 'good');
  }
  function adminFullHeal() {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    computeHero(); acc.hp = G.H.hpMax; acc.mp = G.H.mpMax; saveAcc(); SFX.potion();
    toast('💚 HP · MP 전체 회복 완료! (' + fmtNum(G.H.hpMax) + ')', 'good', 2000); adminStatus('HP · MP 전체 회복 완료', 'good');
  }
  function adminGrantPet(id) {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    const pdef = PET_BY_ID[id]; if (!pdef) return;
    acc.inv.pets[pdef.id] = (acc.inv.pets[pdef.id] || 0) + 1;
    if (!acc.pet) { acc.pet = pdef.id; if (G.player) G.pet.def = pdef; }
    computeHero(); saveAcc(); syncSkillsHud(); SFX.buy(); checkAchUnlocks();
    toast('🐾 <b>' + pdef.name + '</b> (' + PET_TIERS[pdef.tier].name + ') 지급 완료! (보유 ×' + acc.inv.pets[pdef.id] + ')', 'gold', 2400);
    adminStatus('펫 지급 완료: ' + pdef.name + ' (' + PET_TIERS[pdef.tier].name + ')', 'good');
    if (G.modalOpen === 'modalPet') renderPetModal();
  }
  function adminGrantAcc(id) {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    const a = ACC_BY_ID[id]; if (!a) return;
    if (!acc.inv.accessories.includes(id)) acc.inv.accessories.push(id);
    if (!acc.equipped[a.slot]) acc.equipped[a.slot] = id;
    computeHero(); saveAcc(); syncSkillsHud(); SFX.buy(); checkAchUnlocks();
    toast('💍 <b>' + a.name + '</b> 지급 완료! (' + a.slotName + ')', 'gold', 2400);
    adminStatus('악세사리 지급 완료: ' + a.name, 'good');
    if (G.modalOpen === 'modalBag') renderBag();
  }
  async function adminSendGift(kind, payload) {
    const acc = G.acc; if (!acc || !isSpecialAccount(acc)) return;
    const t = G.admin.target;
    if (!t) { adminStatus('먼저 아래 접속 플레이어 목록에서 지원 대상을 선택하세요.', 'bad'); SFX.deny(); return; }
    if (!onlineConnected()) { adminStatus('Firebase 미연결 상태에서는 선물을 보낼 수 없습니다.', 'bad'); SFX.deny(); return; }
    const ok = await GiftService.send(t.targetId, Object.assign({ kind: kind }, payload));
    if (!ok) { adminStatus('선물 전송 실패 — 네트워크를 확인하세요.', 'bad'); SFX.deny(); return; }
    let desc = '';
    if (kind === 'exp') desc = '⚡ 경험치 +' + payload.percent + '% · ' + payload.minutes + '분';
    else if (kind === 'gold') desc = '🪙 골드 +' + fmtNum(payload.amount) + ' G';
    else if (kind === 'pet') desc = '🐾 펫 ' + (PET_BY_ID[payload.petId] ? PET_BY_ID[payload.petId].name : payload.petId);
    else if (kind === 'acc') desc = '💍 악세사리 ' + (ACC_BY_ID[payload.accId] ? ACC_BY_ID[payload.accId].name : payload.accId);
    SFX.buy(); toast('🎁 <b>' + esc(t.name) + '</b> 님에게 ' + esc(desc) + ' 전송 완료!', 'gold', 2600);
    adminStatus('🎁 ' + t.name + ' (학번 ' + t.targetId + ') 님에게 ' + desc + ' 전송 완료!', 'good');
  }

  /* --------------------------------------------------- character modal */
  function openCharModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderCharModal(); openModal('modalChar'); }
  function renderCharModal() {
    const acc = G.acc; const H = G.H; const node = H.node;
    R.previewJob($('charPreviewCv'), acc.nodeId, G.time, { caracal: !!H.caracal, doge: !!H.doge });
    $('charTitle').textContent = 'Lv.' + acc.level + ' ' + acc.name;
    $('charPath').textContent = node.pathNames.join(' → ');
    const cells = [
      ['공격력', fmtBig(H.atk)], ['최대 HP', fmtBig(H.hpMax)], ['최대 MP', fmtBig(H.mpMax)],
      ['치명타', H.crit + '%'], ['치명타 피해', Math.round(H.critDmg * 100) + '%'], ['방어력', H.def + ' (' + Math.round((1 - 100 / (100 + H.def)) * 100) + '% 감소)'],
      ['이동속도', H.spd.toFixed(2) + 'x'], ['공격속도', H.atkSpeed.toFixed(2) + 'x'], ['펫', H.petDef ? H.petDef.name : '없음'],
    ];
    $('charSummary').innerHTML = cells.map(function (c) { return '<div class="stat-cell"><span class="sc-k">' + c[0] + '</span><span class="sc-v">' + c[1] + '</span></div>'; }).join('') +
      (H.caracal ? '<div class="stat-cell caracal-cell" style="grid-column:1/-1"><span class="sc-k">🐱 특별 악세사리</span><span class="sc-v">카라칼(플로파) — 데미지 +1000% · 방어력 +1000% · MP +1000%</span></div>' : '') +
      (H.doge ? '<div class="stat-cell caracal-cell" style="grid-column:1/-1"><span class="sc-k">🐶 특별 악세사리</span><span class="sc-v">도지(시바견) — 공격력 +127% · 방어력 +127% · MP +127% · 최대 HP +127%</span></div>' : '');
    $('charSp').textContent = acc.sp;
    const rows = [['atk', '공격력', 'SP 1당 공격력 +1%'], ['hp', '생명력', 'SP 1당 최대 HP +1.5%'], ['crit', '치명타', 'SP 1당 치명타 +0.25%'], ['def', '방어력', 'SP 1당 방어력 +1.5'], ['spd', '속도', 'SP 1당 이동속도 +0.4%']];
    $('spRows').innerHTML = rows.map(function (r) {
      return '<div class="sp-row"><span class="sp-name">' + r[1] + '</span><span class="sp-desc">' + r[2] + '</span><span class="sp-val">' + acc.spAlloc[r[0]] + '</span>' +
        '<span class="sp-btns">' +
        '<button type="button" class="sp-btn" data-sp="' + r[0] + '" data-sp-n="1"' + (acc.sp <= 0 ? ' disabled' : '') + '>+1</button>' +
        '<button type="button" class="sp-btn s10" data-sp="' + r[0] + '" data-sp-n="10"' + (acc.sp <= 0 ? ' disabled' : '') + '>+10</button>' +
        '<button type="button" class="sp-btn s100" data-sp="' + r[0] + '" data-sp-n="100"' + (acc.sp <= 0 ? ' disabled' : '') + '>+100</button>' +
        '</span></div>';
    }).join('');
    Array.prototype.forEach.call($('spRows').querySelectorAll('.sp-btn'), function (b) {
      b.addEventListener('click', function () {
        const k = b.dataset.sp; const want = Math.max(1, Number(b.dataset.spN) || 1);
        if (acc.sp <= 0) return;
        const n = Math.min(acc.sp, want);
        acc.sp -= n; acc.spAlloc[k] += n; computeHero(); SFX.buy(); saveAcc(); renderCharModal();
        if (n < want) toast('남은 SP가 부족해 <b>+' + n + '</b>만 투자했습니다.', 'good', 1400);
      });
    });
    const ni = nextAdvInfo(); const box = $('advBox');
    if (!ni) {
      box.innerHTML = node.special === 'okhwang' ? '<h4>👑 옥황상제 4초월 완성</h4>천상의 옥제가 궁극의 경지에 올랐습니다! 면류관의 옥구슬과 청금 후광이 온 하늘을 비춥니다.' : (node.jechon >= 4 ? '<h4>🌟 제천대성 4초월 완성</h4>천상의 원숭이 왕이 궁극의 경지에 올랐습니다! 황금 불꽃 후광과 여섯 날개가 온 하늘을 비춥니다.' : '<h4>🌟 초월 완료</h4>더 이상의 전직은 없습니다. 당신은 이미 최고의 경지에 올랐습니다!');
    } else {
      const names = ni.options.map(function (o) { return '<b>' + o.name + '</b>'; }).join(' / ');
      if (ni.can) {
        box.innerHTML = (ni.special ? '<h4>🌟 ' + specialLabel(node) + ' ' + ni.stage + '초월 가능! (Lv.' + ni.need + ' 달성)</h4>' : '<h4>⚡ 전직 가능! (Lv.' + ni.need + ' 달성)</h4>') +
          (ni.special ? (node.special === 'okhwang' ? '초월하면 <b>면류관 옥구슬 · 옥홀 · 청금 도포 · 천상의 별빛/구름 오라</b>가 더욱 성대해지고 모든 스킬이 천상의 무공으로 교체됩니다. (5초 각성 팬페어 재생)' : '초월하면 <b>금고아 · 여의봉 · 붉은/금빛 도복 · 구름/불꽃 오라</b>가 더욱 화려해지고 모든 스킬이 새로운 무공으로 교체됩니다. (5초 각성 팬페어 재생)') : '선택지: ' + names + '<br>전직하면 외형 · 스킬 · 능력치가 크게 강화됩니다.') +
          '<button type="button" class="adv-go" id="btnAdvGo">' + (ni.special ? specialLabel(node) + ' ' + ni.stage + '초월하기! ' + (node.special === 'okhwang' ? '👑' : '🌟') : '전직하기! ⚡') + '</button>';
        $('btnAdvGo').addEventListener('click', function () { SFX.click(); openAdvModal(); });
      } else {
        box.innerHTML = '<h4>' + (ni.special ? '다음 초월 (' + ni.stage + '초월): Lv.' + ni.need : '다음 전직: Lv.' + ni.need) + '</h4>현재 Lv.' + acc.level + ' — ' + (ni.need - acc.level) + '레벨 더 올리면 <b>' + names + '</b>' + (ni.special ? '(으)로 초월할 수 있어요!' : ' 중 하나로 전직할 수 있어요!') +
          '<div style="margin-top:5px;color:#8a6a3a">현재 스킬: ' + node.skills.map(function (s) { return s.name; }).join(', ') + '</div>';
      }
    }
  }

  /* -------------------------------------------------------- bag modal */
  function openBagModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderBag(); openModal('modalBag'); tutorialEvent('ui'); }
  function bonusText(b) {
    const parts = [];
    if (b.atkPct) parts.push('공격력 +' + b.atkPct + '%');
    if (b.dmgPct) parts.push('데미지 +' + b.dmgPct + '%');
    if (b.hpPct) parts.push('최대 HP +' + b.hpPct + '%');
    if (b.mpPct) parts.push('MP +' + b.mpPct + '%');
    if (b.crit) parts.push('치명타 +' + b.crit + '%');
    if (b.def) parts.push('방어력 +' + b.def);
    if (b.defPct) parts.push('방어력 +' + b.defPct + '%');
    if (b.spdPct) parts.push('이동속도 +' + b.spdPct + '%');
    return parts.join(' · ');
  }
  function accEmoji(a) { return ({ ring: '💍', necklace: '📿', earring: '💎', charm: '🧿', bracelet: '🔮', special: '🐱' })[a.slot] || '💠'; }
  /* v8.3: 장비 스탯 비교 — 같은 슬롯의 현재 장착 장비와 비교해 실제 능력치 변화량(+/-)을 계산 */
  function heroPreviewEquip(slot, id) {
    const acc = G.acc; if (!acc) return null;
    const prev = acc.equipped[slot]; const hp0 = acc.hp, mp0 = acc.mp;
    acc.equipped[slot] = id;
    const nh = computeHero();
    acc.equipped[slot] = prev; acc.hp = hp0; acc.mp = mp0; computeHero();
    return nh;
  }
  function statDeltaHtml(a) {
    const acc = G.acc; const cur = G.H; if (!acc || !cur) return '';
    if (acc.equipped[a.slot] === a.id) return '<div class="it-delta"><span class="eq-now">✓ 현재 장착 중</span></div>';
    const nh = heroPreviewEquip(a.slot, a.id); if (!nh) return '';
    const parts = [];
    const add = function (label, d, fmt) {
      if (Math.abs(d) < 1e-6) return;
      const up = d > 0;
      parts.push('<span class="' + (up ? 'up' : 'down') + '">' + (up ? '▲ ' : '▼ ') + label + ' ' + (up ? '+' : '-') + fmt(Math.abs(d)) + '</span>');
    };
    add('공격력', nh.atk - cur.atk, function (v) { return fmtBig(v); });
    add('최대HP', nh.hpMax - cur.hpMax, function (v) { return fmtBig(v); });
    add('치명타', nh.crit - cur.crit, function (v) { return (Math.round(v * 10) / 10) + '%'; });
    add('방어력', nh.def - cur.def, function (v) { return fmtNum(Math.round(v)); });
    add('이동속도', (nh.spd - cur.spd) * 100, function (v) { return Math.round(v) + '%'; });
    add('MP', nh.mpMax - cur.mpMax, function (v) { return fmtBig(v); });
    if (!parts.length) return '<div class="it-delta"><span class="eq-now">현재 장착과 동일한 효과</span></div>';
    return '<div class="it-delta">' + parts.join('') + '</div>';
  }
  function accIconHtml(a) {
    if (a.img) return '<div class="it-icon caracal-icon"><img src="' + a.img + '?v=6" alt="' + a.name + '"></div>';
    return '<div class="it-icon" style="background:' + a.color + '">' + accEmoji(a) + '</div>';
  }
  function renderBag() {
    const acc = G.acc;
    const slotNames = { ring: '반지', necklace: '목걸이', earring: '귀걸이', charm: '부적', bracelet: '팔찌', special: '특별' };
    $('equipSlots').innerHTML = ACC_SLOTS.map(function (slot) {
      const id = acc.equipped[slot]; const a = id ? ACC_BY_ID[id] : null;
      if (!a) return '<div class="eq-slot empty"><span class="es-kind">' + slotNames[slot] + '</span><div class="es-ring" style="border-color:#ddd6e6"></div><span class="es-name" style="color:#a99cba">비어 있음</span></div>';
      const ring = a.img ? '<div class="es-ring caracal-ring"><img src="' + a.img + '?v=6" alt=""></div>' : '<div class="es-ring" style="border-color:' + a.color + '"></div>';
      return '<button type="button" class="eq-slot on" data-unequip="' + slot + '" title="눌러서 해제"><span class="es-kind">' + slotNames[slot] + '</span>' + ring + '<span class="es-name">' + a.name + '</span><span class="es-unequip">해제</span></button>';
    }).join('');
    Array.prototype.forEach.call($('equipSlots').querySelectorAll('[data-unequip]'), function (b) { b.addEventListener('click', function () { unequipSlot(b.dataset.unequip); }); });
    if (!acc.inv.accessories.length) {
      $('accList').innerHTML = '<div class="item-row"><div class="it-main"><div class="it-desc">보유한 악세사리가 없습니다. 수련광장의 <b>가야 보석상</b>에서 구매해 보세요!</div></div></div>';
    } else {
      $('accList').innerHTML = acc.inv.accessories.map(function (id) {
        const a = ACC_BY_ID[id]; const equipped = acc.equipped[a.slot] === id;
        return '<div class="item-row owned">' + accIconHtml(a) + '<div class="it-main"><div class="it-name">' + a.name + ' <span class="it-tag">' + a.slotName + '</span></div><div class="it-bonus">' + bonusText(a.bonus) + '</div>' + statDeltaHtml(a) + '<div class="it-desc">' + a.desc + '</div></div>' +
          '<div class="it-side"><button type="button" class="it-btn ' + (equipped ? 'gray' : 'blue') + '" data-acc="' + id + '">' + (equipped ? '장착 중 ✓' : '장착') + '</button></div></div>';
      }).join('');
      Array.prototype.forEach.call($('accList').querySelectorAll('[data-acc]'), function (b) {
        b.addEventListener('click', function () { const id = b.dataset.acc; const a = ACC_BY_ID[id]; if (acc.equipped[a.slot] === id) unequipSlot(a.slot); else equipAcc(id); });
      });
    }
    $('potionList').innerHTML = POTIONS.map(function (pt) {
      const cnt = acc.inv.potions[pt.id] || 0; const isQuick = acc.quickPotion === pt.id;
      let btns = '<button type="button" class="it-btn ' + (cnt > 0 ? '' : 'gray') + ' small" data-use="' + pt.id + '"' + (cnt > 0 ? '' : ' disabled') + '>사용</button>';
      if (pt.kind === 'hp') btns += '<button type="button" class="it-btn ' + (isQuick ? 'gold' : 'gray') + ' small" data-quick="' + pt.id + '">' + (isQuick ? '빠른 슬롯 ✓' : '빠른 슬롯') + '</button>';
      return '<div class="item-row"><div class="it-icon" style="background:' + pt.color + '">' + (pt.kind === 'hp' ? '♥' : pt.kind === 'mp' ? '✦' : '▲') + '</div><div class="it-main"><div class="it-name">' + pt.name + ' <span class="it-tag" style="background:#efe6ff">보유 ' + cnt + '개</span></div><div class="it-desc">' + pt.desc + '</div></div><div class="it-side">' + btns + '</div></div>';
    }).join('');
    Array.prototype.forEach.call($('potionList').querySelectorAll('[data-use]'), function (b) { b.addEventListener('click', function () { if (usePotion(b.dataset.use)) renderBag(); }); });
    Array.prototype.forEach.call($('potionList').querySelectorAll('[data-quick]'), function (b) {
      b.addEventListener('click', function () { acc.quickPotion = b.dataset.quick; SFX.click(); saveAcc(); renderBag(); toast('물약 버튼에 <b>' + POTION_BY_ID[b.dataset.quick].name + '</b>을(를) 등록했습니다', 'good', 1600); });
    });
  }
  function equipAcc(id) {
    const acc = G.acc; const a = ACC_BY_ID[id]; if (!acc.inv.accessories.includes(id)) return;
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
    const acc = G.acc; const vip = isSpecialAccount(acc);
    // v7: 관리자 선물로 역사 등급 펫을 받은 일반 계정도 보유 펫으로 보고 장착할 수 있다.
    const eq = acc.pet && PET_BY_ID[acc.pet] && (acc.inv.pets[acc.pet] > 0) ? PET_BY_ID[acc.pet] : null;
    if (eq) {
      const tier = PET_TIERS[eq.tier];
      $('petEquippedInfo').innerHTML = '<div class="pi-name">' + eq.name + '<span class="pi-tier" style="background:' + tier.color + '">' + tier.name + '</span></div><div>' + eq.desc + '</div><div class="it-bonus" style="font-size:13px;margin-top:4px">' + petBonusText(eq.bonus) + '</div>';
    } else $('petEquippedInfo').innerHTML = '<div class="pi-name">장착한 펫이 없어요</div><div>펫 상점에서 알을 부화해 펫을 얻고 장착해 보세요! 펫은 전투력을 크게 올려 줍니다.</div>';
    const owned = Object.keys(acc.inv.pets).filter(function (id) { return acc.inv.pets[id] > 0 && PET_BY_ID[id]; });
    $('petCount').textContent = '(' + owned.length + '종 보유)';
    if (!owned.length) $('petGrid').innerHTML = '<div class="item-row" style="grid-column:1/-1"><div class="it-main"><div class="it-desc">아직 보유한 펫이 없습니다. 수련광장의 <b>도담의 알 부화장</b>에서 알을 사서 부화해 보세요!</div></div></div>';
    else {
      const order = { myth: 0, legend: 1, epic: 2, rare: 3 };
      owned.sort(function (a, b) { return order[PET_BY_ID[a].tier] - order[PET_BY_ID[b].tier]; });
      $('petGrid').innerHTML = owned.map(function (id) {
        const p = PET_BY_ID[id]; const tier = PET_TIERS[p.tier]; const eqp = acc.pet === id;
        return '<div class="pet-card' + (eqp ? ' equipped' : '') + '"><span class="pc-count">×' + acc.inv.pets[id] + '</span><canvas width="220" height="168" data-pet-cv="' + id + '"></canvas><div class="pc-name">' + p.name + '</div><div class="pc-tier" style="background:' + tier.color + '">' + tier.name + '</div><div class="pc-bonus">' + petBonusText(p.bonus) + '</div><button type="button" class="it-btn ' + (eqp ? 'gray' : 'blue') + '" data-pet="' + id + '">' + (eqp ? '장착 중 ✓' : '장착') + '</button></div>';
      }).join('');
      Array.prototype.forEach.call($('petGrid').querySelectorAll('[data-pet]'), function (b) {
        b.addEventListener('click', function () { const id = b.dataset.pet; acc.pet = (acc.pet === id) ? null : id; computeHero(); SFX.buy(); saveAcc(); renderPetModal(); if (G.player) G.pet.def = acc.pet ? PET_BY_ID[acc.pet] : null; });
      });
    }
    const oddsTitle = $('eggOddsTitle');
    if (oddsTitle) oddsTitle.textContent = vip ? '알 부화 확률 (역사 등급 = 사신수 청룡 · 주작 · 현무 · 백호)' : '알 부화 확률 (희귀 · 에픽 · 전설)';
    $('eggOdds').innerHTML = EGGS.map(function (egg) {
      const odds = eggOddsFor(egg, vip);
      const tiers = vip ? ['rare', 'epic', 'legend', 'myth'] : ['rare', 'epic', 'legend'];
      const pills = tiers.map(function (t) { return '<span class="odds-pill" style="background:' + PET_TIERS[t].color + '">' + PET_TIERS[t].name + ' ' + odds[t] + '%</span>'; }).join('');
      return '<div class="egg-odd"><b>' + egg.name + '</b> <span class="muted">🪙 ' + fmtNum(egg.price) + '</span><div class="odds-row">' + pills + '</div><div style="font-size:10.5px;color:#7a6a8a;margin-top:3px">보유 알 ' + (acc.inv.eggs[egg.id] || 0) + '개</div></div>';
    }).join('');
    drawPetCanvases();
  }
  function drawPetCanvases() {
    const acc = G.acc; if (!acc) return;
    const eq = acc.pet && PET_BY_ID[acc.pet] && (acc.inv.pets[acc.pet] > 0) ? PET_BY_ID[acc.pet] : null;
    if (eq) R.previewPet($('petPreviewCv'), eq, G.time); else { const c = $('petPreviewCv').getContext('2d'); c.clearRect(0, 0, $('petPreviewCv').width, $('petPreviewCv').height); }
    if (G.modalOpen === 'modalPet') Array.prototype.forEach.call($('petGrid').querySelectorAll('canvas[data-pet-cv]'), function (cv) { R.previewPet(cv, PET_BY_ID[cv.dataset.petCv], G.time); });
  }

  /* ----------------------------------------------------- quest modal */
  function openQuestModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderQuestModal(); openModal('modalQuest'); }
  function renderQuestModal() {
    const acc = G.acc; const q = QUEST_BY_ID[acc.quest.activeId];
    let html = '';
    if (q) {
      const ready = acc.quest.prog >= q.goal;
      const prog = q.type === 'dummy' ? fmtNum(acc.quest.prog) + ' / ' + fmtNum(q.goal) : acc.quest.prog + ' / ' + q.goal;
      html += '<div class="quest-card ' + (ready ? 'ready' : 'active') + '"><h4>' + (ready ? '✅ ' : '📌 ') + q.title + (q.repeat ? ' <span class="qc-tag">반복</span>' : '') + (ready ? ' — 완료! ' + (q.repeat ? '다시받기 가능' : '안내원에게 보고') : '') + '</h4><div class="qc-desc">' + q.desc + '</div>' +
        '<div class="bar-mini"><div style="width:' + clamp(acc.quest.prog / q.goal * 100, 0, 100) + '%;background:linear-gradient(90deg,#56e06a,#b9ff5a)"></div></div>' +
        '<div class="qc-prog">' + prog + '</div><div class="qc-rew">보상: ' + q.rewardText + '</div>' +
        '<div class="quest-actions"><button type="button" class="small-btn danger" id="btnQuestCancel">❌ 퀘스트 취소</button></div></div>';
    } else {
      html += '<div class="quest-card"><h4>📭 진행 중인 퀘스트 없음</h4><div class="qc-desc">아래 <b>받을 수 있는 퀘스트</b>에서 다시 받아 보세요!</div></div>';
    }
    const avail = questAvailable();
    html += '<h3 class="sec-title">받을 수 있는 퀘스트</h3>';
    if (!avail.length) html += '<div class="quest-card"><div class="qc-desc">모든 퀘스트를 완료했어요! 🎉</div></div>';
    avail.forEach(function (nq) {
      const wasDone = (acc.quest.doneIds || []).indexOf(nq.id) >= 0;
      html += '<div class="quest-card' + (nq.repeat ? ' repeat' : '') + '"><h4>' + (wasDone ? '🔄 ' : '📜 ') + nq.title + (nq.repeat ? ' <span class="qc-tag">반복</span>' : '') + '</h4><div class="qc-desc">' + nq.desc + '</div><div class="qc-rew">보상: ' + nq.rewardText + '</div>' +
        '<div class="quest-actions"><button type="button" class="small-btn primary" data-quest-accept="' + nq.id + '">' + (wasDone ? '🔄 다시받기' : '📜 받기') + '</button></div></div>';
    });
    html += '<h3 class="sec-title">완료한 퀘스트</h3>';
    const done = acc.quest.doneIds || [];
    if (!done.length) html += '<div class="quest-card"><div class="qc-desc">아직 완료한 퀘스트가 없습니다.</div></div>';
    else done.forEach(function (id) { const dq = QUEST_BY_ID[id]; if (dq) html += '<div class="quest-card cleared"><h4>✔ ' + dq.title + (dq.repeat ? ' <span class="qc-tag">반복</span>' : '') + '</h4><div class="qc-rew">보상: ' + dq.rewardText + '</div></div>'; });
    $('questList').innerHTML = html;
    const cb = $('btnQuestCancel');
    if (cb) cb.addEventListener('click', function () { SFX.click(); cancelQuest(); renderQuestModal(); });
    Array.prototype.forEach.call($('questList').querySelectorAll('[data-quest-accept]'), function (b) {
      b.addEventListener('click', function () { SFX.click(); acceptQuest(b.dataset.questAccept); renderQuestModal(); });
    });
  }

  /* ---------------------------------------------------- server modal */
  function openServerModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderServerModal(); openModal('modalServer'); }
  function renderServerModal() {
    const acc = G.acc; const node = JOBS[acc.nodeId];
    $('serverModalAccount').innerHTML = '내 캐릭터: <b>Lv.' + acc.level + ' ' + esc(acc.name) + '</b> · <b>' + esc(node.name) + '</b> · 🪙 ' + fmtNum(acc.gold) + ' · 🐾 ' + H0PetName(acc) + ' <span style="margin-left:auto;color:#2f6a3a;font-size:12px">모든 서버 100% 공유 · 자동 저장됨</span>';
    $('serverModalCards').innerHTML = SERVERS.map(function (s) { return serverCardHtml(s, false, G.serverId); }).join('');
    applyOnlineUI(); Online.refresh(); ServerConfig.refresh();
    Array.prototype.forEach.call($('serverModalCards').querySelectorAll('.server-card'), function (el) {
      el.addEventListener('click', function () {
        const sid = +el.dataset.sid;
        if (!ServerConfig.isOpen(sid) && !isSpecialAccount(G.acc)) {
          const sv = SERVER_BY_ID[sid]; const notice = ServerConfig.noticeOf(sid);
          SFX.deny(); toast('🚧 <b>' + sv.title + ' ' + sv.name + '</b>은(는) <b>점검 중 (닫힘)</b>입니다.' + (notice ? '<br>' + esc(notice) : ''), 'bad', 2600);
          return;
        }
        if (sid === G.serverId) { closeModal('modalServer'); return; }
        SFX.portal(); closeModal('modalServer');
        Online.stop(); G.serverId = sid; G.acc.serverId = sid; saveAcc(); Online.start(sid);
        loadZone('safe');
        G.player.x = G.zone.playerSpawn.x; G.player.y = G.zone.playerSpawn.y; flash(0.6); G.cam = null; updateZoneLabels();
        const sv = SERVER_BY_ID[sid];
        toast('🌐 <b>' + sv.title + ' ' + sv.name + '</b>으로 이동했습니다 — ' + G.zone.name + ' (안전지대) · 캐릭터 데이터 100% 공유', 'good', 2800);
        saveAcc();
      });
    });
  }

  /* --------------------------------------------------------- shops */
  function openShop(kind) { SFX.click(); const def = SHOPS[kind]; $('shopTitle').textContent = def.title + ' · ' + def.sub; G.shopKind = kind; renderShop(); openModal('modalShop'); tutorialEvent('ui'); }
  function renderShop() {
    const acc = G.acc; const kind = G.shopKind; const list = $('shopList');
    $('shopGold').textContent = fmtBig(acc.gold);
    if (kind === 'accessory') {
      list.innerHTML = SHOP_ACCESSORIES.map(function (a) {
        const owned = acc.inv.accessories.includes(a.id); const eq = acc.equipped[a.slot] === a.id; const afford = acc.gold >= a.price;
        let side;
        if (owned) side = '<span class="it-price">보유 중</span><button type="button" class="it-btn ' + (eq ? 'gray' : 'blue') + '" data-buy-acc="' + a.id + '">' + (eq ? '장착 중 ✓' : '장착하기') + '</button>';
        else side = '<span class="it-price">🪙 ' + fmtNum(a.price) + '</span><button type="button" class="it-btn gold" data-buy-acc="' + a.id + '"' + (afford ? '' : ' disabled') + '>' + (afford ? '구매' : '골드 부족') + '</button>';
        return '<div class="item-row' + (owned ? ' owned' : '') + '">' + accIconHtml(a) + '<div class="it-main"><div class="it-name">' + a.name + ' <span class="it-tag">' + a.slotName + '</span></div><div class="it-bonus">' + bonusText(a.bonus) + '</div>' + statDeltaHtml(a) + '<div class="it-desc">' + a.desc + '</div></div><div class="it-side">' + side + '</div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-buy-acc]'), function (b) {
        b.addEventListener('click', function () {
          const a = ACC_BY_ID[b.dataset.buyAcc];
          if (acc.inv.accessories.includes(a.id)) { if (acc.equipped[a.slot] === a.id) unequipSlot(a.slot); else equipAcc(a.id); renderShop(); return; }
          if (acc.gold < a.price) { toast('골드가 부족합니다!', 'bad'); SFX.deny(); return; }
          acc.gold -= a.price; acc.inv.accessories.push(a.id); acc.equipped[a.slot] = a.id;
          computeHero(); SFX.buy(); saveAcc(); checkAchUnlocks();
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
          acc.gold -= cost; acc.inv.potions[pt.id] = (acc.inv.potions[pt.id] || 0) + qty; SFX.buy(); saveAcc();
          toast('🧪 <b>' + pt.name + '</b> ×' + qty + ' 구매! (보유 ' + acc.inv.potions[pt.id] + '개)', 'good', 1700); renderShop();
        });
      });
    } else {
      list.innerHTML = EGGS.map(function (egg) {
        const ownedEggs = acc.inv.eggs[egg.id] || 0; const afford = acc.gold >= egg.price; const vip = isSpecialAccount(acc);
        const odds = eggOddsFor(egg, vip);
        const tiers = vip ? ['rare', 'epic', 'legend', 'myth'] : ['rare', 'epic', 'legend'];
        const pills = tiers.map(function (t) { return '<span class="odds-pill" style="background:' + PET_TIERS[t].color + '">' + PET_TIERS[t].name + ' ' + odds[t] + '%</span>'; }).join('');
        return '<div class="item-row"><div class="it-icon" style="background:linear-gradient(160deg,#fff,' + egg.color + ' 55%, ' + egg.ring + ')">🥚</div><div class="it-main"><div class="it-name">' + egg.name + ' <span class="it-tag" style="background:' + egg.color + '">보유 알 ' + ownedEggs + '개</span></div><div class="odds-row">' + pills + '</div><div class="it-desc">' + egg.desc + '</div></div>' +
          '<div class="it-side"><span class="it-price">🪙 ' + fmtNum(egg.price) + '</span><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end"><button type="button" class="it-btn gold small" data-buy-egg="' + egg.id + '"' + (afford ? '' : ' disabled') + '>구매</button><button type="button" class="it-btn small" data-hatch-egg="' + egg.id + '"' + (ownedEggs > 0 ? '' : ' disabled') + '>부화하기</button></div></div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-buy-egg]'), function (b) {
        b.addEventListener('click', function () {
          const egg = EGG_BY_ID[b.dataset.buyEgg];
          if (acc.gold < egg.price) { toast('골드가 부족합니다!', 'bad'); SFX.deny(); return; }
          acc.gold -= egg.price; acc.inv.eggs[egg.id] = (acc.inv.eggs[egg.id] || 0) + 1; SFX.buy(); saveAcc();
          toast('🥚 <b>' + egg.name + '</b> 구매! (보유 ' + acc.inv.eggs[egg.id] + '개) — 이제 부화해 보세요!', 'good', 2000); renderShop(); SFX.gachaOpen();
        });
      });
      Array.prototype.forEach.call(list.querySelectorAll('[data-hatch-egg]'), function (b) { b.addEventListener('click', function () { startGacha(b.dataset.hatchEgg); }); });
    }
  }

  /* ---------------------------------------------------------- gacha */
  function clearGachaTimers() { G.gachaTimers.forEach(function (t) { clearTimeout(t); }); G.gachaTimers = []; }
  function resetGachaFx() {
    const st = $('gachaStage'); if (st) st.className = 'gacha-stage';
    const fl = $('gachaFlash'); if (fl) fl.classList.remove('go');
    const bu = $('gachaBurst'); if (bu) bu.classList.remove('go');
    const eg = $('gachaEgg'); if (eg) eg.className = 'gacha-egg';
    const sp = $('gachaSparkles'); if (sp) sp.innerHTML = '';
    const it = $('gachaImpactText'); if (it) it.textContent = '';
    const gp = document.querySelector('.gacha-panel'); if (gp) gp.classList.remove('quake');
  }
  function startGacha(eggId) {
    const acc = G.acc; const egg = EGG_BY_ID[eggId]; if (!egg || !(acc.inv.eggs[egg.id] > 0)) return;
    acc.inv.eggs[egg.id]--; saveAcc();
    G.gacha = { eggId: eggId, stage: 'shake', pet: null, tier: null };
    if (G.modalOpen && G.modalOpen !== 'modalShop' && G.modalOpen !== 'modalGacha') closeModal(G.modalOpen);
    if (G.modalOpen === 'modalShop') { $('modalShop').classList.add('hidden'); G.modalOpen = null; }
    clearGachaTimers(); resetGachaFx();
    $('gachaTitle').textContent = '🥚 ' + egg.name + ' 부화';
    $('gachaStage').classList.remove('hidden'); $('gachaResult').classList.add('hidden');
    $('btnGachaEquip').classList.add('hidden'); $('btnGachaAgain').classList.add('hidden');
    const stage = $('gachaStage'); stage.className = 'gacha-stage shake';
    const e = $('gachaEgg'); e.className = 'gacha-egg'; void e.offsetWidth; e.classList.add('shake');
    e.style.background = 'radial-gradient(circle at 35% 28%, #fff, ' + egg.color + ' 40%, ' + egg.ring + ' 92%)';
    openModal('modalGacha'); SFX.gachaOpen();
    // 1) 알 흔들기 → 2) 균열 + 회전 빛줄기 폭발 → 3) 등급색 충격파 리빌
    G.gachaTimers.push(setTimeout(function () { if (!G.gacha) return; stage.classList.remove('shake'); stage.classList.add('crack'); e.classList.remove('shake'); e.classList.add('crack'); SFX.gachaOpen(); }, 1000));
    G.gachaTimers.push(setTimeout(function () { if (!G.gacha) return; revealGacha(); }, 1520));
  }
  function revealGacha() {
    const acc = G.acc; const g = G.gacha; if (!g) return;
    const vip = isSpecialAccount(acc);
    const roll = rollPetFromEgg(g.eggId, null, vip); const pdef = roll.pet; const tier = PET_TIERS[roll.tier];
    const isNew = !(acc.inv.pets[pdef.id] > 0);
    acc.inv.pets[pdef.id] = (acc.inv.pets[pdef.id] || 0) + 1;
    g.stage = 'reveal'; g.pet = pdef; g.tier = roll.tier; g.isNew = isNew;
    let autoEquipped = false;
    if (!acc.pet) { acc.pet = pdef.id; G.pet.def = pdef; autoEquipped = true; }
    computeHero(); saveAcc(); checkAchUnlocks();
    // ---- v5: 화면 플래시 + 회전 빛줄기 + 등급색 충격파 버스트 + 패널 퀘이크 ----
    const flashEl = $('gachaFlash'); flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
    const burstEl = $('gachaBurst'); burstEl.style.setProperty('--burst', tier.color); burstEl.classList.remove('go'); void burstEl.offsetWidth; burstEl.classList.add('go');
    const panel = document.querySelector('.gacha-panel'); if (panel) { panel.classList.remove('quake'); void panel.offsetWidth; panel.classList.add('quake'); }
    const stageEl = $('gachaStage'); if (stageEl) { stageEl.classList.remove('shake'); stageEl.classList.add('crack'); }
    for (let i = 0; i < 16; i++) (function (k) { G.gachaTimers.push(setTimeout(function () { addFloatSparkle(tier.color, $('gachaSparkles')); }, k * 34)); })(i);
    G.gachaTimers.push(setTimeout(function () { flashEl.classList.remove('go'); }, 1000));
    const tierEl = $('gachaTier'); tierEl.textContent = tier.name + ' 등급' + (isNew ? ' · NEW!' : ' · 중복'); tierEl.style.background = tier.color;
    $('gachaName').textContent = pdef.name; $('gachaName').style.color = tier.color === '#3fa9f5' ? '#1f6fb8' : tier.color;
    $('gachaDesc').textContent = pdef.desc; $('gachaBonus').textContent = '💪 ' + petBonusText(pdef.bonus);
    $('gachaDupe').textContent = autoEquipped ? '🐾 펫이 없어서 자동으로 장착되었습니다!' : (isNew ? '🎉 새로운 펫을 얻었습니다!' : '이미 보유 중인 펫입니다 (보유 ×' + acc.inv.pets[pdef.id] + ')');
    R.previewPet($('gachaPetCv'), pdef, G.time);
    const impactTxt = roll.tier === 'myth' ? '✨ 역사 등급 강림!! ✨' : roll.tier === 'legend' ? '🌟 전설 등급 등장! 🌟' : roll.tier === 'epic' ? '💜 에픽 등급! 💜' : '💙 희귀 등급! 💙';
    $('gachaImpactText').textContent = (isNew ? 'NEW! ' : '') + impactTxt;
    const resEl = $('gachaResult'); resEl.style.setProperty('--burst', tier.color); resEl.style.setProperty('--glow', tier.glow);
    $('gachaBurstBg').style.setProperty('--glow', tier.glow);
    // 충격파가 퍼진 뒤 결과 화면으로 전환
    G.gachaTimers.push(setTimeout(function () {
      if (G.gacha !== g) return;
      $('gachaStage').classList.add('hidden'); $('gachaResult').classList.remove('hidden');
      const eqBtn = $('btnGachaEquip'); eqBtn.classList.remove('hidden'); eqBtn.textContent = acc.pet === pdef.id ? '장착 중 ✓' : '장착하기'; eqBtn.disabled = acc.pet === pdef.id;
      const again = $('btnGachaAgain');
      if ((acc.inv.eggs[g.eggId] || 0) > 0) { again.classList.remove('hidden'); again.textContent = '한 번 더 부화! (보유 알 ' + acc.inv.eggs[g.eggId] + '개)'; } else again.classList.add('hidden');
      for (let i = 0; i < 14; i++) (function (k) { G.gachaTimers.push(setTimeout(function () { addFloatSparkle(tier.color, resEl); }, k * 55)); })(i);
    }, 380));
    SFX.gachaReveal(roll.tier);
    flash(0.2);
  }
  function addFloatSparkle(color, host) {
    const st = host || $('gachaSparkles'); if (!st) return;
    if (host && getComputedStyle(st).position === 'static') st.style.position = 'relative';
    const s = document.createElement('span');
    s.style.cssText = 'position:absolute;left:' + rand(8, 90) + '%;top:' + rand(8, 90) + '%;width:' + rand(8, 18) + 'px;height:' + rand(8, 18) + 'px;background:' + color + ';border-radius:50%;box-shadow:0 0 14px ' + color + ', 0 0 4px #fff;opacity:1;transition:opacity .9s, transform .9s;transform:translateY(0) scale(1);pointer-events:none;z-index:2';
    st.appendChild(s); requestAnimationFrame(function () { s.style.opacity = '0'; s.style.transform = 'translateY(' + rand(-50, 50) + 'px) scale(0.2)'; });
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 1000);
  }

  /* ----------------------------------------------------- adv modal */
  function openAdvModal() {
    const ni = nextAdvInfo(); if (!ni) return;
    if (!ni.can) { toast((ni.special ? specialLabel(JOBS[G.acc.nodeId]) + ' ' + ni.stage + '초월' : '전직') + '은 Lv.' + ni.need + '에 가능합니다! (현재 Lv.' + G.acc.level + ')', 'bad', 1800); return; }
    G.advOptions = ni.options; G.advSel = -1;
    const node = JOBS[G.acc.nodeId];
    if (ni.special) {
      $('advTitle').textContent = '🌟 ' + specialLabel(node) + ' ' + ni.stage + '초월 — Lv.' + ni.need + ' 달성!';
      $('advSub').innerHTML = '<b>' + esc(node.name) + '</b>의 초월이 시작됩니다! 외형(' + (node.special === 'okhwang' ? '면류관 옥구슬 · 옥홀 · 청금 도포 · 천상의 별빛/구름 오라' : '금고아 · 여의봉 · 도복 · 구름/불꽃 오라') + ')이 더욱 ' + (node.special === 'okhwang' ? '성대' : '화려') + '해지고 <b>모든 스킬이 새로운 무공으로 교체</b>됩니다. 🌟 5초 각성 팬페어가 울려 퍼집니다!';
    } else {
      $('advTitle').textContent = '⚡ ' + (ni.stage === 3 ? '초월' : ni.stage + '차 전직') + ' — Lv.' + ni.need + ' 달성!';
      $('advSub').innerHTML = '<b>' + node.name + '</b>의 운명이 갈라집니다! ' + (ni.options.length > 1 ? '두 갈래 길 중 하나를 선택하세요. ' : '') + '전직하면 <b>외형 · 무기 · 오라 · 스킬</b>이 바뀌고 능력치가 크게 상승합니다.';
    }
    $('advCards').innerHTML = ni.options.map(function (o, i) {
      const boost = o.boost;
      const boostTxt = '공격력 ×' + boost.atk + ' · 최대 HP ×' + boost.hp + ' · MP ×' + boost.mp + ' · 치명타 +' + boost.crit + '% · 방어 +' + boost.def + ' · 속도 +' + Math.round(boost.spd * 100) + '%';
      const skillsHtml = o.skills.map(function (s, k) { return '<div class="ac-skill"><b>' + ['Q', 'W', 'E'][k] + ' · ' + esc(s.name) + '</b> <span>MP ' + s.mp + ' · ' + s.cd + '초</span><br>' + esc(s.desc) + '</div>'; }).join('');
      return '<div class="adv-card" data-adv="' + i + '"><canvas width="440" height="300" data-adv-cv="' + i + '"></canvas><h3>' + o.name + '</h3><div class="ac-desc">' + o.desc + '</div><div class="ac-boost">' + boostTxt + '</div><div class="ac-skills">' + skillsHtml + '</div></div>';
    }).join('');
    Array.prototype.forEach.call($('advCards').querySelectorAll('.adv-card'), function (card) {
      card.addEventListener('click', function () {
        G.advSel = +card.dataset.adv; SFX.click();
        Array.prototype.forEach.call($('advCards').querySelectorAll('.adv-card'), function (c) { c.classList.toggle('sel', +c.dataset.adv === G.advSel); });
        $('btnAdvConfirm').disabled = false;
        $('btnAdvConfirm').textContent = (ni.special ? '🌟 ' : '⚡ ') + ni.options[G.advSel].name + (ni.special ? '(으)로 초월 확정!' : '(으)로 전직 확정!');
      });
    });
    Array.prototype.forEach.call($('advCards').querySelectorAll('canvas[data-adv-cv]'), function (cv) { R.previewJob(cv, ni.options[+cv.dataset.advCv].id, G.time, { caracal: !!G.H.caracal, doge: !!G.H.doge }); });
    $('btnAdvConfirm').disabled = true; $('btnAdvConfirm').textContent = ni.special ? '초월할 단계를 선택하세요' : '전직할 길을 선택하세요';
    openModal('modalAdv');
  }
  function confirmAdvance() {
    if (G.advSel < 0 || !G.advOptions[G.advSel]) return;
    const target = G.advOptions[G.advSel];
    const acc = G.acc; const p = G.player;
    acc.nodeId = target.id; computeHero();
    acc.hp = G.H.hpMax; acc.mp = G.H.mpMax;
    p.cds = { q: 0, w: 0, e: 0 }; p.attackCd = 0; p.attackAnim = 0;
    G.buffs = { atk: { v: 0, until: 0 }, spd: { v: 0, until: 0 } };
    closeModal('modalAdv'); closeModal('modalChar'); syncSkillsHud();
    const isSpecial = !!target.special;
    const specialSt = specialStage(target) || 0;
    const spLabel = specialLabel(target);
    if (target.special === 'okhwang') {
      SFX.okhwangAwaken(specialSt);
      G.fanfare = { kind: 'okhwang', stage: specialSt, duration: 5.0, at: Date.now() };
      flash(0.95); shake(20);
    } else if (target.special === 'jecheon') {
      SFX.jecheonAwaken(target.jechon);
      G.fanfare = { kind: 'jecheon', stage: target.jechon, duration: 5.0, at: Date.now() };
      flash(0.95); shake(20);
    } else {
      SFX.advance(target.lineId, target.stage);
      G.fanfare = { kind: 'advance', jobLine: target.lineId, stage: target.stage, at: Date.now() };
      flash(0.85); shake(14);
    }
    if (p) { addEffect({ kind: 'levelup', x: p.x, y: p.y + 10, color: target.weapon.color, dur: 1.5 }); burst(p.x, p.y - 50, target.weapon.color, 40, 460, 9, true); }
    const cut = $('cutin'); cut.classList.remove('hidden');
    $('cutinSmall').textContent = isSpecial ? spLabel + ' ' + specialSt + '초월 각성 · ' + acc.name : ((JOBS[acc.nodeId].stage === 3 ? '초월 전직' : JOBS[acc.nodeId].stage + '차 전직') + ' · ' + acc.name);
    $('cutinBig').textContent = isSpecial ? spLabel + ' ' + specialSt + '초월' : target.name;
    cut.classList.toggle('jechon', isSpecial);
    cut.classList.toggle('okhwang', target.special === 'okhwang');
    clearTimeout(G.cutinTimer); G.cutinTimer = setTimeout(function () { cut.classList.add('hidden'); }, isSpecial ? 3600 : 2300);
    toast(isSpecial ? (target.special === 'okhwang' ? '👑 <b>옥황상제 ' + specialSt + '초월 각성!</b> 면류관의 옥구슬과 옥홀이 더욱 빛납니다. (5초 각성 팬페어)' : '🌟 <b>제천대성 ' + specialSt + '초월 각성!</b> 금고아와 여의봉이 더욱 강해졌습니다. (5초 각성 팬페어)') : '⚡ <b>' + target.name + '</b>(으)로 전직했습니다! 전용 전직 팬페어가 울려 퍼집니다.', 'lvl', 3400);
    addExp(0); saveAcc();
  }

  /* ----------------------------------------------------- settings modal */
  function renderSettings() {
    if (!$('modalSettings')) return;
    $('setBgm').value = Math.round(G.settings.bgm * 100); $('setBgmVal').textContent = Math.round(G.settings.bgm * 100) + '%';
    $('setSfx').value = Math.round(G.settings.sfx * 100); $('setSfxVal').textContent = Math.round(G.settings.sfx * 100) + '%';
    $('setFxLevel').value = Math.round(G.settings.fx * 100); $('setFxVal').textContent = G.settings.fx <= 0.02 ? '꺼짐' : Math.round(G.settings.fx * 100) + '%';
    $('setFx').checked = G.settings.fx > 0.02;
    if ($('setDmgNum')) { $('setDmgNum').checked = G.settings.damageNumbers !== false; $('setDmgNumVal').textContent = G.settings.damageNumbers !== false ? '켜짐' : '꺼짐'; }
    syncAutoPotUI();
    Array.prototype.forEach.call(document.querySelectorAll('[data-quality]'), function (b) { b.classList.toggle('on', b.dataset.quality === (G.settings.quality || 'high')); });
    const db = $('btnDmg'); if (db) { db.classList.toggle('off', G.settings.damageNumbers === false); db.textContent = G.settings.damageNumbers === false ? '🔇' : '🔢'; }
    updateOrientButtons();
    const curPreset = (G.settings.layout && G.settings.layout.preset) || 'default';
    Array.prototype.forEach.call(document.querySelectorAll('.lay-preset'), function (b) { b.classList.toggle('on', b.dataset.layout === curPreset); });
    const note = $('layoutNote');
    if (note) note.textContent = curPreset === 'custom' ? '✅ 직접 배치한 커스텀 버튼 위치가 저장되어 있어요. (프리셋 선택 또는 초기화 가능)' : '프리셋을 고르거나 \'드래그로 직접 배치\'를 눌러 조이스틱·공격·스킬 버튼을 원하는 위치에 옮길 수 있어요. (자동 저장)';
  }
  function openSettings() { if (G.dead) return; SFX.click(); closeDialogue(); renderSettings(); openModal('modalSettings'); }
  /* v8.3: 자동 물약 토글 UI 동기화 (HUD 칩 + 설정 스위치) */
  function syncAutoPotUI() {
    const on = !!G.settings.autoPotion;
    const b = $('btnAutoPot'); if (b) b.classList.toggle('on', on);
    const st = $('autoPotState'); if (st) st.textContent = on ? 'ON' : 'OFF';
    const sw = $('setAutoPot'); if (sw) sw.checked = on;
    const sv = $('setAutoPotVal'); if (sv) sv.textContent = on ? '켜짐' : '꺼짐';
  }
  function toggleAutoPotion(force) {
    G.settings.autoPotion = force !== undefined ? !!force : !G.settings.autoPotion;
    saveSettings(); syncAutoPotUI(); SFX.click();
    toast(G.settings.autoPotion ? '🧪 <b>자동 물약 켜짐</b> — HP 35% 이하가 되면 HP 물약을 자동으로 사용합니다' : '🧪 자동 물약 꺼짐', G.settings.autoPotion ? 'good' : '', 1700);
  }

  /* =========================================== v5: 버튼 배치 편집 모드 */
  function setLayoutPreset(preset) {
    if (!LAYOUT_PRESETS[preset]) return;
    G.settings.layout = { preset: preset }; saveSettings(); applyControlLayout(); renderSettings();
    toast('🎮 버튼 배치: <b>' + LAYOUT_PRESETS[preset].label + '</b> 프리셋 적용 (자동 저장)', 'good', 1700);
    SFX.buy();
  }
  function resetLayout() {
    G.settings.layout = { preset: 'default' }; saveSettings(); applyControlLayout(); renderSettings();
    toast('↺ 버튼 배치를 <b>기본형</b>으로 초기화했습니다', 'good', 1700); SFX.buy();
  }
  function startLayoutEdit() {
    if (G.dead) return;
    closeModal('modalSettings');
    const cur = getActiveLayout();
    G.layoutEditBaseScale = cur.scale || 1;
    G.layoutEditItems = {}; CTRL_KEYS.forEach(function (k) { const it = cur.items[k] || LAYOUT_PRESETS.default.items[k]; G.layoutEditItems[k] = { side: it.side, x: it.x, y: it.y }; });
    G.layoutEditing = {};
    document.body.classList.add('hud-editing');
    $('layoutEditBar').classList.remove('hidden');
    applyControlLayout();
    toast('🎮 <b>버튼 배치 편집</b> — 버튼과 조이스틱을 드래그해 원하는 위치에 놓으세요!', 'gold', 2600);
    SFX.click();
  }
  function finishLayoutEdit(save) {
    if (!G.layoutEditing) return;
    if (save) {
      const items = {};
      CTRL_KEYS.forEach(function (k) { const it = G.layoutEditItems && G.layoutEditItems[k]; items[k] = it ? { side: it.side, x: Math.round(it.x), y: Math.round(it.y) } : LAYOUT_PRESETS.default.items[k]; });
      G.settings.layout = { preset: 'custom', scale: G.layoutEditBaseScale || 1, items: items };
      saveSettings();
      toast('💾 버튼 배치를 저장했습니다!', 'good', 1800); SFX.buy();
    } else { toast('버튼 배치 편집을 취소했습니다', '', 1400); }
    G.layoutEditing = null; G.layoutEditItems = null;
    document.body.classList.remove('hud-editing');
    $('layoutEditBar').classList.add('hidden');
    Array.prototype.forEach.call(document.querySelectorAll('#hud .dragging'), function (el) { el.classList.remove('dragging'); });
    applyControlLayout();
  }
  function bindLayoutDrag(key, el) {
    if (!el) return;
    el.addEventListener('pointerdown', function (e) {
      if (!G.layoutEditing) return;
      e.preventDefault(); e.stopPropagation();
      const start = localPointer(e);
      const startLeft = el.offsetLeft, startTop = el.offsetTop;
      const w = el.offsetWidth, h = el.offsetHeight;
      const vp = getLocalViewport();
      try { el.setPointerCapture(e.pointerId); } catch (err) { }
      el.classList.add('dragging');
      el.style.left = startLeft + 'px'; el.style.top = startTop + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.transform = 'none';
      let lastLeft = startLeft, lastTop = startTop;
      const move = function (ev) {
        if (ev.pointerId !== e.pointerId) return;
        ev.preventDefault();
        const pt = localPointer(ev);
        lastLeft = clamp(startLeft + (pt.x - start.x), 2, vp.w - w - 2);
        lastTop = clamp(startTop + (pt.y - start.y), 2, vp.h - h - 2);
        el.style.left = lastLeft + 'px'; el.style.top = lastTop + 'px';
      };
      const up = function (ev) {
        if (ev.pointerId !== e.pointerId) return;
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        const lvp = getLocalViewport();
        const sc = G.ctrlScale || 1;
        const side = (lastLeft + w / 2 < lvp.w / 2) ? 'left' : 'right';
        const x = side === 'left' ? lastLeft / sc : (lvp.w - (lastLeft + w)) / sc;
        const y = (lvp.h - (lastTop + h)) / sc;
        if (CTRL_KEYS.indexOf(key) >= 0) G.layoutEditItems[key] = { side: side, x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) };
        applyControlLayout();
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  /* -------------------------------------------------------- map modal */
  function renderMapModal() {
    const acc = G.acc; const zone = G.zone;
    $('mapTitle').textContent = '🗺 지도 — ' + SERVER_BY_ID[G.serverId].title + ' ' + SERVER_BY_ID[G.serverId].name + ' · ' + zone.name;
    const boss = G.enemies[0] && G.enemies[0].def.tier === 'boss' ? { x: G.enemies[0].x, y: G.enemies[0].y } : (zone.bossSpawn && G.zoneKind !== 'pvp' ? { x: zone.bossSpawn.x, y: zone.bossSpawn.y } : null);
    R.drawZoneMap($('zoneMapCv'), zone, { player: { x: G.player.x, y: G.player.y, facing: G.player.facing }, boss: boss, dummies: G.dummies, t: G.time });
    R.drawWorldMap($('worldMapCv'), G.serverId, G.zoneKind, { t: G.time });
    const zoneDescs = {
      safe: '안전지대 — 허수아비 · NPC 상점 · 5개 포탈', normal: '일반 사냥터 — 몬스터 Lv.' + acc.level,
      elite: '엘리트 사냥터 (Lv.15+) — 엘리트 Lv.' + Math.min(CFG.MAX_LEVEL, acc.level + 2), boss: '보스 사냥터 (Lv.30+) — ' + (MONSTERS[SERVER_BY_ID[G.serverId].boss] ? MONSTERS[SERVER_BY_ID[G.serverId].boss].name : '보스'),
      pvp: 'PVP 온라인 아레나 — 실시간 1v1 매칭', final: '최종 결전지 (Lv.80+) — 구산중 원혼왕 (극악)',
    };
    const kinds = ['safe', 'normal', 'elite', 'boss', 'pvp', 'final'];
    const titles = { safe: '김해 수련광장', normal: SERVER_BY_ID[G.serverId].zones.normal.name, elite: SERVER_BY_ID[G.serverId].zones.elite.name, boss: SERVER_BY_ID[G.serverId].zones.boss.name, pvp: '온라인 아레나', final: '김해구산중학교' };
    $('mapZoneList').innerHTML = kinds.map(function (k) {
      const cur = k === G.zoneKind;
      const lock = zoneLockReason(k);
      const locked = !!lock;
      return '<div class="map-zone' + (cur ? ' cur' : '') + '"><b>' + titles[k] + (cur ? ' <span class="mz-here">현재 위치</span>' : '') + (locked ? ' 🔒 Lv.' + zoneLevelReq(k) + '+' : '') + '</b><span>' + zoneDescs[k] + '</span>' +
        '<button type="button" class="map-tp-btn' + (cur || locked ? ' off' : '') + '" data-tp="' + k + '"' + (cur || locked ? ' disabled' : '') + '>' + (cur ? '📍 현재 위치' : locked ? '🔒 ' + lock : '⚡ 텔레포트') + '</button></div>';
    }).join('');
    Array.prototype.forEach.call($('mapZoneList').querySelectorAll('[data-tp]'), function (b) {
      b.addEventListener('click', function () {
        const k = b.dataset.tp; if (!k || k === G.zoneKind) return;
        SFX.click(); closeModal('modalMap'); travelTo(k);
      });
    });
  }
  function openMapModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderMapModal(); openModal('modalMap'); }

  /* -------------------------------------------------------- pvp modal */
  function renderPvpModal() {
    const pv = pvpData(); const tier = pvpTier(pv.rating);
    $('pvpTierBadge').textContent = tier.name; $('pvpTierBadge').style.background = tier.color;
    $('pvpRating').textContent = '★ ' + pv.rating;
    $('pvpStats').innerHTML = '<div class="stat-cell"><span class="sc-k">승리</span><span class="sc-v">' + pv.wins + '</span></div><div class="stat-cell"><span class="sc-k">패배</span><span class="sc-v">' + pv.losses + '</span></div><div class="stat-cell"><span class="sc-k">연승</span><span class="sc-v">' + pv.streak + '</span></div><div class="stat-cell"><span class="sc-k">최고 랭크</span><span class="sc-v">' + pv.best + '</span></div>';
    const list = pvpRankList();
    $('pvpRankList').innerHTML = list.map(function (x, i) {
      const t = pvpTier(x.rating);
      return '<div class="rank-row' + (x.me ? ' me' : '') + (x.real ? ' real' : '') + '"><span class="rk-no">' + (i + 1) + '</span><span class="rk-name">' + esc(x.name) + (x.real ? ' <span class="rk-real">🎮 실시간' + (x.level ? ' · Lv.' + x.level : '') + '</span>' : '') + '</span><span class="rk-tier" style="background:' + t.color + '">' + t.name + '</span><span class="rk-pt">★ ' + x.rating + '</span></div>';
    }).join('');
    $('pvpServerInfo').textContent = '현재 서버: ' + SERVER_BY_ID[G.serverId].title + ' ' + SERVER_BY_ID[G.serverId].name + ' · 랭크 전적은 3개 서버에서 100% 공유됩니다.' + (onlineConnected() ? ' · 🌐 실제 온라인 플레이어 ' + ((G.pvpRemote || []).length + 1) + '명' : ' · ⚠ 오프라인');
  }
  function openPvpModal() { if (G.dead) return; SFX.click(); closeDialogue(); renderPvpModal(); openModal('modalPvp'); refreshPvpRemote().then(function () { if (G.modalOpen === 'modalPvp') renderPvpModal(); }); }

  /* ========================================================== EVENTS */
  $('btnNewStart').addEventListener('click', function () {
    SFX.click();
    $('inpStudentId').value = ''; $('inpName').value = ''; $('inpPw').value = ''; $('idCheckMsg').textContent = ''; $('idCheckMsg').className = 'check-msg';
    G.idChecked = { id: '', name: '', ok: false }; G.selJob = 'sword';
    showScreen('create');
  });
  $('btnContinue').addEventListener('click', function () { SFX.click(); G.acc = G.acc; showScreen('login'); });
  $('btnTitleHelp').addEventListener('click', function () { SFX.click(); openModal('modalHelp'); });
  $('btnLoginBack').addEventListener('click', function () { SFX.click(); showScreen('title'); });
  $('btnLoginGo').addEventListener('click', submitLogin);
  $('btnRecentForget') && $('btnRecentForget').addEventListener('click', function () {
    SFX.click(); recentLoginForget();
    $('inpLoginId').value = ''; $('inpLoginName').value = ''; $('inpLoginPw').value = '';
    $('recentLogin').classList.add('hidden'); $('loginError').classList.remove('show');
    try { $('inpLoginId').focus(); } catch (e) { }
  });
  ['inpLoginId', 'inpLoginName', 'inpLoginPw'].forEach(function (id) { $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') submitLogin(); }); });
  $('btnCreateClose').addEventListener('click', function () { SFX.click(); showScreen('title'); });
  $('btnCheckId').addEventListener('click', checkDuplicate);
  ['inpStudentId', 'inpName'].forEach(function (id) { $(id).addEventListener('input', refreshIdCheck); });
  $('btnCreateGo').addEventListener('click', createAccount);
  $('inpPw').addEventListener('keydown', function (e) { if (e.key === 'Enter') createAccount(); });
  $('btnServerClose').addEventListener('click', function () { SFX.click(); showScreen('title'); });
  $('btnServerEnter').addEventListener('click', function () {
    if (!ServerConfig.isOpen(G.selServer) && !isSpecialAccount(G.acc)) {
      const sv = SERVER_BY_ID[G.selServer]; const notice = ServerConfig.noticeOf(G.selServer);
      SFX.deny(); toast('🚧 <b>' + sv.title + ' ' + sv.name + '</b>은(는) <b>점검 중 (닫힘)</b>입니다.' + (notice ? '<br>' + esc(notice) : ''), 'bad', 2600);
      renderServerScreen(); return;
    }
    unlockAudio(); SFX.portal(); enterGame(G.selServer, 'safe');
    if (isSpecialAccount(G.acc) && !ServerConfig.isOpen(G.selServer)) toast('🔧 <b>관리자 권한</b>으로 점검 중인 서버에 입장했습니다.', 'gold', 2400);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
    b.addEventListener('click', function () { SFX.click(); const id = b.dataset.close; if (id === 'modalShop' && G.gacha) return; closeModal(id); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    m.addEventListener('pointerdown', function (e) { if (e.target === m && m.id !== 'modalGacha') closeModal(m.id); });
  });

  $('btnChar').addEventListener('click', openCharModal);
  $('hudSpend').addEventListener('click', openCharModal);
  $('btnBag').addEventListener('click', openBagModal);
  $('btnPet').addEventListener('click', openPetModal);
  $('btnQuest').addEventListener('click', openQuestModal);
  if ($('btnAch')) $('btnAch').addEventListener('click', function () { openCodexModal(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-codex-tab]'), function (b) {
    b.addEventListener('click', function () {
      SFX.click(); G.codexTab = b.dataset.codexTab === 'bestiary' ? 'bestiary' : 'ach'; renderCodex();
      if (G.codexTab === 'bestiary') { try { drawCodexPreviews(); } catch (e) { } }
    });
  });
  if ($('achList')) $('achList').addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-claim-ach]') : null;
    if (!btn) return;
    e.preventDefault();
    claimAchievement(btn.dataset.claimAch);
  });
  $('btnServer').addEventListener('click', openServerModal);
  $('btnMap').addEventListener('click', openMapModal);
  $('btnPvp').addEventListener('click', openPvpModal);
  $('btnSettings').addEventListener('click', openSettings);
  // v7: 관리자 패널 버튼/조작 (특별 계정 전용)
  $('btnAdmin').addEventListener('click', function () { openAdminModal(); });
  $('admLevelSet').addEventListener('click', adminSetLevel);
  $('admGoldAdd').addEventListener('click', function () { adminApplyGold(true); });
  $('admGoldSet').addEventListener('click', function () { adminApplyGold(false); });
  $('admDmgSet').addEventListener('click', function () { adminSetDmg(false); });
  $('admDmgReset').addEventListener('click', function () { adminSetDmg(true); });
  $('admHpSet').addEventListener('click', adminSetHpMult);
  $('admHeal').addEventListener('click', adminFullHeal);
  $('admGrantPetBtn').addEventListener('click', function () { adminGrantPet($('admGrantPet').value); });
  $('admGrantAccBtn').addEventListener('click', function () { adminGrantAcc($('admGrantAcc').value); });
  $('admGiftClose').addEventListener('click', function () { G.admin.target = null; renderAdminPlayers(); renderAdminGiftTarget(); SFX.click(); });
  $('admRefreshPlayers').addEventListener('click', function () { SFX.click(); adminFetchPlayers().then(function () { if (G.modalOpen === 'modalAdmin') renderAdminPlayers(); adminStatus('실시간 접속자 목록을 갱신했습니다.', 'good'); }); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-admin-filter]'), function (b) {
    b.addEventListener('click', function () {
      G.admin.filter = b.dataset.adminFilter; SFX.click();
      Array.prototype.forEach.call(document.querySelectorAll('[data-admin-filter]'), function (x) { x.classList.toggle('on', x === b); });
      renderAdminPlayers();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-gift-exp-preset]'), function (b) {
    b.addEventListener('click', function () {
      const parts = String(b.dataset.giftExpPreset || '100,10').split(',');
      $('admGiftExpPct').value = parts[0] || 100; $('admGiftExpMin').value = parts[1] || 10; SFX.click();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-gift-gold]'), function (b) {
    b.addEventListener('click', function () { $('admGiftGold').value = b.dataset.giftGold || 100000; SFX.click(); });
  });
  $('admSendExp').addEventListener('click', function () {
    adminSendGift('exp', { percent: clamp(Math.round(Number($('admGiftExpPct').value) || 100), 10, 1000), minutes: clamp(Math.round(Number($('admGiftExpMin').value) || 10), 1, 180) });
  });
  $('admSendGold').addEventListener('click', function () {
    adminSendGift('gold', { amount: Math.max(1, Math.round(Number($('admGiftGold').value) || 100000)) });
  });
  $('admSendPet').addEventListener('click', function () { adminSendGift('pet', { petId: $('admGiftPet').value }); });
  $('admSendAcc').addEventListener('click', function () { adminSendGift('acc', { accId: $('admGiftAcc').value }); });
  $('btnOrient').addEventListener('click', toggleOrientationQuick);
  $('btnSound').addEventListener('click', function () {
    const acc = G.acc; if (!acc) return;
    acc.sound = !(acc.sound !== false); SFX.setEnabled(acc.sound);
    $('btnSound').textContent = acc.sound ? '🔊' : '🔇'; saveAcc(); SFX.click();
  });
  $('advAlert').addEventListener('click', function () { SFX.click(); openAdvModal(); });
  $('btnAdvConfirm').addEventListener('click', confirmAdvance);
  $('btnSaveNow').addEventListener('click', function () { saveAcc(); SFX.buy(); toast('💾 저장 완료! (골드 · 레벨 · 장비 · 펫 모두 저장됨)', 'good', 1800); });
  $('btnSaveTitle').addEventListener('click', function () { saveAcc(); SFX.click(); closeAllModals(); closeDialogue(); G.acc = null; G.accountId = null; showScreen('title'); });

  // settings
  $('setBgm').addEventListener('input', function () { G.settings.bgm = +$('setBgm').value / 100; $('setBgmVal').textContent = Math.round(G.settings.bgm * 100) + '%'; applyAudioSettings(); saveSettings(); });
  $('setSfx').addEventListener('input', function () { G.settings.sfx = +$('setSfx').value / 100; $('setSfxVal').textContent = Math.round(G.settings.sfx * 100) + '%'; applyAudioSettings(); saveSettings(); });
  $('setSfx').addEventListener('change', function () { SFX.click(); });
  $('setFxLevel').addEventListener('input', function () { G.settings.fx = +$('setFxLevel').value / 100; $('setFx').checked = G.settings.fx > 0.02; $('setFxVal').textContent = G.settings.fx <= 0.02 ? '꺼짐' : Math.round(G.settings.fx * 100) + '%'; applyAudioSettings(); saveSettings(); });
  $('setFx').addEventListener('change', function () { G.settings.fx = $('setFx').checked ? (Math.max(0.5, +$('setFxLevel').value / 100 || 1)) : 0; $('setFxLevel').value = Math.round(G.settings.fx * 100); $('setFxVal').textContent = G.settings.fx <= 0.02 ? '꺼짐' : Math.round(G.settings.fx * 100) + '%'; applyAudioSettings(); saveSettings(); });
  Array.prototype.forEach.call(document.querySelectorAll('button[data-orient]'), function (b) {
    b.addEventListener('click', function () { SFX.click(); setOrientation(b.dataset.orient); });
  });
  $('btnPvpEnter').addEventListener('click', function () { SFX.click(); startPvpQueue(); });
  $('btnPvpLeaveWait').addEventListener('click', function () { stopPvpQueue(true); });
  $('pvpExitBtn').addEventListener('click', function () { SFX.click(); leavePvpToSafe(); });
  $('btnPvpResultExit').addEventListener('click', function () { SFX.click(); leavePvpToSafe(); });
  $('portalPrompt').addEventListener('click', function (e) { e.preventDefault(); if (G.nearPortal && !G.dead) { SFX.click(); travelTo(G.nearPortal.to); } });
  $('questAgainBtn').addEventListener('click', function () { SFX.click(); acceptBestQuest(); });
  /* v8.4: 왼쪽 HUD 퀘스트 카드 탭 — 완료 상태면 즉시 보상 수령, 아니면 퀘스트 모달 열기 */
  $('questTracker').addEventListener('click', function (e) {
    if (G.layoutEditing) return;
    if (e.target && e.target.closest && e.target.closest('#questAgainBtn')) return;
    const acc = G.acc; if (!acc) return;
    const q = QUEST_BY_ID[acc.quest.activeId];
    if (q && acc.quest.prog >= q.goal) { SFX.click(); if (q.repeat) { acceptBestQuest(); } else if (!G.dead) { claimQuest(); } return; }
    SFX.click(); openQuestModal();
  });
  $('btnDmg').addEventListener('click', function () {
    G.settings.damageNumbers = G.settings.damageNumbers === false; saveSettings(); renderSettings(); SFX.click();
    toast(G.settings.damageNumbers ? '🔢 데미지 숫자 표시 <b>켜짐</b>' : '🔕 데미지 숫자 표시 <b>꺼짐</b> (화면이 깔끔해집니다)', 'good', 1600);
  });
  $('setDmgNum').addEventListener('change', function () {
    G.settings.damageNumbers = $('setDmgNum').checked; saveSettings(); renderSettings(); SFX.click();
    toast(G.settings.damageNumbers ? '🔢 데미지 숫자 표시 <b>켜짐</b>' : '🔕 데미지 숫자 표시 <b>꺼짐</b>', 'good', 1500);
  });
  if ($('btnAutoPot')) $('btnAutoPot').addEventListener('click', function () { toggleAutoPotion(); });
  if ($('setAutoPot')) $('setAutoPot').addEventListener('change', function () { toggleAutoPotion($('setAutoPot').checked); });
  (function () {
    /* v8.3: 모바일에서 설정 스위치를 직접 탭해도 확실히 토글되도록 슬라이더 클릭을 직접 처리 (setFx·setDmgNum·setAutoPot 공통) */
    Array.prototype.forEach.call(document.querySelectorAll('.switch .slider'), function (sl) {
      sl.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        const inp = sl.parentElement.querySelector('input[type="checkbox"]'); if (!inp) return;
        inp.checked = !inp.checked;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  })();
  syncAutoPotUI();
  Array.prototype.forEach.call(document.querySelectorAll('[data-quality]'), function (b) {
    b.addEventListener('click', function () {
      const q = b.dataset.quality; if (['high', 'medium', 'low'].indexOf(q) < 0) return;
      G.settings.quality = q; applyQuality(); saveSettings(); renderSettings(); SFX.click();
      toast('🎨 그래픽 품질: <b>' + ({ high: '높음', medium: '보통', low: '낮음' })[q] + '</b>' + (q === 'low' ? ' — 발광·그림자 최소화로 최고 속도!' : ''), 'good', 1700);
    });
  });

  // Gacha buttons
  $('btnGachaEquip').addEventListener('click', function () {
    if (!G.gacha || !G.gacha.pet) return; const acc = G.acc;
    acc.pet = G.gacha.pet.id; G.pet.def = PET_BY_ID[acc.pet]; computeHero(); saveAcc();
    SFX.buy(); toast('🐾 <b>' + G.gacha.pet.name + '</b> 장착 완료!', 'good', 1800);
    $('btnGachaEquip').textContent = '장착 중 ✓'; $('btnGachaEquip').disabled = true;
  });
  $('btnGachaAgain').addEventListener('click', function () { if (!G.gacha) return; const eggId = G.gacha.eggId; if (!(G.acc.inv.eggs[eggId] > 0)) return; SFX.click(); startGacha(eggId); });
  $('btnGachaClose').addEventListener('click', function () { if (G.gacha && G.gacha.stage === 'shake') return; SFX.click(); closeModal('modalGacha'); G.gacha = null; if (G.shopKind === 'pet') { try { openShop('pet'); } catch (e) { } } });

  // Action buttons (pointer events, multi-touch friendly)
  function bindHold(el, onDown, onUp) {
    if (!el) return;
    el.addEventListener('pointerdown', function (e) {
      if (G.layoutEditing) return;
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { } onDown(e);
    });
    el.addEventListener('pointerup', function (e) { if (G.layoutEditing) return; onUp(e); });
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

  // 씬 밖 빈 곳 터치 시 텍스트 선택/확대 방지
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  /* v8.1: 모달·관리자 패널·대기 오버레이·스크롤 영역 안에서는 터치 스크롤을 절대 막지 않는다 */
  document.addEventListener('touchmove', function (e) {
    if (e.target && e.target.closest && e.target.closest('.panel, .modal, .modal-scroll, .pw-card, .pvp-wait, .pvp-result, .admin-body, .admin-player-list, .admin-gift-grid, .admin-gift-card, #hud .scrollable, input, textarea, select, .tutorial-box, [data-scroll]')) return;
    e.preventDefault();
  }, { passive: false });

  // v5: 왼쪽 하단 고정형 로블록스식 360° 아날로그 조이스틱 (스무딩 스티어링)
  const joyBase = $('joyBase'), joyKnob = $('joyKnob'), joyZone = $('joyZone');
  function setJoyKnob(ox, oy) { if (joyKnob) joyKnob.style.transform = 'translate(-50%, -50%) translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px)'; }
  function joyMove(e) {
    const pt = localPointer(e);
    const dx = pt.x - G.joy.startX, dy = pt.y - G.joy.startY;
    const len = Math.hypot(dx, dy); const R0 = G.joyR || 52;
    const k = len > R0 ? R0 / len : 1;
    const ox = dx * k, oy = dy * k;
    G.joy.x = ox / R0; G.joy.y = oy / R0;
    const m = G.joyKnobMax || 42;
    setJoyKnob(G.joy.x * m, G.joy.y * m);
  }
  function joyStart(e) {
    if (G.layoutEditing) return;
    if (G.screen !== 'game' || G.modalOpen || G.dialogue || G.dead) return;
    if (G.joy.active) return;
    e.preventDefault();
    const pt = localPointer(e);
    G.joy.active = true; G.joy.id = e.pointerId; G.joy.startX = pt.x; G.joy.startY = pt.y;
    G.joy.x = 0; G.joy.y = 0;
    try { (e.currentTarget || joyBase).setPointerCapture(e.pointerId); } catch (err) { }
    if (joyBase) joyBase.classList.add('on');
    setJoyKnob(0, 0);
  }
  function joyEnd(e) {
    if (!G.joy.active) return;
    if (e && e.pointerId !== undefined && e.pointerId !== G.joy.id) return;
    G.joy.active = false; G.joy.id = null; G.joy.x = 0; G.joy.y = 0;
    setJoyKnob(0, 0); if (joyBase) joyBase.classList.remove('on');
  }
  [joyZone, joyBase].forEach(function (el) {
    if (!el) return;
    el.addEventListener('pointerdown', joyStart);
    el.addEventListener('pointermove', function (e) { if (G.joy.active && e.pointerId === G.joy.id) { e.preventDefault(); joyMove(e); } });
    el.addEventListener('pointerup', joyEnd); el.addEventListener('pointercancel', joyEnd); el.addEventListener('lostpointercapture', joyEnd);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  // v5: 버튼 배치 드래그 편집
  CTRL_KEYS.forEach(function (k) { bindLayoutDrag(k, $(CTRL_DEFS[k].sel.slice(1))); });
  // v5: 설정 — 버튼 배치 프리셋 / 편집 / 초기화 / 튜토리얼 스킵
  Array.prototype.forEach.call(document.querySelectorAll('.lay-preset'), function (b) {
    b.addEventListener('click', function () { SFX.click(); setLayoutPreset(b.dataset.layout); });
  });
  $('btnLayoutEdit').addEventListener('click', function () { startLayoutEdit(); });
  $('btnLayoutReset').addEventListener('click', function () { resetLayout(); });
  $('btnLayoutDone').addEventListener('click', function () { finishLayoutEdit(true); });
  $('btnLayoutCancel').addEventListener('click', function () { finishLayoutEdit(false); });
  $('btnTutSkip').addEventListener('click', function () { SFX.click(); finishTutorial(true); });
  // keep legacy dpad refs harmless
  Array.prototype.forEach.call(document.querySelectorAll('#dpad .dbtn'), function (b) {
    const dir = b.dataset.dir;
    const down = function (e) { e.preventDefault(); G.dpad[dir] = true; b.classList.add('on'); };
    const up = function () { G.dpad[dir] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });

  // Canvas tap = aim + attack (uses offsetX/Y so CSS rotation works)
  const canvasEl = $('game');
  canvasEl.addEventListener('pointerdown', function (e) {
    if (G.screen !== 'game' || G.dead || G.modalOpen || G.dialogue) return;
    const lp = localPointer(e);
    const wp = R.screenToWorld(lp.x - (canvasEl.offsetLeft || 0), lp.y - (canvasEl.offsetTop || 0));
    const p = G.player;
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
      if (k === 'escape') { if (G.modalOpen) closeModal(G.modalOpen); else if (G.screen === 'create' || G.screen === 'login' || G.screen === 'server') showScreen('title'); }
      return;
    }
    if (G.pvpQueue && G.pvpQueue.active) {
      if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'enter') { GeoGame.jump(); }
      else if (k === 'escape') stopPvpQueue(true);
      return;
    }
    if (G.pvpResultOpen && k === 'escape') { leavePvpToSafe(); return; }
    if (G.modalOpen) { if (k === 'escape') { if (G.modalOpen === 'modalGacha') { if (G.gacha && G.gacha.stage !== 'shake') { closeModal('modalGacha'); G.gacha = null; } } else closeModal(G.modalOpen); } return; }
    if (G.dialogue) { if (k === 'escape' || k === 'f') closeDialogue(); return; }
    if (G.layoutEditing) { if (k === 'escape') finishLayoutEdit(false); return; }
    if (G.dead) return;
    if (k === 'w') { clearTapTimers(); keyTapTimers.w = setTimeout(function () { keyTapTimers.w = null; }, 160); return; }
    if (k === 'd') { clearTapTimers(); keyTapTimers.d = setTimeout(function () { keyTapTimers.d = null; }, 130); return; }
    if (k === 'q') castSkill('q');
    else if (k === 'e') castSkill('e');
    else if (k === ' ') doAttack();
    else if (k === '1') quickPotion();
    else if (k === 'f' || k === 'enter') interact();
    else if (k === 't') openChat();
    else if (k === 'c') openCharModal();
    else if (k === 'b') openBagModal();
    else if (k === 'p') openPetModal();
    else if (k === 'j') openQuestModal();
    else if (k === 'u') openCodexModal('ach');
    else if (k === 'm') openMapModal();
    else if (k === 'h') openModal('modalHelp');
    else if (k === 'escape') closeDialogue();
  });
  window.addEventListener('keyup', function (e) {
    const k = e.key.toLowerCase(); G.keys[k] = false;
    if (G.screen === 'game' && !G.modalOpen && !G.dialogue && !G.dead) {
      if (k === 'w' && keyTapTimers.w) { clearTimeout(keyTapTimers.w); keyTapTimers.w = null; castSkill('w'); }
      else if (k === 'd' && keyTapTimers.d) { clearTimeout(keyTapTimers.d); keyTapTimers.d = null; doDash(); }
    }
  });
  window.addEventListener('blur', function () { G.keys = {}; G.dpad = { up: false, down: false, left: false, right: false }; G.holdAtk = false; clearTapTimers(); if (joyBase) { G.joy.active = false; G.joy.x = 0; G.joy.y = 0; setJoyKnob(0, 0); joyBase.classList.remove('on'); } });

  window.addEventListener('resize', function () { applyOrientation(); applyControlLayout(); R.resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { applyOrientation(); applyControlLayout(); R.resize(); }, 120); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveAcc(); else { Online.putNow(); GiftService.poll(); } });
  window.addEventListener('pagehide', function () { if (G.pvpQueue.active && G.accountId) try { fetch(fbUrl(pvpQueuePath(G.serverId, G.accountId)), { method: 'DELETE', keepalive: true }); } catch (e) { } Online.remove(G.serverId); saveAcc(); onlineBeaconLeave(); });
  window.addEventListener('beforeunload', function () { Online.remove(G.serverId); });
  /* 페이지 이탈 시 keepalive DELETE 요청을 한 번 더 확실하게 보낸다 */
  function onlineBeaconLeave() {
    try { const sid = Online.tracking; if (onlineConnected() && sid) { fetch(fbUrl('/presence/' + sid + '/' + Online.clientId + '.json'), { method: 'DELETE', keepalive: true }).catch(function () { }); } } catch (e) { /* ignore */ }
  }

  /* ============================================================ LOOP */
  let lastT = performance.now();
  function frame(now) {
    let dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    if (G.hitStop > 0) { G.hitStop = Math.max(0, G.hitStop - dt); dt *= 0.18; }
    G.time += dt; G.frameNo++;
    if (G.screen === 'game') {
      if (G.pvpQueue.active) { try { pvpQueueTick(); } catch (err) { console.error(err); } }
      const paused = !!G.modalOpen || !!G.dialogue || G.dead || !!G.layoutEditing || !!G.pvpQueue.active || !!G.pvpResultOpen;
      if (!paused) { try { update(dt); } catch (err) { console.error(err); } }
      else if (G.dead) { G.deadTimer -= dt; if (G.deadTimer <= 0) revivePlayer(); }
      try { Online.tick(dt); } catch (err) { /* ignore */ }
      try { renderFrame(); syncHud(); } catch (err) { console.error(err); }
    } else {
      animatePreviews();
    }
    if (G.modalOpen === 'modalAdv') animateAdvCards();
    else if (G.modalOpen === 'modalChar' && G.frameNo % 2 === 0) { try { R.previewJob($('charPreviewCv'), G.acc.nodeId, G.time, { caracal: !!G.H.caracal, doge: !!G.H.doge }); } catch (e) { } }
    else if (G.modalOpen === 'modalPet' && G.frameNo % 2 === 0) drawPetCanvases();
    else if (G.modalOpen === 'modalCodex' && G.codexTab === 'bestiary' && G.frameNo % 4 === 0) { try { drawCodexPreviews(); } catch (e) { } }
    else if (G.modalOpen === 'modalMap' && G.frameNo % 8 === 0) { try { renderMapModal(); } catch (e) { } }
    else if (G.modalOpen === 'modalPvp' && G.frameNo % 20 === 0) { try { renderPvpModal(); } catch (e) { } }
    if (G.modalOpen === 'modalAdmin' && G.frameNo % 75 === 0) {
      try { renderAdminSelf(); } catch (e) { }
      adminFetchPlayers().then(function () { if (G.modalOpen === 'modalAdmin') renderAdminPlayers(); });
      ServerConfig.refresh();
    }
    if (G.modalOpen === 'modalPvp' && G.frameNo % 300 === 0) refreshPvpRemote().then(function () { if (G.modalOpen === 'modalPvp') renderPvpModal(); });
    if (G.modalOpen === 'modalGacha' && G.gacha && G.gacha.pet && G.gacha.stage === 'reveal' && G.frameNo % 2 === 0) R.previewPet($('gachaPetCv'), G.gacha.pet, G.time);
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
      if (cv) R.previewJob(cv, G.advOptions[i].id, G.time + i, { caracal: !!(G.H && G.H.caracal), doge: !!(G.H && G.H.doge) });
    }
  }

  /* ============================================================ SPLASH */
  let splashTimer = null;
  function initSplash() {
    const sp = $('splashIntro'); if (!sp) { G.splashDone = true; return; }
    const host = $('splashParticles');
    if (host) {
      host.innerHTML = '';
      const cols = ['#ffe9a0', '#ffd24a', '#9ff3ff', '#ff9ac0', '#ffffff', '#c9b8ff'];
      for (let i = 0; i < 32; i++) {
        const el = document.createElement('i');
        const a = (i / 32) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const dist = 160 + Math.random() * Math.min(window.innerWidth, window.innerHeight) * 0.6;
        el.style.setProperty('--px', (Math.cos(a) * dist).toFixed(0) + 'px');
        el.style.setProperty('--py', (Math.sin(a) * dist).toFixed(0) + 'px');
        el.style.setProperty('--ps', (0.5 + Math.random() * 1.6).toFixed(2));
        el.style.setProperty('--pc', cols[i % cols.length]);
        el.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
        el.style.width = el.style.height = (5 + Math.random() * 9).toFixed(0) + 'px';
        host.appendChild(el);
      }
    }
    sp.classList.remove('hidden', 'out');
    G.splashDone = false;
    sp.addEventListener('pointerdown', function () { hideSplash(true); });
    window.addEventListener('keydown', function (e) { if (!G.splashDone && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) hideSplash(true); });
    clearTimeout(splashTimer);
    splashTimer = setTimeout(function () { hideSplash(false); }, 1550);
  }
  function hideSplash(skipped) {
    if (G.splashDone) return;
    G.splashDone = true; clearTimeout(splashTimer);
    const sp = $('splashIntro'); if (!sp) return;
    sp.classList.add('out');
    setTimeout(function () { sp.classList.add('hidden'); }, skipped ? 200 : 420);
  }

  /* v8.4: 관리자 패널 오른쪽 스크롤 레일 — 입력칸 위가 아닌 레일/여백을 드래그해 어디서든 부드럽게 스크롤 */
  function initAdminScrollRail() {
    const rail = $('adminRail'); const body = document.querySelector('#modalAdmin .admin-body');
    if (!rail || !body) return;
    const thumb = $('adminRailThumb');
    const sync = function () {
      const sh = body.scrollHeight, ch = body.clientHeight, max = sh - ch;
      rail.classList.toggle('idle', max <= 2);
      if (max <= 0) return;
      const rh = Math.max(40, ch - 26);
      const th = Math.max(44, rh * (ch / sh));
      const frac = body.scrollTop / max;
      thumb.style.height = th.toFixed(1) + 'px';
      thumb.style.transform = 'translateY(' + (frac * (rh - th)).toFixed(1) + 'px)';
    };
    body.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    try { new MutationObserver(sync).observe($('modalAdmin'), { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
    let drag = null; rail.__movedAt = 0;
    rail.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      const max = body.scrollHeight - body.clientHeight; if (max <= 0) return;
      drag = { id: e.pointerId, y: e.clientY, top: body.scrollTop, moved: false };
      try { rail.setPointerCapture(e.pointerId); } catch (err) { }
      rail.classList.add('drag');
    });
    rail.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      e.preventDefault();
      const max = body.scrollHeight - body.clientHeight; const sh = body.scrollHeight, ch = body.clientHeight;
      const rh = Math.max(40, ch - 26); const th = Math.max(44, rh * (ch / sh));
      const k = max / Math.max(1, rh - th);
      const dy = e.clientY - drag.y; if (Math.abs(dy) > 4) drag.moved = true;
      body.scrollTop = clamp(drag.top + dy * k, 0, max);
    });
    const end = function (e) { if (!drag || (e && e.pointerId !== drag.id)) return; if (drag.moved) rail.__movedAt = Date.now(); drag = null; rail.classList.remove('drag'); };
    rail.addEventListener('pointerup', end); rail.addEventListener('pointercancel', end);
    rail.addEventListener('click', function (e) {
      if (Date.now() - rail.__movedAt < 400) return;
      e.stopPropagation();
      const r = rail.getBoundingClientRect(); const y = e.clientY - r.top;
      const dir = y < r.height * 0.42 ? -1 : 1;
      body.scrollBy({ top: dir * body.clientHeight * 0.82, behavior: 'smooth' });
    });
    sync();
  }

  /* ============================================================ BOOT */
  function boot() {
    loadSettings();
    applyQuality();
    AccountStore.ensureSeed();
    AccountStore.syncAll();  // v6: 클라우드 계정과 병합 · 시드/오프라인 계정 업로드
    Online.init();
    ServerConfig.ensureLocal();
    if (onlineConnected()) {
      ServerConfig.refresh();
      setInterval(function () { GiftService.poll(); }, CFG.GIFT_POLL_MS || 1500);
      setInterval(function () {
        if (G.screen === 'game' || G.screen === 'server' || G.modalOpen === 'modalServer' || G.modalOpen === 'modalAdmin') ServerConfig.refresh();
      }, CFG.SERVER_CONFIG_POLL_MS || 2200);
    }
    applyOrientation();
    applyControlLayout();
    initAdminScrollRail();
    initSplash();
    R.setup($('game'));
    applyAudioSettings();
    applyOrientation();
    G.selJob = 'sword';
    showScreen('title');
    requestAnimationFrame(frame);
  }
  window.RebootGimhae = {
    get state() {
      const pv = G.acc && G.acc.pvp ? G.acc.pvp : null;
      return {
        screen: G.screen, modal: G.modalOpen, zone: G.zone ? G.zone.kind : null, zoneName: G.zone ? G.zone.name : null, serverId: G.serverId,
        accountId: G.accountId, acc: G.acc, hero: G.H ? { atk: G.H.atk, hpMax: G.H.hpMax, mpMax: G.H.mpMax, crit: G.H.crit, def: G.H.def, spd: G.H.spd, critDmg: G.H.critDmg, caracal: G.H.caracal, doge: G.H.doge, nodeName: G.H.node.name, jechon: G.H.node.jechon, okhwang: G.H.node.okhwang, special: G.H.node.special || null, specialStage: specialStage(G.H.node), skills: G.H.node.skills.map(function (s) { return s.name; }) } : null,
        enemies: G.enemies.length, dummies: G.dummies.length,
        player: G.player ? { x: Math.round(G.player.x), y: Math.round(G.player.y), hp: G.acc ? Math.round(G.acc.hp) : 0, mp: G.acc ? Math.round(G.acc.mp) : 0, invulnT: Math.round((G.player.invulnT || 0) * 100) / 100, grace: (G.player.invulnT || 0) > 0.35, cds: { q: Math.round((G.player.cds.q || 0) * 100) / 100, w: Math.round((G.player.cds.w || 0) * 100) / 100, e: Math.round((G.player.cds.e || 0) * 100) / 100 } } : null,
        cam: G.cam ? { x: Math.round(G.cam.x), y: Math.round(G.cam.y) } : null, bossSpawn: G.zone && G.zone.bossSpawn ? { x: G.zone.bossSpawn.x, y: G.zone.bossSpawn.y } : null,
        bossAggroRange: (G.zoneKind === 'boss' || G.zoneKind === 'final' || G.zoneKind === 'pvp') ? Math.round(bossAggroRange()) : null,
        bossIntroOn: document.body.classList.contains('boss-intro-on'),
        nearNpc: G.nearNpc ? G.nearNpc.id : null, dialogue: !!G.dialogue,
        dummy: { total: G.dummyTotal, dps: Math.round(currentDps()), best: Math.round(G.dummyBest) },
        fx: G.effects.length, popups: G.popups.length, dead: G.dead,
        enemiesAlive: G.enemies.filter(function (e) { return e.hp > 0; }).length,
        enemyList: G.enemies.map(function (e) { return { name: e.def.name, tier: e.def.tier, state: e.state, level: e.level, hp: Math.round(e.hp), maxHp: e.maxHp, x: Math.round(e.x), y: Math.round(e.y), hitKick: Math.round((e.hitKick || 0) * 100) / 100, knockT: Math.round((e.knockT || 0) * 100) / 100, aggro: !!e.aggro, bossCd: Math.round((e.bossCd || 0) * 100) / 100 }; }),
        telegraphs: (G.effects || []).filter(function (e) { return e.kind === 'telegraphCircle' || e.kind === 'telegraphLine'; }).map(function (e) { return { kind: e.kind, x: Math.round(e.x), y: Math.round(e.y), radius: Math.round(e.radius || e.width || 0), len: Math.round(e.length || 0), t: Math.round(e.t * 100) / 100, dur: Math.round(e.dur * 100) / 100 }; }),
        shots: G.shots.length, rings: G.rings.length, orbs: G.orbs.length,
        pvp: pv, pvpState: G.pvpState,
        settings: G.settings, orient: document.body.dataset.orient, orientSetting: G.settings.orientation,
        fanfare: G.fanfare, sfxStats: { advances: SFX._stats.advance.slice(), jecheon: SFX._stats.jecheon.slice(), okhwang: SFX._stats.okhwang.slice(), lastFanfare: SFX._stats.lastFanfare, bgm: SFX._stats.bgm.slice(), gacha: SFX._stats.gacha.slice() },
        canvas: { w: R.vw, h: R.vh, scale: R.scale, viewW: R.viewW, viewH: R.viewH },
        accounts: Object.keys(AccountStore.readAll()).length,
        versionUI: '8.7.0', bgm: SFX.getBgmTrack(), bgmHistory: SFX._stats.bgm.slice(-8),
        recentLogin: recentLoginGet(), bossVictoryOn: document.body.classList.contains('boss-victory-on'),
        cutinOn: !!(document.getElementById('cutin') && !document.getElementById('cutin').classList.contains('hidden')),
        sfxBossVictory: (SFX._stats.bossVictory || []).slice(-6),
        codex: G.acc ? { kills: Object.assign({}, (G.acc.codex && G.acc.codex.kills) || {}), found: (G.acc.codex ? CODEX_ORDER.filter(function (id) { return codexKills(G.acc, id) > 0; }) : []), discovered: codexDiscovered(G.acc) } : null,
        ach: G.acc ? { total: ACHIEVEMENTS.length, claimed: (G.acc.ach && G.acc.ach.claimed ? G.acc.ach.claimed.slice() : []), claimable: achClaimableList(G.acc).map(function (a) { return a.id; }), states: (function () { const o = {}; ACHIEVEMENTS.forEach(function (a) { o[a.id] = achState(G.acc, a); }); return o; })() } : null,
        codexTab: G.codexTab, achSeen: Object.keys(G.achSeen || {}), achClaimFx: G.achClaimFx,
        petInfo: G.pet && G.pet.def ? { name: G.pet.def.name, id: G.pet.def.id, tier: G.pet.def.tier, x: Math.round(G.pet.x), y: Math.round(G.pet.y), dir: G.pet.dir, hopT: Math.round((G.pet.hopT || 0) * 100) / 100, spd: Math.round(G.pet.spd || 0), assistT: Math.round((G.pet.assistT || 0) * 100) / 100, assistCd: Math.round((G.pet.assistCd || 0) * 100) / 100 } : null,
        petAssistCount: G.petAssistCount || 0, lastPetAssist: G.lastPetAssist || 0,
        lastSkillDeny: G.lastSkillDeny || null, skillDenyCount: G.skillDenyCount || 0,
        skillNotice: (function () { const n = document.getElementById('skillNotice'); return n && !n.classList.contains('hidden') ? n.textContent : ''; })(),
        reviveCount: G.reviveCount || 0, reviveGraceUntil: G.reviveGraceUntil || 0,
        questReady: !!(G.acc && QUEST_BY_ID[G.acc.quest.activeId] && G.acc.quest.prog >= QUEST_BY_ID[G.acc.quest.activeId].goal),
        questCueVisible: !!(document.getElementById('questTrackCue') && !document.getElementById('questTrackCue').classList.contains('hidden')),
        questCueText: (document.getElementById('questTrackCue') ? document.getElementById('questTrackCue').textContent : ''),
        questTrackerClasses: document.getElementById('questTracker') ? document.getElementById('questTracker').className : '',
        audio: SFX.getState ? SFX.getState() : null, audioUnlocked: audioUnlocked,
        nearPortal: G.nearPortal ? { id: G.nearPortal.id, to: G.nearPortal.to, label: G.nearPortal.label, lock: zoneLockReason(G.nearPortal.to) } : null,
        portalPrompt: (function () { const el = document.getElementById('portalPrompt'); return el && !el.classList.contains('hidden') ? { hidden: false, label: document.getElementById('ppLabel').textContent, sub: document.getElementById('ppSub').textContent, left: el.style.left, top: el.style.top } : null; })(),
        questAvailable: (G.acc ? questAvailable().map(function (q) { return q.id; }) : []),
        questAgainVisible: !!(document.getElementById('questAgainBtn') && !document.getElementById('questAgainBtn').classList.contains('hidden')),
        autoSave: { every: CFG.AUTOSAVE_MS || 20, count: G.autoSaves, lastAt: G.lastAutoSave, savedAt: G.acc ? G.acc.savedAt : 0 },
        pvpMatch: G.pvpMatch ? { id: G.pvpMatch.id, role: G.pvpMatch.role, oppId: G.pvpMatch.oppId, oppName: G.pvpMatch.opp ? G.pvpMatch.opp.name : '', result: G.pvpMatch.result, oppState: G.pvpMatch.oppState ? { x: G.pvpMatch.oppState.x, y: G.pvpMatch.oppState.y, hp: G.pvpMatch.oppState.hp } : null, incoming: G.pvpMatch.incoming.length, lastSend: G.pvpMatch.lastSend, lastPoll: G.pvpMatch.lastPoll } : null,
        pvpQueue: { active: G.pvpQueue.active, joinedAt: G.pvpQueue.joinedAt },
        pvpResultOpen: !!G.pvpResultOpen, pvpLastResult: G.pvpLastResult,
        pvpRankCount: G.acc ? pvpRankList().length : 0, pvpRankNames: G.acc ? pvpRankList().map(function (x) { return x.name; }) : [],
        geo: GeoGame.state,
        zoneDims: G.zone ? { w: G.zone.w, h: G.zone.h, obstacles: (G.zone.obstacles || []).length, spawns: (G.zone.spawns || []).length } : null,
        accessories: ACCESSORIES.length, shopAccessories: SHOP_ACCESSORIES.length,
        zoneReqs: ZONE_LEVEL_REQ, zoneLock: G.zoneKind ? zoneLockReason(G.zoneKind) : null,
        skillSfx: (SFX._stats.skill || []).slice(-6),
        pvpExitVisible: !!(document.getElementById('pvpExitBtn') && !document.getElementById('pvpExitBtn').classList.contains('hidden')),
        pvpResultVisible: !!(document.getElementById('pvpResult') && !document.getElementById('pvpResult').classList.contains('hidden')),
        pvpWaitVisible: !!(document.getElementById('pvpWait') && !document.getElementById('pvpWait').classList.contains('hidden')),
        damageNumbers: G.settings.damageNumbers !== false, quality: G.settings.quality || 'high',
        geoCanvas: (function () { const c = document.getElementById('geoCanvas'); return c ? { w: c.width, h: c.height } : null; })(),
        adminButtonVisible: !!(document.getElementById('btnAdmin') && !document.getElementById('btnAdmin').classList.contains('hidden')),
        admin: { filter: G.admin.filter, target: G.admin.target ? Object.assign({}, G.admin.target) : null, players: (G.admin.players || []).map(function (p) { return { name: p.name, studentId: p.studentId, serverId: p.serverId, serverLabel: p.serverLabel, level: p.level, jobName: p.jobName, zone: p.zone }; }) },
        serverConfig: JSON.parse(JSON.stringify(G.serverConfig || {})),
        serverOpen: ServerConfig.isOpen(G.serverId),
        expBuff: G.acc && G.acc.expBuff ? { v: G.acc.expBuff.v, until: G.acc.expBuff.until, active: Date.now() < G.acc.expBuff.until } : null,
        adminDmgMult: G.acc ? (G.acc.adminDmgMult || 1) : 1, adminHpMult: G.acc ? (G.acc.adminHpMult || 1) : 1,
        giftsApplied: (G.giftsApplied || []).slice(-12), decals: G.decals ? G.decals.length : 0, hitStop: G.hitStop || 0,
        loot: (G.loot || []).length, lootItems: (G.loot || []).slice(0, 8).map(function (L) { return { kind: L.kind, x: Math.round(L.x), y: Math.round(L.y), value: L.value, homing: !!L.homing, t: Math.round(L.t * 100) / 100 }; }),
        autoPotion: !!G.settings.autoPotion, autoPotCount: G.autoPotCount || 0, lastAutoPotion: G.lastAutoPotion || 0,
        lastSparkElem: G.lastSparkElem || null, sparkCount: G.sparkCount || 0, goldBuf: G.goldBuf || 0,
        bodyClasses: document.body.className,
        localViewport: getLocalViewport(),
        controlsLocal: (function () { const out = {}; CTRL_KEYS.forEach(function (k) { const el = $(CTRL_DEFS[k].sel.slice(1)); if (!el) return; out[k] = { left: el.offsetLeft, top: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; }); return out; })(),
        online: { connected: onlineConnected(), count: Online.counts[G.serverId] || 0, text: onlineStatusText(Online.counts[G.serverId] || 0), clientId: Online.clientId, counts: Object.assign({}, Online.counts), tracking: Online.tracking, remotePlayers: Online.snapshot(), pvpRemote: (G.pvpRemote || []).map(function (p) { return { id: p.id, name: p.name, jobId: p.jobId, level: p.level, rating: p.rating }; }) },
        tutorial: G.acc && G.acc.tutorial ? { active: !!G.acc.tutorial.active, step: G.acc.tutorial.step || 0, moved: Math.round(G.acc.tutorial.moved || 0), hits: G.acc.tutorial.hits || 0, done: !!G.acc.tutorial.done, skipped: !!G.acc.tutorial.skipped } : null,
        specialAccount: isSpecialAccount(G.acc), layout: G.settings.layout, layoutEditing: !!G.layoutEditing, ctrlScale: G.ctrlScale,
        controls: (function () { const out = {}; CTRL_KEYS.forEach(function (k) { const el = $(CTRL_DEFS[k].sel.slice(1)); if (!el) return; const r = el.getBoundingClientRect(); out[k] = { left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(window.innerWidth - r.right), bottom: Math.round(window.innerHeight - r.bottom) }; }); return out; })(),
        joy: { active: G.joy.active, x: G.joy.x, y: G.joy.y, sx: G.joy.sx, sy: G.joy.sy },
        splash: !G.splashDone, gacha: G.gacha ? { eggId: G.gacha.eggId, stage: G.gacha.stage, tier: G.gacha.tier, pet: G.gacha.pet ? G.gacha.pet.id : null } : null,
      };
    },
    version: '8.7.0',
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
