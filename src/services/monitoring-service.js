import { table, saveTables } from './mock/mock-database.js';

/* The Admin's monthly limit on AI spending (Admin.setAIUsageLimit). Not a
   Sprint 1 requirement; it is here so no screen reads the mock data itself. */

export async function getAIUsageLimit() {
  return table('settings').aiUsageLimit;
}

export async function setAIUsageLimit(limit) {
  if (!(limit >= 10)) return { errors: { limit: 'Enter at least $10.' } };
  table('settings').aiUsageLimit = limit;
  saveTables();
  return { limit };
}
