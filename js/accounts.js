/* =========================================================================
   리부트 김해 v6 — accounts.js
   다중 계정 저장소 (학번 / 이름 / 비밀번호) — localStorage + Firebase RTDB 동기화
   · CFG.FIREBASE_URL 이 설정되면 /accounts/{학번}.json 으로 기기 간 계정 동기화
   · 중복 확인(학번 · 이름)은 Firebase /accounts 전체 사용자와 대조
   · 이어하기는 Firebase의 최신 계정을 내려받아 검증 (오프라인이면 로컬 캐시 폴백)
   · 특별 시드 계정(10327 황정민 / 10517 이승빈)도 클라우드에 자동 등록되어
     어느 기기에서든 그대로 이어서 플레이할 수 있다.
   ========================================================================= */
'use strict';

const AccountStore = (function () {
  const KEY = CFG.ACCOUNTS_KEY;

  function fbOn() { return onlineConnected(); }
  function accUrl(id) { return fbUrl('/accounts/' + encodeURIComponent(normId(id)) + '.json'); }
  function allUrl() { return fbUrl('/accounts.json'); }

  function readAll() {
    try {
      const raw = localStorage.getItem(KEY);
      const d = raw ? JSON.parse(raw) : {};
      return (d && typeof d === 'object') ? d : {};
    } catch (e) { return {}; }
  }
  function writeAll(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
  }
  function normId(v) { return String(v == null ? '' : v).trim(); }
  function normName(v) { return String(v == null ? '' : v).trim(); }

  function getIdError(id) {
    id = normId(id);
    if (id.length < 2 || id.length > 12) return '학번은 2~12자리로 입력해 주세요.';
    if (!/^[A-Za-z0-9가-힣_-]+$/.test(id)) return '학번에는 띄어쓰기나 특수문자를 넣을 수 없어요.';
    return null;
  }
  function getNameError(name) {
    name = normName(name);
    if (name.length < 2 || name.length > 10) return '이름은 2~10글자로 입력해 주세요.';
    if (/\s/.test(name)) return '이름에는 공백을 넣을 수 없어요.';
    return null;
  }
  function getPwError(pw) {
    pw = String(pw == null ? '' : pw);
    if (pw.length < 4 || pw.length > 20) return '비밀번호는 4~20자리로 입력해 주세요.';
    return null;
  }

  function exists(id) { return !!readAll()[normId(id)]; }
  function nameExists(name) {
    const n = normName(name);
    const all = readAll();
    return Object.keys(all).some(function (k) { return all[k] && normName(all[k].name) === n; });
  }
  function checkDuplicate(id, name) {
    const out = { ok: true, idDup: false, nameDup: false, msg: '' };
    out.idDup = exists(id);
    out.nameDup = nameExists(name);
    if (out.idDup) { out.ok = false; out.msg = '이미 등록된 학번입니다. 다른 학번을 입력해 주세요.'; }
    else if (out.nameDup) { out.ok = false; out.msg = '이미 사용 중인 이름입니다. 다른 이름을 입력해 주세요.'; }
    else out.msg = '✓ 사용 가능한 학번 · 이름입니다!';
    return out;
  }

  /* ---- Firebase /accounts 병합 -------------------------------------------
     규칙: 클라우드가 더 최신이면 클라우드로 교체, 이 기기의 저장본이 더 최신이면
     클라우드로 업로드. 이 기기에서 갓 만든 미사용 시드(localSeed)는 클라우드가
     있으면 클라우드를 따른다. 클라우드에 없는 계정(시드 · 오프라인 생성)은 올린다. */
  function mergeRemote(remote) {
    const all = readAll();
    let changed = false;
    const pushList = [];
    if (remote && typeof remote === 'object') {
      Object.keys(remote).forEach(function (k) {
        const r = remote[k]; if (!r || typeof r !== 'object' || !r.id) return;
        const l = all[k];
        const lSeed = !!(l && l.localSeed);
        const lNewer = !!(l && !lSeed && (l.updatedAt || 0) > (r.updatedAt || 0));
        if (!l || lSeed || !lNewer) {
          const copy = Object.assign({}, r); delete copy.localSeed;
          all[k] = copy; changed = true;
        } else {
          pushList.push(l);
        }
      });
    }
    Object.keys(all).forEach(function (k) {
      const l = all[k]; if (!l || !l.id) return;
      const r = remote && remote[k];
      if (!r) pushList.push(l);
      else if (!l.localSeed && (l.updatedAt || 0) > (r.updatedAt || 0)) pushList.push(l);
    });
    if (changed) writeAll(all);
    const sent = {};
    pushList.forEach(function (a) { if (a && a.id && !sent[a.id]) { sent[a.id] = 1; remotePut(a); } });
    return all;
  }

  /* 전체 계정을 클라우드와 동기화 (부팅 시 · 중복 확인 시) */
  function syncAll() {
    if (!fbOn()) return Promise.resolve(readAll());
    try {
      return fetch(allUrl(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (remote) { return mergeRemote(remote); })
        .catch(function () { return readAll(); });
    } catch (e) { return Promise.resolve(readAll()); }
  }

  /* 중복 확인 — Firebase 전체 사용자 기준(오프라인이면 로컬 캐시 기준) */
  function checkDuplicateRemote(id, name) {
    if (!fbOn()) return Promise.resolve(checkDuplicate(id, name));
    return syncAll().then(function () { return checkDuplicate(id, name); });
  }

  function create(id, name, pw, saveObj) {
    const all = readAll();
    const key = normId(id);
    const acc = { id: key, name: normName(name), password: String(pw), createdAt: Date.now(), updatedAt: Date.now(), save: saveObj };
    all[key] = acc; writeAll(all); remotePut(acc);
    return acc;
  }
  function save(id, saveObj) {
    const all = readAll(); const key = normId(id);
    if (!all[key]) return false;
    all[key].save = saveObj; all[key].updatedAt = Date.now(); delete all[key].localSeed;
    writeAll(all);
    throttleRemotePut(all[key]);
    return true;
  }
  function verify(id, name, pw) {
    const a = readAll()[normId(id)];
    if (!a) return { ok: false, msg: '등록되지 않은 학번입니다. 다시 시도해 주세요.' };
    if (normName(a.name) !== normName(name)) return { ok: false, msg: '이름이 일치하지 않습니다. 다시 시도해 주세요.' };
    if (String(a.password) !== String(pw)) return { ok: false, msg: '비밀번호가 일치하지 않습니다. 다시 시도해 주세요.' };
    return { ok: true, account: a };
  }

  /* 이어하기 — 학번 기준으로 Firebase 최신 계정을 확인하고 로컬 캐시와 병합한 뒤 검증.
     다른 기기에서 만든 계정도 여기서 내려받아 바로 로그인할 수 있다. */
  async function verifyRemote(id, name, pw) {
    if (!fbOn()) return verify(id, name, pw);
    const key = normId(id);
    try {
      const res = await fetch(accUrl(key), { cache: 'no-store' });
      if (res.ok) {
        const r = await res.json();
        const all = readAll(); const l = all[key];
        if (r && typeof r === 'object' && r.id) {
          const lSeed = !!(l && l.localSeed);
          const lNewer = !!(l && !lSeed && (l.updatedAt || 0) > (r.updatedAt || 0));
          if (!l || lSeed || !lNewer) {
            const copy = Object.assign({}, r); delete copy.localSeed;
            all[key] = copy; writeAll(all);
          } else {
            remotePut(l); // 이 기기의 저장본이 더 최신 → 클라우드에 반영
          }
        } else if (l) {
          remotePut(l);   // 이 기기에만 있는 계정(오프라인 생성 · 시드)을 클라우드에 등록
        }
      }
    } catch (e) { /* offline: local cache fallback */ }
    return verify(id, name, pw);
  }

  /* ---- Firebase Realtime Database REST sync ---- */
  let putTimer = null, pendingAcc = null;
  function throttleRemotePut(acc) {
    if (!fbOn()) return;
    pendingAcc = acc;
    if (putTimer) return;
    putTimer = setTimeout(function () { putTimer = null; const a = pendingAcc; pendingAcc = null; remotePut(a); }, 1200);
  }
  function remotePut(acc) {
    if (!fbOn() || !acc || !acc.id) return Promise.resolve(null);
    const clean = Object.assign({}, acc); delete clean.localSeed;
    return fbPut('/accounts/' + encodeURIComponent(normId(acc.id)) + '.json', clean);
  }

  /* ---- pre-seeded special account: 10327 / 황정민 / 0625 ---- */
  function seedSave() {
    return {
      v: 3, studentId: '10327', name: '황정민', jobId: 'jecheon', nodeId: 'jecheon',
      level: 1, exp: 0, gold: 30000, sp: 0,
      spAlloc: { atk: 0, hp: 0, crit: 0, def: 0, spd: 0 }, hp: null, mp: null,
      inv: {
        potions: { hp1: 20, hp2: 5, mp1: 5, spd1: 1, atk1: 1 },
        accessories: ['caracalAcc'],
        pets: { azure: 1, jujak: 1, xuanwu: 1, baekho: 1 }, eggs: {},
      },
      equipped: { ring: null, necklace: null, earring: null, charm: null, bracelet: null, special: 'caracalAcc' },
      pet: 'azure', quickPotion: 'hp1',
      quest: { activeId: 'q5', prog: 0, doneIds: ['q1', 'q2', 'q3', 'q4'] },
      stats: { kills: 0, elite: 0, boss: 0, deaths: 0, totalDmg: 0, bestDps: 0 },
      pvp: { rating: 1000, wins: 0, losses: 0, streak: 0, best: 1000 },
      serverId: 1, sound: true, tutorial: { active: false, step: 0, done: true }, created: Date.now(), savedAt: Date.now(),
    };
  }
  /* ---- pre-seeded special account #2: 10517 / 이승빈 / 0127 (옥황상제 + 도지 악세사리) ---- */
  function seedSaveOkhwang() {
    return {
      v: 3, studentId: '10517', name: '이승빈', jobId: 'okhwang', nodeId: 'okhwang',
      level: 1, exp: 0, gold: 30000, sp: 0,
      spAlloc: { atk: 0, hp: 0, crit: 0, def: 0, spd: 0 }, hp: null, mp: null,
      inv: {
        potions: { hp1: 20, hp2: 5, mp1: 5, spd1: 1, atk1: 1 },
        accessories: ['dogeAcc'],
        pets: { azure: 1, jujak: 1, xuanwu: 1, baekho: 1 }, eggs: {},
      },
      equipped: { ring: null, necklace: null, earring: null, charm: null, bracelet: null, special: 'dogeAcc' },
      pet: 'azure', quickPotion: 'hp1',
      quest: { activeId: 'q5', prog: 0, doneIds: ['q1', 'q2', 'q3', 'q4'] },
      stats: { kills: 0, elite: 0, boss: 0, deaths: 0, totalDmg: 0, bestDps: 0 },
      pvp: { rating: 1000, wins: 0, losses: 0, streak: 0, best: 1000 },
      serverId: 1, sound: true, tutorial: { active: false, step: 0, done: true }, created: Date.now(), savedAt: Date.now(),
    };
  }
  function ensureSeed() {
    const all = readAll();
    let changed = false;
    if (!all['10327']) {
      all['10327'] = { id: '10327', name: '황정민', password: '0625', createdAt: Date.now(), updatedAt: Date.now(), save: seedSave(), seeded: true, localSeed: true };
      changed = true;
    }
    if (!all['10517']) {
      all['10517'] = { id: '10517', name: '이승빈', password: '0127', createdAt: Date.now(), updatedAt: Date.now(), save: seedSaveOkhwang(), seeded: true, localSeed: true };
      changed = true;
    }
    if (changed) writeAll(all);
    return all;
  }
  function updateSeedSave(mutator) {
    const all = readAll();
    if (!all['10327'] || !all['10327'].save) return;
    mutator(all['10327'].save); all['10327'].updatedAt = Date.now(); writeAll(all);
  }

  return {
    readAll: readAll, exists: exists, nameExists: nameExists, checkDuplicate: checkDuplicate, checkDuplicateRemote: checkDuplicateRemote,
    create: create, save: save, verify: verify, verifyRemote: verifyRemote, syncAll: syncAll,
    getIdError: getIdError, getNameError: getNameError, getPwError: getPwError,
    ensureSeed: ensureSeed, seedSave: seedSave, seedSaveOkhwang: seedSaveOkhwang, updateSeedSave: updateSeedSave,
    normId: normId, normName: normName, pushRemote: remotePut,
  };
})();
