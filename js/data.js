/* =====================================================================
   리부트 김해 2025 — 데이터 파일
   오리지널 2D 탑다운 RPG · 맵 · NPC · 퀘스트 · 몬스터 · 아이템 · 대사
   모든 그래픽은 코드(Canvas)로 직접 그리고, 이야기와 이름도 직접 썼습니다.
   ===================================================================== */
(function () {
  'use strict';
  const RG = (window.RG = window.RG || {});

  RG.TILE = 32;

  /* ------------------------------------------------------------------
     팔레트 (지역별 색감)
     ------------------------------------------------------------------ */
  const PALETTES = {
    gusan: {
      sky: ['#aee2ff', '#e6f8ff'],
      ground: '#8fd06a', groundAlt: '#7cc15b', groundDot: '#a9e088', deco: '#ffe27a',
      path: '#e6c98f', pathAlt: '#d5b477',
      plaza1: '#d9cfb8', plaza2: '#c8bda4',
      water: '#47a6da', waterHi: '#a3dcf7', waterDeep: '#2e86bc', shore: '#eedfa8',
      treeTrunk: '#7d5433', treeLeaf: '#3c9550', treeLeaf2: '#5cba62', treeLeafHi: '#8ddc84',
      roof: '#cf5d46', roofAlt: '#b04632', roofLine: '#8e3626',
      wall: '#f6edda', wallAlt: '#e4d6ba', wallLine: '#bca98b', door: '#8c5c35', doorDark: '#664122',
      rock: '#9ba1a8', rockDark: '#71777e',
      mound: '#b8834f', moundAlt: '#9a6a3f',
      tallGrass: '#5cab52', tallGrass2: '#468f42',
      battleSky: ['#aee2ff', '#f2fbff'], battleGround: ['#9ad673', '#5cab52'],
      battleFar: '#6fbf68', battleAccent: '#3c9550'
    },
    bonghwang: {
      sky: ['#ffd7a1', '#fff0d6'],
      ground: '#c9bfa8', groundAlt: '#bdb29a', groundDot: '#d8cfbb', deco: '#ff8a7a',
      path: '#797c84', pathAlt: '#696c73',
      plaza1: '#dcd2be', plaza2: '#c9bea8',
      water: '#4f8fb8', waterHi: '#9cc8e4', waterDeep: '#356f95', shore: '#ded2b8',
      treeTrunk: '#6f4a2c', treeLeaf: '#c77b3a', treeLeaf2: '#dd9d4e', treeLeafHi: '#ecc07a',
      roof: '#b7473c', roofAlt: '#943229', roofLine: '#76251e',
      wall: '#f0e2cd', wallAlt: '#dcc9ab', wallLine: '#b39f80', door: '#6f4a2c', doorDark: '#4c311b',
      rock: '#9a9a9a', rockDark: '#6f6f6f',
      mound: '#a8845c', moundAlt: '#8a6845',
      tallGrass: '#8fa05c', tallGrass2: '#74874a',
      battleSky: ['#ffcf94', '#fff1dc'], battleGround: ['#c2b7a0', '#8a8070'],
      battleFar: '#9a8f7c', battleAccent: '#b7473c'
    },
    yeonji: {
      sky: ['#b9ecff', '#eafaff'],
      ground: '#8cd27e', groundAlt: '#7bc36e', groundDot: '#a6e298', deco: '#ff9fc0',
      path: '#e7d4b0', pathAlt: '#d4bf97',
      plaza1: '#e3d8c2', plaza2: '#d0c4ab',
      water: '#3fa7c9', waterHi: '#93e0ee', waterDeep: '#2b83a6', shore: '#f0e4b8',
      treeTrunk: '#765334', treeLeaf: '#3f9a68', treeLeaf2: '#5fbd7f', treeLeafHi: '#93dea3',
      roof: '#5f9e86', roofAlt: '#457a66', roofLine: '#366253',
      wall: '#f5ead8', wallAlt: '#e0d0b8', wallLine: '#b8a88f', door: '#7d5a3a', doorDark: '#5a4028',
      rock: '#9aa4a8', rockDark: '#70797c',
      mound: '#b08a5c', moundAlt: '#93704a',
      tallGrass: '#59a865', tallGrass2: '#458a52',
      battleSky: ['#b9ecff', '#f4fcff'], battleGround: ['#97d68c', '#58a967'],
      battleFar: '#66b57a', battleAccent: '#3fa7c9'
    },
    suro: {
      sky: ['#f3cfa6', '#fbeedd'],
      ground: '#a9c27e', groundAlt: '#9ab46f', groundDot: '#bfd596', deco: '#ffd36b',
      path: '#dfd0aa', pathAlt: '#cbb98d',
      plaza1: '#e2d8c8', plaza2: '#cfc4b1',
      water: '#4a9bc4', waterHi: '#9ad7ef', waterDeep: '#31789c', shore: '#ecdcae',
      treeTrunk: '#6b4a34', treeLeaf: '#b4584a', treeLeaf2: '#d1735a', treeLeafHi: '#e69a78',
      roof: '#5e447f', roofAlt: '#463063', roofLine: '#35244c',
      wall: '#f2e9db', wallAlt: '#ddd0bc', wallLine: '#b6a892', door: '#7a5233', doorDark: '#56371f',
      rock: '#9d9aa3', rockDark: '#74717a',
      mound: '#b07e50', moundAlt: '#916440',
      tallGrass: '#8aa45f', tallGrass2: '#718a4b',
      battleSky: ['#f0c796', '#fdf3e0'], battleGround: ['#c2b78f', '#8e815f'],
      battleFar: '#8f9a6a', battleAccent: '#5e447f'
    }
  };

  /* ------------------------------------------------------------------
     아이템
     ------------------------------------------------------------------ */
  const ITEMS = {
    water: { id: 'water', name: '생수', kind: 'consumable', healHp: 35, price: 20, icon: '💧',
      desc: '시원한 생수. HP를 35 회복한다.' },
    tea: { id: 'tea', name: '대나무차', kind: 'consumable', healMp: 15, price: 25, icon: '🍵',
      desc: '구산동 대나무잎으로 우린 차. MP를 15 회복한다.' },
    ade: { id: 'ade', name: '복분자 에이드', kind: 'consumable', healHp: 75, price: 50, icon: '🥤',
      desc: '새콤달콤한 특산 음료. HP를 75 회복한다.' },
    elixir: { id: 'elixir', name: '김해 활력 드링크', kind: 'consumable', healHp: 150, price: 120, icon: '⚡',
      desc: '온몸에 기운이 넘친다. HP를 150 회복한다.' },
    shard: { id: 'shard', name: '기억의 불씨', kind: 'key', icon: '🔥',
      desc: '가야 망령에게서 되찾은 불씨. 광장 중앙의 기억비에 돌려놓아야 한다.' },
    badge_gusan: { id: 'badge_gusan', name: '구산동 새싹 배지', kind: 'key', icon: '🌱',
      desc: '구산동 생태마을의 퀘스트를 완료했다는 증표.' },
    badge_bonghwang: { id: 'badge_bonghwang', name: '봉황 상회 배지', kind: 'key', icon: '🏮',
      desc: '봉황동 구도심의 퀘스트를 완료했다는 증표.' },
    badge_yeonji: { id: 'badge_yeonji', name: '연지 수호 배지', kind: 'key', icon: '⛲',
      desc: '연지공원 호수의 퀘스트를 완료했다는 증표.' },
    badge_suro: { id: 'badge_suro', name: '가야 수호 배지', kind: 'key', icon: '👑',
      desc: '수로왕릉 가야광장의 퀘스트를 완료했다는 증표.' }
  };

  const SHOPS = {
    gusan: { title: '잡화점 미소', items: ['water', 'tea', 'ade'] },
    bonghwang: { title: '미자네 분식 · 구멍가게', items: ['water', 'tea', 'ade', 'elixir'] }
  };

  /* ------------------------------------------------------------------
     필살기 (레벨이 오르면 차례로 해금)
     ------------------------------------------------------------------ */
  const SKILLS = [
    { id: 'freshSlash', name: '싱싱 베기', lvl: 1, mp: 6, type: 'attack', mult: 1.7, fx: 'leaf',
      desc: '싱싱한 기운을 담아 강하게 벤다.' },
    { id: 'healBreath', name: '회복의 숨결', lvl: 2, mp: 8, type: 'heal', healPct: 0.45, fx: 'heal',
      desc: '따뜻한 숨결로 최대 HP의 45%를 회복한다.' },
    { id: 'waveSlash', name: '물결 일섬', lvl: 4, mp: 12, type: 'attack', mult: 2.3, fx: 'wave',
      desc: '물결처럼 흐르는 일격을 날린다.' },
    { id: 'gimhaeFlame', name: '김해의 불꽃', lvl: 6, mp: 16, type: 'attack', mult: 2.9, fx: 'flame',
      desc: '김해의 온기를 불꽃으로 터뜨린다.' }
  ];

  /* ------------------------------------------------------------------
     몬스터 (정체·무관심·오염에서 태어난 존재들)
     ------------------------------------------------------------------ */
  const MONSTERS = {
    mistMole: {
      id: 'mistMole', name: '안개 두더지', kind: 'mole', zone: 'gusan', quest: 'gusan',
      hp: 24, atk: 8, def: 2, xp: 14, gold: 18, size: 0.62, bscale: 2.5,
      colors: { main: '#8d99a6', dark: '#5e6873', light: '#c2cbd6', accent: '#f2c9a0' },
      special: { name: '흙뿌리기', mult: 1.25, chance: 0.2 },
      desc: '회색 안개가 뭉쳐 두더지가 되었다. 수로를 파헤쳐 물길을 막는다.'
    },
    boar: {
      id: 'boar', name: '들풀 멧돼지', kind: 'boar', zone: 'gusan',
      hp: 34, atk: 11, def: 4, xp: 22, gold: 26, size: 0.72, bscale: 2.6,
      colors: { main: '#9b6b43', dark: '#6d4829', light: '#c99a6b', accent: '#f0e2c0' },
      special: { name: '돌진', mult: 1.3, chance: 0.25 },
      desc: '풀숲을 거칠게 헤집고 다니는 멧돼지. 왠지 신이 나 보인다.'
    },
    shadow: {
      id: 'shadow', name: '무기력 그림자', kind: 'shadow', zone: 'bonghwang', quest: 'bonghwang',
      hp: 40, atk: 13, def: 4, xp: 26, gold: 32, size: 0.75, bscale: 2.6,
      colors: { main: '#3c3a55', dark: '#232138', light: '#716fa0', accent: '#b7a6ff' },
      special: { name: '한숨', mult: 1.3, chance: 0.25 },
      desc: '"다 귀찮아…" 하고 중얼거리는 그림자. 가게 앞을 얼어붙게 만든다.'
    },
    robot: {
      id: 'robot', name: '칙칙 고물 로봇', kind: 'robot', zone: 'bonghwang',
      hp: 52, atk: 15, def: 7, xp: 34, gold: 40, size: 0.78, bscale: 2.6,
      colors: { main: '#8b8f7a', dark: '#5a5d4d', light: '#c3c7b0', accent: '#ffd447' },
      special: { name: '삐걱 펀치', mult: 1.25, chance: 0.2 },
      desc: '간판을 닦던 청소 로봇. 녹이 슬어 삐걱거린다.'
    },
    algae: {
      id: 'algae', name: '녹조 괴물', kind: 'algae', zone: 'yeonji', quest: 'yeonji',
      hp: 56, atk: 17, def: 6, xp: 40, gold: 48, size: 0.85, bscale: 2.8,
      colors: { main: '#5fa64a', dark: '#3c7a31', light: '#a7d67f', accent: '#d9f27e' },
      special: { name: '끈적 덩굴', mult: 1.3, chance: 0.25 },
      desc: '호수에 번진 녹조가 뭉쳐 태어났다. 물을 숨 막히게 한다.'
    },
    mosquito: {
      id: 'mosquito', name: '안개 모기', kind: 'mosquito', zone: 'yeonji',
      hp: 44, atk: 19, def: 4, xp: 36, gold: 42, size: 0.6, bscale: 2.4,
      colors: { main: '#6f7a92', dark: '#454e63', light: '#a8b3c9', accent: '#ff6b6b' },
      special: { name: '윙윙 돌진', mult: 1.35, chance: 0.25 },
      desc: '안개 속을 윙윙거리며 날아다닌다. 물가 산책객들의 골칫거리.'
    },
    wraith: {
      id: 'wraith', name: '가야 망령', kind: 'wraith', zone: 'suro', quest: 'suro',
      hp: 70, atk: 21, def: 8, xp: 52, gold: 60, size: 0.85, bscale: 2.8,
      colors: { main: '#7d5bb8', dark: '#4a3178', light: '#b79cf0', accent: '#ffe08a' },
      special: { name: '메아리 울림', mult: 1.3, chance: 0.25 },
      desc: '잊혀 가는 기억이 망령이 되어 광장을 떠돈다. 기억의 불씨를 지니고 있다.'
    },
    golem: {
      id: 'golem', name: '돌무지 골렘', kind: 'golem', zone: 'suro',
      hp: 88, atk: 23, def: 13, xp: 62, gold: 70, size: 0.95, bscale: 3.0,
      colors: { main: '#8c8b93', dark: '#5c5b63', light: '#bdbcc4', accent: '#9b7a4e' },
      special: { name: '돌덩이 내려치기', mult: 1.3, chance: 0.25 },
      desc: '왕릉 주변의 돌무지가 굳어 걸어 다닌다. 묵직한 주먹을 조심하자.'
    },
    boss: {
      id: 'boss', name: '망각의 대장', kind: 'boss', zone: 'suro', boss: true,
      hp: 190, atk: 24, def: 10, xp: 150, gold: 300, size: 1.35, bscale: 3.9,
      colors: { main: '#33294f', dark: '#1a142c', light: '#7b62c4', accent: '#ff5f5f' },
      special: { name: '망각의 안개', mult: 1.45, chance: 0.3 },
      desc: '"잊힌 것은 아름답다." 김해의 기억을 삼키려는 어둠의 우두머리.'
    }
  };

  /* ------------------------------------------------------------------
     퀘스트 (지역별 4개 · 완료할 때마다 김해 회복도 +25%)
     ------------------------------------------------------------------ */
  const QUESTS = {
    gusan: {
      id: 'gusan', zone: 'gusan', title: '마른 논에 다시 물을',
      giver: 'sunduk', giverName: '이장 순덕',
      monster: 'mistMole', monsterName: '안개 두더지', needKills: 3,
      objectiveId: 'g_spring', objectiveName: '샘터', objectiveVerb: '물을 긴다',
      objectiveHint: '동쪽 연못가 샘터로 가서 물을 긷자',
      objectiveDoneText: '샘터의 맑은 물을 떠서 수로에 부었다. 맑은 물이 논으로 흘러든다! 이장 순덕에게 보고하자.',
      reward: { xp: 90, gold: 300, item: 'badge_gusan', badgeName: '구산동 새싹 배지' },
      intro: [
        { s: '이장 순덕', t: '어서 오세요, 회복 요원님! 버스에서 내리자마자 안개가 이렇게 끼다니…' },
        { s: '이장 순덕', t: "마을 논에 물길이 끊겼어요. '안개 두더지'들이 수로를 파헤쳐 놓아서 샘터 물이 논으로 흐르질 않아요." },
        { s: '이장 순덕', t: '안개 두더지를 3마리 쫓아내고, 동쪽 연못가 샘터에서 물을 길어다 주세요. 잘 부탁해요!' }
      ],
      progress: [
        '안개 두더지들은 논두렁과 풀숲 근처를 어슬렁거려요. 안개가 뭉친 곳을 살펴보세요.',
        '두더지를 다 쫓아내면, 동쪽 연못가에 있는 샘터에서 물을 길어 오면 돼요.'
      ],
      ready: [
        '어머, 두더지들이 다 사라졌네요! 이제 동쪽 연못가 샘터에서 물을 길어 주세요.'
      ],
      turnIn: [
        '논에 다시 물이 차오르고 있어요! 보세요, 새싹이 고개를 들었어요!',
        '역시 회복 요원님이세요. 이 배지를 꼭 받으세요!'
      ],
      done: [
        '회복도가 25%나 올랐어요! 다음은 동쪽 봉황동 구도심의 안개가 심하다고 하니, 동쪽 길로 가 보세요.'
      ]
    },
    bonghwang: {
      id: 'bonghwang', zone: 'bonghwang', title: '불 꺼진 상가에 불을',
      giver: 'goman', giverName: '상인회장 고만수',
      monster: 'shadow', monsterName: '무기력 그림자', needKills: 3,
      objectiveId: 'b_lantern', objectiveName: '봉황 등불', objectiveVerb: '불을 붙인다',
      objectiveHint: '광장 남쪽의 봉황 등불에 불을 붙이자',
      objectiveDoneText: '봉황 등불에 불꽃이 번쩍이며 골목의 간판들이 하나둘 되살아난다. 상인회장 고만수에게 알리자.',
      reward: { xp: 150, gold: 450, item: 'badge_bonghwang', badgeName: '봉황 상회 배지' },
      intro: [
        { s: '상인회장 고만수', t: '쿨럭… 회복 요원이라고? 마침 잘 왔소. 이 골목 상가들을 한번 보시오.' },
        { s: '상인회장 고만수', t: "불이 꺼진 지 오래됐어요. '무기력 그림자'들이 가게마다 들러붙어 손님들의 발길을 끊고 있소." },
        { s: '상인회장 고만수', t: "그림자 3마리를 몰아내고, 광장 아래 '봉황 등불'에 다시 불을 밝혀 주시오!" }
      ],
      progress: [
        '골목 안쪽과 큰길가를 살펴보시오. 그림자들이 회색으로 뭉쳐 돌아다닐 거요.',
        '그림자를 다 몰아내면, 광장 남쪽에 서 있는 봉황 등불에 불을 지피면 되오.'
      ],
      ready: [
        '그림자들이 물러가는 게 느껴지는구려! 이제 광장 남쪽의 봉황 등불에 불을 밝혀 주시오.'
      ],
      turnIn: [
        '불이야! 불이야! 골목의 간판들이 하나둘 다시 빛나고 있소!',
        '고맙소, 요원! 이 배지는 봉황동 상인들의 마음이오.'
      ],
      done: [
        '봉황동 회복도 50%! 남쪽 길로 가면 수로왕릉 가야광장이 나오오. 그곳의 기억이 흐려지고 있다는 소문이 있소.'
      ]
    },
    yeonji: {
      id: 'yeonji', zone: 'yeonji', title: '호수에 숨을 불어넣어',
      giver: 'hanbyeol', giverName: '생태 해설사 한별',
      monster: 'algae', monsterName: '녹조 괴물', needKills: 3,
      objectiveId: 'y_fountain', objectiveName: '정화 분수', objectiveVerb: '분수를 가동한다',
      objectiveHint: '호수 안쪽 나무다리 끝의 정화 분수를 작동하자',
      objectiveDoneText: '정화 분수가 힘차게 물을 뿜어 올린다. 회색빛 호수에 다시 맑은 물결이 번진다! 한별에게 알리자.',
      reward: { xp: 200, gold: 600, item: 'badge_yeonji', badgeName: '연지 수호 배지' },
      intro: [
        { s: '생태 해설사 한별', t: '안녕하세요! 연지 호수를 보러 오셨나요? …아니, 회복 요원님이시군요!' },
        { s: '생태 해설사 한별', t: "호수가 '녹조 괴물' 때문에 숨을 못 쉬고 있어요. 물빛이 거의 회색이 되었어요." },
        { s: '생태 해설사 한별', t: "호숫가 녹조 괴물 3마리를 정화해 주시고, 호수 안쪽 산책 다리 끝에 있는 '정화 분수'를 켜 주세요!" }
      ],
      progress: [
        '녹조 괴물들은 물가와 풀숲에 붙어 있어요. 초록빛으로 부풀어 있으니 금방 찾을 수 있을 거예요.',
        '다 정화하셨다면, 동쪽 산책로에서 호수 안쪽으로 난 나무다리를 건너 정화 분수를 작동해 주세요.'
      ],
      ready: [
        '호수 물이 조금씩 맑아지고 있어요! 나무다리 끝의 정화 분수를 작동해 주세요.'
      ],
      turnIn: [
        '와아, 분수가 살아났어요! 호수가 반짝반짝 빛나요!',
        '연지 호수의 숨이 돌아왔어요. 이 배지를 받아 주세요!'
      ],
      done: [
        '회복도 75% 달성이에요! 동쪽 길로 가면 수로왕릉 가야광장이 나와요. 이제 마지막 한 곳만 남았네요!'
      ]
    },
    suro: {
      id: 'suro', zone: 'suro', title: '가야의 기억을 되살려',
      giver: 'seoha', giverName: '가야 수호자 김서하',
      monster: 'wraith', monsterName: '가야 망령', needKills: 3,
      objectiveId: 's_memorial', objectiveName: '기억비', objectiveVerb: '기억의 불씨를 돌려놓는다',
      objectiveHint: '광장 중앙의 기억비에 기억의 불씨를 돌려놓자',
      objectiveDoneText: '',
      reward: { xp: 300, gold: 800, item: 'badge_suro', badgeName: '가야 수호 배지' },
      intro: [
        { s: '가야 수호자 김서하', t: '…여기까지 오셨군요, 요원님. 이곳은 수로왕릉과 가야광장. 김해의 뿌리가 잠들어 있는 곳이지요.' },
        { s: '가야 수호자 김서하', t: "하지만 '가야 망령'들이 광장을 떠돌며 '기억의 불씨'를 빼앗아 갔어요. 불씨가 없으면 김해의 기억은 영영 흐려집니다." },
        { s: '가야 수호자 김서하', t: "가야 망령 3마리를 정화해 불씨를 되찾아 주세요. 그다음 광장 한가운데 '기억비'에 돌려놓아야 해요." }
      ],
      progress: [
        '가야 망령들은 보랏빛 불꽃처럼 떠다닙니다. 광장 주변과 왕릉 둘레를 살펴보세요.',
        '불씨를 모두 모았다면, 광장 중앙에 우뚝 선 기억비에 불씨를 돌려놓아 주세요.'
      ],
      ready: [
        '불씨가 세 개나 모였군요! 어서 광장 중앙의 기억비로 가져가세요.'
      ],
      turnIn: [
        '빛이… 빛이 돌아왔습니다! 광장 가득 가야의 기억이 피어오르네요.',
        '요원님, 김해의 회복도가 마침내 100%에 도달했습니다!'
      ],
      done: [
        "필요하시면 기억비에서 언제든 '김해의 노래'를 다시 들을 수 있어요."
      ],
      memorialLines: [
        { s: '', t: '기억의 불씨 세 개가 기억비에 닿자, 광장에 검은 소용돌이가 일어난다!' },
        { s: '???', t: '…감히 잊힌 것을 되살리려 하는가. 나는 망각의 대장. 이 도시의 기억을 삼켜 주마!' }
      ],
      bossWinLines: [
        { s: '', t: '망각의 대장이 흩어지며 기억비에 황금빛이 번진다. 김해의 기억이 되살아났다!' },
        { s: '', t: '가야 수호자 서하에게 알리자.' }
      ]
    }
  };

  /* ------------------------------------------------------------------
     지역(NPC · 오브젝트 · 포탈 · 몬스터 스폰)
     ------------------------------------------------------------------ */
  const LOOK = {
    player: { skin: '#f4cba6', hair: '#2f2a3a', shirt: '#22a6a0', shirt2: '#1a8580', bottom: '#2c3b57', accent: '#ffd447' }
  };

  const ZONES = {
    /* ===================== 1. 구산동 생태마을 ===================== */
    gusan: {
      id: 'gusan', name: '구산동 생태마을', subtitle: '논과 샘터가 있는 초록 마을',
      palette: PALETTES.gusan,
      rows: [
        'tttttttttttttttttttttttttttttttttttttttt',
        'tttttttttttttttttttttttttttttttttttttttt',
        'ttggggggggggggggggggggggggggggggggggggtt',
        'ttggrrrrrggggggggggggggggggrrrrrrrggggtt',
        'ttggrrrrrggggggggggggggggggrrrrrrrggggtt',
        'ttgghhdhhgggggggggggggggggghhhdhhhggggtt',
        'ttgsssssssgggggpggggggggggghhhhhhhggggtt',
        'ttgsssssssgggggpggggggggggggggggggggggtt',
        'ttgsssssssppppppppppppppppppppppppppggtt',
        'ttfggggggggfgpgggggggggggggggggggggpfgtt',
        'ttfcccgggggggpgggggggfggggggggfggggpggtt',
        'ttgcccgggggggpggggggggtttggggggggggpggtt',
        'ttgggggggggggpggggggggtgtggggggggggppppp',
        'ttgggggggggggpgggggggggggggggggwwwwgpppp',
        'ttgwwwwwwwwwgpgggggggggggggggggwwwwgggtt',
        'ttgwwwwwwwwwgpgggggggggggggggggwwwwgggtt',
        'ttgggggggggggpggtttgggggggggggggggggggtt',
        'ttgwwwwwwwwwgpgggtgggggggggggggggccccgtt',
        'ttgwwwwwwwwwgpgggggggggggggggggggccccgtt',
        'ttgggggggggggpggggggggggccctttgggccccgtt',
        'ttgggggggggggpggggggggggccccttggggggggtt',
        'ttgfgggggggggpgfggggggggcccccgggfgggggtt',
        'ttggggggfggggpggggggggggggggggggggggggtt',
        'ttggtggggggggpggggggtgggggggtgggggtgggtt',
        'ttggggggggggpppgggggggggggggggggggggggtt',
        'ttttttttttttpppttttttttttttttttttttttttt'
      ],
      spawnPoint: { x: 6, y: 7, dir: 'down' },
      respawn: { x: 6, y: 7 },
      npcs: [
        { id: 'sunduk', name: '이장 순덕', role: 'giver', x: 6, y: 6, dir: 'down',
          look: { skin: '#f2c9a0', hair: '#d8d5dd', shirt: '#7a5fa0', shirt2: '#5e4682', bottom: '#4b3a66', accent: '#ffe27a', hairStyle: 'bun' } },
        { id: 'miso', name: '잡화점 미소', role: 'shop', shopId: 'gusan', x: 16, y: 6, dir: 'down',
          look: { skin: '#f7d3b0', hair: '#6b3f2a', shirt: '#e8755a', shirt2: '#c25a43', bottom: '#3f5d7a', accent: '#fff' }, lines: ['어서 오세요! 생수랑 대나무차, 복분자 에이드 다 있어요!'] },
        { id: 'junhyeok', name: '꼬마 준혁', role: 'flavor', x: 12, y: 15, dir: 'left',
          look: { skin: '#f6d2ac', hair: '#2d2a33', shirt: '#ffd447', shirt2: '#e0b22e', bottom: '#3b6ea5', accent: '#fff', small: true },
          lines: ['저기 논두렁에 회색 두더지가 뿅뿅 나타나요!', '이장 할머니가 동쪽 연못가 샘터에서 물을 긷는다고 하셨어요!'],
          linesDone: ['논에 다시 물이 찼어요! 개구리가 돌아왔어요!'] },
        { id: 'raon', name: '해설사 라온', role: 'flavor', x: 20, y: 9, dir: 'down',
          look: { skin: '#f4cfa8', hair: '#4a3326', shirt: '#3d8f6e', shirt2: '#2d6f54', bottom: '#3a3f52', accent: '#d9f27e' },
          lines: ['동쪽 길로 가면 봉황동 구도심, 남쪽 길로 가면 연지공원 호수가 나와요.', '네 곳이 둥글게 이어져 있어요 — 구산동 · 봉황동 · 수로왕릉 · 연지공원!'],
          linesDone: ['마을이 살아나니 걷는 사람도 늘었어요. 고마워요, 요원님!'] }
      ],
      objects: [
        { id: 'g_spring', kind: 'spring', x: 32, y: 12, name: '샘터', solid: true },
        { id: 'g_bench', kind: 'bench', x: 2, y: 7, name: '마을 회관 평상', solid: true, rest: true, restText: '마을 회관 평상에 앉아 잠시 숨을 돌렸다.' },
        { id: 'g_sign', kind: 'sign', x: 10, y: 9, name: '안내판', solid: true,
          text: ['구산동 생태마을 — 논과 샘터의 마을', '동쪽: 봉황동 구도심 / 남쪽: 연지공원 호수'] },
        { id: 'g_chest1', kind: 'chest', x: 36, y: 3, name: '낡은 상자', solid: true, loot: { item: 'water', n: 1 } },
        { id: 'g_chest2', kind: 'chest', x: 30, y: 22, name: '낡은 상자', solid: true, loot: { item: 'tea', n: 1 } },
        { id: 'g_chest3', kind: 'chest', x: 4, y: 22, name: '낡은 상자', solid: true, loot: { gold: 40 } },
        { id: 'g_lamp1', kind: 'lamp', x: 12, y: 9, solid: true },
        { id: 'g_lamp2', kind: 'lamp', x: 18, y: 9, solid: true },
        { id: 'g_lamp3', kind: 'lamp', x: 24, y: 9, solid: true },
        { id: 'g_lamp4', kind: 'lamp', x: 30, y: 9, solid: true },
        { id: 'g_lamp5', kind: 'lamp', x: 36, y: 11, solid: true }
      ],
      portals: [
        { id: 'g_to_b', to: 'bonghwang', rect: [38, 12, 39, 13], spawn: { x: 3, y: 13, dir: 'right' }, label: '봉황동 구도심', arrow: 'right' },
        { id: 'g_to_y', to: 'yeonji', rect: [12, 25, 14, 25], spawn: { x: 13, y: 23, dir: 'up' }, label: '연지공원 호수', arrow: 'down' }
      ],
      spawns: [
        { enemy: 'mistMole', x: 8, y: 20 }, { enemy: 'mistMole', x: 20, y: 16 },
        { enemy: 'mistMole', x: 26, y: 15 }, { enemy: 'mistMole', x: 30, y: 20 },
        { enemy: 'boar', x: 33, y: 12 }, { enemy: 'boar', x: 24, y: 21 }
      ]
    },

    /* ===================== 2. 봉황동 구도심 ===================== */
    bonghwang: {
      id: 'bonghwang', name: '봉황동 구도심', subtitle: '골목 상가와 봉황 등불의 거리',
      palette: PALETTES.bonghwang,
      rows: [
        'tttttttttttttttttttttttttttttttttttttttt',
        'tttttttttttttttttttttttttttttttttttttttt',
        'ttggggggggggggggggggggggggggggggggggggtt',
        'ttggrrrrrrrgggrrrrrrggggrrrrrrrgggggggtt',
        'ttggrrrrrrrgggrrrrrrggggrrrrrrrgggggggtt',
        'ttgghhhhhhhggghhhhhhgggghhhhhhhgggggggtt',
        'ttgghhhdhhhggghhdhhhgggghhdhhdhgggggggtt',
        'ttgggggpggggggggpgggggggggpggpggggggggtt',
        'ttgggggpggggggggpggggggtggpggpgggtggggtt',
        'ttgggggpgtggggggpgggggfgtgpfgpggggtgggtt',
        'ttgggggpgggtggggpgggggggggpggpggggffggtt',
        'ttgggggpggggggggpssssssgggpggpggggggtgtt',
        'ttgggggpggggggggpssssssgggpggpggggggggtt',
        'pppppppppppppppppssssssppppppppppppppptt',
        'pppppppppppppppppssssssppppppppppppppptt',
        'ttgggggpgtgggggggssssssggggggpggrrrrrgtt',
        'ttrrrrrpggggtggfgssssssgfggggpggrrrrrgtt',
        'ttrrrrrpgggggtgggggppggggggggpgghhhhhgtt',
        'tthhhhhpgggggggggggppggggggggpgghhdhhgtt',
        'tthhdhhpgggggggggggppggggggggpggggggggtt',
        'ttgggfgggggggggggggppggggggggprrrrrrggtt',
        'ttggggggtcccfcgggtgppgtggggggprrrrrrggtt',
        'ttgggggggcccccgggggppggtgggggphhhhhhtgtt',
        'ttgggggggggggggggggppggggggggphhdhhhggtt',
        'ttgggggggggggggggggppgggggggggggggggggtt',
        'tttttttttttttttttttppttttttttttttttttttt'
      ],
      spawnPoint: { x: 3, y: 13, dir: 'right' },
      respawn: { x: 18, y: 12 },
      npcs: [
        { id: 'goman', name: '상인회장 고만수', role: 'giver', x: 18, y: 11, dir: 'down',
          look: { skin: '#eec39a', hair: '#9a9aa2', shirt: '#8a5a44', shirt2: '#6d4433', bottom: '#3a3540', accent: '#ffd447', hairStyle: 'cap' } },
        { id: 'mija', name: '분식집 미자', role: 'restshop', shopId: 'bonghwang', x: 17, y: 7, dir: 'down',
          look: { skin: '#f7d3b0', hair: '#4e3122', shirt: '#e2a03f', shirt2: '#c2832b', bottom: '#7a3d3d', accent: '#fff', hairStyle: 'bun' },
          lines: ['어머, 지쳐 보이네! 따뜻한 국물 라면 한 그릇 먹고 갈래?', '물건도 팔고 있으니 편하게 둘러봐.'] },
        { id: 'doyun', name: '청년 도윤', role: 'flavor', x: 13, y: 12, dir: 'down',
          look: { skin: '#f4cfa8', hair: '#2e2a36', shirt: '#4d7fc4', shirt2: '#3a63a0', bottom: '#2f3446', accent: '#fff' },
          lines: ['버스 정류장 옆에서 작은 가게를 준비하고 있어요.', "봉황 등불에 불이 들어오면 골목에 사람들이 다시 모일 것 같아요! 수로왕릉 쪽 '기억의 불씨' 이야기도 들어 보세요."],
          linesDone: ['간판 불이 다시 켜졌어요! 오늘은 손님이 많을 것 같아요.'] }
      ],
      objects: [
        { id: 'b_lantern', kind: 'lantern', x: 20, y: 15, name: '봉황 등불', solid: true },
        { id: 'b_bus', kind: 'sign', x: 11, y: 12, name: '버스 정류장', solid: true,
          text: ['봉황동 버스 정류장 — 시내 순환 버스가 하루에 세 번 다닌다.'] },
        { id: 'b_arch', kind: 'sign', x: 24, y: 12, name: '봉황시장 입구', solid: true,
          text: ['봉황시장 — 오래된 골목 시장. 저녁이면 등불이 가득했었다.'] },
        { id: 'b_chest1', kind: 'chest', x: 33, y: 3, name: '낡은 상자', solid: true, loot: { item: 'ade', n: 1 } },
        { id: 'b_chest2', kind: 'chest', x: 3, y: 22, name: '낡은 상자', solid: true, loot: { gold: 60 } },
        { id: 'b_chest3', kind: 'chest', x: 37, y: 21, name: '낡은 상자', solid: true, loot: { item: 'water', n: 2 } },
        { id: 'b_lamp1', kind: 'lamp', x: 5, y: 12, solid: true },
        { id: 'b_lamp2', kind: 'lamp', x: 10, y: 12, solid: true },
        { id: 'b_lamp3', kind: 'lamp', x: 24, y: 15, solid: true },
        { id: 'b_lamp4', kind: 'lamp', x: 31, y: 12, solid: true },
        { id: 'b_lamp5', kind: 'lamp', x: 36, y: 12, solid: true }
      ],
      portals: [
        { id: 'b_to_g', to: 'gusan', rect: [0, 13, 1, 14], spawn: { x: 36, y: 12, dir: 'left' }, label: '구산동 생태마을', arrow: 'left' },
        { id: 'b_to_s', to: 'suro', rect: [19, 25, 20, 25], spawn: { x: 19, y: 2, dir: 'down' }, label: '수로왕릉 가야광장', arrow: 'down' }
      ],
      spawns: [
        { enemy: 'shadow', x: 10, y: 15 }, { enemy: 'shadow', x: 23, y: 15 },
        { enemy: 'shadow', x: 27, y: 21 }, { enemy: 'shadow', x: 14, y: 22 },
        { enemy: 'robot', x: 33, y: 12 }, { enemy: 'robot', x: 5, y: 10 }
      ]
    },

    /* ===================== 3. 연지공원 호수 ===================== */
    yeonji: {
      id: 'yeonji', name: '연지공원 호수', subtitle: '호수와 정화 분수가 있는 공원',
      palette: PALETTES.yeonji,
      rows: [
        'tttttttttttttttttttppttttttttttttttttttt',
        'tttttttttttttttttttppttttttttttttttttttt',
        'ttgggggggggggggggggppffggggggggggfggggtt',
        'ttggggtgtgggtggtgggppggggggrrrrrrgtgggtt',
        'ttgggggtgggggtgggggppggggggrrrrrrgggtgtt',
        'ttgggggggggfggggtgfppgggggfhhhdhhggtggtt',
        'ttgpppppppppppppppppppppppppppppppppfgtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggggggggggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggrrrrrgggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggrrrrrgggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpgggghhdhhgggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpgggghhhhhgggtt',
        'ttgpawwwwwwwwwwwwsswwwwwwptgtgggpgggggpp',
        'ttgpawwwwwwwwwwwwssbbbbbbpggggggpgtgggpp',
        'ttgpawwwwwwwwwwwwsswwwwwwpggggggpggtggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggggpgggggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpgtgtggptggggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggggpgggggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggggpgggggtt',
        'ttgpawwwwwwwwwwwwwwwwwwwwpggggggpgggggtt',
        'ttgpaaaaaaaaaaaaaaaaaaaaapggggggpgggggtt',
        'ttgpggggtgggtgggtggggtfggpgggtgfpgggggtt',
        'ttgppppppppppppppppppppppppppppppppppgtt',
        'ttggggtccccgtgggggtgcccctgggggtggggtggtt',
        'ttggggggggggggggggggggggggggggggggggggtt',
        'tttttttttttttttttttttttttttttttttttttttt'
      ],
      spawnPoint: { x: 19, y: 2, dir: 'down' },
      respawn: { x: 20, y: 5 },
      npcs: [
        { id: 'hanbyeol', name: '생태 해설사 한별', role: 'giver', x: 22, y: 5, dir: 'down',
          look: { skin: '#f7d3b0', hair: '#3b2c40', shirt: '#3fa7c9', shirt2: '#2c84a2', bottom: '#39506e', accent: '#ffe08a', hairStyle: 'long' } },
        { id: 'yujin', name: '사진가 유진', role: 'flavor', x: 28, y: 15, dir: 'down',
          look: { skin: '#f2c9a0', hair: '#5a3d2b', shirt: '#7f6bbf', shirt2: '#61509b', bottom: '#31344a', accent: '#fff' },
          lines: ['이 호수가 맑아지면 어떤 색으로 찍힐까요?', '나무다리 끝에 정화 분수가 있어요. 분수가 돌면 호수 전체가 살아난다고 해요.'],
          linesDone: ['보세요, 호수 색이 다시 파래졌어요! 한 장 찍어 드릴게요.'] },
        { id: 'sunja', name: '산책객 순자', role: 'flavor', x: 31, y: 7, dir: 'left',
          look: { skin: '#f0c59c', hair: '#cfcfd6', shirt: '#b05a7a', shirt2: '#8f4662', bottom: '#4c4358', accent: '#fff', hairStyle: 'bun' },
          lines: ['정자에 앉아 호수를 보면 마음이 편해져요. 요즘은 물이 칙칙해서 속상했지…'],
          linesDone: ['호수가 다시 맑아져서 좋구먼! 젊은 친구, 고마워.'] },
        { id: 'hajun', name: '꼬마 하준', role: 'flavor', x: 9, y: 5, dir: 'down',
          look: { skin: '#f6d2ac', hair: '#2d2a33', shirt: '#ff9f5a', shirt2: '#e07f3a', bottom: '#3b6ea5', accent: '#fff', small: true },
          lines: ['오리 가족이 호수에 돌아오면 좋겠어요…'],
          linesDone: ['오리가 돌아왔어요! 물이 반짝반짝해요!'] }
      ],
      objects: [
        { id: 'y_fountain', kind: 'fountain', x: 17, y: 12, name: '정화 분수', solid: true },
        { id: 'y_bench1', kind: 'bench', x: 26, y: 5, name: '호숫가 벤치', solid: true, rest: true, restText: '벤치에 앉아 호수 바람을 쐬었다.' },
        { id: 'y_bench2', kind: 'bench', x: 35, y: 21, name: '호숫가 벤치', solid: true, rest: true, restText: '벤치에 앉아 호수 바람을 쐬었다.' },
        { id: 'y_sign', kind: 'sign', x: 18, y: 5, name: '연지공원 안내도', solid: true,
          text: ['연지공원 — 김해 시민의 호수 공원. 호수 둘레를 따라 산책로가 이어진다.', '나무다리 끝에 정화 분수가 있다.'] },
        { id: 'y_chest1', kind: 'chest', x: 36, y: 3, name: '낡은 상자', solid: true, loot: { item: 'ade', n: 1 } },
        { id: 'y_chest2', kind: 'chest', x: 5, y: 23, name: '낡은 상자', solid: true, loot: { item: 'tea', n: 1 } },
        { id: 'y_chest3', kind: 'chest', x: 23, y: 20, name: '물가의 상자', solid: true, loot: { gold: 80 } },
        { id: 'y_lamp1', kind: 'lamp', x: 10, y: 5, solid: true },
        { id: 'y_lamp2', kind: 'lamp', x: 24, y: 5, solid: true },
        { id: 'y_lamp3', kind: 'lamp', x: 34, y: 5, solid: true },
        { id: 'y_lamp4', kind: 'lamp', x: 10, y: 21, solid: true },
        { id: 'y_lamp5', kind: 'lamp', x: 20, y: 21, solid: true },
        { id: 'y_lamp6', kind: 'lamp', x: 28, y: 21, solid: true }
      ],
      portals: [
        { id: 'y_to_g', to: 'gusan', rect: [19, 0, 20, 1], spawn: { x: 13, y: 23, dir: 'up' }, label: '구산동 생태마을', arrow: 'up' },
        { id: 'y_to_s', to: 'suro', rect: [38, 12, 39, 13], spawn: { x: 2, y: 12, dir: 'right' }, label: '수로왕릉 가야광장', arrow: 'right' }
      ],
      spawns: [
        { enemy: 'algae', x: 8, y: 20 }, { enemy: 'algae', x: 14, y: 21 },
        { enemy: 'algae', x: 27, y: 14 }, { enemy: 'algae', x: 34, y: 18 },
        { enemy: 'mosquito', x: 7, y: 2 }, { enemy: 'mosquito', x: 33, y: 20 }, { enemy: 'mosquito', x: 35, y: 10 }
      ]
    },

    /* ===================== 4. 수로왕릉 가야광장 ===================== */
    suro: {
      id: 'suro', name: '수로왕릉 가야광장', subtitle: '가야의 기억이 잠든 광장',
      palette: PALETTES.suro,
      rows: [
        'tttttttttttttttttttppttttttttttttttttttt',
        'tttttttttttttttttttppttttttttttttttttttt',
        'ttgggggggggggggggggppgggggggggggggggggtt',
        'ttgggggtggpppppppppppppppppppprrrrrrggtt',
        'ttggtgggggpggggmmmmmmmmmmggggprrrrrrtgtt',
        'ttggggggggpgtmmmmmmmmmmmmmmggphhhhhhggtt',
        'ttggggggggpgmtmmmmmmmmmmmmmmgphhdhhhggtt',
        'ttggggggggpgmmmmmmmmmmmmmmmmgpggggggggtt',
        'ttggggggggpgmmmmmmmmmmmmmmmmgpggggggggtt',
        'ttggtgggtgpgmmmmmmmmmmmmmmmmgpgggtggggtt',
        'ttggggggggpggmmmmmmmmmmmmmmggpgggggtggtt',
        'ttggggggggpggggmmmmmmmmmmggggpggggggggtt',
        'pppppppppppggggggfgggggfgggggpggfgggggtt',
        'pppppppppppggggggggggggggggggpggggtgggtt',
        'ttggggfgggppppppppppppppppppppggggggggtt',
        'ttggggggggpggfgsssssssssssgfgpggtgggggtt',
        'ttgrrrrrrgpggggsssssssssssgggpggggtgggtt',
        'ttgrrrrrrgpggggsssssssssssgggpggggggggtt',
        'ttghhhhhhgpggggsssssssssssgggpggggggggtt',
        'ttghhdhhhgpggggsssssssssssgggpgggccccgtt',
        'ttggggggggpggggsssssssssssgggpgggccccgtt',
        'ttggggggggpggfgsssssssssssgfgpgggccccgtt',
        'ttggtgggggpggggggggggggggggggpgggggtggtt',
        'ttgggggtggppppppppppppppppppppggggggggtt',
        'ttggggggggggggtgggggggtgggggggtggggtggtt',
        'tttttttttttttttttttttttttttttttttttttttt'
      ],
      spawnPoint: { x: 19, y: 2, dir: 'down' },
      respawn: { x: 20, y: 18 },
      mound: { cx: 640, cy: 256, rx: 256, ry: 126 },
      npcs: [
        { id: 'seoha', name: '가야 수호자 김서하', role: 'giver', x: 20, y: 19, dir: 'up',
          look: { skin: '#f4cfa8', hair: '#241f2e', shirt: '#5e447f', shirt2: '#463063', bottom: '#2c2438', accent: '#ffd36b', hairStyle: 'long' } },
        { id: 'dongha', name: '장인 동하', role: 'flavor', x: 9, y: 19, dir: 'right',
          look: { skin: '#eec39a', hair: '#3a2c24', shirt: '#8a6a4a', shirt2: '#6d5137', bottom: '#3a3540', accent: '#ffd36b', hairStyle: 'cap' },
          lines: ['수로왕릉은 김해 사람들의 마음속에 살아 있어요. 망령들에게 기억을 빼앗기지 않아야 하는데…', '광장 중앙의 기억비에 불씨를 돌려놓으면 기억이 되살아난다고 전해집니다.'],
          linesDone: ['이거야! 기억비가 빛나니 광장 전체가 살아났어요!'] }
      ],
      objects: [
        { id: 's_memorial', kind: 'memorial', x: 20, y: 17, name: '기억비', solid: true },
        { id: 's_sign1', kind: 'sign', x: 17, y: 12, name: '수로왕릉 안내판', solid: true,
          text: ['수로왕릉 — 가야의 시조 수로왕의 능. 오래도록 김해 사람들의 마음과 함께했다.'] },
        { id: 's_sign2', kind: 'sign', x: 23, y: 12, name: '기억비 안내판', solid: true,
          text: ['기억비 — 김해의 기억을 새긴 비. 기억의 불씨를 돌려놓으면 황금빛으로 빛난다고 전해진다.'] },
        { id: 's_bench', kind: 'bench', x: 30, y: 14, name: '가야광장 쉼터', solid: true, rest: true, restText: '가야광장 쉼터 나무 의자에 앉았다.' },
        { id: 's_chest1', kind: 'chest', x: 35, y: 9, name: '낡은 상자', solid: true, loot: { item: 'elixir', n: 1 } },
        { id: 's_chest2', kind: 'chest', x: 4, y: 21, name: '낡은 상자', solid: true, loot: { item: 'ade', n: 1 } },
        { id: 's_chest3', kind: 'chest', x: 36, y: 17, name: '낡은 상자', solid: true, loot: { gold: 100 } },
        { id: 's_lamp1', kind: 'lamp', x: 14, y: 16, solid: true },
        { id: 's_lamp2', kind: 'lamp', x: 26, y: 16, solid: true },
        { id: 's_lamp3', kind: 'lamp', x: 14, y: 20, solid: true },
        { id: 's_lamp4', kind: 'lamp', x: 26, y: 20, solid: true },
        { id: 's_lamp5', kind: 'lamp', x: 12, y: 2, solid: true },
        { id: 's_lamp6', kind: 'lamp', x: 27, y: 2, solid: true }
      ],
      portals: [
        { id: 's_to_b', to: 'bonghwang', rect: [19, 0, 20, 1], spawn: { x: 19, y: 23, dir: 'up' }, label: '봉황동 구도심', arrow: 'up' },
        { id: 's_to_y', to: 'yeonji', rect: [0, 12, 1, 13], spawn: { x: 36, y: 12, dir: 'left' }, label: '연지공원 호수', arrow: 'left' }
      ],
      spawns: [
        { enemy: 'wraith', x: 6, y: 8 }, { enemy: 'wraith', x: 32, y: 10 },
        { enemy: 'wraith', x: 22, y: 22 }, { enemy: 'wraith', x: 17, y: 22 },
        { enemy: 'golem', x: 33, y: 22 }, { enemy: 'golem', x: 13, y: 17 }
      ]
    }
  };

  RG.DATA = {
    PALETTES, ITEMS, SHOPS, SKILLS, MONSTERS, QUESTS, ZONES, LOOK,
    QUEST_ORDER: ['gusan', 'bonghwang', 'yeonji', 'suro'],
    ZONE_NAMES: { gusan: '구산동 생태마을', bonghwang: '봉황동 구도심', yeonji: '연지공원 호수', suro: '수로왕릉 가야광장' },
    INTRO_LINES: [
      { s: '', t: "2025년, 김해. 도시의 온기가 하나둘 식어가고, 사람들의 관심이 멀어질수록 '정체의 안개'가 거리를 집어삼킨다." },
      { s: '', t: "낡은 버스에서 내린 당신은 손에 쥔 배지 하나를 발견한다. '김해 회복 요원 — 제1호'." },
      { s: '', t: '안개 너머에서 도시의 네 곳이 당신을 부르고 있다. 구산동, 봉황동, 연지공원, 그리고 수로왕릉.' },
      { s: '', t: "지역마다 하나씩 퀘스트를 완료해 '김해 회복도'를 100%로 되돌리고, 죽어가는 김해에 다시 숨을 불어넣어라!" }
    ],
    ENDING: {
      title: '리부트 김해 — 완성!',
      story: '잿빛 안개가 걷히고, 구산동 논에는 새싹이 돋아났다. 봉황동 골목에는 등불이 켜졌고, 연지 호수에는 맑은 물결이 돌았으며, 가야광장에는 옛 기억이 꽃처럼 피어올랐다. 죽어가던 김해에 다시 숨이 불어넣어졌다. — 회복도 100%. 도시는 다시, 살아난다.'
    },
    HELP_LINES: [
      '이동: PC — 방향키 / WASD, 모바일 — 화면 아래 방향 패드',
      '조사·대화·확인: Space / Enter / E, 모바일 — A 버튼',
      '메뉴(퀘스트·가방·저장): Esc / M, 모바일 — 메뉴 버튼',
      '몬스터에게 닿으면 턴제 배틀이 시작됩니다. 공격 · 필살기 · 아이템 · 도망 중에 골라 보세요.',
      '각 지역의 의뢰인(NPC)을 만나 퀘스트를 받고, 몬스터를 처치한 뒤 목표물을 조사하고 돌아오면 회복도가 25%씩 오릅니다!'
    ]
  };
})();
