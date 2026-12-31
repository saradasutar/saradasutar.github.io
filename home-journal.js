(function () {
  'use strict';

  const section = document.getElementById('homeJournal');
  const grid = document.getElementById('homeJournalGrid');
  const emptyState = document.getElementById('homeJournalEmpty');
  if (!section || !grid || !emptyState) return;

  const CACHE_KEY = 'sarada-home-latest-journal-v1';
  const CACHE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
  const MAX_POSTS = 3;
  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
  });

  function plainText(value, limit) {
    const text = String(value || '').replace(/\\s+/g, ' ').trim();
    if (!text) return '';
    return text.length > limit ? text.slice(0, limit - 1).trimEnd() + '…' : text;
  }

  function compactPost(post) {
    if (!post || typeof post !== 'object') return null;
    const slug = plainText(post.slug, 180);
    const title = plainText(post.title, 180);
    if (!slug || !title) return null;
    return {
      slug,
      title,
      category: plainText(post.category || 'Journal', 48),
      publishedAt: plainText(post.publishedAt, 80),
      excerpt: plainText(post.excerpt || post.cover?.caption || post.summary, 190)
    };
  }

  function sortedPosts(posts) {
    return (Array.isArray(posts) ? posts : [])
      .map(compactPost)
      .filter(Boolean)
      .sort((a, b) => {
        const aDate = Date.parse(a.publishedAt) || 0;
        const bDate = Date.parse(b.publishedAt) || 0;
        return bDate - aDate;
      })
      .slice(0, MAX_POSTS);
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function makeCard(post) {
    const article = makeElement('article', 'home-journal-item');
    const link = makeElement('a', 'home-journal-card');
    link.href = './blog/?post=' + encodeURIComponent(post.slug);

    const meta = makeElement('div', 'home-journal-meta');
    if (post.category) meta.append(makeElement('span', 'home-journal-category', post.category));

    const date = new Date(post.publishedAt);
    if (post.publishedAt && Number.isFinite(date.getTime())) {
      const time = makeElement('time', 'home-journal-date', dateFormatter.format(date));
      time.dateTime = post.publishedAt;
      meta.append(time);
    }

    const title = makeElement('h3', '', post.title);
    const summary = makeElement(
      'p',
      'home-journal-excerpt',
      post.excerpt || 'Open this entry to read the full story and view its photographs.'
    );
    const read = makeElement('span', 'home-journal-read', 'Read entry');
    read.setAttribute('aria-hidden', 'true');

    link.append(meta, title, summary, read);
    article.append(link);
    return article;
  }

  function render(posts) {
    const latest = sortedPosts(posts);
    grid.replaceChildren();
    emptyState.hidden = latest.length > 0;
    grid.hidden = latest.length === 0;

    if (latest.length) {
      const fragment = document.createDocumentFragment();
      latest.forEach(post => fragment.append(makeCard(post)));
      grid.append(fragment);
    }

    section.hidden = false;
    section.setAttribute('aria-busy', 'false');
  }

  function readCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!cached || !Array.isArray(cached.posts)) return null;
      if (!Number.isFinite(cached.savedAt) || Date.now() - cached.savedAt > CACHE_MAX_AGE) return null;
      return sortedPosts(cached.posts);
    } catch (_) {
      return null;
    }
  }

  function writeCache(posts) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), posts: sortedPosts(posts) }));
    } catch (_) {
      // Private browsing or storage limits must not affect the journal display.
    }
  }

  async function fetchLatest() {
    const configResponse = await fetch('./india-config.json', { cache: 'no-store' });
    if (!configResponse.ok) throw new Error('Blog configuration unavailable.');
    const config = await configResponse.json();
    const endpoint = config.backendUrl;
    if (!/^https:\\/\\/script\\.google\\.com\\/macros\\/s\\/[A-Za-z0-9_-]+\\/exec$/.test(endpoint || '')) {
      throw new Error('Blog endpoint unavailable.');
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ action: 'blogList', category: '', offset: 0 })
      });
      if (!response.ok) throw new Error('Journal request failed.');
      const result = await response.json();

      if (result.error === 'AUTH_REQUIRED' || result.error === 'Unknown action.') return [];
      if (!result.ok || !result.data) throw new Error('Journal response unavailable.');
      return Array.isArray(result.data.posts) ? result.data.posts : [];
    } finally {
      window.clearTimeout(timeout);
    }
  }

  const cachedPosts = readCache();
  if (cachedPosts) render(cachedPosts);

  fetchLatest()
    .then(posts => {
      const compact = sortedPosts(posts);
      writeCache(compact);
      render(compact);
    })
    .catch(() => {
      // Keep a previously cached public preview visible during temporary outages.
      // With no cache, leave this optional section hidden and keep the rest of the
      // homepage fully usable.
    });
})();
