// =========================================================
// auth.js — Supabase Auth helpers + staff role lookup.
// NOTE: hiding screens in the browser is only a convenience. The real
// protection is Row Level Security in the database (sql/policies.sql).
// =========================================================
import { supabase, logError } from './supabase.js';
import { redirect } from './utilities.js';

export const ROLE_LABELS = {
  super_admin: 'Super admin',
  pastor: 'Pastor',
  editor: 'Editor',
  media_team: 'Media team',
};
export const ALL_ROLES = Object.keys(ROLE_LABELS);

const pageUrl = (file) => new URL(file, window.location.href).href;

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data?.session ?? null;
}

export async function getMyRoles(userId) {
  const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', userId);
  if (error) logError('roles', error);
  return (data || []).map((r) => r.role);
}

export const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password });

export const signUp = (email, password, fullname) =>
  supabase.auth.signUp({ email, password, options: { data: { fullname }, emailRedirectTo: pageUrl('admin.html') } });

export const requestPasswordReset = (email) =>
  supabase.auth.resetPasswordForEmail(email, { redirectTo: pageUrl('login.html?mode=reset') });

export const setNewPassword = (password) => supabase.auth.updateUser({ password });

export const signInWithGoogle = () =>
  supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: pageUrl('admin.html') } });

export async function signOut() {
  await supabase.auth.signOut();
  redirect('login.html');
}
