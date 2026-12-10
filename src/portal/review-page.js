import { el, esc } from '../ui/dom.js';
import * as St from '../state.js';
import { portalStore, placeOf, fileOf, approveMaterial, rejectMaterial } from './portal-store.js';
import { pageHeader, statusChip, emptyState, formatSize, formField, showErrors, readForm, whileBusy } from './portal-ui.js';
import { USE_NAME } from './material-upload.js';

/* Instructor: the material waiting for review (FR15.4), with a preview, and
   the two decisions: approve (FR15.5) or reject with a comment for the Admin (FR15.6). */

const view = { selected: null };

function queueCard(waiting, current) {
  const rows = waiting.map((record) => `<li><button type="button" class="p-item ${record === current ? 'sel' : ''}" data-open="${record.id}">
    <b>${esc(record.file)}</b><span class="note">${esc(placeOf(record))} · ${USE_NAME[record.use]}</span></button></li>`).join('');
  const reviewed = portalStore().material.filter((record) => record.status !== 'waiting' && record.reviewer).slice(0, 4);
  return `<div class="pc"><h2>Waiting for review (${waiting.length})</h2>
    ${rows ? `<ul class="p-list">${rows}</ul>` : emptyState('Nothing is waiting for review.')}
    <h3>Recently reviewed</h3>
    ${reviewed.length ? `<ul class="p-list plain">${reviewed.map((record) => `<li><span>${esc(record.file)}</span>${statusChip(record.status)}</li>`).join('')}</ul>` : emptyState('No reviews yet.')}</div>`;
}

// A drawn stand-in for the first pages. The real pages come from the server later.
const pageSketch = (lines) => `<div class="p-sheet"><i class="title"></i>${'<i></i>'.repeat(lines)}</div>`;

function previewCard(record) {
  const canOpen = !!fileOf(record.id);
  return `<div class="pc"><div class="p-row spread"><h2>${esc(record.file)}</h2>${statusChip(record.status)}</div>
    <p class="note">${esc(placeOf(record))} · ${USE_NAME[record.use]} · ${formatSize(record.size)} · uploaded by ${esc(record.by)}</p>
    ${record.lastComment ? `<div class="p-reason"><b>Corrected file.</b> The earlier one was rejected: ${esc(record.lastComment)}</div>` : ''}
    <div class="p-sheets" aria-label="Preview of the first pages">${[6, 7, 8, 9].map(pageSketch).join('')}</div>
    <div class="p-row"><button class="pb sec" type="button" data-open-file ${canOpen ? '' : 'disabled'}>Open the PDF</button>
      ${canOpen ? '' : '<span class="note">Sample file: the PDF itself is kept on the server, which comes with the backend.</span>'}</div></div>`;
}

const decisionCard = () => `<form class="pc p-form" data-form="decision" novalidate><h3>Your decision</h3>
  ${formField({ id: 'review-comment', name: 'comment', label: 'Comment for the Admin', type: 'textarea', hint: 'Required when you reject, so the Admin knows what to fix.', placeholder: 'For example: page 7 uses a different stack definition than the course.' })}
  <div class="p-row end"><button class="pb bad" type="submit" value="reject" data-wait="Rejecting…">Reject</button>
    <button class="pb ok" type="submit" value="approve" data-wait="Approving…">Approve</button></div></form>`;

function decide(form, decision, record, refresh) {
  const reviewer = St.account().name, comment = readForm(form).comment.trim();
  if (decision === 'reject' && !comment) return showErrors(form, { comment: 'Write a comment before you reject, so the Admin knows what to fix.' });
  view.selected = null;
  if (decision === 'reject') {
    rejectMaterial(record.id, reviewer, comment);
    return refresh(`${record.file} was rejected. The Admin has been notified with your comment.`);
  }
  approveMaterial(record.id, reviewer);
  refresh(`${record.file} is approved. The Admin has been notified.`);
}

export function reviewPage(main, { refresh }) {
  const waiting = portalStore().material.filter((record) => record.status === 'waiting');
  const current = waiting.find((record) => record.id === view.selected) || waiting[0];
  const page = el(`<div>${pageHeader('Review material', 'Open each file, then approve it or reject it with a comment for the Admin. Missions are generated from approved material only.')}
    <div class="psplit wide">${queueCard(waiting, current)}
      <section class="p-stack">${current ? previewCard(current) + decisionCard() : `<div class="pc">${emptyState('All material has been reviewed. New uploads will appear here.')}</div>`}</section></div></div>`);
  main.replaceChildren(page);

  page.querySelectorAll('[data-open]').forEach((button) => { button.onclick = () => { view.selected = button.dataset.open; refresh(); }; });
  page.querySelector('[data-open-file]')?.addEventListener('click', () => window.open(URL.createObjectURL(fileOf(current.id)), '_blank'));
  page.querySelector('[data-form=decision]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    whileBusy(event.submitter, () => decide(event.target, event.submitter.value, current, refresh));
  });
}
