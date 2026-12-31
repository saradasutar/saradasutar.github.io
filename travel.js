(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const grid = $('travelGrid');
  const input = $('travelSearch');
  const status = $('travelStatus');
  const count = $('travelCount');
  const more = $('travelMore');
  const retry = $('travelRetry');
  const countryFilter = $('travelCountry');
  const regionFilter = $('travelRegion');
  const cityFilter = $('travelCity');
  const clearFilters = $('travelClearFilters');
  const filterHint = $('travelFilterHint');
  if (!grid || !input || !status || !count || !more || !retry
      || !countryFilter || !regionFilter || !cityFilter || !clearFilters || !filterHint) return;

  const PAGE_SIZE = 24;
  const dateFormat = new Intl.DateTimeFormat('en-IN', {
    day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Kolkata'
  });
  let endpoint = '';
  let nextOffset = 0;
  let hasMore = true;
  let loading = false;
  let loadedPages = 0;
  const stories = new Map();

  function clean(value, limit) {
    const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return text.length > limit ? text.slice(0, limit - 1).trimEnd() + '…' : text;
  }

  function photoData(photo) {
    if (!photo || typeof photo !== 'object') return '';
    const data = String(photo.data || '');
    return data.length <= 9000000 && /^[A-Za-z0-9+/]+={0,2}$/.test(data) ? data : '';
  }

  function normalise(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const slug = clean(raw.slug, 180);
    const title = clean(raw.title, 180);
    if (!slug || !title) return null;
    const photos = Array.isArray(raw.photos) ? raw.photos : [];
    const cover = raw.cover || photos.find(photo => photoData(photo)) || null;
    const rawLocation = raw.location && typeof raw.location === 'object' ? raw.location : {};
    const location = {
      country: clean(rawLocation.country || '', 80),
      region: clean(rawLocation.region || '', 80),
      city: clean(rawLocation.city || '', 80)
    };
    const place = [location.city, location.region, location.country].filter(Boolean).join(', ');
    return {
      slug,
      title,
      publishedAt: clean(raw.publishedAt || '', 80),
      excerpt: clean(raw.excerpt || (cover && cover.caption) || raw.summary || '', 280),
      location,
      place,
      cover: cover && photoData(cover) ? {
        data: photoData(cover),
        alt: clean(cover.alt || title, 220),
        caption: clean(cover.caption || '', 260)
      } : null
    };
  }

  function formatDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? dateFormat.format(date) : '';
  }

  function createCard(story) {
    const card = document.createElement('article');
    card.className = 'travel-card';

    const link = document.createElement('a');
    link.className = 'travel-card-link';
    link.href = './blog/?post=' + encodeURIComponent(story.slug);
    link.setAttribute('aria-label', 'Read photo story: ' + story.title);

    const media = document.createElement('div');
    media.className = 'travel-card-media';
    if (story.cover && story.cover.data) {
      const img = document.createElement('img');
      img.src = 'data:image/jpeg;base64,' + story.cover.data;
      img.alt = story.cover.alt || story.title;
      img.loading = 'lazy';
      img.decoding = 'async';
      media.append(img);
    } else {
      const placeholder = document.createElement('span');
      placeholder.className = 'travel-card-placeholder';
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.textContent = '✧';
      media.append(placeholder);
    }

    const body = document.createElement('div');
    body.className = 'travel-card-body';
    const meta = document.createElement('div');
    meta.className = 'travel-card-meta';
    const category = document.createElement('span');
    category.textContent = 'PHOTO STORY';
    meta.append(category);
    const dateText = formatDate(story.publishedAt);
    if (dateText) {
      const time = document.createElement('time');
      time.dateTime = story.publishedAt;
      time.textContent = dateText;
      meta.append(time);
    }

    const title = document.createElement('h3');
    title.textContent = story.title;
    body.append(meta, title);
    if (story.place) {
      const place = document.createElement('p');
      place.className = 'travel-card-location';
      place.textContent = story.place;
      body.append(place);
    }
    if (story.excerpt) {
      const excerpt = document.createElement('p');
      excerpt.textContent = story.excerpt;
      body.append(excerpt);
    }
    const read = document.createElement('span');
    read.className = 'travel-card-read';
    read.textContent = 'Open photo story ↗';
    body.append(read);
    link.append(media, body);
    card.append(link);
    return card;
  }

  function uniquePlaces(values) {
    const seen = new Map();
    values.filter(Boolean).forEach(value => {
      const key = value.toLocaleLowerCase('en-IN');
      if (!seen.has(key)) seen.set(key, value);
    });
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'en-IN'));
  }

  function setOptions(select, label, values, selected) {
    const options = [new Option(label, ''), ...values.map(value => new Option(value, value))];
    select.replaceChildren(...options);
    select.value = values.includes(selected) ? selected : '';
    select.disabled = values.length === 0;
  }

  function updateDestinationFilters(all) {
    const previous = {
      country: countryFilter.value,
      region: regionFilter.value,
      city: cityFilter.value
    };
    const countries = uniquePlaces(all.map(story => story.location.country));
    setOptions(countryFilter, 'All countries', countries, previous.country);

    const country = countryFilter.value;
    const inCountry = all.filter(story => !country || story.location.country === country);
    const regions = uniquePlaces(inCountry.map(story => story.location.region));
    setOptions(regionFilter, 'All states / regions', regions, previous.region);

    const region = regionFilter.value;
    const inRegion = inCountry.filter(story => !region || story.location.region === region);
    const cities = uniquePlaces(inRegion.map(story => story.location.city));
    setOptions(cityFilter, 'All cities / places', cities, previous.city);

    const tagged = all.filter(story => story.place).length;
    filterHint.textContent = tagged
      ? 'Filter by destinations recorded on each photo story.'
      : 'Destination filters will populate when Country, State / region and City are added to photo stories in Admin.';
    clearFilters.disabled = !input.value && !country && !region && !cityFilter.value;
  }

  function render() {
    const all = Array.from(stories.values());
    updateDestinationFilters(all);
    const country = countryFilter.value;
    const region = regionFilter.value;
    const city = cityFilter.value;
    const query = input.value.trim().toLocaleLowerCase('en-IN');
    const filtered = all.filter(story => {
      if (country && story.location.country !== country) return false;
      if (region && story.location.region !== region) return false;
      if (city && story.location.city !== city) return false;
      const searchable = [
        story.title, story.excerpt, story.cover && story.cover.caption,
        story.location.country, story.location.region, story.location.city
      ].filter(Boolean).join(' ').toLocaleLowerCase('en-IN');
      return !query || searchable.includes(query);
    });

    grid.replaceChildren();
    filtered.forEach(story => grid.append(createCard(story)));
    const hasFilter = Boolean(query || country || region || city);
    count.textContent = hasFilter
      ? filtered.length + ' matching ' + (filtered.length === 1 ? 'story' : 'stories') + ' · ' + all.length + ' loaded'
      : all.length + (all.length === 1 ? ' photo story' : ' photo stories');

    more.hidden = !hasMore || loading;
    if (hasFilter && !filtered.length) {
      status.textContent = hasMore
        ? 'No matches in the loaded stories. Load more or clear the filters to explore the full collection.'
        : 'No photo stories match these filters. Try a different destination or clear the filters.';
    } else if (loading) {
      status.textContent = 'Loading more photo stories…';
    } else if (!all.length && !hasMore) {
      status.textContent = 'No photo stories have been published yet. New entries in the Journal’s Photos category will appear here automatically.';
    } else if (hasMore) {
      status.textContent = 'Showing the latest loaded photo stories. Load more to explore older entries.';
    } else {
      status.textContent = 'You’re viewing all published photo stories.';
    }
    clearFilters.disabled = !hasFilter;
  }

  async function configure() {
    const response = await fetch('./india-config.json', {cache:'no-store'});
    if (!response.ok) throw new Error('The Journal configuration is unavailable.');
    const config = await response.json();
    const url = config.backendUrl;
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url || '')) {
      throw new Error('The Journal service is not configured.');
    }
    endpoint = url;
  }

  async function fetchPage(offset) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(endpoint, {
        method:'POST',
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        credentials:'omit',
        cache:'no-store',
        signal:controller.signal,
        body:JSON.stringify({action:'blogList', category:'Photos', offset})
      });
      if (!response.ok) throw new Error('The photo stories could not be loaded.');
      const result = await response.json();
      if (result.error === 'AUTH_REQUIRED' || result.error === 'Unknown action.') {
        return {posts:[], nextOffset:null};
      }
      if (!result.ok || !result.data) throw new Error('The Journal response was not valid.');
      return result.data;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function loadNext() {
    if (loading || !hasMore) return;
    loading = true;
    retry.hidden = true;
    more.hidden = true;
    status.textContent = 'Loading photo stories…';
    try {
      if (!endpoint) await configure();
      const data = await fetchPage(nextOffset);
      const posts = Array.isArray(data.posts) ? data.posts : [];
      posts.map(normalise).filter(Boolean).forEach(story => stories.set(story.slug, story));
      loadedPages += 1;
      const next = data.nextOffset;
      hasMore = next !== null && next !== undefined && next !== '' && String(next) !== String(nextOffset);
      nextOffset = hasMore ? next : null;
      loading = false;
      render();
    } catch (_) {
      loading = false;
      status.textContent = 'Photo stories are temporarily unavailable. Please try again.';
      retry.hidden = false;
    } finally {
      more.hidden = !hasMore || !retry.hidden;
    }
  }

  input.addEventListener('input', render);
  countryFilter.addEventListener('change', () => { regionFilter.value = ''; cityFilter.value = ''; render(); });
  regionFilter.addEventListener('change', () => { cityFilter.value = ''; render(); });
  cityFilter.addEventListener('change', render);
  clearFilters.addEventListener('click', () => {
    input.value = '';
    countryFilter.value = '';
    regionFilter.value = '';
    cityFilter.value = '';
    render();
  });
  more.addEventListener('click', loadNext);
  retry.addEventListener('click', loadNext);
  loadNext();
})();