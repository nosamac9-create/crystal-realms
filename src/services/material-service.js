import * as mock from './mock/material-service.js';
import { api, USE_MOCK } from './api-client.js';

/* Course material (class CourseMaterial): the Admin uploads PDFs (FR15.2),
   the Instructor reviews them (FR15.4) and approves (FR15.5) or rejects them
   with a comment (FR15.6), and adds their own (FR15.7). An Admin can delete
   any file and an Instructor only their own. Every decision sends
   the Admins a notice. Status is 'pending', 'approved' or 'rejected'. The
   server checks each file and keeps it in storage. Each function asks the
   backend, or the mock data with VITE_USE_MOCK=true. */

/** Every file, newest first. */
export async function listMaterial() {
  if (USE_MOCK) return mock.listMaterial();
  return api.list('/materials');
}

/** FR15.4: the files waiting for an Instructor. */
export async function listForReview() {
  if (USE_MOCK) return mock.listForReview();
  return api.list('/instructor/materials/pending');
}

/**
 * FR15.4: two links that work for a few minutes: fileUrl shows the PDF and downloadUrl saves it
 * under its original name. Both are null when there is no file to show.
 */
export async function openMaterial(materialId) {
  if (USE_MOCK) return mock.openMaterial(materialId);
  return api.get(`/materials/${materialId}/link`);
}

/** FR15.2: the Admin's file waits for review. Answers { material } or { errors: { file } }. */
export async function uploadMaterial({ file, courseId, chapterId, use }) {
  if (USE_MOCK) return mock.uploadMaterial({ file, courseId, chapterId, use });
  return api.upload('/admin/materials', { file, courseId, chapterId, use });
}

/** FR15.7: the Instructor's own file needs no review, so it is saved as approved. */
export async function addMaterial({ file, courseId, chapterId, use }) {
  if (USE_MOCK) return mock.addMaterial({ file, courseId, chapterId, use });
  return api.upload('/instructor/materials', { file, courseId, chapterId, use });
}

/** FR15.2: the Admin answers a rejection with a corrected file, which waits for review again. */
export async function uploadCorrectedFile(materialId, file) {
  if (USE_MOCK) return mock.uploadCorrectedFile(materialId, file);
  return api.upload(`/admin/materials/${materialId}/corrected`, { file });
}

/** FR15.5 */
export async function approveMaterial(materialId) {
  if (USE_MOCK) return mock.approveMaterial(materialId);
  return api.post(`/instructor/materials/${materialId}/approve`);
}

/** FR15.6: a rejection needs a comment, so the Admin knows what to fix. */
export async function rejectMaterial(materialId, comment) {
  if (USE_MOCK) return mock.rejectMaterial(materialId, comment);
  return api.post(`/instructor/materials/${materialId}/reject`, { comment });
}

/** Deletes the file from storage and the database. An Instructor may delete only their own files. */
export async function deleteMaterial(materialId) {
  if (USE_MOCK) return mock.deleteMaterial(materialId);
  return api.delete(`/materials/${materialId}`);
}

/** The Instructors' decisions the Admin has not read yet. */
export async function listUnreadNotices() {
  if (USE_MOCK) return mock.listUnreadNotices();
  return api.list('/admin/notifications');
}

export async function markNoticesRead() {
  if (USE_MOCK) return mock.markNoticesRead();
  return api.post('/admin/notifications/read');
}
