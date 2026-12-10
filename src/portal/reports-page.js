import { el, toast, esc } from '../ui/dom.js';
import * as St from '../state.js';
import { portalStore, savePortal } from './portal-store.js';
import { pageHeader } from './portal-ui.js';

/* Admin: reported and flagged items, and reports and blocks between player-learners (FR15.8, FR10.11, FR10.12). */

const seedItems = () => [
  { id: 'i1', q: 'After push(4), push(7), pop(), push(9) — what does peek() return?', concept: 'Peek', src: 'reported', detail: 'Reported by 4 player-learners: “Two answers look right”', status: 'open' },
  { id: 'i2', q: 'Order the steps of enqueue() in a circular queue.', concept: 'Circular queue', src: 'flagged', detail: 'Assessment Agent: 91% answer wrongly, even at high mastery', status: 'open' },
  { id: 'i3', q: 'My 1,000 maps are sorted by name… how many looks?', concept: 'Binary search', src: 'flagged', detail: 'Assessment Agent: answered in under 2 s by 60%', status: 'open' },
  ...St.state().reports.filter((r) => r.item).map((r, k) => ({ id: 'r' + k, q: r.item, concept: '—', src: 'reported', detail: 'Reported by you (demo player)', status: 'open' })),
];
const seedPlayers = () => [
  { who: 'Hessa', target: 'Nouf', why: 'Rude messages in a Versus room', status: 'open' },
  { who: 'Rahaf', target: 'Sara', why: 'Blocked after repeated challenges', status: 'open', block: true },
];

const closed = (status) => `<span class="st gray">${status}</span>`;
const itemRow = (it) => `<tr class="${it.status === 'open' ? '' : 'done'}"><td>${esc(it.q)}</td><td>${esc(it.concept)}</td>
  <td>${it.src === 'reported' ? '<span class="st bad">Reported</span>' : '<span class="st warn">Flagged</span>'}</td><td class="note">${esc(it.detail)}</td>
  <td>${it.status === 'open' ? `<div class="p-row"><button class="pb sec" data-keep="${it.id}">Keep</button><button class="pb bad" data-remove="${it.id}">Remove & regenerate</button></div>` : closed(it.status)}</td></tr>`;
const playerRow = (r, i) => `<tr class="${r.status === 'open' ? '' : 'done'}"><td>${esc(r.who)}</td><td>${esc(r.target)}</td>
  <td>${r.block ? '<span class="st gray">Block</span> ' : ''}${esc(r.why)}</td>
  <td>${r.status === 'open' ? `<div class="p-row"><button class="pb sec" data-dismiss="${i}">Dismiss</button><button class="pb bad" data-warn="${i}">Warn player</button></div>` : closed(r.status)}</td></tr>`;

export function reportsPage(main, { refresh }) {
  const P = portalStore();
  P.items ??= seedItems();
  P.players ??= seedPlayers();
  const page = el(`<div>${pageHeader('Reports & flags', 'Items that player-learners reported or the Assessment Agent flagged, and reports and blocks between player-learners.')}
    <div class="pc"><h2>Reported and flagged items</h2><div class="p-table"><table class="pt"><thead><tr><th>Item</th><th>Concept</th><th>Source</th><th>Signal</th><th><span class="sr-only">Action</span></th></tr></thead>
      <tbody>${P.items.map(itemRow).join('')}</tbody></table></div></div>
    <div class="pc"><h2>Player-learner reports and blocks</h2><div class="p-table"><table class="pt"><thead><tr><th>From</th><th>About</th><th>Reason</th><th><span class="sr-only">Action</span></th></tr></thead>
      <tbody>${P.players.map(playerRow).join('')}</tbody></table></div>
      <p class="note">Chat and voice are never stored, so reports include only the reason given.</p></div></div>`);
  main.replaceChildren(page);

  const close = (record, status) => { record.status = status; savePortal(); refresh(); };
  page.querySelectorAll('[data-keep]').forEach((b) => (b.onclick = () => close(P.items.find((x) => x.id === b.dataset.keep), 'kept')));
  page.querySelectorAll('[data-remove]').forEach((b) => (b.onclick = () => { toast('Item removed. A new variant will be generated and checked.'); close(P.items.find((x) => x.id === b.dataset.remove), 'removed · regenerating'); }));
  page.querySelectorAll('[data-dismiss]').forEach((b) => (b.onclick = () => close(P.players[+b.dataset.dismiss], 'dismissed')));
  page.querySelectorAll('[data-warn]').forEach((b) => (b.onclick = () => close(P.players[+b.dataset.warn], 'warning sent')));
}
