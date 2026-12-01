import { config } from '../config.js';

const impl = config.store === 'memory' ? await import('./memory.js') : await import('./supabase.js');

export const { users, sessions } = impl;

/** Shape a profile row into the user object the frontend expects (never includes the CV text). */
export function toPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    university: row.university,
    headline: row.headline,
    bio: row.bio,
    targetRole: row.target_role,
    interests: row.interests || [],
    skills: row.skills || [],
    cv: row.cv_meta || null,
    createdAt: row.created_at,
  };
}
