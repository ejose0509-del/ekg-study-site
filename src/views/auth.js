import { h } from '../lib/ui.js';
import { signIn, signUp, resetPassword, content } from '../lib/data.js';
import { decode, drawGrid, drawTrace } from '../lib/ekg.js';

export default async function (root) {
  let mode = 'signin';
  const art = h('div', { class: 'auth-art grid-paper' });
  const cv = h('canvas', { 'aria-hidden': 'true' });
  art.append(cv, h('div', { class: 'tagline' }, h('h1', {}, 'EKG Study'), h('p', {}, 'Practice for the NHA Certified EKG Technician exam with your class.')));
  const formWrap = h('div', { class: 'auth-form' });
  root.append(h('div', { class: 'auth' }, art, formWrap));

  // a real normal sinus rhythm strip runs across the art panel
  let raf = 0;
  content('data/strips.json').then((d) => {
    const s = d.strips.find((x) => x.label === 'nsr'); if (!s) return; const sig = decode(s.signal);
    const draw = () => {
      const w = cv.clientWidth, hgt = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2); if (!w) return;
      cv.width = w * dpr; cv.height = hgt * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const px = 4; drawGrid(g, w / px, hgt / px, px);
      const mmW = w / px; const n = Math.ceil(mmW / 25 * s.fs); const reps = []; while (reps.length < n) reps.push(...sig);
      drawTrace(g, Float32Array.from(reps.slice(0, n)), s.fs, 0, hgt / px * 0.38, px, { lw: 2 });
    };
    draw(); const ro = new ResizeObserver(draw); ro.observe(cv);
  }).catch(() => {});

  function render() {
    const err = h('div', { role: 'alert' });
    const email = h('input', { type: 'email', required: true, autocomplete: 'email', id: 'email' });
    const pw = h('input', { type: 'password', required: true, minlength: 8, autocomplete: mode === 'signup' ? 'new-password' : 'current-password', id: 'pw' });
    const name = h('input', { type: 'text', required: true, minlength: 2, maxlength: 24, autocomplete: 'nickname', id: 'nm' });
    const dayY = h('input', { type: 'radio', name: 'day', value: 'yellow', required: true });
    const dayB = h('input', { type: 'radio', name: 'day', value: 'blue', required: true });
    const submit = h('button', { class: 'btn', type: 'submit' }, mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in');
    const form = h('form', { novalidate: true },
      h('h2', {}, mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Sign in'),
      mode === 'signup' ? h('label', { class: 'field' }, 'Name on the leaderboard', h('span', { class: 'hint' }, 'Your first name or a nickname. Classmates will see it.'), name) : null,
      mode === 'signup' ? h('fieldset', { style: 'border:0;padding:0;margin:0;display:grid;gap:8px' },
        h('legend', { style: 'font-weight:700;margin-bottom:8px' }, 'Which class are you in?'),
        h('div', { class: 'day-pick' }, h('label', { class: 'y' }, dayY, 'Yellow Day'), h('label', { class: 'b' }, dayB, 'Blue Day'))) : null,
      h('label', { class: 'field' }, 'Email', email),
      mode !== 'forgot' ? h('label', { class: 'field' }, 'Password', mode === 'signup' ? h('span', { class: 'hint' }, 'At least 8 characters.') : null, pw) : null,
      err, submit,
      mode === 'signin' ? h('p', { class: 'auth-switch' }, h('button', { type: 'button', onclick: () => { mode = 'forgot'; render(); } }, 'Forgot your password?')) : null,
      h('p', { class: 'auth-switch' }, mode === 'signup' ? 'Already have an account? ' : mode === 'forgot' ? 'Remembered it? ' : 'New here? ',
        h('button', { type: 'button', onclick: () => { mode = mode === 'signup' || mode === 'forgot' ? 'signin' : 'signup'; render(); } }, mode === 'signup' || mode === 'forgot' ? 'Sign in' : 'Create an account')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.className = ''; err.textContent = '';
      const day = dayY.checked ? 'yellow' : dayB.checked ? 'blue' : null;
      const fail = (m) => { err.className = 'msg-error'; err.textContent = m; };
      if (!email.value.includes('@')) return fail('Enter your email address.');
      if (mode === 'signup') {
        if (name.value.trim().length < 2) return fail('Enter a name with at least 2 characters.');
        if (!day) return fail('Choose Yellow Day or Blue Day.');
      }
      if (mode !== 'forgot' && pw.value.length < 8) return fail('Use a password with at least 8 characters.');
      submit.disabled = true;
      try {
        if (mode === 'signup') {
          const r = await signUp({ email: email.value.trim(), password: pw.value, displayName: name.value.trim(), classDay: day });
          if (r.needsConfirm) { err.className = 'msg-good'; err.textContent = 'Check your email for a link to confirm your account, then sign in.'; mode = 'signin'; }
        } else if (mode === 'forgot') {
          await resetPassword(email.value.trim()); err.className = 'msg-good'; err.textContent = 'If that email has an account, a reset link is on its way.';
        } else await signIn({ email: email.value.trim(), password: pw.value });
      } catch (x) {
        fail(/Invalid login/i.test(x.message) ? 'That email and password don’t match an account.' : /already registered/i.test(x.message) ? 'That email already has an account. Sign in instead.' : x.message);
      } finally { submit.disabled = false; }
    });
    formWrap.replaceChildren(form);
  }
  render();
  return () => cancelAnimationFrame(raf);
}
