import { CHAPTERS, COURSES, PLAYERS, conceptById, ITEMS, courseById } from './data/content.js';

// Client-side store with mock "agent" behaviour (rule-based fallback, FR5.8) — no backend.
const KEY = 'crystal-realms-v1';
const DIM_DAYS = 6;

function seedMastery() {
  const m = {};
  const preset = { bigo: 82, arr: 91, bsearch: 74, resize: 68, lifo: 85, push: 78, pop: 58, peek: 66, fifo: 49, cqueue: 31, sll: 52, insert: 44, dll: 38, trav: 61 };
  const last = { pop: 9, fifo: 8, trav: 7 };
  for (const [cid, chs] of Object.entries(CHAPTERS)) for (const ch of chs) for (const c of ch.concepts) {
    m[c.id] = { m: preset[c.id] ?? (cid === 'ds201' ? 0 : 0), last: last[c.id] ?? 2, seen: preset[c.id] != null };
  }
  return m;
}

// the demo player's exam is always a little ahead, so the exam planner has days to plan
const dateInDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const fresh = () => ({
  accounts: [{ email: 'sam@uj.edu.sa', password: 'crystal1', name: 'Sam Alharbi', role: 'player' }, { email: 'admin@uj.edu.sa', password: 'admin123', name: 'Dr. Hana Alzahrani', role: 'admin' }, { email: 'instructor@uj.edu.sa', password: 'teach123', name: 'Dr. Omar Basri', role: 'instructor' }],
  session: null,
  profile: { displayName: 'Sam', body: 'm', lang: 'en', major: 'se', setupDone: true, voiceNonFriends: false },
  mastery: seedMastery(),
  xp: 5400, level: 12,
  courses: { ds201: { placementDone: true, unlocked: ['c1', 'c2', 'c3'], bossPassed: ['c1'], examDate: dateInDays(12), current: 'c2', levelCorrected: false } },
  avoided: {}, fails: {}, missionsPlayed: 14,
  uploads: [{ id: 'u1', name: 'My stack notes.pdf', pages: 6, course: 'ds201', missions: [{ type: 'duel', concept: 'push', title: 'Personal: push & pop from my notes' }] }],
  house: { placed: { s1: 'rug', s2: 'plant', s3: 'lamp' }, equipped: ['scarf'] },
  friends: PLAYERS.filter((p) => p.friend).map((p) => p.id), blocked: [], reports: [],
  leaderboard: { optIn: false },
  events: [],
  playStart: Date.now(), breakShown: false,
});

let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { S = fresh(); }
if (!S.accounts) S = fresh();
const subs = new Set();
export const state = () => S;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} subs.forEach((f) => f(S)); }
export const subscribe = (f) => (subs.add(f), () => subs.delete(f));
export function resetAll() { S = fresh(); save(); }

/* ---------------- per-account progress (each player-learner keeps their own save) ---------------- */
const PROGRESS_KEYS = ['profile', 'mastery', 'xp', 'level', 'courses', 'avoided', 'fails', 'missionsPlayed', 'uploads', 'house', 'friends', 'blocked', 'reports', 'leaderboard', 'events', 'placementProgress'];
const newPlayer = (name) => ({
  profile: { displayName: name, body: 'm', lang: 'en', major: 'se', setupDone: false, voiceNonFriends: false },
  mastery: {}, xp: 0, level: 1, courses: {}, avoided: {}, fails: {}, missionsPlayed: 0, uploads: [],
  house: { placed: {}, equipped: [] }, friends: [], blocked: [], reports: [], leaderboard: { optIn: false }, events: [], placementProgress: {},
});
function switchTo(email, make) {
  S.saves ??= {};
  if (S.session?.email && S.session.role === 'player') S.saves[S.session.email] = Object.fromEntries(PROGRESS_KEYS.map((k) => [k, S[k]]));
  const next = S.saves[email] || make?.();
  if (next) PROGRESS_KEYS.forEach((k) => { if (k in next) S[k] = next[k]; });
}

/* ---------------- accounts (FR1) ---------------- */
export function register({ name, email, password }) {
  const errs = {};
  if (!name?.trim()) errs.name = 'Enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) errs.email = 'Enter a valid email address, like name@uj.edu.sa.';
  else if (S.accounts.some((a) => a.email === email.toLowerCase())) errs.email = 'This email is already registered. Log in instead.';
  if ((password || '').length < 8) errs.password = 'Use at least 8 characters.';
  if (Object.keys(errs).length) return { errs };
  S.accounts.push({ email: email.toLowerCase(), password, name, role: 'player' });
  switchTo(email.toLowerCase(), () => newPlayer(name.split(' ')[0]));
  S.session = { email: email.toLowerCase(), role: 'player' };
  save(); return { ok: true, first: true };
}
export function login({ email, password }) {
  const errs = {};
  if (!email) errs.email = 'Enter your email address.';
  if (!password) errs.password = 'Enter your password.';
  if (Object.keys(errs).length) return { errs };
  const a = S.accounts.find((x) => x.email === email.toLowerCase());
  if (!a) return { errs: { email: 'No account uses this email. Check it or create an account.' } };
  if (a.password !== password) return { errs: { password: 'That password is not right.' }, offerReset: true };
  if (a.disabled) return { errs: { email: 'This account has been disabled. Ask an Admin for help.' } };
  if (a.role === 'player' && a.email !== S.session?.email) switchTo(a.email, a.email === 'sam@uj.edu.sa' ? () => { const f = fresh(); return Object.fromEntries(PROGRESS_KEYS.map((k) => [k, f[k]])); } : null);
  S.session = { email: a.email, role: a.role, name: a.name };
  S.playStart = Date.now(); S.breakShown = false;
  save(); return { ok: true, role: a.role };
}
export function logout() { if (S.session?.role === 'player') { S.saves ??= {}; S.saves[S.session.email] = Object.fromEntries(PROGRESS_KEYS.map((k) => [k, S[k]])); S.lastPlayer = S.session.email; } S.session = null; save(); }
export const account = () => S.accounts.find((a) => a.email === S.session?.email);

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validEmail = (email) => EMAIL_SHAPE.test(email || '');
const findAccount = (email) => S.accounts.find((a) => a.email === (email || '').trim().toLowerCase());

// Checks a new password and its repeat. Returns the problems found, by field.
function passwordProblems(password, repeat) {
  const errs = {};
  if ((password || '').length < 8) errs.password = 'Use at least 8 characters.';
  if (repeat !== password) errs.repeat = 'The two passwords are not the same.';
  return errs;
}

/* ---------------- forgotten password (FR1.4), mocked: no email is really sent ---------------- */
/** Step 1: ask for a reset link. The answer is the same whether the email has an account or not. */
export function requestPasswordReset(email) {
  if (!validEmail(email)) return { errs: { email: 'Enter a valid email address, like name@uj.edu.sa.' } };
  S.resetRequest = { email: email.trim().toLowerCase(), used: false };
  save(); return { ok: true };
}
/** True when the last reset link was asked for a real account and has not been used yet. */
export const resetLinkWorks = () => !!S.resetRequest && !S.resetRequest.used && !!findAccount(S.resetRequest.email);
/** Step 2: the person opened the link and chose a new password. */
export function resetPassword(password, repeat) {
  if (!resetLinkWorks()) return { errs: { link: 'This reset link is not valid any more. Ask for a new one.' } };
  const errs = passwordProblems(password, repeat);
  if (Object.keys(errs).length) return { errs };
  findAccount(S.resetRequest.email).password = password;
  S.resetRequest.used = true;
  save(); return { ok: true, email: S.resetRequest.email };
}

/* ---------------- staff accounts (FR15.10, FR1.5): only an Admin can make them ---------------- */
export const staffAccounts = () => S.accounts.filter((a) => a.role !== 'player');
export function createStaffAccount({ name, email, role, password }) {
  const errs = {};
  if (!name?.trim()) errs.name = 'Enter the person\'s name.';
  if (!validEmail(email)) errs.email = 'Enter a valid email address, like name@uj.edu.sa.';
  else if (findAccount(email)) errs.email = 'An account already uses this email.';
  if (!['admin', 'instructor'].includes(role)) errs.role = 'Choose Admin or Instructor.';
  if ((password || '').length < 8) errs.password = 'Use at least 8 characters.';
  if (Object.keys(errs).length) return { errs };
  S.accounts.push({ email: email.trim().toLowerCase(), password, name: name.trim(), role });
  save(); return { ok: true };
}
const activeAdmins = () => S.accounts.filter((a) => a.role === 'admin' && !a.disabled).length;
/** The last Admin who can still log in cannot be disabled. */
export const canDisable = (a) => !(a.role === 'admin' && !a.disabled && activeAdmins() === 1);
export function setAccountDisabled(email, disabled) {
  const a = findAccount(email);
  if (!a || (disabled && !canDisable(a))) return { errs: { email: 'At least one Admin must stay active.' } };
  a.disabled = disabled;
  save(); return { ok: true };
}
/** A staff member changes their own name. */
export function renameOwnAccount(name) {
  if (!name?.trim()) return { errs: { name: 'Enter your name.' } };
  account().name = name.trim(); S.session.name = name.trim();
  save(); return { ok: true };
}
export function changeOwnPassword({ current, password, repeat }) {
  const errs = passwordProblems(password, repeat);
  if (account().password !== current) errs.current = 'That is not your current password.';
  if (Object.keys(errs).length) return { errs };
  account().password = password;
  save(); return { ok: true };
}

/* ---------------- learner model helpers ---------------- */
export function conceptState(id) {
  const c = S.mastery[id] || { m: 0, last: 0 };
  const dim = !!c.seen && c.last >= DIM_DAYS && c.m < 90;
  return { ...c, dim };
}
export function chapterOf(courseId, chId) { return (CHAPTERS[courseId] || []).find((c) => c.id === chId); }
export function courseProgress(courseId) {
  const cs = S.courses[courseId];
  const chs = CHAPTERS[courseId] || [];
  return { total: chs.length, done: cs?.bossPassed?.length || 0 };
}
export function isUnlocked(courseId, chId) { const cs = S.courses[courseId]; return !!cs && cs.unlocked.includes(chId); }
export function canPlayCourse(courseId) { const c = courseById(courseId); return c.majors.includes(S.profile.major); }
export function allRestored(courseId, chId) { return chapterOf(courseId, chId).concepts.every((c) => conceptState(c.id).m >= 70); }
export function overall(courseId) {
  const all = (CHAPTERS[courseId] || []).flatMap((c) => c.concepts).filter((c) => S.mastery[c.id]?.seen);
  return all.length ? Math.round(all.reduce((a, c) => a + S.mastery[c.id].m, 0) / all.length) : 0;
}
export const levelXp = (lvl) => 200 * (lvl - 1) + 25 * (lvl - 1) * (lvl - 2); // cumulative XP needed to reach a level
export function levelProgress() { const a = levelXp(S.level), b = levelXp(S.level + 1); return { cur: S.xp - a, need: b - a }; }

/* ---------------- Adaptation Agent (rule-based fallback) ---------------- */
const TYPES = ['duel', 'sequence', 'spot', 'predict', 'match', 'dialogue'];
const itemTypesFor = (concept) => TYPES.filter((t) => ITEMS[t].some((i) => i.concept === concept));
export function recommend(courseId) {
  const cs = S.courses[courseId];
  const concepts = (CHAPTERS[courseId] || []).filter((ch) => cs?.unlocked.includes(ch.id)).flatMap((ch) => ch.concepts.map((c) => ({ ...c, ch: ch.id })));
  const scored = concepts.map((c) => ({ c, s: conceptState(c.id) })).filter((x) => itemTypesFor(x.c.id).length || courseId !== 'ds201');
  const dimming = scored.filter((x) => x.s.dim).sort((a, b) => a.s.m - b.s.m);
  const weak = scored.filter((x) => !x.s.dim).sort((a, b) => (a.s.m - (S.avoided[a.c.id] || 0) * 10) - (b.s.m - (S.avoided[b.c.id] || 0) * 10));
  const pickType = (cid, not) => { const ts = itemTypesFor(cid).filter((t) => t !== not); return ts[0] || 'duel'; };
  const out = [];
  if (dimming[0]) {
    const x = dimming[0];
    out.push({ kind: 'main', restore: true, concept: x.c.id, ch: x.c.ch, type: pickType(x.c.id), diff: 2, reason: `${x.c.name} has dropped to ${x.s.m}% and hasn't been practised for ${x.s.last} days, so its crystal is dimming. A Restore mission brings it back.` });
  } else if (weak[0]) {
    const x = weak[0];
    out.push({ kind: 'main', concept: x.c.id, ch: x.c.ch, type: pickType(x.c.id), diff: 2, reason: `${x.c.name} is your weakest unlocked concept (${x.s.m}%).` });
  }
  const used = new Set(out.map((o) => o.concept));
  const side1 = weak.find((x) => !used.has(x.c.id));
  if (side1) { used.add(side1.c.id); out.push({ kind: 'side', concept: side1.c.id, ch: side1.c.ch, type: pickType(side1.c.id, out[0]?.type), diff: 1, reason: S.avoided[side1.c.id] ? `You've skipped ${side1.c.name} a few times, so it's coming back as a different mission type.` : `${side1.c.name} (${side1.s.m}%) is next on your path; a different mission type keeps it fresh.` }); }
  const side2 = dimming.find((x) => !used.has(x.c.id)) || weak.find((x) => !used.has(x.c.id));
  if (side2) out.push({ kind: 'side', restore: side2.s.dim, concept: side2.c.id, ch: side2.c.ch, type: pickType(side2.c.id), diff: 1, reason: side2.s.dim ? `${side2.c.name} is also dimming (${side2.s.m}%).` : `A quick ${side2.c.name} practice (${side2.s.m}%) to keep momentum.` });
  return out;
}
export function skipMission(rec) { S.avoided[rec.concept] = (S.avoided[rec.concept] || 0) + 1; save(); }

/* ---------------- Assessment + Learner Analysis (mock) ---------------- */
export function logEvent(e) { S.events.push({ t: Date.now(), ...e }); if (S.events.length > 400) S.events.shift(); }
export function diagnose(item, picked, rt) {
  if (rt < 2500) return 'slip';
  if (item.mis && item.mis[picked]) return 'misconception';
  return Math.random() > 0.5 ? 'notApplied' : 'notRemembered';
}
// Turn a finished mission's log into mastery changes, XP and results (FR6.8, FR7.3–7.5, FR8.1, FR12.1–12.2)
export function finishMission(m, log) {
  const before = {}, after = {};
  const per = {};
  for (const e of log) { (per[e.concept] ??= []).push(e); }
  for (const [cid, es] of Object.entries(per)) {
    const st = S.mastery[cid] || (S.mastery[cid] = { m: 0, last: 0 });
    before[cid] = st.m;
    let delta = 0;
    for (const e of es) {
      const w = e.hint ? (e.hint === 1 ? 0.7 : e.hint === 2 ? 0.5 : 0.3) : 1; // FR7.4 hints reduce the weight
      delta += e.correct ? 6 * w * (e.attempt > 1 ? 0.6 : 1) : -3;
    }
    if (m.personal) delta = 0;
    st.m = Math.max(0, Math.min(100, Math.round(st.m + delta)));
    st.last = 0; st.seen = true;
    after[cid] = st.m;
  }
  // one result per item: correct = right on the first try; solved = right eventually
  const byItem = {}; log.forEach((e, i) => { (byItem[e.item ?? i] ??= []).push(e); });
  const itemsRes = Object.values(byItem);
  const total = itemsRes.length;
  const correct = itemsRes.filter((es) => es[0].correct).length;
  const solved = itemsRes.filter((es) => es.some((e) => e.correct)).length;
  const xp = m.personal ? 0 : 20 + correct * 15 + (solved - correct) * 6 + (m.type === 'boss' ? 80 : 0);
  const lvlBefore = S.level;
  S.xp += xp;
  while (S.xp >= levelXp(S.level + 1)) S.level++;
  S.missionsPlayed++;
  const fails = log.filter((e) => !e.correct).length;
  if (fails >= 3) S.fails[m.concept] = (S.fails[m.concept] || 0) + 1;
  const cs = S.courses[m.course];
  let unlocked = null;
  if (m.type === 'boss' && correct / Math.max(1, total) >= 0.6 && cs) {
    if (!cs.bossPassed.includes(m.ch)) cs.bossPassed.push(m.ch);
    const chs = CHAPTERS[m.course]; const i = chs.findIndex((c) => c.id === m.ch);
    if (chs[i + 1] && !cs.unlocked.includes(chs[i + 1].id)) { cs.unlocked.push(chs[i + 1].id); unlocked = chs[i + 1]; }
  }
  let correction = null;
  if (cs && !cs.levelCorrected && S.missionsPlayed > 2) { cs.levelCorrected = true; correction = correct / Math.max(1, total) > 0.8 ? 'up' : 'down'; }
  save();
  return { xp, before, after, correct, solved, total, items: itemsRes, levelUp: S.level > lvlBefore ? S.level : null, unlocked, correction };
}

/* ---------------- Exam planner (FR11.1–11.4) ---------------- */
export function planFor(courseId, dateStr) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + 'T00:00:00');
  const days = Math.round((d - today) / 86400000);
  if (!(days > 0)) return { error: 'Choose a date after today.' };
  // weakest first inside each chapter, chapters in course order (prerequisites before what depends on them)
  const concepts = (CHAPTERS[courseId] || []).flatMap((ch, ci) => ch.concepts.map((c) => ({ c, ci, s: conceptState(c.id) }))).filter((x) => x.s.m < 85).sort((a, b) => a.ci - b.ci || a.s.m - b.s.m);
  const slots = Math.max(1, days - 1); // the last day before the exam is a review day
  const perDay = Math.ceil(concepts.length / slots);
  const tooFew = perDay > 3;
  const list = tooFew ? [...concepts].sort((a, b) => a.s.m - b.s.m).slice(0, slots * 3).sort((a, b) => a.ci - b.ci || a.s.m - b.s.m) : concepts;
  const per = Math.min(3, perDay);
  const plan = [];
  for (let i = 0; i <= days; i++) {
    const date = new Date(today.getTime() + i * 86400000);
    const exam = i === days, review = i === days - 1 && days > 1;
    const items = exam || review ? [] : list.slice(i * per, (i + 1) * per).map((x) => x.c.name);
    plan.push({ date, items, review: exam, rev: review });
  }
  return { days, plan, tooFew };
}

/* ---------------- break reminder (FR6.10) ---------------- */
export function minutesPlayed() { return (Date.now() - (S.playStart || Date.now())) / 60000; }
export { conceptById };
