/**
 * Interview session persistence via the API. Sessions belong to the logged-in user
 * (the server reads the user from the auth token).
 */
import { api } from './api.js';

export async function getSessions() {
  return (await api('/sessions')).sessions;
}

export async function getSession(id) {
  try {
    return (await api(`/sessions/${encodeURIComponent(id)}`)).session;
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function saveSession(session) {
  return (await api(`/sessions/${encodeURIComponent(session.id)}`, { method: 'PUT', body: { session } })).session;
}

export async function deleteSession(id) {
  await api(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Completed sessions with a report, oldest first. */
export async function completedSessions() {
  return (await getSessions())
    .filter((s) => s.status === 'completed' && s.report)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}
