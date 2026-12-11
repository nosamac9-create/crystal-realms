import { table, saveTables, newId, copyOf } from './mock-database.js';
import { sessionUserId } from './records.js';

/* The mock version of material-service.js, used with VITE_USE_MOCK=true: the
   same functions and answers, with the files kept in the browser. */

const MAX_BYTES = 50 * 1024 * 1024;

// PDFs chosen in this visit, so "Open the PDF" works. The sample files have no PDF behind them.
const filesInThisVisit = new Map();

const materialRow = (materialId) => table('materials').find((row) => row.materialId === materialId);
const signedInStaff = () => {
  const { userId, name } = table('users').find((user) => user.userId === sessionUserId());
  return { userId, name };
};
const materialRecord = (row) => ({ ...copyOf(row), fileUrl: filesInThisVisit.get(row.materialId) || null });

/** What is wrong with the file, or '' when it is a PDF that can be read. */
async function readProblem(file) {
  if (!file?.name) return 'Choose a PDF file.';
  if (!/\.pdf$/i.test(file.name)) return 'This is not a PDF. Save the material as a PDF and upload it again.';
  if (file.size === 0) return 'This file is empty, so it cannot be read.';
  if (file.size > MAX_BYTES) return 'This file is larger than 50 MB. Upload a smaller PDF.';
  const firstBytes = await file.slice(0, 5).text().catch(() => '');
  return firstBytes === '%PDF-' ? '' : 'This file cannot be read as a PDF. It may be damaged. Export it again and upload the new copy.';
}

function keepFile(materialId, file) {
  filesInThisVisit.set(materialId, URL.createObjectURL(file));
}

// the isolate marks keep an Arabic name in order inside the English sentence
const isolated = (text) => `⁨${text}⁩`;

function notifyAdmins(row, verb) {
  table('notices').unshift({ noticeId: newId('notice'), materialId: row.materialId, text: `${isolated(row.reviewedBy.name)} ${verb} ${isolated(row.fileName)}.`, read: false });
}

/** Every file, newest first. */
export async function listMaterial() {
  return table('materials').map(materialRecord);
}

/** FR15.4: the files waiting for an Instructor. */
export async function listForReview() {
  return table('materials').filter((row) => row.status === 'pending').map(materialRecord);
}

/** FR15.4: the address that opens the PDF, or null for a sample file. */
export async function openMaterial(materialId) {
  const fileUrl = filesInThisVisit.get(materialId) || null;
  return { fileUrl, downloadUrl: fileUrl };
}

async function saveNewFile({ file, courseId, chapterId, use }, status) {
  const problem = await readProblem(file);
  if (problem) return { errors: { file: problem } };
  const staff = signedInStaff();
  const row = {
    materialId: newId('material'), fileName: file.name, sizeBytes: file.size, courseId, chapterId: chapterId || null, use: use || 'course',
    status, comment: null, previousComment: null, uploadedBy: staff, reviewedBy: status === 'approved' ? staff : null, uploadedAt: new Date().toISOString(),
  };
  table('materials').unshift(row);
  keepFile(row.materialId, file);
  saveTables();
  return { material: materialRecord(row) };
}

/** FR15.2: the Admin's file waits for review. Answers { material } or { errors: { file } }. */
export async function uploadMaterial(upload) {
  return saveNewFile(upload, 'pending');
}

/** FR15.7: the Instructor's own file needs no review, so it is saved as approved. */
export async function addMaterial(upload) {
  return saveNewFile(upload, 'approved');
}

/** FR15.2: the Admin answers a rejection with a corrected file, which waits for review again. */
export async function uploadCorrectedFile(materialId, file) {
  const problem = await readProblem(file);
  if (problem) return { errors: { file: problem } };
  const row = materialRow(materialId);
  Object.assign(row, { fileName: file.name, sizeBytes: file.size, status: 'pending', previousComment: row.comment, comment: null, reviewedBy: null, uploadedAt: new Date().toISOString() });
  keepFile(materialId, file);
  saveTables();
  return { material: materialRecord(row) };
}

/** FR15.5 */
export async function approveMaterial(materialId) {
  const row = materialRow(materialId);
  Object.assign(row, { status: 'approved', reviewedBy: signedInStaff() });
  notifyAdmins(row, 'approved');
  saveTables();
  return { material: materialRecord(row) };
}

/** FR15.6: a rejection needs a comment, so the Admin knows what to fix. */
export async function rejectMaterial(materialId, comment) {
  if (!comment?.trim()) return { errors: { comment: 'Write a comment before you reject, so the Admin knows what to fix.' } };
  const row = materialRow(materialId);
  Object.assign(row, { status: 'rejected', reviewedBy: signedInStaff(), comment: comment.trim() });
  notifyAdmins(row, 'rejected');
  saveTables();
  return { material: materialRecord(row) };
}

/** Deletes the file and its notices. An Instructor may delete only their own files. */
export async function deleteMaterial(materialId) {
  const row = materialRow(materialId);
  if (!row) return { errors: { materialId: 'This file does not exist any more.' } };
  const user = table('users').find((each) => each.userId === sessionUserId());
  if (user.role === 'instructor' && row.uploadedBy.userId !== user.userId) return { errors: { materialId: 'You can delete only files you uploaded yourself.' } };
  table('materials').splice(table('materials').indexOf(row), 1);
  table('notices').splice(0, Infinity, ...table('notices').filter((notice) => notice.materialId !== materialId));
  filesInThisVisit.delete(materialId);
  saveTables();
  return { deleted: true };
}

/** The Instructors' decisions the Admins have not read yet. */
export async function listUnreadNotices() {
  return copyOf(table('notices').filter((notice) => !notice.read));
}

export async function markNoticesRead() {
  table('notices').forEach((notice) => { notice.read = true; });
  saveTables();
  return { read: true };
}
