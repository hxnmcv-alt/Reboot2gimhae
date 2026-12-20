/* =========================================================================
   리부트 김해 v3 — accounts.js
   다중 계정 저장소 (학번 / 이름 / 비밀번호) — localStorage 기반
   CFG.FIREBASE_URL을 채우면 Firebase Realtime Database REST API로
   계정을 기기 간 동기화할 수 있도록 구조를 분리해 두었다.
   ========================================================================= */
'use strict';

const AccountStore = (function () {
  const KEY = CFG.ACCOUNTS_KEY;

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
    all[key].save = saveObj; all[key].updatedAt = Date.now(); writeAll(all);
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
  async function verifyRemote(id, name, pw) {
    // 로컬에 없을 때만(다른 기기에서 만든 계정) Firebase에서 내려받아 확인한다.
    if (!CFG.FIREBASE_URL) return verify(id, name, pw);
    try {
      const url = CFG.FIREBASE_URL.replace(/\/+$/, '') + '/accounts/' + encodeURIComponent(normId(id)) + '.json';
      const res = await fetch(url);
      if (res.ok) {
        const a = await res.json();
        if (a && a.id) { const all = readAll(); all[normId(id)] = a; writeAll(all); }
      }
    } catch (e) { /* offline: local only */ }
    return verify(id, name, pw);
  }

  /* ---- optional Firebase Realtime Database REST sync ---- */
  let putTimer = null, pendingAcc = null;
  function throttleRemotePut(acc) {
    if (!CFG.FIREBASE_URL) return;
    pendingAcc = acc;
    if (putTimer) return;
    putTimer = setTimeout(function () { putTimer = null; const a = pendingAcc; pendingAcc = null; remotePut(a); }, 1200);
  }
  function remotePut(acc) {
    if (!CFG.FIREBASE_URL || !acc) return;
    try {
      fetch(CFG.FIREBASE_URL.replace(/\/+$/, '') + '/accounts/' + encodeURIComponent(acc.id) + '.json', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(acc),
      }).catch(function () { });
    } catch (e) { /* ignore */ }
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
      all['10327'] = { id: '10327', name: '황정민', password: '0625', createdAt: Date.now(), updatedAt: Date.now(), save: seedSave(), seeded: true };
      changed = true;
    }
    if (!all['10517']) {
      all['10517'] = { id: '10517', name: '이승빈', password: '0127', createdAt: Date.now(), updatedAt: Date.now(), save: seedSaveOkhwang(), seeded: true };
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
    readAll: readAll, exists: exists, nameExists: nameExists, checkDuplicate: checkDuplicate, create: create, save: save,
    verify: verify, verifyRemote: verifyRemote, getIdError: getIdError, getNameError: getNameError, getPwError: getPwError,
    ensureSeed: ensureSeed, seedSave: seedSave, seedSaveOkhwang: seedSaveOkhwang, updateSeedSave: updateSeedSave, normId: normId, normName: normName,
  };
})();
