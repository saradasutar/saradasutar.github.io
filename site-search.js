(function () {
  'use strict';

  const script = document.currentScript;
  const ROOT = new URL('./', script.src);
  const nav = document.querySelector('.site-header .site-nav');
  if (!nav || document.getElementById('siteSearchDialog')) return;

  const staticEntries = [
    {title:'Home', category:'Page', summary:'The homepage and latest highlights.', href:'index.html#home', keywords:'welcome overview start'},
    {title:'About Sarada Sutar', category:'Page', summary:'Profile, interests, approach and milestones.', href:'about.html', keywords:'about profile biography interests milestones'},
    {title:'Projects', category:'Page', summary:'Explore digital tools, dashboards and community initiatives.', href:'projects.html', keywords:'portfolio applications work'},
    {title:'Journal & Photos', category:'Journal', summary:'Articles, photographs, reflections and notes.', href:'blog/', keywords:'writing articles blog stories'},
    {title:'Full Journal archive', category:'Journal', summary:'Search the complete published Journal archive by title, topic or category.', href:'blog/archive.html', keywords:'all articles archive full index older posts'},
    {title:'Travel & Photos', category:'Journal', summary:'Browse travel photographs and visual stories.', href:'blog/?category=Photos#blogBrowse', keywords:'travel photography pictures albums'},
    {title:'Government Calendar', category:'Resource', summary:'Annual holiday calendars, downloads and digital calendar links.', href:'govt-calendar.html', keywords:'government holidays calendar central government dopt pdf'},
    {title:'Yearly holiday list', category:'Resource', summary:'Browse holidays by year and office.', href:'govt-calendar.html#annualTitle', keywords:'annual list holidays office'},
    {title:'Compare holiday schedules', category:'Resource', summary:'Compare Karnataka and Delhi closed-holiday dates.', href:'govt-calendar.html#compareHolidays', keywords:'Karnataka Delhi comparison dates closed'},
    {title:'Calendar subscription', category:'Resource', summary:'Find the digital calendar and iCalendar subscription options.', href:'govt-calendar.html#subscribe', keywords:'ical ics subscribe digital calendar'},
    {title:'Leave planner', category:'Resource', summary:'Explore leave days and long-weekend planning.', href:'index.html#leavePlanner', keywords:'leave long weekend planner holidays'},
    {title:'SarNi — Personal Life Centre', category:'Project', summary:'A personal workspace for diary, notes, planning, expenses, book writing and investment tracking.', href:'https://saradasutar.github.io/SarNi/', keywords:'sarni productivity diary stock investment dashboard personal'},
    {title:'MyTrip — Group Trip Planner', category:'Project', summary:'Plan itineraries, share trip expenses, manage group notes and settle costs.', href:'https://sutartech.github.io/MyTrip/', keywords:'mytrip travel itinerary group expense settlement quick expense'},
    {title:'SutarTech Analysis', category:'Project', summary:'Indian equity market information, company metrics, market research and portfolio tools.', href:'https://sutartech.github.io/Analysis/', keywords:'stocks shares NSE BSE investment company research portfolio'},
    {title:'Malipatana — Village Welfare', category:'Project', summary:'Community information, village updates, fund information and participation.', href:'https://github.com/sutartech/Malipatana', keywords:'village community welfare Odisha development'},
    {title:'MyFamily — Family Hub', category:'Project', summary:'A private family workspace for shared expenses, goals, reminders and planning. Public overview only.', href:'projects.html', keywords:'family private expenses goals reminders planning'}
  ];

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'site-search-trigger';
  trigger.setAttribute('aria-label', 'Search this website');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
  const searchIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  searchIcon.setAttribute('viewBox', '0 0 24 24');
  searchIcon.setAttribute('aria-hidden', 'true');
  const searchPath = document.createElementNS(searchIcon.namespaceURI, 'path');
  searchPath.setAttribute('d', 'M20 20l-4.3-4.3M10.8 17a6.2 6.2 0 1 1 0-12.4 6.2 6.2 0 0 1 0 12.4Z');
  searchIcon.append(searchPath);
  const triggerText = document.createElement('span');
  triggerText.textContent = 'Search';
  const shortcut = document.createElement('kbd');
  shortcut.textContent = 'Ctrl K';
  trigger.append(searchIcon, triggerText, shortcut);
  nav.append(trigger);

  const dialog = document.createElement('dialog');
  dialog.id = 'siteSearchDialog';
  dialog.className = 'site-search-dialog';
  dialog.setAttribute('aria-labelledby', 'siteSearchTitle');
  dialog.innerHTML =
    '<div class="site-search-panel">' +
      '<div class="site-search-heading">' +
        '<div><p class="site-search-eyebrow">SARADA SUTAR · SITE SEARCH</p><h2 id="siteSearchTitle">What are you looking for?</h2></div>' +
        '<button type="button" class="site-search-close" aria-label="Close search">×</button>' +
      '</div>' +
      '<label class="site-search-input-wrap" for="siteSearchInput">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 20l-4.3-4.3M10.8 17a6.2 6.2 0 1 1 0-12.4 6.2 6.2 0 0 1 0 12.4Z"/></svg>' +
        '<input id="siteSearchInput" type="search" autocomplete="off" spellcheck="false" placeholder="Search projects, articles, resources…" aria-describedby="siteSearchHint">' +
        '<kbd>ESC</kbd>' +
      '</label>' +
      '<div class="site-search-result-head"><span id="siteSearchSection">Popular destinations</span><span id="siteSearchCount"></span></div>' +
      '<p class="site-search-status" id="siteSearchStatus" role="status" aria-live="polite">Search across pages, projects and resources.</p>' +
      '<ul class="site-search-results" id="siteSearchResults" aria-label="Search results"></ul>' +
      '<a class="site-search-archive-link" id="siteSearchArchive" href="#">Open full Journal archive <span aria-hidden="true">↗</span></a><div class="site-search-footer" id="siteSearchHint"><span>Use keywords to narrow your results</span><span><kbd>Ctrl</kbd> <kbd>K</kbd> to open</span></div>' +
    '</div>';
  document.body.append(dialog);

  const input = dialog.querySelector('#siteSearchInput');
  const results = dialog.querySelector('#siteSearchResults');
  const status = dialog.querySelector('#siteSearchStatus');
  const count = dialog.querySelector('#siteSearchCount');
  const section = dialog.querySelector('#siteSearchSection');
  let journalEntries = [];
  let journalState = 'idle';
  let journalPromise = null;
  let journalPagesLoaded = 0;
  const archiveLink = dialog.querySelector('#siteSearchArchive');
  const JOURNAL_CACHE_KEY = 'sarada-site-journal-archive-v2';
  const JOURNAL_CACHE_TTL = 60 * 60 * 1000;
  const MAX_JOURNAL_PAGES = 250;

  function clean(value, max) {
    const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;
  }

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function readJournalCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(JOURNAL_CACHE_KEY) || 'null');
      if (!cached || cached.complete !== true || !Array.isArray(cached.entries)) return null;
      const age = Date.now() - Number(cached.savedAt || 0);
      if (!Number.isFinite(age) || age < 0 || age > JOURNAL_CACHE_TTL) return null;
      return cached.entries.filter(item => item && item.title).map(item => {
        const archiveCategory = item.archiveCategory || item.keywords || (item.category && item.category !== 'Journal' ? item.category : '');
        const slug = item.slug || '';
        return {
          slug,
          title: item.title,
          category: 'Journal',
          summary: item.summary || 'Open this published Journal entry.',
          href: item.href || (slug ? 'blog/?post=' + encodeURIComponent(slug) : 'blog/'),
          keywords: item.keywords || archiveCategory,
          publishedAt: item.publishedAt || ''
        };
      }).filter(item => item.href);
    } catch (_) {
      return null;
    }
  }

  function writeJournalCache(entries) {
    try {
      localStorage.setItem(JOURNAL_CACHE_KEY, JSON.stringify({savedAt:Date.now(), complete:true, pages:journalPagesLoaded, entries}));
    } catch (_) {}
  }

  function journalItem(post) {
    if (!post || typeof post !== 'object') return null;
    const slug = clean(post.slug, 180);
    const title = clean(post.title, 180);
    if (!slug || !title) return null;
    return {
      slug,
      title,
      category: 'Journal',
      archiveCategory: clean(post.category || 'Journal', 60),
      summary: clean(post.excerpt || post.summary || post.cover && post.cover.caption || 'Open this published journal entry.', 220),
      href: 'blog/?post=' + encodeURIComponent(slug),
      keywords: clean(post.category || '', 60),
      publishedAt: clean(post.publishedAt || '', 80)
    };
  }

  async function requestJournalPage(endpoint, offset) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint, {
        method:'POST',
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        credentials:'omit',
        cache:'no-store',
        signal:controller.signal,
        body:JSON.stringify({action:'blogList', category:'', offset})
      });
      if (!response.ok) throw new Error('Journal search unavailable.');
      const result = await response.json();
      if (result.error === 'AUTH_REQUIRED' || result.error === 'Unknown action.') return {posts:[], nextOffset:null};
      if (!result.ok || !result.data) throw new Error('Journal search unavailable.');
      return result.data;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function loadJournal() {
    if (journalPromise) return journalPromise;
    journalPromise = (async function () {
      const cached = readJournalCache();
      if (cached) { journalEntries = cached; journalState = 'ready'; render(input.value); return; }
      journalState = 'loading'; journalPagesLoaded = 0; render(input.value);
      try {
        const configResponse = await fetch(new URL('india-config.json', ROOT), {cache:'no-store'});
        if (!configResponse.ok) throw new Error('Journal configuration unavailable.');
        const config = await configResponse.json(); const endpoint = config.backendUrl;
        if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint || '')) throw new Error('Journal search endpoint unavailable.');
        const collected = new Map(); const visited = new Set(); let offset = 0; let complete = false;
        while (journalPagesLoaded < MAX_JOURNAL_PAGES) {
          const key = String(offset); if (visited.has(key)) throw new Error('Repeated Journal page offset.'); visited.add(key);
          const data = await requestJournalPage(endpoint, offset);
          (Array.isArray(data.posts) ? data.posts : []).map(journalItem).filter(Boolean).forEach(item => collected.set(item.href, item));
          journalPagesLoaded += 1; journalEntries = Array.from(collected.values());
          const nextOffset = data.nextOffset;
          if (nextOffset === null || nextOffset === undefined || nextOffset === '' || String(nextOffset) === String(offset)) { complete = true; break; }
          offset = nextOffset;
          if (journalPagesLoaded === 1 || journalPagesLoaded % 3 === 0) { render(input.value); status.textContent = 'Indexing Journal archive · ' + journalEntries.length + ' entries across ' + journalPagesLoaded + ' pages…'; }
        }
        journalState = complete ? 'ready' : 'partial'; if (complete) writeJournalCache(journalEntries);
      } catch (_) { journalState = journalEntries.length ? 'partial' : 'error'; }
      render(input.value);
    })();
    return journalPromise;
  }
  function appendHighlighted(target, value, tokens) {
    const text = String(value || '');
    const terms = Array.from(new Set((tokens || []).filter(term => term && term.length > 1))).sort((a,b) => b.length-a.length);
    if (!terms.length) { target.textContent = text; return; }
    const escapeRegex = value => value.replace(/[.*+?^$()|[\]\\{}]/g, '\\  function scoreEntry(entry, tokens) {');
    const pattern = new RegExp('(' + terms.map(escapeRegex).join('|') + ')', 'ig');
    let lastIndex = 0; let match;
    while ((match = pattern.exec(text))) {
      if (match.index > lastIndex) target.append(document.createTextNode(text.slice(lastIndex,match.index)));
      const mark = document.createElement('mark'); mark.textContent = match[0]; target.append(mark);
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) target.append(document.createTextNode(text.slice(lastIndex)));
  }
  function scoreEntry(entry, tokens) {
    const title = normalize(entry.title);
    const category = normalize(entry.category);
    const details = normalize([entry.summary, entry.keywords].join(' '));
    const all = title + ' ' + category + ' ' + details;
    let score = 0;
    for (const token of tokens) {
      if (!all.includes(token)) return 0;
      score += title === token ? 12 : title.startsWith(token) ? 8 : title.includes(token) ? 5 : category.includes(token) ? 3 : details.includes(token) ? 1 : 0;
    }
    return score;
  }

  function makeResult(entry, tokens) {
    const item = document.createElement('li');
    item.className = 'site-search-result';
    const link = document.createElement('a');
    link.className = 'site-search-result-link';
    link.href = new URL(entry.href, ROOT).href;
    if (new URL(link.href).origin !== location.origin) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    const marker = document.createElement('span');
    marker.className = 'site-search-result-mark';
    marker.textContent = entry.category === 'Project' ? '↗' : entry.category === 'Resource' ? '▦' : entry.category === 'Journal' ? '✎' : '⌂';
    const copy = document.createElement('span');
    copy.className = 'site-search-result-copy';
    const title = document.createElement('strong');
    appendHighlighted(title, entry.title, tokens);
    const summary = document.createElement('span');
    summary.className = 'site-search-result-summary';
    appendHighlighted(summary, entry.summary, tokens);
    copy.append(title, summary);
    const meta = document.createElement('span');
    meta.className = 'site-search-result-meta';
    meta.textContent = entry.category;
    const arrow = document.createElement('span');
    arrow.className = 'site-search-result-arrow';
    arrow.textContent = '↗';
    link.append(marker, copy, meta, arrow);
    item.append(link);
    return item;
  }

  function render(value) {
    const query = normalize(value).trim();
    const tokens = query.split(/\s+/).filter(Boolean).slice(0, 8);
    const allEntries = staticEntries.concat(journalEntries);
    let matches;

    if (!tokens.length) {
      const preferred = ['SarNi — Personal Life Centre','MyTrip — Group Trip Planner','Projects','Journal & Photos','Government Calendar','About Sarada Sutar'];
      matches = preferred.map(title => allEntries.find(entry => entry.title === title)).filter(Boolean).slice(0, 6);
      section.textContent = 'Popular destinations';
    } else {
      matches = allEntries.map(entry => ({entry, score:scoreEntry(entry, tokens)}))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
        .map(item => item.entry)
        .slice(0, 12);
      section.textContent = 'Matching results';
    }

    results.replaceChildren();
    matches.forEach(entry => results.append(makeResult(entry, tokens)));
    archiveLink.href = new URL('blog/archive.html' + (input.value.trim() ? '?q=' + encodeURIComponent(input.value.trim()) : ''), ROOT).href;
    count.textContent = matches.length ? String(matches.length) + (matches.length === 1 ? ' result' : ' results') : '';

    if (matches.length) {
      status.textContent = journalState === 'loading' ? 'Indexing the full Journal archive · ' + journalEntries.length + ' entries found so far…' : journalState === 'partial' ? 'Some Journal entries are indexed; open the full archive page to retry or continue browsing.' : '';
    } else if (journalState === 'loading') {
      status.textContent = 'Indexing the full Journal archive…';
    } else if (journalState === 'error' && query) {
      status.textContent = 'Journal archive could not be fully indexed just now. Static pages and projects remain searchable.';
    } else if (query) {
      status.textContent = 'No matches found. Try a different keyword.';
    } else {
      status.textContent = 'Search across pages, projects, articles and resources.';
    }
  }

  function openSearch() {
    if (!dialog.open) dialog.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    input.focus();
    loadJournal();
    render(input.value);
  }

  function closeSearch() {
    if (dialog.open) dialog.close();
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.setAttribute('aria-expanded', 'false');
  trigger.addEventListener('click', openSearch);
  dialog.querySelector('.site-search-close').addEventListener('click', closeSearch);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeSearch(); });
  dialog.addEventListener('close', () => { trigger.setAttribute('aria-expanded', 'false'); });
  input.addEventListener('input', () => render(input.value));
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.altKey) {
      event.preventDefault();
      openSearch();
    }
  });
  render('');
})();