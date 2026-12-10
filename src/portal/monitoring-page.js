import { el } from '../ui/dom.js';
import * as monitoringService from '../services/monitoring-service.js';
import { pageHeader, formField, showErrors, readForm } from './portal-ui.js';

/* Admin: system health, AI usage and the monthly cost limit (FR15.9, FR5.8, NFR14). Sample numbers. */

// name, status, median response, spend this month in USD
const AGENTS = [['Learner Analysis Agent', 'ok', '1.2 s', 18.4], ['Assessment Agent', 'ok', '0.4 s', 6.1], ['Adaptation Agent', 'ok', '0.9 s', 4.3], ['Tutoring Agent', 'warn', '3.8 s', 31.7], ['Mission Generation Agent', 'ok', '11 s', 22.9], ['Game Management Agent', 'ok', '0.3 s', 3.2]];
const METRICS = [['99.8%', 'Availability this month (target 99%)'], ['412', 'Player-learners online'], ['27', 'Live rooms open (limit 50)'], ['0.6 s', 'Median action response (target 1 s)']];

const agentRow = ([name, status, response, spend]) => `<tr><td><b>${name}</b></td>
  <td>${status === 'ok' ? '<span class="st ok">Healthy</span>' : '<span class="st warn">Slow: using stored hints when late</span>'}</td><td>${response}</td><td>$${spend.toFixed(1)}</td></tr>`;

function costCard(spent, limit) {
  return `<form class="pc p-form" data-form="limit" novalidate><h2>LLM cost limit</h2>
    <div class="pbar ${spent / limit > 0.75 ? 'warn' : ''}"><i style="width:${Math.min(100, (spent / limit) * 100)}%"></i></div>
    <p><b>$${spent.toFixed(1)}</b> of $${limit} this month</p>
    ${formField({ id: 'cost-limit', name: 'limit', label: 'Monthly limit (USD)', type: 'number', value: limit, hint: 'Generation pauses and is logged when the limit is reached.', attrs: 'min="10"' })}
    <div class="p-row"><button class="pb sec" type="submit">Save limit</button></div></form>`;
}

export async function monitoringPage(main, { refresh }) {
  const limit = await monitoringService.getAIUsageLimit();
  const spent = AGENTS.reduce((sum, agent) => sum + agent[3], 0);
  const page = el(`<div>${pageHeader('Monitoring', 'System health, AI usage and cost limits. Refreshed every minute.')}
    <div class="pg4">${METRICS.map(([value, text]) => `<div class="pc metric"><b>${value}</b><span>${text}</span></div>`).join('')}</div>
    <div class="pg-wide">
      <div class="pc"><h2>AI agents</h2><div class="p-table"><table class="pt"><thead><tr><th>Agent</th><th>Status</th><th>Median response</th><th>Spend this month</th></tr></thead><tbody>${AGENTS.map(agentRow).join('')}</tbody></table></div></div>
      <div class="p-stack">${costCard(spent, limit)}
        <div class="pc"><h2>Adaptive policy</h2><p><span class="st warn">Rule-based fallback in use</span></p>
          <p class="note">Knowledge tracing model AUC on held-out data: 0.71. It replaces the fallback once it reaches 0.75.</p></div></div>
    </div></div>`);
  main.replaceChildren(page);

  page.querySelector('[data-form=limit]').addEventListener('submit', async (event) => {
    event.preventDefault();
    const answer = await monitoringService.setAIUsageLimit(+readForm(event.target).limit);
    if (answer.errors) return showErrors(event.target, answer.errors);
    refresh('Cost limit saved.');
  });
}
