(() => {
'use strict';
const $ = id => document.getElementById(id);
const icons = {
  menu:'M4 6h16M4 12h16M4 18h16',
  download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  home:'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4M17 3v4M3 11h18M7 15h2M15 15h2',
  book:'M4 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 1-2ZM3 17h16M7 7h8M7 11h6',
  moon:'M20 14a8 8 0 0 1-10-10A9 9 0 1 0 20 14Z',sun:'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  clock:'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  compare:'M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4'
};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'glyph'}))svg.setAttribute(k,v);const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',icons[name]||icons.calendar);svg.append(path);return svg;}
document.querySelectorAll('.dashboard-chrome [data-icon], .public-shortcuts [data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
const sidebar = $('siteSidebar');
const sidebarToggle = $('sidebarToggle');
const narrowLayout = matchMedia('(max-width: 760px)');

function setSidebar(open, restoreFocus = false) {
  sidebar.classList.toggle('is-open', open);
  sidebarToggle.setAttribute('aria-expanded', String(open));
  if (open) $('sidebarClose').focus();
  else if (restoreFocus) sidebarToggle.focus();
}
sidebarToggle.onclick = () => setSidebar(!sidebar.classList.contains('is-open'), true);
$('sidebarClose').onclick = () => setSidebar(false, true);
narrowLayout.addEventListener('change', () => setSidebar(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && sidebar.classList.contains('is-open')) setSidebar(false, true);
});
document.addEventListener('pointerdown', event => {
  if (sidebar.classList.contains('is-open') && !sidebar.contains(event.target) && !sidebarToggle.contains(event.target)) {
    setSidebar(false, sidebar.contains(document.activeElement));
  }
});
for (const link of sidebar.querySelectorAll('.site-nav a')) {
  link.addEventListener('click', () => {
    if (narrowLayout.matches) setSidebar(false, link.hash === location.hash || link.getAttribute('href').startsWith('#'));
  });
}

function highlightNavigation() {
  if (!document.body.classList.contains('calendar-home')) return;
  const hash = location.hash || '#main';
  for (const link of document.querySelectorAll('.site-nav a')) {
    if (link.getAttribute('href') === hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
highlightNavigation();
window.addEventListener('hashchange', highlightNavigation);

})();
