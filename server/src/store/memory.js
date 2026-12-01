/** In-memory store with the same interface as ./supabase.js. Used by the automated tests (STORE=memory). */
const profiles = new Map();
const sessionRows = new Map();
const clone = (x) => (x == null ? x : structuredClone(x));

const PROFILE_COLS = {
  name: 'name', university: 'university', headline: 'headline', bio: 'bio',
  targetRole: 'target_role', interests: 'interests', skills: 'skills',
};

export const users = {
  async byId(id) {
    return clone(profiles.get(id) ?? null);
  },
  async ensure({ id, email, name = '', university = '' }) {
    if (!profiles.has(id)) {
      const now = new Date().toISOString();
      profiles.set(id, {
        id, email, name: name || email.split('@')[0], university, headline: '', bio: '',
        target_role: 'software-engineer', interests: [], skills: [], cv_meta: null, cv_text: null,
        created_at: now, updated_at: now,
      });
    }
    return users.byId(id);
  },
  async update(id, patch) {
    const row = profiles.get(id);
    for (const [k, col] of Object.entries(PROFILE_COLS)) if (patch[k] !== undefined) row[col] = clone(patch[k]);
    if ('cv' in patch && patch.cv === null) Object.assign(row, { cv_meta: null, cv_text: null });
    return users.byId(id);
  },
  async setCv(id, meta, text) {
    Object.assign(profiles.get(id), { cv_meta: clone(meta), cv_text: text });
    return users.byId(id);
  },
};

export const sessions = {
  async list(userId) {
    return [...sessionRows.values()].filter((r) => r.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)).map((r) => clone(r.data));
  },
  async get(userId, id) {
    const r = sessionRows.get(id);
    return r && r.user_id === userId ? clone(r.data) : null;
  },
  async owner(id) {
    return sessionRows.get(id)?.user_id ?? null;
  },
  async upsert(userId, session) {
    const createdAt = session.createdAt || new Date().toISOString();
    const data = clone({ ...session, createdAt });
    sessionRows.set(session.id, { id: session.id, user_id: userId, status: session.status, created_at: createdAt, data });
    return clone(data);
  },
  async remove(userId, id) {
    if (sessionRows.get(id)?.user_id !== userId) return false;
    return sessionRows.delete(id);
  },
};
