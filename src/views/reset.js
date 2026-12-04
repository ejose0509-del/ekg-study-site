import { h } from '../lib/ui.js';
import { updatePassword, inRecovery, me } from '../lib/data.js';

// Landing page for the password-reset email link.
export default async function (root) {
  if (!inRecovery() && !me()) { root.append(h('div', { class: 'panel', style: 'max-width:420px;margin:10vh auto' }, h('h2', {}, 'This reset link has expired'), h('p', {}, 'Go back to sign in and choose “Forgot your password?” to get a new link.'), h('a', { class: 'btn', href: '#/' }, 'Back to sign in'))); return; }
  const pw = h('input', { type: 'password', minlength: 8, required: true, autocomplete: 'new-password' });
  const pw2 = h('input', { type: 'password', minlength: 8, required: true, autocomplete: 'new-password' });
  const msg = h('div', { role: 'alert' });
  const form = h('form', { class: 'panel', style: 'max-width:420px;margin:10vh auto;display:grid;gap:14px' },
    h('h2', {}, 'Choose a new password'), h('label', { class: 'field' }, 'New password', pw), h('label', { class: 'field' }, 'Type it again', pw2), msg, h('button', { class: 'btn', type: 'submit' }, 'Save password'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pw.value.length < 8) { msg.className = 'msg-error'; msg.textContent = 'Use at least 8 characters.'; return; }
    if (pw.value !== pw2.value) { msg.className = 'msg-error'; msg.textContent = 'The two passwords don’t match.'; return; }
    try { await updatePassword(pw.value); msg.className = 'msg-good'; msg.textContent = 'Password saved. Taking you to the site…'; setTimeout(() => { location.hash = '#/'; }, 1200); }
    catch (x) { msg.className = 'msg-error'; msg.textContent = x.message; }
  });
  root.append(form);
}
