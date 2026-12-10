import * as mock from './mock/course-service.js';
import { api, USE_MOCK } from './api-client.js';

/* The curriculum (FR15.1): majors hold courses, courses hold chapters and
   chapters hold concepts (classes Major, Course, Chapter and Concept). The
   Admin edits it in the portal and the game world reads the same data. A
   chapter's id is only unique inside its course, so chapters are always
   named by courseId and chapterId together. Each function asks the backend,
   or the mock data with VITE_USE_MOCK=true. */

const NOTHING = { majors: [], courses: [], chapters: [], concepts: [] };

/** Everything at once: four lists, as the game and the portal tree need them. */
export async function getCurriculum() {
  if (USE_MOCK) return mock.getCurriculum();
  const answer = await api.get('/curriculum');
  return answer.errors ? NOTHING : answer;
}

export const listMajors = async () => (await getCurriculum()).majors;
export const listCourses = async () => (await getCurriculum()).courses;
export const listChapters = async (courseId) => (await getCurriculum()).chapters.filter((chapter) => chapter.courseId === courseId);
export const listConcepts = async (courseId) => (await getCurriculum()).concepts.filter((concept) => concept.courseId === courseId);

const chapterPath = (courseId, chapterId) => `/admin/courses/${courseId}/chapters/${chapterId}`;

export async function addMajor({ name }) {
  if (USE_MOCK) return mock.addMajor({ name });
  return api.post('/admin/majors', { name });
}

export async function editMajor(majorId, { name }) {
  if (USE_MOCK) return mock.editMajor(majorId, { name });
  return api.put(`/admin/majors/${majorId}`, { name });
}

export async function deleteMajor(majorId) {
  if (USE_MOCK) return mock.deleteMajor(majorId);
  return api.delete(`/admin/majors/${majorId}`);
}

export async function addCourse(majorId, { code, title }) {
  if (USE_MOCK) return mock.addCourse(majorId, { code, title });
  return api.post(`/admin/majors/${majorId}/courses`, { code, title });
}

export async function editCourse(courseId, { code, title }) {
  if (USE_MOCK) return mock.editCourse(courseId, { code, title });
  return api.put(`/admin/courses/${courseId}`, { code, title });
}

export async function deleteCourse(courseId) {
  if (USE_MOCK) return mock.deleteCourse(courseId);
  return api.delete(`/admin/courses/${courseId}`);
}

export async function addChapter(courseId, { title }) {
  if (USE_MOCK) return mock.addChapter(courseId, { title });
  return api.post(`/admin/courses/${courseId}/chapters`, { title });
}

export async function editChapter(courseId, chapterId, { title }) {
  if (USE_MOCK) return mock.editChapter(courseId, chapterId, { title });
  return api.put(chapterPath(courseId, chapterId), { title });
}

export async function deleteChapter(courseId, chapterId) {
  if (USE_MOCK) return mock.deleteChapter(courseId, chapterId);
  return api.delete(chapterPath(courseId, chapterId));
}

export async function addConcept(courseId, chapterId, { name }) {
  if (USE_MOCK) return mock.addConcept(courseId, chapterId, { name });
  return api.post(`${chapterPath(courseId, chapterId)}/concepts`, { name });
}

export async function editConcept(conceptId, { name }) {
  if (USE_MOCK) return mock.editConcept(conceptId, { name });
  return api.put(`/admin/concepts/${conceptId}`, { name });
}

export async function deleteConcept(conceptId) {
  if (USE_MOCK) return mock.deleteConcept(conceptId);
  return api.delete(`/admin/concepts/${conceptId}`);
}

/** The concept-map arrow: the prerequisite must be learned before the concept. */
export async function addPrerequisite(conceptId, prerequisiteId) {
  if (USE_MOCK) return mock.addPrerequisite(conceptId, prerequisiteId);
  return api.post(`/admin/concepts/${conceptId}/prerequisites`, { prerequisiteId });
}

/** The Admin checked the chapter's concept map, so its item bank can be generated. */
export async function confirmConceptMap(courseId, chapterId) {
  if (USE_MOCK) return mock.confirmConceptMap(courseId, chapterId);
  return api.post(`${chapterPath(courseId, chapterId)}/confirm-concept-map`);
}
