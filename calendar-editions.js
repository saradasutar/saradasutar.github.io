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

  function load() {
    if (!loading) {
      loading = fetch('./calendar-editions.json?v=1').then(async response => {
        if (!response.ok) throw Error('Calendar editions are unavailable.');
        const editions = await response.json();
        if (!Array.isArray(editions) || !editions.length) throw Error('Calendar editions are unavailable.');
        return editions;
      }).catch(error => {
        loading = undefined;
        throw error;
      });
    }
    return loading;
  }

  function bindSelection(office, year, editions, update) {
    const params = new URLSearchParams(location.search);
    const offices = new Map(editions.map(item => [item.office, item.shortName]));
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
    element.replaceChildren(link(edition.sourceUrl, edition.sourceLabel));
    if (edition.revisionUrl) element.append(link(edition.revisionUrl, 'Bakrid amendment'));
    element.append(notes);
  }

  window.SaradaEditions = {today, formatDate, monthName, load, bindSelection, editionLink,
    upcomingHolidays, dateLink, validDate, eventFile, googleEventLink, events, feedLink, renderSources};
})();
