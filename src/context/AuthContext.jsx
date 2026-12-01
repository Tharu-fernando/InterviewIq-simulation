import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase.js';
import { api, setUnauthorizedHandler } from '../services/api.js';

/**
 * Authentication with Supabase Auth. Supabase keeps the session (and refreshes it);
 * the profile (`user`) comes from the InterviewIQ API.
 * `ready` is false until a saved session has been checked.
 */
const AuthContext = createContext(null);

// Friendlier wording for Supabase Auth errors, by error code (https://supabase.com/docs/guides/auth/debugging/error-codes).
const AUTH_ERRORS = {
  invalid_credentials: 'Invalid email or password.',
  email_not_confirmed: 'Please confirm your email first — check your inbox for the link.',
  user_already_exists: 'An account with this email already exists.',
  email_exists: 'An account with this email already exists.',
  // Supabase's built-in email service only sends a few emails per hour (sign-up confirmations and reset links).
  over_email_send_rate_limit: 'We can’t send any more emails right now (hourly email limit reached). Please try again in about an hour.',
  over_request_rate_limit: 'Too many attempts from your network. Please wait a few minutes and try again.',
  email_address_invalid: 'That email address can’t be used. Please check it for typos.',
  // Built-in email service: only delivers to members of the Supabase project's team.
  email_address_not_authorized: 'We can’t send email to this address yet. Sign-ups are limited while the app is in testing.',
  weak_password: 'That password is too weak. Use at least 6 characters, mixing letters and numbers.',
  same_password: 'Your new password must be different from your old one.',
  signup_disabled: 'New sign-ups are currently turned off.',
};

function authError(error) {
  if (error?.code) console.warn('[auth]', error.code, error.message); // the exact reason, for debugging
  if (AUTH_ERRORS[error?.code]) return new Error(AUTH_ERRORS[error.code]);
  const msg = error?.message || 'Something went wrong. Please try again.';
  if (/invalid login credentials/i.test(msg)) return new Error(AUTH_ERRORS.invalid_credentials);
  if (/email not confirmed/i.test(msg)) return new Error(AUTH_ERRORS.email_not_confirmed);
  if (/already registered/i.test(msg)) return new Error(AUTH_ERRORS.user_already_exists);
  if (/email rate limit/i.test(msg)) return new Error(AUTH_ERRORS.over_email_send_rate_limit);
  if (/rate limit/i.test(msg)) return new Error(AUTH_ERRORS.over_request_rate_limit);
  if (/should be different from the old password/i.test(msg)) return new Error('Your new password must be different from your old one.');
  if (/session missing|auth session/i.test(msg)) return new Error('Your reset link has expired. Please request a new one.');
  return new Error(msg);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();

  const loadProfile = useCallback(async () => {
    const { user: profile } = await api('/auth/me');
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    await supabase.auth.signOut();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { logout(); });

    supabase.auth.getSession()
      .then(({ data }) => (data.session ? loadProfile() : null))
      .catch(() => {})
      .finally(() => setReady(true));

    // Covers sign-in from an email confirmation link, sign-out in another tab, and expired sessions.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setUser(null);
      // Don't call Supabase from inside this callback (it can deadlock); defer instead.
      if (event === 'SIGNED_IN') setTimeout(() => { loadProfile().catch(() => {}); }, 0);
      // Opened a password-reset link: make sure the user ends up on the page that sets the new
      // password, even if Supabase redirected to the home page (reset URL not on its allow list).
      if (event === 'PASSWORD_RECOVERY' && window.location.pathname !== '/reset-password') {
        setTimeout(() => navigate('/reset-password', { replace: true }), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile, logout, navigate]);

  /** Returns { needsConfirmation: true } when Supabase requires the user to confirm their email first. */
  const register = async ({ name, email, password, university }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, university },
        emailRedirectTo: `${window.location.origin}/profile?onboarding=1`,
      },
    });
    if (error) throw authError(error);
    if (!data.session) return { needsConfirmation: true };
    await loadProfile();
    return { needsConfirmation: false };
  };

  const login = async ({ email, password }) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw authError(error);
    return loadProfile();
  };

  const loginDemo = async () => {
    const { session } = await api('/auth/demo', { method: 'POST' });
    const { error } = await supabase.auth.setSession(session);
    if (error) throw authError(error);
    return loadProfile();
  };

  /** Emails a reset link. Succeeds even for unknown emails (Supabase doesn't reveal which accounts exist). */
  const requestPasswordReset = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw authError(error);
  };

  /** Sets a new password for the logged-in user (or the recovery session from a reset link). */
  const updatePassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw authError(error);
    return loadProfile();
  };

  /** Save profile fields. The CV itself is uploaded with uploadCv; pass cv: null to remove it. */
  const updateProfile = async (patch) => {
    const { cv, ...rest } = patch;
    const body = cv === null ? { ...rest, cv: null } : rest;
    const { user: updated } = await api('/users/me', { method: 'PATCH', body });
    setUser(updated);
    return updated;
  };

  /** Upload a CV file. Returns the skills the server detected in it. */
  const uploadCv = async (file) => {
    const form = new FormData();
    form.append('cv', file);
    const { user: updated, detectedSkills } = await api('/users/me/cv', { method: 'POST', form });
    setUser(updated);
    return { cv: updated.cv, detectedSkills };
  };

  return (
    <AuthContext.Provider value={{ user, ready, register, login, loginDemo, logout, requestPasswordReset, updatePassword, updateProfile, uploadCv }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
