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
  FIREBASE_URL: '', // 선택: Firebase Realtime Database URL을 넣으면 계정이 기기 간 자동 동기화됩니다.
  MAX_LEVEL: 300,
  ADV_LEVELS: [20, 40, 60],
  JECHON_ADV_LEVELS: [20, 60, 120, 200],
  OKHWANG_ADV_LEVELS: [20, 60, 120, 200],
  SP_PER_LEVEL: 3,
  VIEW_W: 960,
  VIEW_H: 600,
  TILE: 64,
  EGG_ANIM_MS: 1250,
  WORLD_W: 3000,
  WORLD_H: 2200,
};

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
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function expNeed(level) {
  if (level >= CFG.MAX_LEVEL) return 0;
  return Math.round(96 * Math.pow(level, 1.36));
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
    color: '#e84545', aura: 'rgba(255,107,107,0.55)', weapon: { kind: 'sword', color: '#ff5a5a' },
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
    color: '#ff8a2a', aura: 'rgba(255,170,60,0.55)', weapon: { kind: 'fist', color: '#ffb347' },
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
    color: '#4d8bff', aura: 'rgba(77,139,255,0.55)', weapon: { kind: 'staff', color: '#6fa8ff' },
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
    color: '#8d99ae', aura: 'rgba(141,153,174,0.55)', weapon: { kind: 'shield', color: '#b8863b' },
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
    color: '#ffd75e', aura: 'rgba(255,230,120,0.6)', weapon: { kind: 'holyStaff', color: '#ffe066' },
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
      color: line.color, aura: line.aura, weapon: line.weapon, base: line.base, skills: line.skills,
      boost: { atk: 1, hp: 1, mp: 1, crit: 0, def: 0, spd: 0 },
      next: line.branches.map(function (b) { return line.id + '.' + b.id; }),
      depth: 1, pathNames: [line.name],
    };
    nodes[base.id] = base;
    line.branches.forEach(function (b) {
      const id1 = line.id + '.' + b.id;
      const n1 = {
        id: id1, lineId: line.id, stage: 1, name: b.name, role: line.role, desc: b.desc,
        color: line.color, aura: b.aura, weapon: b.weapon, base: line.base, skills: b.skills, boost: b.boost,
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
          color: s.evolve.color, aura: s.aura, weapon: s.weapon, base: line.base, skills: skills2, boost: s.boost,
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
          color: '#fff4c2', aura: 'rgba(255,240,170,0.78)', weapon: s.weapon, base: line.base, skills: skills3,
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
  const raw = [
    {
      id: 'jecheon', stage: 0, name: '제천대성', role: '천상의 원숭이 왕',
      desc: '천상의 원숭이 왕. 여의봉과 근두운으로 천지를 가른다. 초월할수록 금고아·여의봉·불꽃 날개가 각성한다.',
      color: '#ff8a2a', aura: 'rgba(255,196,80,0.62)', weapon: { kind: 'ruyi', color: '#ff5a2a' },
      boost: { atk: 1, hp: 1, mp: 1, crit: 0, def: 0, spd: 0 },
      skills: [
        sk({ name: '여의봉 강타', type: 'slash', mult: 2.6, range: 205, arc: 1.75, mp: 16, cd: 1.6, color: '#ffd24a', knock: 260, desc: '여의봉을 크게 휘둘러 전방을 후려친다.' }),
        sk({ name: '근두운 회오리', type: 'spin', mult: 3.4, radius: 215, mp: 24, cd: 4.5, color: '#7ee8ff', desc: '근두운을 타고 회전하며 주변을 쓸어버린다.' }),
        sk({ name: '천지격파', type: 'aoe', mult: 6.5, radius: 265, range: 480, mp: 40, cd: 10, color: '#ff9a3c', desc: '여의봉을 내리쳐 대지를 폭발시킨다.' }),
      ],
    },
    {
      id: 'jecheon.t1', stage: 1, name: '제천대성 · 1초월', boost: { atk: 1.35, hp: 1.3, mp: 1.3, crit: 5, def: 6, spd: 0.04 },
      desc: '빛나는 금고아와 구름 오라가 깨어난다. 여의봉이 금빛으로 타오른다.',
      color: '#ffb23c', aura: 'rgba(255,220,120,0.72)', weapon: { kind: 'ruyi', color: '#ffb23c' },
      skills: [
        sk({ name: '초월·여의봉 일섬', type: 'wave', mult: 3.4, range: 390, arc: 1.2, mp: 18, cd: 1.7, color: '#ffe066', desc: '전방으로 거대한 금빛 여의봉 참격파를 날린다.' }),
        sk({ name: '초월·근두운 폭풍', type: 'nova', mult: 4.4, radius: 255, mp: 26, cd: 5, color: '#8ff0ff', desc: '구름 폭풍이 주변을 휩쓸어 버린다.' }),
        sk({ name: '초월·천지개벽', type: 'beam', mult: 7.5, length: 620, width: 104, mp: 42, cd: 10, color: '#ffb23c', desc: '하늘을 가르는 황금 여의봉 빔을 발사한다.' }),
      ],
    },
    {
      id: 'jecheon.t2', stage: 2, name: '제천대성 · 2초월', boost: { atk: 1.45, hp: 1.35, mp: 1.3, crit: 6, def: 6, spd: 0.05 },
      desc: '여의봉이 원래 크기로 커지고 황금 갑옷과 구름 날개가 깃든다.',
      color: '#ffc93c', aura: 'rgba(255,226,120,0.78)', weapon: { kind: 'ruyi', color: '#ffc93c' },
      skills: [
        sk({ name: '파천 여의봉', type: 'multi', hits: 4, mult: 1.55, range: 225, arc: 1.85, mp: 18, cd: 1.5, color: '#ffc93c', knock: 200, desc: '여의봉을 4번 연속 휘둘러 전방을 분쇄한다.' }),
        sk({ name: '만리 근두운', type: 'meteors', mult: 4.2, count: 5, radius: 150, range: 500, mp: 30, cd: 6, color: '#a8f0ff', desc: '근두운 구름덩이가 5곳에 쏟아진다.' }),
        sk({ name: '천상의 봉격', type: 'beam', mult: 9.5, length: 720, width: 132, hits: 2, mp: 46, cd: 9.5, color: '#ff7a2a', desc: '천상을 두 번 가르는 거대한 여의봉 섬광.' }),
      ],
    },
    {
      id: 'jecheon.t3', stage: 3, name: '제천대성 · 3초월', boost: { atk: 1.6, hp: 1.45, mp: 1.35, crit: 8, def: 8, spd: 0.06 },
      desc: '불꽃 왕관과 불꽃 날개가 솟구친다. 모든 스킬이 화염을 두른다.',
      color: '#ff8a3c', aura: 'rgba(255,150,60,0.82)', weapon: { kind: 'ruyi', color: '#ff7a2a' },
      skills: [
        sk({ name: '축지법 연속 봉격', type: 'dashStrike', mult: 5.0, length: 430, width: 124, mp: 22, cd: 1.6, color: '#ff8a3c', desc: '축지법으로 순간 돌진하며 여의봉을 휘두른다.' }),
        sk({ name: '불꽃 근두운', type: 'nova', mult: 7.0, radius: 305, mp: 32, cd: 5, color: '#ff5c2a', desc: '불꽃 구름이 폭발하며 주변을 태운다.' }),
        sk({ name: '제천 불꽃 폭풍', type: 'meteors', mult: 6.2, count: 7, radius: 170, range: 540, mp: 48, cd: 9, color: '#ff4a2a', desc: '불꽃 운석 7개가 천지를 불태운다.' }),
      ],
    },
    {
      id: 'jecheon.t4', stage: 4, name: '제천대성 · 4초월', boost: { atk: 1.9, hp: 1.6, mp: 1.5, crit: 12, def: 10, spd: 0.08 },
      desc: '제천대성의 궁극 각성. 황금 불꽃 후광과 여섯 날개가 온 하늘을 비춘다.',
      color: '#fff2a8', aura: 'rgba(255,246,190,0.9)', weapon: { kind: 'ruyi', color: '#fff2a8' },
      skills: [
        sk({ name: '대성·여의봉 천지참', type: 'wave', mult: 6.5, range: 540, arc: 1.65, mp: 24, cd: 1.4, color: '#fff2a8', desc: '천지를 가르는 거대한 황금 참격파를 발사한다.' }),
        sk({ name: '대성·근두운 대폭풍', type: 'nova', mult: 10.0, radius: 390, mp: 36, cd: 4.5, color: '#ffd24a', desc: '거대한 근두운 폭풍이 세상을 뒤덮는다.' }),
        sk({ name: '대성·제천개벽', type: 'aoe', mult: 18.0, radius: 430, range: 640, mp: 55, cd: 8.5, color: '#fff6d0', desc: '제천대성의 궁극기. 하늘과 땅을 동시에 폭발시킨다.' }),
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
  const raw = [
    {
      id: 'okhwang', stage: 0, name: '옥황상제', role: '천상의 옥제',
      desc: '면류관을 쓴 천상의 옥제. 옥홀과 천뢰로 천지를 심판한다. 초월할수록 면류관의 옥구슬·옥홀·청금 오라가 더욱 성대해진다.',
      color: '#7ff0ff', aura: 'rgba(120,235,255,0.62)', weapon: { kind: 'jade', color: '#8ff4d0' },
      boost: { atk: 1, hp: 1, mp: 1, crit: 0, def: 0, spd: 0 },
      skills: [
        sk({ name: '옥홀 강타', type: 'slash', mult: 2.6, range: 205, arc: 1.75, mp: 16, cd: 1.6, color: '#8ff4d0', knock: 260, desc: '옥홀을 크게 휘둘러 천상의 옥빛으로 전방을 후려친다.' }),
        sk({ name: '천뢰 회오리', type: 'spin', mult: 3.4, radius: 215, mp: 24, cd: 4.5, color: '#7fe8ff', desc: '창천의 번개가 나선으로 휘감아 주변을 쓸어버린다.' }),
        sk({ name: '천제의 심판', type: 'aoe', mult: 6.5, radius: 265, range: 480, mp: 40, cd: 10, color: '#ffe066', desc: '옥홀을 천지에 내리쳐 황금 벼락으로 심판한다.' }),
      ],
    },
    {
      id: 'okhwang.t1', stage: 1, name: '옥황상제 · 1초월', boost: { atk: 1.35, hp: 1.3, mp: 1.3, crit: 5, def: 6, spd: 0.04 },
      desc: '면류관의 옥구슬이 빛나고 천상의 구름과 별빛 오라가 깨어난다.', color: '#8ff4d0', aura: 'rgba(150,244,255,0.72)', weapon: { kind: 'jade', color: '#9ff8e0' },
      skills: [
        sk({ name: '초월·옥홀 천광', type: 'wave', mult: 3.4, range: 390, arc: 1.2, mp: 18, cd: 1.7, color: '#9ff6ff', desc: '전방으로 거대한 옥빛 참격파를 날린다.' }),
        sk({ name: '초월·천둥 폭풍', type: 'nova', mult: 4.4, radius: 255, mp: 26, cd: 5, color: '#ffe066', desc: '창천의 뇌운이 폭발해 주변을 휩쓴다.' }),
        sk({ name: '초월·천뢰 봉인', type: 'chain', mult: 5.5, targets: 6, range: 480, mp: 42, cd: 10, color: '#7fe8ff', desc: '황금 봉인이 적들을 잇달아 내리치며 천둥을 내린다.' }),
      ],
    },
    {
      id: 'okhwang.t2', stage: 2, name: '옥황상제 · 2초월', boost: { atk: 1.45, hp: 1.35, mp: 1.3, crit: 6, def: 6, spd: 0.05 },
      desc: '청금 도포와 천의가 하늘로 치솟고 별빛 후광이 두 겹으로 퍼진다.', color: '#ffd95a', aura: 'rgba(255,225,120,0.78)', weapon: { kind: 'jade', color: '#ffe27a' },
      skills: [
        sk({ name: '뇌제 연격', type: 'multi', hits: 4, mult: 1.55, range: 225, arc: 1.85, mp: 18, cd: 1.5, color: '#8ff4d0', knock: 200, desc: '옥홀을 4번 연속 휘둘러 천둥을 연이어 터뜨린다.' }),
        sk({ name: '황천의 운뢰', type: 'meteors', mult: 4.2, count: 5, radius: 150, range: 520, mp: 30, cd: 6, color: '#9ff6ff', desc: '황천의 뇌운이 5곳에 쏟아져 벼락을 내린다.' }),
        sk({ name: '천제 봉인', type: 'beam', mult: 9.5, length: 720, width: 132, hits: 2, mp: 46, cd: 9.5, color: '#ffe066', desc: '천상을 두 번 가르는 거대한 황금 봉인광.' }),
      ],
    },
    {
      id: 'okhwang.t3', stage: 3, name: '옥황상제 · 3초월', boost: { atk: 1.6, hp: 1.45, mp: 1.35, crit: 8, def: 8, spd: 0.06 },
      desc: '옥홀에 뇌광이 감기고 별빛 날개와 구름 발판이 솟구친다.', color: '#7fe8ff', aura: 'rgba(130,235,255,0.84)', weapon: { kind: 'jade', color: '#7fe8ff' },
      skills: [
        sk({ name: '구천 현뢰', type: 'dashStrike', mult: 5.0, length: 430, width: 124, mp: 22, cd: 1.6, color: '#7fe8ff', desc: '구천의 번개로 순식간에 돌진하며 옥홀을 휘두른다.' }),
        sk({ name: '뇌명 운해', type: 'nova', mult: 7.0, radius: 305, mp: 32, cd: 5, color: '#ffe066', desc: '뇌명이 울리는 운해가 폭발하며 주변을 태운다.' }),
        sk({ name: '천벌 낙뢰', type: 'meteors', mult: 6.2, count: 7, radius: 170, range: 540, mp: 48, cd: 9, color: '#8ff4d0', desc: '천벌의 낙뢰 7발이 천지를 내리친다.' }),
      ],
    },
    {
      id: 'okhwang.t4', stage: 4, name: '옥황상제 · 4초월', boost: { atk: 1.9, hp: 1.6, mp: 1.5, crit: 12, def: 10, spd: 0.08 },
      desc: '옥황상제의 궁극 각성. 면류관의 옥구슬과 청금 후광이 온 하늘을 비춘다.', color: '#fff2a8', aura: 'rgba(255,246,190,0.92)', weapon: { kind: 'jade', color: '#fff2a8' },
      skills: [
        sk({ name: '태상·옥홀 천지참', type: 'wave', mult: 6.5, range: 540, arc: 1.65, mp: 24, cd: 1.4, color: '#fff2a8', desc: '천지를 가르는 거대한 청금 참격파를 발사한다.' }),
        sk({ name: '태상·천뢰 대폭풍', type: 'nova', mult: 10.0, radius: 390, mp: 36, cd: 4.5, color: '#8ff4d0', desc: '태고의 천뢰 폭풍이 세상을 뒤덮는다.' }),
        sk({ name: '태상·삼계 심판', type: 'aoe', mult: 18.0, radius: 430, range: 640, mp: 55, cd: 8.5, color: '#fff6d0', desc: '옥황상제의 궁극기. 삼계를 황금 벼락으로 심판한다.' }),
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

function rollPetFromEgg(eggId, rnd) {
  const egg = EGG_BY_ID[eggId];
  rnd = rnd || Math.random;
  let r = rnd() * 100, acc = 0, tier = 'rare';
  for (const t of ['rare', 'epic', 'legend', 'myth']) {
    acc += egg.odds[t];
    if (r < acc) { tier = t; break; }
  }
  const pool = PETS_BY_TIER[tier];
  const id = pool[Math.floor(rnd() * pool.length) % pool.length];
  return { pet: PET_BY_ID[id], tier: tier };
}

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
  suroKing: { id: 'suroKing', name: '김수로왕', tier: 'boss', kind: 'suroKing', body: '#343a66', accent: '#7df2d0', eye: '#7df2d0', scale: 2.1, hpMult: 1.3, atkMult: 1.22, spd: 84, radius: 76, expMult: 58, goldMult: 68, range: 120, atkCd: 2.0, windup: 0.85, bossAI: 'suro' },
  fogLord: { id: 'fogLord', name: '안개의 군주', tier: 'boss', kind: 'wraith', body: '#5a4b8a', accent: '#c8b8ff', eye: '#ff5cff', scale: 1.85, hpMult: 1.1, atkMult: 1.05, spd: 86, radius: 64, expMult: 44, goldMult: 42, range: 110, atkCd: 2.1, windup: 0.85 },
  smithGhost: { id: 'smithGhost', name: '대장장이 망령', tier: 'boss', kind: 'smith', body: '#4a5568', accent: '#ff8a3c', eye: '#ffd24a', scale: 1.9, hpMult: 1.12, atkMult: 1.05, spd: 80, radius: 68, expMult: 44, goldMult: 46, range: 112, atkCd: 2.15, windup: 0.9 },
  /* 최종 보스 — 김해구산중학교 극악(Extreme/Hell) */
  gosanLord: { id: 'gosanLord', name: '구산중 원혼왕', tier: 'boss', kind: 'gosanLord', body: '#2a1830', accent: '#ff3b5c', eye: '#ff4a4a', scale: 2.25, hpMult: 1.9, atkMult: 1.45, spd: 96, radius: 82, expMult: 95, goldMult: 110, range: 130, atkCd: 1.8, windup: 0.8, bossAI: 'gosan', finalBoss: true },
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
  return Math.max(1, Math.round(expNeed(level) * 0.24 * def.expMult));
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
    buffs: { exp: 0.05, gold: 0.05, density: 1.0 }, buffText: 'EXP +5% · GOLD +5% · 몬스터 밀도 ×1.0', online: 1248, flavor: 'leaf', boss: 'suroKing',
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
    buffs: { exp: 0.10, gold: 0.0, density: 1.3 }, buffText: 'EXP +10% · 몬스터 밀도 ×1.3', online: 2874, flavor: 'petal', boss: 'fogLord',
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
    buffs: { exp: 0.0, gold: 0.15, density: 1.1 }, buffText: 'GOLD +15% · 몬스터 밀도 ×1.1', online: 2096, flavor: 'lantern', boss: 'smithGhost',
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

/* ---------------------------------------------------------------- quests */
const QUESTS = [
  { id: 'q1', title: '허수아비 적응 훈련', type: 'dummy', goal: 2000000, desc: '수련광장의 허수아비에게 누적 2,000,000 데미지를 입혀라!', reward: { gold: 5000, expLevels: 1.2 }, rewardText: '5,000 G · EXP 1.2레벨분' },
  { id: 'q2', title: '들판의 두더지 소탕', type: 'killNormal', goal: 12, desc: '사냥터에서 일반 몬스터를 12마리 처치하라.', reward: { gold: 12000, expLevels: 1.5, items: { hp1: 3 } }, rewardText: '12,000 G · EXP 1.5레벨분 · 초롱 HP 물약 ×3' },
  { id: 'q3', title: '엘리트 토벌 대작전', type: 'killElite', goal: 3, desc: '엘리트 사냥터에서 엘리트 몬스터 3마리를 처치하라.', reward: { gold: 25000, expLevels: 1.5, items: { spd1: 2 } }, rewardText: '25,000 G · EXP 1.5레벨분 · 질풍 물약 ×2' },
  { id: 'q4', title: '수로왕릉의 김수로왕 격파', type: 'killBoss', goal: 1, desc: '수로왕릉 제단에서 해골 영혼 군주 김수로왕을 격파하라.', reward: { gold: 80000, expLevels: 2.0, eggs: { egg10: 1 } }, rewardText: '80,000 G · EXP 2레벨분 · 10,000원 알 ×1' },
  { id: 'q5', title: '[최종] 김해구산중학교 최종 결전', type: 'killFinalBoss', goal: 1, desc: '최종 결전지 김해구산중학교에서 극악 보스 구산중 원혼왕을 격파하라!', reward: { gold: 500000, expLevels: 3.0, eggs: { egg100: 2 } }, rewardText: '500,000 G · EXP 3레벨분 · 100,000원 알 ×2' },
  { id: 'qr1', title: '[반복] 들판 순찰', type: 'killNormal', goal: 20, repeat: true, desc: '일반 몬스터를 20마리 처치하라.', reward: { gold: 30000, expLevels: 1.5, items: { hp2: 2 } }, rewardText: '30,000 G · EXP 1.5레벨분 · 가야 회복약 ×2' },
  { id: 'qr2', title: '[반복] 엘리트 사냥', type: 'killElite', goal: 4, repeat: true, desc: '엘리트 몬스터를 4마리 처치하라.', reward: { gold: 55000, expLevels: 1.6, items: { atk1: 2 } }, rewardText: '55,000 G · EXP 1.6레벨분 · 힘의 물약 ×2' },
];
const QUEST_BY_ID = {};
QUESTS.forEach(function (q) { QUEST_BY_ID[q.id] = q; });
const QUEST_ORDER = ['q1', 'q2', 'q3', 'q4', 'q5', 'qr1', 'qr2'];

/* ----------------------------------------------------------------- zones */
const WORLD_W = CFG.WORLD_W, WORLD_H = CFG.WORLD_H;
const ARENA = { x: 1500, y: 1100 };

function pushDecor(obstacles, rnd, count, avoid) {
  // helper not used externally
}

function buildSafeZone(server) {
  const z = server.zones.safe;
  const rnd = seededRand(1000 + server.id);
  const obstacles = [];
  const trees = [
    [250, 250, 1.3], [530, 185, 1.0], [2480, 200, 1.12], [2770, 250, 1.36], [200, 1940, 1.24], [500, 2030, 1.06],
    [2530, 2000, 1.12], [2820, 1910, 1.32], [1030, 185, 0.95], [2020, 185, 1.0], [150, 730, 1.0], [150, 1490, 1.05],
    [2860, 730, 1.0], [2860, 1490, 1.05], [770, 405, 0.9], [2250, 390, 0.95], [780, 1830, 0.95], [2250, 1830, 0.95],
    [2280, 1620, 0.8], [720, 1620, 0.8], [1850, 190, 0.85], [1150, 190, 0.85],
  ];
  trees.forEach(function (t, i) { obstacles.push({ type: 'tree', x: t[0], y: t[1], r: 34 * t[2], scale: t[2], seed: i + server.id * 13 }); });
  const rocks = [[900, 300, 0.9], [2100, 280, 0.9], [930, 1950, 1.0], [2080, 1960, 0.9], [280, 510, 0.8], [2730, 1710, 0.85], [2400, 1030, 0.8], [600, 1030, 0.8]];
  rocks.forEach(function (r) { obstacles.push({ type: 'rock', x: r[0], y: r[1], r: 26 * r[2], scale: r[2] }); });
  const bushes = [[1100, 1560, 0.95], [1900, 1560, 0.95], [1200, 440, 0.85], [1800, 440, 0.85], [700, 950, 0.95], [2300, 950, 0.95], [700, 1290, 0.9], [2300, 1320, 0.95], [420, 800, 0.85], [2600, 800, 0.85], [850, 1600, 0.8], [2150, 1600, 0.8]];
  bushes.forEach(function (b) { obstacles.push({ type: 'bush', x: b[0], y: b[1], r: 30 * b[2], scale: b[2] }); });

  const npcs = [
    { id: 'acc', kind: 'shop', x: 580, y: 600, name: '가야 보석상', role: '악세사리 상점', roleShort: '악세사리', color: '#a96bff', stall: '#7b4bd6', robe: '#8e5cf0', hair: '#2e2450' },
    { id: 'pot', kind: 'shop', x: 540, y: 1620, name: '초롱 약초방', role: '물약 상점', roleShort: '물약', color: '#ff9a3c', stall: '#e07a24', robe: '#ff9d4a', hair: '#5a2e12' },
    { id: 'pet', kind: 'shop', x: 2420, y: 600, name: '도담의 알 부화장', role: '펫 상점', roleShort: '펫', color: '#ff6fa5', stall: '#e0508a', robe: '#ff7fb2', hair: '#4a2038' },
    { id: 'quest', kind: 'quest', x: 2420, y: 1620, name: '수련장 안내원 강산', role: '퀘스트 · 전직 안내', roleShort: '퀘스트', color: '#3fa9f5', stall: '#2f7fd0', robe: '#4b9bf0', hair: '#1e3a5a' },
    { id: 'guide', kind: 'guide', x: 1500, y: 1660, name: '촌장 순덕', role: '수련광장 길잡이', roleShort: '길잡이', color: '#5bbf6a', stall: '#3f9e57', robe: '#6cc47a', hair: '#cfcfcf' },
  ];
  npcs.forEach(function (n) { obstacles.push({ type: 'npc', x: n.x, y: n.y + 6, r: 34 }); });

  const portals = [
    { id: 'normal', x: 1500, y: 150, to: 'normal', label: '안개 들판', sub: '일반 사냥터', color: '#57d06a' },
    { id: 'elite', x: 2870, y: 1100, to: 'elite', label: '봉황 골목', sub: '엘리트 사냥터', color: '#ff8a3c' },
    { id: 'boss', x: 130, y: 1100, to: 'boss', label: '수로왕릉 제단', sub: '보스 · 김수로왕', color: '#a35bff' },
    { id: 'pvp', x: 1500, y: 2070, to: 'pvp', label: '온라인 아레나', sub: 'PVP 대전', color: '#ff4f8a' },
    { id: 'final', x: 560, y: 1980, to: 'final', label: '김해구산중학교', sub: '최종 보스 · 극악', color: '#ff3b3b' },
  ];

  const dummies = [
    { uid: 'd1', x: 1280, y: 1000 }, { uid: 'd2', x: 1720, y: 1000 },
    { uid: 'd3', x: 1280, y: 1280 }, { uid: 'd4', x: 1720, y: 1280 },
  ].map(function (d) { return Object.assign({ wobble: 0, flash: 0, hp: 1, maxHp: 1, resetT: 0, pop: 0 }, d); });

  const flowers = [];
  for (let i = 0; i < 190; i++) {
    const fx = 60 + rnd() * (WORLD_W - 120), fy = 60 + rnd() * (WORLD_H - 120);
    if (fx > 980 && fx < 2020 && fy > 620 && fy < 1500) continue;
    flowers.push({ x: fx, y: fy, c: ['#ffd0e0', '#fff5a0', '#ffffff', '#ff9ac0', '#c9b8ff'][Math.floor(rnd() * 5)], s: 0.7 + rnd() * 0.6 });
  }
  const tufts = [];
  for (let i = 0; i < 520; i++) tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.7 + rnd() * 0.8, seed: rnd() });

  return {
    key: 'safe', kind: 'safe', serverId: server.id, name: z.name, subtitle: z.subtitle, w: WORLD_W, h: WORLD_H, theme: z,
    obstacles: obstacles, npcs: npcs, portals: portals, dummies: dummies, flowers: flowers, tufts: tufts,
    trainingRect: { x: 1000, y: 640, w: 1000, h: 840 }, playerSpawn: { x: 1500, y: 1100 }, arena: ARENA,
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
    playerSpawn = { x: cx, y: 1900 };
    portals = [{ id: 'back', x: cx, y: 2060, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }];
    bossSpawn = { x: cx, y: 830 };
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
      const px = cx + Math.cos(a) * 800, py = cy + Math.sin(a) * 560;
      if (py > 1640 && Math.abs(px - cx) < 200) continue;
      obstacles.push({ type: 'pillar', x: px, y: py, r: 36 }); props.push({ type: 'pillar', x: px, y: py });
    }
    for (let i = 0; i < 120; i++) props.push({ type: 'flower', x: rnd() * WORLD_W, y: rnd() * WORLD_H, c: '#7df2d0', s: 0.6 });
  } else {
    const isElite = kind === 'elite';
    playerSpawn = { x: cx, y: 1850 };
    portals = [{ id: 'back', x: cx, y: 2060, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }];
    const treeN = isElite ? 34 : 26;
    let tries = 0;
    while (obstacles.filter(function (o) { return o.type === 'tree'; }).length < treeN && tries < 500) {
      tries++;
      const tx = 110 + rnd() * (WORLD_W - 220), ty = 130 + rnd() * (WORLD_H - 420);
      if (Math.hypot(tx - cx, ty - cy) < 360) continue;
      if (Math.abs(tx - cx) < 200 && ty > 1550) continue;
      if (obstacles.some(function (o) { return Math.hypot(o.x - tx, o.y - ty) < 160; })) continue;
      const sc = 0.85 + rnd() * 0.55;
      obstacles.push({ type: 'tree', x: tx, y: ty, r: 32 * sc, scale: sc, seed: Math.floor(rnd() * 1000) });
    }
    for (let i = 0; i < 14; i++) {
      const rx = 150 + rnd() * (WORLD_W - 300), ry = 160 + rnd() * (WORLD_H - 440);
      if (obstacles.some(function (o) { return Math.hypot(o.x - rx, o.y - ry) < 140; })) continue;
      obstacles.push({ type: 'rock', x: rx, y: ry, r: 28, scale: 0.7 + rnd() * 0.5 });
    }
    for (let i = 0; i < 22; i++) {
      const bx = 150 + rnd() * (WORLD_W - 300), by = 160 + rnd() * (WORLD_H - 440);
      if (obstacles.some(function (o) { return Math.hypot(o.x - bx, o.y - by) < 110; })) continue;
      obstacles.push({ type: 'bush', x: bx, y: by, r: 28, scale: 0.8 + rnd() * 0.35 });
    }
    for (let i = 0; i < 46; i++) {
      const sx = 150 + rnd() * (WORLD_W - 300), sy = 150 + rnd() * (WORLD_H - 560);
      if (Math.abs(sx - cx) < 160 && sy > 1600) continue;
      if (obstacles.some(function (o) { return o.type !== 'bush' && Math.hypot(o.x - sx, o.y - sy) < 90; })) continue;
      spawns.push({ x: sx, y: sy });
    }
    const fc = ['#ffd0e0', '#fff5a0', '#ffffff', '#ff9ac0'];
    for (let i = 0; i < 130; i++) props.push({ type: 'flower', x: rnd() * WORLD_W, y: rnd() * WORLD_H, c: fc[Math.floor(rnd() * fc.length)], s: 0.7 + rnd() * 0.6 });
  }
  const tufts = [];
  for (let i = 0; i < 480; i++) tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.7 + rnd() * 0.8, seed: rnd() });
  return {
    key: kind, kind: kind, serverId: server.id, name: th.name,
    subtitle: kind === 'normal' ? '일반 사냥터' : kind === 'elite' ? '엘리트 사냥터' : '보스 사냥터',
    w: WORLD_W, h: WORLD_H, theme: th, obstacles: obstacles, props: props, flowers: [], tufts: tufts,
    portals: portals, playerSpawn: playerSpawn, bossSpawn: bossSpawn, spawns: spawns,
    arena: { x: cx, y: cy, rx: 900, ry: 640 },
  };
}

function buildFinalZone(server) {
  const th = FINAL_THEME;
  const rnd = seededRand(900 + server.id);
  const obstacles = [], props = [], tufts = [];
  const cx = ARENA.x, cy = ARENA.y;
  // school building (decor prop at top, collision approximated by row of pillars)
  props.push({ type: 'school', x: cx, y: 420, w: 1500, h: 470 });
  obstacles.push({ type: 'pillar', x: cx - 520, y: 560, r: 46 }, { type: 'pillar', x: cx + 520, y: 560, r: 46 });
  // desks / benches around arena
  [[900, 760], [2100, 760], [900, 1480], [2100, 1480]].forEach(function (d, i) { props.push({ type: 'desk', x: d[0], y: d[1], i: i }); });
  // fence posts & trees along edge
  for (let i = 0; i < 26; i++) {
    const tx = 140 + rnd() * (WORLD_W - 280), ty = 700 + rnd() * (WORLD_H - 900);
    if (Math.abs(tx - cx) < 950 || Math.abs(ty - cy) < 760) continue;
    if (obstacles.some(function (o) { return Math.hypot(o.x - tx, o.y - ty) < 150; })) continue;
    const sc = 0.8 + rnd() * 0.4;
    obstacles.push({ type: 'tree', x: tx, y: ty, r: 32 * sc, scale: sc, seed: Math.floor(rnd() * 1000) });
  }
  for (let i = 0; i < 320; i++) tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.6 + rnd() * 0.7, seed: rnd() });
  return {
    key: 'final', kind: 'final', serverId: server.id, name: '김해구산중학교', subtitle: '최종 결전지 · 극악 (Extreme)',
    w: WORLD_W, h: WORLD_H, theme: th, obstacles: obstacles, props: props, flowers: [], tufts: tufts,
    portals: [{ id: 'back', x: cx, y: 2060, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }],
    playerSpawn: { x: cx, y: 1900 }, bossSpawn: { x: cx, y: 700 }, spawns: [], arena: { x: cx, y: 1050, rx: 900, ry: 640 },
    school: { x: cx, y: 430, w: 1500, h: 480 }, final: true,
  };
}

function buildPvpZone(server) {
  const th = PVP_THEME;
  const obstacles = [], tufts = [];
  const cx = ARENA.x, cy = ARENA.y;
  [[880, 620], [2120, 620], [880, 1580], [2120, 1580]].forEach(function (p) { obstacles.push({ type: 'pillar', x: p[0], y: p[1], r: 38 }); });
  return {
    key: 'pvp', kind: 'pvp', serverId: server.id, name: '온라인 아레나', subtitle: 'PVP 대전 · ' + server.title + ' ' + server.name,
    w: WORLD_W, h: WORLD_H, theme: th, obstacles: obstacles, props: [], flowers: [], tufts: tufts,
    portals: [{ id: 'back', x: cx, y: 2060, to: 'safe', label: '수련광장', sub: '안전지대', color: '#57d06a', labelBelow: true }],
    playerSpawn: { x: cx, y: 1620 }, bossSpawn: { x: cx, y: 700 }, spawns: [], arena: { x: cx, y: cy, rx: 900, ry: 640 }, pvp: true,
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

const CHALLENGERS = [
  { name: '구산동의 검호', title: '들판의 지배자', nodeId: 'sword.magicLord', color: '#b06bff' },
  { name: '삼계동 번개술사', title: '벚꽃길의 마도사', nodeId: 'mage.archmage.grandSage', color: '#6fd6ff' },
  { name: '내외동 철벽', title: '시장길의 방패', nodeId: 'tank.ironKnight.steelFortress', color: '#8ea9ff' },
  { name: '봉황대 권법가', title: '질풍의 주먹', nodeId: 'fighter.martial.fistKing', color: '#ffc84a' },
  { name: '구지봉의 성기사', title: '황금 성광', nodeId: 'sword.paladin.holyKnight', color: '#ffd24a' },
  { name: '야간 자습 감독관', title: '구산중의 전설', nodeId: 'healer.battleSage.holyWarrior', color: '#ff8c5a' },
  { name: '가야의 후예', title: '금관의 수호자', nodeId: 'tank.guardian.fortressKeeper', color: '#58d68d' },
  { name: '수련장 선배', title: '초월의 경지', nodeId: 'fighter.berserker.bloodWarrior', color: '#ff2d55' },
];

/* NPC guide dialogues */
const GUIDE_LINES = [
  '어서 오게! 여기는 누구나 안전한 <b>김해 수련광장</b>일세. 몬스터는 절대 들어오지 못하지.',
  '가운데 <b>허수아비</b>를 때려 보게. 때릴수록 <b>누적 데미지</b>와 <b>DPS</b>가 올라간다네!',
  '포탈은 다섯 갈래라네. 일반 · 엘리트 · 보스(<b>수로왕릉 제단</b>) · <b>온라인 아레나(PVP)</b> · <b>김해구산중학교</b> 최종 결전지!',
  '<b>전직</b>은 Lv.20, 40, 60에 가능하고 최고 레벨은 <b>Lv.300</b>이라네. 안내원 강산이에게 물어보게!',
  '서버를 바꿔도 자네의 레벨 · 골드 · 장비 · 펫 · PVP 전적은 그대로 유지된다네. 마음 편히 다녀오게.',
];

const ADVICE_TIPS = [
  'Tip: 물약 버튼을 누르면 HP 물약을 바로 마실 수 있어요.',
  'Tip: 구르기 버튼을 누르면 잠깐 무적! 보스 공격을 피할 수 있어요.',
  'Tip: 설정에서 화면 모드(자동/세로/가로)와 BGM·효과음·이펙트 강도를 바꿀 수 있어요.',
  'Tip: 지도(M)를 열면 포탈 · NPC · 보스 위치를 한눈에 볼 수 있어요.',
  'Tip: 온라인 아레나에서 챌린저를 이기면 랭크 점수와 보상을 얻어요!',
];
