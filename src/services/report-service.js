import { table, saveTables, newId, copyOf } from './mock/mock-database.js';
import { sessionUserId } from './mock/records.js';

/* Reports (class Report): a player-learner reports a mission item or another
   player, and the Admin resolves it. Not a Sprint 1 requirement; it is here
   so no screen reads the mock data itself. */

const reporterName = () => table('players').find((row) => row.userId === sessionUserId())?.displayName || 'A player-learner';

/** From the game. targetType is 'item' (target: the question) or 'player' (target: their name). */
export async function submitReport({ targetType, target, reason }) {
  const report = targetType === 'item'
    ? { reportId: newId('report'), targetType, target, concept: '—', source: 'reported', reason: `Reported by ${reporterName()}`, status: 'open' }
    : { reportId: newId('report'), targetType, reportedBy: reporterName(), target, reason, isBlock: false, status: 'open' };
  table('reports').push(report);
  saveTables();
  return { report: copyOf(report) };
}

export async function listReports() {
  return copyOf(table('reports'));
}

/** Admin.reviewReports(): close a report with what was done about it. */
export async function resolveReport(reportId, status) {
  const report = table('reports').find((row) => row.reportId === reportId);
  report.status = status;
  saveTables();
  return { report: copyOf(report) };
}
