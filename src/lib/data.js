// Accounts, scores, flashcard state and leaderboard.
// Uses Supabase when configured; otherwise a local demo mode (this browser only) so the site can be tried before setup.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

// read the email-link hash before supabase-js consumes it
const firstHash = location.hash;
export const DEMO = SUPABASE_URL.includes('YOUR-PROJECT') || SUPABASE_ANON_KEY.includes('YOUR-ANON');
export const supabase = DEMO ? null : createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

const LS = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

let profile = null;
let recovery = false;
export const inRecovery = () => recovery;
export const endRecovery = () => { recovery = false; };
// Errors Supabase puts in the URL after an email link (expired, already used, ...)
export const linkError = (() => { const q = new URLSearchParams(firstHash.replace(/^#\/?/, '')); return q.get('error_description'); })();
const listeners = new Set();
export const onAuth = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn(profile));
export const me = () => profile;

async function loadProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('id, display_name, class_day').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function initAuth() {
  if (DEMO) { profile = LS.get('demo.profile', null); emit(); return profile; }
  const { data } = await supabase.auth.getSession();
  if (/type=recovery/.test(firstHash)) recovery = true;
  if (data.session) profile = await loadProfile(data.session.user.id).catch(() => null);
  supabase.auth.onAuthStateChange((evt, session) => {
    if (evt === 'PASSWORD_RECOVERY') recovery = true;
    // load the profile outside the auth callback (supabase-js recommends not awaiting inside it)
    setTimeout(async () => { profile = session ? await loadProfile(session.user.id).catch(() => null) : null; emit(); }, 0);
  });
  // after an email link, the tokens live in the URL hash: tidy it so the router sees a normal page
  if (/access_token|error_description|type=recovery|type=signup/.test(firstHash)) history.replaceState(null, '', location.pathname + (recovery ? '#/reset' : '#/'));
  emit();
  return profile;
}

export async function signUp({ email, password, displayName, classDay }) {
  if (DEMO) {
    profile = { id: 'demo', display_name: displayName, class_day: classDay };
    LS.set('demo.profile', profile); emit(); return { needsConfirm: false };
  }
  const redirect = location.origin + location.pathname;
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(), password,
    options: { data: { display_name: displayName, class_day: classDay }, emailRedirectTo: redirect },
  });
  if (error) throw error;
  return { needsConfirm: !data.session };
}

export async function resendConfirm(email) {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw error;
}

export async function signIn({ email, password }) {
  if (DEMO) { profile = LS.get('demo.profile', null) || { id: 'demo', display_name: email.split('@')[0], class_day: 'yellow' }; LS.set('demo.profile', profile); emit(); return; }
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
}

export async function resetPassword(email) {
  if (DEMO) return;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}

export async function updatePassword(password) {
  if (DEMO) return;
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  recovery = false;
}

export async function updateDay(classDay) {
  if (DEMO) { profile = { ...profile, class_day: classDay }; LS.set('demo.profile', profile); emit(); return; }
  const { error } = await supabase.from('profiles').update({ class_day: classDay }).eq('id', profile.id);
  if (error) throw error;
  profile = { ...profile, class_day: classDay }; emit();
}

export async function signOut() {
  if (DEMO) { localStorage.removeItem('demo.profile'); profile = null; emit(); return; }
  await supabase.auth.signOut();
}

// ---- scores ----
export async function saveScore({ activity, points, correct = 0, total = 0, detail = {} }) {
  points = Math.max(0, Math.min(500, Math.round(points)));
  if (DEMO) { const s = LS.get('demo.scores', []); s.push({ activity, points, correct, total, detail, created_at: new Date().toISOString() }); LS.set('demo.scores', s); return; }
  const { error } = await supabase.from('scores').insert({ user_id: profile.id, activity, points, correct, total, detail });
  if (error) throw error;
}

export async function myScores(limit = 200) {
  if (DEMO) return LS.get('demo.scores', []).slice(-limit).reverse();
  const { data, error } = await supabase.from('scores').select('activity, points, correct, total, created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

export async function leaderboard(period = 'all') {
  if (DEMO) {
    const since = startOfWeek();
    const pts = LS.get('demo.scores', []).filter((s) => period === 'all' || new Date(s.created_at) >= since).reduce((a, s) => a + s.points, 0);
    return profile ? [{ user_id: 'demo', display_name: profile.display_name, class_day: profile.class_day, points: pts, rounds: 1 }] : [];
  }
  const { data, error } = await supabase.rpc('leaderboard', { period });
  if (error) throw error;
  return data;
}

function startOfWeek() { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d; }

// ---- flashcard state ----
export async function loadCardState() {
  if (DEMO) return LS.get('demo.cards', {});
  const { data, error } = await supabase.from('card_state').select('card_id, ease, interval_days, reps, lapses, due_at').eq('user_id', profile.id);
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.card_id, r]));
}

export async function saveCardState(cardId, st) {
  if (DEMO) { const all = LS.get('demo.cards', {}); all[cardId] = st; LS.set('demo.cards', all); return; }
  const { error } = await supabase.from('card_state').upsert({ user_id: profile.id, card_id: cardId, ...st, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// ---- static content ----
const cache = new Map();
export async function content(path) {
  if (!cache.has(path)) cache.set(path, fetch(import.meta.env.BASE_URL + path).then((r) => { if (!r.ok) throw new Error(`Could not load ${path}`); return r.json(); }));
  return cache.get(path);
}
export const asset = (path) => import.meta.env.BASE_URL + path;
