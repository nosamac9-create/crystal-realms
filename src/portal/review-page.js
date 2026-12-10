import { el, esc } from '../ui/dom.js';
import * as courseService from '../services/course-service.js';
import * as materialService from '../services/material-service.js';
import { buildTree, placeLines } from './curriculum-tree.js';
import { pageHeader, statusChip, emptyState, formatSize, formField, showErrors, readForm, whileBusy } from './portal-ui.js';
import { USE_NAME } from './material-upload.js';

/* Instructor: the material waiting for review (FR15.4), with a preview, and
   the two decisions: approve (FR15.5) or reject with a comment for the Admin (FR15.6). */

const view = { selected: null };

// "CCSW 201 Data Structures · Stacks & Queues"
const placeOf = (tree, material) => placeLines(tree, material).filter(Boolean).join(' · ');

function queueCard(tree, waiting, current, reviewed) {
  const rows = waiting.map((material) => `<li><button type="button" class="p-item ${material === current ? 'sel' : ''}" data-open="${material.materialId}">
    <b>${esc(material.fileName)}</b><span class="note">${esc(placeOf(tree, material))} · ${USE_NAME[material.use]}</span></button></li>`).join('');
  return `<div class="pc"><h2>Waiting for review (${waiting.length})</h2>
    ${rows ? `<ul class="p-list">${rows}</ul>` : emptyState('Nothing is waiting for review.')}
    <h3>Recently reviewed</h3>
    ${reviewed.length ? `<ul class="p-list plain">${reviewed.map((material) => `<li><span>${esc(material.fileName)}</span>${statusChip(material.status)}</li>`).join('')}</ul>` : emptyState('No reviews yet.')}</div>`;
}

// A drawn stand-in for the first pages. "Open the PDF" shows the real file.
const pageSketch = (lines) => `<div class="p-sheet"><i class="title"></i>${'<i></i>'.repeat(lines)}</div>`;

function previewCard(tree, material) {
  return `<div class="pc"><div class="p-row spread"><h2>${esc(material.fileName)}</h2>${statusChip(material.status)}</div>
    <p class="note">${esc(placeOf(tree, material))} · ${USE_NAME[material.use]} · ${formatSize(material.sizeBytes)} · uploaded by ${esc(material.uploadedBy.name)}</p>
    ${material.previousComment ? `<div class="p-reason"><b>Corrected file.</b> The earlier one was rejected: ${esc(material.previousComment)}</div>` : ''}
    <div class="p-sheets" aria-label="Preview of the first pages">${[6, 7, 8, 9].map(pageSketch).join('')}</div>
    <div class="p-row"><button class="pb sec" type="button" data-open-file>Open the PDF</button>
      <span class="note" role="status" data-open-note></span></div></div>`;
}

// The new tab is opened at the click, before the link arrives, so the browser does not block it as a pop-up.
async function openFile(page, material) {
  const tab = window.open('', '_blank');
  const { fileUrl } = await materialService.openMaterial(material.materialId);
  if (fileUrl && tab) { tab.location = fileUrl; return; }
  tab?.close();
  page.querySelector('[data-open-note]').textContent = fileUrl ? 'Allow pop-ups for this page to open the PDF.' : 'This file could not be opened. A sample file has no PDF behind it.';
}

const decisionCard = () => `<form class="pc p-form" data-form="decision" novalidate><h3>Your decision</h3>
  ${formField({ id: 'review-comment', name: 'comment', label: 'Comment for the Admin', type: 'textarea', hint: 'Required when you reject, so the Admin knows what to fix.', placeholder: 'For example: page 7 uses a different stack definition than the course.' })}
  <div class="p-row end"><button class="pb bad" type="submit" value="reject" data-wait="Rejecting…">Reject</button>
    <button class="pb ok" type="submit" value="approve" data-wait="Approving…">Approve</button></div></form>`;

async function decide(form, decision, material, refresh) {
  if (decision === 'reject') {
    const answer = await materialService.rejectMaterial(material.materialId, readForm(form).comment);
    if (answer.errors) return showErrors(form, answer.errors);
    view.selected = null;
    return refresh(`${material.fileName} was rejected. The Admin has been notified with your comment.`);
  }
  await materialService.approveMaterial(material.materialId);
  view.selected = null;
  return refresh(`${material.fileName} is approved. The Admin has been notified.`);
}

export async function reviewPage(main, { refresh }) {
  const [curriculum, waiting, materials] = await Promise.all([courseService.getCurriculum(), materialService.listForReview(), materialService.listMaterial()]);
  const tree = buildTree(curriculum);
  const reviewed = materials.filter((material) => material.status !== 'pending' && material.reviewedBy).slice(0, 4);
  const current = waiting.find((material) => material.materialId === view.selected) || waiting[0];
  const page = el(`<div>${pageHeader('Review material', 'Open each file, then approve it or reject it with a comment for the Admin. Missions are generated from approved material only.')}
    <div class="psplit wide">${queueCard(tree, waiting, current, reviewed)}
      <section class="p-stack">${current ? previewCard(tree, current) + decisionCard() : `<div class="pc">${emptyState('All material has been reviewed. New uploads will appear here.')}</div>`}</section></div></div>`);
  main.replaceChildren(page);

  page.querySelectorAll('[data-open]').forEach((button) => { button.onclick = () => { view.selected = button.dataset.open; refresh(); }; });
  page.querySelector('[data-open-file]')?.addEventListener('click', () => openFile(page, current));
  page.querySelector('[data-form=decision]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    whileBusy(event.submitter, () => decide(event.target, event.submitter.value, current, refresh));
  });
}
