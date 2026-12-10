import { helpFor, helpFamily } from '../data/content.js';
import { diagramFor } from './guide-diagrams.js';

/* Turns the written hints and explanations into pages for the guide
   dialogue. The teaching text all comes from content.js; this file only
   decides how it is split up. A page is { label, lines, code, diagram }. */

export const HINT_NAMES = ['Small hint', 'Guiding question', 'One solved step'];

const CODE_INTRO = {
  en: 'Here is the code from your mission. Read it with me, one line at a time.',
  ar: 'هذا هو الـ code من مهمتك. اقرأه معي سطرًا سطرًا.',
};
const WORKED_INTRO = {
  en: "Three misses in a row. Let's walk through a worked example together.",
  ar: 'لنحلّ مثالًا كاملًا معًا.',
};
const EASIER_NEXT = 'Your next mission will be a little easier.';

/** "One. Two? Three!" becomes ['One.', 'Two?', 'Three!']. */
export function sentences(text) {
  return text.split(/(?<=[.!?؟])\s+/).filter(Boolean);
}

// A hint is one to three short lines; anything longer joins the last line.
function shortLines(text) {
  const all = sentences(text);
  return all.length <= 3 ? all : [all[0], all[1], all.slice(2).join(' ')];
}

/** One page for hint level 1, 2 or 3 of a concept. */
export function hintPages(concept, level, language) {
  const hint = helpFor(concept).hints[level - 1];
  return [{ label: `${HINT_NAMES[level - 1]} · hint ${level} of 3`, lines: shortLines(hint[language]) }];
}

/**
 * The full explanation, one step per page.
 * @param {string} concept
 * @param {'en'|'ar'} language
 * @param {string[]} [code]  the code the mission is asking about, shown on a first page
 */
export function explanationPages(concept, language, code) {
  const text = helpFor(concept).full[language].replace(/^(Full explanation|الشرح الكامل):\s*/, '');
  const steps = sentences(text);
  steps[0] = steps[0][0].toUpperCase() + steps[0].slice(1);
  const pages = steps.map((step, i) => ({ label: `Full explanation · step ${i + 1} of ${steps.length}`, lines: [step] }));
  pages[0].diagram = diagramFor(helpFamily(concept));
  if (code) pages.unshift({ label: 'Full explanation · your code', lines: [CODE_INTRO[language]], code });
  return pages;
}

/** The worked example the Tutor gives after three misses in a row. */
export function workedExamplePages(concept, language) {
  const example = helpFor(concept).explain.notApplied[language];
  return [
    { label: 'Worked example', lines: [WORKED_INTRO[language]] },
    { label: 'Worked example', lines: shortLines(example) },
    { label: 'Worked example', lines: [EASIER_NEXT] },
  ];
}
