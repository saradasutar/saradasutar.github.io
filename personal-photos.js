(function () {
  'use strict';

  const scriptUrl = document.currentScript && document.currentScript.src;
  const root = scriptUrl ? new URL('./', scriptUrl) : new URL('./', location.href);
  const manifestUrl = new URL('assets/photos/gallery.json', root);
  const allowedImage = /^assets\/photos\/[a-z0-9][a-z0-9._-]*\.(?:webp|avif|jpe?g|png)$/i;

  function text(value, max) {
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
  }

  function imageUrl(path) {
    const value = text(path, 240);
    if (!allowedImage.test(value)) return null;
    const url = new URL(value, root);
    return url.origin === root.origin ? url : null;
  }

  function creditNode(parent, credit, creditUrl) {
    const name = text(credit, 100);
    const href = text(creditUrl, 500);
    if (!name) return;
    parent.append(document.createTextNode(' · '));
    if (/^https:\/\//i.test(href)) {
      const link = document.createElement('a');
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = name;
      parent.append(link);
    } else {
      parent.append(document.createTextNode(name));
    }
  }

  function applyProfile(profile) {
    if (!profile || typeof profile !== 'object') return;
    const url = imageUrl(profile.image);
    const alt = text(profile.alt, 240);
    if (!url || !alt) return;

    document.querySelectorAll('[data-personal-photo-profile]').forEach(img => {
      const probe = new Image();
      probe.onload = () => {
        img.src = url.href;
        img.alt = alt;
        const caption = img.closest('figure')?.querySelector('[data-personal-photo-caption]');
        if (!caption) return;
        caption.replaceChildren();
        caption.append(document.createTextNode(text(profile.caption, 180) || 'Personal photograph'));
        creditNode(caption, profile.credit, profile.creditUrl);
      };
      probe.onerror = () => {};
      probe.src = url.href;
    });
  }

  function renderGallery(entries) {
    const cards = (Array.isArray(entries) ? entries : [])
      .filter(item => item && typeof item === 'object' && imageUrl(item.image) && text(item.alt, 240) && text(item.title, 120))
      .slice(0, 24);
    if (!cards.length) return;

    document.querySelectorAll('[data-personal-gallery]').forEach(section => {
      const grid = section.querySelector('[data-personal-photo-grid]');
      if (!grid) return;
      const fragment = document.createDocumentFragment();
      cards.forEach(item => {
        const url = imageUrl(item.image);
        const figure = document.createElement('figure');
        const img = document.createElement('img');
        img.src = url.href;
        img.alt = text(item.alt, 240);
        img.loading = 'lazy';
        img.decoding = 'async';
        const caption = document.createElement('figcaption');
        const heading = document.createElement('strong');
        heading.textContent = text(item.title, 120);
        caption.append(heading);
        const description = text(item.caption, 300);
        if (description) {
          const note = document.createElement('span');
          note.textContent = description;
          caption.append(note);
        }
        const location = [text(item.location, 90), text(item.year, 4)].filter(Boolean).join(' · ');
        if (location) {
          const meta = document.createElement('span');
          meta.className = 'photo-location';
          meta.textContent = location;
          caption.append(meta);
        }
        creditNode(caption, item.credit, item.creditUrl);
        figure.append(img, caption);
        fragment.append(figure);
      });
      grid.replaceChildren(fragment);
      section.hidden = false;
    });
  }

  async function init() {
    try {
      const response = await fetch(manifestUrl, {cache:'no-cache'});
      if (!response.ok) return;
      const data = await response.json();
      if (!data || data.version !== 1) return;
      applyProfile(data.profile);
      renderGallery(data.photos);
    } catch (_) {
      // The public site keeps its credited fallback images when the photo data is unavailable.
    }
  }

  init();
})();
