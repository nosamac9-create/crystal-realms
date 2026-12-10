import * as courseService from '../services/course-service.js';
import { REALMS } from './realms.js';

/* The game's copy of the curriculum. It is read through courseService after
   each log-in, so what the Admin changes in the portal shows up in the world.
   The game keeps its own short field names (id, name, home, majors, pre).
   Left out until they can be played: a major without a realm (its 3D art),
   a chapter without concepts and a course without chapters. */

export const MAJORS = [];
export const COURSES = [];
export const CHAPTERS = {};

export const majorById = (id) => MAJORS.find((major) => major.id === id);
export const courseById = (id) => COURSES.find((course) => course.id === id);
export const coursesOf = (majorId) => COURSES.filter((course) => course.home === majorId);

export function conceptById(conceptId) {
  for (const chapters of Object.values(CHAPTERS)) for (const chapter of chapters) for (const concept of chapter.concepts) if (concept.id === conceptId) return concept;
  return null;
}
export function courseOfConcept(conceptId) {
  return Object.keys(CHAPTERS).find((courseId) => CHAPTERS[courseId].some((chapter) => chapter.concepts.some((concept) => concept.id === conceptId))) || null;
}

function gameMajor({ majorId, name }) {
  const realm = REALMS.find((each) => each.id === majorId);
  return { id: majorId, name, biome: realm.biome, color: realm.palette.primary, realm: realm.name, realmAr: realm.nameAr, realmKey: realm.key, motto: realm.motto };
}

function gameChapters(courseId, chapters, concepts) {
  return chapters.filter((chapter) => chapter.courseId === courseId).map((chapter) => ({
    id: chapter.chapterId, name: chapter.title,
    concepts: concepts.filter((concept) => concept.courseId === courseId && concept.chapterId === chapter.chapterId)
      .map((concept) => ({ id: concept.conceptId, name: concept.name, pre: concept.prerequisites })),
  })).filter((chapter) => chapter.concepts.length);
}

const replaceItems = (list, items) => list.splice(0, list.length, ...items);

/** Reads the curriculum through courseService and fills the lists above in place. */
export async function loadCurriculum() {
  const { majors, courses, chapters, concepts } = await courseService.getCurriculum();
  replaceItems(MAJORS, majors.filter((major) => REALMS.some((realm) => realm.id === major.majorId)).map(gameMajor));
  for (const courseId of Object.keys(CHAPTERS)) delete CHAPTERS[courseId];
  const playable = [];
  for (const course of courses) {
    const courseChapters = gameChapters(course.courseId, chapters, concepts);
    if (!courseChapters.length || !majorById(course.majorId)) continue;
    CHAPTERS[course.courseId] = courseChapters;
    playable.push({ id: course.courseId, code: course.code, name: course.title, home: course.majorId, majors: course.openToMajors, shared: course.openToMajors.length > 1 });
  }
  replaceItems(COURSES, playable);
}
