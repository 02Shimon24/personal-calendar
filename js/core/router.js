/* Hash router: #calendar, #budget, #reading, #countdown, #settings, #review/2026-12.
   render(container, param) may return a cleanup function. */
const routes = {};
let container = null;
let cleanup = null;
let renderToken = 0;

export function registerRoute(name, render) { routes[name] = render; }

async function renderRoute() {
  const [raw, param] = location.hash.slice(1).split('/');
  const name = routes[raw] ? raw : 'calendar';
  const token = ++renderToken;
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  container.innerHTML = '';
  document.querySelectorAll('[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
  try {
    const c = await routes[name](container, param);
    if (token === renderToken) cleanup = c; else if (typeof c === 'function') c();
  } catch (err) {
    console.error(err);
    container.innerHTML = `<div class="card empty">Something went wrong loading this page. Try refreshing.</div>`;
  }
  window.scrollTo(0, 0);
}

export function startRouter(el) {
  container = el;
  window.addEventListener('hashchange', renderRoute);
  renderRoute();
}

export function stopRouter() {
  window.removeEventListener('hashchange', renderRoute);
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  if (container) container.innerHTML = '';
}
