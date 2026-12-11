import { el, esc } from '../ui/dom.js';
import * as materialService from '../services/material-service.js';
import { placeLines } from './curriculum-tree.js';
import { statusChip, formatSize, formField, showErrors, readForm, whileBusy, isolated } from './portal-ui.js';
import { USE_NAME, PDF_ONLY } from './material-upload.js';
import { canDelete, askToDelete } from './material-delete.js';

/* The preview panel for one material file (FR15.4): the PDF itself, its details and a Download button.
   An Instructor approves or rejects a waiting file here (FR15.5, FR15.6). An Admin sees the
   Instructor's reason for a rejection and can answer it with a corrected file (FR15.2).
   Whoever may delete the file (material-delete.js) also gets a Delete button. */

const dateText = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Not known');

function factsHtml(tree, material) {
  const [course, chapter] = placeLines(tree, material);
  const facts = [['Course', course], ['Chapter', chapter], ['Use as', USE_NAME[material.use]],
    ['Uploaded by', material.uploadedBy.name], ['Uploaded on', dateText(material.uploadedAt)], ['Size', formatSize(material.sizeBytes)]];
  return `<dl class="p-facts">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
}

function reasonHtml(material) {
  if (material.status === 'rejected') return `<div class="p-reason"><p><b>Rejected by ${esc(material.reviewedBy?.name || 'an Instructor')}:</b> ${esc(material.comment)}</p></div>`;
  if (material.previousComment) return `<div class="p-reason info"><p><b>Corrected file.</b> The earlier one was rejected: ${esc(material.previousComment)}</p></div>`;
  return '';
}

const reviewButtons = () => `<div class="p-row" data-actions>
  <button class="pb bad" type="button" data-reject>Reject</button>
  <button class="pb ok" type="button" data-approve data-wait="Approving…">Approve</button></div>`;

const correctButton = () => `<div class="p-row" data-actions>
  <input type="file" hidden data-chooser ${PDF_ONLY} aria-label="Corrected PDF file">
  <button class="pb" type="button" data-correct data-wait="Uploading…">Upload corrected file</button></div>`;

const rejectForm = () => `<form class="p-form p-reject" data-form="reject" novalidate hidden>
  ${formField({ id: 'preview-comment', name: 'comment', label: 'Why are you rejecting this file?', type: 'textarea', hint: 'Required. The Admin sees this comment and uploads a corrected file.', placeholder: 'For example: page 7 uses a different stack definition than the course.' })}
  <div class="p-row end"><button class="pb sec" type="button" data-cancel-reject>Cancel</button>
    <button class="pb bad" type="submit" data-wait="Rejecting…">Reject file</button></div></form>`;

function panelHtml(tree, material, actions, deletable) {
  return `<dialog class="p-preview" aria-labelledby="preview-title">
    <header class="p-preview-head">
      <div class="p-preview-title"><h2 id="preview-title"><bdi>${esc(material.fileName)}</bdi></h2>${statusChip(material.status)}
        <button class="p-close" type="button" data-close aria-label="Close the preview">✕</button></div>
      ${factsHtml(tree, material)}${reasonHtml(material)}</header>
    <div class="p-pdf" data-pdf><p class="p-empty">Loading the PDF…</p></div>
    <footer class="p-preview-foot">
      <div class="p-row"><button class="pb sec" type="button" data-download disabled>Download</button>
        ${deletable ? '<button class="pb bad" type="button" data-delete-file data-wait="Deleting…">Delete</button>' : ''}<span class="p-err" role="alert" data-panel-error></span></div>
      ${actions === 'review' ? reviewButtons() + rejectForm() : ''}${actions === 'correct' ? correctButton() : ''}</footer></dialog>`;
}

// The PDF is shown by the browser's own viewer. A browser without one (most phones) shows the fallback text.
async function showPdf(panel, material) {
  const area = panel.querySelector('[data-pdf]');
  const { fileUrl, errors } = await materialService.openMaterial(material.materialId);
  if (!fileUrl) {
    area.innerHTML = `<p class="p-empty">${errors ? 'The PDF could not be loaded. Close the panel and try again.' : 'There is no PDF to show for this sample file.'}</p>`;
    return;
  }
  // #navpanes=0 hides the page thumbnails, so the page itself gets the room
  area.innerHTML = `<object data="${esc(fileUrl)}#navpanes=0" type="application/pdf" aria-label="${esc(material.fileName)}">
    <p class="p-empty">This browser cannot show the PDF here. Use Download to open it.</p></object>`;
  panel.querySelector('[data-download]').disabled = false;
}

// A fresh link each time, because the links stop working after a few minutes.
async function download(panel, material) {
  const { downloadUrl } = await materialService.openMaterial(material.materialId);
  if (!downloadUrl) { panel.querySelector('[data-panel-error]').textContent = 'The file could not be downloaded. Try again.'; return; }
  const link = el(`<a href="${esc(downloadUrl)}" download="${esc(material.fileName)}" hidden></a>`);
  panel.append(link);
  link.click();
  link.remove();
}

function bindReview(panel, material, finish) {
  const form = panel.querySelector('[data-form=reject]');
  const actions = panel.querySelector('[data-actions]');
  const showRejectForm = (open) => { form.hidden = !open; actions.hidden = open; if (open) form.elements.comment.focus(); };
  panel.querySelector('[data-reject]').onclick = () => showRejectForm(true);
  panel.querySelector('[data-cancel-reject]').onclick = () => { showErrors(form, {}); showRejectForm(false); };
  panel.querySelector('[data-approve]').onclick = (event) => whileBusy(event.currentTarget, async () => {
    await materialService.approveMaterial(material.materialId);
    finish(`${isolated(material.fileName)} is approved. The Admin has been notified.`);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    whileBusy(event.submitter, async () => {
      const answer = await materialService.rejectMaterial(material.materialId, readForm(form).comment);
      if (answer.errors) return showErrors(form, answer.errors);
      finish(`${isolated(material.fileName)} was rejected. The Admin has been notified with your comment.`);
    });
  });
}

function bindCorrection(panel, material, finish) {
  const chooser = panel.querySelector('[data-chooser]');
  const button = panel.querySelector('[data-correct]');
  button.onclick = () => { chooser.value = ''; chooser.click(); };
  chooser.onchange = () => whileBusy(button, async () => {
    const file = chooser.files[0];
    const answer = await materialService.uploadCorrectedFile(material.materialId, file);
    if (answer.errors) { panel.querySelector('[data-panel-error]').textContent = answer.errors.file; return; }
    finish(`${isolated(file.name)} was sent to the Instructors for review.`);
  });
}

/**
 * Opens the panel over the portal for the logged-in staff user. After a decision, a corrected
 * upload or a delete the panel closes and onDone gets the message to show above the page.
 */
export function openMaterialPreview({ tree, material, user, onDone }) {
  let actions = '';
  if (user.role === 'instructor' && material.status === 'pending') actions = 'review';
  if (user.role === 'admin' && material.status === 'rejected') actions = 'correct';
  const deletable = canDelete(material, user);
  const panel = el(panelHtml(tree, material, actions, deletable));
  document.querySelector('.portal').appendChild(panel);
  panel.addEventListener('close', () => panel.remove());
  // a click on the dark backdrop closes it too; Esc is built into <dialog>
  panel.addEventListener('click', (event) => { if (event.target === panel) panel.close(); });
  panel.querySelector('[data-close]').onclick = () => panel.close();
  panel.querySelector('[data-download]').onclick = () => download(panel, material);

  const finish = (message) => { panel.close(); onDone(message); };
  if (actions === 'review') bindReview(panel, material, finish);
  if (actions === 'correct') bindCorrection(panel, material, finish);
  if (deletable) {
    panel.querySelector('[data-delete-file]').onclick = async () => {
      const message = await askToDelete(material);
      if (message) finish(message);
    };
  }
  panel.showModal();
  showPdf(panel, material);
}

/** Every [data-preview="materialId"] button on the page opens that file in the panel. */
export function bindPreviewButtons(page, { tree, materials, user, onDone }) {
  page.querySelectorAll('[data-preview]').forEach((button) => {
    const material = materials.find((file) => file.materialId === button.dataset.preview);
    button.onclick = () => openMaterialPreview({ tree, material, user, onDone });
  });
}
