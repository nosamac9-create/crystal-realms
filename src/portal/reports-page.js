import { el, toast, esc } from '../ui/dom.js';
import * as reportService from '../services/report-service.js';
import { pageHeader } from './portal-ui.js';

/* Admin: reported and flagged items, and reports and blocks between player-learners (FR15.8, FR10.11, FR10.12). */

const closed = (status) => `<span class="st gray">${status}</span>`;

const itemRow = (report) => `<tr class="${report.status === 'open' ? '' : 'done'}"><td>${esc(report.target)}</td><td>${esc(report.concept)}</td>
  <td>${report.source === 'reported' ? '<span class="st bad">Reported</span>' : '<span class="st warn">Flagged</span>'}</td><td class="note">${esc(report.reason)}</td>
  <td>${report.status === 'open' ? `<div class="p-row"><button class="pb sec" data-keep="${report.reportId}">Keep</button><button class="pb bad" data-remove="${report.reportId}">Remove & regenerate</button></div>` : closed(report.status)}</td></tr>`;

const playerRow = (report) => `<tr class="${report.status === 'open' ? '' : 'done'}"><td>${esc(report.reportedBy)}</td><td>${esc(report.target)}</td>
  <td>${report.isBlock ? '<span class="st gray">Block</span> ' : ''}${esc(report.reason)}</td>
  <td>${report.status === 'open' ? `<div class="p-row"><button class="pb sec" data-dismiss="${report.reportId}">Dismiss</button><button class="pb bad" data-warn="${report.reportId}">Warn player</button></div>` : closed(report.status)}</td></tr>`;

// each button closes its report with this status
const ACTIONS = { keep: 'kept', remove: 'removed · regenerating', dismiss: 'dismissed', warn: 'warning sent' };

export async function reportsPage(main, { refresh }) {
  const reports = await reportService.listReports();
  const items = reports.filter((report) => report.targetType === 'item'), players = reports.filter((report) => report.targetType === 'player');
  const page = el(`<div>${pageHeader('Reports & flags', 'Items that player-learners reported or the Assessment Agent flagged, and reports and blocks between player-learners.')}
    <div class="pc"><h2>Reported and flagged items</h2><div class="p-table"><table class="pt"><thead><tr><th>Item</th><th>Concept</th><th>Source</th><th>Signal</th><th><span class="sr-only">Action</span></th></tr></thead>
      <tbody>${items.map(itemRow).join('')}</tbody></table></div></div>
    <div class="pc"><h2>Player-learner reports and blocks</h2><div class="p-table"><table class="pt"><thead><tr><th>From</th><th>About</th><th>Reason</th><th><span class="sr-only">Action</span></th></tr></thead>
      <tbody>${players.map(playerRow).join('')}</tbody></table></div>
      <p class="note">Chat and voice are never stored, so reports include only the reason given.</p></div></div>`);
  main.replaceChildren(page);

  for (const [action, status] of Object.entries(ACTIONS)) {
    page.querySelectorAll(`[data-${action}]`).forEach((button) => {
      button.onclick = async () => {
        if (action === 'remove') toast('Item removed. A new variant will be generated and checked.');
        await reportService.resolveReport(button.dataset[action], status);
        refresh();
      };
    });
  }
}
