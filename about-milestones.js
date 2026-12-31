(function () {
  'use strict';

  const section = document.getElementById('milestones');
  const timeline = document.getElementById('milestoneTimeline');
  if (!section || !timeline) return;

  const DATA_URL = './assets/data/milestones.json';
  const CACHE_KEY = 'sarada-public-milestones-v1';
  const CACHE_MAX_AGE = 90 * 24 * 60 * 60 * 1000;
  const MAX_ENTRIES = 40;
  const datePattern = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
  const dateFormat = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
  const monthFormat = new Intl.DateTimeFormat('en-IN', {
    month: 'long', year: 'numeric', timeZone: 'UTC'
  });

  function text(value, limit) {
    if (typeof value !== 'string') return '';
    const result = value.replace(/\s+/g, ' ').trim();
    return result.length > limit ? result.slice(0, limit - 1).trimEnd() + '…' : result;
  }

  function safeDate(value) {
    const raw = text(value, 10);
    const match = datePattern.exec(raw);
    if (!match) return null;
    const year = Number(match[1]);
    const month = match[2] ? Number(match[2]) : null;
    const day = match[3] ? Number(match[3]) : null;
    if (year < 1900 || year > 2200) return null;
    if (month !== null && (month < 1 || month > 12)) return null;
    if (day !== null) {
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      if (day < 1 || day > daysInMonth) return null;
    }
    let label = String(year);
    if (month !== null && day === null) {
      label = monthFormat.format(new Date(Date.UTC(year, month - 1, 1)));
    } else if (month !== null && day !== null) {
      label = dateFormat.format(new Date(Date.UTC(year, month - 1, day)));
    }
    return {raw, label, sort: raw};
  }

  function safeLink(value) {
    const candidate = text(value, 1000);
    if (!candidate) return null;
    try {
      const parsed = new URL(candidate, window.location.href);
      if (parsed.protocol !== 'https:') return null;
      return parsed.href;
    } catch (_) {
      return null;
    }
  }

  function cleanEntry(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const title = text(item.title, 150);
    const description = text(item.description, 650);
    const date = safeDate(item.date);
    if (!title || !description || !date) return null;

    const category = text(item.category || 'Milestone', 48);
    const image = safeLink(item.image);
    const imageAlt = text(item.imageAlt, 220);
    const url = safeLink(item.url);
    const urlLabel = text(item.urlLabel || 'Learn more', 60);
    const width = Number(item.imageWidth);
    const height = Number(item.imageHeight);

    return {
      title, description, category, date,
      image: image && imageAlt ? image : '',
      imageAlt: image && imageAlt ? imageAlt : '',
      imageWidth: Number.isFinite(width) && width >= 100 && width <= 2400 ? Math.round(width) : 720,
      imageHeight: Number.isFinite(height) && height >= 100 && height <= 2400 ? Math.round(height) : 480,
      url: url || '',
      urlLabel
    };
  }

  function cleanEntries(items) {
    return (Array.isArray(items) ? items : [])
      .map(cleanEntry)
      .filter(Boolean)
      .sort((a, b) => b.date.sort.localeCompare(a.date.sort))
      .slice(0, MAX_ENTRIES);
  }

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function render(entries) {
    const safeEntries = cleanEntries(entries);
    timeline.replaceChildren();
    if (!safeEntries.length) {
      section.hidden = true;
      return;
    }

    const fragment = document.createDocumentFragment();
    safeEntries.forEach((entry, index) => {
      const item = element('li', 'milestone-entry');
      const date = element('time', 'milestone-date', entry.date.label);
      date.dateTime = entry.date.raw;

      const card = element('article', 'milestone-card');
      const content = element('div', 'milestone-copy');
      const meta = element('div', 'milestone-meta');
      meta.append(element('span', 'milestone-category', entry.category));
      meta.append(element('span', 'milestone-sequence', String(index + 1).padStart(2, '0')));
      const heading = entry.url ? element('a', 'milestone-title-link', entry.title) : element('h3', 'milestone-title', entry.title);

      if (entry.url) {
        heading.href = entry.url;
        if (new URL(entry.url).origin !== window.location.origin) {
          heading.target = '_blank';
          heading.rel = 'noopener noreferrer';
        }
      }
      const description = element('p', 'milestone-description', entry.description);
      content.append(meta, heading, description);

      if (entry.url) {
        const link = element('a', 'milestone-more', entry.urlLabel + ' ↗');
        link.href = entry.url;
        if (new URL(entry.url).origin !== window.location.origin) {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        content.append(link);
      }

      card.append(content);
      if (entry.image) {
        const figure = element('figure', 'milestone-photo');
        const image = element('img');
        image.src = entry.image;
        image.alt = entry.imageAlt;
        image.width = entry.imageWidth;
        image.height = entry.imageHeight;
        image.loading = 'lazy';
        image.decoding = 'async';
        figure.append(image);
        card.append(figure);
      }
      item.append(date, card);
      fragment.append(item);
    });
    timeline.append(fragment);
    section.hidden = false;
  }

  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!saved || !Array.isArray(saved.entries) ||
          !Number.isFinite(saved.savedAt) ||
          Date.now() - saved.savedAt > CACHE_MAX_AGE) return null;
      return cleanEntries(saved.entries);
    } catch (_) {
      return null;
    }
  }

  function saveCache(entries) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        entries: cleanEntries(entries)
      }));
    } catch (_) {
      // Storage restrictions do not block the public About page.
    }
  }

  const cached = readCache();
  if (cached) render(cached);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);
  fetch(DATA_URL, {cache: 'no-store', signal: controller.signal})
    .then(response => {
      if (!response.ok) throw new Error('Milestones unavailable.');
      return response.json();
    })
    .then(data => {
      if (!data || data.schemaVersion !== 1 || !Array.isArray(data.milestones)) {
        throw new Error('Milestone data format is invalid.');
      }
      const entries = cleanEntries(data.milestones);
      saveCache(entries);
      render(entries);
    })
    .catch(() => {
      // Previously viewed entries remain available from local storage when offline.
      // With no saved entries, keep the optional section hidden.
    })
    .finally(() => window.clearTimeout(timeout));
})();
