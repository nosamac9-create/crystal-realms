import gsap from 'gsap';
import { Engine } from './engine/renderer.js';
import { Input, mountJoystick } from './engine/input.js';
import { createDistrict } from './scenes/district.js';
import { createWorldMap } from './scenes/worldmap.js';
import { createRealmMap } from './scenes/realm-map.js';
import { createStudio } from './scenes/studio.js';
import { createHouse } from './scenes/house.js';
import { createEscapeRoom } from './scenes/escape.js';
import { createLibrary } from './scenes/library.js';
import { MAJORS, COURSES, CHAPTERS, courseById, majorById, coursesOf, loadContent } from './data/content.js';
import { realmById, applyRealmTheme } from './data/realms.js';
import { emblem } from './ui/realm-ui.js';
import { setPortraitRenderer } from './art/portrait.js';
import * as St from './state.js';
import * as authService from './services/auth-service.js';
import { el, ui, toast, closeAll, anyModal } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import * as Screens from './ui/screens.js';
import * as Panels from './ui/panels.js';
import * as Missions from './ui/missions.js';
import { chapterShelf, studyDesk } from './ui/library-panels.js';
import { openProfileEditor } from './ui/profile-editor.js';
import { openAuthScreen } from './ui/auth-screen.js';
import { openSetupScreen } from './ui/setup-screen.js';
import { profileDesign } from './art/human.js';
import { openPortal } from './portal/portal.js';

/* Game controller: owns the engine and switches between modes (title, setup, map, district, house, escape room, portal). */
export const G = {
  engine: null, input: null, stage: null, hud: null, mode: null, course: null, ch: null, quests: [],
  S: St.state, St,
};

export async function boot() {
  G.engine = new Engine(document.getElementById('game'));
  G.input = new Input(document.getElementById('game'));
  setPortraitRenderer(G.engine.renderer);
  window.G = G; window.GX = { district, worldMap, realmMap, house, escapeRoom, portal, setup, title, openCourse, startMission, Panels, bossGate, closeAll, enterLibrary, leaveLibrary, editProfile };
  // touch controls appear only on touch screens
  if (G.input.isTouch) {
    G.joy = mountJoystick(G.input, document.body); G.joy.style.display = 'none';
    G.touchAct = el('<div class="touch-act" style="display:none"><button data-act="use" aria-label="Interact">Use</button><button data-act="jump" aria-label="Jump">Jump</button></div>');
    G.touchAct.addEventListener('pointerdown', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'jump') G.input.jumpQueued = true; if (a === 'use') G.near?.action(); });
    document.body.appendChild(G.touchAct);
  }
  setInterval(checkBreak, 30000);
  window.addEventListener('api-problem', (event) => toast(event.detail));
  // an emailed password reset link opens the title screen, even when someone is still logged in here
  const resetToken = authService.takeResetToken();
  const user = resetToken ? null : await authService.currentUser();
  if (!user) await St.loadTitleCharacter();
  // theme the whole interface from the player's realm before the first screen paints
  applyRealmTheme(realmById(St.state().profile.major));
  if (!user) return title({ resetToken });
  routeAfterLogin({ role: user.role });
}

// A player-learner's profile, progress and curriculum are loaded through the services before the game opens.
async function routeAfterLogin({ role, accountCreated = false }) {
  if (role === 'admin' || role === 'instructor') return portal(role);
  await St.loadPlayer();
  await loadContent();
  if (!St.state().profile.setupDone) {
    await setup();
    if (accountCreated) toast('Account created. Now choose your explorer.');
    return;
  }
  const c = St.state().courses.ds201;
  if (c && courseById('ds201')) return district('ds201', c.current || 'c1');
  return worldMap();
}

/* ---------------- transitions ---------------- */
let cover;
const TIPS = [
  'Crystals dim when a concept hasn\'t been practised for a while — revisit them to keep them bright.',
  'Hints cost nothing but a little XP. Ask the Hint Guide when you are stuck for more than a minute.',
  'Main quests unlock the Boss Gate. Side quests strengthen the concepts the Tutor flags as weak.',
  'Your placement result can be corrected: ace the next mission and the College adjusts your level.',
  'Co-op rooms share one timer. Versus rooms race the same puzzle — speed and accuracy both count.',
  'The Tutor Guide explains; the Hint Guide nudges. Ask for a full explanation when a concept itself is unclear.',
  'Every course you finish lights a beacon on the world map for your whole major.',
];
const STEPS = { district: ['Shaping the land', 'Raising the village', 'Planting the woods', 'Waking the villagers', 'Lighting the crystals'], map: ['Gathering the clouds', 'Raising the six countries', 'Charting the courses'], default: ['Preparing the scene', 'Placing the props', 'Almost there'] };
// destination: { place, region, color, kind }
async function fade(fn, label = '', dest = null) {
  cover ??= document.body.appendChild(el(`<div class="loading" style="display:none"><div class="ld">
    <div class="ld-emblem"></div>
    <svg class="ld-gem" viewBox="0 0 64 96" aria-hidden="true"><path d="M32 2 L60 34 L32 94 L4 34 Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 34 H60 M32 2 L20 34 L32 94 L44 34 Z" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".6"/></svg>
    <p class="ld-region"></p><h1 class="ld-place"></h1><p class="lmotto"></p>
    <div class="ld-bar"><i></i></div><p class="ld-step"></p>
    <p class="ld-tip"></p></div></div>`));
  const d = dest || { place: label || 'Crystal Realms', kind: 'default' };
  // Re-apply the player's realm on every mode switch: the profile can change
  // between screens (login restores a saved profile, setup picks a new realm),
  // and the theme has to follow it rather than whatever was set at boot.
  applyRealmTheme(realmById(St.state().profile?.major));
  cover.style.setProperty('--ld', d.color || 'var(--realm-glow)');
  // a destination in another realm wears that realm's colours and emblem
  const dRealm = d.realm || realmById(St.state().profile?.major);
  applyRealmTheme(dRealm, cover);
  const emb = cover.querySelector('.ld-emblem');
  emb.innerHTML = d.kind === 'district' || d.kind === 'map' ? emblem(dRealm) : '';
  cover.querySelector('.lmotto').textContent = d.kind === 'district' ? dRealm.motto : '';
  cover.querySelector('.ld-region').textContent = d.region || '';
  cover.querySelector('.ld-place').textContent = d.place;
  cover.querySelector('.ld-tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  const bar = cover.querySelector('.ld-bar i'), step = cover.querySelector('.ld-step'); const steps = STEPS[d.kind] || STEPS.default;
  let p = 0; bar.style.width = '0%'; step.textContent = steps[0];
  const tick = setInterval(() => { p += (92 - p) * 0.06; bar.style.width = p.toFixed(1) + '%'; step.textContent = steps[Math.min(steps.length - 1, Math.floor((p / 92) * steps.length))]; }, 120);
  cover.style.display = 'grid'; cover.style.opacity = 0;
  await gsap.to(cover, { opacity: 1, duration: 0.3 });
  closeAll();
  try { await fn(); } catch (e) { console.error(e); toast('Something went wrong loading this area. Please try again.'); }
  clearInterval(tick); bar.style.width = '100%'; step.textContent = 'Ready';
  await new Promise((r) => setTimeout(r, 300));
  await gsap.to(cover, { opacity: 0, duration: 0.45 });
  cover.style.display = 'none';
}
function clearUI() {
  ui().innerHTML = ''; document.getElementById('labels').innerHTML = ''; G.hud = null; setTouch(false);
  // the district that was waiting outside the library is not needed any more
  if (G.outside) { G.outside.dispose(); G.outside = null; }
}
function setTouch(on) { if (G.joy) G.joy.style.display = on ? '' : 'none'; if (G.touchAct) G.touchAct.style.display = on ? '' : 'none'; }

/* ---------------- modes ---------------- */
export function title({ resetToken = null } = {}) {
  return fade(async () => {
    clearUI(); G.mode = 'title';
    const profile = St.state().profile;
    const studio = await createStudio({ mode: 'title', body: profile.body || 'm', major: profile.major || 'se', savedLook: profileDesign(profile), engine: G.engine });
    G.engine.setStage(studio); G.stage = studio;
    openAuthScreen({ onDone: routeAfterLogin, studio, resetToken });
  }, '');
}
export function setup() {
  return fade(async () => {
    clearUI(); G.mode = 'setup';
    const studio = await createStudio({ mode: 'setup', body: St.state().profile.body || 'm', major: St.state().profile.major || 'se', engine: G.engine });
    G.engine.setStage(studio); G.stage = studio;
    openSetupScreen({ studio, onDone: () => { toast('Welcome to the College! Pick a course to begin.', { icon: 'spark' }); worldMap(St.state().profile.major); } });
  }, '', { place: 'Choose your explorer', region: 'Welcome to the College' });
}
export function worldMap(focusId) {
  return fade(async () => {
    clearUI(); G.mode = 'map';
    const S = St.state();
    const map = await createWorldMap({ majors: MAJORS, myMajor: S.profile.major, labelsEl: document.getElementById('labels'), engine: G.engine });
    G.engine.setStage(map, { bloom: 0.14, bloomThreshold: 0.95, bloomRadius: 0.3 }); G.stage = map;
    G.input.onTap = null; // the map handles its own clicks/taps
    // Clicking a realm no longer opens a list beside the map: it flies you into the
    // realm's own map, where each course is a place you can see (see realmMap).
    Screens.mapUI({ map, onRealm: (id) => realmMap(id), onHome: () => (G.course && St.canPlayCourse(G.course) ? district(G.course, G.ch) : null), onSettings: openSettings });
    if (focusId) setTimeout(() => map.focus(focusId), 300);
  }, '', { place: 'The College', region: 'Six realms, one academy', kind: 'map' });
}

/**
 * One realm, close up: every course it owns or shares is an area on its island.
 * The states shown here are the same ones the old side panel listed.
 */
export function realmMap(majorId) {
  const major = majorById(majorId), realm = realmById(majorId);
  return fade(async () => {
    clearUI(); G.mode = 'realm';
    const S = St.state();
    const home = coursesOf(majorId);
    const shared = COURSES.filter((c) => c.home !== majorId && c.majors.includes(majorId));
    const areas = [...home, ...shared].map((c) => {
      const can = St.canPlayCourse(c.id), started = !!S.courses[c.id];
      const pr = St.courseProgress(c.id), mastery = started ? St.overall(c.id) : 0;
      const state = !can ? 'locked' : started ? 'progress' : 'open';
      return {
        id: c.id, name: c.name, code: c.code, shared: c.home !== majorId || !!c.shared,
        mine: c.home === majorId, state, mastery, districts: pr.total, bosses: pr.done,
        stateLabel: !can ? 'View only'
          : started ? `In progress · ${mastery}% mastery`
          : 'Not started',
      };
    });
    const map = await createRealmMap({
      realm, major, areas, labelsEl: document.getElementById('labels'), engine: G.engine,
      onPick: (id) => openCourse(id),
      onHover: (a) => Screens.realmMapHover(a),
    });
    G.engine.setStage(map, { bloom: 0.18, bloomThreshold: 0.9, bloomRadius: 0.4 }); G.stage = map;
    G.input.onTap = null;
    Screens.realmMapUI({ map, realm, major, areas, onCourse: (id) => openCourse(id), onBack: () => worldMap(majorId), onSettings: openSettings });
  }, '', { place: realm.name, region: realm.world.name, kind: 'map' });
}
export async function openCourse(courseId) {
  const S = St.state();
  if (!St.canPlayCourse(courseId)) { Screens.viewOnlyCourse(courseId); return; }
  if (!S.courses[courseId]) {
    // first visit: Tutor Guide overview, then placement or start from the basics (UC-02)
    Screens.courseIntro(courseId, {
      onPlacement: () => Missions.placement(courseId, { onDone: () => { Panels.knowledge(courseId, { first: true, onClose: () => district(courseId, St.state().courses[courseId].current) }); } }),
      onBasics: () => { St.state().courses[courseId] = { placementDone: false, unlocked: ['c1'], bossPassed: [], current: 'c1', levelCorrected: false }; St.save(); district(courseId, 'c1'); },
    });
    return;
  }
  district(courseId, S.courses[courseId].current || S.courses[courseId].unlocked.at(-1));
}

export function district(courseId, chId) {
  const course = courseById(courseId);
  const chs = CHAPTERS[courseId];
  const ch = chs.find((c) => c.id === chId) || chs[0];
  return fade(async () => {
    clearUI(); G.mode = 'district'; G.course = courseId; G.ch = ch.id;
    const S = St.state();
    S.courses[courseId] ??= { placementDone: false, unlocked: ['c1'], bossPassed: [], current: 'c1', levelCorrected: false };
    S.courses[courseId].current = ch.id; St.save();
    const biome = majorById(course.home).biome;
    const crystals = ch.concepts.map((c) => { const s = St.conceptState(c.id); return { ...c, m: s.m, dim: s.dim, locked: false }; });
    G.quests = St.recommend(courseId);
    const bossOpen = St.allRestored(courseId, ch.id) || S.courses[courseId].bossPassed.includes(ch.id);
    const stage = await createDistrict({
      engine: G.engine, input: G.input, biome, chapter: { ...ch, index: chs.indexOf(ch) }, crystals, quests: G.quests,
      profile: { ...S.profile, equipped: S.house.equipped }, bossOpen, labelsEl: document.getElementById('labels'),
      hooks: {
        onNear: (n) => { G.near = n; G.hud?.prompt(n); },
        onCrystal: (c) => Panels.crystalInfo(courseId, c),
        onQuest: (q) => Panels.questDialog(q, { onAccept: () => startMission(q), onLater: () => { St.skipMission(q); toast('Okay — this quest will wait for you.'); } }),
        onBoss: () => bossGate(courseId, ch.id),
        onMap: () => realmMap(course.home),
        onLibrary: () => enterLibrary(),
      },
    });
    G.engine.setStage(stage); G.stage = stage;
    G.hud = new Hud({ courseId, ch, stage });
    setTouch(true);
    G.input.enabled = true;
    // narrative entry line from the Game Management Agent
    setTimeout(() => toast(`${course.name} · ${ch.name}. Villagers with <b>!</b> have quests for you.`, { icon: 'quest', ms: 5200 }), 600);
  }, '', (() => { const r = realmById(course.home); return { place: ch.name, region: `${course.name} · ${r.name}`, color: r.palette.primary, kind: 'district', realm: r }; })());
}

export function startMission(q) {
  if (q.ch && q.ch !== G.ch) {
    // the quest lives in another district: travel there first
    return district(G.course, q.ch).then(() => setTimeout(() => startMission({ ...q, ch: G.ch }), 400));
  }
  // missions are played outside, so step out of the library first
  if (G.mode === 'library') return leaveLibrary().then(() => startMission(q));
  G.input.enabled = false; G.hud?.hide(true);
  Missions.run({ ...q, course: G.course, ch: G.ch }, { stage: G.stage, onClose: afterMission });
}
export function afterMission(res) {
  G.input.enabled = true; G.hud?.hide(false);
  if (!res) return;
  // reflect the learner-model update in the 3D world
  for (const [cid, m] of Object.entries(res.after || {})) G.stage.refreshCrystal?.(cid, m, St.conceptState(cid).dim);
  if (St.allRestored(G.course, G.ch)) { G.stage.openGate?.(); }
  G.quests = St.recommend(G.course);
  G.stage.setQuests?.(G.quests);
  G.hud?.refresh(G.quests);
  if (res.unlocked) setTimeout(() => toast(`New district unlocked: <b>${res.unlocked.name}</b>`, { icon: 'spark', ms: 6000 }), 800);
  if (res.correction) setTimeout(() => Panels.levelCorrection(res.correction), 1200);
}
function bossGate(courseId, chId) {
  const S = St.state();
  const ch = CHAPTERS[courseId].find((c) => c.id === chId);
  const open = St.allRestored(courseId, chId) || S.courses[courseId].bossPassed.includes(chId);
  Panels.bossDialog(courseId, ch, open, { onEnter: () => startMission({ type: 'boss', concept: ch.concepts[0].id, ch: chId, kind: 'main', reason: 'Mixes every concept of this district.' }) });
}

/* ---------------- course library: walk in, walk out ---------------- */
let doorFade, passingDoor = false;
// A quick dip to black for walking through a door. No loading card.
async function throughDoor(change) {
  doorFade ??= document.body.appendChild(el('<div class="door-fade"></div>'));
  passingDoor = true; G.input.enabled = false;
  doorFade.style.display = 'block';
  await gsap.to(doorFade, { opacity: 1, duration: 0.25 });
  try { await change(); } catch (e) { console.error(e); toast('The door is stuck. Please try again.'); }
  await gsap.to(doorFade, { opacity: 0, duration: 0.35 });
  doorFade.style.display = 'none';
  passingDoor = false; G.input.enabled = true;
}

// One entry per chapter bookshelf: its name, how far the player is, and what is waiting there.
function libraryChapters(courseId) {
  return CHAPTERS[courseId].map((chapter, i) => {
    const locked = !St.isUnlocked(courseId, chapter.id);
    const mastery = Math.round(chapter.concepts.reduce((sum, c) => sum + St.conceptState(c.id).m, 0) / chapter.concepts.length);
    const waiting = G.quests.filter((q) => q.ch === chapter.id).length;
    const note = locked ? 'Locked' : `${mastery}% mastery` + (waiting ? ` · ${waiting} mission${waiting > 1 ? 's' : ''}` : '');
    return { id: chapter.id, name: chapter.name, number: i + 1, locked, mastery, note };
  });
}

/** Walk from the district into its course library. The district waits outside, so walking back out is quick. */
export function enterLibrary() {
  if (G.mode !== 'district' || passingDoor) return;
  const course = courseById(G.course), S = St.state();
  return throughDoor(async () => {
    closeAll();
    const library = await createLibrary({
      engine: G.engine, input: G.input, realm: realmById(course.home), chapters: libraryChapters(G.course),
      look: profileDesign(S.profile), wearing: S.house.equipped, labelsEl: document.getElementById('labels'),
      hooks: {
        busy: () => anyModal(),
        onNear: (n) => { G.near = n; G.hud?.prompt(n); },
        onShelf: (chapterId) => chapterShelf(G.course, chapterId),
        onDesk: () => studyDesk(G.course),
        onTutor: () => Panels.tutor(G.course),
        onLeave: () => leaveLibrary(),
      },
    });
    G.outside = G.stage; G.outside.setActive(false);
    G.engine.setStage(library, { keepPrevious: true }); G.stage = library; G.mode = 'library';
    G.hud?.setPlace('Course library', `${course.code} · ${course.name}`);
  });
}

/** Walk back out to the district. */
export function leaveLibrary() {
  if (G.mode !== 'library' || passingDoor) return Promise.resolve();
  return throughDoor(() => {
    closeAll();
    const district = G.outside; G.outside = null;
    G.engine.setStage(district); G.stage = district; G.mode = 'district';
    district.setActive(true);
    G.hud?.setPlace();
  });
}

export function house({ editing = false } = {}) {
  return fade(async () => {
    clearUI(); G.mode = 'house';
    const S = St.state();
    let view = null;
    // Editing the profile happens at the wardrobe mirror. The house panel steps aside meanwhile.
    const startEditing = () => {
      if (view.editing) return;
      view.setEditing(true);
      openProfileEditor({ stage, onClose: () => view.setEditing(false) });
    };
    const stage = await createHouse({
      look: profileDesign(S.profile), major: S.profile.major, placed: S.house.placed, equipped: S.house.equipped, level: S.level,
      engine: G.engine, input: G.input,
      hooks: { busy: () => anyModal(), onNear: (near) => view?.prompt(near), onProfile: startEditing },
    });
    G.engine.setStage(stage); G.stage = stage;
    view = Panels.houseUI(stage, { onLeave: leaveHouse, onProfile: startEditing });
    G.houseView = { startEditing };
    if (G.input.isTouch) setTouch(true);
    if (editing) startEditing();
  }, '', { place: 'Your house', region: 'Home' });
}

// Back to the last course, or to the map when a change of major has closed that course to the player.
function leaveHouse() {
  const courseId = G.course || 'ds201';
  if (courseById(courseId) && St.canPlayCourse(courseId)) return district(courseId, G.ch || 'c2');
  return worldMap(St.state().profile.major);
}

/** The Profile button: go to the house and start editing at the mirror. */
export function editProfile() {
  closeAll();
  if (G.mode === 'house') return G.houseView.startEditing();
  return house({ editing: true });
}
export function escapeRoom(opts) {
  return fade(async () => {
    clearUI(); G.mode = 'escape';
    const stage = await createEscapeRoom({ look: profileDesign(St.state().profile), body: St.state().profile.body, major: St.state().profile.major, mate: opts.mate, mode: opts.mode, labelsEl: document.getElementById('labels'), engine: G.engine });
    G.engine.setStage(stage, { bloom: 0.3, bloomThreshold: 0.85 }); G.stage = stage;
    Panels.escapeUI(stage, { ...opts, onLeave: () => district(G.course || 'ds201', G.ch || 'c2') });
  }, '', { place: opts.mode === 'versus' ? 'Versus room' : 'Co-op room', region: 'Escape room', color: '#7fd8e8' });
}
export async function portal(role) {
  // a player (or the other staff role) stays where they are; the API refuses them as well
  const user = await authService.currentUser();
  if (user?.role !== role) return toast(`This page is only for ${role === 'admin' ? 'Admins' : 'Instructors'}.`);
  return fade(async () => {
    clearUI(); G.mode = 'portal'; G.stage && (G.engine.stage = null);
    openPortal(role, { onSignOut: logout });
  }, role === 'admin' ? 'Opening the Admin portal' : 'Opening the Instructor portal');
}
export async function logout() {
  await authService.logout();
  St.forgetPlayer();
  title();
}
/** Settings can be opened from the maps too, so the language and Log out are always in reach. */
export function openSettings() { Panels.settings({ onLogout: logout }); }

/* ---------------- break reminder (FR6.10) ---------------- */
function checkBreak() {
  const S = St.state();
  if (G.mode !== 'district' || S.breakShown) return;
  if (St.minutesPlayed() >= 40) { S.breakShown = true; St.save(); Panels.breakReminder(); }
}
export { anyModal };
