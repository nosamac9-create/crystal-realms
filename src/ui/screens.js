import { el, ui, modal, toast, icons, esc, mbar } from './dom.js';
import * as St from '../state.js';
import { MAJORS, COURSES, CHAPTERS, courseById, majorById, coursesOf } from '../data/content.js';
import { BIOMES } from '../scenes/biomes.js';
import { REALMS, realmById } from '../data/realms.js';
import { realmCard, emblem, pillarRow, scopeRealm } from './realm-ui.js';
import { applyRealmTheme } from '../data/realms.js';

/* ---------------- Start screen: log in / create account / reset password (FR1.1–1.4, UC-01) ---------------- */
export function auth({ onDone, studio }) {
  const root = el(`<div class="auth">
    <div class="intro" style="align-self:start;padding-top:2vh">
      <div class="title-art">Crystal<br><em>Realms</em></div>
      <p style="margin-top:18px;max-width:30ch;font-size:20px;font-weight:500;color:#f3ead8;text-shadow:0 1px 3px rgba(0,0,0,.75)">Explore the College, meet the villagers, and bring every knowledge crystal back to full light.</p>
    </div>
    <div class="panel" style="align-self:center" id="authPanel"></div>
  </div>`);
  ui().appendChild(root);
  const P = root.querySelector('#authPanel');
  let tab = 'login';
  const render = (errs = {}, vals = {}, note = '') => {
    if (tab === 'reset') {
      P.innerHTML = `<div class="stack"><h2>Reset your password</h2><p class="muted">Enter the email you registered with. We'll send you a link to choose a new password.</p>
        <div class="field"><label for="re">Email</label><input id="re" class="input ${errs.email ? 'err' : ''}" type="email" value="${esc(vals.email || '')}" autocomplete="email">${errs.email ? `<span class="ferr">${errs.email}</span>` : ''}</div>
        ${note ? `<div class="card hl">${note}</div>` : ''}
        <button class="btn gold" data-a="send">Send reset link</button><button class="link" data-a="back">Back to log in</button></div>`;
      return;
    }
    P.innerHTML = `<div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'login'}" data-t="login">Log in</button><button role="tab" aria-selected="${tab === 'register'}" data-t="register">Create account</button></div>
      <form class="stack" novalidate>
        ${tab === 'register' ? `<div class="field"><label for="nm">Name</label><input id="nm" class="input ${errs.name ? 'err' : ''}" value="${esc(vals.name || '')}" autocomplete="name">${errs.name ? `<span class="ferr">${errs.name}</span>` : ''}</div>` : ''}
        <div class="field"><label for="em">Email</label><input id="em" class="input ${errs.email ? 'err' : ''}" type="email" value="${esc(vals.email ?? (tab === 'login' ? 'sam@uj.edu.sa' : ''))}" autocomplete="email">${errs.email ? `<span class="ferr">${errs.email}</span>` : ''}</div>
        <div class="field"><label for="pw">Password</label><input id="pw" class="input ${errs.password ? 'err' : ''}" type="password" value="${esc(vals.password ?? (tab === 'login' ? 'crystal1' : ''))}" autocomplete="${tab === 'login' ? 'current-password' : 'new-password'}">${errs.password ? `<span class="ferr">${errs.password}</span>` : ''}${tab === 'register' ? '<span class="small muted">At least 8 characters.</span>' : ''}</div>
        ${note}
        <button class="btn ${tab === 'login' ? '' : 'gold'}" type="submit">${tab === 'login' ? 'Log in' : 'Create account'}</button>
        ${tab === 'login' ? '<button type="button" class="link" data-a="reset">Forgot your password?</button>' : ''}
        <p class="small muted">One log-in for player-learners, instructors and admins — your role decides where you go. Demo: <b>sam@uj.edu.sa</b> / crystal1 · <b>admin@uj.edu.sa</b> / admin123 · <b>instructor@uj.edu.sa</b> / teach123</p>
      </form>`;
  };
  render();
  P.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]')?.dataset.t; if (t) { tab = t; render(); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'reset') { tab = 'reset'; render({}, { email: P.querySelector('#em')?.value }); }
    if (a === 'back') { tab = 'login'; render(); }
    if (a === 'send') {
      const email = P.querySelector('#re').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return render({ email: 'Enter a valid email address.' }, { email });
      render({}, { email }, `<b>Check your inbox.</b> If ${esc(email)} has an account, a reset link is on its way. The link works once.`);
    }
  });
  P.addEventListener('submit', (e) => {
    e.preventDefault();
    const vals = { name: P.querySelector('#nm')?.value, email: P.querySelector('#em').value.trim(), password: P.querySelector('#pw').value };
    const r = tab === 'login' ? St.login(vals) : St.register(vals);
    if (r.errs) {
      const dup = r.errs.email?.includes('already registered');
      const note = r.offerReset ? '<div class="card hl">Forgot it? <button type="button" class="link" data-a="reset">Reset your password</button></div>' : dup ? '<div class="card hl">Already have an account? <button type="button" class="link" data-t="login">Log in instead</button></div>' : '';
      return render(r.errs, vals, note);
    }
    studio?.cheer();
    setTimeout(() => onDone({ role: tab === 'login' ? r.role : 'player' }), 500);
  });
}

/* ---------------- Character, language and major (FR2.1, FR3.2) ---------------- */
export function setup({ studio, onDone }) {
  const S = St.state();
  const v = { body: S.profile.body || 'm', name: S.profile.displayName || '', lang: S.profile.lang || 'en', major: S.profile.major || 'se' };
  const root = el(`<div class="setup"><div></div><div class="panel stack" style="max-height:92vh;overflow:auto">
    <div><span class="ribbon">Step 1 of 1</span><h2 style="margin-top:8px">Create your explorer</h2><p class="muted">You can change these later in Settings.</p></div>
    <div class="field"><label>Character</label><div class="pick"><button data-b="m" aria-pressed="${v.body === 'm'}">Male</button><button data-b="f" aria-pressed="${v.body === 'f'}">Female</button></div><span class="small muted">Drag the character to turn them around.</span></div>
    <div class="field"><label for="dn">Display name</label><input id="dn" class="input" value="${esc(v.name)}" maxlength="20"><span class="ferr" id="dnErr"></span></div>
    <div class="field"><label>Hints and explanations in</label><div class="seg" role="group"><button data-l="en" aria-pressed="${v.lang === 'en'}">English</button><button data-l="ar" aria-pressed="${v.lang === 'ar'}">العربية</button></div><span class="small muted">Missions stay in English, the language of your exams. Technical terms stay in English in Arabic hints.</span></div>
    <div class="field"><label id="realm-lbl">Your realm — choose your house</label>
      <div class="realm-grid" role="group" aria-labelledby="realm-lbl">${REALMS.map((r) => realmCard(r, { selected: v.major === r.id })).join('')}</div>
      <p class="small muted realm-note"></p>
    </div>
    <button class="btn gold" id="go">Start exploring</button>
  </div></div>`);
  ui().appendChild(root);
  const can = document.getElementById('game');
  let drag = null;
  const pd = (e) => { if (e.clientX < innerWidth * 0.55) drag = e.clientX; }, pm = (e) => { if (drag != null) { studio.rotate(e.clientX - drag); drag = e.clientX; } }, pu = () => (drag = null);
  can.addEventListener('pointerdown', pd); addEventListener('pointermove', pm); addEventListener('pointerup', pu);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-b]'); if (b) { v.body = b.dataset.b; root.querySelectorAll('[data-b]').forEach((x) => x.setAttribute('aria-pressed', x === b)); studio.setBody(v.body); }
    const l = e.target.closest('[data-l]'); if (l) { v.lang = l.dataset.l; root.querySelectorAll('[data-l]').forEach((x) => x.setAttribute('aria-pressed', x === l)); }
    const m = e.target.closest('[data-m]');
    if (m) {
      v.major = m.dataset.m;
      root.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', x === m));
      // the interface adopts the chosen realm immediately, so the choice is felt
      const r = realmById(v.major);
      applyRealmTheme(r);
      const note = root.querySelector('.realm-note');
      if (note) note.textContent = `${r.world.name} · ${r.world.style.join(' · ')} — ${r.pillars.join(', ')}`;
    }
    if (e.target.id === 'go') {
      const name = root.querySelector('#dn').value.trim();
      if (!name) { root.querySelector('#dnErr').textContent = 'Choose a display name.'; root.querySelector('#dn').classList.add('err'); return; }
      Object.assign(S.profile, { body: v.body, displayName: name, lang: v.lang, major: v.major, setupDone: true }); St.save();
      studio.cheer();
      removeEventListener('pointermove', pm); removeEventListener('pointerup', pu); can.removeEventListener('pointerdown', pd);
      setTimeout(onDone, 700);
    }
  });
}

/* ---------------- World map UI: country panel with cities (FR3.1, 3.2, 3.6, 3.7) ---------------- */
export function mapUI({ map, focusId, onCourse, onHome }) {
  const S = St.state();
  const root = el(`<div class="map-ui">
    <div class="map-title"><div class="title-art">The College</div><p style="color:#f3ead8;font-weight:500;text-shadow:0 1px 3px rgba(0,0,0,.75)">Six realms, one academy. Tap a realm to see its courses.</p></div>
    <div style="position:fixed;left:18px;top:18px;display:flex;gap:10px">${S.courses && Object.keys(S.courses).length ? '<button class="btn sm paper" id="back">Back to my district</button>' : ''}<button class="btn sm paper" id="all">See all realms</button></div>
    <div class="country panel" style="display:none"></div>
  </div>`);
  ui().appendChild(root);
  root.querySelector('#back')?.addEventListener('click', onHome);
  root.querySelector('#all').addEventListener('click', () => { map.overview(); root.querySelector('.country').style.display = 'none'; });
  const panel = root.querySelector('.country');
  const show = (id) => {
    const mj = majorById(id), B = BIOMES[mj.biome];
    const R = realmById(id);
    const mine = id === S.profile.major;
    // visiting another realm: its colours accent this panel only
    scopeRealm(root.querySelector('.country'), R);
    const cities = coursesOf(id);
    panel.style.display = '';
    panel.innerHTML = `<div class="stack">
      <div class="realm-head">
        <span class="ribbon ${mine ? 'gold' : 'teal'}">${mine ? 'Your realm' : 'Visiting realm'}</span>
        <div class="realm-head-row">
          ${emblem(R, 'rh-emblem')}
          <div><h2>${R.name}</h2><p class="rh-ar" lang="ar" dir="rtl">${R.nameAr}</p>
          <p class="muted">${R.major} · ${R.world.name}</p>
          <p class="rh-motto">${R.motto}</p></div>
        </div>
        ${pillarRow(R)}
      </div>
      ${!mine ? '<div class="card"><b>Visiting.</b> You can explore this realm. You can play missions only in your own realm\'s courses and in courses shared with it.</div>' : ''}
      <h3>Cities</h3>
      ${cities.map((c) => {
        const can = St.canPlayCourse(c.id), st = S.courses[c.id], pr = St.courseProgress(c.id);
        return `<div class="card ${st ? 'hl' : ''} stack" style="gap:8px">
          <div class="spread"><div><span class="small muted">${c.code}</span><br><b class="h" style="font-size:18px">${c.name}</b></div>${c.shared ? '<span class="chip teal">Shared course</span>' : ''}</div>
          <span class="small muted">${pr.total} districts${st ? ` · ${pr.done} boss challenges passed · ${St.overall(c.id)}% overall mastery` : ''}</span>
          ${can ? `<button class="btn sm ${st ? '' : 'gold'}" data-c="${c.id}">${st ? 'Enter city' : 'Start this course'}</button>` : `<button class="btn sm paper" data-v="${c.id}">${icons.lock().replace('<svg', '<svg width="18" height="18"')} View only</button>`}
        </div>`;
      }).join('')}
      ${COURSES.filter((c) => c.home !== id && c.majors.includes(id)).length ? `<h3>Shared with this realm</h3><p class="small muted">${COURSES.filter((c) => c.home !== id && c.majors.includes(id)).map((c) => c.name).join(' · ')}</p>` : ''}
    </div>`;
    panel.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => onCourse(b.dataset.c)));
    panel.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => viewOnlyCourse(b.dataset.v)));
  };
  map.onPick = show;
  const orig = map.pick; map.pick = (e) => orig(e);
  map.focus = ((f) => (id) => { f(id); show(id); })(map.focus);
  if (focusId) show(focusId);
}
export function viewOnlyCourse(courseId) {
  const c = courseById(courseId);
  const m = modal(`<div class="head"><span class="ribbon gray">View only</span><h2>${c.name}</h2></div>
    <p>${c.name} belongs to ${majorById(c.home).name}${c.shared ? ' and is shared with ' + c.majors.filter((x) => x !== c.home).map((x) => majorById(x).name).join(', ') : ''}. You can walk its districts, but missions here are only for those majors.</p>
    <div class="card" style="margin-top:12px"><b>Districts:</b> ${(CHAPTERS[courseId] || []).map((ch) => ch.name).join(' · ')}</div>
    <div class="row" style="margin-top:16px"><button class="btn" data-x>Okay</button></div>`, { cls: 'narrow' });
  m.el.querySelector('[data-x]').addEventListener('click', () => m.close());
}

/* ---------------- First visit to a course: Tutor Guide overview + placement choice (UC-02) ---------------- */
export function courseIntro(courseId, { onPlacement, onBasics }) {
  const c = courseById(courseId), chs = CHAPTERS[courseId];
  const m = modal(`<div class="head"><span class="ribbon plum">New city</span><h2>${c.name}</h2></div>
    <div class="speech"><div class="portrait">${icons.owl().replace('<svg', '<svg width="78" height="78"')}</div><div><div class="who">Tutor Guide</div><div class="bubble">Welcome to ${c.name}! This city has ${chs.length} districts: ${chs.map((x) => `<b>${esc(x.name)}</b>`).join(', ')}. Each concept is a crystal — its light shows how well you know it.<br><br>Shall we find your starting level with a short placement mission? It adapts as you answer, so you skip what you already know.</div></div></div>
    <div class="grid2" style="margin-top:18px">
      <div class="card hl stack"><h3>Take the placement</h3><p class="small muted">About 5 minutes. Questions get harder after a right answer and easier after a wrong one.</p><button class="btn gold" data-p>Start placement</button></div>
      <div class="card stack"><h3>I'm new to this course</h3><p class="small muted">Skip the placement and start at the first district.</p><button class="btn paper" data-b>Start from the basics</button></div>
    </div>`);
  m.el.querySelector('[data-p]').addEventListener('click', () => { m.close(); onPlacement(); });
  m.el.querySelector('[data-b]').addEventListener('click', () => { m.close(); onBasics(); });
}
export { mbar };
