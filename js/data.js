/* =========================================================================
   리부트 김해: 각성 (Reboot Gimhae: Awaken) — data.js
   모든 직업 · 스킬 · 몬스터 · 아이템 · 펫 · 서버 · 맵 데이터.
   100% 이 게임을 위해 새로 작성한 오리지널 데이터입니다.
   ========================================================================= */
'use strict';

const CFG = {
  SAVE_KEY: 'reboot_gimhae_awaken_account_v1', // v2 레거시 저장(마이그레이션용)
  ACCOUNTS_KEY: 'reboot_gimhae_v3_accounts',
  SETTINGS_KEY: 'reboot_gimhae_v3_settings',
  RECENT_LOGIN_KEY: 'reboot_gimhae_v8_recent_login', // v8.7: 이 기기에서 마지막으로 로그인한 계정만 기억 (기기 로컬 전용 · Firebase 미동기화 · 비밀번호 미저장)
  FIREBASE_URL: 'https://reboo2gimhae-default-rtdb.asia-southeast1.firebasedatabase.app', // v6: Firebase Realtime Database — 실시간 접속자 · 멀티플레이 · 기기 간 계정 · PVP 랭킹 동기화
  PRESENCE_STALE_MS: 45000, // 45초 이상 갱신 없는 접속자 기록은 만료된 것으로 간주
  PRESENCE_SYNC_MS: 350,    // 내 실시간 상태(위치·스킬·채팅) 전송 주기 (ms)
  GIFT_POLL_MS: 1500,       // v7: 관리자 선물/지원 실시간 수신 폴링 주기
  SERVER_CONFIG_POLL_MS: 2200, // v7: 서버 열림/닫힘 상태 동기화 주기
  PVP_QUEUE_STALE_MS: 15000, // v8: PVP 대기열 만료
  PVP_SYNC_MS: 130,          // v8: 실시간 1v1 PVP 상태 동기화 주기
  PVP_POLL_MS: 140,          // v8: 상대 상태/피격 이벤트 폴링 주기
  AUTOSAVE_MS: 20,           // v8: 자동 저장 주기(초)
  MAX_LEVEL: 300,
  ADV_LEVELS: [20, 40, 60],
  JECHON_ADV_LEVELS: [20, 60, 120, 200],
  OKHWANG_ADV_LEVELS: [20, 60, 120, 200],
  SP_PER_LEVEL: 3,
  VIEW_W: 960,
  VIEW_H: 600,
  TILE: 64,
  EGG_ANIM_MS: 1250,
  REVIVE_INVULN: 1.8, // v8.4: 부활 직후 무적 시간(초) — 보스·엘리트 구역 즉사 방지
  PET_ASSIST_CD: 1.9, // v8.4: 펫 지원 공격 기본 쿨다운(초)
  BOSS_AGGRO_VIEW: 0.55, // v8.6: 보스가 깨어나는 거리 = 화면 세로(viewH) 비율
  BOSS_AGGRO_MIN: 300,   // v8.6: 보스 어그로 최소 거리(월드 px) — 가로 모바일 등 화면이 좁을 때
  BOSS_AGGRO_MAX: 620,   // v8.6: 보스 어그로 최대 거리(월드 px) — 세로 모바일에서 보스가 보이는 거리
  BOSS_AGGRO_LEAVE: 1.35, // v8.6: 전투 이탈 판정 배율 (어그로 거리 × 1.35)
  BOSS_WAKE_GRACE: 0.9,  // v8.6: 보스가 깨어난 뒤 첫 공격까지 유예(초)
  WORLD_W: 4400,
  WORLD_H: 3200,
};

/* v8: 구역별 입장 레벨 제한 (보스는 레벨을 올린 뒤 도전!) */
const ZONE_LEVEL_REQ = { safe: 1, normal: 1, elite: 15, boss: 30, pvp: 1, final: 80 };
function zoneLevelReq(kind) { return ZONE_LEVEL_REQ[kind] || 1; }

/* ------------------------------------------------------------------ util */
function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtNum(n) {
  n = Math.round(n);
  if (!isFinite(n)) return '0';
  if (Math.abs(n) >= 1e15) return fmtBig(n); // v8.3: 1e15 이상은 지수 표기(e+22) 대신 한국식 단위로
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
/* v8.3: HUD·스탯 칸처럼 좁은 곳에서 긴 숫자가 잘리지 않도록 한국식 단위로 압축 (예: 16,557경) */
function fmtBig(n) {
  n = Number(n) || 0;
  const sign = n < 0 ? '-' : ''; const a = Math.abs(n);
  if (a < 1e5) return sign + String(Math.round(a)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const units = [[1e28, '양'], [1e24, '자'], [1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억']];
  for (let i = 0; i < units.length; i++) {
    if (a >= units[i][0]) {
      const v = a / units[i][0];
      let s;
      if (v >= 100) s = String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      else s = (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
      return sign + s + units[i][1];
    }
  }
  return sign + fmtNum(a);
}

function expNeed(level) {
  if (level >= CFG.MAX_LEVEL) return 0;
  // v8: 완만해진 레벨업 곡선 — 잡몹 사냥으로 차근차근 성장
  return Math.round(125 * Math.pow(level, 1.5));
}

function levelFactor(level) {
  return Math.pow(1.085, Math.max(0, level - 1));
}

/* ------------------------------------------------------------------ jobs */
function sk(o) {
  return Object.assign({
    type: 'slash', mp: 14, cd: 2.0, mult: 1.4, hits: 1,
    range: 165, arc: 1.35, radius: 0, width: 60, length: 420,
    color: '#ffcf4a', healPct: 0, shieldPct: 0, atkBuff: 0, buffDur: 0,
    knock: 0, delay: 0.08, freeze: 0, pierce: 0, targets: 4, count: 3, dur: 0,
  }, o);
}

/* Base jobs: each with 2 skills (Q, W) and 2 advancement branches at Lv.20.
   Branch nodes carry 3 skills (Q, W, E). Sub-branches at Lv.40 evolve them. */
const JOB_RAW = [
  {
    id: 'sword', name: '검사', role: '근접 밸런스', tagline: '검 하나로 균형 잡힌 전투!',
    desc: '공격과 생존의 밸런스가 좋은 근접 전사. 3연격 콤보와 회전 베기로 다수를 상대한다.',
    color: '#e84545', hat: 'helm', aura: 'rgba(255,107,107,0.55)', weapon: { kind: 'sword', color: '#ff5a5a' },
    base: { atk: 105000, hp: 1250, mp: 120, crit: 12, def: 12, spd: 1.00, critDmg: 1.8 },
    skills: [
      sk({ name: '연속 베기', type: 'multi', hits: 2, mult: 1.05, range: 160, arc: 1.4, mp: 12, cd: 1.5, color: '#ff8a6b', desc: '전방을 두 번 빠르게 베어낸다.' }),
      sk({ name: '회전 베기', type: 'spin', mult: 1.9, radius: 150, mp: 20, cd: 4.5, color: '#ffcf5a', desc: '주변을 한 바퀴 크게 베어낸다.' }),
    ],
    branches: [
      {
        id: 'magicSword', name: '마검사', aura: 'rgba(176,107,255,0.6)', weapon: { kind: 'magicSword', color: '#b06bff' },
        desc: '마력을 담은 검으로 참격파와 차원의 빔을 쏘아낸다.',
        boost: { atk: 1.45, hp: 1.4, mp: 1.5, crit: 6, def: 6, spd: 0.03 },
        skills: [
          sk({ name: '마력 참격', type: 'wave', mult: 2.0, range: 300, arc: 0.95, mp: 18, cd: 2.0, color: '#b06bff', desc: '전방으로 보라빛 마력 참격파를 날린다.' }),
          sk({ name: '마검 폭발', type: 'aoe', mult: 3.0, radius: 155, range: 360, mp: 26, cd: 5.5, color: '#d05bff', desc: '가장 가까운 적에게 마검의 폭발을 일으킨다.' }),
          sk({ name: '차원검', type: 'beam', mult: 5.0, length: 560, width: 92, mp: 45, cd: 12, color: '#7b3dff', desc: '전방으로 차원을 가르는 거대한 검광을 발사한다.' }),
        ],
        next: [
          { id: 'magicLord', name: '마검제', aura: 'rgba(208,75,255,0.66)', weapon: { kind: 'magicSword', color: '#e36bff' }, desc: '차원의 경계를 넘어선 마검의 정점.', boost: { atk: 1.6, hp: 1.55, mp: 1.5, crit: 8, def: 8, spd: 0.04 },
            evolve: { q: '심연 참격', w: '마계 폭렬', e: '천마검 해방', color: '#e36bff', tweak: { e: { width: 120, length: 680 }, w: { radius: 185 } } } },
          { id: 'swordGhost', name: '검귀', aura: 'rgba(255,59,107,0.66)', weapon: { kind: 'magicSword', color: '#ff3b6b' }, desc: '수백의 마검을 부리는 혈마의 검사.', boost: { atk: 1.62, hp: 1.5, mp: 1.4, crit: 12, def: 6, spd: 0.07 },
            evolve: { q: '혈마 참격', w: '귀연 폭발', e: '무한 검옥', color: '#ff3b6b', tweak: { e: { hits: 4, cd: 11, width: 104 }, q: { range: 340 } } } },
        ],
      },
      {
        id: 'paladin', name: '성기사', aura: 'rgba(255,210,74,0.62)', weapon: { kind: 'holySword', color: '#ffd24a' },
        desc: '신성한 힘으로 공격과 회복을 동시에 행하는 수호 검사.',
        boost: { atk: 1.42, hp: 1.5, mp: 1.35, crit: 5, def: 12, spd: 0.02 },
        skills: [
          sk({ name: '성스러운 베기', type: 'slash', mult: 2.1, range: 175, arc: 1.5, mp: 18, cd: 2.0, color: '#ffd24a', healPct: 0.03, desc: '황금빛으로 베어내며 체력을 조금 회복한다.' }),
          sk({ name: '심판의 방패', type: 'nova', mult: 2.8, radius: 195, mp: 26, cd: 5.5, color: '#ffe27a', desc: '방패를 내리쳐 주변을 신광으로 쓸어버린다.' }),
          sk({ name: '신성 강림', type: 'nova', mult: 5.5, radius: 300, mp: 45, cd: 12, color: '#fff0a8', healPct: 0.25, shieldPct: 0.2, desc: '하늘의 빛이 내려와 적을 정화하고 큰 회복을 준다.' }),
        ],
        next: [
          { id: 'holyKnight', name: '성황기사', aura: 'rgba(255,236,150,0.7)', weapon: { kind: 'holySword', color: '#fff0a8' }, desc: '신광의 가호를 두른 왕의 기사.', boost: { atk: 1.58, hp: 1.7, mp: 1.45, crit: 7, def: 16, spd: 0.03 },
            evolve: { q: '천상의 참격', w: '황금 심판', e: '천상의 심판', color: '#fff0a8', tweak: { e: { radius: 360, healPct: 0.3 } } } },
          { id: 'inquisitor', name: '심판자', aura: 'rgba(255,110,110,0.66)', weapon: { kind: 'holySword', color: '#ff6e6e' }, desc: '불꽃 같은 신념으로 이단을 베는 심판자.', boost: { atk: 1.68, hp: 1.5, mp: 1.4, crit: 12, def: 10, spd: 0.05 },
            evolve: { q: '화형의 베기', w: '불꽃 심판', e: '최후의 성광', color: '#ff7a5c', tweak: { e: { radius: 330, mult: 6.2 } } } },
        ],
      },
    ],
  },
  {
    id: 'fighter', name: '파이터', role: '고속 연격', tagline: '주먹이 곧 법이다!',
    desc: '빠른 연타와 강력한 어퍼컷으로 적을 몰아붙이는 격투가. 공격 속도가 빠르다.',
    color: '#ff8a2a', hat: 'headband', aura: 'rgba(255,170,60,0.55)', weapon: { kind: 'fist', color: '#ffb347' },
    base: { atk: 112000, hp: 1150, mp: 100, crit: 16, def: 10, spd: 1.05, critDmg: 1.85 },
    skills: [
      sk({ name: '연타 난타', type: 'multi', hits: 4, mult: 0.62, range: 140, arc: 1.15, mp: 12, cd: 1.4, color: '#ffb347', desc: '전방에 4연타를 퍼붓는다.' }),
      sk({ name: '폭전 어퍼컷', type: 'uppercut', mult: 2.6, range: 140, arc: 0.9, mp: 20, cd: 4.0, color: '#ff7a2a', knock: 240, desc: '강력한 어퍼컷으로 적을 하늘로 띄운다.' }),
    ],
    branches: [
      {
        id: 'martial', name: '무투가', aura: 'rgba(42,212,200,0.6)', weapon: { kind: 'fist', color: '#40e0d0' },
        desc: '질풍 같은 연격을 익힌 정통 격투가. 공격 속도가 더욱 빨라진다.',
        boost: { atk: 1.45, hp: 1.4, mp: 1.35, crit: 8, def: 6, spd: 0.08 },
        skills: [
          sk({ name: '질풍 연격', type: 'multi', hits: 5, mult: 1.0, range: 150, arc: 1.25, mp: 16, cd: 1.2, color: '#4be3ff', desc: '청록빛 잔상을 남기며 5연격을 날린다.' }),
          sk({ name: '승룡천각', type: 'uppercut', mult: 3.6, range: 160, arc: 1.1, mp: 24, cd: 4.2, color: '#2ad4c8', knock: 300, desc: '회오리 발차기로 적을 높이 띄운다.' }),
          sk({ name: '천공 백열권', type: 'multi', hits: 10, mult: 1.25, range: 190, arc: 1.7, mp: 45, cd: 11, color: '#7af0ff', desc: '눈에 보이지 않는 속도로 10연타를 쏟아붓는다.' }),
        ],
        next: [
          { id: 'fistKing', name: '권왕', aura: 'rgba(255,196,64,0.66)', weapon: { kind: 'gauntlet', color: '#ffc84a' }, desc: '한 주먹으로 산을 가르는 격투의 왕.', boost: { atk: 1.66, hp: 1.5, mp: 1.4, crit: 10, def: 8, spd: 0.09 },
            evolve: { q: '파천 연격', w: '승천멸각', e: '천공패왕권', color: '#ffc84a', tweak: { e: { hits: 12, mult: 1.5, range: 215 } } } },
          { id: 'windFist', name: '풍신권사', aura: 'rgba(110,255,190,0.66)', weapon: { kind: 'gauntlet', color: '#7dffc8' }, desc: '바람 자체가 된 가속의 격투가.', boost: { atk: 1.6, hp: 1.42, mp: 1.35, crit: 12, def: 6, spd: 0.16 },
            evolve: { q: '질풍섬멸격', w: '승룡선풍각', e: '풍신무영권', color: '#7dffc8', tweak: { e: { hits: 14, cd: 9, mult: 1.2 }, q: { hits: 7, range: 180 } } } },
        ],
      },
      {
        id: 'berserker', name: '버서커', aura: 'rgba(255,45,85,0.62)', weapon: { kind: 'gauntlet', color: '#ff2d55' },
        desc: '분노를 무기로 삼아 폭발적인 한 방을 노리는 광전사.',
        boost: { atk: 1.56, hp: 1.38, mp: 1.2, crit: 10, def: 5, spd: 0.04 },
        skills: [
          sk({ name: '광폭 전진', type: 'dashStrike', mult: 2.4, length: 300, width: 92, mp: 16, cd: 1.8, color: '#ff2d55', desc: '앞으로 돌진하며 길 위의 적을 짓밟는다.' }),
          sk({ name: '분노의 일격', type: 'aoe', mult: 3.9, radius: 170, range: 200, mp: 24, cd: 4.5, color: '#ff4d4d', desc: '주먹을 땅에 내리쳐 충격파를 일으킨다.' }),
          sk({ name: '혈전 폭주', type: 'nova', mult: 7.0, radius: 270, mp: 45, cd: 12, color: '#ff3b3b', atkBuff: 0.25, buffDur: 8, desc: '피의 오라를 폭발시키고 잠시 공격력이 폭주한다.' }),
        ],
        next: [
          { id: 'bloodWarrior', name: '혈광전사', aura: 'rgba(255,30,60,0.7)', weapon: { kind: 'gauntlet', color: '#ff1e3c' }, desc: '피의 광기를 이긴 최강의 광전사.', boost: { atk: 1.7, hp: 1.55, mp: 1.3, crit: 12, def: 7, spd: 0.05 },
            evolve: { q: '혈광참격', w: '광염분쇄', e: '혈염폭주', color: '#ff2a4a', tweak: { e: { radius: 320, mult: 8.0 } } } },
          { id: 'slayer', name: '학살자', aura: 'rgba(150,30,255,0.66)', weapon: { kind: 'gauntlet', color: '#a33cff' }, desc: '단 한 방의 치명타로 끝내는 사냥꾼.', boost: { atk: 1.78, hp: 1.4, mp: 1.25, crit: 18, def: 5, spd: 0.08 },
            evolve: { q: '참수 베기', w: '사형 선고', e: '학살의 시간', color: '#a33cff', tweak: { e: { radius: 300, critBonus: 20 }, w: { mult: 4.6 } } } },
        ],
      },
    ],
  },
  {
    id: 'mage', name: '마법사', role: '원거리 폭발', tagline: '원소의 힘을 손끝에!',
    desc: '원거리에서 불꽃과 번개를 쏘아보내는 고화력 마법사. 체력은 약하지만 화력이 뛰어나다.',
    color: '#4d8bff', hat: 'wizardhat', aura: 'rgba(77,139,255,0.55)', weapon: { kind: 'staff', color: '#6fa8ff' },
    base: { atk: 118000, hp: 900, mp: 200, crit: 14, def: 5, spd: 0.98, critDmg: 1.9 },
    skills: [
      sk({ name: '파이어볼', type: 'projectile', mult: 1.6, radius: 82, range: 520, mp: 14, cd: 1.3, color: '#ff7a3c', desc: '불덩이를 날려 적을 폭발시킨다.' }),
      sk({ name: '체인 라이트닝', type: 'chain', mult: 1.9, targets: 4, range: 420, mp: 22, cd: 4.5, color: '#ffe14a', desc: '번개가 최대 4명의 적을 연쇄한다.' }),
    ],
    branches: [
      {
        id: 'archmage', name: '아크메이지', aura: 'rgba(70,200,255,0.62)', weapon: { kind: 'staff', color: '#6fd6ff' },
        desc: '얼음과 불, 별을 다루는 원소 마법의 대가.',
        boost: { atk: 1.48, hp: 1.35, mp: 1.6, crit: 8, def: 4, spd: 0.03 },
        skills: [
          sk({ name: '아이스 스피어', type: 'projectile', mult: 1.8, radius: 70, range: 540, pierce: 3, mp: 16, cd: 1.2, color: '#6fd6ff', freeze: 1.0, desc: '관통하는 얼음 창을 날린다.' }),
          sk({ name: '메테오 스톰', type: 'meteors', mult: 2.4, count: 3, radius: 125, range: 460, mp: 28, cd: 6.0, color: '#ff9a3c', desc: '운석 3개가 적들을 짓밟는다.' }),
          sk({ name: '빙결 노바', type: 'aoe', mult: 6.0, radius: 265, range: 480, mp: 48, cd: 12, color: '#9fe8ff', freeze: 2.0, desc: '거대한 얼음 폭풍으로 광범위를 얼려버린다.' }),
        ],
        next: [
          { id: 'grandSage', name: '대현자', aura: 'rgba(120,220,255,0.7)', weapon: { kind: 'staff', color: '#b8ecff' }, desc: '모든 원소의 진리를 깨달은 현자.', boost: { atk: 1.62, hp: 1.45, mp: 1.9, crit: 10, def: 6, spd: 0.04 },
            evolve: { q: '빙하 창', w: '유성우', e: '절대영도', color: '#b8ecff', tweak: { e: { radius: 320 }, w: { count: 4 } } } },
          { id: 'elementLord', name: '원소군주', aura: 'rgba(255,120,80,0.68)', weapon: { kind: 'staff', color: '#ff8c5c' }, desc: '불·얼음·번개를 한 몸에 지닌 군주.', boost: { atk: 1.72, hp: 1.42, mp: 1.85, crit: 12, def: 5, spd: 0.06 },
            evolve: { q: '홍염 창', w: '화룡 유성', e: '원소 대폭발', color: '#ff7a4a', tweak: { e: { radius: 300, mult: 6.3 }, w: { count: 5, radius: 135 } } } },
        ],
      },
      {
        id: 'battleMage', name: '배틀메이지', aura: 'rgba(255,79,216,0.62)', weapon: { kind: 'spear', color: '#ff5fd0' },
        desc: '마력이 깃든 창을 들고 근접전도 마다하지 않는 전투 마법사.',
        boost: { atk: 1.52, hp: 1.5, mp: 1.45, crit: 8, def: 8, spd: 0.05 },
        skills: [
          sk({ name: '비전 창', type: 'beam', mult: 2.0, length: 420, width: 46, mp: 16, cd: 1.2, color: '#ff5fd0', desc: '전방으로 비전 창을 쏘아낸다.' }),
          sk({ name: '마력 회오리', type: 'spin', mult: 3.2, radius: 175, mp: 26, cd: 5.0, color: '#c14fff', desc: '창을 휘둘러 마력 회오리를 일으킨다.' }),
          sk({ name: '룬 파멸', type: 'meteors', mult: 2.8, count: 5, radius: 145, range: 430, mp: 48, cd: 12, color: '#ff4fd8', desc: '룬이 새겨진 마력탄 5발이 쏟아진다.' }),
        ],
        next: [
          { id: 'runeKnight', name: '룬나이트', aura: 'rgba(255,80,220,0.7)', weapon: { kind: 'spear', color: '#ff6be0' }, desc: '고대 룬의 힘을 창에 새긴 기사.', boost: { atk: 1.68, hp: 1.62, mp: 1.55, crit: 10, def: 10, spd: 0.06 },
            evolve: { q: '룬 창', w: '룬 폭풍', e: '신룬 파멸', color: '#ff6be0', tweak: { e: { count: 6, radius: 155 } } } },
          { id: 'arcaneBrawler', name: '비전격투가', aura: 'rgba(120,90,255,0.7)', weapon: { kind: 'spear', color: '#8a6bff' }, desc: '마력을 주먹과 창에 실어 싸우는 근접 마법사.', boost: { atk: 1.7, hp: 1.55, mp: 1.5, crit: 12, def: 8, spd: 0.1 },
            evolve: { q: '비전 일섬', w: '마력 소용돌이', e: '차원 붕괴', color: '#8a6bff', tweak: { e: { count: 5, radius: 190, mult: 3.0 } } } },
        ],
      },
    ],
  },
  {
    id: 'tank', name: '탱커', role: '방어 · 근접', tagline: '내 방패 뒤로 오라!',
    desc: '높은 체력과 방어력으로 적의 공격을 버텨내는 전선의 수호자. 묵직한 한 방이 일품이다.',
    color: '#8d99ae', hat: 'greathelm', aura: 'rgba(141,153,174,0.55)', weapon: { kind: 'shield', color: '#b8863b' },
    base: { atk: 98000, hp: 1700, mp: 110, crit: 8, def: 25, spd: 0.94, critDmg: 1.75 },
    skills: [
      sk({ name: '방패 강타', type: 'slash', mult: 1.25, range: 145, arc: 1.8, mp: 10, cd: 1.2, color: '#ffd27a', knock: 120, desc: '넓은 범위를 방패로 강타한다.' }),
      sk({ name: '대지 가르기', type: 'aoe', mult: 2.1, radius: 150, range: 190, mp: 20, cd: 4.5, color: '#d9a45b', desc: '땅을 내리쳐 충격파를 보낸다.' }),
    ],
    branches: [
      {
        id: 'guardian', name: '가디언', aura: 'rgba(88,214,141,0.6)', weapon: { kind: 'shield', color: '#58d68d' },
        desc: '대지의 가호로 아군을 지키는 철벽 수호자.',
        boost: { atk: 1.45, hp: 1.75, mp: 1.4, crit: 5, def: 22, spd: 0.02 },
        skills: [
          sk({ name: '수호의 방패격', type: 'slash', mult: 1.5, range: 155, arc: 1.9, mp: 14, cd: 1.3, color: '#6fcf97', shieldPct: 0.15, buffDur: 5, desc: '방패로 베며 잠시 최대 HP 15%의 보호막을 두른다.' }),
          sk({ name: '대지 진동', type: 'nova', mult: 2.9, radius: 220, mp: 24, cd: 5.0, color: '#58d68d', desc: '대지를 울려 주변의 적을 뒤흔든다.' }),
          sk({ name: '성채 선언', type: 'nova', mult: 5.2, radius: 300, mp: 44, cd: 12, color: '#2ecc71', healPct: 0.15, shieldPct: 0.3, buffDur: 8, desc: '거대한 성채를 소환해 적을 짓밟고 자신을 보호한다.' }),
        ],
        next: [
          { id: 'fortressKeeper', name: '성채수호자', aura: 'rgba(60,230,150,0.7)', weapon: { kind: 'shield', color: '#3fe68e' }, desc: '그 무엇도 통과하지 못하는 살아있는 성채.', boost: { atk: 1.55, hp: 2.0, mp: 1.5, crit: 8, def: 28, spd: 0.03 },
            evolve: { q: '성채 방패격', w: '대지 대진동', e: '절대 수호 성역', color: '#3fe68e', tweak: { e: { radius: 350, shieldPct: 0.45, healPct: 0.22 } } } },
          { id: 'earthColossus', name: '대지거신', aura: 'rgba(200,150,60,0.7)', weapon: { kind: 'shield', color: '#e0b060' }, desc: '산맥의 무게를 지닌 거대한 수호신.', boost: { atk: 1.72, hp: 1.95, mp: 1.4, crit: 8, def: 26, spd: 0.02 },
            evolve: { q: '거신의 방패격', w: '산맥 분쇄', e: '대지 붕괴', color: '#e0b060', tweak: { e: { radius: 340, mult: 6.0 } } } },
        ],
      },
      {
        id: 'ironKnight', name: '철갑기사', aura: 'rgba(142,169,255,0.62)', weapon: { kind: 'lance', color: '#8ea9ff' },
        desc: '강철 갑옷과 거대한 창으로 돌격하는 중장 기사.',
        boost: { atk: 1.55, hp: 1.6, mp: 1.3, crit: 7, def: 18, spd: 0.05 },
        skills: [
          sk({ name: '철갑 돌격', type: 'dashStrike', mult: 2.0, length: 320, width: 96, mp: 14, cd: 1.5, color: '#8ea9ff', desc: '강철 갑옷으로 앞으로 돌격하며 적을 쓸어버린다.' }),
          sk({ name: '강철 회전창', type: 'spin', mult: 2.8, radius: 165, mp: 24, cd: 5.0, color: '#7aa2ff', desc: '창을 크게 휘둘러 적을 베어낸다.' }),
          sk({ name: '철벽 폭쇄', type: 'aoe', mult: 6.2, radius: 240, range: 300, mp: 44, cd: 12, color: '#b0c4ff', desc: '창을 내리쳐 거대한 충격파를 일으킨다.' }),
        ],
        next: [
          { id: 'steelFortress', name: '강철요새', aura: 'rgba(150,190,255,0.7)', weapon: { kind: 'lance', color: '#a8c8ff' }, desc: '움직이는 요새라 불리는 불굴의 기사.', boost: { atk: 1.64, hp: 1.85, mp: 1.45, crit: 9, def: 24, spd: 0.05 },
            evolve: { q: '요새 돌격', w: '강철 폭풍창', e: '철벽 붕괴', color: '#a8c8ff', tweak: { e: { radius: 290 } } } },
          { id: 'bloodGeneral', name: '철혈장군', aura: 'rgba(255,90,90,0.66)', weapon: { kind: 'lance', color: '#ff6b6b' }, desc: '전장을 지배하는 철혈의 장군.', boost: { atk: 1.75, hp: 1.75, mp: 1.4, crit: 12, def: 20, spd: 0.07 },
            evolve: { q: '철혈 돌격', w: '혈염 회전창', e: '장군의 폭쇄', color: '#ff6b6b', tweak: { e: { radius: 280, mult: 6.8 } } } },
        ],
      },
    ],
  },
  {
    id: 'healer', name: '힐러', role: '회복 + 성광 공격', tagline: '빛은 나를 치유하고 적을 심판한다!',
    desc: '모든 스킬이 성스러운 빛으로 적을 공격하면서 동시에 자신을 회복시킨다.',
    color: '#ffd75e', hat: 'halo', aura: 'rgba(255,230,120,0.6)', weapon: { kind: 'holyStaff', color: '#ffe066' },
    base: { atk: 100000, hp: 1050, mp: 220, crit: 12, def: 8, spd: 1.0, critDmg: 1.85 },
    skills: [
      sk({ name: '성광', type: 'projectile', mult: 1.4, radius: 76, range: 520, mp: 12, cd: 1.1, color: '#ffe066', healPct: 0.03, desc: '성스러운 빛구슬을 날려 적을 태우고 체력을 회복한다.' }),
      sk({ name: '치유의 빛', type: 'nova', mult: 1.8, radius: 165, mp: 22, cd: 4.5, color: '#fff0a0', healPct: 0.25, desc: '빛의 파동으로 주변 적을 정화하고 최대 HP 25%를 회복한다.' }),
    ],
    branches: [
      {
        id: 'priest', name: '프리스트', aura: 'rgba(255,243,160,0.68)', weapon: { kind: 'holyStaff', color: '#fff3a0' },
        desc: '하늘의 빛을 내려 적을 심판하고 동료를 치유하는 성직자.',
        boost: { atk: 1.45, hp: 1.45, mp: 1.7, crit: 7, def: 8, spd: 0.03 },
        skills: [
          sk({ name: '홀리 레이', type: 'beam', mult: 2.0, length: 460, width: 52, mp: 16, cd: 1.2, color: '#ffe066', healPct: 0.02, desc: '전방으로 성스러운 빔을 발사한다.' }),
          sk({ name: '축복의 광휘', type: 'nova', mult: 2.4, radius: 225, mp: 26, cd: 5.0, color: '#fff07a', healPct: 0.35, desc: '축복의 광휘로 적을 태우고 최대 HP 35%를 회복한다.' }),
          sk({ name: '천사의 심판', type: 'meteors', mult: 2.6, count: 4, radius: 130, range: 460, mp: 46, cd: 12, color: '#ffe9a8', healPct: 0.2, desc: '천사의 빛줄기가 4번 쏟아지며 적을 심판하고 회복한다.' }),
        ],
        next: [
          { id: 'highPriest', name: '대성직자', aura: 'rgba(255,250,200,0.75)', weapon: { kind: 'holyStaff', color: '#fffbe0' }, desc: '성광의 은총을 내리는 교단의 정점.', boost: { atk: 1.6, hp: 1.62, mp: 1.95, crit: 9, def: 10, spd: 0.04 },
            evolve: { q: '대성광 레이', w: '은총의 광휘', e: '천상의 군단', color: '#fffbe0', tweak: { e: { count: 6, radius: 145, healPct: 0.3 } } } },
          { id: 'lightSage', name: '성광의 현자', aura: 'rgba(160,220,255,0.72)', weapon: { kind: 'holyStaff', color: '#a8dcff' }, desc: '빛의 이치를 깨우친 현자.', boost: { atk: 1.68, hp: 1.52, mp: 2.0, crit: 12, def: 8, spd: 0.06 },
            evolve: { q: '성광 섬멸', w: '정화의 광휘', e: '빛의 심판', color: '#a8dcff', tweak: { e: { count: 5, radius: 175, mult: 3.0 } } } },
        ],
      },
      {
        id: 'battleSage', name: '배틀세이지', aura: 'rgba(255,122,89,0.64)', weapon: { kind: 'holyStaff', color: '#ff8c5a' },
        desc: '성스러운 불꽃으로 적을 심판하는 전투 사제.',
        boost: { atk: 1.56, hp: 1.5, mp: 1.5, crit: 10, def: 8, spd: 0.06 },
        skills: [
          sk({ name: '심판의 봉인', type: 'chain', mult: 2.0, targets: 5, range: 420, mp: 16, cd: 1.2, color: '#ff8c5a', healPct: 0.02, desc: '성스러운 불꽃이 최대 5명의 적을 연쇄한다.' }),
          sk({ name: '성전의 불꽃', type: 'spin', mult: 3.0, radius: 180, mp: 26, cd: 5.0, color: '#ff6b4a', healPct: 0.1, desc: '성화를 휘둘러 주변을 태우고 체력을 회복한다.' }),
          sk({ name: '이단 심문', type: 'aoe', mult: 6.0, radius: 250, range: 380, mp: 46, cd: 12, color: '#ff9a5a', healPct: 0.25, desc: '거대한 성화 기둥이 적을 심문하고 회복한다.' }),
        ],
        next: [
          { id: 'holyWarrior', name: '성전사', aura: 'rgba(255,140,70,0.72)', weapon: { kind: 'holyStaff', color: '#ffa64a' }, desc: '성화를 든 전장의 사제 전사.', boost: { atk: 1.7, hp: 1.62, mp: 1.6, crit: 12, def: 10, spd: 0.08 },
            evolve: { q: '성화의 봉인', w: '성전의 대불꽃', e: '최후의 심문', color: '#ffa64a', tweak: { e: { radius: 300, mult: 6.6 } } } },
          { id: 'judgeSage', name: '심판의 현자', aura: 'rgba(255,80,140,0.7)', weapon: { kind: 'holyStaff', color: '#ff5c8c' }, desc: '붉은 성광으로 심판을 집행하는 현자.', boost: { atk: 1.74, hp: 1.52, mp: 1.7, crit: 15, def: 8, spd: 0.07 },
            evolve: { q: '단죄의 봉인', w: '홍염의 불꽃', e: '심판의 나팔', color: '#ff5c8c', tweak: { e: { radius: 290, mult: 6.8, healPct: 0.3 } } } },
        ],
      },
    ],
  },
  /* =====================================================================
     v5 신규 7직업 — 거너 · 궁수 · 암살자 · 창기사 · 소환사 · 캐논슈터 · 음유시인
     각 직업: 기본 스킬 2종 + Lv.20 분기 2갈래 × 3스킬 + Lv.40 세부 2갈래 × 2 + Lv.60 초월
     ===================================================================== */
  {
    id: 'gunner', name: '거너', role: '원거리 연사', tagline: '방아쇠를 당기면 끝난다!',
    desc: '총탄을 쏟아붓는 원거리 사수. 빠른 연사와 폭발탄으로 중거리에서 적을 제압한다.',
    color: '#f5c542', hat: 'cap', aura: 'rgba(255,214,90,0.55)', weapon: { kind: 'gun', color: '#ffd24a' },
    base: { atk: 110000, hp: 1000, mp: 150, crit: 16, def: 8, spd: 1.04, critDmg: 1.85 },
    skills: [
      sk({ name: '속사 탄환', type: 'projectile', mult: 1.5, radius: 70, range: 540, mp: 12, cd: 1.0, color: '#ffd24a', desc: '불꽃 튀는 탄환을 빠르게 발사한다.' }),
      sk({ name: '연발 사격', type: 'multi', hits: 4, mult: 0.7, range: 300, arc: 0.95, mp: 20, cd: 3.5, color: '#ff9a3c', desc: '전방을 향해 4연발을 퍼붓는다.' }),
    ],
    branches: [
      {
        id: 'musketeer', name: '명사수', aura: 'rgba(255,224,102,0.62)', weapon: { kind: 'gun', color: '#ffe066' },
        desc: '한 발의 탄환에 모든 것을 거는 저격수.',
        boost: { atk: 1.46, hp: 1.35, mp: 1.45, crit: 8, def: 5, spd: 0.05 },
        skills: [
          sk({ name: '관통 저격', type: 'projectile', mult: 2.3, radius: 60, range: 600, pierce: 3, mp: 16, cd: 1.4, color: '#ffe066', desc: '적을 꿰뚫는 강력한 저격탄을 쏜다.' }),
          sk({ name: '폭발탄', type: 'projectile', mult: 2.8, radius: 112, range: 520, mp: 24, cd: 4.2, color: '#ff7a3c', desc: '명중하면 크게 폭발하는 탄환을 발사한다.' }),
          sk({ name: '궁극 저격', type: 'beam', mult: 5.4, length: 680, width: 72, mp: 44, cd: 11, color: '#fff2a8', desc: '전방으로 황금빛 저격 광선을 쏘아낸다.' }),
        ],
        next: [
          { id: 'sniperKing', name: '명사수왕', aura: 'rgba(255,242,168,0.74)', weapon: { kind: 'gun', color: '#fff2a8' }, desc: '천 리 밖의 표적도 맞히는 저격의 정점.', boost: { atk: 1.64, hp: 1.45, mp: 1.55, crit: 12, def: 6, spd: 0.06 },
            evolve: { q: '천리 저격', w: '섬멸 폭발탄', e: '황금 관통광', color: '#fff2a8', tweak: { e: { width: 90, length: 760 }, w: { radius: 132 } } } },
          { id: 'gunslinger', name: '건슬링어', aura: 'rgba(255,138,60,0.7)', weapon: { kind: 'gun', color: '#ff8a3c' }, desc: '쌍권총을 번갈아 쏘는 속사 전문가.', boost: { atk: 1.6, hp: 1.4, mp: 1.45, crit: 14, def: 5, spd: 0.1 },
            evolve: { q: '쌍권총 관통', w: '난사 폭발', e: '블레이즈 레이', color: '#ff8a3c', tweak: { e: { hits: 2, width: 84 }, q: { pierce: 5 } } } },
        ],
      },
      {
        id: 'launcher', name: '런처', aura: 'rgba(127,216,255,0.62)', weapon: { kind: 'launcher', color: '#7fd8ff' },
        desc: '유탄과 미사일로 전장을 폭격하는 중화기수.',
        boost: { atk: 1.52, hp: 1.45, mp: 1.4, crit: 8, def: 8, spd: 0.02 },
        skills: [
          sk({ name: '유탄 발사', type: 'projectile', mult: 2.0, radius: 120, range: 520, mp: 16, cd: 1.5, color: '#7fd8ff', desc: '착탄 시 넓게 폭발하는 유탄을 발사한다.' }),
          sk({ name: '화염 난사', type: 'multi', hits: 5, mult: 0.9, range: 290, arc: 1.05, mp: 24, cd: 4.0, color: '#ff6b4a', desc: '전방에 화염탄을 5연발로 퍼붓는다.' }),
          sk({ name: '미사일 폭격', type: 'meteors', mult: 2.8, count: 5, radius: 130, range: 520, mp: 46, cd: 12, color: '#ff8a4a', desc: '유도 미사일 5발이 적진을 폭격한다.' }),
        ],
        next: [
          { id: 'missiler', name: '미사일러', aura: 'rgba(255,107,74,0.72)', weapon: { kind: 'launcher', color: '#ff6b4a' }, desc: '포화로 전장을 지우는 미사일의 달인.', boost: { atk: 1.68, hp: 1.55, mp: 1.5, crit: 10, def: 10, spd: 0.04 },
            evolve: { q: '집속 유탄', w: '폭염 난사', e: '전술 미사일', color: '#ff6b4a', tweak: { e: { count: 6, radius: 150, mult: 3.1 } } } },
          { id: 'gatlinger', name: '개틀링거', aura: 'rgba(127,216,255,0.74)', weapon: { kind: 'launcher', color: '#7fd8ff' }, desc: '멈추지 않는 탄막으로 적을 쓸어버린다.', boost: { atk: 1.64, hp: 1.5, mp: 1.45, crit: 12, def: 8, spd: 0.08 },
            evolve: { q: '개틀링 관통', w: '스톰 난사', e: '탄막 폭풍', color: '#7fd8ff', tweak: { e: { count: 7, radius: 122, mult: 3.0 }, w: { hits: 8 } } } },
        ],
      },
    ],
  },
  {
    id: 'archer', name: '궁수', role: '원거리 저격', tagline: '바람을 가르는 한 발!',
    desc: '활과 화살로 원거리에서 적을 노리는 사냥꾼. 관통 화살과 폭풍 사격이 특기다.',
    color: '#58d68d', hat: 'hood', aura: 'rgba(88,214,141,0.55)', weapon: { kind: 'bow', color: '#7dffb0' },
    base: { atk: 108000, hp: 980, mp: 140, crit: 18, def: 7, spd: 1.06, critDmg: 1.9 },
    skills: [
      sk({ name: '화살 속사', type: 'projectile', mult: 1.55, radius: 60, range: 580, mp: 12, cd: 1.05, color: '#8dffb8', desc: '바람을 가르는 화살을 빠르게 쏜다.' }),
      sk({ name: '관통 화살', type: 'projectile', mult: 2.2, radius: 54, range: 600, pierce: 4, mp: 20, cd: 3.8, color: '#c8ffda', desc: '여러 적을 꿰뚫는 강화 화살을 발사한다.' }),
    ],
    branches: [
      {
        id: 'ranger', name: '레인저', aura: 'rgba(125,255,176,0.62)', weapon: { kind: 'bow', color: '#7dffb0' },
        desc: '폭풍 같은 연사로 전장을 쓸어내는 궁술사.',
        boost: { atk: 1.48, hp: 1.38, mp: 1.45, crit: 10, def: 5, spd: 0.08 },
        skills: [
          sk({ name: '폭풍 화살', type: 'beam', mult: 2.1, length: 560, width: 42, mp: 16, cd: 1.3, color: '#7dffb0', desc: '전방으로 돌풍을 일으키는 화살을 쏜다.' }),
          sk({ name: '다중 사격', type: 'meteors', mult: 2.5, count: 4, radius: 100, range: 560, mp: 24, cd: 4.5, color: '#b8ffd0', desc: '하늘에서 화살비 4발이 쏟아진다.' }),
          sk({ name: '천공의 화살', type: 'beam', mult: 5.2, length: 700, width: 82, hits: 2, mp: 44, cd: 11, color: '#d8ffe8', desc: '하늘을 가르는 거대한 화살 광선을 발사한다.' }),
        ],
        next: [
          { id: 'divineArcher', name: '신궁', aura: 'rgba(216,255,232,0.74)', weapon: { kind: 'bow', color: '#d8ffe8' }, desc: '신의 활을 이어받은 전설의 궁수.', boost: { atk: 1.66, hp: 1.48, mp: 1.55, crit: 14, def: 6, spd: 0.09 },
            evolve: { q: '질풍 화살', w: '화살 폭풍', e: '천상의 일시', color: '#d8ffe8', tweak: { e: { hits: 3, width: 98 }, w: { count: 5 } } } },
          { id: 'windTracker', name: '바람의 추적자', aura: 'rgba(75,227,200,0.7)', weapon: { kind: 'bow', color: '#4be3c8' }, desc: '바람의 궤적을 읽는 추적의 명수.', boost: { atk: 1.62, hp: 1.42, mp: 1.5, crit: 16, def: 5, spd: 0.14 },
            evolve: { q: '돌풍 화살', w: '바람의 비', e: '허리케인 샷', color: '#4be3c8', tweak: { w: { count: 6, radius: 116 }, e: { width: 92 } } } },
        ],
      },
      {
        id: 'beastmaster', name: '비스트마스터', aura: 'rgba(255,179,71,0.62)', weapon: { kind: 'bow', color: '#ffb347' },
        desc: '맹수와 새를 부려 함께 사냥하는 야성의 궁수.',
        boost: { atk: 1.5, hp: 1.45, mp: 1.4, crit: 10, def: 8, spd: 0.06 },
        skills: [
          sk({ name: '독화살', type: 'projectile', mult: 2.0, radius: 72, range: 560, pierce: 2, mp: 16, cd: 1.3, color: '#a8ff5a', desc: '맹독을 머금은 화살을 쏜다.' }),
          sk({ name: '매의 습격', type: 'chain', mult: 1.9, targets: 5, range: 500, mp: 22, cd: 4.0, color: '#ffd24a', desc: '훈련된 매들이 최대 5명의 적을 연쇄 공격한다.' }),
          sk({ name: '야수의 포효', type: 'nova', mult: 5.0, radius: 280, mp: 44, cd: 11, color: '#ffb347', desc: '맹수의 포효가 주변 적들을 뒤흔든다.' }),
        ],
        next: [
          { id: 'beastKing', name: '야수왕', aura: 'rgba(255,210,74,0.72)', weapon: { kind: 'bow', color: '#ffd24a' }, desc: '모든 야수의 왕으로 군림하는 사냥꾼.', boost: { atk: 1.66, hp: 1.6, mp: 1.5, crit: 12, def: 10, spd: 0.07 },
            evolve: { q: '맹독 화살', w: '맹금 연격', e: '만수의 포효', color: '#ffd24a', tweak: { e: { radius: 322, mult: 5.6 } } } },
          { id: 'spiritArcher', name: '정령궁수', aura: 'rgba(125,255,200,0.72)', weapon: { kind: 'bow', color: '#7dffc8' }, desc: '자연의 정령과 계약한 신비의 궁수.', boost: { atk: 1.64, hp: 1.46, mp: 1.6, crit: 14, def: 7, spd: 0.1 },
            evolve: { q: '정령 화살', w: '정령 연쇄', e: '대자연의 분노', color: '#7dffc8', tweak: { e: { radius: 300 }, w: { targets: 7 } } } },
        ],
      },
    ],
  },
  {
    id: 'assassin', name: '암살자', role: '고속 암습', tagline: '그림자 속에서 끝낸다!',
    desc: '단검과 그림자 이동으로 적의 허를 찌르는 암살자. 치명타 확률과 기동력이 뛰어나다.',
    color: '#9b59b6', hat: 'mask', aura: 'rgba(155,89,182,0.55)', weapon: { kind: 'dagger', color: '#c77dff' },
    base: { atk: 114000, hp: 950, mp: 120, crit: 24, def: 6, spd: 1.12, critDmg: 2.0 },
    skills: [
      sk({ name: '그림자 찌르기', type: 'dashStrike', mult: 2.0, length: 260, width: 72, mp: 12, cd: 1.2, color: '#c77dff', desc: '그림자처럼 파고들어 단검으로 찌른다.' }),
      sk({ name: '연속 암습', type: 'multi', hits: 4, mult: 0.72, range: 145, arc: 1.2, mp: 18, cd: 3.6, color: '#ff6bd6', desc: '전방에 빠른 연속 암습을 퍼붓는다.' }),
    ],
    branches: [
      {
        id: 'shadow', name: '그림자', aura: 'rgba(155,89,255,0.64)', weapon: { kind: 'dagger', color: '#9b59ff' },
        desc: '그림자 그 자체가 되어 적을 베는 암살자.',
        boost: { atk: 1.5, hp: 1.35, mp: 1.35, crit: 8, def: 5, spd: 0.1 },
        skills: [
          sk({ name: '그림자 일섬', type: 'dashStrike', mult: 2.6, length: 340, width: 90, mp: 16, cd: 1.4, color: '#9b59ff', desc: '그림자 속을 가르며 적을 일섬한다.' }),
          sk({ name: '환영 연격', type: 'multi', hits: 6, mult: 0.95, range: 160, arc: 1.4, mp: 22, cd: 4.0, color: '#c77dff', desc: '환영처럼 6연격을 퍼붓는다.' }),
          sk({ name: '암흑 폭발', type: 'nova', mult: 5.8, radius: 250, mp: 44, cd: 11, color: '#7a3dff', desc: '그림자 에너지를 폭발시켜 주변을 삼킨다.' }),
        ],
        next: [
          { id: 'shadowLord', name: '그림자 군주', aura: 'rgba(122,61,255,0.74)', weapon: { kind: 'dagger', color: '#7a3dff' }, desc: '어둠의 왕좌에 오른 그림자의 지배자.', boost: { atk: 1.7, hp: 1.46, mp: 1.45, crit: 12, def: 6, spd: 0.12 },
            evolve: { q: '심연 일섬', w: '무영 연격', e: '암흑 대폭발', color: '#7a3dff', tweak: { e: { radius: 302, mult: 6.2 }, w: { hits: 8 } } } },
          { id: 'nightExecutioner', name: '밤의 처형자', aura: 'rgba(255,79,168,0.72)', weapon: { kind: 'dagger', color: '#ff4fa8' }, desc: '밤이 오면 반드시 표적을 처형하는 암살자.', boost: { atk: 1.76, hp: 1.4, mp: 1.4, crit: 16, def: 5, spd: 0.14 },
            evolve: { q: '혈월 일섬', w: '처형 연격', e: '한밤의 폭발', color: '#ff4fa8', tweak: { q: { length: 400 }, e: { radius: 285, critBonus: 20 } } } },
        ],
      },
      {
        id: 'poisonBlade', name: '독검', aura: 'rgba(125,255,90,0.62)', weapon: { kind: 'dagger', color: '#7dff5a' },
        desc: '맹독을 바른 단검으로 적을 서서히 무너뜨린다.',
        boost: { atk: 1.52, hp: 1.4, mp: 1.4, crit: 10, def: 6, spd: 0.08 },
        skills: [
          sk({ name: '독칼 연타', type: 'multi', hits: 5, mult: 0.85, range: 150, arc: 1.25, mp: 16, cd: 1.3, color: '#7dff5a', desc: '맹독을 바른 단검으로 5연타를 날린다.' }),
          sk({ name: '맹독 폭탄', type: 'aoe', mult: 3.0, radius: 170, range: 320, mp: 22, cd: 4.2, color: '#b8ff5a', desc: '맹독 가스를 터뜨려 광범위를 오염시킨다.' }),
          sk({ name: '독안개 폭발', type: 'nova', mult: 5.6, radius: 270, mp: 44, cd: 11, color: '#5cff8a', desc: '독안개를 폭발시켜 주변을 뒤덮는다.' }),
        ],
        next: [
          { id: 'poisonMaster', name: '독의 대가', aura: 'rgba(92,255,138,0.74)', weapon: { kind: 'dagger', color: '#5cff8a' }, desc: '천하의 독을 다루는 암살의 대가.', boost: { atk: 1.68, hp: 1.5, mp: 1.5, crit: 14, def: 7, spd: 0.1 },
            evolve: { q: '맹독 연타', w: '치명 독폭탄', e: '독룡의 숨결', color: '#5cff8a', tweak: { e: { radius: 322, mult: 6.2 }, w: { radius: 195 } } } },
          { id: 'bloodAssassin', name: '혈사', aura: 'rgba(255,45,85,0.72)', weapon: { kind: 'dagger', color: '#ff2d55' }, desc: '피를 즐기는 잔혹한 암살자.', boost: { atk: 1.78, hp: 1.42, mp: 1.4, crit: 18, def: 5, spd: 0.12 },
            evolve: { q: '혈염 연타', w: '혈폭탄', e: '혈해 폭발', color: '#ff2d55', tweak: { e: { radius: 300, mult: 6.6 }, q: { hits: 7 } } } },
        ],
      },
    ],
  },
  {
    id: 'lancer', name: '창기사', role: '돌격 창술', tagline: '긴 창으로 먼저 찌른다!',
    desc: '긴 창을 이용한 넓은 사거리와 돌격이 강점인 기사. 단단한 방어력과 돌파력으로 전열을 뚫는다.',
    color: '#4f8fd8', hat: 'plume', aura: 'rgba(90,160,255,0.55)', weapon: { kind: 'lance', color: '#7fb8ff' },
    base: { atk: 109000, hp: 1300, mp: 110, crit: 12, def: 16, spd: 1.0, critDmg: 1.8 },
    skills: [
      sk({ name: '관통 찌르기', type: 'beam', mult: 1.7, length: 330, width: 46, mp: 12, cd: 1.3, color: '#7fb8ff', desc: '전방으로 창을 찔러 관통 타격을 가한다.' }),
      sk({ name: '연속 창격', type: 'multi', hits: 3, mult: 0.85, range: 178, arc: 1.2, mp: 18, cd: 3.6, color: '#a8d0ff', desc: '창을 빠르게 3번 찔러낸다.' }),
    ],
    branches: [
      {
        id: 'dragoon', name: '드래군', aura: 'rgba(95,208,255,0.62)', weapon: { kind: 'lance', color: '#5fd0ff' },
        desc: '용의 기운을 담은 창으로 하늘을 찌르는 기사.',
        boost: { atk: 1.5, hp: 1.5, mp: 1.35, crit: 8, def: 12, spd: 0.07 },
        skills: [
          sk({ name: '용창 돌격', type: 'dashStrike', mult: 2.6, length: 340, width: 96, mp: 16, cd: 1.4, color: '#5fd0ff', desc: '용의 기운을 두르고 앞으로 돌격한다.' }),
          sk({ name: '회오리 창', type: 'spin', mult: 3.0, radius: 182, mp: 24, cd: 4.5, color: '#7fe0ff', desc: '창을 회오리처럼 휘둘러 주변을 쓸어버린다.' }),
          sk({ name: '용의 일격', type: 'beam', mult: 6.2, length: 640, width: 110, hits: 2, mp: 44, cd: 11, color: '#8ff0ff', desc: '용의 머리 형상의 거대한 창광을 발사한다.' }),
        ],
        next: [
          { id: 'dragonEmperor', name: '용기사왕', aura: 'rgba(255,210,74,0.74)', weapon: { kind: 'lance', color: '#ffd24a' }, desc: '천공의 용을 다스리는 창기사의 왕.', boost: { atk: 1.68, hp: 1.62, mp: 1.45, crit: 12, def: 14, spd: 0.08 },
            evolve: { q: '용왕 돌격', w: '폭풍 회오리 창', e: '천룡의 일격', color: '#ffd24a', tweak: { e: { width: 130, length: 720, hits: 3 } } } },
          { id: 'starDragonLancer', name: '성룡기사', aura: 'rgba(143,240,255,0.74)', weapon: { kind: 'lance', color: '#8ff0ff' }, desc: '별빛 용의 가호를 받은 성스러운 창기사.', boost: { atk: 1.64, hp: 1.6, mp: 1.5, crit: 10, def: 16, spd: 0.09 },
            evolve: { q: '성룡 돌격', w: '별빛 회오리', e: '성룡의 심판', color: '#8ff0ff', tweak: { e: { width: 122, length: 680 }, w: { radius: 200 } } } },
        ],
      },
      {
        id: 'holyLancer', name: '성창기사', aura: 'rgba(255,224,102,0.62)', weapon: { kind: 'lance', color: '#ffe066' },
        desc: '성스러운 창으로 아군을 지키며 적을 심판한다.',
        boost: { atk: 1.48, hp: 1.6, mp: 1.4, crit: 8, def: 18, spd: 0.04 },
        skills: [
          sk({ name: '성창 투척', type: 'projectile', mult: 2.2, radius: 84, range: 520, mp: 16, cd: 1.4, color: '#ffe066', desc: '성스러운 빛의 창을 던져 폭발시킨다.' }),
          sk({ name: '수호 창격', type: 'nova', mult: 2.5, radius: 200, mp: 24, cd: 4.5, color: '#fff0a0', healPct: 0.08, desc: '창을 내리쳐 주변을 밀어내고 체력을 회복한다.' }),
          sk({ name: '심판의 창', type: 'beam', mult: 5.8, length: 600, width: 100, mp: 44, cd: 11, color: '#fff6c2', healPct: 0.15, desc: '하늘의 심판이 담긴 거대한 성창을 내린다.' }),
        ],
        next: [
          { id: 'holyLancerKing', name: '성창의 수호자', aura: 'rgba(255,242,168,0.76)', weapon: { kind: 'lance', color: '#fff2a8' }, desc: '성광의 창으로 모두를 지키는 수호 기사.', boost: { atk: 1.62, hp: 1.82, mp: 1.55, crit: 10, def: 22, spd: 0.06 },
            evolve: { q: '대성창 투척', w: '성역 창격', e: '천상의 심판창', color: '#fff2a8', tweak: { e: { width: 122, length: 680, healPct: 0.2 }, w: { radius: 232 } } } },
          { id: 'warLancerKing', name: '전장의 창왕', aura: 'rgba(255,138,92,0.72)', weapon: { kind: 'lance', color: '#ff8a5c' }, desc: '전장을 호령하는 창술의 지배자.', boost: { atk: 1.74, hp: 1.7, mp: 1.45, crit: 14, def: 18, spd: 0.09 },
            evolve: { q: '홍염 창 투척', w: '전장의 창격', e: '창왕의 심판', color: '#ff8a5c', tweak: { e: { width: 118, length: 660, mult: 6.6 } } } },
        ],
      },
    ],
  },
  {
    id: 'summoner', name: '소환사', role: '정령 소환', tagline: '정령이여, 내 부름에 응하라!',
    desc: '정령과 망령을 소환해 싸우는 마도사. 연쇄 마법과 광역 소환으로 전장을 장악한다.',
    color: '#2ec4b6', hat: 'circlet', aura: 'rgba(46,196,182,0.55)', weapon: { kind: 'tome', color: '#5ff0e0' },
    base: { atk: 106000, hp: 1020, mp: 240, crit: 12, def: 8, spd: 0.98, critDmg: 1.85 },
    skills: [
      sk({ name: '정령탄', type: 'projectile', mult: 1.6, radius: 86, range: 520, mp: 14, cd: 1.3, color: '#5ff0e0', desc: '정령의 기운을 담은 마력탄을 발사한다.' }),
      sk({ name: '정령 연쇄', type: 'chain', mult: 1.9, targets: 5, range: 460, mp: 22, cd: 4.5, color: '#8dffd8', desc: '정령의 힘이 최대 5명의 적들을 연쇄한다.' }),
    ],
    branches: [
      {
        id: 'elementalist', name: '정령술사', aura: 'rgba(95,240,224,0.62)', weapon: { kind: 'tome', color: '#5ff0e0' },
        desc: '불·물·바람 정령을 자유로이 부리는 소환사.',
        boost: { atk: 1.48, hp: 1.4, mp: 1.65, crit: 8, def: 6, spd: 0.04 },
        skills: [
          sk({ name: '불 정령 소환', type: 'meteors', mult: 2.5, count: 4, radius: 120, range: 500, mp: 26, cd: 5.5, color: '#ff8a3c', desc: '불 정령 4기가 적진에 떨어진다.' }),
          sk({ name: '물 정령 파동', type: 'chain', mult: 2.2, targets: 6, range: 480, mp: 24, cd: 4.5, color: '#6fd6ff', desc: '물 정령의 파동이 적들을 연쇄한다.' }),
          sk({ name: '대정령 강림', type: 'nova', mult: 6.0, radius: 290, mp: 48, cd: 12, color: '#b8fff0', desc: '대정령이 강림해 거대한 파동을 일으킨다.' }),
        ],
        next: [
          { id: 'spiritKing', name: '정령왕', aura: 'rgba(184,255,240,0.74)', weapon: { kind: 'tome', color: '#b8fff0' }, desc: '모든 정령을 다스리는 정령계의 왕.', boost: { atk: 1.64, hp: 1.55, mp: 1.9, crit: 10, def: 8, spd: 0.06 },
            evolve: { q: '정령왕의 유성', w: '대정령 연쇄', e: '정령왕 강림', color: '#b8fff0', tweak: { e: { radius: 340, mult: 6.5 }, w: { targets: 8 } } } },
          { id: 'elementalLord', name: '원소소환사', aura: 'rgba(255,178,60,0.72)', weapon: { kind: 'tome', color: '#ffb23c' }, desc: '원소 그 자체를 소환하는 극한의 마도사.', boost: { atk: 1.72, hp: 1.48, mp: 1.9, crit: 12, def: 7, spd: 0.08 },
            evolve: { q: '원소 유성우', w: '속성 대연쇄', e: '원소 대폭발', color: '#ffb23c', tweak: { q: { count: 6, radius: 140 }, e: { radius: 320, mult: 6.3 } } } },
        ],
      },
      {
        id: 'necromancer', name: '망령술사', aura: 'rgba(176,107,255,0.64)', weapon: { kind: 'tome', color: '#b06bff' },
        desc: '망령과 해골을 불러내 전장을 지배하는 사령술사.',
        boost: { atk: 1.52, hp: 1.42, mp: 1.65, crit: 10, def: 6, spd: 0.05 },
        skills: [
          sk({ name: '망령 화살', type: 'projectile', mult: 2.0, radius: 76, range: 520, pierce: 2, mp: 16, cd: 1.3, color: '#b06bff', desc: '망령의 혼을 담은 화살을 발사한다.' }),
          sk({ name: '해골 폭발', type: 'aoe', mult: 2.9, radius: 170, range: 380, mp: 24, cd: 4.5, color: '#c77dff', desc: '해골이 터져 주변을 영혼 불꽃으로 태운다.' }),
          sk({ name: '망령 군단', type: 'meteors', mult: 2.9, count: 6, radius: 130, range: 520, mp: 48, cd: 12, color: '#8a5cff', desc: '망령 군단 6기가 적진을 뒤덮는다.' }),
        ],
        next: [
          { id: 'wraithKing', name: '망령왕', aura: 'rgba(199,125,255,0.74)', weapon: { kind: 'tome', color: '#c77dff' }, desc: '망령들의 왕좌에 오른 사령술의 정점.', boost: { atk: 1.68, hp: 1.56, mp: 1.9, crit: 12, def: 8, spd: 0.07 },
            evolve: { q: '망령왕 화살', w: '혼백 폭발', e: '망령 군단 소환', color: '#c77dff', tweak: { e: { count: 8, radius: 140, mult: 3.1 } } } },
          { id: 'soulReaper', name: '사령술사', aura: 'rgba(255,92,140,0.72)', weapon: { kind: 'tome', color: '#ff5c8c' }, desc: '영혼을 수확하는 붉은 사령술사.', boost: { atk: 1.74, hp: 1.48, mp: 1.85, crit: 14, def: 7, spd: 0.08 },
            evolve: { q: '원혼 화살', w: '영혼 폭발', e: '사령 군단', color: '#ff5c8c', tweak: { e: { count: 7, radius: 155, mult: 3.2 }, q: { pierce: 4 } } } },
        ],
      },
    ],
  },
  {
    id: 'cannon', name: '캐논슈터', role: '화력 폭격', tagline: '한 방의 포격이 전장을 바꾼다!',
    desc: '거대한 대포를 메고 다니는 해적 출신 포격수. 묵직한 범위 폭발로 적을 한꺼번에 날려버린다.',
    color: '#e0703a', hat: 'bandana', aura: 'rgba(224,112,58,0.55)', weapon: { kind: 'cannon', color: '#ff8a4a' },
    base: { atk: 122000, hp: 1350, mp: 130, crit: 10, def: 14, spd: 0.94, critDmg: 1.9 },
    skills: [
      sk({ name: '포탄 발사', type: 'projectile', mult: 2.0, radius: 112, range: 500, mp: 14, cd: 1.5, color: '#ff8a4a', desc: '거대한 포탄을 발사해 폭발시킨다.' }),
      sk({ name: '산탄 폭발', type: 'aoe', mult: 2.8, radius: 172, range: 320, mp: 22, cd: 4.2, color: '#ffd24a', desc: '대지를 향해 산탄을 쏘아 폭발시킨다.' }),
    ],
    branches: [
      {
        id: 'cannonMaster', name: '캐논마스터', aura: 'rgba(255,138,74,0.64)', weapon: { kind: 'cannon', color: '#ff8a4a' },
        desc: '대포 한 자루로 함대를 침몰시키는 포격의 달인.',
        boost: { atk: 1.52, hp: 1.5, mp: 1.4, crit: 8, def: 12, spd: 0.02 },
        skills: [
          sk({ name: '대포 연사', type: 'multi', hits: 3, mult: 1.0, range: 320, arc: 0.95, mp: 16, cd: 1.4, color: '#ff8a4a', desc: '대포를 연이어 발사해 전방을 폭격한다.' }),
          sk({ name: '폭렬탄', type: 'aoe', mult: 3.4, radius: 192, range: 360, mp: 26, cd: 4.8, color: '#ff5c3c', desc: '강력한 폭렬탄이 넓은 범위를 불태운다.' }),
          sk({ name: '궁극 포격', type: 'beam', mult: 6.0, length: 620, width: 132, mp: 46, cd: 12, color: '#ffd24a', desc: '전방으로 거대한 포격 광선을 발사한다.' }),
        ],
        next: [
          { id: 'admiral', name: '해군 대장', aura: 'rgba(255,210,74,0.74)', weapon: { kind: 'cannon', color: '#ffd24a' }, desc: '바다를 호령하는 해군 최고 사령관.', boost: { atk: 1.7, hp: 1.66, mp: 1.5, crit: 12, def: 14, spd: 0.04 },
            evolve: { q: '함포 연사', w: '함대 폭격', e: '대장의 포격', color: '#ffd24a', tweak: { e: { width: 150, length: 700, hits: 2 }, w: { radius: 220 } } } },
          { id: 'bombKing', name: '폭탄왕', aura: 'rgba(255,92,60,0.72)', weapon: { kind: 'cannon', color: '#ff5c3c' }, desc: '폭발 그 자체를 사랑하는 폭탄의 왕.', boost: { atk: 1.8, hp: 1.54, mp: 1.45, crit: 16, def: 10, spd: 0.06 },
            evolve: { q: '연쇄 폭탄', w: '대폭렬탄', e: '최후의 폭격', color: '#ff5c3c', tweak: { e: { width: 140, length: 660, mult: 6.6 }, w: { radius: 226 } } } },
        ],
      },
      {
        id: 'pirate', name: '해적', aura: 'rgba(79,227,255,0.62)', weapon: { kind: 'cutlass', color: '#4be3ff' },
        desc: '커틀러스를 휘두르며 함포를 부르는 자유로운 해적.',
        boost: { atk: 1.5, hp: 1.45, mp: 1.4, crit: 10, def: 8, spd: 0.09 },
        skills: [
          sk({ name: '해적 돌격', type: 'dashStrike', mult: 2.3, length: 300, width: 92, mp: 16, cd: 1.4, color: '#4be3ff', desc: '커틀러스를 들고 거칠게 돌격한다.' }),
          sk({ name: '연속 베기', type: 'multi', hits: 4, mult: 0.85, range: 162, arc: 1.35, mp: 20, cd: 3.8, color: '#8ff0ff', desc: '커틀러스로 4번 연속 베어낸다.' }),
          sk({ name: '폭풍의 함포', type: 'meteors', mult: 3.0, count: 5, radius: 140, range: 520, mp: 46, cd: 12, color: '#4be3ff', desc: '폭풍 같은 함포 사격이 5곳에 쏟아진다.' }),
        ],
        next: [
          { id: 'pirateKing', name: '해적왕', aura: 'rgba(255,210,74,0.74)', weapon: { kind: 'cutlass', color: '#ffd24a' }, desc: '모든 바다가 인정하는 해적의 왕.', boost: { atk: 1.68, hp: 1.6, mp: 1.5, crit: 14, def: 10, spd: 0.11 },
            evolve: { q: '왕의 돌격', w: '폭풍 베기', e: '해적왕의 함포', color: '#ffd24a', tweak: { e: { count: 7, radius: 150, mult: 3.2 }, w: { hits: 6 } } } },
          { id: 'stormPirate', name: '폭풍의 해적', aura: 'rgba(75,227,255,0.74)', weapon: { kind: 'cutlass', color: '#4be3ff' }, desc: '폭풍우를 몰고 다니는 유령선의 선장.', boost: { atk: 1.66, hp: 1.52, mp: 1.55, crit: 12, def: 8, spd: 0.16 },
            evolve: { q: '질풍 돌격', w: '폭풍우 연격', e: '뇌우 함포', color: '#4be3ff', tweak: { e: { count: 6, radius: 160, mult: 3.3 }, q: { length: 380 } } } },
        ],
      },
    ],
  },
  {
    id: 'bard', name: '음유시인', role: '소리 마법', tagline: '노래로 적을 부수고 아군을 살린다!',
    desc: '현악기와 노래로 소리 마법을 부리는 음유시인. 공격과 동시에 자신을 회복시키는 곡을 연주한다.',
    color: '#ff6fa5', hat: 'featherhat', aura: 'rgba(255,111,165,0.55)', weapon: { kind: 'lute', color: '#ffb0d0' },
    base: { atk: 102000, hp: 1100, mp: 220, crit: 12, def: 8, spd: 1.02, critDmg: 1.85 },
    skills: [
      sk({ name: '음파 화살', type: 'projectile', mult: 1.5, radius: 84, range: 520, mp: 12, cd: 1.15, color: '#ff8ac0', desc: '맑은 음파를 화살처럼 날려 적을 울린다.' }),
      sk({ name: '공명 파동', type: 'nova', mult: 1.9, radius: 182, mp: 22, cd: 4.5, color: '#ffd0e8', healPct: 0.08, desc: '공명 파동으로 주변을 울리고 체력을 회복한다.' }),
    ],
    branches: [
      {
        id: 'sorcerer', name: '음률사', aura: 'rgba(255,138,192,0.64)', weapon: { kind: 'lute', color: '#ff8ac0' },
        desc: '아름다운 선율을 파괴의 소리 마법으로 바꾸는 음유시인.',
        boost: { atk: 1.48, hp: 1.42, mp: 1.65, crit: 8, def: 6, spd: 0.05 },
        skills: [
          sk({ name: '고음 파열', type: 'beam', mult: 2.1, length: 480, width: 62, mp: 16, cd: 1.2, color: '#ff8ac0', desc: '전방으로 고음의 음파 빔을 쏘아낸다.' }),
          sk({ name: '화음 폭풍', type: 'spin', mult: 3.0, radius: 186, mp: 26, cd: 4.8, color: '#ffb0d0', desc: '화음을 휘둘러 주변에 소리 폭풍을 일으킨다.' }),
          sk({ name: '심포니 노바', type: 'nova', mult: 5.8, radius: 290, mp: 46, cd: 12, color: '#ffd0e8', healPct: 0.1, desc: '웅장한 교향곡이 폭발하며 주변을 정화한다.' }),
        ],
        next: [
          { id: 'grandMusician', name: '대음률사', aura: 'rgba(255,208,232,0.76)', weapon: { kind: 'lute', color: '#ffd0e8' }, desc: '모든 소리를 다루는 음률의 대가.', boost: { atk: 1.64, hp: 1.56, mp: 1.9, crit: 10, def: 8, spd: 0.07 },
            evolve: { q: '천상의 고음', w: '대화음 폭풍', e: '신의 심포니', color: '#ffd0e8', tweak: { e: { radius: 340, mult: 6.3 }, w: { radius: 206 } } } },
          { id: 'ruinConductor', name: '파멸의 지휘자', aura: 'rgba(199,125,255,0.74)', weapon: { kind: 'lute', color: '#c77dff' }, desc: '파멸의 선율을 지휘하는 금단의 음악가.', boost: { atk: 1.74, hp: 1.48, mp: 1.85, crit: 14, def: 7, spd: 0.09 },
            evolve: { q: '파멸의 음파', w: '광폭 화음', e: '종말의 교향곡', color: '#c77dff', tweak: { e: { radius: 320, mult: 6.7 }, q: { width: 76 } } } },
        ],
      },
      {
        id: 'warDrummer', name: '전장의 악사', aura: 'rgba(255,179,71,0.64)', weapon: { kind: 'lute', color: '#ffb347' },
        desc: '전투의 북소리로 적을 뒤흔들고 아군을 북돋운다.',
        boost: { atk: 1.5, hp: 1.5, mp: 1.5, crit: 10, def: 10, spd: 0.06 },
        skills: [
          sk({ name: '북소리 충격', type: 'aoe', mult: 2.8, radius: 182, range: 300, mp: 22, cd: 3.8, color: '#ffb347', desc: '큰북을 울려 적진에 충격파를 보낸다.' }),
          sk({ name: '전투의 함성', type: 'nova', mult: 2.4, radius: 212, mp: 26, cd: 5.0, color: '#ffd24a', atkBuff: 0.2, buffDur: 6, desc: '함성을 질러 주변을 울리고 공격력을 높인다.' }),
          sk({ name: '최후의 행진곡', type: 'meteors', mult: 2.7, count: 5, radius: 140, range: 500, mp: 44, cd: 11, color: '#ff9a3c', healPct: 0.08, desc: '행진곡의 박자에 맞춰 5발의 음파 폭탄이 떨어진다.' }),
        ],
        next: [
          { id: 'legendaryBard', name: '전설의 악사', aura: 'rgba(255,210,74,0.74)', weapon: { kind: 'lute', color: '#ffd24a' }, desc: '전설로 남은 영웅들의 노래를 부르는 악사.', boost: { atk: 1.66, hp: 1.66, mp: 1.65, crit: 12, def: 12, spd: 0.08 },
            evolve: { q: '영웅의 북소리', w: '전설의 함성', e: '불멸의 행진곡', color: '#ffd24a', tweak: { e: { count: 7, radius: 155, mult: 3.0 }, w: { atkBuff: 0.3, buffDur: 8 } } } },
          { id: 'warCommander', name: '전쟁의 지휘관', aura: 'rgba(255,107,74,0.72)', weapon: { kind: 'lute', color: '#ff6b4a' }, desc: '노랫소리 하나로 전쟁을 지휘하는 사령관.', boost: { atk: 1.74, hp: 1.58, mp: 1.6, crit: 14, def: 10, spd: 0.08 },
            evolve: { q: '심판의 북소리', w: '지휘관의 함성', e: '최후의 행진곡', color: '#ff6b4a', tweak: { e: { count: 6, radius: 170, mult: 3.2 }, q: { radius: 214 } } } },
        ],
      },
    ],
  },
];

function deriveSkills(src, ev, mult, cdScale) {
  const keys = ['q', 'w', 'e'];
  const out = [];
  for (let i = 0; i < src.length; i++) {
    const k = keys[i];
    const s = Object.assign({}, src[i]);
    s.name = (ev && ev[k]) ? ev[k] : s.name;
    s.mult = Math.round(s.mult * mult * 100) / 100;
    s.cd = Math.round(s.cd * cdScale * 100) / 100;
    if (ev && ev.color) s.color = ev.color;
    if (ev && ev.tweak && ev.tweak[k]) Object.assign(s, ev.tweak[k]);
    out.push(s);
  }
  return out;
}

/* Flatten the entire advancement tree into JOBS[id] */
const JOBS = (function buildJobs() {
  const nodes = {};
  JOB_RAW.forEach(function (line) {
    const base = {
      id: line.id, lineId: line.id, stage: 0, name: line.name, role: line.role, desc: line.desc, tagline: line.tagline,
      color: line.color, aura: line.aura, weapon: line.weapon, base: line.base, skills: line.skills, hat: line.hat || null,
      boost: { atk: 1, hp: 1, mp: 1, crit: 0, def: 0, spd: 0 },
      next: line.branches.map(function (b) { return line.id + '.' + b.id; }),
      depth: 1, pathNames: [line.name],
    };
    nodes[base.id] = base;
    line.branches.forEach(function (b) {
      const id1 = line.id + '.' + b.id;
      const n1 = {
        id: id1, lineId: line.id, stage: 1, name: b.name, role: line.role, desc: b.desc,
        color: line.color, aura: b.aura, weapon: b.weapon, base: line.base, skills: b.skills, boost: b.boost, hat: line.hat || null,
        next: (b.next || []).map(function (s) { return id1 + '.' + s.id; }),
        parent: line.id, depth: 2, pathNames: [line.name, b.name],
        branchColor: b.evolve ? b.evolve.color : line.color,
      };
      nodes[id1] = n1;
      (b.next || []).forEach(function (s) {
        const id2 = id1 + '.' + s.id;
        const skills2 = deriveSkills(b.skills, s.evolve, 1.55, 0.92);
        const n2 = {
          id: id2, lineId: line.id, stage: 2, name: s.name, role: line.role, desc: s.desc,
          color: s.evolve.color, aura: s.aura, weapon: s.weapon, base: line.base, skills: skills2, boost: s.boost, hat: line.hat || null,
          next: [id2 + '.transcend'], parent: id1, depth: 3, pathNames: [line.name, b.name, s.name],
        };
        nodes[id2] = n2;
        const id3 = id2 + '.transcend';
        const skills3 = skills2.map(function (sk0) {
          const c = Object.assign({}, sk0);
          c.name = '초월·' + sk0.name;
          c.mult = Math.round(sk0.mult * 1.7 * 100) / 100;
          c.cd = Math.round(sk0.cd * 0.85 * 100) / 100;
          if (c.radius) c.radius = Math.round(c.radius * 1.12);
          if (c.range) c.range = Math.round(c.range * 1.1);
          return c;
        });
        const n3 = {
          id: id3, lineId: line.id, stage: 3, name: '초월 ' + s.name, role: line.role,
          desc: '한계를 넘어선 초월의 경지. 모든 스킬이 초월급으로 각성한다.',
          color: '#fff4c2', aura: 'rgba(255,240,170,0.78)', weapon: s.weapon, base: line.base, skills: skills3, hat: line.hat || null,
          boost: { atk: 2.0, hp: 2.0, mp: 1.7, crit: 12, def: 12, spd: 0.06 },
          next: [], parent: id2, depth: 4, pathNames: [line.name, b.name, s.name, '초월'], transcend: true,
        };
        nodes[id3] = n3;
      });
    });
  });
  return nodes;
})();

const JOB_LIST = JOB_RAW.map(function (l) { return l.id; });

/* =========================================================================
   제천대성 (천상의 원숭이 왕 · 손오공 모티브) — 4단 초월 특별 직업
   일반 전직 트리와 별개로 1초월 → 2초월 → 3초월 → 4초월로 각성한다.
   ========================================================================= */
function buildJecheon() {
  const levels = CFG.JECHON_ADV_LEVELS;
  /* v8: 제천대성 전용 스킬 — 붉은/황금/불꽃 테마 (여의봉 신축 강타 · 분신술 · 근두운 화염 회오리 · 화안금정 폭발) */
  const raw = [
    {
      id: 'jecheon', stage: 0, name: '제천대성', role: '천상의 원숭이 왕',
      desc: '천상의 원숭이 왕. 끝없이 늘어나는 여의봉과 분신술, 근두운의 화염으로 천지를 가른다.',
      color: '#ff8a2a', aura: 'rgba(255,196,80,0.62)', weapon: { kind: 'ruyi', color: '#ff5a2a' },
      boost: { atk: 1, hp: 1, mp: 1, crit: 0, def: 0, spd: 0 },
      skills: [
        sk({ name: '여의봉 신축 강타', type: 'ruyiSlam', mult: 2.8, radius: 190, range: 430, mp: 16, cd: 1.6, color: '#ffd24a', knock: 260, delay: 0.24, desc: '여의봉이 하늘로 길게 뻗었다가 지면을 내려찍어 전방을 분쇄한다.' }),
        sk({ name: '근두운 화염 회오리', type: 'fireTornado', mult: 3.4, radius: 210, range: 420, mp: 24, cd: 4.5, color: '#ff8a2a', desc: '근두운을 타고 불꽃 회오리를 일으켜 주변을 휩쓸어 버린다.' }),
        sk({ name: '화안금정 폭발', type: 'fireBurst', mult: 6.5, radius: 280, range: 480, mp: 40, cd: 10, color: '#ff5c2a', desc: '금빛 화안(火眼)이 폭발하며 대지를 불꽃으로 태운다.' }),
      ],
    },
    {
      id: 'jecheon.t1', stage: 1, name: '제천대성 · 1초월', boost: { atk: 1.35, hp: 1.3, mp: 1.3, crit: 5, def: 6, spd: 0.04 },
      desc: '빛나는 금고아와 구름 오라가 깨어난다. 여의봉이 금빛으로 타오른다.', color: '#ffb23c', aura: 'rgba(255,220,120,0.72)', weapon: { kind: 'ruyi', color: '#ffb23c' },
      skills: [
        sk({ name: '초월·천신분신술', type: 'clones', mult: 1.6, hits: 5, radius: 290, range: 480, mp: 20, cd: 1.8, color: '#ffd24a', desc: '제천대성의 분신 5체가 사방에서 동시에 여의봉을 내리친다.' }),
        sk({ name: '초월·불꽃 회오리', type: 'fireTornado', mult: 4.6, radius: 255, range: 460, mp: 26, cd: 5, color: '#ff9a3c', desc: '타오르는 근두운이 거대한 화염 회오리가 되어 주변을 불태운다.' }),
        sk({ name: '초월·제천 폭렬', type: 'fireBurst', mult: 8.0, radius: 330, range: 540, mp: 42, cd: 10, color: '#ff7a2a', desc: '하늘의 화안이 대지를 향해 폭렬한다.' }),
      ],
    },
    {
      id: 'jecheon.t2', stage: 2, name: '제천대성 · 2초월', boost: { atk: 1.45, hp: 1.35, mp: 1.3, crit: 6, def: 6, spd: 0.05 },
      desc: '여의봉이 원래 크기로 커지고 황금 갑옷과 구름 날개가 깃든다.', color: '#ffc93c', aura: 'rgba(255,226,120,0.78)', weapon: { kind: 'ruyi', color: '#ffc93c' },
      skills: [
        sk({ name: '파천 여의봉 강타', type: 'ruyiSlam', mult: 4.6, radius: 235, range: 500, mp: 18, cd: 1.5, color: '#ffc93c', knock: 240, delay: 0.24, desc: '거대해진 여의봉이 천지를 갈라 내려찍는다.' }),
        sk({ name: '분신 폭풍난무', type: 'clones', mult: 2.0, hits: 6, radius: 330, range: 540, mp: 28, cd: 5.2, color: '#ffb23c', desc: '여섯 분신이 폭풍처럼 몰려들어 무수히 내리친다.' }),
        sk({ name: '천상의 화염 폭풍', type: 'fireTornado', mult: 9.5, radius: 340, range: 520, mp: 46, cd: 9.5, color: '#ff7a2a', desc: '천상을 휘감은 화염 폭풍이 모든 것을 삼킨다.' }),
      ],
    },
    {
      id: 'jecheon.t3', stage: 3, name: '제천대성 · 3초월', boost: { atk: 1.6, hp: 1.45, mp: 1.35, crit: 8, def: 8, spd: 0.06 },
      desc: '불꽃 왕관과 불꽃 날개가 솟구친다. 모든 스킬이 붉은 화염을 두른다.', color: '#ff8a3c', aura: 'rgba(255,150,60,0.82)', weapon: { kind: 'ruyi', color: '#ff7a2a' },
      skills: [
        sk({ name: '축지법·불꽃 강타', type: 'dashStrike', mult: 5.2, length: 460, width: 132, mp: 22, cd: 1.6, color: '#ff8a3c', desc: '축지법으로 불꽃을 그리며 순간 돌진해 여의봉을 휘두른다.' }),
        sk({ name: '불꽃 근두운 회오리', type: 'fireTornado', mult: 7.2, radius: 320, range: 520, mp: 32, cd: 5, color: '#ff5c2a', desc: '불꽃 근두운이 거대한 회오리가 되어 세상을 태운다.' }),
        sk({ name: '제천 화안 폭발', type: 'fireBurst', mult: 12.0, radius: 390, range: 580, mp: 48, cd: 9, color: '#ff4a2a', desc: '제천대성의 화안이 대지를 갈라 폭발한다.' }),
      ],
    },
    {
      id: 'jecheon.t4', stage: 4, name: '제천대성 · 4초월', boost: { atk: 1.9, hp: 1.6, mp: 1.5, crit: 12, def: 10, spd: 0.08 },
      desc: '제천대성의 궁극 각성. 황금 불꽃 후광과 여섯 날개가 온 하늘을 비춘다.', color: '#fff2a8', aura: 'rgba(255,246,190,0.9)', weapon: { kind: 'ruyi', color: '#fff2a8' },
      skills: [
        sk({ name: '대성·여의봉 천지강타', type: 'ruyiSlam', mult: 9.5, radius: 300, range: 580, mp: 24, cd: 1.4, color: '#fff2a8', knock: 300, delay: 0.22, desc: '하늘 끝까지 뻗은 황금 여의봉이 천지를 갈라 내려찍는다.' }),
        sk({ name: '대성·천신분신난무', type: 'clones', mult: 3.2, hits: 8, radius: 420, range: 640, mp: 36, cd: 4.5, color: '#ffd24a', desc: '여덟 분신이 황금 불꽃과 함께 사방에서 난무한다.' }),
        sk({ name: '대성·화안금정 대폭발', type: 'fireBurst', mult: 18.0, radius: 460, range: 700, mp: 55, cd: 8.5, color: '#fff6d0', desc: '제천대성의 궁극기. 화안금정이 하늘과 땅을 동시에 불태운다.' }),
      ],
    },
  ];
  raw.forEach(function (r, idx) {
    const parent = idx === 0 ? null : raw[idx - 1].id;
    const next = idx < raw.length - 1 ? [raw[idx + 1].id] : [];
    const node = {
      id: r.id, lineId: 'jecheon', stage: r.stage, name: r.name, role: r.role, desc: r.desc,
      color: r.color, aura: r.aura, weapon: r.weapon, base: null,
      skills: r.skills, boost: r.boost, next: next, parent: parent, depth: idx + 1,
      pathNames: raw.slice(0, idx + 1).map(function (x) { return x.name.replace('제천대성 · ', ''); }),
      jechon: idx, special: 'jecheon', advLevel: idx < raw.length - 1 ? levels[idx] : undefined,
      transcend: idx >= 1,
    };
    if (idx === 0) {
      node.base = { atk: 34000, hp: 3400, mp: 50, crit: 30, def: 4, spd: 1.15, critDmg: 2.1 };
      node.pathNames = ['제천대성'];
    }
    JOBS[r.id] = node;
  });
}
buildJecheon();
/* 모든 제천대성 노드가 기본 능력치를 공유하도록 역참조 */
(function () {
  const base = JOBS['jecheon'].base;
  for (const k in JOBS) { const n = JOBS[k]; if (n && n.special === 'jecheon') n.base = base; }
})();



/* =========================================================================
   옥황상제 (천상의 옥제 · Jade Emperor) — 4단 초월 특별 직업 (10517 이승빈)
   일반 전직 트리와 별개로 1초월 → 2초월 → 3초월 → 4초월로 각성한다.
   ========================================================================= */
function buildOkhwang() {
  const levels = CFG.OKHWANG_ADV_LEVELS;
  /* v8: 옥황상제 전용 스킬 — 청옥/백금/천상 뇌전 테마 (다중 천벌 낙뢰 · 거대 옥새 천명 마법진 · 성좌 천상 광선 심판) */
  const raw = [
    {
      id: 'okhwang', stage: 0, name: '옥황상제', role: '천상의 옥제',
      desc: '면류관을 쓴 천상의 옥제. 하늘의 천벌과 거대한 옥새, 별자리 광선으로 삼계를 심판한다.',
      color: '#7ff0ff', aura: 'rgba(120,235,255,0.62)', weapon: { kind: 'jade', color: '#8ff4d0' },
      boost: { atk: 1, hp: 1, mp: 1, crit: 0, def: 0, spd: 0 },
      skills: [
        sk({ name: '천벌 낙뢰', type: 'heavenBolts', mult: 2.8, count: 4, radius: 130, range: 480, mp: 16, cd: 1.6, color: '#8ff4d0', desc: '하늘에서 청옥빛 천벌 벼락이 연이어 내리꽂힌다.' }),
        sk({ name: '천명 마법진', type: 'jadeSeal', mult: 3.6, radius: 230, range: 430, mp: 24, cd: 4.5, color: '#7fe8ff', desc: '발밑에 거대한 천명 마법진이 펼쳐지고 옥새가 솟아 폭발한다.' }),
        sk({ name: '성좌 광선 심판', type: 'starRay', mult: 6.5, count: 3, radius: 150, range: 560, mp: 40, cd: 10, color: '#bff6ff', desc: '성좌가 정렬되며 천상의 광선 세 줄기가 적을 심판한다.' }),
      ],
    },
    {
      id: 'okhwang.t1', stage: 1, name: '옥황상제 · 1초월', boost: { atk: 1.35, hp: 1.3, mp: 1.3, crit: 5, def: 6, spd: 0.04 },
      desc: '면류관의 옥구슬이 빛나고 천상의 구름과 별빛 오라가 깨어난다.', color: '#8ff4d0', aura: 'rgba(150,244,255,0.72)', weapon: { kind: 'jade', color: '#9ff8e0' },
      skills: [
        sk({ name: '초월·구천 뇌전', type: 'heavenBolts', mult: 2.2, count: 6, radius: 140, range: 520, mp: 18, cd: 1.7, color: '#9ff6ff', desc: '구천의 뇌전 여섯 줄기가 적진에 무리로 쏟아진다.' }),
        sk({ name: '초월·옥광 봉인진', type: 'jadeSeal', mult: 5.2, radius: 270, range: 470, mp: 26, cd: 5, color: '#8ff4d0', desc: '옥빛 봉인 마법진이 펼쳐지며 거대 옥새가 천명을 내린다.' }),
        sk({ name: '초월·천뢰 연쇄 심판', type: 'chain', mult: 5.8, targets: 6, range: 480, mp: 42, cd: 10, color: '#7fe8ff', desc: '청옥 번개가 적들을 잇달아 꿰뚫으며 천둥을 내린다.' }),
      ],
    },
    {
      id: 'okhwang.t2', stage: 2, name: '옥황상제 · 2초월', boost: { atk: 1.45, hp: 1.35, mp: 1.3, crit: 6, def: 6, spd: 0.05 },
      desc: '청금 도포와 천의가 하늘로 치솟고 별빛 후광이 두 겹으로 퍼진다.', color: '#ffd95a', aura: 'rgba(255,225,120,0.78)', weapon: { kind: 'jade', color: '#ffe27a' },
      skills: [
        sk({ name: '뇌제의 다중 천벌', type: 'heavenBolts', mult: 2.6, count: 8, radius: 150, range: 540, mp: 18, cd: 1.5, color: '#ffe066', desc: '백금빛 천벌 여덟 줄기가 동시에 하늘을 가른다.' }),
        sk({ name: '황천 옥새 강림', type: 'jadeSeal', mult: 6.4, radius: 300, range: 500, mp: 30, cd: 5.8, color: '#ffe27a', desc: '황천의 거대 옥새가 강림해 대지를 짓누른다.' }),
        sk({ name: '성좌 천광 심판', type: 'starRay', mult: 10.5, count: 5, radius: 165, range: 620, mp: 46, cd: 9.5, color: '#fff0a8', desc: '다섯 별자리에서 쏟아지는 천상 광선이 적을 심판한다.' }),
      ],
    },
    {
      id: 'okhwang.t3', stage: 3, name: '옥황상제 · 3초월', boost: { atk: 1.6, hp: 1.45, mp: 1.35, crit: 8, def: 8, spd: 0.06 },
      desc: '옥홀에 뇌광이 감기고 별빛 날개와 구름 발판이 솟구친다.', color: '#7fe8ff', aura: 'rgba(130,235,255,0.84)', weapon: { kind: 'jade', color: '#7fe8ff' },
      skills: [
        sk({ name: '구천 뇌광 돌진', type: 'dashStrike', mult: 5.2, length: 460, width: 132, mp: 22, cd: 1.6, color: '#7fe8ff', desc: '구천의 번개로 순식간에 돌진하며 옥홀을 휘두른다.' }),
        sk({ name: '뇌명 옥새 폭발', type: 'jadeSeal', mult: 8.2, radius: 340, range: 520, mp: 32, cd: 5, color: '#9ff6ff', desc: '뇌명이 울리는 옥새가 폭발하며 뇌전을 흩뿌린다.' }),
        sk({ name: '천벌 폭풍 낙뢰', type: 'heavenBolts', mult: 3.4, count: 12, radius: 170, range: 600, mp: 48, cd: 9, color: '#ffe066', desc: '천벌의 폭풍이 열두 줄기 낙뢰로 대지를 뒤덮는다.' }),
      ],
    },
    {
      id: 'okhwang.t4', stage: 4, name: '옥황상제 · 4초월', boost: { atk: 1.9, hp: 1.6, mp: 1.5, crit: 12, def: 10, spd: 0.08 },
      desc: '옥황상제의 궁극 각성. 면류관의 옥구슬과 청금 후광이 온 하늘을 비춘다.', color: '#fff2a8', aura: 'rgba(255,246,190,0.92)', weapon: { kind: 'jade', color: '#fff2a8' },
      skills: [
        sk({ name: '태상·구천천벌', type: 'heavenBolts', mult: 3.6, count: 10, radius: 180, range: 660, mp: 24, cd: 1.4, color: '#fff2a8', desc: '태상의 구천천벌 열 줄기가 하늘을 가르고 적을 태운다.' }),
        sk({ name: '태상·천명 옥새 진법', type: 'jadeSeal', mult: 12.0, radius: 420, range: 620, mp: 36, cd: 4.5, color: '#fff6d0', desc: '천명이 새겨진 거대 옥새 진법이 삼계를 짓누르고 폭발한다.' }),
        sk({ name: '태상·성좌 천상광선', type: 'starRay', mult: 18.0, count: 8, radius: 190, range: 720, mp: 55, cd: 8.5, color: '#ffffff', desc: '옥황상제의 궁극기. 여덟 성좌에서 쏟아지는 천상 광선이 세상을 심판한다.' }),
      ],
    },
  ];
  raw.forEach(function (r, idx) {
    const parent = idx === 0 ? null : raw[idx - 1].id;
    const next = idx < raw.length - 1 ? [raw[idx + 1].id] : [];
    const node = {
      id: r.id, lineId: 'okhwang', stage: r.stage, name: r.name, role: r.role, desc: r.desc,
      color: r.color, aura: r.aura, weapon: r.weapon, base: null,
      skills: r.skills, boost: r.boost, next: next, parent: parent, depth: idx + 1,
      pathNames: raw.slice(0, idx + 1).map(function (x) { return x.name.replace('옥황상제 · ', ''); }),
      okhwang: idx, special: 'okhwang', advLevel: idx < raw.length - 1 ? levels[idx] : undefined,
      transcend: idx >= 1,
    };
    if (idx === 0) {
      node.base = { atk: 106000, hp: 1600, mp: 230, crit: 18, def: 28, spd: 1.12, critDmg: 2.0 };
      node.pathNames = ['옥황상제'];
    }
    JOBS[r.id] = node;
  });
}
buildOkhwang();
(function () {
  const base = JOBS['okhwang'].base;
  for (const k in JOBS) { const n = JOBS[k]; if (n && n.special === 'okhwang') n.base = base; }
})();

/* ---------------------------------------------------------------- items */
const ACCESSORIES = [
  { id: 'geumgwanRing', name: '가야 금관 반지', slot: 'ring', slotName: '반지', price: 12000, color: '#ffcf3f', icon: 'ring',
    desc: '가야 금관의 황금빛을 담은 반지. 공격력과 치명타가 크게 오른다.', bonus: { atkPct: 12, crit: 3 } },
  { id: 'suroNecklace', name: '수로왕 옥목걸이', slot: 'necklace', slotName: '목걸이', price: 10000, color: '#4fd68a', icon: 'necklace',
    desc: '수로왕의 옥빛이 감도는 목걸이. 최대 HP와 방어력이 오른다.', bonus: { hpPct: 18, def: 8 } },
  { id: 'buncheongEarring', name: '분청사기 귀걸이', slot: 'earring', slotName: '귀걸이', price: 9000, color: '#7fb7e8', icon: 'earring',
    desc: '분청사기 무늬를 닮은 귀걸이. 치명타 확률과 공격력이 오른다.', bonus: { crit: 7, atkPct: 4 } },
  { id: 'bonghwangCharm', name: '봉황대 수호부적', slot: 'charm', slotName: '부적', price: 8000, color: '#ff7a4a', icon: 'charm',
    desc: '봉황대의 기운이 깃든 부적. 방어력과 최대 HP가 오른다.', bonus: { def: 15, hpPct: 8 } },
  { id: 'gujibongBracelet', name: '구지봉 팔찌', slot: 'bracelet', slotName: '팔찌', price: 11000, color: '#b06bff', icon: 'bracelet',
    desc: '구지봉의 바람을 담은 팔찌. 이동 속도와 공격력이 오른다.', bonus: { spdPct: 10, atkPct: 6 } },
  /* ---- v8 신규 악세사리 12종 ---- */
  { id: 'garakBronzeRing', name: '가락국 청동 반지', slot: 'ring', slotName: '반지', price: 6000, color: '#c9944a', icon: 'ring',
    desc: '고대 가락국의 청동으로 주조한 반지. 공격력과 치명타가 오른다.', bonus: { atkPct: 8, crit: 2 } },
  { id: 'yeonjiLotusRing', name: '연지 연꽃 반지', slot: 'ring', slotName: '반지', price: 8000, color: '#ff8fb3', icon: 'ring',
    desc: '연지공원 연꽃잎을 닮은 분홍 반지. 최대 HP와 방어력이 오른다.', bonus: { hpPct: 11, def: 6 } },
  { id: 'bongriGoldEarring', name: '봉리단길 금빛 귀걸이', slot: 'earring', slotName: '귀걸이', price: 13000, color: '#ffd24a', icon: 'earring',
    desc: '봉리단길 카페 불빛처럼 반짝이는 귀걸이. 치명타와 이동속도가 오른다.', bonus: { crit: 6, spdPct: 4 } },
  { id: 'astroSkyNecklace', name: '김해천문대 별빛 목걸이', slot: 'necklace', slotName: '목걸이', price: 14500, color: '#6f8cff', icon: 'necklace',
    desc: '천문대 돔에서 떨어진 별빛을 담은 목걸이. MP와 공격력이 오른다.', bonus: { mpPct: 22, atkPct: 6 } },
  { id: 'hwajeongCirclet', name: '화정글샘 서클릿', slot: 'earring', slotName: '귀걸이', price: 16500, color: '#5fe0c0', icon: 'earring',
    desc: '화정글샘 도서관의 지혜가 깃든 서클릿. HP와 MP가 크게 오른다.', bonus: { hpPct: 12, mpPct: 18 } },
  { id: 'jangyuTigerCharm', name: '장유 화산 호랑이 부적', slot: 'charm', slotName: '부적', price: 15500, color: '#ff9a3c', icon: 'charm',
    desc: '장유화산 호랑이의 기운을 담은 부적. 공격력과 치명타가 오른다.', bonus: { atkPct: 11, crit: 4 } },
  { id: 'daecheongLuckyCharm', name: '대청계곡 행운 부적', slot: 'charm', slotName: '부적', price: 9500, color: '#7dffb0', icon: 'charm',
    desc: '대청계곡 물소리처럼 상쾌한 행운의 부적. 이동속도와 HP가 오른다.', bonus: { spdPct: 8, hpPct: 7 } },
  { id: 'gayaPotteryBracelet', name: '가야누리 토기 팔찌', slot: 'bracelet', slotName: '팔찌', price: 17500, color: '#d9a45b', icon: 'bracelet',
    desc: '가야 토기 문양을 새긴 팔찌. 방어력과 최대 HP가 크게 오른다.', bonus: { def: 22, hpPct: 10 } },
  { id: 'daeseongRelicCharm', name: '대성동 고분 발굴 부적', slot: 'charm', slotName: '부적', price: 19000, color: '#c0a060', icon: 'charm',
    desc: '대성동 고분 출토 유물의 힘이 담긴 부적. 공격력과 최대 HP가 오른다.', bonus: { atkPct: 9, hpPct: 12, def: 8 } },
  { id: 'nakdongRiverBracelet', name: '낙동강 강바람 팔찌', slot: 'bracelet', slotName: '팔찌', price: 12500, color: '#4bc8ff', icon: 'bracelet',
    desc: '낙동강 너머로 부는 강바람을 담은 팔찌. 이동속도와 치명타가 오른다.', bonus: { spdPct: 12, crit: 3 } },
  { id: 'gusanFlowerNecklace', name: '구산동 들꽃 목걸이', slot: 'necklace', slotName: '목걸이', price: 7000, color: '#ffd0e0', icon: 'necklace',
    desc: '구산동 들판의 야생화를 엮은 목걸이. HP와 공격력이 오른다.', bonus: { hpPct: 8, atkPct: 5 } },
  { id: 'bunsanseongNecklace', name: '분산성 수호 목걸이', slot: 'necklace', slotName: '목걸이', price: 20000, color: '#9aa8ff', icon: 'necklace',
    desc: '분산성 산성에서 빛난 수호의 목걸이. 방어력과 치명타 피해가 오른다.', bonus: { def: 20, crit: 7, atkPct: 7 } },
  { id: 'gayaOathBracelet', name: '가야의 맹세 팔찌', slot: 'bracelet', slotName: '팔찌', price: 23000, color: '#ff3b5c', icon: 'bracelet',
    desc: '가야의 맹세가 새겨진 붉은 팔찌. 공격력과 치명타가 크게 오른다.', bonus: { atkPct: 14, crit: 6 } },
{
  id: 'caracalAcc', name: '카라칼(플로파) 액세서리', slot: 'special', slotName: '특별', price: 0, color: '#d98a3c', icon: 'caracal', img: 'assets/caracal-acc.png', hidden: true,
  desc: '욕조에서 기어 나온 카라칼(플로파). 장착하면 작은 카라칼 친구들이 캐릭터 주위를 맴돈다!',
  bonus: { dmgPct: 1000, defPct: 1000, mpPct: 1000 } },
{
  id: 'dogeAcc', name: '도지(시바견) 악세사리', slot: 'special', slotName: '특별', price: 0, color: '#e8a33c', icon: 'doge', img: 'assets/doge-acc.png', hidden: true,
  desc: '소파에서 기어 나온 도지(시바견). 장착하면 신성한 빛의 아우라가 캐릭터를 감싸고 작은 도지 친구들이 주위를 맴돈다!',
  bonus: { dmgPct: 127, defPct: 127, mpPct: 127, hpPct: 127 } },
];
const ACC_BY_ID = {};
ACCESSORIES.forEach(function (a) { ACC_BY_ID[a.id] = a; });
const ACC_SLOTS = ['ring', 'necklace', 'earring', 'charm', 'bracelet', 'special'];

const POTIONS = [
  { id: 'hp1', name: '초롱 HP 물약', kind: 'hp', healPct: 0.35, price: 300, color: '#ff5c6c', desc: '최대 HP의 35%를 회복한다.' },
  { id: 'hp2', name: '가야 회복약', kind: 'hp', healPct: 0.70, price: 900, color: '#ff2f4f', desc: '최대 HP의 70%를 회복한다.' },
  { id: 'mp1', name: '맑은 MP 물약', kind: 'mp', healPct: 0.50, price: 350, color: '#3f9bff', desc: '최대 MP의 50%를 회복한다.' },
  { id: 'spd1', name: '질풍 물약', kind: 'buff', buff: 'speed', value: 0.28, duration: 30, price: 800, color: '#46d5ff', desc: '30초 동안 이동·공격 속도가 28% 빨라진다.' },
  { id: 'atk1', name: '힘의 물약', kind: 'buff', buff: 'atk', value: 0.22, duration: 30, price: 1200, color: '#ff9a3d', desc: '30초 동안 공격력이 22% 오른다.' },
];
const POTION_BY_ID = {};
POTIONS.forEach(function (p) { POTION_BY_ID[p.id] = p; });

/* ----------------------------------------------------------------- pets */
const PET_TIERS = {
  rare: { id: 'rare', name: '희귀', color: '#3fa9f5', glow: 'rgba(63,169,245,0.55)', rank: 1 },
  epic: { id: 'epic', name: '에픽', color: '#a259ff', glow: 'rgba(162,89,255,0.6)', rank: 2 },
  legend: { id: 'legend', name: '전설', color: '#ffab1a', glow: 'rgba(255,171,26,0.65)', rank: 3 },
  myth: { id: 'myth', name: '역사', color: '#ff3b5c', glow: 'rgba(255,59,92,0.7)', rank: 4 },
};

const PETS = [
  /* ---- 희귀 (5) ---- */
  { id: 'tiger', name: '호랑이', tier: 'rare', kind: 'beast', body: '#ff9a3c', belly: '#fff0d6', accent: '#3a2414', eye: '#ffd94a', scale: 0.86, striped: true, bonus: { atkPct: 10, hpPct: 6, crit: 1, def: 0, spdPct: 2 }, desc: '줄무늬가 멋진 호시우미 호랑이.' },
  { id: 'lion', name: '사자', tier: 'rare', kind: 'beast', body: '#f6c343', belly: '#fff1c4', accent: '#b8641a', eye: '#3a2414', scale: 0.9, mane: true, bonus: { atkPct: 9, hpPct: 8, crit: 0, def: 4, spdPct: 0 }, desc: '갈기가 햇살 같은 사자.' },
  { id: 'panther', name: '흑표범', tier: 'rare', kind: 'beast', body: '#3b3550', belly: '#5a5275', accent: '#151221', eye: '#ff4fd8', scale: 0.88, striped: true, bonus: { atkPct: 11, hpPct: 2, crit: 2, def: 0, spdPct: 4 }, desc: '그림자처럼 빠른 흑표범.' },
  { id: 'wolf', name: '회색늑대', tier: 'rare', kind: 'beast', body: '#9aa3ad', belly: '#e8edf2', accent: '#59616b', eye: '#ffe14a', scale: 0.86, bonus: { atkPct: 8, hpPct: 4, crit: 2, def: 0, spdPct: 5 }, desc: '달빛 아래 달리는 회색 늑대.' },
  { id: 'bear', name: '반달가슴곰', tier: 'rare', kind: 'beast', body: '#2e2a2e', belly: '#463f46', accent: '#ffd24a', eye: '#fff', scale: 0.95, crescent: true, bonus: { atkPct: 8, hpPct: 12, crit: 0, def: 6, spdPct: 0 }, desc: '가슴에 반달 무늬가 있는 듬직한 곰.' },
  /* ---- 에픽 (5) ---- */
  { id: 'trex', name: '티라노사우르스', tier: 'epic', kind: 'dino', body: '#6b8f3f', belly: '#d8e8a8', accent: '#2f4419', eye: '#ffd24a', scale: 1.08, teethed: true, bonus: { atkPct: 22, hpPct: 10, crit: 4, def: 0, spdPct: 0 }, desc: '포효하면 대지가 울리는 티라노사우르스.' },
  { id: 'trike', name: '트리케라톱스', tier: 'epic', kind: 'dino', body: '#d98c4a', belly: '#ffe0b8', accent: '#8f4b1a', eye: '#fff', scale: 1.04, frill: true, horns: true, bonus: { atkPct: 18, hpPct: 14, crit: 0, def: 10, spdPct: 0 }, desc: '세 개의 뿔과 커다란 프릴을 지닌 트리케라톱스.' },
  { id: 'raptor', name: '벨로시랩터', tier: 'epic', kind: 'dino', body: '#4fb7a8', belly: '#d6fff5', accent: '#1b5c52', eye: '#ffe14a', scale: 0.92, feather: true, bonus: { atkPct: 20, hpPct: 4, crit: 6, def: 0, spdPct: 6 }, desc: '깃털 달린 발로 번개처럼 달리는 벨로시랩터.' },
  { id: 'spino', name: '스피노사우르스', tier: 'epic', kind: 'dino', body: '#3c7fc0', belly: '#cfe6ff', accent: '#ff9a3c', eye: '#fff', scale: 1.1, sail: true, bonus: { atkPct: 21, hpPct: 12, crit: 2, def: 6, spdPct: 0 }, desc: '주황빛 돛을 펼친 스피노사우르스.' },
  { id: 'ankylo', name: '안킬로사우르스', tier: 'epic', kind: 'dino', body: '#8a7a5c', belly: '#e6d8b8', accent: '#4a3d28', eye: '#ffd24a', scale: 1.0, club: true, bonus: { atkPct: 16, hpPct: 16, crit: 0, def: 14, spdPct: 0 }, desc: '단단한 갑옷과 꼬리 곤봉을 가진 안킬로사우르스.' },
  /* ---- 전설 (5) ---- */
  { id: 'mosa', name: '모사사우르스', tier: 'legend', kind: 'reptile', body: '#2a6f9e', belly: '#9fe0ff', accent: '#7dffc8', eye: '#ffe14a', scale: 1.14, fin: true, bonus: { atkPct: 38, hpPct: 16, crit: 6, def: 0, spdPct: 4 }, desc: '고대 바다를 지배한 모사사우르스.' },
  { id: 'giganoto', name: '기가노토사우르스', tier: 'legend', kind: 'dino', body: '#a83a3a', belly: '#ffd0c0', accent: '#3a1010', eye: '#ffe14a', scale: 1.2, teethed: true, crest: true, bonus: { atkPct: 44, hpPct: 14, crit: 8, def: 0, spdPct: 0 }, desc: '거대한 턱으로 모든 것을 베어 무는 기가노토사우르스.' },
  { id: 'quetzal', name: '케찰코아틀루스', tier: 'legend', kind: 'flyer', body: '#2fb88a', belly: '#fff6c8', accent: '#ff5c5c', eye: '#ffd24a', scale: 1.12, wings: true, bonus: { atkPct: 36, hpPct: 8, crit: 10, def: 0, spdPct: 12 }, desc: '하늘을 가르는 깃털 달린 뱀, 케찰코아틀루스.' },
  { id: 'brachio', name: '브라키오사우르스', tier: 'legend', kind: 'dino', body: '#7a9ec9', belly: '#e6f0ff', accent: '#3f5f88', eye: '#fff', scale: 1.16, longNeck: true, bonus: { atkPct: 34, hpPct: 22, crit: 4, def: 12, spdPct: 0 }, desc: '구름을 목으로 만질 듯 거대한 브라키오사우르스.' },
  { id: 'megalodon', name: '메갈로돈', tier: 'legend', kind: 'shark', body: '#556b8a', belly: '#e8f0fa', accent: '#2a3550', eye: '#ff3b5c', scale: 1.14, fin: true, bonus: { atkPct: 42, hpPct: 10, crit: 9, def: 0, spdPct: 6 }, desc: '바다의 공포, 거대 상어 메갈로돈.' },
  /* ---- 역사 (4): 사신수 — 청룡 · 주작 · 현무 · 백호 ---- */
  { id: 'azure', name: '청룡', tier: 'myth', kind: 'mythic', body: '#2f9bff', belly: '#c8f0ff', accent: '#ffffff', eye: '#ffe14a', scale: 1.2, horn: 'antler', whiskers: true, mane: true, bonus: { atkPct: 74, hpPct: 22, crit: 12, def: 10, spdPct: 10 }, desc: '동쪽 하늘을 수호하는 푸른 용, 청룡.' },
  { id: 'jujak', name: '주작', tier: 'myth', kind: 'phoenix', body: '#ff5a3c', belly: '#ffe14a', accent: '#ffd24a', eye: '#fff', scale: 1.14, wings: true, crest: true, bonus: { atkPct: 70, hpPct: 18, crit: 15, def: 6, spdPct: 12 }, desc: '남쪽 하늘을 불꽃으로 물들이는 주작.' },
  { id: 'xuanwu', name: '현무', tier: 'myth', kind: 'xuanwu', body: '#24466a', belly: '#9fe8d8', accent: '#5cf0c0', eye: '#ffd24a', scale: 1.16, bonus: { atkPct: 66, hpPct: 36, crit: 8, def: 28, spdPct: 4 }, desc: '북쪽 하늘을 수호하는 거북과 뱀의 신수, 현무.' },
  { id: 'baekho', name: '백호', tier: 'myth', kind: 'mythic', body: '#f4f6ff', belly: '#ffffff', accent: '#3a4a7a', eye: '#ffd24a', scale: 1.16, striped: true, bonus: { atkPct: 80, hpPct: 22, crit: 14, def: 10, spdPct: 10 }, desc: '서쪽 하늘을 수호하는 흰 호랑이, 백호.' },
];
const PET_BY_ID = {};
PETS.forEach(function (p) { PET_BY_ID[p.id] = p; });
const PETS_BY_TIER = { rare: [], epic: [], legend: [], myth: [] };
PETS.forEach(function (p) { PETS_BY_TIER[p.tier].push(p.id); });

const EGGS = [
  { id: 'egg10', name: '10,000원 알', price: 10000, color: '#8fd0ff', ring: '#3fa9f5', odds: { rare: 50, epic: 30, legend: 15, myth: 5 }, desc: '가볍게 도전하는 기본 알. 희귀가 잘 나온다.' },
  { id: 'egg50', name: '50,000원 알', price: 50000, color: '#c9a2ff', ring: '#a259ff', odds: { rare: 40, epic: 30, legend: 20, myth: 10 }, desc: '균형 잡힌 중급 알. 전설과 역사 확률이 오른다.' },
  { id: 'egg100', name: '100,000원 알', price: 100000, color: '#ffd36b', ring: '#ffab1a', odds: { rare: 10, epic: 20, legend: 30, myth: 40 }, desc: '역사 등급 확률 40%! 최고급 알.' },
];
const EGG_BY_ID = {};
EGGS.forEach(function (e) { EGG_BY_ID[e.id] = e; });

function isSpecialAccount(acc) { return !!acc && (String(acc.studentId || '') === '10327' || String(acc.studentId || '') === '10517'); }
function rollPetFromEgg(eggId, rnd, allowMyth) {
  const egg = EGG_BY_ID[eggId];
  rnd = rnd || Math.random;
  const includeMyth = allowMyth !== false;
  const odds = eggOddsFor(egg, includeMyth);
  const tiers = includeMyth ? ['rare', 'epic', 'legend', 'myth'] : ['rare', 'epic', 'legend'];
  let r = rnd() * 100, acc = 0, tier = 'rare';
  for (const t of tiers) {
    acc += odds[t];
    if (r < acc) { tier = t; break; }
  }
  const pool = PETS_BY_TIER[tier];
  const id = pool[Math.floor(rnd() * pool.length) % pool.length];
  return { pet: PET_BY_ID[id], tier: tier };
}
/* v5: 특별(사신수) 등급은 특별 계정(10327·10517)에만 노출된다. 일반 계정은 역사 확률을 전설로 합산. */
function eggOddsFor(egg, includeMyth) {
  const o = egg.odds;
  if (includeMyth) return { rare: o.rare, epic: o.epic, legend: o.legend, myth: o.myth };
  return { rare: o.rare, epic: o.epic, legend: o.legend + (o.myth || 0) };
}
function visiblePetsFor(acc) { return isSpecialAccount(acc) ? PETS : PETS.filter(function (p) { return p.tier !== 'myth'; }); }

/* ------------------------------------------------------------- monsters */
const MONSTERS = {
  mole: { id: 'mole', name: '안개 두더지', tier: 'normal', kind: 'mole', body: '#8b6b4a', accent: '#ffb3c1', eye: '#2a1a10', scale: 1.0, hpMult: 1.0, atkMult: 1.0, spd: 88, radius: 30, expMult: 1, goldMult: 1.0, range: 58, atkCd: 1.5, windup: 0.55 },
  boar: { id: 'boar', name: '들풀 멧돼지', tier: 'normal', kind: 'boar', body: '#6e5038', accent: '#fff0d6', eye: '#ff3b3b', scale: 1.08, hpMult: 1.15, atkMult: 1.12, spd: 112, radius: 34, expMult: 1, goldMult: 1.1, range: 62, atkCd: 1.7, windup: 0.6 },
  toad: { id: 'toad', name: '논두렁 두꺼비', tier: 'normal', kind: 'toad', body: '#6fbf4a', accent: '#fff3a0', eye: '#1f3a12', scale: 0.98, hpMult: 1.1, atkMult: 0.95, spd: 78, radius: 32, expMult: 1, goldMult: 0.95, range: 70, atkCd: 1.8, windup: 0.6, hops: true },
  cat: { id: 'cat', name: '길고양이 도둑', tier: 'normal', kind: 'cat', body: '#f0a44a', accent: '#3a2414', eye: '#2ecc71', scale: 0.9, hpMult: 0.9, atkMult: 1.05, spd: 128, radius: 26, expMult: 1, goldMult: 1.15, range: 52, atkCd: 1.25, windup: 0.45 },
  statue: { id: 'statue', name: '봉황 수호 석상', tier: 'elite', kind: 'statue', body: '#9aa1ad', accent: '#ffb347', eye: '#ff5c3c', scale: 1.3, hpMult: 1.0, atkMult: 1.0, spd: 86, radius: 44, expMult: 9, goldMult: 9, range: 84, atkCd: 1.9, windup: 0.75 },
  reed: { id: 'reed', name: '갈대 괴물', tier: 'elite', kind: 'reed', body: '#8fb04a', accent: '#ffe0a0', eye: '#2a3a12', scale: 1.25, hpMult: 0.95, atkMult: 0.95, spd: 96, radius: 40, expMult: 9, goldMult: 8.5, range: 88, atkCd: 1.7, windup: 0.7, ranged: true },
  bull: { id: 'bull', name: '황소귀신', tier: 'elite', kind: 'bull', body: '#c94a3c', accent: '#fff0d6', eye: '#ffe14a', scale: 1.32, hpMult: 1.08, atkMult: 1.1, spd: 100, radius: 46, expMult: 9.5, goldMult: 9.5, range: 86, atkCd: 1.8, windup: 0.7 },
  /* bosses (per server) */
  suroKing: { id: 'suroKing', name: '김수로왕', tier: 'boss', kind: 'suroKing', body: '#343a66', accent: '#7df2d0', eye: '#7df2d0', scale: 2.1, hpMult: 1.8, atkMult: 1.5, spd: 88, radius: 76, expMult: 58, goldMult: 68, range: 120, atkCd: 1.9, windup: 0.8, bossAI: 'suro' },
  fogLord: { id: 'fogLord', name: '안개의 군주', tier: 'boss', kind: 'wraith', body: '#5a4b8a', accent: '#c8b8ff', eye: '#ff5cff', scale: 1.85, hpMult: 1.55, atkMult: 1.35, spd: 90, radius: 64, expMult: 44, goldMult: 42, range: 110, atkCd: 1.9, windup: 0.8, bossAI: 'generic' },
  smithGhost: { id: 'smithGhost', name: '대장장이 망령', tier: 'boss', kind: 'smith', body: '#4a5568', accent: '#ff8a3c', eye: '#ffd24a', scale: 1.9, hpMult: 1.6, atkMult: 1.35, spd: 84, radius: 68, expMult: 44, goldMult: 46, range: 112, atkCd: 1.95, windup: 0.85, bossAI: 'generic' },
  /* 최종 보스 — 김해구산중학교 극악(Extreme/Hell) */
  gosanLord: { id: 'gosanLord', name: '구산중 원혼왕', tier: 'boss', kind: 'gosanLord', body: '#2a1830', accent: '#ff3b5c', eye: '#ff4a4a', scale: 2.25, hpMult: 2.7, atkMult: 1.9, spd: 100, radius: 82, expMult: 95, goldMult: 110, range: 130, atkCd: 1.65, windup: 0.75, bossAI: 'gosan', finalBoss: true },
};
const NORMAL_ROSTER = ['mole', 'boar', 'toad', 'cat'];
const ELITE_ROSTER = ['statue', 'reed', 'bull'];

function monsterMaxHp(def, level) {
  const tierMul = def.tier === 'boss' ? 40 : def.tier === 'elite' ? 5 : 1;
  const base = 650000 * def.hpMult * levelFactor(level) * tierMul;
  return Math.round(base);
}
function monsterAtk(def, level) {
  return 132 * def.atkMult * levelFactor(level);
}
function monsterExp(def, level) {
  // v8: 잡몹 1마리 ≈ 9% 레벨 (약 11마리당 1레벨), 엘리트·보스는 배수만큼 크게
  return Math.max(1, Math.round(expNeed(level) * 0.09 * def.expMult));
}
function monsterGold(def, level) {
  return Math.round(560 * def.goldMult * levelFactor(level));
}

/* --------------------------------------------------------------- servers */
const FINAL_THEME = { name: '김해구산중학교', ground: '#c7ae86', groundAlt: '#bca27b', path: '#d8c8a6', border: '#5a4a3a', dark: true };
const PVP_THEME = { name: '온라인 아레나', ground: '#6f6a86', groundAlt: '#64607c', path: '#8f8ab0', border: '#3a3556', dark: true };

const SERVERS = [
  {
    id: 1, name: '구산동', title: '1서버', tag: '한적한 시골 들판', color: '#5bbf6a', accent: '#3f9e57',
    desc: '논과 들판이 펼쳐진 포근한 시골 채널. 몬스터가 한가로워 초보 모험가에게 딱 좋다.',
    buffs: { exp: 0.05, gold: 0.05, density: 1.0 }, buffText: 'EXP +5% · GOLD +5% · 몬스터 밀도 ×1.0', flavor: 'leaf', boss: 'suroKing',
    zones: {
      safe: { name: '김해 수련광장', subtitle: '안전지대', ground: '#84b85e', groundAlt: '#7cae57', path: '#d9c38f', border: '#8a5a32' },
      normal: { name: '구산동 들판', ground: '#8fc262', groundAlt: '#86b95a', path: '#dcc793', border: '#7d5a38' },
      elite: { name: '구산 골짜기', ground: '#b9b25f', groundAlt: '#aea653', path: '#d9b77a', border: '#7a5a34' },
      boss: { name: '수로왕릉 제단', ground: '#8f8a7a', groundAlt: '#827d6e', path: '#c9b48a', border: '#4f4a3e' },
      final: FINAL_THEME, pvp: PVP_THEME,
    },
  },
  {
    id: 2, name: '삼계동', title: '2서버', tag: '활기찬 신도시 채널', color: '#ff8fb3', accent: '#e05a8a',
    desc: '공원 언덕에 벚꽃잎이 날리는 인기 채널. 몬스터가 많아 경험치를 빨리 모으기 좋다.',
    buffs: { exp: 0.10, gold: 0.0, density: 1.3 }, buffText: 'EXP +10% · 몬스터 밀도 ×1.3', flavor: 'petal', boss: 'fogLord',
    zones: {
      safe: { name: '김해 수련광장', subtitle: '안전지대', ground: '#86bd62', groundAlt: '#7eb45a', path: '#e2c9a6', border: '#8a5a32' },
      normal: { name: '삼계동 공원 언덕', ground: '#93c95f', groundAlt: '#89bf58', path: '#e9d3b0', border: '#7d5a38' },
      elite: { name: '노을 벚꽃길', ground: '#d99a86', groundAlt: '#cf8f7c', path: '#f0d0b0', border: '#7a4a3a' },
      boss: { name: '안개의 제단', ground: '#6f79aa', groundAlt: '#666fa0', path: '#aab0d8', border: '#454a74' },
      final: FINAL_THEME, pvp: PVP_THEME,
    },
  },
  {
    id: 3, name: '내외동', title: '3서버', tag: '전통시장 활기 채널', color: '#ffb347', accent: '#e08a1e',
    desc: '등불이 환한 전통시장 채널. 골드 수익이 15% 높아 장비와 펫을 모으기 좋다.',
    buffs: { exp: 0.0, gold: 0.15, density: 1.1 }, buffText: 'GOLD +15% · 몬스터 밀도 ×1.1', flavor: 'lantern', boss: 'smithGhost',
    zones: {
      safe: { name: '김해 수련광장', subtitle: '안전지대', ground: '#8ab85e', groundAlt: '#81ae56', path: '#e0c28a', border: '#8a5a32' },
      normal: { name: '내외동 시장 길', ground: '#9bc166', groundAlt: '#91b75c', path: '#e6c58f', border: '#7d5a38' },
      elite: { name: '등불 골목', ground: '#b08a5c', groundAlt: '#a57f53', path: '#dbb682', border: '#6a4526' },
      boss: { name: '대장간 제단', ground: '#8a7a6e', groundAlt: '#7f7065', path: '#bfa78f', border: '#4f3a2e' },
      final: FINAL_THEME, pvp: PVP_THEME,
    },
  },
];
const SERVER_BY_ID = {};
SERVERS.forEach(function (s) { SERVER_BY_ID[s.id] = s; });

/* v5: 가짜 접속자 수 완전 제거. CFG.FIREBASE_URL이 있으면 실시간 presence 동기화, 없으면 로컬 플레이로 정직하게 표시. */
function onlineConnected() { return !!(CFG.FIREBASE_URL && String(CFG.FIREBASE_URL).trim()); }
function onlineStatusText(count) {
  if (!onlineConnected()) return '실시간 접속자: DB 미연결 (로컬 플레이)';
  return '실시간 접속자: ' + fmtNum(Number(count) || 0) + '명 · 실시간 플레이어 동기화 중';
}

/* v6: Firebase Realtime Database REST 헬퍼 (data.js → accounts.js → game.js 공용) */
function fbBase() { return String(CFG.FIREBASE_URL || '').replace(/\/+$/, ''); }
function fbUrl(path) { return fbBase() + path; }
function fbGet(path) {
  if (!onlineConnected()) return Promise.resolve(null);
  try { return fetch(fbUrl(path), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  catch (e) { return Promise.resolve(null); }
}
function fbPut(path, body, opts) {
  if (!onlineConnected()) return Promise.resolve(null);
  try {
    const o = Object.assign({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, opts || {});
    return fetch(fbUrl(path), o).catch(function () { return null; });
  } catch (e) { return Promise.resolve(null); }
}
function fbDelete(path, opts) {
  if (!onlineConnected()) return Promise.resolve(null);
  try {
    const o = Object.assign({ method: 'DELETE' }, opts || {});
    return fetch(fbUrl(path), o).catch(function () { return null; });
  } catch (e) { return Promise.resolve(null); }
}

/* ---------------------------------------------------------------- quests */
const QUESTS = [
  { id: 'q1', title: '허수아비 적응 훈련', type: 'dummy', goal: 2000000, desc: '수련광장의 허수아비에게 누적 2,000,000 데미지를 입혀라!', reward: { gold: 5000, expLevels: 1.2 }, rewardText: '5,000 G · EXP 1.2레벨분' },
  { id: 'q2', title: '들판의 두더지 소탕', type: 'killNormal', goal: 12, desc: '사냥터에서 일반 몬스터를 12마리 처치하라.', reward: { gold: 12000, expLevels: 1.5, items: { hp1: 3 } }, rewardText: '12,000 G · EXP 1.5레벨분 · 초롱 HP 물약 ×3' },
  { id: 'q3', title: '엘리트 토벌 대작전', type: 'killElite', goal: 3, desc: '엘리트 사냥터에서 엘리트 몬스터 3마리를 처치하라.', reward: { gold: 25000, expLevels: 1.5, items: { spd1: 2 } }, rewardText: '25,000 G · EXP 1.5레벨분 · 질풍 물약 ×2' },
  { id: 'q4', title: '수로왕릉의 김수로왕 격파', type: 'killBoss', goal: 1, desc: 'Lv.30 이상이 되어 수로왕릉 제단에서 해골 영혼 군주 김수로왕을 격파하라.', reward: { gold: 80000, expLevels: 2.0, eggs: { egg10: 1 } }, rewardText: '80,000 G · EXP 2레벨분 · 10,000원 알 ×1' },
  { id: 'q5', title: '[최종] 김해구산중학교 최종 결전', type: 'killFinalBoss', goal: 1, desc: 'Lv.80 이상이 되어 최종 결전지 김해구산중학교에서 극악 보스 구산중 원혼왕을 격파하라!', reward: { gold: 500000, expLevels: 3.0, eggs: { egg100: 2 } }, rewardText: '500,000 G · EXP 3레벨분 · 100,000원 알 ×2' },
  { id: 'qr1', title: '[반복] 들판 순찰', type: 'killNormal', goal: 20, repeat: true, desc: '일반 몬스터를 20마리 처치하라.', reward: { gold: 30000, expLevels: 1.5, items: { hp2: 2 } }, rewardText: '30,000 G · EXP 1.5레벨분 · 가야 회복약 ×2' },
  { id: 'qr2', title: '[반복] 엘리트 사냥', type: 'killElite', goal: 4, repeat: true, desc: '엘리트 몬스터를 4마리 처치하라.', reward: { gold: 55000, expLevels: 1.6, items: { atk1: 2 } }, rewardText: '55,000 G · EXP 1.6레벨분 · 힘의 물약 ×2' },
];
const QUEST_BY_ID = {};
QUESTS.forEach(function (q) { QUEST_BY_ID[q.id] = q; });
const QUEST_ORDER = ['q1', 'q2', 'q3', 'q4', 'q5', 'qr1', 'qr2'];

/* ======================================================================== v8.5
   업적 & 몬스터 도감 데이터
   · 도감: CODEX_ORDER의 모든 몬스터/보스를 처치하면 발견 · 처치 수 누적
   · 업적: 조건 달성 시 업적·도감 창에서 골드/SP 보상 수령 (계정 save.ach.claimed)
   ======================================================================== */
const CODEX_SECTIONS = [
  { tier: 'normal', title: '일반 몬스터', icon: '🌱', ids: ['mole', 'boar', 'toad', 'cat'] },
  { tier: 'elite', title: '엘리트 몬스터', icon: '💥', ids: ['statue', 'reed', 'bull'] },
  { tier: 'boss', title: '보스', icon: '👑', ids: ['suroKing', 'fogLord', 'smithGhost', 'gosanLord'] },
];
const CODEX_ORDER = CODEX_SECTIONS.reduce(function (out, sec) { return out.concat(sec.ids); }, []);
const CODEX_INFO = {
  mole: { name: '안개 두더지', icon: '⛏️', desc: '안개 낀 들판을 파헤치는 광부 두더지. 헬멧 램프가 반짝인다.' },
  boar: { name: '들풀 멧돼지', icon: '🐗', desc: '등털 갈기를 세우고 콧김을 내뿜는 들판의 불도저.' },
  toad: { name: '논두렁 두꺼비', icon: '🐸', desc: '연잎 위에 앉아 논두렁을 지키는 묵직한 두꺼비.' },
  cat: { name: '길고양이 도둑', icon: '🐱', desc: '목에 방울을 달고 골드를 노리는 날랜 도둑고양이.' },
  statue: { name: '봉황 수호 석상', icon: '🗿', desc: '봉황대의 기운으로 움직이는 돌 수호자.' },
  reed: { name: '갈대 괴물', icon: '🌾', desc: '갈대밭의 원한이 뒤엉켜 태어난 원거리 괴물.' },
  bull: { name: '황소귀신', icon: '🐂', desc: '붉은 뿔을 번쩍이며 돌진하는 골짜기의 주인.' },
  suroKing: { name: '김수로왕', icon: '🏆', desc: '수로왕릉 제단을 지키는 가야의 해골 영혼 군주.' },
  fogLord: { name: '안개의 군주', icon: '🌫️', desc: '삼계동 공원 안개의 제단을 다스리는 망령.' },
  smithGhost: { name: '대장장이 망령', icon: '🔨', desc: '내외동 대장간의 불꽃을 품은 채 떠도는 망령.' },
  gosanLord: { name: '구산중 원혼왕', icon: '🏫', desc: '김해구산중학교 최종 결전지의 극악 보스. 교정을 붉은 안개로 덮는다.' },
};
/* metric: kills · elites · level · pets · accessories · pvpWins · discovered · suroKing · gosanLord */
const ACHIEVEMENTS = [
  { id: 'firstHunt', icon: '🗡️', name: '첫 사냥', desc: '몬스터를 1마리 처치하라', metric: 'kills', goal: 1, reward: { gold: 5000, sp: 1 } },
  { id: 'hunter50', icon: '🏹', name: '들판의 사냥꾼', desc: '몬스터를 50마리 처치하라', metric: 'kills', goal: 50, reward: { gold: 20000, sp: 2 } },
  { id: 'hunter300', icon: '🛡️', name: '김해의 수호자', desc: '몬스터를 300마리 처치하라', metric: 'kills', goal: 300, reward: { gold: 100000, sp: 5 } },
  { id: 'lv10', icon: '⭐', name: 'Lv.10 달성', desc: 'Lv.10에 도달하라', metric: 'level', goal: 10, reward: { gold: 10000, sp: 1 } },
  { id: 'lv30', icon: '🔥', name: 'Lv.30 달성', desc: 'Lv.30에 도달하라', metric: 'level', goal: 30, reward: { gold: 30000, sp: 2 } },
  { id: 'lv80', icon: '👑', name: 'Lv.80 달성', desc: 'Lv.80에 도달하라', metric: 'level', goal: 80, reward: { gold: 100000, sp: 4 } },
  { id: 'lv300', icon: '🌟', name: 'Lv.300 만렙', desc: '최고 레벨 Lv.300을 달성하라', metric: 'level', goal: 300, reward: { gold: 500000, sp: 10 } },
  { id: 'elite3', icon: '💥', name: '엘리트 토벌대', desc: '엘리트 몬스터를 3마리 처치하라', metric: 'elites', goal: 3, reward: { gold: 25000, sp: 2 } },
  { id: 'suroKing', icon: '🏆', name: '김수로왕 격파', desc: '수로왕릉 제단의 김수로왕을 격파하라', metric: 'suroKing', goal: 1, reward: { gold: 80000, sp: 3 } },
  { id: 'gosanLord', icon: '🏫', name: '구산중 원혼왕 격파', desc: '김해구산중학교의 최종 보스 원혼왕을 격파하라', metric: 'gosanLord', goal: 1, reward: { gold: 300000, sp: 8 } },
  { id: 'firstPet', icon: '🐾', name: '첫 펫 인연', desc: '펫을 1종 보유하라 (첫 부화)', metric: 'pets', goal: 1, reward: { gold: 10000, sp: 1 } },
  { id: 'pet4', icon: '✨', name: '펫 컬렉터', desc: '서로 다른 펫을 4종 보유하라', metric: 'pets', goal: 4, reward: { gold: 60000, sp: 3 } },
  { id: 'acc3', icon: '💍', name: '악세사리 수집가', desc: '악세사리를 3종 보유하라', metric: 'accessories', goal: 3, reward: { gold: 40000, sp: 2 } },
  { id: 'pvp1', icon: '⚔️', name: '첫 PVP 승리', desc: 'PVP 아레나에서 1승을 거두라', metric: 'pvpWins', goal: 1, reward: { gold: 30000, sp: 2 } },
  { id: 'pvp5', icon: '🏅', name: '아레나의 강자', desc: 'PVP 아레나에서 5승을 거두라', metric: 'pvpWins', goal: 5, reward: { gold: 120000, sp: 5 } },
  { id: 'codex10', icon: '📖', name: '도감 달인', desc: '몬스터 도감을 10종 발견하라', metric: 'discovered', goal: 10, reward: { gold: 150000, sp: 5 } },
  { id: 'codexAll', icon: '👑', name: '김해 도감 완성', desc: '몬스터 도감 11종을 모두 발견하라', metric: 'discovered', goal: 11, reward: { gold: 400000, sp: 10 } },
];
const ACH_BY_ID = {};
ACHIEVEMENTS.forEach(function (a) { ACH_BY_ID[a.id] = a; });

/* ----------------------------------------------------------------- zones */
const WORLD_W = CFG.WORLD_W, WORLD_H = CFG.WORLD_H;
const ARENA = { x: WORLD_W / 2, y: WORLD_H / 2 };

function pushDecor(obstacles, rnd, count, avoid) {
  // helper not used externally
}

function buildSafeZone(server) {
  const z = server.zones.safe;
  const rnd = seededRand(1000 + server.id);
  const obstacles = [];
  const trees = [
    [330, 330, 1.35], [760, 240, 1.05], [1260, 260, 1.15], [1740, 250, 1.0], [2660, 250, 1.05], [3140, 260, 1.15], [3640, 240, 1.05], [4070, 330, 1.35],
    [270, 780, 1.1], [280, 1250, 1.0], [300, 1850, 1.05], [280, 2320, 1.15], [330, 2820, 1.3], [770, 2930, 1.05],
    [4130, 780, 1.1], [4120, 1250, 1.0], [4100, 1850, 1.05], [4120, 2320, 1.15], [4070, 2820, 1.3], [3630, 2930, 1.05],
    [1630, 2620, 1.2], [2760, 2620, 1.2], [1420, 400, 0.95], [2980, 400, 0.95], [1000, 2230, 0.9], [3390, 2230, 0.9],
    [1000, 380, 1.0], [3390, 380, 1.0], [1000, 2900, 1.0], [3390, 2900, 1.0], [1880, 2260, 0.85], [2520, 2260, 0.85],
  ];
  trees.forEach(function (t, i) { obstacles.push({ type: 'tree', x: t[0], y: t[1], r: 34 * t[2], scale: t[2], seed: i + server.id * 13 }); });
  const rocks = [[880, 620, 0.95], [3520, 620, 0.95], [880, 2450, 1.0], [3520, 2450, 0.95], [520, 1560, 0.85], [3880, 1560, 0.85], [1780, 2260, 0.8], [2620, 2260, 0.8], [1500, 1420, 0.7], [2900, 1420, 0.7]];
  rocks.forEach(function (r) { obstacles.push({ type: 'rock', x: r[0], y: r[1], r: 26 * r[2], scale: r[2] }); });
  const bushes = [[1450, 1060, 0.9], [2950, 1060, 0.9], [1450, 2140, 0.9], [2950, 2140, 0.9], [1040, 1200, 0.9], [3360, 1200, 0.9], [1040, 2000, 0.9], [3360, 2000, 0.9], [1620, 960, 0.8], [2780, 960, 0.8], [1050, 900, 0.8], [3350, 900, 0.8], [1050, 2300, 0.8], [3350, 2300, 0.8], [1700, 350, 0.85], [2700, 350, 0.85], [1750, 2920, 0.85], [2650, 2920, 0.85]];
  bushes.forEach(function (b) { obstacles.push({ type: 'bush', x: b[0], y: b[1], r: 30 * b[2], scale: b[2] }); });
  /* v8.4: 수련광장 중앙 가야 분수 기념비 — 광장의 심장 (기존 중앙 문양 위에 세워진다) */
  const monument = { x: 2200, y: 1600, r: 88 };
  obstacles.push({ type: 'monument', x: monument.x, y: monument.y, r: monument.r });

  const npcs = [
    { id: 'acc', kind: 'shop', x: 1120, y: 900, name: '가야 보석상', role: '악세사리 상점', roleShort: '악세사리', color: '#a96bff', stall: '#7b4bd6', robe: '#8e5cf0', hair: '#2e2450' },
    { id: 'pot', kind: 'shop', x: 1120, y: 2300, name: '초롱 약초방', role: '물약 상점', roleShort: '물약', color: '#ff9a3c', stall: '#e07a24', robe: '#ff9d4a', hair: '#5a2e12' },
    { id: 'pet', kind: 'shop', x: 3280, y: 900, name: '도담의 알 부화장', role: '펫 상점', roleShort: '펫', color: '#ff6fa5', stall: '#e0508a', robe: '#ff7fb2', hair: '#4a2038' },
    { id: 'quest', kind: 'quest', x: 3280, y: 2300, name: '수련장 안내원 강산', role: '퀘스트 · 전직 안내', roleShort: '퀘스트', color: '#3fa9f5', stall: '#2f7fd0', robe: '#4b9bf0', hair: '#1e3a5a' },
    { id: 'guide', kind: 'guide', x: 2200, y: 2360, name: '촌장 순덕', role: '수련광장 길잡이', roleShort: '길잡이', color: '#5bbf6a', stall: '#3f9e57', robe: '#6cc47a', hair: '#cfcfcf' },
  ];
  npcs.forEach(function (n) { obstacles.push({ type: 'npc', x: n.x, y: n.y + 6, r: 34 }); });

  const portals = [
    { id: 'normal', x: 2200, y: 190, to: 'normal', label: '안개 들판', sub: '일반 사냥터', color: '#57d06a' },
    { id: 'elite', x: 4230, y: 1600, to: 'elite', label: '봉황 골목', sub: '엘리트 사냥터 · Lv.15', color: '#ff8a3c' },
    { id: 'boss', x: 170, y: 1600, to: 'boss', label: '수로왕릉 제단', sub: '보스 · Lv.30', color: '#a35bff' },
    { id: 'pvp', x: 2200, y: 3010, to: 'pvp', label: '온라인 아레나', sub: 'PVP 1v1 매칭', color: '#ff4f8a' },
    { id: 'final', x: 760, y: 2910, to: 'final', label: '김해구산중학교', sub: '최종 보스 · Lv.80', color: '#ff3b3b' },
  ];

  const dummies = [
    { uid: 'd1', x: 1900, y: 1420 }, { uid: 'd2', x: 2500, y: 1420 },
    { uid: 'd3', x: 1900, y: 1780 }, { uid: 'd4', x: 2500, y: 1780 },
  ].map(function (d) { return Object.assign({ wobble: 0, flash: 0, hp: 1, maxHp: 1, resetT: 0, pop: 0 }, d); });

  const flowers = [];
  for (let i = 0; i < 280; i++) {
    const fx = 60 + rnd() * (WORLD_W - 120), fy = 60 + rnd() * (WORLD_H - 120);
    if (fx > 1380 && fx < 3020 && fy > 1020 && fy < 2180) continue;
    if (fx > 2060 && fx < 2340 && fy > 120) continue;
    flowers.push({ x: fx, y: fy, c: ['#ffd0e0', '#fff5a0', '#ffffff', '#ff9ac0', '#c9b8ff'][Math.floor(rnd() * 5)], s: 0.7 + rnd() * 0.6 });
  }
  const tufts = [];
  for (let i = 0; i < 820; i++) {
    const tx = rnd() * WORLD_W, ty = rnd() * WORLD_H, ts = 0.7 + rnd() * 0.8, tseed = rnd();
    if (tx > 1536 && tx < 2864 && ty > 1096 && ty < 2104) continue; // v8.3: 중앙 석재 광장 위에는 풀숲을 그리지 않는다
    tufts.push({ x: tx, y: ty, s: ts, seed: tseed });
  }
  /* v8.3: 수련광장 환경 소품 — 깃발 · 석등 · 안내판 · 벤치 · 나무 상자 · 울타리 */
  const decor = [];
  [[1500, 1140, '#ffcf3f', '수련'], [2900, 1140, '#ffcf3f', '광장'], [1500, 2100, '#57d06a', '용기'], [2900, 2100, '#ff8a3c', '도전']].forEach(function (b) { decor.push({ type: 'banner', x: b[0], y: b[1], color: b[2], text: b[3] }); });
  [[2010, 470], [2390, 470], [1500, 1600], [2900, 1600], [1120, 1050], [1120, 2170], [3280, 1050], [3280, 2170], [2200, 2230], [1750, 2860], [2650, 2860],
   [1600, 1180], [2800, 1180], [1600, 2020], [2800, 2020], [2200, 1050], [1450, 1700], [2950, 1700]].forEach(function (p) { decor.push({ type: 'lantern', x: p[0], y: p[1] }); });
  [{ x: 2370, y: 330, text: '안개 들판', dir: 1 }, { x: 4060, y: 1640, text: '봉황 골목', dir: -1 }, { x: 340, y: 1640, text: '수로왕릉', dir: 1 }, { x: 2360, y: 2890, text: '아레나', dir: 1 }, { x: 960, y: 2840, text: '구산중', dir: -1 }].forEach(function (s) { decor.push({ type: 'sign', x: s.x, y: s.y, text: s.text, dir: s.dir }); });
  [[1440, 1320], [1440, 1900], [2960, 1320], [2960, 1900]].forEach(function (p) { decor.push({ type: 'bench', x: p[0], y: p[1] }); });
  [[1010, 1010], [3430, 1010], [1010, 2410], [3430, 2410]].forEach(function (p) { decor.push({ type: 'crate', x: p[0], y: p[1] }); });
  decor.push({ type: 'fence', x: 1800, y: 2124, w: 170, rot: 0 }, { type: 'fence', x: 2600, y: 2124, w: 170, rot: 0 }, { type: 'fence', x: 1800, y: 1076, w: 170, rot: 0 }, { type: 'fence', x: 2600, y: 1076, w: 170, rot: 0 });

  return {
    key: 'safe', kind: 'safe', serverId: server.id, name: z.name, subtitle: z.subtitle, w: WORLD_W, h: WORLD_H, theme: z,
    obstacles: obstacles, npcs: npcs, portals: portals, dummies: dummies, flowers: flowers, tufts: tufts, decor: decor,
    monument: monument, ambient: 'sparkle',
    ponds: [{ x: 1520, y: 2830, rx: 170, ry: 66 }, { x: 2880, y: 2830, rx: 170, ry: 66 }],
    trainingRect: { x: 1560, y: 1120, w: 1280, h: 960 }, playerSpawn: { x: 2200, y: 1990 }, arena: ARENA,
  };
}

function buildHuntZone(server, kind) {
  const th = server.zones[kind];
  const seed = server.id * 100 + (kind === 'normal' ? 7 : kind === 'elite' ? 17 : 27);
  const rnd = seededRand(seed);
  const obstacles = [], props = [], spawns = [];
  let playerSpawn, portals, bossSpawn = null;
  const cx = ARENA.x, cy = ARENA.y;
  if (kind === 'boss') {
    playerSpawn = { x: cx, y: WORLD_H - 300 };
    portals = [{ id: 'back', x: cx, y: WORLD_H - 140, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }];
    bossSpawn = { x: cx, y: 860 };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const px = cx + Math.cos(a) * 1080, py = cy + Math.sin(a) * 760;
      if (py > 2440 && Math.abs(px - cx) < 280) continue;
      obstacles.push({ type: 'pillar', x: px, y: py, r: 36 }); props.push({ type: 'pillar', x: px, y: py });
    }
    for (let i = 0; i < 190; i++) props.push({ type: 'flower', x: rnd() * WORLD_W, y: rnd() * WORLD_H, c: '#7df2d0', s: 0.6 });
  } else {
    const isElite = kind === 'elite';
    playerSpawn = { x: cx, y: WORLD_H - 310 };
    portals = [{ id: 'back', x: cx, y: WORLD_H - 140, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }];
    const treeN = isElite ? 54 : 42;
    let tries = 0;
    while (obstacles.filter(function (o) { return o.type === 'tree'; }).length < treeN && tries < 800) {
      tries++;
      const tx = 110 + rnd() * (WORLD_W - 220), ty = 130 + rnd() * (WORLD_H - 520);
      if (Math.hypot(tx - cx, ty - cy) < 360) continue;
      if (Math.abs(tx - cx) < 240 && ty > WORLD_H - 620) continue;
      if (obstacles.some(function (o) { return Math.hypot(o.x - tx, o.y - ty) < 160; })) continue;
      const sc = 0.85 + rnd() * 0.55;
      obstacles.push({ type: 'tree', x: tx, y: ty, r: 32 * sc, scale: sc, seed: Math.floor(rnd() * 1000) });
    }
    for (let i = 0; i < 22; i++) {
      const rx = 150 + rnd() * (WORLD_W - 300), ry = 160 + rnd() * (WORLD_H - 560);
      if (obstacles.some(function (o) { return Math.hypot(o.x - rx, o.y - ry) < 140; })) continue;
      obstacles.push({ type: 'rock', x: rx, y: ry, r: 28, scale: 0.7 + rnd() * 0.5 });
    }
    for (let i = 0; i < 34; i++) {
      const bx = 150 + rnd() * (WORLD_W - 300), by = 160 + rnd() * (WORLD_H - 560);
      if (obstacles.some(function (o) { return Math.hypot(o.x - bx, o.y - by) < 110; })) continue;
      obstacles.push({ type: 'bush', x: bx, y: by, r: 28, scale: 0.8 + rnd() * 0.35 });
    }
    const spawnN = isElite ? 84 : 124;
    for (let i = 0; i < spawnN * 3 && spawns.length < spawnN; i++) {
      const sx = 130 + rnd() * (WORLD_W - 260), sy = 140 + rnd() * (WORLD_H - 640);
      if (Math.abs(sx - cx) < 220 && sy > WORLD_H - 640) continue;
      if (obstacles.some(function (o) { return o.type !== 'bush' && Math.hypot(o.x - sx, o.y - sy) < 84; })) continue;
      spawns.push({ x: sx, y: sy });
    }
    const fc = ['#ffd0e0', '#fff5a0', '#ffffff', '#ff9ac0'];
    for (let i = 0; i < 210; i++) props.push({ type: 'flower', x: rnd() * WORLD_W, y: rnd() * WORLD_H, c: fc[Math.floor(rnd() * fc.length)], s: 0.7 + rnd() * 0.6 });
  }
  /* v8.3: 사냥터 환경 소품 — 화로 · 깃발 · 석등 · 안내판 · 그루터기 · 상자 · 울타리 */
  const decor = [];
  const isEliteD = kind === 'elite';
  if (kind === 'boss') {
    /* v8.4: 서버별 보스 제단 랜드마크 — 1서버 수로왕릉(가야 왕릉) · 2서버 안개의 제단(월문) · 3서버 대장간 제단(용광로) */
    const bossLandmark = server.id === 1
      ? { type: 'landmark', variant: 'tomb', x: cx, y: 740, w: 1360, title: '수로왕릉', hue: '#7df2d0' }
      : server.id === 2
        ? { type: 'landmark', variant: 'moonGate', x: cx, y: 740, w: 980, title: '안개의 제단', hue: '#c8b8ff' }
        : { type: 'landmark', variant: 'forge', x: cx, y: 740, w: 1180, title: '대장간 제단', hue: '#ff9a3c' };
    [[cx - 700, 580, 150], [cx - 360, 550, 150], [cx, 540, 160], [cx + 360, 550, 150], [cx + 700, 580, 150]].forEach(function (b) { obstacles.push({ type: 'block', x: b[0], y: b[1], r: b[2] }); });
    [[cx - 225, 790, 1], [cx + 225, 790, -1], [cx - 640, 980, 1], [cx + 640, 980, -1]].forEach(function (g) {
      decor.push({ type: 'guardian', x: g[0], y: g[1], flip: g[2], hue: bossLandmark.hue });
      obstacles.push({ type: 'guardian', x: g[0], y: g[1], r: 42 });
    });
    decor.push(bossLandmark);
    [[cx - 215, 570], [cx + 215, 570]].forEach(function (p) { decor.push({ type: 'brazier', x: p[0], y: p[1] }); });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; decor.push({ type: 'brazier', x: cx + Math.cos(a) * 820, y: cy + Math.sin(a) * 580 }); }
    [[cx - 760, 1180, '#a35bff', '수로'], [cx + 760, 1180, '#a35bff', '왕릉'], [cx - 560, WORLD_H - 560, '#ffcf3f', '제단'], [cx + 560, WORLD_H - 560, '#ffcf3f', '입구']].forEach(function (b) { decor.push({ type: 'banner', x: b[0], y: b[1], color: b[2], text: b[3] }); });
    [[cx - 170, 1400], [cx + 170, 1400], [cx - 170, 2240], [cx + 170, 2240]].forEach(function (p) { decor.push({ type: 'lantern', x: p[0], y: p[1] }); });
    decor.push({ type: 'sign', x: cx + 130, y: WORLD_H - 250, text: '수로왕릉 제단', dir: 1 });
    [[cx - 720, 2500], [cx + 720, 2500]].forEach(function (p) { decor.push({ type: 'crate', x: p[0], y: p[1] }); });
  } else {
    const dcA = isEliteD ? '#ff8a3c' : '#57d06a', dcB = isEliteD ? '#ffd24a' : '#ffd24a';
    decor.push({ type: 'sign', x: cx + 130, y: WORLD_H - 250, text: th.name, dir: 1 });
    decor.push({ type: 'banner', x: cx - 220, y: WORLD_H - 270, color: dcA, text: isEliteD ? '골짜기' : '들판' }, { type: 'banner', x: cx + 280, y: WORLD_H - 270, color: dcB, text: isEliteD ? '도전' : '모험' });
    for (let i = 0; i < 6; i++) { const t0 = i / 5; const lx = cx + Math.sin(t0 * 5) * 150 + (i % 2 ? 190 : -190); const ly = WORLD_H - 360 - t0 * (WORLD_H - 360 - cy); decor.push({ type: 'lantern', x: lx, y: ly }); }
    const pool = isEliteD ? ['stump', 'crate', 'brazier', 'fence', 'stump', 'lantern'] : ['stump', 'crate', 'fence', 'lantern', 'stump', 'brazier'];
    let placedD = 0, triesD = 0;
    while (placedD < 16 && triesD < 260) {
      triesD++;
      const dx0 = 140 + rnd() * (WORLD_W - 280), dy0 = 180 + rnd() * (WORLD_H - 640);
      if (Math.abs(dx0 - cx) < 250 && dy0 > WORLD_H - 700) continue;
      if (obstacles.some(function (o) { return Math.hypot(o.x - dx0, o.y - dy0) < 140; })) continue;
      if (decor.some(function (o) { return Math.hypot(o.x - dx0, o.y - dy0) < 200; })) continue;
      const tp = pool[placedD % pool.length];
      if (tp === 'fence') decor.push({ type: 'fence', x: dx0, y: dy0, w: 150, rot: (rnd() - 0.5) * 0.6 });
      else decor.push({ type: tp, x: dx0, y: dy0 });
      placedD++;
    }
  }
  /* v8.4: 들판·골짜기 사냥터 — 숲 속 공터(클리어링)와 무너진 가야 석주 유적 */
  const clearings = [];
  if (kind !== 'boss') {
    let triesC = 0;
    while (clearings.length < 5 && triesC < 320) {
      triesC++;
      const cxp = 320 + rnd() * (WORLD_W - 640), cyp = 400 + rnd() * (WORLD_H - 900);
      if (Math.hypot(cxp - cx, cyp - cy) < 560) continue;
      if (Math.abs(cxp - cx) < 320 && cyp > WORLD_H - 820) continue;
      if (clearings.some(function (c) { return Math.hypot(c.x - cxp, c.y - cyp) < 640; })) continue;
      clearings.push({ x: Math.round(cxp), y: Math.round(cyp), r: 205 + Math.round(rnd() * 75), tone: kind === 'elite' ? 1 : 0 });
    }
    clearings.forEach(function (c, ci) {
      const ang = rnd() * Math.PI * 2;
      const rx0 = Math.round(c.x + Math.cos(ang) * (c.r * 0.34)), ry0 = Math.round(c.y + Math.sin(ang) * (c.r * 0.26));
      decor.push({ type: 'ruin', variant: ci % 3, x: rx0, y: ry0, s: 1.0 + rnd() * 0.25, hue: kind === 'elite' ? '#ffb347' : '#8fe0c8' });
      obstacles.push({ type: 'ruin', x: rx0, y: ry0, r: 30 });
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * Math.PI * 2 + rnd() * 0.2, rr0 = c.r * (0.76 + rnd() * 0.2);
        props.push({ type: 'flower', x: c.x + Math.cos(a) * rr0, y: c.y + Math.sin(a) * rr0 * 0.86, c: ['#ffd0e0', '#fff5a0', '#ffffff', '#c9b8ff', '#ffb347'][k % 5], s: 0.85 + rnd() * 0.55 });
      }
    });
    let placedR = 0, triesR = 0;
    while (placedR < 6 && triesR < 240) {
      triesR++;
      const rx1 = 220 + rnd() * (WORLD_W - 440), ry1 = 280 + rnd() * (WORLD_H - 820);
      if (Math.hypot(rx1 - cx, ry1 - cy) < 440) continue;
      if (Math.abs(rx1 - cx) < 280 && ry1 > WORLD_H - 780) continue;
      if (obstacles.some(function (o) { return Math.hypot(o.x - rx1, o.y - ry1) < 150; })) continue;
      if (decor.some(function (o) { return Math.hypot(o.x - rx1, o.y - ry1) < 140; })) continue;
      decor.push({ type: 'ruin', variant: placedR % 3, x: Math.round(rx1), y: Math.round(ry1), s: 0.82 + rnd() * 0.35, hue: kind === 'elite' ? '#ffb347' : '#8fe0c8' });
      obstacles.push({ type: 'ruin', x: rx1, y: ry1, r: 26 });
      placedR++;
    }
    for (let i = spawns.length - 1; i >= 0; i--) {
      const sp = spawns[i];
      if (obstacles.some(function (o) { return o.type === 'ruin' && Math.hypot(o.x - sp.x, o.y - sp.y) < 100; })) spawns.splice(i, 1);
    }
  }
  const tufts = [];
  for (let i = 0; i < 780; i++) tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.7 + rnd() * 0.8, seed: rnd() });
  const ambient = kind === 'boss' ? 'soul' : kind === 'elite' ? (server.id === 3 ? 'embers' : 'petals') : (server.id === 2 ? 'petals' : server.id === 3 ? 'mist' : 'fireflies');
  return {
    key: kind, kind: kind, serverId: server.id, name: th.name,
    subtitle: kind === 'normal' ? '일반 사냥터' : kind === 'elite' ? '엘리트 사냥터' : '보스 사냥터',
    w: WORLD_W, h: WORLD_H, theme: th, obstacles: obstacles, props: props, flowers: [], tufts: tufts, decor: decor,
    clearings: clearings, ambient: ambient,
    portals: portals, playerSpawn: playerSpawn, bossSpawn: bossSpawn, spawns: spawns,
    arena: { x: cx, y: cy, rx: 900, ry: 640 },
  };
}

function buildFinalZone(server) {
  const th = FINAL_THEME;
  const rnd = seededRand(900 + server.id);
  const obstacles = [], props = [], tufts = [];
  const cx = ARENA.x, cy = ARENA.y;
  // school building (decor prop at top, collision approximated by pillars) — v8.4: 교문·시계탑·운동장 트랙·축구 골대 추가
  props.push({ type: 'school', x: cx, y: 1100, w: 1700, h: 240 });
  obstacles.push({ type: 'pillar', x: cx - 740, y: 1130, r: 44 }, { type: 'pillar', x: cx + 740, y: 1130, r: 44 });
  // desks / benches around arena
  [[1180, 1080], [3220, 1080], [1180, 2180], [3220, 2180]].forEach(function (d, i) { props.push({ type: 'desk', x: d[0], y: d[1], i: i }); });
  // fence posts & trees along edge
  for (let i = 0; i < 40; i++) {
    const tx = 140 + rnd() * (WORLD_W - 280), ty = 900 + rnd() * (WORLD_H - 1150);
    if (Math.abs(tx - cx) < 1150 && Math.abs(ty - cy) < 900) continue;
    if (obstacles.some(function (o) { return Math.hypot(o.x - tx, o.y - ty) < 150; })) continue;
    const sc = 0.8 + rnd() * 0.4;
    obstacles.push({ type: 'tree', x: tx, y: ty, r: 32 * sc, scale: sc, seed: Math.floor(rnd() * 1000) });
  }
  const decor = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 10; decor.push({ type: 'brazier', x: cx + Math.cos(a) * 1000, y: cy + Math.sin(a) * 720 }); }
  [[cx - 1060, 760, '#ff3b3b', '결전'], [cx + 1060, 760, '#ff3b3b', '구산'], [cx - 380, WORLD_H - 360, '#ffd24a', '용기'], [cx + 380, WORLD_H - 360, '#ffd24a', '도전']].forEach(function (b) { decor.push({ type: 'banner', x: b[0], y: b[1], color: b[2], text: b[3] }); });
  [[cx - 430, 1220], [cx + 430, 1220], [cx - 430, 2360], [cx + 430, 2360]].forEach(function (p) { decor.push({ type: 'lantern', x: p[0], y: p[1] }); });
  decor.push({ type: 'sign', x: cx + 140, y: WORLD_H - 250, text: '김해구산중학교', dir: 1 });
  for (let i = 0; i < 520; i++) tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.6 + rnd() * 0.7, seed: rnd() });
  /* v8.4: 김해구산중학교 교문 · 운동장 트랙 · 축구 골대 · 교문 앞 담장 */
  [[cx - 400, 3080], [cx + 400, 3080]].forEach(function (p) { obstacles.push({ type: 'gate', x: p[0], y: p[1], r: 34 }); });
  decor.push({ type: 'gate', x: cx, y: 3080, w: 860, title: '김해구산중학교' });
  [[cx - 700, 3080], [cx + 700, 3080], [cx - 1010, 3080], [cx + 1010, 3080]].forEach(function (p) { decor.push({ type: 'fence', x: p[0], y: p[1], w: 250, rot: 0 }); });
  decor.push({ type: 'goal', x: cx - 1010, y: 1600, flip: 1 }, { type: 'goal', x: cx + 1010, y: 1600, flip: -1 });
  [[cx - 1240, 1040], [cx + 1240, 1040], [cx - 1240, 2160], [cx + 1240, 2160]].forEach(function (p, i) { decor.push({ type: 'bench', x: p[0], y: p[1], rot: 0 }); });
  [[cx - 1300, 1600], [cx + 1300, 1600]].forEach(function (p) { decor.push({ type: 'flag', x: p[0], y: p[1], color: '#ff3b3b' }); });
  return {
    key: 'final', kind: 'final', serverId: server.id, name: '김해구산중학교', subtitle: '최종 결전지 · 극악 (Lv.80+)',
    w: WORLD_W, h: WORLD_H, theme: th, obstacles: obstacles, props: props, flowers: [], tufts: tufts, decor: decor,
    ambient: 'shadow', gate: { x: cx, y: 3080, w: 860 },
    portals: [{ id: 'back', x: cx, y: WORLD_H - 140, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }],
    playerSpawn: { x: cx, y: WORLD_H - 320 }, bossSpawn: { x: cx, y: 1150 }, spawns: [], arena: { x: cx, y: cy, rx: 1100, ry: 800 },
    school: { x: cx, y: 1100, w: 1700, h: 240 }, final: true,
  };
}

function buildPvpZone(server) {
  const th = PVP_THEME;
  const rnd = seededRand(700 + server.id);
  const obstacles = [], tufts = [];
  const cx = ARENA.x, cy = ARENA.y;
  [[1400, 980], [3000, 980], [1400, 2220], [3000, 2220]].forEach(function (p) { obstacles.push({ type: 'pillar', x: p[0], y: p[1], r: 38 }); });
  const decor = [];
  [[cx - 760, cy - 420], [cx + 760, cy - 420], [cx - 760, cy + 420], [cx + 760, cy + 420]].forEach(function (p) { decor.push({ type: 'brazier', x: p[0], y: p[1] }); });
  /* v8.4: PVP 아레나 — 토너먼트 링 위 깃발·코너 대형 기수 깃발·링 포스트 */
  [[cx - 880, cy - 580, '#ff4f8a', '승리'], [cx + 880, cy - 580, '#ff4f8a', '명예'], [cx - 880, cy + 580, '#ffd24a', '아레나'], [cx + 880, cy + 580, '#ffd24a', '1v1']].forEach(function (b) { decor.push({ type: 'banner', x: b[0], y: b[1], color: b[2], text: b[3] }); });
  [[cx - 1040, cy - 620, '#ff4f8a'], [cx + 1040, cy - 620, '#ffd24a'], [cx - 1040, cy + 620, '#ffd24a'], [cx + 1040, cy + 620, '#ff4f8a']].forEach(function (f) { decor.push({ type: 'flag', x: f[0], y: f[1], color: f[2] }); });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    decor.push({ type: 'ringpost', x: cx + Math.cos(a) * 1010, y: cy + Math.sin(a) * 710, color: i % 2 ? '#ff4f8a' : '#ffd24a' });
  }
  [[cx - 960, cy], [cx + 960, cy]].forEach(function (p) { decor.push({ type: 'lantern', x: p[0], y: p[1] }); });
  for (let i = 0; i < 320; i++) tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.6 + rnd() * 0.7, seed: rnd() });
  return {
    key: 'pvp', kind: 'pvp', serverId: server.id, name: '온라인 아레나', subtitle: '실시간 1v1 PVP · ' + server.title + ' ' + server.name,
    w: WORLD_W, h: WORLD_H, theme: th, obstacles: obstacles, props: [], flowers: [], tufts: tufts, decor: decor, ambient: 'spotlight',
    portals: [{ id: 'back', x: cx, y: WORLD_H - 140, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }],
    playerSpawn: { x: cx - 140, y: cy + 40 }, bossSpawn: { x: cx + 140, y: cy + 40 }, spawns: [], arena: { x: cx, y: cy, rx: 1100, ry: 800 }, pvp: true,
  };
}

function buildZone(serverId, kind) {
  const server = SERVER_BY_ID[serverId] || SERVER_BY_ID[1];
  if (kind === 'safe') return buildSafeZone(server);
  if (kind === 'final') return buildFinalZone(server);
  if (kind === 'pvp') return buildPvpZone(server);
  return buildHuntZone(server, kind);
}

/* NPC shop catalogues (caracal is a special hidden accessory) */
const SHOP_ACCESSORIES = ACCESSORIES.filter(function (a) { return !a.hidden; });
const SHOPS = {
  accessory: { title: '가야 보석상', sub: '악세사리 상점', items: SHOP_ACCESSORIES, kind: 'accessory' },
  potion: { title: '초롱 약초방', sub: '물약 상점', items: POTIONS, kind: 'potion' },
  pet: { title: '도담의 알 부화장', sub: '펫 상점', items: EGGS, kind: 'pet' },
};

/* PVP arena constants */
const PVP_TIERS = [
  { min: 0, name: '브론즈', color: '#b87333' }, { min: 900, name: '실버', color: '#9aa8b8' },
  { min: 1100, name: '골드', color: '#ffab1a' }, { min: 1300, name: '플래티넘', color: '#46d5c8' },
  { min: 1500, name: '다이아', color: '#5c9dff' }, { min: 1750, name: '마스터', color: '#b06bff' },
  { min: 2000, name: '챌린저', color: '#ff3b5c' },
];
function pvpTier(rating) { let t = PVP_TIERS[0]; PVP_TIERS.forEach(function (x) { if (rating >= x.min) t = x; }); return t; }

/* v8: AI 챌린저 전부 제거 — PVP는 실제 Firebase 플레이어끼리만 매칭됩니다. */

/* NPC guide dialogues */
const GUIDE_LINES = [
  '어서 오게! 여기는 누구나 안전한 <b>김해 수련광장</b>일세. 몬스터는 절대 들어오지 못하지.',
  '가운데 <b>허수아비</b>를 때려 보게. 때릴수록 <b>누적 데미지</b>와 <b>DPS</b>가 올라간다네!',
  '포탈은 다섯 갈래라네. 일반 · 엘리트(Lv.15) · 보스 <b>수로왕릉 제단</b>(Lv.30) · <b>온라인 아레나(PVP)</b> · <b>김해구산중학교</b>(Lv.80) 최종 결전지!',
  '포탈 위에 올라서면 바로 이동되지 않고 <b>입장하기</b> 버튼이 나타난다네. 지도(M)를 열면 <b>텔레포트</b>로 바로 이동할 수도 있지!',
  '<b>전직</b>은 Lv.20, 40, 60에 가능하고 최고 레벨은 <b>Lv.300</b>이라네. 안내원 강산이에게 물어보게!',
  '서버를 바꿔도 자네의 레벨 · 골드 · 장비 · 펫 · PVP 전적은 그대로 유지된다네. 마음 편히 다녀오게.',
];

const ADVICE_TIPS = [
  'Tip: 물약 버튼(1)을 누르면 HP 물약을 바로 마실 수 있어요.',
  'Tip: 구르기 버튼(D)을 누르면 잠깐 무적! 보스 공격을 피할 수 있어요.',
  'Tip: 설정에서 화면 모드와 데미지 표시, 그래픽 품질을 바꿀 수 있어요.',
  'Tip: 지도(M)에서 텔레포트로 원하는 구역으로 바로 이동할 수 있어요.',
  'Tip: PVP 플레이는 실제 접속 중인 다른 플레이어와 1v1 매칭! 기다리는 동안 지오메트릭스 미니게임을 즐겨 보세요!',
];
