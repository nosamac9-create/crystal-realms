import * as THREE from 'three';
import gsap from 'gsap';
import { el, modal, toast, icons, esc, mbar, ui } from './dom.js';
import * as St from '../state.js';
import { CHAPTERS, MISSION_NAMES, COURSE_SHELF, PLAYERS, BADGES, DECOR, CHAR_ITEMS, QUICK_MESSAGES, QUEST_LINES, HELP, conceptById, courseById, majorById, MAJORS } from '../data/content.js';
import { makeCrystal } from '../art/crystal.js';
import { MAT } from '../art/buildings.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { G, startMission, escapeRoom } from '../app.js';
import { openGuideDialogue } from './guide-dialogue.js';
import { explanationPages } from './guide-pages.js';
import { guideNote, fillGuideSlots } from './guide-plate.js';

const ic = (n, s = 22) => icons[n]().replace('<svg', `<svg width="${s}" height="${s}"`);
const L = () => St.state().profile.lang;
const language = () => (L() === 'ar' ? 'ar' : 'en');
const tr = (o) => o[language()];
// a guide talks in the dialogue box, and comes to the player if the scene is 3D
const guideSays = (kind, pages, onClose) => openGuideDialogue({ kind, pages, stage: G.stage, rtl: language() === 'ar', onClose });
const dirAttr = () => (L() === 'ar' ? 'dir="rtl" lang="ar"' : '');

/* ---------------- Mission hub: one main + two side missions with reasons (FR5.1–5.2, UC-03) ---------------- */
export function hub(courseId, quests) {
  const md = modal(`<div class="head">${ic('quest', 34)}<h2>Mission hub</h2><span class="chip teal">Chosen for you from your knowledge map</span></div>
    <div class="stack">${quests.map((q, i) => `
      <div class="card ${q.kind === 'main' ? 'hl' : ''}" style="display:grid;grid-template-columns:1fr auto;gap:14px;align-items:center">
        <div class="stack" style="gap:6px">
          <div class="row"><span class="ribbon ${q.kind === 'main' ? 'gold' : 'teal'}">${q.kind === 'main' ? 'Main mission' : 'Side mission'}</span>${q.restore ? '<span class="chip dim">Restore</span>' : ''}<span class="chip">${MISSION_NAMES[q.type]}</span><span class="chip">${'★'.repeat(q.diff)}${'☆'.repeat(3 - q.diff)} difficulty</span></div>
          <b class="h" style="font-size:19px">${esc(conceptById(q.concept)?.name)}</b>
          <span class="small"><b>Why:</b> ${esc(q.reason)}</span>
          <span class="small muted">From a villager in ${esc(CHAPTERS[courseId].find((c) => c.id === q.ch)?.name)} · about ${q.type === 'match' ? 2 : 3}–${q.type === 'duel' ? 5 : 4} minutes</span>
        </div>
        <div class="stack" style="gap:6px"><button class="btn ${q.kind === 'main' ? 'gold' : ''}" data-play="${i}">Play</button><button class="btn xs paper" data-skip="${i}">Not now</button></div>
      </div>`).join('')}</div>
    ${courseById(courseId).id === 'ds201' && St.state().uploads.length ? `<p class="small muted" style="margin-top:12px">Personal missions from your own notes are on your private shelf in the course library.</p>` : ''}`, { cls: '' });
  md.el.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => { md.close(); startMission(quests[+b.dataset.play]); }));
  md.el.querySelectorAll('[data-skip]').forEach((b) => (b.onclick = () => { St.skipMission(quests[+b.dataset.skip]); b.closest('.card').style.opacity = 0.5; b.disabled = true; toast('Skipped. Concepts you skip often will come back in a different form.'); }));
}

/* Villager presents a quest as a story (FR10.10) */
export function questDialog(q, { onAccept, onLater }) {
  const c = conceptById(q.concept);
  const line = q.restore ? QUEST_LINES.restore(c.name) : q.kind === 'main' ? QUEST_LINES.main(c.name) : QUEST_LINES.side(c.name);
  const md = modal(`<div class="speech"><div class="portrait" style="background:rgba(214,178,110,.1)">${ic('friends', 70)}</div><div><div class="who">Villager · ${q.kind === 'main' ? 'Main quest' : 'Side quest'}</div><div class="bubble">${esc(line)}</div></div></div>
    <div class="card" style="margin-top:14px"><div class="row"><span class="chip">${MISSION_NAMES[q.type]}</span>${q.restore ? '<span class="chip dim">Restore mission</span>' : ''}<span class="small muted">${esc(q.reason)}</span></div></div>
    <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn paper" data-l>Maybe later</button><button class="btn gold" data-a>Accept quest</button></div>`, { cls: 'narrow' });
  md.el.querySelector('[data-a]').onclick = () => { md.close(); onAccept(); };
  md.el.querySelector('[data-l]').onclick = () => { md.close(); onLater(); };
}

export function crystalInfo(courseId, c) {
  const s = St.conceptState(c.id);
  const pre = (c.pre || []).map((p) => conceptById(p)?.name).filter(Boolean);
  const q = G.quests.find((x) => x.concept === c.id);
  const md = modal(`<div class="head">${ic('crystal', 34)}<h2>${esc(c.name)}</h2>${s.dim ? '<span class="ribbon plum">Dimming</span>' : s.m >= 70 ? '<span class="ribbon teal">Restored</span>' : ''}</div>
    <div class="stack"><div>${mbar(s.m, s.dim)}</div>
    <p class="small muted">${s.dim ? `Not practised for ${s.last} days — the crystal is fading. A Restore mission brings it back.` : `Last practised ${s.last === 0 ? 'today' : s.last + ' days ago'}.`}</p>
    ${pre.length ? `<p><b>Builds on:</b> ${pre.map(esc).join(', ')}</p>` : '<p><b>Builds on:</b> nothing — a starting concept.</p>'}
    <div class="row" style="justify-content:flex-end">${q ? `<button class="btn gold" data-p>Play its ${q.kind} mission</button>` : `<button class="btn" data-r>Practise now</button>`}</div></div>`, { cls: 'narrow' });
  md.el.querySelector('[data-p]')?.addEventListener('click', () => { md.close(); startMission(q); });
  md.el.querySelector('[data-r]')?.addEventListener('click', () => { md.close(); startMission({ kind: 'side', concept: c.id, ch: G.ch, type: 'duel', diff: 1, restore: s.dim, reason: 'Chosen from the crystal.' }); });
}

const TUTOR_GREETING = {
  en: 'Hello, explorer! I explain things in full whenever you need. Which concept should we go through?',
  ar: 'أهلًا! أنا هنا لأشرح لك أي مفهوم بالتفصيل. اختر مفهومًا:',
};
const NOTHING_WEAK = {
  en: 'Hello, explorer! Your crystals here are holding their light, so there is nothing to go through today.',
  ar: 'أهلًا! بلوراتك هنا ما زالت مضيئة، فلا يوجد ما نراجعه اليوم.',
};

// Talking to the Tutor Guide at his lectern: he offers the three weakest concepts.
export function tutor(courseId) {
  const weak = (CHAPTERS[courseId] || []).flatMap((c) => c.concepts).map((c) => ({ c, s: St.conceptState(c.id) })).filter((x) => x.s.seen && x.s.m < 60).sort((a, b) => a.s.m - b.s.m).slice(0, 3);
  const choices = weak.map((x) => ({ label: x.c.name, note: `${x.s.m}%`, pages: explanationPages(x.c.id, language()) }));
  const page = choices.length ? { lines: [tr(TUTOR_GREETING)], choices } : { lines: [tr(NOTHING_WEAK)] };
  guideSays('tutor', [page]);
}

export function bossDialog(courseId, ch, open, { onEnter }) {
  const done = ch.concepts.filter((c) => St.conceptState(c.id).m >= 70).length;
  const passed = St.state().courses[courseId].bossPassed.includes(ch.id);
  const md = modal(`<div class="head">${ic('sword', 34)}<h2>${esc(ch.name)} boss gate</h2><span class="ribbon ${open ? 'gold' : 'gray'}">${open ? 'Open' : 'Sealed'}</span></div>
    ${open ? `<p>The district boss mixes every concept here. Explanations are saved for the end so the fight flows.${passed ? ' You have beaten this boss before — you can challenge it again.' : ' Beat it to unlock the next district.'}</p>` : `<p>The seal breaks when every crystal in this district is restored (70% or more). <b>${done} of ${ch.concepts.length}</b> restored so far.</p>
      <div class="stack" style="margin-top:12px">${ch.concepts.map((c) => { const s = St.conceptState(c.id); return `<div style="display:grid;grid-template-columns:160px 1fr;gap:10px;align-items:center"><b>${esc(c.name)}</b>${mbar(s.m, s.dim)}</div>`; }).join('')}</div>`}
    <div class="row" style="margin-top:16px;justify-content:flex-end">${open ? '<button class="btn coral" data-e>Enter the boss challenge</button>' : '<button class="btn" data-x>Back to restoring</button>'}</div>`, { cls: 'narrow' });
  md.el.querySelector('[data-e]')?.addEventListener('click', () => { md.close(); onEnter(); });
  md.el.querySelector('[data-x]')?.addEventListener('click', () => md.close());
}

const LEVEL_MOVED = {
  up: {
    en: 'Your first missions went better than your starting level suggested, so I moved you up a little — no point spending time on what you already know.',
    ar: 'أداؤك في أول المهام أعلى من مستوى البداية، لذلك رفعنا مستوى المهام قليلًا حتى لا تضيع وقتك فيما تعرفه.',
  },
  down: {
    en: 'Your first missions were harder than expected, so I moved your starting level down a little to build the basics first.',
    ar: 'المهام الأولى كانت أصعب من المتوقع، لذلك خفّضنا المستوى قليلًا لنبني الأساس أولًا.',
  },
};

export function levelCorrection(dir) {
  guideSays('tutor', [{ label: 'Your starting level', lines: [tr(LEVEL_MOVED[dir === 'up' ? 'up' : 'down'])] }]);
}
export function breakReminder() {
  const md = modal(`<div class="head">${ic('spark', 34)}<h2>Time for a short break?</h2></div><p>You've been playing for 40 minutes. A five-minute break helps new crystals stay bright. Your progress is saved.</p><div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn paper" data-x>Keep playing</button><button class="btn gold" data-x>Take a break</button></div>`, { cls: 'narrow' });
  md.el.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => md.close()));
}

/* ---------------- Knowledge map: 3D crystal constellation linked by prerequisites (FR8.2–8.3) ---------------- */
export function knowledge(courseId, { first = false, onClose } = {}) {
  const chs = CHAPTERS[courseId], S = St.state(), cs = S.courses[courseId];
  const all = chs.flatMap((ch) => ch.concepts.map((c) => ({ ...c, ch: ch.id, s: St.conceptState(c.id), locked: !cs?.unlocked.includes(ch.id) })));
  const weak = all.filter((x) => !x.locked && x.s.seen).sort((a, b) => a.s.m - b.s.m).slice(0, 4);
  const dims = all.filter((x) => x.s.dim);
  const md = modal(`<div class="head">${ic('crystal', 34)}<h2>Knowledge map</h2><span class="chip teal">${esc(courseById(courseId).name)} · ${St.overall(courseId)}% overall</span>${first ? '<span class="ribbon gold">Your starting crystals</span>' : ''}</div>
    <div class="kn"><div class="kn-canvas"><canvas></canvas><div class="kn-labels" style="position:absolute;inset:0;pointer-events:none"></div>
      <div class="kn-legend"><span class="chip">Brightness + % = mastery</span><span class="chip dim">Flicker = dimming</span><span class="chip">Lines = prerequisites</span><span class="chip">Grey island = locked district</span></div></div>
      <div class="stack" style="align-content:start">
        <div class="card"><h3>Weakest concepts</h3><div class="stack" style="gap:8px;margin-top:8px">${weak.map((x) => `<div><b class="small">${esc(x.name)}</b>${mbar(x.s.m, x.s.dim)}</div>`).join('')}</div></div>
        <div class="card"><h3>Dimming crystals</h3><p class="small" style="margin-top:6px">${dims.length ? dims.map((x) => `<b>${esc(x.name)}</b> (${x.s.m}%, ${x.s.last} days)`).join(', ') + '. A Restore mission is waiting for each.' : 'None — everything is holding its light.'}</p></div>
        <div class="card"><h3>Recurring misconception</h3><p class="small" style="margin-top:6px">Reading a stack from the bottom instead of the top (seen in 3 recent answers).</p></div>
        <p class="small muted">Updated by the Learner Analysis Agent after every mission.</p>
      </div></div>`, { cls: 'wide', onClose: () => { alive = false; renderer.dispose(); onClose?.(); } });
  const host = md.el.querySelector('.kn-canvas'), canvas = host.querySelector('canvas'), labels = host.querySelector('.kn-labels');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c2530'); scene.fog = new THREE.Fog('#1c2530', 45, 100);
  { const pmg = new THREE.PMREMGenerator(renderer); scene.environment = pmg.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; pmg.dispose(); }
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#e8eef8', '#2a3240', 0.8)); const dl = new THREE.DirectionalLight('#ffe8cc', 2.2); dl.position.set(5, 10, 6); scene.add(dl);
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1200 }, () => (Math.random() - 0.5) * 120), 3)), new THREE.PointsMaterial({ color: '#fff6d8', size: 0.12 })); scene.add(stars);
  const pos = {}, objs = [], tags = [];
  chs.forEach((ch, i) => {
    const locked = !cs?.unlocked.includes(ch.id);
    const cx = (i - (chs.length - 1) / 2) * 12.5, cz = (i % 2) * -4;
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3, 1.8, 48), locked ? MAT.rock('#6a6a70', 3) : MAT.stone(['#c8c0a8', '#d8c8a8', '#b8c0c8', '#c8b8b8'][i % 4]));
    isl.position.set(cx, -1, cz); scene.add(isl);
    const t = el(`<div class="tag3d ${locked ? 'locked' : 'lib'}" style="position:absolute"><b>${esc(ch.name)}</b>${locked ? '<i>Locked</i>' : cs.bossPassed.includes(ch.id) ? '<i>Boss passed</i>' : ''}</div>`); labels.appendChild(t); tags.push({ p: new THREE.Vector3(cx, -2.2, cz + 4.8), el: t, below: true });
    ch.concepts.forEach((c, k) => {
      const s = St.conceptState(c.id); const a = (k / ch.concepts.length) * Math.PI * 2;
      const p = new THREE.Vector3(cx + Math.cos(a) * 3.4, 0, cz + Math.sin(a) * 3.4);
      const cr = makeCrystal(s.m, { dim: s.dim, locked, scale: 0.62 }); cr.position.copy(p); scene.add(cr); objs.push(cr); pos[c.id] = p;
      const tg = el(`<div class="tag3d ${s.dim ? 'dim' : locked ? 'locked' : ''}" style="position:absolute;font-size:11px;padding:2px 7px"><b style="font-size:12px">${esc(c.name)}</b><span class="pct" style="font-size:13px">${locked ? '—' : s.m + '%'}</span></div>`); labels.appendChild(tg); tags.push({ p: p.clone().setY(2.1), el: tg });
    });
  });
  for (const ch of chs) for (const c of ch.concepts) for (const p of c.pre) if (pos[p]) {
    const a = pos[p].clone().setY(1.2), b = pos[c.id].clone().setY(1.2), m = a.clone().lerp(b, 0.5).setY(2.6);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, m, b).getPoints(20)), new THREE.LineBasicMaterial({ color: '#e8c27a', transparent: true, opacity: 0.7 })));
  }
  let yaw = 0, pitch = 0.9, dist = 50, alive = true, drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; yaw -= (e.clientX - drag[0]) * 0.006; pitch = Math.max(0.15, Math.min(1.2, pitch + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('wheel', (e) => { dist = Math.max(16, Math.min(70, dist + Math.sign(e.deltaY) * 2)); e.preventDefault(); }, { passive: false });
  gsap.from({ d: 60 }, { d: 60, duration: 0 });
  const t0 = performance.now(); const v = new THREE.Vector3();
  const loop = () => {
    if (!alive) return; requestAnimationFrame(loop);
    const w = host.clientWidth, h = host.clientHeight; if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const t = (performance.now() - t0) / 1000;
    if (!drag) yaw += 0.0015;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, 0, -1);
    objs.forEach((o) => o.userData.tick(t));
    renderer.render(scene, cam);
    for (const tg of tags) { v.copy(tg.p).project(cam); tg.el.style.transform = `translate(-50%,${tg.below ? '0' : '-100%'}) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`; tg.el.style.display = v.z < 1 ? '' : 'none'; }
  };
  loop();
}

/* ---------------- Course library: course shelf + private shelf (FR11.5–11.9, UC-11) ---------------- */
export function library(courseId, { onPersonal } = {}) {
  const S = St.state();
  const shelf = COURSE_SHELF[courseId] || [];
  const render = (msg = '') => {
    const mine = S.uploads.filter((u) => u.course === courseId);
    md.set(`<div class="head">${ic('book', 34)}<h2>Course library</h2><span class="chip">${esc(courseById(courseId).name)}</span></div>
      <div class="grid2">
        <div class="stack"><h3>Course shelf</h3><p class="small muted">Extra material added by the Admin and validated by an instructor.</p>
          ${shelf.length ? shelf.map((b, i) => `<div class="card spread"><div><b>${esc(b.title)}</b><br><span class="small muted">${b.pages} pages · ${esc(b.by)}</span></div><button class="btn xs" data-open="${i}">Read</button></div>`).join('') : '<p class="muted">Nothing on this shelf yet.</p>'}
        </div>
        <div class="stack"><h3>My private shelf</h3><p class="small muted">Only you can see these. Personal missions are made from your notes and don't count toward XP or leaderboards.</p>
          ${mine.map((u) => `<div class="card stack" style="gap:8px"><div class="spread"><b>${esc(u.name)}</b><span class="chip">${u.pages} pages</span></div>${u.missions.map((m, k) => `<div class="spread"><span class="small"><span class="chip teal">Personal</span> ${esc(m.title)}</span><button class="btn xs gold" data-pm="${u.id}:${k}">Play</button></div>`).join('')}</div>`).join('')}
          <label class="card stack" style="border-style:dashed;cursor:pointer;text-align:center;justify-items:center">${ic('upload', 34)}<b>Upload notes or slides (PDF)</b><span class="small muted">PDF only, up to 20 MB</span><input type="file" accept="application/pdf,.pdf" hidden></label>
          ${msg}
        </div>
      </div>`);
    md.el.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => reader(shelf[+b.dataset.open])));
    md.el.querySelectorAll('[data-pm]').forEach((b) => (b.onclick = () => { const [uid, k] = b.dataset.pm.split(':'); const u = S.uploads.find((x) => x.id === uid); md.close(); onPersonal ? onPersonal({ ...u.missions[k], kind: 'side' }) : startMission({ ...u.missions[k], kind: 'side', personal: true }); }));
    md.el.querySelector('input[type=file]').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (!/\.pdf$/i.test(f.name) || (f.type && f.type !== 'application/pdf')) return render('<div class="card" style="border-color:var(--bad)"><b>That file is not a PDF.</b> Upload a PDF file up to 20 MB.</div>');
      if (f.size > 20 * 1024 * 1024) return render('<div class="card" style="border-color:var(--bad)"><b>That file is too large.</b> The limit is 20 MB.</div>');
      render('<div class="card hl"><b>Reading your notes…</b> The Mission Generation Agent is making personal missions.</div>');
      setTimeout(() => {
        if (f.size < 600) return render('<div class="card" style="border-color:var(--bad)"><b>No readable text found.</b> This PDF can\'t be used — try a text-based PDF instead of a scan.</div>');
        S.uploads.push({ id: 'u' + Date.now(), name: f.name, pages: Math.max(1, Math.round(f.size / 40000)), course: courseId, missions: [{ type: 'duel', concept: 'push', title: `Personal: Crystal Duel from ${f.name}` }, { type: 'sequence', concept: 'pop', title: `Personal: Sequence Builder from ${f.name}` }] });
        St.save(); render('<div class="card" style="border-color:var(--ok)"><b>Done!</b> Two personal missions are ready on your private shelf.</div>');
      }, 1400);
    };
  };
  const md = modal('', { cls: 'wide' }); render();
}
function reader(b) {
  const md = modal(`<div class="head">${ic('book', 30)}<h2>${esc(b.title)}</h2></div><div class="card" style="background:#fff;min-height:320px;display:grid;gap:10px;align-content:start"><b>Page 1 of ${b.pages}</b><div style="height:12px;width:60%;background:#2f5f9a;border-radius:4px"></div>${'<div style="height:9px;background:#e6dcc8;border-radius:4px"></div>'.repeat(10)}</div><div class="row" style="margin-top:12px;justify-content:space-between"><span class="small muted">${esc(b.by)}</span><button class="btn sm" data-x>Close</button></div>`, { cls: 'narrow' });
  md.el.querySelector('[data-x]').onclick = () => md.close();
}

/* ---------------- Exam planner (FR11.1–11.4, UC-10) ---------------- */
export function planner(courseId) {
  const S = St.state(), cs = S.courses[courseId];
  const render = (err = '') => {
    const p = cs.examDate ? St.planFor(courseId, cs.examDate) : null;
    const plan = p && !p.error ? p : null;
    md.set(`<div class="head">${ic('calendar', 34)}<h2>Exam planner</h2><span class="chip">${esc(courseById(courseId).name)}</span></div>
      <div class="row" style="align-items:end"><div class="field"><label for="ed">Exam date</label><input id="ed" type="date" class="input ${err ? 'err' : ''}" value="${cs.examDate || ''}" style="width:220px"></div><button class="btn" data-set>Save date</button>${plan ? `<span class="card hl" style="padding:8px 14px"><b class="h" style="font-size:22px">${plan.days}</b> days left</span>` : ''}</div>
      ${err ? `<p class="ferr" style="margin-top:6px">${err}</p>` : ''}
      ${plan ? `
        ${plan.tooFew ? '<div class="card" style="margin-top:12px;border-color:var(--coral)"><b>Not enough days for every concept.</b> Your plan focuses on your weakest concepts first.</div>' : ''}
        <div class="grid2" style="margin-top:14px;grid-template-columns:1fr 300px">
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px">${plan.plan.map((d, i) => `<div class="card ${i === 0 ? 'hl' : ''}" style="padding:10px;min-height:120px"><b class="small">${i === 0 ? 'Today' : d.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</b><div class="stack" style="gap:5px;margin-top:6px">${d.review ? '<span class="chip ok">Exam day</span>' : d.items.length ? d.items.map((x) => `<span class="chip teal" style="white-space:normal">${esc(x)}</span>`).join('') : '<span class="small muted">Review</span>'}</div></div>`).join('')}</div>
          <div class="card hl stack"><h3>Today's target</h3>${plan.plan[0].items.map((x) => `<div class="spread"><b>${esc(x)}</b><span class="chip">${St.conceptState(Object.values(CHAPTERS[courseId]).flatMap((c) => c.concepts).find((c) => c.name === x)?.id).m}%</span></div>`).join('') || '<p>Review day</p>'}<p class="small muted">Re-planned every day from your actual progress by the Learner Analysis Agent.</p><button class="btn gold" data-go>Play today's first mission</button></div>
        </div>` : '<p class="muted" style="margin-top:12px">Add your exam date to get daily study targets.</p>'}`);
    md.el.querySelector('[data-set]').onclick = () => { const v = md.el.querySelector('#ed').value; if (!v) return render('Choose a date.'); const r = St.planFor(courseId, v); if (r.error) return render('That date has already passed. Choose a date after today.'); cs.examDate = v; St.save(); render(); toast('Daily targets updated.'); };
    md.el.querySelector('[data-go]')?.addEventListener('click', () => { md.close(); if (G.quests[0]) startMission(G.quests[0]); });
  };
  const md = modal('', { cls: 'wide' }); render();
}

/* ---------------- Friends, player cards, challenges (FR13.1–13.5, 13.8, 13.12–13.13) ---------------- */
export function friends() {
  const S = St.state();
  const render = (msg = '') => {
    const list = PLAYERS.filter((p) => S.friends.includes(p.id) && !S.blocked.includes(p.id));
    md.set(`<div class="head">${ic('friends', 34)}<h2>Friends</h2><span class="chip">${list.length} friends</span></div>
      <div class="grid2" style="grid-template-columns:1.3fr 1fr">
        <div class="stack">
          <div class="row"><input class="input" id="add" placeholder="Add a friend by display name" style="flex:1"><button class="btn sm" data-add>Add</button></div>${msg}
          ${list.map((p) => `<button class="card spread" style="text-align:start;cursor:pointer" data-card="${p.id}"><span class="row"><span class="medal" style="width:44px;height:44px;font-size:17px">${p.name[0]}</span><span><b>${p.name}</b> <span class="small muted">· Level ${p.level} · ${majorById(p.major).name}</span><br><span class="small" style="color:${p.status === 'offline' ? 'var(--ink2)' : 'var(--ok)'};font-weight:800">${p.status === 'online' ? '● Online' : p.status === 'in-mission' ? '● In a mission' : '○ Offline'}</span></span></span><span class="chip">Player card</span></button>`).join('')}
        </div>
        <div class="stack">
          <div class="card hl stack"><span class="ribbon">Challenge request</span><p><b>Joury</b> challenges you to a live Escape Room in Data Structures.</p><div class="row"><button class="btn sm gold" data-acc>Accept</button><button class="btn sm paper" data-dec>Decline</button></div></div>
          <div class="card stack"><h3>Random match</h3><p class="small muted">Find a player-learner in the same course at a similar level.</p><button class="btn sm" data-rand>Find a match</button></div>
          ${S.blocked.length ? `<div class="card"><h3>Blocked</h3><p class="small">${S.blocked.map((id) => PLAYERS.find((p) => p.id === id).name).join(', ')}</p></div>` : ''}
        </div>
      </div>`);
    md.el.querySelector('[data-add]').onclick = () => {
      const n = md.el.querySelector('#add').value.trim().toLowerCase(); const p = PLAYERS.find((x) => x.name.toLowerCase() === n);
      if (!n) return render('<p class="ferr">Type a display name.</p>');
      if (!p) return render(`<p class="ferr">No player-learner is called “${esc(n)}”. Try Nouf, Sara or Hessa.</p>`);
      if (S.friends.includes(p.id)) return render(`<p class="small muted">${p.name} is already your friend.</p>`);
      S.friends.push(p.id); St.save(); render(`<p class="small" style="color:var(--ok);font-weight:800">${p.name} added as a friend.</p>`);
    };
    md.el.querySelectorAll('[data-card]').forEach((b) => (b.onclick = () => playerCard(PLAYERS.find((p) => p.id === b.dataset.card), { onChange: () => render() })));
    md.el.querySelector('[data-acc]').onclick = () => { md.close(); chooseMode(PLAYERS[0], true); };
    md.el.querySelector('[data-dec]').onclick = (e) => { e.target.closest('.card').innerHTML = '<p class="small muted">Challenge declined. Joury has been told.</p>'; };
    md.el.querySelector('[data-rand]').onclick = (e) => { e.target.textContent = 'Searching…'; e.target.disabled = true; setTimeout(() => { md.close(); const p = PLAYERS.find((x) => x.id === 'hessa'); toast(`Matched with <b>${p.name}</b> (level ${p.level}, same course).`); chooseMode(p, false); }, 1400); };
  };
  const md = modal('', { cls: 'wide' }); render();
}
export function playerCard(p, { onChange } = {}) {
  const S = St.state(), friend = S.friends.includes(p.id);
  const md = modal(`<div class="head"><span class="medal" style="width:64px;height:64px;font-size:26px">${p.name[0]}</span><div><h2>${p.name}</h2><span class="small muted">Level ${p.level} · ${majorById(p.major).name} · ${p.status === 'offline' ? 'Offline' : 'Online'}</span></div></div>
    <div class="row"><span class="chip">${friend ? 'Friend' : 'Not a friend'}</span><span class="chip teal">Data Structures mastery ${p.mastery}%</span></div>
    <div class="row" style="margin-top:16px">${p.status !== 'offline' ? '<button class="btn gold" data-ch>Challenge</button>' : '<button class="btn" disabled>Offline</button>'}${friend ? '' : '<button class="btn" data-f>Add friend</button>'}<button class="btn paper" data-rep>Report</button><button class="btn coral" data-bl>Block</button></div>`, { cls: 'narrow' });
  md.el.querySelector('[data-ch]')?.addEventListener('click', () => { md.close(); sendChallenge(p); });
  md.el.querySelector('[data-f]')?.addEventListener('click', () => { S.friends.push(p.id); St.save(); md.close(); toast(`${p.name} added as a friend.`); onChange?.(); });
  md.el.querySelector('[data-bl]').onclick = () => { S.blocked.push(p.id); S.friends = S.friends.filter((x) => x !== p.id); St.save(); md.close(); toast(`${p.name} is blocked. You won't see their challenges or messages.`); onChange?.(); };
  md.el.querySelector('[data-rep]').onclick = () => { S.reports.push({ player: p.id, at: Date.now() }); St.save(); md.close(); toast('Report sent to the Admin.', { icon: 'flag' }); };
}
function sendChallenge(p) {
  const md = modal(`<div class="head">${ic('door', 34)}<h2>Challenge sent to ${p.name}</h2></div><p class="muted">Waiting for ${p.name} to accept… (they have 60 seconds)</p><div class="spin"></div>`, { cls: 'narrow' });
  setTimeout(() => { if (!md.veil.isConnected) return; md.close(); if (p.id === 'nouf') return toast(`${p.name} declined the challenge.`); chooseMode(p, St.state().friends.includes(p.id), true); }, 1800);
}
function chooseMode(p, friend, theyChose = false) {
  const md = modal(`<div class="head">${ic('door', 34)}<h2>Escape Room with ${p.name}</h2></div><p>${theyChose ? `${p.name} accepted. Choose how to play:` : 'Choose how to play:'}</p>
    <div class="grid2" style="margin-top:12px"><div class="card hl stack"><h3>Co-op</h3><p class="small muted">Escape together. Each of you holds part of the clues.</p><button class="btn gold" data-m="coop">Play Co-op</button></div><div class="card stack"><h3>Versus</h3><p class="small muted">Race through the same doors. First out wins.</p><button class="btn coral" data-m="versus">Play Versus</button></div></div>`, { cls: 'narrow' });
  md.el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { md.close(); escapeRoom({ mate: p, mode: b.dataset.m, friend }); }));
}

/* ---------------- Leaderboards: opt-in, mastery-based (FR14, UC-14) ---------------- */
export function leaderboards(courseId) {
  const S = St.state();
  let tab = 'course';
  const render = () => {
    const me = { name: S.profile.displayName + ' (you)', mastery: St.overall(courseId), me: true };
    const course = [...PLAYERS.filter((p) => !S.blocked.includes(p.id)).map((p) => ({ name: p.name, mastery: p.mastery })), ...(S.leaderboard.optIn ? [me] : [])].sort((a, b) => b.mastery - a.mastery);
    const major = course.filter((x) => x.me || PLAYERS.find((p) => p.name === x.name)?.major === S.profile.major);
    const majors = MAJORS.map((m, i) => ({ name: m.name, mastery: [64, 63, 68, 61, 57, 54][i] })).sort((a, b) => b.mastery - a.mastery);
    const rows = { course, major, majors }[tab];
    md.set(`<div class="head">${ic('trophy', 34)}<h2>Leaderboards</h2><span class="chip">Ranked by mastery — never speed</span></div>
      ${S.leaderboard.optIn ? '' : `<div class="card hl spread" style="margin-bottom:14px"><span><b>Leaderboards are off for you.</b> You can look at them without appearing. Want to join?</span><button class="btn sm gold" data-in>Join leaderboards</button></div>`}
      <div class="seg" role="tablist" style="margin-bottom:12px"><button aria-pressed="${tab === 'course'}" data-t="course">${esc(courseById(courseId).name)}</button><button aria-pressed="${tab === 'major'}" data-t="major">${esc(majorById(S.profile.major).name)}</button><button aria-pressed="${tab === 'majors'}" data-t="majors">Majors vs majors</button></div>
      <ol class="stack" style="list-style:none;padding:0;margin:0;gap:6px">${rows.map((r, i) => `<li class="card" style="display:grid;grid-template-columns:44px 1fr 240px;gap:12px;align-items:center;padding:8px 14px;${r.me ? 'border-color:var(--gold);background:rgba(214,178,110,.12)' : ''}"><b class="h" style="font-size:20px;color:${i < 3 ? 'var(--gold2)' : 'var(--ink2)'}">${i + 1}</b><b>${esc(r.name)}</b>${mbar(r.mastery)}</li>`).join('')}</ol>
      ${tab === 'majors' ? '<p class="small muted" style="margin-top:8px">Average mastery of each major\'s opted-in player-learners.</p>' : ''}
      ${S.leaderboard.optIn ? '<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="link" data-out>Leave leaderboards</button></div>' : ''}`);
    md.el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { tab = b.dataset.t; render(); }));
    md.el.querySelector('[data-in]')?.addEventListener('click', () => { S.leaderboard.optIn = true; St.save(); render(); toast('You joined the leaderboards.'); });
    md.el.querySelector('[data-out]')?.addEventListener('click', () => { S.leaderboard.optIn = false; St.save(); render(); toast('You left the leaderboards. Your entry was removed.'); });
  };
  const md = modal(''); render();
}

/* ---------------- Settings & profile (FR1.3, FR1.5, FR2.2) ---------------- */
export function settings({ onLogout }) {
  const S = St.state();
  const md = modal(`<div class="head">${ic('gear', 34)}<h2>Settings</h2></div><div class="stack">
    <div class="card spread"><div><b>Hints and explanations</b><br><span class="small muted">Switch at any time. Missions stay in English.</span></div><div class="seg"><button data-l="en" aria-pressed="${S.profile.lang === 'en'}">English</button><button data-l="ar" aria-pressed="${S.profile.lang === 'ar'}">العربية</button></div></div>
    <div class="card spread"><div><b>Voice chat with non-friends</b><br><span class="small muted">Off by default. Voice is never recorded.</span></div><div class="seg"><button data-v="0" aria-pressed="${!S.profile.voiceNonFriends}">Off</button><button data-v="1" aria-pressed="${!!S.profile.voiceNonFriends}">Allow</button></div></div>
    <div class="card"><b>Play on any device</b><br><span class="small muted">Your progress is saved after every mission. Log in on a laptop or tablet to carry on where you stopped.</span></div>
    <details class="card"><summary><b>Credits</b></summary><p class="small muted" style="margin:8px 0 0">3D characters, animations, village and nature kits by Quaternius (CC0). The companion wolf, stag, dragon, bee and spider are also by Quaternius (CC0), via Poly Pizza, re-shaded here as realm spirits. Cognara's owl is "Flying Owl" by Google Data Arts Team (CC BY 3.0), via Poly Pizza, modified and re-shaded the same way. Textures from BabylonJS Assets (CC BY 4.0), three.js examples (MIT) and Poly Haven (CC0). ez-tree demo assets by Daniel Greenheck (MIT). Fonts under the SIL Open Font License. Realm landmarks modelled by us in Blender and the academy uniform recoloured from the CC0 outfit maps. The Tutor Guide and Hint Guide are built from the same Quaternius parts, with their robe, staff, capelet and lantern modelled by us in code — no AI-generated models or textures. Character designs, realms, worlds and game by Group 13, University of Jeddah.</p></details>
    <div class="row" style="justify-content:space-between"><button class="btn paper" data-p>Edit profile</button><button class="btn coral" data-o>Log out</button></div></div>`, { cls: 'narrow' });
  md.el.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { S.profile.lang = b.dataset.l; St.save(); md.el.querySelectorAll('[data-l]').forEach((x) => x.setAttribute('aria-pressed', x === b)); toast(S.profile.lang === 'ar' ? 'ستظهر التلميحات والشروحات بالعربية.' : 'Hints and explanations are now in English.'); }));
  md.el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { S.profile.voiceNonFriends = b.dataset.v === '1'; St.save(); md.el.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
  md.el.querySelector('[data-o]').onclick = () => { md.close(); onLogout(); };
  md.el.querySelector('[data-p]').onclick = () => { md.close(); profile(); };
}
export function profile() {
  const S = St.state(), acc = St.account();
  const md = modal(`<div class="head"><span class="medal" style="width:64px;height:64px;font-size:26px">${esc(S.profile.displayName[0])}</span><div><h2>${esc(S.profile.displayName)}</h2><span class="small muted">Level ${S.level} · ${majorById(S.profile.major).name}</span></div></div>
    <form class="stack" novalidate><div class="field"><label for="pn">Display name</label><input id="pn" class="input" value="${esc(S.profile.displayName)}"></div>
    <div class="field"><label for="pe">Email</label><input id="pe" class="input" type="email" value="${esc(acc?.email || '')}"></div>
    <div class="field"><label>Character</label><div class="seg"><button type="button" data-b="m" aria-pressed="${S.profile.body === 'm'}">Male</button><button type="button" data-b="f" aria-pressed="${S.profile.body === 'f'}">Female</button></div></div>
    <span class="ferr" id="perr"></span><button class="btn gold" type="submit">Save changes</button></form>`, { cls: 'narrow' });
  let body = S.profile.body;
  md.el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { body = b.dataset.b; md.el.querySelectorAll('[data-b]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
  md.el.querySelector('form').onsubmit = (e) => {
    e.preventDefault(); const n = md.el.querySelector('#pn').value.trim(), em = md.el.querySelector('#pe').value.trim();
    if (!n) return (md.el.querySelector('#perr').textContent = 'Display name cannot be empty.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return (md.el.querySelector('#perr').textContent = 'Enter a valid email address.');
    const changedBody = body !== S.profile.body;
    S.profile.displayName = n; S.profile.body = body; if (acc) acc.email = em.toLowerCase(); if (S.session) S.session.email = em.toLowerCase(); St.save(); md.close(); toast('Profile saved.');
    if (changedBody && G.mode === 'district') import('../app.js').then((A) => A.district(G.course, G.ch));
  };
}

/* ---------------- House (FR12.3–12.4) ---------------- */
export function houseUI(stage, { onLeave }) {
  const S = St.state();
  const slots = [['s1', 'Floor centre'], ['s2', 'Window corner'], ['s3', 'Table'], ['s4', 'Back wall'], ['s5', 'Shelf'], ['s6', 'Door side'], ['s7', 'Ceiling'], ['s8', 'Garden']];
  let pick = null;
  const root = el(`<div><div class="hud-top"><div class="me"><span class="medal">${esc(S.profile.displayName[0])}<small>Lv ${S.level}</small></span><span><span class="nm">${esc(S.profile.displayName)}'s house</span><br><span class="small muted">${BADGES.filter((b) => b.got).length} badges · level ${S.level}</span></span></div><div style="flex:1"></div><button class="btn sm paper" data-leave>Back to the district</button></div>
    <div class="panel" style="position:fixed;right:16px;top:84px;bottom:16px;width:min(420px,44vw);overflow:auto" id="hp"></div></div>`);
  ui().appendChild(root);
  const P = root.querySelector('#hp');
  const render = () => {
    P.innerHTML = `<div class="stack">
      <h3>Decorate</h3><p class="small muted">Pick an unlocked item, then a spot in the room.</p>
      <div class="inv">${DECOR.map((d) => `<button data-d="${d.id}" aria-pressed="${pick === d.id}" ${S.level < d.lvl ? 'disabled' : ''}>${esc(d.name)}<br><span class="small muted">${S.level < d.lvl ? 'Level ' + d.lvl : 'Unlocked'}</span></button>`).join('')}</div>
      <h3 style="font-size:16px">Spots in your room</h3><p class="small muted">Tap a filled spot with no item chosen to clear it.</p><div class="slots">${slots.map(([id, n]) => `<button class="slot ${S.house.placed[id] ? 'filled' : ''}" data-s="${id}">${S.house.placed[id] ? esc(DECOR.find((d) => d.id === S.house.placed[id]).name) : esc(n)}</button>`).join('')}</div>
      <h3>Badges</h3><div class="stack" style="gap:6px">${BADGES.map((b) => `<div class="card spread" style="padding:8px 12px;${b.got ? '' : 'opacity:.55'}"><span><b>${esc(b.name)}</b><br><span class="small muted">${esc(b.desc)}</span></span>${b.got ? icons.check().replace('<svg', '<svg width="26" height="26"') : icons.lock().replace('<svg', '<svg width="24" height="24"')}</div>`).join('')}</div>
      <h3>Character items</h3><div class="inv" style="grid-template-columns:repeat(3,1fr)">${CHAR_ITEMS.map((c) => `<button data-c="${c.id}" aria-pressed="${S.house.equipped.includes(c.id)}" ${S.level < c.lvl ? 'disabled' : ''}>${esc(c.name)}<br><span class="small muted">${S.level < c.lvl ? 'Level ' + c.lvl : S.house.equipped.includes(c.id) ? 'Wearing' : 'Wear'}</span></button>`).join('')}</div>
    </div>`;
    P.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { pick = b.dataset.d; render(); }));
    P.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
      const s = b.dataset.s;
      if (!pick) { if (S.house.placed[s]) { delete S.house.placed[s]; St.save(); stage.place(s, null); render(); } else toast('Choose an item first.'); return; }
      S.house.placed[s] = pick; St.save(); stage.place(s, pick); pick = null; render();
    }));
    P.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { const id = b.dataset.c; S.house.equipped = S.house.equipped.includes(id) ? S.house.equipped.filter((x) => x !== id) : [...S.house.equipped, id]; St.save(); stage.equip(S.house.equipped); render(); }));
  };
  render();
  root.querySelector('[data-leave]').onclick = onLeave;
}

/* ---------------- Live Escape Room UI: Co-op / Versus with chat (FR13.6–13.13, UC-12/13) ---------------- */
export function escapeUI(stage, { mate, mode, friend, onLeave }) {
  const S = St.state();
  const room = stage.room;
  let door = 0, muted = false, voice = false, mateDoor = 0, over = false, guideTalking = false;
  // the other player waits while a guide is talking
  const askGuide = (kind, pages) => { guideTalking = true; openGuideDialogue({ kind, pages, stage, rtl: kind === 'tutor' && language() === 'ar', onClose: () => { guideTalking = false; } }); };
  const credit = { you: 0, mate: 0 };
  const voiceAllowed = friend || S.profile.voiceNonFriends;
  const msgs = [{ me: false, t: mode === 'coop' ? `Hi! I can see clue cards you can't. Ask me if you need one.` : 'Good luck — race you to the exit!' }];
  const root = el(`<div><div class="hud-top"><div class="mtitle"><span class="ic">${ic('door', 26)}</span><span><b>${esc(room.name)}</b><span>${mode === 'coop' ? 'Co-op' : 'Versus'} with ${esc(mate.name)}</span></span></div><div style="flex:1"></div><button class="btn sm coral" data-leave>Leave room</button></div>
    <div class="panel" style="position:fixed;left:16px;bottom:16px;width:min(560px,52vw)" id="door"></div>
    <div class="panel" style="position:fixed;right:16px;top:84px;bottom:16px;width:min(340px,34vw)" id="chat"></div></div>`);
  ui().appendChild(root);
  const D = root.querySelector('#door'), C = root.querySelector('#chat');
  const renderDoor = (fb = '') => {
    if (over) return;
    const d = room.doors[door];
    D.innerHTML = `<div class="stack"><div class="spread"><h3>Door ${door + 1} of ${room.doors.length}</h3>${mode === 'versus' ? `<span class="chip">${esc(mate.name)}: door ${Math.min(mateDoor + 1, 3)} of 3</span>` : `<span class="chip teal">You ${credit.you} · ${esc(mate.name)} ${credit.mate}</span>`}</div>
      <p class="q" style="font-size:18px">${esc(d.q.replace(/^Door \d: /, ''))}</p>
      <div class="card hl"><b>Your clue:</b> ${esc(d.clueYou)}${mode === 'coop' ? `<br><span class="small muted">${esc(mate.name)} holds the other clue — ask in chat.</span>` : ''}</div>
      <form class="row"><input class="input" id="ans" placeholder="Enter the code" style="flex:1" inputmode="numeric" autocomplete="off"><button class="btn gold">Try the lock</button></form>
      <div class="row"><button class="btn xs gold" data-hint>${ic('firefly', 18)} Hint</button><button class="btn xs" data-explain>${ic('owl', 18)} Full explanation</button></div>${fb}</div>`;
    D.querySelector('[data-hint]').onclick = () => {
      St.logEvent({ kind: 'hint', concept: d.concept, level: 1, mode });
      const lines = mode === 'coop' ? [d.clueYou, `${mate.name} holds the other clue. Ask in the chat.`] : [d.clueYou];
      askGuide('hint', [{ label: `Door ${door + 1} · your clue`, lines }]);
    };
    D.querySelector('[data-explain]').onclick = () => {
      St.logEvent({ kind: 'fullExplanation', concept: d.concept, mode });
      askGuide('tutor', explanationPages(d.concept, language()));
    };
    D.querySelector('form').onsubmit = (e) => {
      e.preventDefault(); const v = D.querySelector('#ans').value.trim();
      const ok = v === d.answer;
      St.logEvent({ kind: 'escape', mode, door, correct: ok, by: 'you' });
      if (ok) { credit.you++; stage.openDoor(door); door++; if (door >= room.doors.length) return finish(true); renderDoor(`<p style="color:var(--ok);font-weight:800">Unlocked! (credited to you)</p>`); }
      else renderDoor(`<p class="ferr">The lock didn't budge. Check both clues.</p>`);
    };
  };
  const renderChat = () => {
    C.innerHTML = `<div class="chatbox"><div class="spread"><h3>Room chat</h3><span class="chip">Not stored</span></div>
      <div class="msgs">${msgs.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${m.me ? '' : `<b>${esc(mate.name)}:</b> `}${muted && !m.me ? '<i class="muted">(muted)</i>' : esc(m.t)}</div>`).join('')}</div>
      <div class="quick">${QUICK_MESSAGES.map((q) => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <form class="row" style="gap:6px"><input class="input" id="cm" placeholder="Message" style="flex:1;min-height:42px"><button class="btn xs">Send</button></form>
      <div class="row" style="gap:6px"><button class="btn xs ${voice ? 'gold' : 'paper'}" data-voice ${voiceAllowed ? '' : 'disabled title="Voice is for friends unless both players allow it"'}>${ic('mic', 16)} ${voice ? 'Voice on' : 'Voice'}</button><button class="btn xs paper" data-mute>${muted ? 'Unmute' : 'Mute'} ${esc(mate.name)}</button><button class="btn xs paper" data-rep>Report</button><button class="btn xs coral" data-block>Block</button></div>
      ${voiceAllowed ? '' : '<p class="small muted">Voice chat is only for friends unless you both allow it in Settings.</p>'}</div>`;
    const box = C.querySelector('.msgs'); box.scrollTop = box.scrollHeight;
    const send = (t) => { if (!t) return; msgs.push({ me: true, t }); renderChat(); mateReply(t); };
    C.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => send(b.dataset.q)));
    C.querySelector('form').onsubmit = (e) => { e.preventDefault(); send(C.querySelector('#cm').value.trim()); };
    C.querySelector('[data-voice]').onclick = () => { voice = !voice; renderChat(); toast(voice ? 'Voice chat on (never recorded).' : 'Voice chat off.'); };
    C.querySelector('[data-mute]').onclick = () => { muted = !muted; renderChat(); };
    C.querySelector('[data-rep]').onclick = () => { S.reports.push({ player: mate.id, at: Date.now() }); St.save(); toast('Report sent to the Admin. The chat has ended.', { icon: 'flag' }); msgs.length = 0; msgs.push({ me: false, t: '(chat ended)' }); renderChat(); };
    C.querySelector('[data-block]').onclick = () => { S.blocked.push(mate.id); St.save(); toast(`${mate.name} is blocked. The challenge has ended.`); onLeave(); };
  };
  const mateReply = (t) => {
    if (mode !== 'coop') return;
    setTimeout(() => {
      const d = room.doors[door]; if (!d) return;
      msgs.push({ me: false, t: /clue|help|check/i.test(t) ? `My clue for door ${door + 1}: ${d.clueMate}` : 'On it!' }); renderChat();
    }, 900);
  };
  // the other player acts too (credited to them)
  const ai = setInterval(() => {
    if (over) return clearInterval(ai);
    if (guideTalking) return;
    if (mode === 'versus') { mateDoor += Math.random() > 0.55 ? 1 : 0; stage.mateProgress(mateDoor); if (mateDoor >= room.doors.length) finish(false); else renderDoor(); }
    else if (Math.random() > 0.8 && door < room.doors.length) { credit.mate++; stage.openDoor(door); door++; msgs.push({ me: false, t: `I opened door ${door}!` }); renderChat(); if (door >= room.doors.length) finish(true); else renderDoor(`<p style="color:var(--ok);font-weight:800">${esc(mate.name)} opened that door (credited to ${esc(mate.name)}).</p>`); }
  }, 9000);
  const finish = (won) => {
    over = true; clearInterval(ai);
    stage.celebrate(won);
    D.innerHTML = `<div class="stack"><span class="ribbon ${won ? 'gold' : 'gray'}">${mode === 'coop' ? 'Escaped together' : won ? 'You won' : `${esc(mate.name)} won`}</span><h3>${mode === 'coop' ? `You escaped the ${esc(room.name)}!` : won ? 'First out of the room!' : 'So close!'}</h3>
      <p class="small">Doors opened — you: <b>${credit.you}</b> · ${esc(mate.name)}: <b>${credit.mate}</b>. Each action counts as evidence for the player who made it.</p>
      ${guideNote('tutor', `<p ${dirAttr()}>${esc(tr(HELP.default.explain.notApplied))}</p>`)}
      <button class="btn gold" data-back>Back to the district</button></div>`;
    fillGuideSlots(D, stage.realmKey);
    D.querySelector('[data-back]').onclick = onLeave;
  };
  root.querySelector('[data-leave]').onclick = () => { over = true; clearInterval(ai); onLeave(); };
  renderDoor(); renderChat();
}
