/* Small diagrams the Tutor Guide can show inside the dialogue box.
   They are plain SVG written by hand here; guides.css colours them from
   the realm theme. */

const note = (x, y, text, anchor = 'middle') => `<text class="note" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
const cell = (x, y, text) => `<rect class="cell" x="${x}" y="${y}" width="56" height="30"/><text x="${x + 28}" y="${y + 21}" text-anchor="middle">${text}</text>`;
const frame = (label, inner) => `<svg class="guide-diagram" viewBox="0 0 300 124" role="img" aria-label="${label}">${inner}</svg>`;

const stack = () => frame('A stack: push and pop both happen at the top',
  cell(122, 12, 'C') + cell(122, 46, 'B') + cell(122, 80, 'A')
  + note(112, 32, 'push ↓ pop ↑', 'end') + note(188, 32, '← top', 'start'));

const queue = () => frame('A queue: items join at the rear and leave from the front',
  cell(64, 46, '1') + cell(122, 46, '2') + cell(180, 46, '3')
  + note(92, 34, '← dequeue') + note(92, 98, 'front') + note(208, 34, '← enqueue') + note(208, 98, 'rear'));

const complexity = () => frame('How the work grows with n for O(1), O(log n), O(n) and O(n squared)',
  '<path class="axis" d="M40 8V110H286"/>' + note(292, 114, 'n')
  + '<path class="curve" d="M40 98H270"/>' + note(270, 92, 'O(1)', 'end')
  + '<path class="curve" d="M40 110C70 72 150 64 270 58"/>' + note(270, 52, 'O(log n)', 'end')
  + '<path class="curve" d="M40 110L196 14"/>' + note(202, 22, 'O(n)', 'start')
  + '<path class="curve" d="M40 110Q96 104 118 14"/>' + note(112, 22, 'O(n²)', 'end'));

const DIAGRAMS = { stack, queue, complexity };

/** The diagram for a topic ('stack', 'queue' or 'complexity'), or '' when there is none. */
export const diagramFor = (topic) => (DIAGRAMS[topic] ? DIAGRAMS[topic]() : '');
