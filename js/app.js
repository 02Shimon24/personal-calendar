/* Entry point: checks the config, then loads the app.
   If you see "Firebase config missing", edit js/config/firebase-config.js */
import { firebaseConfig } from './config/firebase-config.js';

const configMissing = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('PASTE');

if (configMissing) {
  document.getElementById('loader').hidden = true;
  const root = document.getElementById('auth-root');
  root.hidden = false;
  root.innerHTML = `
    <div class="auth-wrap"><div class="auth-card card">
      <h1>Firebase config missing</h1>
      <p class="muted" style="margin-top:8px">Open <code>js/config/firebase-config.js</code>, paste your Firebase web config, then reload.</p>
    </div></div>`;
} else {
  import('./main.js').catch((err) => {
    console.error(err);
    document.getElementById('loader').innerHTML =
      '<p style="padding:24px;text-align:center">Failed to load the app. Check the browser console (F12) for details.</p>';
  });
}
