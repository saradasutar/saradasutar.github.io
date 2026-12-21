(function () {
  'use strict';

  const defaults = {
    overview: 'Home', calendar: 'Holidays',
    government: 'Downloads', blog: 'Blog',
    visitsAdmin: 'Website visits', noticeAdmin: 'Notice board',
    calendarAdmin: 'Government calendars', blogAdmin: 'Blog & Photos',
    backupAdmin: 'Settings backup', accessAdmin: 'Admin sign-in', layoutAdmin: 'Dashboard layout'
  };
  const $ = id => document.getElementById(id);

  function applyLabels(labels) {
    for (const node of document.querySelectorAll('[data-tab-label]')) {
      const key = node.dataset.tabLabel;
      const label = labels?.[key];
      node.textContent = typeof label === 'string' && label.trim() && label.length <= 32 ? label : defaults[key];
    }
  }

  const editionFolder = './in/Sarada_Sutar_Admin_and_Calendar_Update/calendar-docs/';
  const editions = [
    {id: 'edition:karnataka-2027', name: 'Karnataka', year: 2027, file: 'karnataka-2027'},
    {id: 'edition:delhi-2027', name: 'Delhi / New Delhi', year: 2027, file: 'delhi-2027'}
  ];

  function safeHttps(raw) {
    try {
      const url = new URL(raw);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  async function shareLink(title, url, status, copiedMessage) {
    status.textContent = '';
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({title, url});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = copiedMessage;
    } catch {
      status.textContent = 'Copy this link: ' + url;
    }
  }

  function shareCalendar(file, status) {
    const url = new URL(file.pdf, location.href).href;
    return shareLink(file.name + ' · ' + file.year + ' holiday calendar', url, status, 'Calendar link copied.');
  }

  function showCalendarPreview(file, dialog) {
    const title = file.name + ' · ' + file.year;
    $('calendarPreviewTitle').textContent = title;
    const image = $('calendarPreviewImage');
    image.alt = title + ' calendar preview';
    image.src = file.image;
    $('calendarPreviewOpen').href = file.pdf;
    const download = $('calendarPreviewDownload');
    download.hidden = !file.featured;
    download.href = file.pdf;
    const status = $('calendarPreviewShareStatus');
    status.textContent = '';
    $('calendarPreviewShare').onclick = () => shareCalendar(file, status);
    dialog.showModal();
  }

  function renderCalendarCards(layout, calendars, pdfSettings) {
    const section = $('dashboardCalendarPdfs');
    if (!section) return;
    const list = $('dashboardCalendarCards');
    list.replaceChildren();
    const preview = $('calendarPreview');
    const choices = new Map((pdfSettings?.items || []).map(({id, mode}) => [id, mode]));
    const files = editions.map(({id, name, year, file}) => ({
      id, name, year, pdf: editionFolder + file + '.pdf', image: editionFolder + file + '.webp', featured: true
    }));
    for (const calendar of calendars) {
      const pdf = safeHttps(calendar.pdf);
      const image = safeHttps(layout?.thumbnails?.[calendar.id]);
      if (pdf && image && !files.some(file => new URL(file.pdf, location.href).href === pdf)) files.push({
        id: 'saved:' + calendar.id, name: calendar.title, year: calendar.year,
        pdf, image
      });
    }
    const visible = files.filter(file => choices.get(file.id) !== 'hidden');
    section.hidden = layout?.calendarPreviews === false || pdfSettings?.enabled === false || !visible.length;
    if (section.hidden) return;

    for (const file of visible) {
      const card = document.createElement('article');
      card.className = 'calendar-cover-card';
      const link = document.createElement('a');
      link.className = 'calendar-cover-link';
      link.href = file.pdf;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const cover = document.createElement('span');
      cover.className = 'calendar-cover';
      const icon = document.createElement('span');
      icon.className = 'calendar-cover-type';
      icon.textContent = 'PDF';
      cover.append(icon);
      const hasImage = file.image && choices.get(file.id) !== 'link';
      if (hasImage) {
        const image = document.createElement('img');
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        image.addEventListener('error', () => image.remove(), {once: true});
        image.src = file.image;
        cover.append(image);
      }
      const label = document.createElement('strong');
      label.textContent = file.name;
      const year = document.createElement('small');
      year.textContent = file.year + ' · Open PDF ↗';
      if (hasImage && typeof preview?.showModal === 'function') {
        year.textContent = file.year + ' · Enlarge preview';
        link.setAttribute('aria-haspopup', 'dialog');
        link.addEventListener('click', event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          if (!cover.querySelector('img')) return;
          event.preventDefault();
          showCalendarPreview(file, preview);
        });
      }
      link.append(cover, label, year);
      card.append(link);
      const actions = document.createElement('div');
      actions.className = 'calendar-card-actions';
      if (file.featured) {
        const download = document.createElement('a');
        download.className = 'calendar-cover-download';
        download.href = file.pdf;
        download.download = '';
        download.textContent = 'Download PDF';
        download.setAttribute('aria-label', 'Download ' + file.name + ' ' + file.year + ' PDF');
        actions.append(download);
      }
      const share = document.createElement('button');
      share.type = 'button';
      share.className = 'calendar-share-button';
      share.textContent = 'Share';
      share.setAttribute('aria-label', 'Share ' + file.name + ' ' + file.year + ' calendar');
      const status = document.createElement('p');
      status.className = 'calendar-share-status';
      status.setAttribute('role', 'status');
      share.onclick = () => shareCalendar(file, status);
      actions.append(share);
      card.append(actions, status);
      list.append(card);
    }
  }

  function initAdmin(request) {
    const form = $('dashboardLayoutForm');
    const status = $('dashboardLayoutStatus');
    const names = [...form.querySelectorAll('[data-label-key]')];
    const thumbnailFields = $('layoutThumbnailFields');
    let saved = null;
    let dirty = false;
    let busy = false;
    let generation = 0;

    function load(layout, calendars) {
      generation++;
      saved = layout || null;
      dirty = busy = false;
      form.hidden = !saved;
      thumbnailFields.replaceChildren();
      status.textContent = saved ? '' : 'Publishing layout choices requires Apps Script v1.5.';
      applyLabels(saved?.labels);
      if (!saved) return;
      for (const field of names) field.value = saved.labels[field.dataset.labelKey] || '';
      $('layoutNoticePosition').value = saved.noticePosition;
      $('layoutNoticeMotion').value = saved.noticeMotion;
      $('layoutCalendarPreviews').checked = saved.calendarPreviews;
      for (const calendar of calendars.filter(calendar => calendar.pdf)) {
        const label = document.createElement('label');
        label.textContent = calendar.title + ' thumbnail URL';
        const field = document.createElement('input');
        field.type = 'url';
        field.maxLength = 600;
        field.placeholder = 'https://…';
        field.dataset.calendarId = calendar.id;
        field.value = saved.thumbnails[calendar.id] || '';
        label.append(field);
        thumbnailFields.append(label);
      }
      $('layoutThumbnailOptions').hidden = !thumbnailFields.children.length;
      $('layoutSaveFields').disabled = false;
    }

    form.oninput = () => {
      dirty = true;
      status.textContent = 'Layout changes are ready to publish.';
    };

    form.onsubmit = async event => {
      event.preventDefault();
      if (!saved || busy) return;
      const thumbnails = Object.create(null);
      for (const field of thumbnailFields.querySelectorAll('input')) {
        if (!field.value.trim()) continue;
        const url = safeHttps(field.value.trim());
        if (!url) {
          status.textContent = 'Use a public HTTPS image link.';
          field.focus();
          return;
        }
        thumbnails[field.dataset.calendarId] = url;
      }
      const current = generation;
      const payload = {
        revision: saved.revision,
        labels: {...saved.labels, ...Object.fromEntries(names.map(field => [field.dataset.labelKey, field.value.trim()]))},
        noticePosition: $('layoutNoticePosition').value,
        noticeMotion: $('layoutNoticeMotion').value,
        calendarPreviews: $('layoutCalendarPreviews').checked,
        thumbnails
      };
      busy = $('layoutSaveFields').disabled = true;
      status.textContent = 'Publishing layout…';
      try {
        const result = await request('saveDashboardLayout', payload);
        if (generation !== current) return;
        saved = result;
        applyLabels(saved.labels);
        dirty = false;
        status.textContent = 'Dashboard layout published.';
      } catch (error) {
        if (generation === current) status.textContent = error.message;
      } finally {
        if (generation === current) busy = $('layoutSaveFields').disabled = false;
      }
    };

    return {load, reset: () => load(null, []), hasUnsavedChanges: () => dirty};
  }

  window.SaradaDashboardLayout = {applyLabels, renderCalendarCards, initAdmin, shareLink};
})();
