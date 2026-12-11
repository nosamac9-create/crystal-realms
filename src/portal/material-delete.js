import { esc } from '../ui/dom.js';
import * as materialService from '../services/material-service.js';
import { confirmDialog, isolated } from './portal-ui.js';

/* Deleting one material file, from the file lists and from the preview panel. An Admin can
   delete any file and an Instructor only the files they uploaded; the server checks this too. */

const STATUS_WORD = { approved: 'approved', pending: 'waiting for review', rejected: 'rejected' };

export const canDelete = (material, user) => user.role === 'admin' || material.uploadedBy.userId === user.userId;

export const deleteButton = (material) => `<button class="pb bad" type="button" data-delete-material="${material.materialId}"
  aria-label="Delete ${esc(material.fileName)}">Delete</button>`;

/**
 * Asks first, then deletes. Answers the message to show above the page, or null when the person said no.
 * A corrected file takes the older rejected file it replaced with it.
 */
export async function askToDelete(material) {
  const replaced = material.previousComment ? ' The older rejected file it replaced is deleted too.' : '';
  const agreed = await confirmDialog({
    title: `Delete “${isolated(material.fileName)}” (${STATUS_WORD[material.status]})?`,
    text: `The PDF is removed from storage and from the course.${replaced} This can't be undone.`,
    confirmLabel: 'Delete file',
  });
  if (!agreed) return null;
  const answer = await materialService.deleteMaterial(material.materialId);
  return answer.errors ? answer.errors.materialId : `${isolated(material.fileName)} was deleted.`;
}

/** Every [data-delete-material="materialId"] button on the page asks, deletes, then calls onDone with the message. */
export function bindDeleteButtons(page, { materials, onDone }) {
  page.querySelectorAll('[data-delete-material]').forEach((button) => {
    const material = materials.find((file) => file.materialId === button.dataset.deleteMaterial);
    button.onclick = async () => {
      const message = await askToDelete(material);
      if (message) onDone(message);
    };
  });
}
