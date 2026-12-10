import { esc } from '../ui/dom.js';
import { allCourses, findCourse, placeLines } from './curriculum-tree.js';
import { formField, setOptions, showErrors, readForm, whileBusy, emptyState } from './portal-ui.js';

/* The upload form shared by the Admin's "Course material" page and the
   Instructor's "Add material" page (FR15.2, FR15.7). materialService checks the file. */

export const USE_NAME = { course: 'Course material', shelf: 'Course shelf' };
const USES = [['course', 'Course material (missions are generated from it)'], ['shelf', 'Extra reading for the course shelf']];
export const PDF_ONLY = 'accept=".pdf,application/pdf"';

/** A table cell's text: the course on one line and the chapter under it. */
export function placeCell(tree, record) {
  const [course, chapter] = placeLines(tree, record);
  return `<span class="nowrap">${esc(course)}</span><span class="note">${esc(chapter)}</span>`;
}

const courseOptions = (tree) => allCourses(tree).map((course) => [course.courseId, `${course.code} ${course.title}`]);
const chapterOptions = (tree, courseId) => [['', 'Whole course'], ...findCourse(tree, courseId).children.map((chapter) => [chapter.chapterId, chapter.title])];

export function uploadForm(tree, { submitLabel }) {
  const courses = courseOptions(tree);
  if (!courses.length) return emptyState('There are no courses yet. An Admin adds them on the Curriculum page.');
  return `<form class="p-form" data-form="upload" novalidate>
    ${formField({ id: 'upload-course', name: 'courseId', label: 'Course', options: courses })}
    ${formField({ id: 'upload-chapter', name: 'chapterId', label: 'Chapter', options: chapterOptions(tree, courses[0][0]) })}
    ${formField({ id: 'upload-use', name: 'use', label: 'Use as', options: USES })}
    ${formField({ id: 'upload-file', name: 'file', label: 'PDF file', type: 'file', hint: 'PDF only, up to 50 MB.', attrs: PDF_ONLY })}
    <div class="p-row"><button class="pb" type="submit" data-wait="Checking the file…">${submitLabel}</button></div></form>`;
}

/**
 * upload is the materialService function to call with { file, courseId, chapterId, use }.
 * afterUpload gets the saved material when the service accepted the file.
 */
export function bindUploadForm(page, tree, upload, afterUpload) {
  const form = page.querySelector('[data-form=upload]');
  if (!form) return;
  form.elements.courseId.addEventListener('change', () => setOptions(form.elements.chapterId, chapterOptions(tree, form.elements.courseId.value)));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    whileBusy(event.submitter, async () => {
      const answer = await upload(readForm(form));
      if (answer.errors) return showErrors(form, answer.errors);
      await afterUpload(answer.material);
    });
  });
}
