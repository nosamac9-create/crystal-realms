import { modal, icons, esc, mbar } from './dom.js';
import * as St from '../state.js';
import { CHAPTERS, COURSE_SHELF, MISSION_NAMES, conceptById, courseById } from '../data/content.js';
import { G, startMission } from '../app.js';
import { planner } from './panels.js';

/* What opens inside the course library (FR11.5–11.9, UC-11):
   a chapter bookshelf shows that chapter's material and missions,
   the study desk shows the player's own notes and personal missions. */

const icon = (name, size = 34) => icons[name]().replace('<svg', `<svg width="${size}" height="${size}"`);

function materialCards(books) {
  if (!books.length) return '<p class="muted">No extra material on this shelf yet.</p>';
  return books.map((book, i) => `<div class="card spread"><div><b>${esc(book.title)}</b><br><span class="small muted">${book.pages} pages · ${esc(book.by)}</span></div><button class="btn xs" data-read="${i}">Read</button></div>`).join('');
}

function missionCards(quests) {
  return quests.map((quest, i) => `<div class="card stack ${quest.kind === 'main' ? 'hl' : ''}" style="gap:6px">
    <div class="row"><span class="ribbon ${quest.kind === 'main' ? 'gold' : 'teal'}">${quest.kind === 'main' ? 'Main mission' : 'Side mission'}</span><span class="chip">${MISSION_NAMES[quest.type]}</span></div>
    <div class="spread"><b>${esc(conceptById(quest.concept)?.name)}</b><button class="btn xs gold" data-play="${i}">Play</button></div>
    <span class="small muted">${esc(quest.reason)}</span></div>`).join('');
}

function conceptRows(chapter, locked) {
  return chapter.concepts.map((concept) => {
    const state = St.conceptState(concept.id);
    return `<div class="shelf-concept"><b class="small">${esc(concept.name)}</b>${mbar(state.m, state.dim, locked)}${locked ? '' : `<button class="btn xs paper" data-practise="${concept.id}">Practise</button>`}</div>`;
  }).join('');
}

/** A chapter's bookshelf: its course material on the left, its missions and concepts on the right. */
export function chapterShelf(courseId, chapterId) {
  const chapters = CHAPTERS[courseId];
  const chapter = chapters.find((c) => c.id === chapterId);
  const number = chapters.indexOf(chapter) + 1;
  const locked = !St.isUnlocked(courseId, chapterId);
  const books = (COURSE_SHELF[courseId] || []).filter((book) => book.ch === chapterId);
  const quests = locked ? [] : G.quests.filter((quest) => quest.ch === chapterId);
  const missions = locked ? '<p class="muted">This chapter is still locked. Beat the boss of the chapter before it to open its missions.</p>'
    : quests.length ? missionCards(quests) : '<p class="muted">No mission is waiting on this shelf right now. Practise a concept from the list, or look at another chapter.</p>';
  const md = modal(`<div class="head">${icon('book')}<h2>Chapter ${number} · ${esc(chapter.name)}</h2><span class="chip">${esc(courseById(courseId).name)}</span>${locked ? '<span class="ribbon gray">Locked</span>' : ''}</div>
    <div class="grid2">
      <div class="stack"><h3>Course material</h3><p class="small muted">Added by the Admin and validated by an instructor.</p>${materialCards(books)}<h3>Concepts</h3>${conceptRows(chapter, locked)}</div>
      <div class="stack"><h3>Missions</h3>${missions}</div>
    </div>`, { cls: 'wide' });
  md.el.querySelectorAll('[data-read]').forEach((button) => (button.onclick = () => reader(books[+button.dataset.read])));
  md.el.querySelectorAll('[data-play]').forEach((button) => (button.onclick = () => { md.close(); startMission(quests[+button.dataset.play]); }));
  md.el.querySelectorAll('[data-practise]').forEach((button) => (button.onclick = () => {
    const concept = button.dataset.practise;
    md.close();
    startMission({ kind: 'side', concept, ch: chapterId, type: 'duel', diff: 1, restore: St.conceptState(concept).dim, reason: 'Chosen from the chapter bookshelf.' });
  }));
}

function reader(book) {
  const md = modal(`<div class="head">${icon('book', 30)}<h2>${esc(book.title)}</h2></div><div class="card" style="background:#fff;min-height:320px;display:grid;gap:10px;align-content:start"><b>Page 1 of ${book.pages}</b><div style="height:12px;width:60%;background:#2f5f9a;border-radius:4px"></div>${'<div style="height:9px;background:#e6dcc8;border-radius:4px"></div>'.repeat(10)}</div><div class="row" style="margin-top:12px;justify-content:space-between"><span class="small muted">${esc(book.by)}</span><button class="btn sm" data-x>Close</button></div>`, { cls: 'narrow' });
  md.el.querySelector('[data-x]').onclick = () => md.close();
}

const note = (colour, html) => `<div class="card" style="border-color:var(--${colour})">${html}</div>`;

// Checks an uploaded file. Returns an error message, or nothing when the file is fine.
function uploadProblem(file) {
  if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) return '<b>That file is not a PDF.</b> Upload a PDF file up to 20 MB.';
  if (file.size > 20 * 1024 * 1024) return '<b>That file is too large.</b> The limit is 20 MB.';
  return null;
}

/** The study desk: the player's private shelf of notes, the personal missions made from them, and the exam planner. */
export function studyDesk(courseId) {
  const S = St.state();
  const md = modal('', { cls: 'narrow' });
  const render = (message = '') => {
    const mine = S.uploads.filter((upload) => upload.course === courseId);
    md.set(`<div class="head">${icon('quest')}<h2>Study desk</h2><span class="chip">${esc(courseById(courseId).name)}</span></div>
      <div class="stack"><h3>My private shelf</h3><p class="small muted">Only you can see these. Personal missions are made from your notes and don't count toward XP or leaderboards.</p>
        ${mine.map((upload) => `<div class="card stack" style="gap:8px"><div class="spread"><b>${esc(upload.name)}</b><span class="chip">${upload.pages} pages</span></div>${upload.missions.map((mission, k) => `<div class="spread"><span class="small"><span class="chip teal">Personal</span> ${esc(mission.title)}</span><button class="btn xs gold" data-personal="${upload.id}:${k}">Play</button></div>`).join('')}</div>`).join('')}
        <label class="card stack" style="border-style:dashed;cursor:pointer;text-align:center;justify-items:center">${icon('upload')}<b>Upload notes or slides (PDF)</b><span class="small muted">PDF only, up to 20 MB</span><input type="file" accept="application/pdf,.pdf" hidden></label>
        ${message}
        <div class="row" style="justify-content:flex-end"><button class="btn sm paper" data-planner>${icon('calendar', 20)} Exam planner</button></div>
      </div>`);
    md.el.querySelectorAll('[data-personal]').forEach((button) => (button.onclick = () => {
      const [uploadId, k] = button.dataset.personal.split(':');
      const upload = S.uploads.find((x) => x.id === uploadId);
      md.close();
      startMission({ ...upload.missions[k], kind: 'side', personal: true });
    }));
    md.el.querySelector('[data-planner]').onclick = () => { md.close(); planner(courseId); };
    md.el.querySelector('input[type=file]').onchange = (event) => { if (event.target.files[0]) readNotes(event.target.files[0]); };
  };
  const readNotes = (file) => {
    const problem = uploadProblem(file);
    if (problem) return render(note('bad', problem));
    render('<div class="card hl"><b>Reading your notes…</b> The Mission Generation Agent is making personal missions.</div>');
    setTimeout(() => {
      if (file.size < 600) return render(note('bad', "<b>No readable text found.</b> This PDF can't be used — try a text-based PDF instead of a scan."));
      S.uploads.push({ id: 'u' + Date.now(), name: file.name, pages: Math.max(1, Math.round(file.size / 40000)), course: courseId, missions: [{ type: 'duel', concept: 'push', title: `Personal: Crystal Duel from ${file.name}` }, { type: 'sequence', concept: 'pop', title: `Personal: Sequence Builder from ${file.name}` }] });
      St.save();
      render(note('ok', '<b>Done!</b> Two personal missions are ready on your private shelf.'));
    }, 1400);
  };
  render();
}
