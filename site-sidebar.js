(() => {
'use strict';
const icons = {
  home:'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  user:'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  book:'M4 4h13a3 3 0 0 1 3 3v13H7a4 4 0 0 1-4-4V7a3 3 0 0 1 1-3ZM3 16h17',
  image:'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4M17 3v4M3 11h18',
  moon:'M20 14a8 8 0 0 1-10-10A9 9 0 1 0 20 14Z',
  sun:'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4'
};
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'glyph'})) svg.setAttribute(key,value);
  const path=document.createElementNS(svg.namespaceURI,'path'); path.setAttribute('d',icons[name]||icons.grid); svg.append(path); return svg;
}
document.querySelectorAll('.site-header [data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
const navIcons = {
  home:'home',
  about:'user',
  projects:'grid',
  work:'grid',
  interests:'grid',
  journal:'book',
  'travel & photos':'image',
  resources:'calendar',
  'india tools':'calendar'
};
document.querySelectorAll('.site-header .site-nav a').forEach(link=>{
  const name=navIcons[link.textContent.trim().toLowerCase()];
  if(name&&!link.querySelector('.glyph'))link.prepend(icon(name));
});
const actions = document.querySelector('.site-header .sidebar-actions');
if (actions && !document.getElementById('siteAdminLink')) {
  const link = document.createElement('a');
  link.id = 'siteAdminLink';
  link.className = 'rail-action site-admin-link';
  link.href = '/admin.html';
  link.setAttribute('aria-label', 'Admin sign-in to manage site content');
  link.setAttribute('rel', 'nofollow');
  link.textContent = 'Manage site';
  actions.insertBefore(link, actions.querySelector('#themeToggle'));
}
function setActive() {
  if (!document.body.classList.contains('calendar-home')) return;
  const hash=location.hash||'#home';
  document.querySelectorAll('.site-header .site-nav a').forEach(link=>{
    if (link.hash===hash) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
}
setActive();
window.addEventListener('hashchange',setActive);

// Shared, remembered theme control for the non-calendar pages.
// The homepage keeps its existing dashboard theme handler.
if (!document.body.classList.contains('calendar-home')) {
  if (actions) {
    let button = document.getElementById('themeToggle');
    if (!button) {
      button = document.createElement('button');
      button.id = 'themeToggle';
      button.type = 'button';
      button.className = 'rail-action theme-toggle';
      actions.append(button);
    }

    function readThemeView() {
      try {
        const value = JSON.parse(localStorage.getItem('india-view') || '{}');
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
      } catch (_) {
        return {};
      }
    }

    function applySharedTheme() {
      const dark = readThemeView().theme === 'dark';
      document.body.classList.toggle('dark', dark);
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
      button.setAttribute('aria-pressed', String(dark));
      button.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
      const label = document.createElement('span');
      label.textContent = dark ? 'Light mode' : 'Dark mode';
      button.replaceChildren(icon(dark ? 'sun' : 'moon'), label);
    }

    button.addEventListener('click', () => {
      const view = readThemeView();
      view.theme = view.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('india-view', JSON.stringify(view)); } catch (_) {}
      applySharedTheme();
    });

    window.addEventListener('storage', event => {
      if (event.key === 'india-view') applySharedTheme();
    });
    applySharedTheme();
  }
}
})();
