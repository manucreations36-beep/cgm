// Adds a "Show password" button to every password field on the page.
export function addPasswordToggles(root = document) {
  root.querySelectorAll('input[type="password"]:not([data-toggle-ready])').forEach((input) => {
    input.dataset.toggleReady = 'true';
    const wrap = document.createElement('div');
    wrap.className = 'password-wrap';
    input.before(wrap);
    wrap.append(input);
    const button = document.createElement('button');
    button.type = 'button';
    const set = (visible) => {
      input.type = visible ? 'text' : 'password';
      button.textContent = visible ? 'Hide' : 'Show';
      button.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', String(visible));
    };
    set(false);
    button.addEventListener('click', () => set(input.type === 'password'));
    input.form?.addEventListener('reset', () => set(false));
    wrap.append(button);
  });
}
