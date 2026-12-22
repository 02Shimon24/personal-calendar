/* Login screen: Google + email/password (sign in, create account, reset password). */
import { $ } from '../../utils/dom.js';
import { signInGoogle, signInEmail, signUpEmail, resetPassword, friendlyError } from '../../core/auth.js';

const TEXT = {
  signin: { title: 'Welcome back', submit: 'Sign in' },
  signup: { title: 'Create your account', submit: 'Create account' },
  reset: { title: 'Reset your password', submit: 'Send reset link' },
};

export function renderAuth(root) {
  let mode = 'signin';
  root.innerHTML = `
    <div class="auth-wrap"><div class="auth-card card">
      <div class="auth-brand">
        <span class="brand-mark">◐</span>
        <h1>My Planner</h1>
        <p class="muted small">Calendar · Diary · Budget · Countdown</p>
      </div>
      <h2 class="auth-title"></h2>
      <button type="button" class="btn google-btn"><span class="g-logo">G</span> Continue with Google</button>
      <div class="divider"><span>or use email</span></div>
      <form class="auth-form" novalidate>
        <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required /></label>
        <label class="field pw-field"><span>Password</span><input type="password" name="password" minlength="6" /></label>
        <p class="form-error" aria-live="polite"></p>
        <p class="form-ok" aria-live="polite"></p>
        <button class="btn primary block auth-submit"></button>
      </form>
      <div class="auth-links"></div>
    </div></div>`;

  const form = $('.auth-form', root);
  const err = $('.form-error', root);
  const ok = $('.form-ok', root);
  const submit = $('.auth-submit', root);
  const googleBtn = $('.google-btn', root);
  const links = $('.auth-links', root);

  function setMode(m) {
    mode = m;
    err.textContent = ''; ok.textContent = '';
    $('.auth-title', root).textContent = TEXT[m].title;
    submit.textContent = TEXT[m].submit;
    $('.pw-field', root).hidden = m === 'reset';
    form.elements.password.autocomplete = m === 'signup' ? 'new-password' : 'current-password';
    links.innerHTML = m === 'signin'
      ? `<button type="button" class="link" data-mode="reset">Forgot password?</button>
         <button type="button" class="link" data-mode="signup">Create an account</button>`
      : `<button type="button" class="link" data-mode="signin">← Back to sign in</button>`;
  }

  function busy(on) { submit.disabled = on; googleBtn.disabled = on; }

  links.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) setMode(b.dataset.mode);
  });

  googleBtn.addEventListener('click', async () => {
    err.textContent = ''; busy(true);
    try { await signInGoogle(); } catch (e) { err.textContent = friendlyError(e); }
    finally { busy(false); }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = ''; ok.textContent = '';
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Please enter a valid email.'; return; }
    if (mode !== 'reset' && password.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }
    busy(true);
    try {
      if (mode === 'signin') await signInEmail(email, password);
      else if (mode === 'signup') await signUpEmail(email, password);
      else { await resetPassword(email); ok.textContent = 'Reset link sent. Check your inbox (and spam).'; }
    } catch (e2) { err.textContent = friendlyError(e2); }
    finally { busy(false); }
  });

  setMode('signin');
}
