(function () {
  'use strict';

  let loading;
  const isoInIndia = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const readableDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
  });
  const monthName = new Intl.DateTimeFormat('en-IN', {timeZone: 'UTC', month: 'long'});
  const day = 86400000;

  function today() {
    const parts = Object.fromEntries(isoInIndia.formatToParts(new Date()).map(part => [part.type, part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  function formatDate(key) {
    return readableDate.format(new Date(key + 'T00:00:00Z'));
  }

  const DYNAMIC_CACHE_KEY = 'sarada-public-holiday-editions-v1';
  const DYNAMIC_CACHE_AGE = 14 * day;

  function readDynamicCache() {
    try {
      const item = JSON.parse(localStorage.getItem(DYNAMIC_CACHE_KEY) || 'null');
      return item && Number.isFinite(item.savedAt) && Date.now() - item.savedAt < DYNAMIC_CACHE_AGE
        && Array.isArray(item.editions) ? item.editions : null;
    } catch (_) {
      return [];
    }
  }

  function validDynamicEdition(item) {
    return item && typeof item === 'object'
      && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.office || '')
      && Number.isInteger(item.year) && item.year >= 2000 && item.year <= 2100
      && typeof item.shortName === 'string' && item.shortName.trim()
      && Array.isArray(item.holidays) && Array.isArray(item.restricted);
  }

  function mergeEditions(base, dynamic) {
    const result = new Map();
    base.forEach(item => result.set(item.office + '|' + item.year, item));
    dynamic.filter(validDynamicEdition).forEach(item => {
      result.set(item.office + '|' + item.year, {...item, dynamic:true});
    });
    return [...result.values()].sort((a,b) => a.year - b.year || a.shortName.localeCompare(b.shortName));
  }

  async function loadDynamicEditions() {
    try {
      const configResponse = await fetch('./india-config.json', {cache:'no-store'});
      if (!configResponse.ok) return null;
      const config = await configResponse.json();
      const endpoint = config.backendUrl;
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint || '')) return null;
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 1600);
      try {
        const response = await fetch(endpoint, {
          method:'POST',
          headers:{'Content-Type':'text/plain;charset=utf-8'},
          credentials:'omit',
          cache:'no-store',
          signal:controller.signal,
          body:JSON.stringify({action:'public'})
        });
        if (!response.ok) return null;
        const result = await response.json();
        if (!result.ok || !Array.isArray(result.data?.holidayEditions)) return null;
        const editions = result.data.holidayEditions.filter(validDynamicEdition);
        try { localStorage.setItem(DYNAMIC_CACHE_KEY, JSON.stringify({savedAt:Date.now(),editions})); } catch (_) {}
        return editions;
      } finally {
        window.clearTimeout(timer);
      }
    } catch (_) {
      return null;
    }
  }

  function load() {
    if (!loading) {
      loading = fetch('./calendar-editions.json?v=1').then(async response => {
        if (!response.ok) throw Error('Calendar editions are unavailable.');
        const editions = await response.json();
        if (!Array.isArray(editions) || !editions.length) throw Error('Calendar editions are unavailable.');
        const cached = readDynamicCache();
        if (cached !== null) {
          // A recent local snapshot keeps the calendar responsive. Refresh it in
          // the background for the next visit; the Admin publish action also
          // writes its new edition into this same cache on the current browser.
          loadDynamicEditions().catch(() => {});
          return mergeEditions(editions, cached);
        }
        const dynamic = await loadDynamicEditions();
        return mergeEditions(editions, dynamic || []);
      }).catch(error => {
        loading = undefined;
        throw error;
      });
    }
    return loading;
  }

  function bindSelection(office, year, editions, update) {
    const params = new URLSearchParams(location.search);
    const offices = new Map(editions.map(item => [item.office, item.displayName || item.shortName]));
    for (const [id, name] of offices) office.add(new Option(name, id));
    if (offices.has(params.get('office'))) office.value = params.get('office');
    office.disabled = year.disabled = false;

    function setYears(preferred) {
      const years = editions.filter(item => item.office === office.value).map(item => item.year).sort((a, b) => b - a);
      year.replaceChildren(...years.map(value => new Option(String(value), String(value))));
      if (years.includes(Number(preferred))) year.value = preferred;
    }

    function notify() {
      const edition = editions.find(item => item.office === office.value && item.year === Number(year.value));
      if (edition) update(edition);
    }

    office.addEventListener('change', () => {
      setYears(year.value);
      notify();
    });
    year.addEventListener('change', notify);
    setYears(params.get('year') || today().slice(0, 4));
    notify();
  }

  function editionLink(path, edition, hash) {
    const url = new URL(path, location.href);
    url.searchParams.set('office', edition.office);
    url.searchParams.set('year', edition.year);
    url.hash = hash;
    return url.href;
  }

  function upcomingHolidays(editions, office, asOf = today()) {
    const holidays = editions.filter(item => item.office === office).flatMap(item => item.holidays)
      .filter(holiday => holiday.date >= asOf).sort((a, b) => a.date.localeCompare(b.date));
    const dates = new Map();
    for (const holiday of holidays) {
      if (!dates.has(holiday.date)) dates.set(holiday.date, {date: holiday.date, names: [], provisional: false});
      const entry = dates.get(holiday.date);
      entry.names.push(holiday.name);
      entry.provisional ||= Boolean(holiday.moon);
    }
    return [...dates.values()].map(entry => ({
      ...entry,
      daysAway: Math.round((Date.parse(entry.date) - Date.parse(asOf)) / day)
    }));
  }

  function dateLink(path, office, date, kind = 'all') {
    const url = new URL(path, location.href);
    url.searchParams.set('office', office);
    url.searchParams.set('date', date);
    if (kind !== 'all') url.searchParams.set('show', kind);
    url.hash = 'calendar';
    return url.href;
  }

  function validDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key || '')) return false;
    const date = new Date(key + 'T00:00:00Z');
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === key;
  }

  function allDayDates(date) {
    const nextDate = new Date(Date.parse(date) + day).toISOString().slice(0, 10);
    return [date.replaceAll('-', ''), nextDate.replaceAll('-', '')];
  }

  function eventDescription(holiday, edition) {
    const kind = holiday.kind === 'closed' ? 'Closed holiday.' : 'Restricted holiday. Confirm approval with your office.';
    return edition.shortName + ' · ' + kind + (holiday.moon ? ' The date may change with moon sighting.' : '');
  }

  function googleEventLink(holiday, edition) {
    const url = new URL('https://calendar.google.com/calendar/render');
    url.search = new URLSearchParams({
      action: 'TEMPLATE',
      text: holiday.name,
      dates: allDayDates(holiday.date).join('/'),
      details: eventDescription(holiday, edition) + '\n' + dateLink('./', edition.office, holiday.date, holiday.kind)
    });
    return url.href;
  }

  function eventFile(holiday, edition) {
    function escape(value) {
      return value.replaceAll('\\', '\\\\').replace(/\r?\n/g, '\\n').replace(/[;,]/g, '\\$&');
    }

    function fold(line) {
      const encoder = new TextEncoder();
      const segments = [''];
      let bytes = 0;
      for (const character of line) {
        const size = encoder.encode(character).length;
        if (bytes + size > 75) {
          segments.push(' ');
          bytes = 1;
        }
        segments[segments.length - 1] += character;
        bytes += size;
      }
      return segments.join('\r\n');
    }

    const compact = date => date.replaceAll('-', '');
    const [start, end] = allDayDates(holiday.date);
    const eventId = holiday.id || 'restricted-' + holiday.date + '-' +
      holiday.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const description = eventDescription(holiday, edition);
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sarada Sutar//Government calendar editions//EN',
      'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + edition.office + '-' + edition.year + '-' + eventId + '@saradasutar.github.io',
      'DTSTAMP:' + compact(edition.updated || edition.year + '-01-01') + 'T000000Z',
      'DTSTART;VALUE=DATE:' + start, 'DTEND;VALUE=DATE:' + end,
      'SUMMARY:' + escape(holiday.name), 'DESCRIPTION:' + escape(description),
      'URL:' + new URL((holiday.amended && edition.revisionUrl) || edition.sourceUrl, location.href).href,
      'END:VEVENT', 'END:VCALENDAR'
    ].map(fold).join('\r\n') + '\r\n';
  }

  function events(edition, kind) {
    const closed = kind === 'restricted' ? [] : edition.holidays.map(event => ({...event, kind: 'closed'}));
    const restricted = kind === 'closed' ? [] : edition.restricted.map(event => ({...event, kind: 'restricted'}));
    return [...closed, ...restricted].sort((a, b) => a.date.localeCompare(b.date));
  }

  function annualFile(edition) {
    const compact = value => String(value).replaceAll('-', '');
    function escape(value) {
      return String(value || '')
        .replace(/\\/g, '\\\\')
        .replace(/\r?\n/g, '\\n')
        .replace(/[;,]/g, character => '\\' + character);
    }
    function fold(line) {
      const encoder = new TextEncoder();
      const pieces = [];
      let part = '', bytes = 0;
      for (const character of line) {
        const size = encoder.encode(character).length;
        if (bytes + size > 75) {
          pieces.push(part);
          part = ' ' + character;
          bytes = size + 1;
        } else {
          part += character;
          bytes += size;
        }
      }
      pieces.push(part);
      return pieces.join('\r\n');
    }
    const stamp = compact(edition.updated || edition.year + '-01-01') + 'T000000Z';
    const source = edition.sourceUrl || new URL('./govt-calendar.html', location.href).href;
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sarada Sutar//Holiday Calendar Studio//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + escape(edition.shortName + ' ' + edition.year + ' holidays')
    ];
    for (const holiday of events(edition, 'all')) {
      const [start, end] = allDayDates(holiday.date);
      const id = holiday.id || (holiday.kind + '-' + holiday.date + '-' + slugCalendar_(holiday.name));
      const description = eventDescription(holiday, edition);
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + edition.office + '-' + edition.year + '-' + id + '@saradasutar.github.io',
        'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + start,
        'DTEND;VALUE=DATE:' + end,
        'SUMMARY:' + escape(holiday.name),
        'DESCRIPTION:' + escape(description),
        'URL:' + source,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  function slugCalendar_(value) {
    return String(value || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  }

  function feedLink(edition, annual = false) {
    const file = edition.office + (annual ? '-' + edition.year : '');
    return new URL('./calendar-feeds/' + file + '.ics', location.href).href;
  }

  function renderSources(element, edition) {
    function link(url, label) {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = label + ' ↗';
      return anchor;
    }

    const notes = document.createElement('p');
    notes.textContent = (edition.updated ? 'Edition updated ' + formatDate(edition.updated) + '. ' : '') +
      'Confirm your office order. * Dates may change with moon sighting.';
    element.replaceChildren();
    if (edition.sourceUrl && /^https:\/\//i.test(edition.sourceUrl)) {
      element.append(link(edition.sourceUrl, edition.sourceLabel || 'Official source'));
    } else if (edition.sourceLabel) {
      const source = document.createElement('span');
      source.textContent = edition.sourceLabel;
      element.append(source);
    }
    if (edition.revisionUrl && /^https:\/\//i.test(edition.revisionUrl)) element.append(link(edition.revisionUrl, 'Amendment'));
    element.append(notes);
  }

  window.SaradaEditions = {today, formatDate, monthName, load, bindSelection, editionLink,
    upcomingHolidays, dateLink, validDate, eventFile, googleEventLink, events, annualFile, feedLink, renderSources};
})();
