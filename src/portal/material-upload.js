import { esc } from '../ui/dom.js';
import { allCourses, findNode, placeLines } from './portal-store.js';
import { formField, setOptions, showErrors, readForm, whileBusy, emptyState } from './portal-ui.js';

/* The upload form shared by the Admin's "Course material" page and the
   Instructor's "Add material" page, and the checks a chosen file must pass (FR15.2, FR15.7). */

const MAX_BYTES = 25 * 1024 * 1024;
export const USE_NAME = { course: 'Course material', shelf: 'Course shelf' };
const USES = [['course', 'Course material (missions are generated from it)'], ['shelf', 'Extra reading for the course shelf']];
export const PDF_ONLY = 'accept=".pdf,application/pdf"';

/** A table cell's text: the course on one line and the chapter under it. */
export function placeCell(record) {
  const [course, chapter] = placeLines(record);
  return `<span class="nowrap">${esc(course)}</span><span class="note">${esc(chapter)}</span>`;
}

/** Returns what is wrong with the file, or '' when it is a PDF that can be read. */
export async function pdfProblem(file) {
  if (!file?.name) return 'Choose a PDF file.';
  if (!/\.pdf$/i.test(file.name)) return 'This is not a PDF. Save the material as a PDF and upload it again.';
  if (file.size === 0) return 'This file is empty, so it cannot be read.';
  if (file.size > MAX_BYTES) return 'This file is larger than 25 MB. Upload a smaller PDF.';
  const firstBytes = await file.slice(0, 5).text().catch(() => '');
  return firstBytes === '%PDF-' ? '' : 'This file cannot be read as a PDF. It may be damaged. Export it again and upload the new copy.';
}

const courseOptions = () => allCourses().map((course) => [course.id, `${course.code} ${course.name}`]);
const chapterOptions = (courseId) => [['', 'Whole course'], ...findNode(courseId).children.map((chapter) => [chapter.id, chapter.name])];

export function uploadForm({ submitLabel }) {
  const courses = courseOptions();
  if (!courses.length) return emptyState('There are no courses yet. An Admin adds them on the Curriculum page.');
  return `<form class="p-form" data-form="upload" novalidate>
    ${formField({ id: 'upload-course', name: 'courseId', label: 'Course', options: courses })}
    ${formField({ id: 'upload-chapter', name: 'chapterId', label: 'Chapter', options: chapterOptions(courses[0][0]) })}
    ${formField({ id: 'upload-use', name: 'use', label: 'Use as', options: USES })}
    ${formField({ id: 'upload-file', name: 'file', label: 'PDF file', type: 'file', hint: 'PDF only, up to 25 MB.', attrs: PDF_ONLY })}
    <div class="p-row"><button class="pb" type="submit" data-wait="Checking the file…">${submitLabel}</button></div></form>`;
}

/** onUpload gets { file, courseId, chapterId, use } once the file has passed the checks. */
export function bindUploadForm(page, onUpload) {
  const form = page.querySelector('[data-form=upload]');
  if (!form) return;
  form.elements.courseId.addEventListener('change', () => setOptions(form.elements.chapterId, chapterOptions(form.elements.courseId.value)));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = readForm(form);
    whileBusy(event.submitter, async () => {
      const problem = await pdfProblem(values.file);
      if (problem) return showErrors(form, { file: problem });
      onUpload(values);
    });
  });
}
