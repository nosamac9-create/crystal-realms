import * as mock from './mock/account-service.js';
import { api, USE_MOCK } from './api-client.js';

/* Staff accounts, made by an Admin (FR15.10). Staff cannot register
   themselves: the title screen only makes player-learner accounts. Each
   function asks the backend, or the mock data with VITE_USE_MOCK=true. */

/** Every Admin and Instructor account, each with whether it may be switched off. */
export async function listStaffAccounts() {
  if (USE_MOCK) return mock.listStaffAccounts();
  return api.list('/admin/accounts');
}

/** Admin.createAccount(role). Answers { user } or { errors }. */
export async function createAccount({ name, email, role, password }) {
  if (USE_MOCK) return mock.createAccount({ name, email, role, password });
  return api.post('/admin/accounts', { name, email, role, password });
}

/** Switch a staff account off or on again. A disabled account cannot log in. */
export async function setAccountActive(userId, active) {
  if (USE_MOCK) return mock.setAccountActive(userId, active);
  return api.put(`/admin/accounts/${userId}/active`, { active });
}

/** The account log, newest first. The Sprint 1 database has no table for it, so it is empty on the real server. */
export async function listAccountLog() {
  if (USE_MOCK) return mock.listAccountLog();
  return [];
}
