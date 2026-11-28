import './portal.css';
import { el, ui, toast, icons, esc } from '../ui/dom.js';
import * as St from '../state.js';
import { MAJORS, COURSES, CHAPTERS, PLAYERS, majorById, courseById } from '../data/content.js';

/* Admin and Instructor web portal (FR15, FR10.2, FR10.12, FR11.8, UC-15/16/17) — mock data, no backend. */
function store() {
  const S = St.state();
  S.portal ??= {
    material: [
      { id: 'm1', file: 'Ch2_Stacks_Queues.pptx', course: 'ds201', ch: 'c2', kind: 'course', status: 'approved', by: 'Dr. Hana Alzahrani', reviewer: 'Dr. Omar Basri' },
      { id: 'm2', file: 'Stack_lab_sheet.pdf', course: 'ds201', ch: 'c2', kind: 'course', status: 'waiting', by: 'Dr. Hana Alzahrani' },
      { id: 'm3', file: 'Queue_examples_old.docx', course: 'ds201', ch: 'c2', kind: 'course', status: 'rejected', by: 'Dr. Hana Alzahrani', comment: 'Uses an older queue definition than the course slides (page 4).' },
      { id: 'm4', file: 'Worked_examples_circular_queues.pdf', course: 'ds201', ch: 'c2', kind: 'shelf', status: 'waiting', by: 'Dr. Hana Alzahrani' },
      { id: 'm5', file: 'Ch3_Linked_Lists.pdf', course: 'ds201', ch: 'c3', kind: 'course', status: 'approved', by: 'Dr. Hana Alzahrani', reviewer: 'Dr. Reem Alghamdi' },
    ],
    staff: [
      { name: 'Dr. Hana Alzahrani', email: 'admin@uj.edu.sa', role: 'Admin', active: true },
      { name: 'Dr. Omar Basri', email: 'instructor@uj.edu.sa', role: 'Instructor', active: true },
      { name: 'Dr. Reem Alghamdi', email: 'r.alghamdi@uj.edu.sa', role: 'Instructor', active: true },
    ],
    invites: [{ email: 'f.alharthi@uj.edu.sa', role: 'Instructor', hoursLeft: 19 }],
    log: ['Hana Alzahrani invited f.alharthi@uj.edu.sa (Instructor) · 5 h ago', 'Hana Alzahrani created Dr. Reem Alghamdi (Instructor) · 3 days ago'],
    confirmed: { 'ds201:c1': true, 'ds201:c2': true, 'ds201:c3': false },
    released: { ds201: true },
    costLimit: 120,
    extraConcepts: {},
  };
  return S.portal;
}

export function openPortal(role, { onSignOut }) {
  const P = store();
  const isAdmin = role === 'admin';
  const nav = isAdmin
    ? [['courses', 'Courses & concepts', 'book'], ['material', 'Course material', 'upload'], ['staff', 'Staff accounts', 'friends'], ['reports', 'Reports & flags', 'flag'], ['monitor', 'Monitoring', 'gear']]
    : [['review', 'Review material', 'quest'], ['add', 'Add material', 'upload']];
  let page = nav[0][0];
  const acc = St.account();
  const root = el(`<div class="portal"><aside class="p-side"><div class="p-brand"><i></i><span>Crystal Realms</span></div><div class="p-role">${isAdmin ? 'Admin' : 'Instructor'} · ${esc(acc?.name || '')}</div><nav></nav><div class="foot"><button data-out>${icons.door2().replace('<svg', '<svg width="18" height="18"')}<span> Sign out</span></button></div></aside><main class="p-main"></main></div>`);
  ui().appendChild(root);
  const main = root.querySelector('.p-main');
  const renderNav = () => {
    const waiting = P.material.filter((m) => m.status === 'waiting').length;
    root.querySelector('nav').innerHTML = nav.map(([id, n, ic]) => `<a href="#" data-p="${id}" ${page === id ? 'aria-current="page"' : ''}>${icons[ic]().replace('<svg', '<svg width="20" height="20"')}<span>${n}</span>${id === 'review' && waiting ? `<span class="n">${waiting}</span>` : ''}</a>`).join('');
    root.querySelectorAll('[data-p]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); page = a.dataset.p; render(); }));
  };
  const render = () => { renderNav(); ({ courses, material, staff, reports, monitor, review, add })[page](main, P, render); St.save(); };
  root.querySelector('[data-out]').onclick = () => { root.remove(); onSignOut(); };
  render();
}
const st = (s) => ({ approved: '<span class="st ok">Approved</span>', waiting: '<span class="st info">Waiting for instructor review</span>', rejected: '<span class="st bad">Rejected</span>' }[s]);

/* ---------------- Admin: courses, chapters, concepts, concept map, item bank (FR15.1, 15.3, UC-15/16) ---------------- */
let selCourse = 'ds201', selCh = 'c2';
function courses(main, P, rerender) {
  const chs = CHAPTERS[selCourse] || [];
  const ch = chs.find((c) => c.id === selCh) || chs[0]; selCh = ch?.id;
  const key = `${selCourse}:${selCh}`;
  const approved = P.material.some((m) => m.course === selCourse && m.ch === selCh && m.status === 'approved');
  const confirmed = !!P.confirmed[key];
  main.innerHTML = `<div class="p-top"><div><h1>Courses & concepts</h1><p>Majors, courses (cities), chapters (districts) and concepts (crystals). Courses are added here without code changes.</p></div><div class="acts"><button class="pb sec" data-addc>+ Add course</button></div></div>
    <div class="psplit">
      <div class="pc ptree">${MAJORS.map((m) => `<button class="l1">${esc(m.name)}</button>${COURSES.filter((c) => c.home === m.id).map((c) => `<button class="l2 ${c.id === selCourse ? 'sel' : ''}" data-c="${c.id}">${esc(c.code)} ${esc(c.name)}</button>${c.id === selCourse ? (CHAPTERS[c.id] || []).map((x) => `<button class="l3 ${x.id === selCh ? 'sel' : ''}" data-ch="${x.id}">${esc(x.name)}</button>`).join('') + `<button class="l3" data-addch>+ Add chapter</button>` : ''}`).join('')}`).join('')}</div>
      <div>
        <div class="pc">
          <div class="p-top" style="margin:0 0 10px"><div><h2 style="margin:0">${esc(ch?.name || '')}</h2><p class="note">${esc(courseById(selCourse).name)} · ${P.released[selCourse] ? '<span class="st ok">Released to player-learners</span>' : '<span class="st gray">Not released</span>'}</p></div>
            <div class="acts">${confirmed ? '<span class="st ok">Concept map confirmed</span>' : approved ? '<button class="pb ok" data-confirm>Confirm concept map</button>' : '<span class="st warn">Waiting for approved material</span>'}</div></div>
          <p class="note">${icons.spark().replace('<svg', '<svg width="16" height="16"')} Chapters, concepts and prerequisites suggested by the Mission Generation Agent from the approved material. Edit before confirming.</p>
          <div id="cmap" style="margin-top:10px"></div>
          <div class="pg2" style="margin-top:14px">
            <div class="pf"><label for="nc">Add a concept</label><div style="display:flex;gap:8px"><input id="nc" class="pi" placeholder="e.g. Stack overflow"><button class="pb sec" data-addcon>Add</button></div></div>
            <div class="pf"><label>Add a prerequisite</label><div style="display:flex;gap:8px"><select class="pi" id="pa">${ch.concepts.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><span style="align-self:center">→</span><select class="pi" id="pb">${ch.concepts.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><button class="pb sec" data-addpre>Link</button></div></div>
          </div>
        </div>
        <div class="pc"><h2>Item bank</h2><div id="bank">${confirmed ? bankHtml(selCourse, selCh) : '<p class="note">The item bank is generated after the concept map is confirmed.</p>'}</div></div>
      </div>
    </div>`;
  drawMap(main.querySelector('#cmap'), ch);
  main.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { selCourse = b.dataset.c; selCh = CHAPTERS[selCourse]?.[0]?.id; rerender(); }));
  main.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => { selCh = b.dataset.ch; rerender(); }));
  main.querySelector('[data-confirm]')?.addEventListener('click', () => { P.confirmed[key] = true; toast('Concept map confirmed. Generating the item bank…'); rerender(); generate(main, selCourse, selCh); });
  main.querySelector('[data-addcon]').onclick = () => { const n = main.querySelector('#nc').value.trim(); if (!n) return; ch.concepts.push({ id: `${selCourse}-x${Date.now()}`, name: n, pre: [] }); toast(`Concept “${esc(n)}” added.`); rerender(); };
  main.querySelector('[data-addpre]').onclick = () => { const a = main.querySelector('#pa').value, b = main.querySelector('#pb').value; if (a === b) return toast('Pick two different concepts.'); const c = ch.concepts.find((x) => x.id === b); if (!c.pre.includes(a)) c.pre.push(a); rerender(); };
  main.querySelector('[data-addch]')?.addEventListener('click', () => { const name = prompt('Chapter name'); if (!name) return; CHAPTERS[selCourse].push({ id: 'c' + (CHAPTERS[selCourse].length + 1), name, concepts: [] }); rerender(); });
  main.querySelector('[data-addc]').onclick = () => {
    main.querySelector('.pc').insertAdjacentHTML('beforebegin', `<div class="pc" id="newc"><h2>New course</h2><div class="pg3"><div class="pf"><label>Major</label><select class="pi" id="cm">${MAJORS.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div><div class="pf"><label>Code</label><input class="pi" id="cc" placeholder="CCSW 401"></div><div class="pf"><label>Name</label><input class="pi" id="cn" placeholder="Software Architecture"></div></div><div style="margin-top:12px;display:flex;gap:8px"><button class="pb" data-save>Create course</button><button class="pb sec" data-cancel>Cancel</button></div></div>`);
    main.querySelector('[data-cancel]').onclick = () => main.querySelector('#newc').remove();
    main.querySelector('[data-save]').onclick = () => { const code = main.querySelector('#cc').value.trim(), name = main.querySelector('#cn').value.trim(); if (!code || !name) return toast('Enter a code and a name.'); const id = 'new' + Date.now(); COURSES.push({ id, code, name, majors: [main.querySelector('#cm').value], home: main.querySelector('#cm').value }); CHAPTERS[id] = [{ id: 'c1', name: 'Chapter 1', concepts: [] }]; selCourse = id; selCh = 'c1'; toast(`${esc(name)} created. Upload its material next.`); rerender(); };
  };
}
function drawMap(host, ch) {
  // layered layout: a concept sits one column to the right of its deepest prerequisite
  const ids = ch.concepts.map((c) => c.id), depth = {};
  const d = (c) => (depth[c.id] ??= c.pre.filter((p) => ids.includes(p)).reduce((m, p) => Math.max(m, d(ch.concepts.find((x) => x.id === p)) + 1), 0));
  ch.concepts.forEach(d);
  const cols = {}; ch.concepts.forEach((c) => (cols[depth[c.id]] ??= []).push(c));
  const nCols = Object.keys(cols).length, maxRows = Math.max(...Object.values(cols).map((x) => x.length));
  const W = 760, H = Math.max(140, maxRows * 70 + 30);
  const pos = {};
  Object.entries(cols).forEach(([k, list]) => list.forEach((c, r) => { pos[c.id] = [nCols === 1 ? W / 2 : 90 + (+k) * ((W - 180) / (nCols - 1)), (H - list.length * 70) / 2 + 35 + r * 70]; }));
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Concept map"><defs><marker id="ah" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" fill="#6b5a44"/></marker></defs>
    ${ch.concepts.flatMap((c) => c.pre.filter((p) => pos[p]).map((p) => { const [x1, y1] = pos[p], [x2, y2] = pos[c.id]; return `<path d="M${x1 + 72} ${y1} C ${x1 + 120} ${y1}, ${x2 - 120} ${y2}, ${x2 - 76} ${y2}" fill="none" stroke="#6b5a44" stroke-width="2" marker-end="url(#ah)"/>`; })).join('')}
    ${ch.concepts.map((c) => { const [x, y] = pos[c.id]; return `<g><rect x="${x - 72}" y="${y - 20}" width="144" height="40" rx="12" fill="#fff6e4" stroke="#2f5b4f" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#2a2016">${esc(c.name)}</text></g>`; }).join('')}</svg>`;
}
function bankHtml(courseId, chId) {
  const ch = CHAPTERS[courseId].find((c) => c.id === chId);
  const n = ch.concepts.length;
  return `<div class="pg4"><div class="metric"><b>${n * 36}</b><span>Items in the bank</span></div><div class="metric"><b>${n * 41}</b><span>Generated</span></div><div class="metric"><b>${n * 5}</b><span>Failed checks, regenerated</span></div><div class="metric"><b>94%</b><span>Team sample rated correct (target 90%)</span></div></div>
    <table class="pt" style="margin-top:12px"><thead><tr><th>Concept</th><th>Mission types</th><th>Difficulty levels</th><th>Checks</th></tr></thead><tbody>${ch.concepts.map((c, i) => `<tr><td>${esc(c.name)}</td><td>6</td><td>3</td><td>${i % 4 === 3 ? '<span class="st warn">Bank running low — variants queued</span>' : '<span class="st ok">Source-checked · code verified</span>'}</td></tr>`).join('')}</tbody></table>
    <p class="note" style="margin-top:8px">Each item stores its source passage. A second model compares items with the source, code answers are run, and failures are discarded and generated again.</p>`;
}
function generate(main, courseId, chId) {
  const host = main.querySelector('#bank');
  let p = 0;
  host.innerHTML = '<p><b>Generating items…</b></p><div class="pbar"><i style="width:0%"></i></div><p class="note" id="gstep">Retrieving passages from the approved material</p>';
  const steps = ['Retrieving passages from the approved material', 'Drafting items, answer keys and wrong options', 'Checking each item against its source passage', 'Running code answers', 'Discarding and regenerating failed items'];
  const t = setInterval(() => { p += 10; host.querySelector('i').style.width = p + '%'; host.querySelector('#gstep').textContent = steps[Math.min(4, Math.floor(p / 21))]; if (p >= 100) { clearInterval(t); host.innerHTML = bankHtml(courseId, chId); toast('Item bank ready.'); } }, 260);
}

/* ---------------- Admin: course material + course shelf (FR15.2, FR11.8, UC-15 A1) ---------------- */
function material(main, P, rerender) {
  main.innerHTML = `<div class="p-top"><div><h1>Course material</h1><p>Upload slides and notes. An instructor reviews every file before missions are generated from it.</p></div></div>
    <div class="pg2" style="grid-template-columns:1fr 1.5fr">
      <div class="pc"><h2>Upload</h2><div style="display:grid;gap:12px">
        <div class="pf"><label>Course</label><select class="pi" id="uc">${COURSES.map((c) => `<option value="${c.id}">${esc(c.code)} ${esc(c.name)}</option>`).join('')}</select></div>
        <div class="pf"><label>Chapter</label><select class="pi" id="uch">${CHAPTERS.ds201.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
        <div class="pf"><label>Use as</label><select class="pi" id="uk"><option value="course">Course material (generates missions)</option><option value="shelf">Extra material for the course shelf</option></select></div>
        <label class="drop">${icons.upload().replace('<svg', '<svg width="34" height="34"')}<b>Choose a file</b><span class="note">PDF, PPTX or DOCX</span><input type="file" hidden accept=".pdf,.pptx,.docx" id="uf"></label>
        <p class="note" id="ufmsg"></p></div></div>
      <div class="pc"><h2>Files</h2><table class="pt"><thead><tr><th>File</th><th>Chapter</th><th>Use</th><th>Status</th><th></th></tr></thead><tbody>
        ${P.material.map((m) => `<tr><td><b>${esc(m.file)}</b>${m.comment ? `<br><span class="note">Instructor: ${esc(m.comment)}</span>` : ''}</td><td>${esc(CHAPTERS[m.course]?.find((c) => c.id === m.ch)?.name || '')}</td><td>${m.kind === 'shelf' ? 'Course shelf' : 'Course'}</td><td>${st(m.status)}</td><td>${m.status === 'rejected' ? `<button class="pb sec" data-re="${m.id}">Upload corrected version</button>` : ''}</td></tr>`).join('')}
      </tbody></table><p class="note" style="margin-top:10px">Missions are generated from approved material only.</p></div>
    </div>`;
  main.querySelector('#uf').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!/\.(pdf|pptx|docx)$/i.test(f.name)) { main.querySelector('#ufmsg').textContent = 'This file type is not supported. Upload a PDF, PPTX or DOCX.'; return; }
    P.material.unshift({ id: 'm' + Date.now(), file: f.name, course: main.querySelector('#uc').value, ch: main.querySelector('#uch').value, kind: main.querySelector('#uk').value, status: 'waiting', by: St.account()?.name });
    toast(`${esc(f.name)} uploaded and sent to the instructor for review.`); rerender();
  };
  main.querySelectorAll('[data-re]').forEach((b) => (b.onclick = () => { const m = P.material.find((x) => x.id === b.dataset.re); m.file = m.file.replace(/(\.\w+)$/, '_v2$1'); m.status = 'waiting'; delete m.comment; toast('Corrected version sent for review.'); rerender(); }));
}

/* ---------------- Admin: staff accounts (FR15.10, NFR10) ---------------- */
function staff(main, P, rerender) {
  const activeAdmins = P.staff.filter((s) => s.role === 'Admin' && s.active).length;
  main.innerHTML = `<div class="p-top"><div><h1>Staff accounts</h1><p>Create Admin and Instructor accounts by invitation. Player-learners register themselves.</p></div></div>
    <div class="pg2" style="grid-template-columns:1.5fr 1fr">
      <div class="pc"><table class="pt"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Active</th></tr></thead><tbody>
        ${P.staff.map((s, i) => { const last = s.role === 'Admin' && s.active && activeAdmins === 1; return `<tr><td><b>${esc(s.name)}</b><br><span class="note">${esc(s.email)}</span></td><td>${s.role}</td><td>${s.active ? '<span class="st ok">Active</span>' : '<span class="st gray">Disabled</span>'}</td><td><button class="tgl ${s.active ? '' : 'off'}" data-t="${i}" ${last ? 'disabled title="At least one Admin must stay active"' : ''} aria-label="Toggle"></button></td></tr>`; }).join('')}
        ${P.invites.map((v) => `<tr><td><b>${esc(v.email)}</b></td><td>${v.role}</td><td><span class="st warn">Invite sent · expires in ${v.hoursLeft} h</span></td><td>—</td></tr>`).join('')}
      </tbody></table><p class="note" style="margin-top:10px">The only active Admin can't be disabled. Every request is checked against the user's role on the server.</p></div>
      <div><div class="pc" style="display:grid;gap:12px"><h2 style="margin:0">Invite staff</h2>
        <div class="pf"><label for="ie">Email</label><input id="ie" class="pi" type="email" placeholder="name@uj.edu.sa"></div>
        <div class="pf"><label>Role</label><select class="pi" id="ir"><option>Instructor</option><option>Admin</option></select></div>
        <button class="pb" data-inv>Send invite</button><p class="note">${icons.lock().replace('<svg', '<svg width="16" height="16"')} The invite link works once and expires after 24 hours.</p></div>
        <div class="pc"><h2>Account log</h2>${P.log.map((l) => `<p class="note">${esc(l)}</p>`).join('')}</div></div>
    </div>`;
  main.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { const s = P.staff[+b.dataset.t]; s.active = !s.active; P.log.unshift(`${St.account()?.name} ${s.active ? 'enabled' : 'disabled'} ${s.name} · just now`); rerender(); }));
  main.querySelector('[data-inv]').onclick = () => {
    const e = main.querySelector('#ie').value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { main.querySelector('#ie').classList.add('err'); return toast('Enter a valid email address.'); }
    P.invites.unshift({ email: e, role: main.querySelector('#ir').value, hoursLeft: 24 }); P.log.unshift(`${St.account()?.name} invited ${e} (${main.querySelector('#ir').value}) · just now`); toast('Invite sent.'); rerender();
  };
}

/* ---------------- Admin: player reports, blocks, reported + flagged items (FR15.8, FR10.11–10.12) ---------------- */
function reports(main, P, rerender) {
  const S = St.state();
  P.items ??= [
    { id: 'i1', q: 'After push(4), push(7), pop(), push(9) — what does peek() return?', concept: 'Peek', src: 'reported', detail: 'Reported by 4 player-learners: “Two answers look right”', status: 'open' },
    { id: 'i2', q: 'Order the steps of enqueue() in a circular queue.', concept: 'Circular queue', src: 'flagged', detail: 'Assessment Agent: 91% answer wrongly, even at high mastery', status: 'open' },
    { id: 'i3', q: 'My 1,000 maps are sorted by name… how many looks?', concept: 'Binary search', src: 'flagged', detail: 'Assessment Agent: answered in under 2 s by 60%', status: 'open' },
    ...S.reports.filter((r) => r.item).map((r, k) => ({ id: 'r' + k, q: r.item, concept: '—', src: 'reported', detail: 'Reported by you (demo player)', status: 'open' })),
  ];
  P.players ??= [{ who: 'Hessa', target: 'Nouf', why: 'Rude messages in a Versus room', status: 'open' }, { who: 'Rahaf', target: 'Sara', why: 'Blocked after repeated challenges', status: 'open', block: true }];
  main.innerHTML = `<div class="p-top"><div><h1>Reports & flags</h1><p>Items that player-learners reported or the Assessment Agent flagged, and reports and blocks between player-learners.</p></div></div>
    <div class="pc"><h2>Reported and flagged items</h2><table class="pt"><thead><tr><th>Item</th><th>Concept</th><th>Source</th><th>Signal</th><th></th></tr></thead><tbody>
      ${P.items.map((it) => `<tr style="${it.status !== 'open' ? 'opacity:.55' : ''}"><td>${esc(it.q)}</td><td>${esc(it.concept)}</td><td>${it.src === 'reported' ? '<span class="st bad">Reported</span>' : '<span class="st warn">Flagged</span>'}</td><td class="note">${esc(it.detail)}</td><td>${it.status === 'open' ? `<div style="display:flex;gap:6px"><button class="pb sec" data-keep="${it.id}">Keep</button><button class="pb bad" data-rm="${it.id}">Remove & regenerate</button></div>` : `<span class="st gray">${it.status}</span>`}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="pc"><h2>Player-learner reports and blocks</h2><table class="pt"><thead><tr><th>From</th><th>About</th><th>Reason</th><th></th></tr></thead><tbody>
      ${P.players.map((r, i) => `<tr style="${r.status !== 'open' ? 'opacity:.55' : ''}"><td>${esc(r.who)}</td><td>${esc(r.target)}</td><td>${r.block ? '<span class="st gray">Block</span> ' : ''}${esc(r.why)}</td><td>${r.status === 'open' ? `<div style="display:flex;gap:6px"><button class="pb sec" data-dis="${i}">Dismiss</button><button class="pb bad" data-warn="${i}">Warn player</button></div>` : `<span class="st gray">${r.status}</span>`}</td></tr>`).join('')}
    </tbody></table><p class="note" style="margin-top:8px">Chat and voice are never stored, so reports include only the reason given.</p></div>`;
  main.querySelectorAll('[data-keep]').forEach((b) => (b.onclick = () => { P.items.find((x) => x.id === b.dataset.keep).status = 'kept'; rerender(); }));
  main.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { P.items.find((x) => x.id === b.dataset.rm).status = 'removed · regenerating'; toast('Item removed. A new variant will be generated and checked.'); rerender(); }));
  main.querySelectorAll('[data-dis]').forEach((b) => (b.onclick = () => { P.players[+b.dataset.dis].status = 'dismissed'; rerender(); }));
  main.querySelectorAll('[data-warn]').forEach((b) => (b.onclick = () => { P.players[+b.dataset.warn].status = 'warning sent'; rerender(); }));
}

/* ---------------- Admin: monitoring — health, AI usage, cost limits (FR15.9, FR5.8, NFR14) ---------------- */
function monitor(main, P, rerender) {
  const agents = [['Learner Analysis Agent', 'ok', '1.2 s', 18.4], ['Assessment Agent', 'ok', '0.4 s', 6.1], ['Adaptation Agent', 'ok', '0.9 s', 4.3], ['Tutoring Agent', 'warn', '3.8 s', 31.7], ['Mission Generation Agent', 'ok', '11 s', 22.9], ['Game Management Agent', 'ok', '0.3 s', 3.2]];
  const spent = agents.reduce((a, x) => a + x[3], 0);
  main.innerHTML = `<div class="p-top"><div><h1>Monitoring</h1><p>System health, AI usage and cost limits. Refreshed every minute.</p></div></div>
    <div class="pg4"><div class="pc metric"><b>99.8%</b><span>Availability this month (target 99%)</span></div><div class="pc metric"><b>412</b><span>Player-learners online</span></div><div class="pc metric"><b>27</b><span>Live rooms open (limit 50)</span></div><div class="pc metric"><b>0.6 s</b><span>Median action response (target 1 s)</span></div></div>
    <div class="pg2" style="margin-top:16px;grid-template-columns:1.6fr 1fr">
      <div class="pc"><h2>AI agents</h2><table class="pt"><thead><tr><th>Agent</th><th>Status</th><th>Median response</th><th>Spend this month</th></tr></thead><tbody>${agents.map(([n, s, r, c]) => `<tr><td><b>${n}</b></td><td>${s === 'ok' ? '<span class="st ok">Healthy</span>' : '<span class="st warn">Slow — using stored hints when late</span>'}</td><td>${r}</td><td>$${c.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
      <div>
        <div class="pc" style="display:grid;gap:10px"><h2 style="margin:0">LLM cost limit</h2><div class="pbar ${spent / P.costLimit > 0.75 ? 'warn' : ''}"><i style="width:${Math.min(100, (spent / P.costLimit) * 100)}%"></i></div><p><b>$${spent.toFixed(1)}</b> of $${P.costLimit} this month</p><div class="pf"><label for="cl">Monthly limit (USD)</label><div style="display:flex;gap:8px"><input id="cl" class="pi" type="number" min="10" value="${P.costLimit}"><button class="pb sec" data-cl>Save</button></div></div><p class="note">Generation pauses and is logged when the limit is reached.</p></div>
        <div class="pc"><h2>Adaptive policy</h2><p><span class="st warn">Rule-based fallback in use</span></p><p class="note" style="margin-top:8px;display:block">Knowledge tracing model AUC on held-out data: <b>0.71</b>. It replaces the fallback once it reaches 0.75.</p></div>
      </div>
    </div>`;
  main.querySelector('[data-cl]').onclick = () => { const v = +main.querySelector('#cl').value; if (!(v >= 10)) return toast('Enter at least $10.'); P.costLimit = v; toast('Cost limit saved.'); rerender(); };
}

/* ---------------- Instructor: review queue (FR15.4–15.6, UC-17) ---------------- */
let selM = null;
function review(main, P, rerender) {
  const queue = P.material.filter((m) => m.status === 'waiting');
  const m = P.material.find((x) => x.id === selM) || queue[0];
  main.innerHTML = `<div class="p-top"><div><h1>Review material</h1><p>Approve material before missions are generated from it, or reject it with a comment for the Admin.</p></div></div>
    <div class="psplit" style="grid-template-columns:320px 1fr">
      <div class="pc" style="display:grid;gap:6px;padding:10px">${queue.length ? queue.map((x) => `<button class="ptree" style="all:unset;cursor:pointer;display:grid;gap:2px;padding:12px;border-radius:12px;${m && x.id === m.id ? 'background:#fff0c8' : ''}" data-m="${x.id}"><b>${esc(x.file)}</b><span class="note">${esc(courseById(x.course).name)} · ${x.kind === 'shelf' ? 'Course shelf' : 'Course material'}</span></button>`).join('') : '<p class="note" style="padding:10px">Nothing waiting for review.</p>'}
        <h3 style="padding:10px 10px 0;font-size:15px">Recently reviewed</h3>${P.material.filter((x) => x.status !== 'waiting').slice(0, 4).map((x) => `<div style="padding:6px 10px" class="note">${esc(x.file)} ${st(x.status)}</div>`).join('')}</div>
      <div>${m && m.status === 'waiting' ? `<div class="pc">
        <div class="p-top" style="margin:0 0 10px"><div><h2 style="margin:0">${esc(m.file)}</h2><p class="note">${esc(courseById(m.course).code)} ${esc(courseById(m.course).name)} · ${esc(CHAPTERS[m.course]?.find((c) => c.id === m.ch)?.name || '')} · uploaded by ${esc(m.by)}</p></div>${st(m.status)}</div>
        <div class="pg4">${[1, 2, 3, 4].map((p) => `<div style="aspect-ratio:3/4;border:2px solid #e6d9bf;border-radius:10px;padding:10px;display:grid;gap:6px;align-content:start;background:#fffdf8"><i style="height:9px;width:70%;background:#2f5b4f;border-radius:3px"></i>${'<i style="height:6px;background:#efe4cc;border-radius:3px"></i>'.repeat(5 + p)}</div>`).join('')}</div>
        <p class="note" style="margin-top:10px">Concepts found: Push · Pop · Peek · LIFO order · Stack overflow</p></div>
        <div class="pc" style="display:grid;gap:10px"><div class="pf"><label for="rc">Comment (required to reject)</label><textarea id="rc" class="pi" placeholder="e.g. Page 7 uses a different stack definition than the course."></textarea></div>
          <div style="display:flex;gap:10px;justify-content:flex-end"><button class="pb bad" data-rej>Reject</button><button class="pb ok" data-ok>Approve</button></div></div>` : '<div class="pc"><p>Select a file to review.</p></div>'}</div>
    </div>`;
  main.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { selM = b.dataset.m; rerender(); }));
  main.querySelector('[data-ok]')?.addEventListener('click', () => { m.status = 'approved'; m.reviewer = St.account()?.name; selM = null; toast('Approved. The Admin has been notified and the material is being indexed.'); rerender(); });
  main.querySelector('[data-rej]')?.addEventListener('click', () => { const c = main.querySelector('#rc').value.trim(); if (!c) { main.querySelector('#rc').classList.add('err'); return toast('Add a comment so the Admin knows what to fix.'); } m.status = 'rejected'; m.comment = c; selM = null; toast('Rejected. The file was returned to the Admin with your comment.'); rerender(); });
}
/* ---------------- Instructor: add own material (FR15.7, UC-17 A1) ---------------- */
function add(main, P, rerender) {
  main.innerHTML = `<div class="p-top"><div><h1>Add material</h1><p>Material you add is stored as approved and indexed for the course.</p></div></div>
    <div class="pg2"><div class="pc" style="display:grid;gap:12px">
      <div class="pf"><label>Course</label><select class="pi" id="ac">${COURSES.map((c) => `<option value="${c.id}">${esc(c.code)} ${esc(c.name)}</option>`).join('')}</select></div>
      <div class="pf"><label>Chapter</label><select class="pi" id="ach">${CHAPTERS.ds201.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
      <label class="drop">${icons.upload().replace('<svg', '<svg width="34" height="34"')}<b>Choose a file</b><span class="note">PDF, PPTX or DOCX</span><input type="file" hidden accept=".pdf,.pptx,.docx" id="af"></label></div>
      <div class="pc"><h2>Added by you</h2><table class="pt"><tbody>${P.material.filter((m) => m.by === St.account()?.name).map((m) => `<tr><td>${esc(m.file)}</td><td>${st(m.status)}</td></tr>`).join('') || '<tr><td class="note">Nothing yet.</td></tr>'}</tbody></table></div></div>`;
  main.querySelector('#af').onchange = (e) => { const f = e.target.files[0]; if (!f) return; if (!/\.(pdf|pptx|docx)$/i.test(f.name)) return toast('Upload a PDF, PPTX or DOCX.'); P.material.unshift({ id: 'm' + Date.now(), file: f.name, course: main.querySelector('#ac').value, ch: main.querySelector('#ach').value, kind: 'course', status: 'approved', by: St.account()?.name, reviewer: St.account()?.name }); toast('Added and approved. It is being indexed for the course.'); rerender(); };
}
