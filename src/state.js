import { CHAPTERS, ITEMS, conceptById, courseById } from './data/content.js';
import * as playerService from './services/player-service.js';
import * as progressService from './services/progress-service.js';

/* The game's state for the logged-in player-learner: their profile, their
   progress (learner model, house, friends) and the mock agents' rules that
   change it. It is loaded through the services after log-in and saved back
   through them; nothing here touches the stored data itself. */

const DIM_DAYS = 6;
const PROGRESS_FIELDS = ['mastery', 'xp', 'level', 'courses', 'avoided', 'fails', 'missionsPlayed', 'uploads', 'house', 'friends', 'blocked', 'leaderboard', 'events', 'placementProgress'];
const DEFAULT_PROFILE = { displayName: '', body: 'm', lang: 'en', major: 'se', setupDone: false, voiceNonFriends: false };

let S = { profile: { ...DEFAULT_PROFILE } };
const subs = new Set();
export const state = () => S;
export const subscribe = (f) => (subs.add(f), () => subs.delete(f));

/** Saves the progress through progressService. The profile is saved by the screens that change it. */
export function save() {
  if (S.userId) progressService.saveProgress(Object.fromEntries(PROGRESS_FIELDS.map((field) => [field, S[field]])));
  subs.forEach((f) => f(S));
}

/**
 * The services use the class diagram's names (characterType, language, majorId);
 * the game and its 3D code keep their short ones (body, lang, major). This is the one place that turns one into the other.
 */
function profileFromPlayer(player) {
  return {
    displayName: player.displayName, email: player.email, setupDone: player.setupDone,
    body: player.characterType === 'female' ? 'f' : 'm', lang: player.language, major: player.majorId ?? DEFAULT_PROFILE.major,
    skin: player.look.skinTone ?? undefined, hair: player.look.hairStyle ?? undefined, hairColor: player.look.hairColour ?? undefined,
    voiceNonFriends: player.voiceChatWithNonFriends,
  };
}

/** Use the player record a service just returned, so the game shows the change at once. */
export function usePlayer(player) {
  S.profile = profileFromPlayer(player);
  subs.forEach((f) => f(S));
}

/** After a player-learner logs in: their profile and progress, through the services. */
export async function loadPlayer() {
  const [player, progress] = await Promise.all([playerService.getPlayer(), progressService.loadProgress()]);
  S = { ...progress, profile: profileFromPlayer(player), playStart: Date.now(), breakShown: false };
}

/** After log-out. The profile stays, so the title screen still shows the last character. */
export function forgetPlayer() {
  S = { profile: S.profile };
}

/** Before anyone logs in: the title screen shows the last character used on this device. */
export async function loadTitleCharacter() {
  const last = await playerService.lastCharacterOnThisDevice();
  if (!last) return;
  const look = last.look || {};
  S.profile = { ...S.profile, body: last.characterType === 'female' ? 'f' : 'm', major: last.majorId, skin: look.skinTone ?? undefined, hair: look.hairStyle ?? undefined, hairColor: look.hairColour ?? undefined };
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
