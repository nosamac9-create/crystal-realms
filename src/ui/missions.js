import gsap from 'gsap';
import { el, ui, modal, toast, icons, esc, mbar } from './dom.js';
import * as St from '../state.js';
import { ITEMS, HELP, helpFor, ERROR_TYPES, MISSION_NAMES, PLACEMENT, CHAPTERS, conceptById, courseById } from '../data/content.js';

const L = () => St.state().profile.lang;
const tr = (o) => (L() === 'ar' ? o.ar : o.en);
const dirAttr = () => (L() === 'ar' ? 'dir="rtl" lang="ar"' : '');
const shuffle = (a, seed = Date.now()) => { const r = [...a]; let s = seed; for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const ICON = { duel: 'sword', sequence: 'quest', spot: 'spark', predict: 'crystal', match: 'friends', dialogue: 'quest', boss: 'sword' };

/* Build the item list for a mission (2–5 minute missions, NFR17) */
function buildItems(m) {
  const chConcepts = (CHAPTERS[m.course] || []).find((c) => c.id === m.ch)?.concepts.map((c) => c.id) || [];
  const course = m.course || 'ds201';
  // courses without code items fall back to the concept-based types
  const has = (t) => ITEMS[t].some((i) => i.course === course);
  const T = (t) => (has(t) ? t : t === 'match' ? 'duel' : t === 'sequence' || t === 'spot' || t === 'predict' ? 'duel' : t);
  const pick = (type0, n) => { const type = T(type0); const bank = ITEMS[type].filter((i) => i.course === course); const own = bank.filter((i) => i.concept === m.concept); const more = bank.filter((i) => i.concept !== m.concept && chConcepts.includes(i.concept)); const rest = bank.filter((i) => !own.includes(i) && !more.includes(i)); return [...own, ...shuffle(more), ...shuffle(rest)].slice(0, n).map((i) => ({ ...i, type })); };
  if (m.type === 'boss') return shuffle([...pick('duel', 2), ...pick('predict', 1), ...pick('spot', 1), ...pick('sequence', 1), ...pick('dialogue', 1)], 7);
  const n = { duel: 5, sequence: 2, spot: 2, predict: 2, match: 1, dialogue: 3 }[m.type] || 4;
  return pick(m.type, n);
}

/* ================================================================== */
export function run(m, { stage, onClose }) {
  const items = buildItems(m);
  const boss = m.type === 'boss';
  const concept = conceptById(m.concept);
  const log = [];
  const deferred = [];
  let idx = 0, fight = null, hp = 1, streakFail = 0;
  const S = St.state();
  document.body.classList.add('in-mission');
  const startHint = (St.conceptState(m.concept).m < 40 ? 2 : 1); // FR9.3: start level from the learner model
  if (m.type === 'duel' || boss) fight = stage?.spawnMonster?.({ boss });

  const title = boss ? 'Boss challenge' : m.restore ? `Restore · ${MISSION_NAMES[m.type]}` : MISSION_NAMES[m.type];
  const root = el(`<div class="mission">
    <div class="mtop">
      <div class="mtitle"><span class="ic">${icons[ICON[m.type] || 'quest']()}</span><span><b>${title}${m.personal ? ' · Personal' : ''}</b><span>${esc(concept?.name || '')} · ${courseById(m.course).name}</span></span></div>
      ${fight ? `<div class="hpbar"><div class="spread"><b class="h" style="font-size:15px">${boss ? 'District boss' : 'Confusion monster'}</b><span class="small" id="hpPct">100%</span></div><div class="tr"><div class="fi" style="width:100%"></div>${boss ? [1, 2, 3, 4, 5].map((i) => `<span class="seg" style="left:${(i / 6) * 100}%"></span>`).join('') : ''}</div></div>` : ''}
      <div class="mtools">
        <span class="chip" id="prog"></span>
        <button class="btn xs paper" data-lang title="Language of hints and explanations">${L() === 'ar' ? 'English' : 'العربية'}</button>
        <button class="btn xs paper" data-report>${icons.flag().replace('<svg', '<svg width="16" height="16"')} Report item</button>
        <button class="btn xs coral" data-quit>Leave</button>
      </div>
    </div>
    <div></div>
    <div class="mrow"><div class="mbody panel" style="padding:18px 20px"></div><div class="mhelp panel"></div></div>
  </div>`);
  ui().appendChild(root);
  const body = root.querySelector('.mbody');
  if (boss) toast('Boss challenge: explanations are saved for the end so the fight is not interrupted.', { icon: 'owl', ms: 5000 });

  root.querySelector('[data-quit]').addEventListener('click', () => { if (confirmLeave()) end(true); });
  root.querySelector('[data-lang]').addEventListener('click', (e) => { S.profile.lang = L() === 'ar' ? 'en' : 'ar'; St.save(); e.target.textContent = L() === 'ar' ? 'English' : 'العربية'; toast(L() === 'ar' ? 'ستظهر التلميحات والشروحات بالعربية.' : 'Hints and explanations will appear in English.'); renderHelp(); });
  root.querySelector('[data-report]').addEventListener('click', () => reportItem(items[idx]));
  function confirmLeave() { return log.length === 0 || window.confirm('Leave this mission? Your answers so far are saved and you can restart it later.'); }

  // per-item help state
  let help = { level: 0, offered: false, t0: performance.now(), attempts: 0, wrongs: 0, idleTimer: null, explainShown: false };
  let helpEl;
  function resetHelp() { clearInterval(help.idleTimer); help = { level: 0, offered: false, t0: performance.now(), attempts: 0, wrongs: 0, idleTimer: null }; help.idleTimer = setInterval(() => { if (!help.offered && performance.now() - help.t0 > 25000 && help.level === 0) offerHint(); }, 1000); }
  function offerHint() { help.offered = true; renderHelp(true); }
  function renderHelp(offer = false) {
    if (!helpEl) return;
    const lvls = helpFor(items[idx].concept).hints;
    const shown = lvls.slice(0, help.level);
    helpEl.innerHTML = `
      <div class="helpbar">
        <button class="btn xs gold ${offer ? 'offer' : ''}" data-hint>${icons.firefly().replace('<svg', '<svg width="18" height="18"')} ${offer ? 'Need a hint?' : help.level ? (help.level < 3 ? 'Next hint level' : 'All hints used') : 'Ask the Hint Guide'}</button>
        ${boss ? '' : `<button class="btn xs" data-explain>${icons.owl().replace('<svg', '<svg width="18" height="18"')} Full explanation</button>`}
      </div>${boss ? '<p class="small muted" style="margin-top:6px">Boss challenge: the Tutor Guide explains your answers after the fight.</p>' : ''}
      ${shown.length ? `<div class="stack" style="gap:8px;margin-top:10px" ${dirAttr()}>${shown.map((h, i) => `<div class="hintcard"><span class="small"><b>${['Small hint', 'Guiding question', 'One solved step'][i]}</b></span><span>${esc(tr(h))}</span></div>`).join('')}${help.level < 3 ? `<div class="hintcard locked"><span class="small">${['', 'Guiding question', 'One solved step'][help.level]} — ask again when you need it</span></div>` : ''}</div>` : ''}`;
    helpEl.querySelector('[data-hint]').onclick = () => {
      if (help.level >= 3) { fullExplain(); return; }
      help.level = help.level === 0 ? (help.offered ? 1 : startHint === 2 && help.attempts > 0 ? 2 : 1) : help.level + 1;
      St.logEvent({ kind: 'hint', concept: items[idx].concept, level: help.level });
      renderHelp();
      if (help.level >= 3) toast('All three hint levels used — the Tutor Guide can explain it in full.', { icon: 'owl' });
    };
    const ex = helpEl.querySelector('[data-explain]'); if (ex) ex.onclick = fullExplain;
  }
  function fullExplain() {
    St.logEvent({ kind: 'fullExplanation', concept: items[idx].concept });
    const md = modal(`<div class="speech"><div class="portrait">${icons.owl().replace('<svg', '<svg width="78" height="78"')}</div><div><div class="who">Tutor Guide · full explanation</div><div class="bubble" ${dirAttr()}>${esc(tr(helpFor(items[idx].concept).full))}</div></div></div><div class="row" style="margin-top:14px"><button class="btn" data-x>Back to the mission</button></div>`, { cls: 'narrow' });
    md.el.querySelector('[data-x]').onclick = () => md.close();
  }
  function explainNow(item, picked, rt) {
    const et = St.diagnose(item, picked, rt);
    const ex = helpFor(item.concept).explain[et];
    St.logEvent({ kind: 'diagnosis', concept: item.concept, errorType: et, misconception: item.mis?.[picked] || null });
    if (boss) { deferred.push({ item, et }); return ''; }
    return `<div class="explain" ${dirAttr()}><div class="spread"><span class="et">${icons.owl().replace('<svg', '<svg width="22" height="22"')} Tutor Guide</span><span class="chip">${ERROR_TYPES[et]}</span></div><p>${esc(tr(ex))}</p>${item.mis?.[picked] ? `<p class="small muted">Linked misconception: ${esc(item.mis[picked])}</p>` : ''}</div>`;
  }
  function record(item, correct, picked) {
    help.attempts++;
    const rt = performance.now() - help.t0;
    log.push({ item: idx, concept: item.concept, correct, rt: Math.round(rt), attempt: help.attempts, hint: help.level, picked, type: item.type });
    St.logEvent({ kind: 'answer', concept: item.concept, correct, rt: Math.round(rt), attempt: help.attempts, hint: help.level, picked, mission: m.type });
    if (fight) { if (correct) { hp = Math.max(0, hp - 1 / items.length); fight.hit(); } else fight.miss(); const f = root.querySelector('.hpbar .fi'); if (f) f.style.width = hp * 100 + '%'; const p = root.querySelector('#hpPct'); if (p) p.textContent = Math.round(hp * 100) + '%'; }
    else stage?.playerAnim?.play(correct ? 'cheer' : 'think', correct ? 1 : 1.2);
    if (!correct) { help.wrongs++; streakFail++; if (help.wrongs >= 2 && !help.offered && help.level === 0) offerHint(); }
    else streakFail = 0;
    return rt;
  }
  function nextBtn(container) {
    const b = el(`<button class="btn gold" data-next style="justify-self:end">${idx < items.length - 1 ? 'Next' : 'Finish mission'}</button>`);
    b.onclick = () => { idx++; if (idx >= items.length) end(false); else show(); };
    container.appendChild(b); b.focus();
  }
  function workedExampleOffer() {
    if (streakFail >= 3 && !boss) {
      streakFail = 0;
      const md = modal(`<div class="speech"><div class="portrait">${icons.owl().replace('<svg', '<svg width="78" height="78"')}</div><div><div class="who">Tutor Guide</div><div class="bubble" ${dirAttr()}>${L() === 'ar' ? 'لنحلّ مثالًا كاملًا معًا. ' : "Three misses in a row — let's walk through a worked example together. "}${esc(tr(helpFor(items[idx].concept).explain.notApplied))}</div></div></div><p class="small muted" style="margin-top:10px">Your next mission will be a little easier.</p><div class="row" style="margin-top:12px"><button class="btn" data-x>Thanks, continue</button></div>`, { cls: 'narrow' });
      md.el.querySelector('[data-x]').onclick = () => md.close();
    }
  }

  /* ---------- item renderers ---------- */
  function show() {
    resetHelp();
    const it = items[idx];
    root.querySelector('#prog').textContent = `${idx + 1} of ${items.length}`;
    gsap.fromTo(body, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3 });
    const R = { duel: mcq, predict: mcq, dialogue: mcq, sequence, spot, match }[it.type];
    R(it);
  }
  const helpCol = root.querySelector('.mhelp');
  function frame(inner) { body.innerHTML = `<div class="stack">${inner}<div class="fb stack"></div></div>`; helpCol.innerHTML = '<div class="help"></div><div class="exp"></div>'; helpEl = helpCol.querySelector('.help'); renderHelp(); return body.querySelector('.fb'); }
  const showExplain = (html) => { const x = helpCol.querySelector('.exp'); if (x) { x.innerHTML = html; if (html) gsap.from(x, { y: 10, opacity: 0, duration: 0.3 }); } };

  function mcq(it) {
    let head = '';
    if (it.type === 'dialogue') head = `<div class="speech" style="grid-template-columns:72px 1fr"><div class="portrait" style="width:72px;height:72px">${icons.friends().replace('<svg', '<svg width="56" height="56"')}</div><div><div class="who">Villager</div><div class="bubble">${esc(it.line)}</div></div></div>`;
    else if (it.type === 'predict') head = `<p class="q">What does this code print?</p><pre class="code">${it.code.map(esc).join('\n')}</pre>`;
    else head = `<p class="q">${esc(it.q)}</p>`;
    const fb = frame(`${head}<div class="opts">${it.options.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span class="${it.type === 'predict' || /^(O\(|[0-9\[\]{}])|[(){};=%]/.test(o) && !/ (of|the|a|you) /i.test(o) ? 'code' : ''}">${esc(o)}</span></button>`).join('')}</div>`);
    body.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.i, ok = i === it.answer;
      const rt = record(it, ok, i);
      if (ok) {
        body.querySelectorAll('.opt').forEach((x) => (x.disabled = true)); b.classList.add('right');
        fb.innerHTML = `<div class="row">${icons.check().replace('<svg', '<svg width="28" height="28"')}<b>${help.attempts > 1 ? 'Got it this time!' : 'Correct!'}</b></div>`;
        nextBtn(fb);
      } else {
        b.classList.add('wrong'); b.disabled = true;
        showExplain(explainNow(it, i, rt));
        fb.innerHTML = `<div class="row">${icons.x().replace('<svg', '<svg width="28" height="28"')}<b>${boss ? 'Not quite — the explanation will wait until the end.' : 'Not quite. Try another answer.'}</b></div>`;
        if (boss) { body.querySelectorAll('.opt').forEach((x) => (x.disabled = true)); body.querySelector(`.opt[data-i="${it.answer}"]`).classList.add('right'); nextBtn(fb); }
        workedExampleOffer();
      }
    }));
  }
  function sequence(it) {
    const order = shuffle(it.lines.map((_, i) => i), it.lines.length * 13 + idx);
    if (order.every((v, i) => v === i)) order.reverse();
    const fb = frame(`<p class="q">${esc(it.task)}</p><div class="stack seq" style="gap:8px" dir="ltr">${order.map((li, k) => `<div class="seqline" data-l="${li}" tabindex="0"><span>${icons.quest().replace('<svg', '<svg width="22" height="22"')}</span><span class="n">${k + 1}</span><span class="code">${esc(it.lines[li])}</span></div>`).join('')}</div><p class="small muted">Drag a line, or select it and use the ↑ ↓ keys.</p><div class="row"><button class="btn" data-check>Check order</button></div>`);
    const list = body.querySelector('.seq');
    let drag = null, sy = 0;
    const lines = () => [...list.children];
    const renum = () => lines().forEach((x, k) => (x.querySelector('.n').textContent = k + 1));
    list.addEventListener('pointerdown', (e) => { const li = e.target.closest('.seqline'); if (!li) return; drag = li; sy = e.clientY; li.setPointerCapture(e.pointerId); gsap.to(li, { scale: 1.02, duration: 0.12 }); });
    list.addEventListener('pointermove', (e) => {
      if (!drag) return; const dy = e.clientY - sy; gsap.set(drag, { y: dy });
      const all = lines(), i = all.indexOf(drag), h = drag.offsetHeight + 8;
      if (dy > h * 0.55 && i < all.length - 1) { list.insertBefore(all[i + 1], drag); sy += h; gsap.set(drag, { y: dy - h }); }
      if (dy < -h * 0.55 && i > 0) { list.insertBefore(drag, all[i - 1]); sy -= h; gsap.set(drag, { y: dy + h }); }
    });
    const up = () => { if (!drag) return; gsap.to(drag, { y: 0, scale: 1, duration: 0.2 }); drag = null; renum(); };
    list.addEventListener('pointerup', up); list.addEventListener('pointercancel', up);
    list.addEventListener('keydown', (e) => { const li = e.target.closest('.seqline'); if (!li) return; if (e.key === 'ArrowUp' && li.previousElementSibling) { list.insertBefore(li, li.previousElementSibling); li.focus(); renum(); e.preventDefault(); } if (e.key === 'ArrowDown' && li.nextElementSibling) { list.insertBefore(li.nextElementSibling, li); li.focus(); renum(); e.preventDefault(); } });
    body.querySelector('[data-check]').onclick = () => {
      const cur = lines().map((x) => +x.dataset.l), ok = cur.every((v, i) => v === i);
      const firstWrong = cur.findIndex((v, i) => v !== i);
      const rt = record(it, ok, firstWrong);
      lines().forEach((x, i) => { x.classList.remove('right', 'wrong'); x.classList.add(+x.dataset.l === i ? 'right' : 'wrong'); });
      if (ok) { fb.innerHTML = `<div class="row">${icons.check().replace('<svg', '<svg width="28" height="28"')}<b>Perfect order!</b></div>`; body.querySelector('[data-check]').disabled = true; nextBtn(fb); }
      else { fb.innerHTML = `<div class="row">${icons.x().replace('<svg', '<svg width="28" height="28"')}<b>Some lines are out of place (marked in red). Rearrange and check again.</b></div>`; showExplain(explainNow(it, firstWrong, rt)); workedExampleOffer(); }
    };
  }
  function spot(it) {
    let sel = null;
    const fb = frame(`<p class="q">${esc(it.task)}</p><p class="small muted">Tap the line with the bug, then choose the fix.</p><pre class="code" style="padding:8px">${it.code.map((l, i) => `<button class="codeline" data-i="${i}"><span class="ln">${i + 1}</span>${esc(l)}</button>`).join('')}</pre><div class="fixes"></div>`);
    body.querySelectorAll('.codeline').forEach((b) => b.addEventListener('click', () => {
      sel = +b.dataset.i; body.querySelectorAll('.codeline').forEach((x) => x.classList.toggle('sel', x === b));
      const fx = body.querySelector('.fixes');
      fx.innerHTML = `<p style="margin-bottom:8px"><b>Replace line ${sel + 1} with…</b></p><div class="opts">${it.fixes.map((f, i) => `<button class="opt" data-f="${i}"><span class="k">${'ABC'[i]}</span><span class="code">${esc(f)}</span></button>`).join('')}</div>`;
      fx.querySelectorAll('[data-f]').forEach((o) => o.addEventListener('click', () => {
        const ok = sel === it.bad && +o.dataset.f === it.fix;
        const rt = record(it, ok, sel * 10 + +o.dataset.f);
        if (ok) { o.classList.add('right'); body.querySelectorAll('.opt,.codeline').forEach((x) => (x.disabled = true)); fb.innerHTML = `<div class="row">${icons.check().replace('<svg', '<svg width="28" height="28"')}<b>Bug fixed!</b></div>`; nextBtn(fb); }
        else { o.classList.add('wrong'); fb.innerHTML = `<div class="row">${icons.x().replace('<svg', '<svg width="28" height="28"')}<b>${sel !== it.bad ? 'That line is fine. Look for the one that moves the index the wrong way.' : 'Right line, but that fix still breaks it.'}</b></div>`; showExplain(explainNow(it, -1, rt)); workedExampleOffer(); }
      }));
    }));
  }
  function match(it) {
    const left = it.pairs.map((p, i) => ({ t: p[0], i })), right = shuffle(it.pairs.map((p, i) => ({ t: p[1], i })), 5);
    let pick = null; const done = new Set();
    const fb = frame(`<p class="q">Connect each term to its meaning.</p><div class="match" style="position:relative"><svg class="lines" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></svg>${left.map((l, k) => `<button class="mnode" data-li="${l.i}" style="grid-row:${k + 1};grid-column:1">${esc(l.t)}</button><span style="grid-row:${k + 1};grid-column:2"></span><button class="mnode" data-ri="${right[k].i}" style="grid-row:${k + 1};grid-column:3">${esc(right[k].t)}</button>`).join('')}</div>`);
    const svg = body.querySelector('.lines');
    const drawLine = (a, b, col) => { const r0 = svg.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); svg.insertAdjacentHTML('beforeend', `<line x1="${ra.right - r0.left}" y1="${ra.top + ra.height / 2 - r0.top}" x2="${rb.left - r0.left}" y2="${rb.top + rb.height / 2 - r0.top}" stroke="${col}" stroke-width="4" stroke-linecap="round"/>`); };
    body.querySelectorAll('[data-li]').forEach((b) => b.addEventListener('click', () => { if (done.has(+b.dataset.li)) return; pick = b; body.querySelectorAll('[data-li]').forEach((x) => x.classList.toggle('sel', x === b)); }));
    body.querySelectorAll('[data-ri]').forEach((b) => b.addEventListener('click', () => {
      if (!pick) return toast('First choose a term on the left.');
      const li = +pick.dataset.li, ri = +b.dataset.ri, ok = li === ri;
      const rt = record({ ...it }, ok, ri);
      if (ok) { done.add(li); pick.classList.add('done'); b.classList.add('done'); pick.classList.remove('sel'); drawLine(pick, b, '#2f9a4a'); pick = null; if (done.size === left.length) { fb.innerHTML = `<div class="row">${icons.check().replace('<svg', '<svg width="28" height="28"')}<b>All connected!</b></div>`; nextBtn(fb); } }
      else { gsap.fromTo(b, { x: -6 }, { x: 0, duration: 0.4, ease: 'elastic.out(1,0.3)' }); fb.innerHTML = `<div class="row">${icons.x().replace('<svg', '<svg width="28" height="28"')}<b>Those two don't belong together.</b></div>`; showExplain(explainNow(it, ri, rt)); }
    }));
  }

  /* ---------- finish ---------- */
  function end(quit) {
    clearInterval(help.idleTimer);
    document.body.classList.remove('in-mission');
    root.remove();
    if (quit) { fight?.end(); onClose?.(null); toast('Mission left. Your answers so far were saved.'); return; }
    // only the first attempt of each item counts for correct/wrong steps
    const firsts = []; const seen = new Set(); log.forEach((e, i) => { const k = e.concept + '|' + Math.floor(i); if (!seen.has(k)) firsts.push(e); });
    const res = St.finishMission(m, log);
    if (fight) { if (res.correct / Math.max(1, res.total) >= 0.5) fight.defeat(); setTimeout(() => fight.end(), 1600); }
    stage?.celebrate?.();
    setTimeout(() => results(m, res, log, deferred, onClose), fight ? 1500 : 500);
  }
  show();
}

/* ---------------- results screen (FR6.8) ---------------- */
function results(m, res, log, deferred, onClose) {
  const boss = m.type === 'boss';
  const passed = !boss || res.correct / Math.max(1, res.total) >= 0.6;
  const rows = Object.keys(res.after).map((cid) => { const b = res.before[cid], a = res.after[cid], d = a - b; return `<div style="display:grid;grid-template-columns:150px 1fr 70px;gap:12px;align-items:center"><b>${esc(conceptById(cid)?.name)}</b>${mbar(a, St.conceptState(cid).dim)}<span class="chip ${d > 0 ? 'ok' : d < 0 ? 'bad' : ''}">${d > 0 ? '+' : ''}${d}%</span></div>`; }).join('');
  const ic = (ok) => (ok ? icons.check() : icons.x()).replace('<svg', '<svg width="22" height="22"');
  const steps = res.items.map((es, i) => { const e = es[0], ok = es.some((x) => x.correct), last = es[es.length - 1]; return `<div class="stepline">${ic(ok)}<span>${MISSION_NAMES[e.type] || 'Step'} ${i + 1} · ${esc(conceptById(e.concept)?.name)}${es.some((x) => x.hint) ? ` · hint level ${Math.max(...es.map((x) => x.hint || 0))}` : ''}</span><span class="small muted">${(es.reduce((a, x) => a + x.rt, 0) / 1000).toFixed(1)} s · ${es.length === 1 ? (ok ? 'first try' : '1 try') : `${es.length} tries`}${ok && !e.correct ? '' : ''}</span></div>`; void last; }).join('');
  const md = modal(`<div class="head"><span class="ribbon ${passed ? 'gold' : 'gray'}">${boss ? (passed ? 'Boss defeated' : 'Boss still standing') : m.restore && (res.after[m.concept] ?? 0) >= 70 ? 'Crystal restored' : 'Mission complete'}</span><h2>${boss ? (passed ? 'The gate is yours!' : 'So close — the boss held on') : res.correct / Math.max(1, res.total) >= 0.8 ? 'Great work!' : res.solved === res.total ? 'Nice — you got there' : 'Good practice — keep going'}</h2></div>
    <div class="grid2">
      <div class="stack">
        <div class="card hl" style="display:flex;align-items:center;gap:16px"><span class="res-xp" id="xpc">+0</span><span><b class="h" style="font-size:18px">XP earned</b><br><span class="small muted">${m.personal ? 'Personal missions do not count toward XP or leaderboards.' : `${res.correct} of ${res.total} right on the first try · ${res.solved} solved`}</span></span></div>
        ${res.levelUp ? `<div class="card" style="background:rgba(143,184,216,.1);border-color:rgba(143,184,216,.5)"><b class="h" style="font-size:18px">Level up! You reached level ${res.levelUp}.</b><p class="small muted">New house decorations may be unlocked.</p></div>` : ''}
        <h3>Crystal changes</h3><div class="stack" style="gap:10px">${rows}</div>
        ${res.unlocked ? `<div class="card hl"><b>New district unlocked: ${esc(res.unlocked.name)}</b></div>` : ''}
      </div>
      <div class="stack">
        <h3>Your steps</h3><div>${steps}</div>
        ${deferred.length ? `<h3>Explanations from the Tutor Guide</h3>${deferred.map((d) => `<div class="explain" ${dirAttr()}><div class="spread"><span class="et">${esc(conceptById(d.item.concept)?.name)}</span><span class="chip">${ERROR_TYPES[d.et]}</span></div><p>${esc(tr(helpFor(d.item.concept).explain[d.et]))}</p></div>`).join('')}` : ''}
      </div>
    </div>
    <div class="row" style="margin-top:18px;justify-content:flex-end"><button class="btn paper" data-k>Knowledge map</button><button class="btn gold" data-x>Back to the district</button></div>`, { cls: 'wide', onClose: () => onClose?.(res) });
  const xc = md.el.querySelector('#xpc'); const o = { v: 0 }; gsap.to(o, { v: res.xp, duration: 1.4, ease: 'power2.out', onUpdate: () => (xc.textContent = '+' + Math.round(o.v)) });
  gsap.from(md.el.querySelectorAll('.mbar .fi'), { width: 0, duration: 1.2, delay: 0.3, stagger: 0.1 });
  md.el.querySelector('[data-x]').onclick = () => md.close();
  md.el.querySelector('[data-k]').onclick = () => { md.close(); import('./panels.js').then((P) => P.knowledge(m.course)); };
}

/* ---------------- report a wrong item (FR10.11) ---------------- */
function reportItem(item) {
  const md = modal(`<div class="head"><span class="ribbon coral">Report item</span><h2>Something wrong with this question?</h2></div>
    <div class="stack"><div class="seg" role="group" style="flex-wrap:wrap"><button aria-pressed="true">The answer is wrong</button><button aria-pressed="false">Two answers look right</button><button aria-pressed="false">It's unclear</button></div>
    <div class="field"><label for="rp">Details (optional)</label><textarea id="rp" class="input" style="min-height:90px;padding:12px"></textarea></div>
    <button class="btn coral" data-s>Send report</button></div>`, { cls: 'narrow' });
  md.el.querySelector('.seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; md.el.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  md.el.querySelector('[data-s]').onclick = () => { St.state().reports.push({ item: item.q || item.task || item.line, at: Date.now() }); St.save(); md.close(); toast('Thanks — the project team will review this item.', { icon: 'flag' }); };
}

/* ---------------- placement mission (UC-02, FR4.1–4.4) ---------------- */
export function placement(courseId, { onDone }) {
  const PL = PLACEMENT.filter((p) => p.course === courseId);
  const chs = CHAPTERS[courseId].filter((c) => PL.some((p) => p.ch === c.id));
  const S = St.state();
  const saved = S.placementProgress?.[courseId];
  let ci = saved?.ci || 0, asked = saved?.asked || 0, d = 2;
  const perCh = 2, score = saved?.score || {};
  const md = modal('', { cls: 'narrow', closable: true, onClose: () => { if (ci < chs.length) { (S.placementProgress ??= {})[courseId] = { ci, asked, score }; St.save(); toast('Placement saved — it will resume next time.'); } } });
  const next = () => {
    if (ci >= chs.length) return finish();
    const ch = chs[ci];
    const pool = PL.filter((p) => p.ch === ch.id);
    const it = pool.find((p) => p.d === d) || pool[0];
    md.set(`<div class="head"><span class="ribbon plum">Placement</span><h2>${esc(ch.name)}</h2></div>
      <p class="small muted" style="margin-bottom:10px">Question ${ci * perCh + asked + 1} of ${chs.length * perCh} · the next question adapts to this answer.</p>
      <p class="q">${esc(it.q)}</p>
      <div class="opts" style="margin-top:12px">${it.options.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="link" data-new>I haven't learned this yet</button></div>`);
    const t0 = performance.now();
    md.el.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.i === it.answer, it, t0)));
    md.el.querySelector('[data-new]').addEventListener('click', () => answer(false, it, t0, true));
  };
  const answer = (ok, it, t0, skip) => {
    St.logEvent({ kind: 'placement', ch: it.ch, d: it.d, correct: ok, rt: Math.round(performance.now() - t0), skipped: !!skip });
    score[it.ch] = (score[it.ch] || 0) + (ok ? it.d : 0);
    d = ok ? Math.min(3, d + 1) : Math.max(1, d - 1); // FR4.3 adaptive difficulty
    asked++;
    if (asked >= perCh || skip) { ci++; asked = 0; d = 2; }
    next();
  };
  const finish = () => {
    // FR4.4 starting mastery from the placement answers
    const unlocked = ['c1'];
    chs.forEach((ch, i) => {
      const sc = score[ch.id] || 0, start = Math.min(80, sc * 14);
      ch.concepts.forEach((c) => { S.mastery[c.id] = { m: start, last: 0, seen: start > 0 }; });
      if (sc >= 3 && CHAPTERS[courseId][i + 1]) unlocked.push(CHAPTERS[courseId][i + 1].id);
    });
    S.courses[courseId] = { placementDone: true, unlocked: [...new Set(unlocked)], bossPassed: unlocked.slice(0, -1), current: unlocked.at(-1), levelCorrected: false };
    delete S.placementProgress?.[courseId];
    St.save();
    md.set(`<div class="head"><span class="ribbon gold">Placement complete</span><h2>Your starting crystals are lit</h2></div><p>You start in <b>${esc(CHAPTERS[courseId].find((c) => c.id === S.courses[courseId].current).name)}</b>. If this level turns out too easy or too hard, the game will adjust it within your first missions and tell you why.</p><div class="row" style="margin-top:16px"><button class="btn gold" data-x>See my knowledge map</button></div>`);
    md.el.querySelector('[data-x]').onclick = () => { md.close(); onDone(); };
  };
  next();
}
