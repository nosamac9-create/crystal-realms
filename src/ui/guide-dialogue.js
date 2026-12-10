import { el, esc, ui } from './dom.js';
import { guidePlate, guideRealmKey } from './guide-plate.js';
import { GUIDES } from '../art/guides.js';
import { applyRealmTheme, realmByKey } from '../data/realms.js';
import { reducedMotion } from '../engine/quality.js';

/* The dialogue box the two guides talk in.
   It shows the guide's portrait and name plate, types the text out and
   moves on with Space or Enter. In a 3D scene the guide also walks in
   beside the player (the scene's summonGuide does that part).
   A page is { label, lines, code, diagram, choices }:
     lines    the sentences the guide says, shown one after another
     code     lines of code shown above the text
     diagram  SVG shown above the text
     choices  [{ label, note, pages }] buttons that lead to other pages */

const TYPE_EVERY_MS = 22;
const DOUBLE_PRESS_MS = 90;
let openDialogue = null;

// Types text into an element two letters at a time. Returns a function that finishes it at once.
function typeInto(target, text, onDone) {
  let shown = 0;
  const finish = () => { clearInterval(timer); target.textContent = text; onDone(); };
  const step = () => { shown += 2; if (shown >= text.length) finish(); else target.textContent = text.slice(0, shown); };
  const timer = reducedMotion() ? null : setInterval(step, TYPE_EVERY_MS);
  if (!timer) finish();
  return finish;
}

function boxHtml(guide, direction) {
  return `<div class="guide-talk" role="dialog" aria-modal="true" aria-label="${esc(guide.name)}, ${esc(guide.role)}">
    <div class="guide-row">
      <div class="guide-box panel">
        <div class="guide-head"><span class="guide-label"></span><span class="guide-pips" aria-hidden="true"></span>
          <button class="guide-close" data-close aria-label="Close">×</button></div>
        <div class="guide-body">
          <div class="guide-show"></div>
          <div class="guide-lines" aria-hidden="true" ${direction}></div>
        </div>
        <p class="guide-read" aria-live="polite" ${direction}></p>
        <div class="guide-choices"></div>
        <div class="guide-foot"><span class="guide-keys">Space or Enter: next · Esc: close</span>
          <button class="btn xs paper" data-back>Back</button><button class="btn gold" data-next>Next</button></div>
      </div>
    </div>
  </div>`;
}

const pipsHtml = (count, current) => (count > 1 ? Array.from({ length: count }, (_, i) => `<i class="${i === current ? 'on' : ''}"></i>`).join('') : '');
const codeHtml = (code) => (code ? `<pre class="code">${code.map(esc).join('\n')}</pre>` : '');

/**
 * Open the dialogue box for a guide.
 * @param {object} options
 * @param {'tutor'|'hint'} options.kind
 * @param {Array} options.pages  what the guide says (see the top of this file)
 * @param {object} [options.stage]  the 3D scene the player is in, if any
 * @param {boolean} [options.rtl]  true when the text is Arabic
 * @param {Function} [options.onClose]
 * @returns {{ close: Function }}
 */
export function openGuideDialogue({ kind, pages, stage, rtl = false, onClose }) {
  openDialogue?.close();
  const realmKey = guideRealmKey(stage);
  const root = el(boxHtml(GUIDES[kind], rtl ? 'dir="rtl" lang="ar"' : ''));
  const part = (selector) => root.querySelector(selector);
  const focusBefore = document.activeElement;
  let pageIndex = 0, lineIndex = 0, typing = false, finishTyping = null, lastPress = 0;

  const page = () => pages[pageIndex];
  const onLastLine = () => lineIndex >= page().lines.length - 1;
  const atTheEnd = () => pageIndex === pages.length - 1 && onLastLine();

  function refreshButtons() {
    const choosing = !!page().choices && onLastLine() && !typing;
    part('[data-next]').textContent = atTheEnd() ? 'Got it' : 'Next';
    part('[data-next]').hidden = choosing;
    part('[data-back]').hidden = pageIndex === 0;
    part('.guide-choices').hidden = !choosing;
    (choosing ? part('.guide-choices button') : part('[data-next]'))?.focus();
  }

  function typeLine() {
    const text = page().lines[lineIndex];
    const line = part('.guide-lines').appendChild(document.createElement('p'));
    part('.guide-read').textContent = text;
    typing = true;
    finishTyping = typeInto(line, text, () => { typing = false; refreshButtons(); });
    if (typing) refreshButtons();
  }

  function showChoices() {
    part('.guide-choices').innerHTML = '';
    for (const choice of page().choices || []) {
      const button = el(`<button class="guide-choice"><b>${esc(choice.label)}</b><span>${esc(choice.note || '')}</span></button>`);
      button.onclick = () => { pages = choice.pages; pageIndex = 0; showPage(); };
      part('.guide-choices').appendChild(button);
    }
  }

  function showPage() {
    lineIndex = 0;
    part('.guide-label').textContent = page().label || GUIDES[kind].name;
    part('.guide-pips').innerHTML = pipsHtml(pages.length, pageIndex);
    part('.guide-show').innerHTML = codeHtml(page().code) + (page().diagram || '');
    // code or a diagram sits beside the text, so the box stays low and the guide stays in view
    part('.guide-body').classList.toggle('with-show', !!(page().code || page().diagram));
    part('.guide-lines').innerHTML = '';
    showChoices();
    typeLine();
  }

  // Next: finish the typing, then the next line, then the next page, then close.
  function advance() {
    if (performance.now() - lastPress < DOUBLE_PRESS_MS) return;
    lastPress = performance.now();
    if (typing) return finishTyping();
    if (!onLastLine()) { lineIndex++; return typeLine(); }
    if (page().choices) return;
    if (pageIndex < pages.length - 1) { pageIndex++; return showPage(); }
    close();
  }

  function back() {
    if (pageIndex === 0) return;
    pageIndex--;
    showPage();
  }

  // Tab goes round the box's own buttons and never out to the game behind.
  function keepFocusInside(event) {
    const buttons = [...root.querySelectorAll('button')].filter((button) => !button.closest('[hidden]'));
    const first = buttons[0], last = buttons[buttons.length - 1];
    const leaving = document.activeElement === (event.shiftKey ? first : last) || !root.contains(document.activeElement);
    if (!leaving) return;
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }

  function onKey(event) {
    // the game and any window behind must not react to keys while a guide talks
    event.stopImmediatePropagation();
    if (event.key === 'Escape') return close();
    if (event.key === 'Tab') return keepFocusInside(event);
    if (event.key !== ' ' && event.key !== 'Enter') return;
    // on a focused button the browser presses it for us
    if (root.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON') return;
    event.preventDefault();
    if (!event.repeat) advance();
  }

  function close() {
    if (openDialogue !== dialogue) return;
    openDialogue = null;
    if (typing) finishTyping();
    removeEventListener('keydown', onKey, true);
    document.body.classList.remove('guide-talking');
    root.remove();
    dismissGuide?.();
    if (focusBefore?.isConnected) focusBefore.focus();
    onClose?.();
  }

  const dialogue = { close };
  openDialogue = dialogue;
  root.classList.add(kind);
  applyRealmTheme(realmByKey(realmKey), root);
  part('.guide-row').prepend(guidePlate(kind, realmKey));
  part('[data-next]').onclick = advance;
  part('[data-back]').onclick = back;
  part('[data-close]').onclick = close;
  part('.guide-lines').onclick = advance;
  addEventListener('keydown', onKey, true);
  document.body.classList.add('guide-talking');
  ui().appendChild(root);
  const dismissGuide = stage?.summonGuide?.(kind);
  showPage();
  return dialogue;
}
