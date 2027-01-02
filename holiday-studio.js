(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const MAX_ROWS = 180;
  let request = null;
  let onDirty = null;
  let backendReady = false;
  let savedRecords = [];
  let rows = [];
  let currentOffice = '';
  let dirty = false;
  let previewData = null;
  let busy = false;
  let lastUploadedA4 = '';
  let lastUploadedA3 = '';

  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const shortMonths = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthDays = [31,28,31,30,31,30,31,31,30,31,30,31];

  const STATES = [["Andhra Pradesh","andhra-pradesh"],["Arunachal Pradesh","arunachal-pradesh"],["Assam","assam"],["Bihar","bihar"],["Chhattisgarh","chhattisgarh"],["Goa","goa"],["Gujarat","gujarat"],["Haryana","haryana"],["Himachal Pradesh","himachal-pradesh"],["Jharkhand","jharkhand"],["Karnataka","karnataka"],["Kerala","kerala"],["Madhya Pradesh","madhya-pradesh"],["Maharashtra","maharashtra"],["Manipur","manipur"],["Meghalaya","meghalaya"],["Mizoram","mizoram"],["Nagaland","nagaland"],["Odisha","odisha"],["Punjab","punjab"],["Rajasthan","rajasthan"],["Sikkim","sikkim"],["Tamil Nadu","tamil-nadu"],["Telangana","telangana"],["Tripura","tripura"],["Uttar Pradesh","uttar-pradesh"],["Uttarakhand","uttarakhand"],["West Bengal","west-bengal"]];
  const UNION_TERRITORIES = [["Andaman and Nicobar Islands","andaman-and-nicobar-islands"],["Chandigarh","chandigarh"],["Dadra and Nagar Haveli and Daman and Diu","dadra-and-nagar-haveli-and-daman-and-diu"],["Delhi (NCT)","delhi"],["Jammu and Kashmir","jammu-and-kashmir"],["Ladakh","ladakh"],["Lakshadweep","lakshadweep"],["Puducherry","puducherry"]];
  const JURISDICTIONS = [...STATES, ...UNION_TERRITORIES].map(([name, slug]) => ({name, slug}));

  function populateJurisdictionPresets() {
    const select = $('holidayJurisdictionPreset');
    const stateGroup = document.createElement('optgroup');
    stateGroup.label = 'States';
    stateGroup.add(new Option("Andhra Pradesh","andhra-pradesh"));
    stateGroup.add(new Option("Arunachal Pradesh","arunachal-pradesh"));
    stateGroup.add(new Option("Assam","assam"));
    stateGroup.add(new Option("Bihar","bihar"));
    stateGroup.add(new Option("Chhattisgarh","chhattisgarh"));
    stateGroup.add(new Option("Goa","goa"));
    stateGroup.add(new Option("Gujarat","gujarat"));
    stateGroup.add(new Option("Haryana","haryana"));
    stateGroup.add(new Option("Himachal Pradesh","himachal-pradesh"));
    stateGroup.add(new Option("Jharkhand","jharkhand"));
    stateGroup.add(new Option("Karnataka","karnataka"));
    stateGroup.add(new Option("Kerala","kerala"));
    stateGroup.add(new Option("Madhya Pradesh","madhya-pradesh"));
    stateGroup.add(new Option("Maharashtra","maharashtra"));
    stateGroup.add(new Option("Manipur","manipur"));
    stateGroup.add(new Option("Meghalaya","meghalaya"));
    stateGroup.add(new Option("Mizoram","mizoram"));
    stateGroup.add(new Option("Nagaland","nagaland"));
    stateGroup.add(new Option("Odisha","odisha"));
    stateGroup.add(new Option("Punjab","punjab"));
    stateGroup.add(new Option("Rajasthan","rajasthan"));
    stateGroup.add(new Option("Sikkim","sikkim"));
    stateGroup.add(new Option("Tamil Nadu","tamil-nadu"));
    stateGroup.add(new Option("Telangana","telangana"));
    stateGroup.add(new Option("Tripura","tripura"));
    stateGroup.add(new Option("Uttar Pradesh","uttar-pradesh"));
    stateGroup.add(new Option("Uttarakhand","uttarakhand"));
    stateGroup.add(new Option("West Bengal","west-bengal"));
    const utGroup = document.createElement('optgroup');
    utGroup.label = 'Union Territories';
    utGroup.add(new Option("Andaman and Nicobar Islands","andaman-and-nicobar-islands"));
    utGroup.add(new Option("Chandigarh","chandigarh"));
    utGroup.add(new Option("Dadra and Nagar Haveli and Daman and Diu","dadra-and-nagar-haveli-and-daman-and-diu"));
    utGroup.add(new Option("Delhi (NCT)","delhi"));
    utGroup.add(new Option("Jammu and Kashmir","jammu-and-kashmir"));
    utGroup.add(new Option("Ladakh","ladakh"));
    utGroup.add(new Option("Lakshadweep","lakshadweep"));
    utGroup.add(new Option("Puducherry","puducherry"));
    select.replaceChildren(new Option('Choose a State / UT…',''), new Option('Custom location (enter below)','custom'), stateGroup, utGroup);
  }

  function applyJurisdictionDefaults() {
    const chosen = JURISDICTIONS.find(item => item.slug === $('holidayJurisdictionPreset').value);
    const type = $('holidayGovernmentType').value === 'state' ? 'state' : 'central';
    const location = chosen ? chosen.name : $('holidayLocation').value.trim();
    if (chosen) {
      $('holidayLocation').value = chosen.name;
      $('holidayOfficeTitle').value = type === 'state'
        ? chosen.name.toUpperCase() + ' STATE GOVERNMENT OFFICES'
        : 'CENTRAL GOVERNMENT OFFICES IN ' + chosen.name.toUpperCase();
    }
    if (location) $('holidayOfficeCode').value = (chosen ? chosen.slug : slug(location) || 'custom-location') + '-' + type;
    currentOffice = '';
    setDirty(true);
  }

  function restoreJurisdictionControls(edition) {
    const office = String(edition.office || '');
    const type = edition.jurisdictionType === 'state' || /-state$/.test(office) ? 'state' : 'central';
    $('holidayGovernmentType').value = type;
    const base = office.replace(/-(central|state)$/, '');
    const match = JURISDICTIONS.find(item => item.slug === base)
      || JURISDICTIONS.find(item => item.name.toLowerCase() === String(edition.shortName || '').toLowerCase());
    $('holidayJurisdictionPreset').value = match ? match.slug : 'custom';
  }


  function setStatus(message, isError) {
    const el = $('holidayStudioStatus');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('is-error', Boolean(isError));
    el.classList.toggle('is-success', Boolean(message && !isError));
  }

  function setBusy(value) {
    busy = Boolean(value);
    ['holidayImport','holidayAddRow','holidayPreviewButton','holidaySaveDraft','holidayDownloadA4',
      'holidayDownloadA3','holidayPublish','holidayNew'].forEach(id => {
      const el = $(id);
      if (el) el.disabled = busy;
    });
  }

  function setDirty(value) {
    dirty = Boolean(value);
    $('holidayStudioDraftState').textContent = dirty ? 'Unsaved changes' : 'All changes saved';
    $('holidayStudioDraftState').classList.toggle('is-dirty', dirty);
    if (typeof onDirty === 'function') onDirty();
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[char]));
  }

  function slug(value) {
    return String(value || '').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  }

  function isLeap(year) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  }

  function dateKey(year, month, day) {
    return String(year) + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  function parseDate(value, year) {
    if (value instanceof Date && Number.isFinite(value.getTime())) {
      const y = value.getFullYear();
      const m = value.getMonth() + 1;
      const d = value.getDate();
      return dateKey(y, m - 1, d);
    }
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    let match = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (match) return makeValidatedDate(+match[1], +match[2], +match[3], year);
    match = raw.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?$/);
    if (match) {
      let y = match[3] ? +match[3] : year;
      if (y < 100) y += y >= 50 ? 1900 : 2000;
      const dmy = makeValidatedDate(y, +match[2], +match[1], year);
      if (dmy) return dmy;
      return makeValidatedDate(y, +match[1], +match[2], year);
    }
    match = raw.match(/^(\d{1,2})[- ]([a-z]{3,9})[- ,]+(\d{2,4})$/i);
    if (match) {
      let y = +match[3];
      if (y < 100) y += y >= 50 ? 1900 : 2000;
      const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
      const index = months.findIndex((name, i) => name === match[2].slice(0,3).toLowerCase()
        || ['january','february','march','april','may','june','july','august','september','october','november','december'][i] === match[2].toLowerCase());
      if (index >= 0) return makeValidatedDate(y, index + 1, +match[1], year);
    }
    const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
    const monthMap = {};
    months.forEach((m, i) => {
      monthMap[m] = i + 1;
      monthMap[['january','february','march','april','may','june','july','august','september','october','november','december'][i]] = i + 1;
    });
    match = raw.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\.?(?:\s+(\d{4}))?$/i);
    if (match && monthMap[match[2].toLowerCase()]) {
      return makeValidatedDate(match[3] ? +match[3] : year, monthMap[match[2].toLowerCase()], +match[1], year);
    }
    match = raw.match(/^([a-z]+)\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/i);
    if (match && monthMap[match[1].toLowerCase()]) {
      return makeValidatedDate(match[3] ? +match[3] : year, monthMap[match[1].toLowerCase()], +match[2], year);
    }
    return '';
  }

  function makeValidatedDate(y, month, day, selectedYear) {
    if (y !== Number(selectedYear) || month < 1 || month > 12 || day < 1 || day > 31) return '';
    const date = new Date(Date.UTC(y, month - 1, day));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return '';
    return dateKey(y, month - 1, day);
  }

  function classifyType(value) {
    const text = String(value || '').toLowerCase();
    return /restricted|\brh\b|optional|elective/.test(text) ? 'restricted' : 'closed';
  }

  function classifyMoon(value) {
    return /moon|sighting|provisional|subject to change/i.test(String(value || ''));
  }

  function parseGrid(rowsIn, year) {
    const values = Array.isArray(rowsIn) ? rowsIn.filter(row => Array.isArray(row)) : [];
    if (!values.length) return [];
    const normalize = value => String(value == null ? '' : value).trim().toLowerCase().replace(/[^a-z]/g, '');
    const headerIndex = values.findIndex(row => row.some(cell => /date/.test(normalize(cell)))
      && row.some(cell => /(holiday|name|event|occasion|festival|description)/.test(normalize(cell))));
    const header = headerIndex >= 0 ? values[headerIndex].map(normalize) : [];
    const dateCol = headerIndex >= 0 ? Math.max(0, header.findIndex(v => /date/.test(v))) : 0;
    const exactNameCol = header.findIndex(v => /^(holiday|holidayname|holidaytitle|name|event|eventname|occasion|festival|description)$/.test(v));
    const fallbackNameCol = header.findIndex(v => /(holiday|name|event|occasion|festival|description)/.test(v) && !/(date|type|category|note|remark)/.test(v));
    const nameCol = headerIndex >= 0 ? Math.max(0, exactNameCol >= 0 ? exactNameCol : fallbackNameCol) : 1;
    const typeCol = headerIndex >= 0 ? header.findIndex(v => /type|category|kind|nature/.test(v)) : 2;
    const noteCol = headerIndex >= 0 ? header.findIndex(v => /^(note|notes|remark|remarks)$/.test(v)) : -1;
    const start = headerIndex >= 0 ? headerIndex + 1 : 0;
    const result = [];
    for (let i = start; i < values.length; i++) {
      const line = values[i];
      const date = parseDate(line[dateCol], year);
      const name = String(line[nameCol] == null ? '' : line[nameCol]).trim();
      if (!date && !name) continue;
      if (!date || !name) continue;
      const type = typeCol >= 0 ? classifyType(line[typeCol]) : 'closed';
      const note = noteCol >= 0 ? line[noteCol] : '';
      result.push({date, name, type, moon: classifyMoon(note)});
    }
    return result;
  }

  function parseCsv(text) {
    const lines = [];
    let row = [], cell = '', quoted = false;
    const input = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = input.split(/\r?\n/, 1)[0] || '';
    const delimiter = firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',';
    for (let i = 0; i < input.length; i++) {
      const ch = input[i], next = input[i + 1];
      if (ch === '"' && quoted && next === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = !quoted;
      else if (ch === delimiter && !quoted) { row.push(cell); cell = ''; }
      else if ((ch === '\n' || ch === '\r') && !quoted) {
        row.push(cell); cell = '';
        if (row.some(v => String(v).trim())) lines.push(row);
        row = [];
        if (ch === '\r' && next === '\n') i++;
      } else cell += ch;
    }
    row.push(cell);
    if (row.some(v => String(v).trim())) lines.push(row);
    return lines;
  }

  function dateFromPdfLine(line, year) {
    const patterns = [
      /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/i,
      /\b\d{1,2}[\/.-]\d{1,2}(?:[\/.-]\d{2,4})?\b/i,
      /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\.?\s+\d{4})?\b/i,
      /\b\d{1,2}[- ](?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[- ,]+\d{2,4}\b/i,
      /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:,?\s+\d{4})?\b/i
    ];
    for (const pattern of patterns) {
      const match = pattern.exec(line);
      if (match) {
        const parsed = parseDate(match[0], year);
        if (parsed) return {date:parsed, token:match[0]};
      }
    }
    return null;
  }

  function parsePdfLines(lines, year) {
    const entries = [];
    let currentType = 'closed';
    for (const original of lines) {
      const line = String(original || '').replace(/\s+/g, ' ').trim();
      if (!line) continue;
      if (/restricted holidays|optional holidays|\bRH\b/i.test(line)) currentType = 'restricted';
      if (/closed holidays|gazetted holidays|\bGH\b/i.test(line)) currentType = 'closed';
      const found = dateFromPdfLine(line, year);
      if (!found) continue;
      let name = line.replace(found.token, ' ').replace(/[|•·:–—-]+/g, ' ').replace(/\s+/g, ' ').trim();
      name = name.replace(/^(holiday|date)\s+/i, '').replace(/\s+\d{1,2}\s*$/, '').trim();
      if (name.length < 3 || /^\d+$/.test(name)) continue;
      if (/^(mon|tue|wed|thu|fri|sat|sun)(day)?$/i.test(name)) continue;
      const type = /restricted|\bRH\b|optional/i.test(line) ? 'restricted' : currentType;
      entries.push({date:found.date,name,type,moon:classifyMoon(line)});
    }
    const unique = new Map();
    entries.forEach(item => unique.set(item.date + '|' + item.name.toLowerCase(), item));
    return [...unique.values()];
  }

  function groupPdfLines(items) {
    const parts = (items || []).filter(item => item && item.str && item.str.trim())
      .map(item => ({x:Number(item.transform && item.transform[4]) || 0,
        y:Number(item.transform && item.transform[5]) || 0, text:item.str.trim()}))
      .sort((a,b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const part of parts) {
      let line = lines[lines.length - 1];
      if (!line || Math.abs(line.y - part.y) > 3) {
        line = {y:part.y, parts:[]};
        lines.push(line);
      }
      line.parts.push(part);
    }
    return lines.map(line => line.parts.sort((a,b) => a.x - b.x).map(p => p.text).join(' '));
  }

  function loadScript(url, ready) {
    if (ready()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-holiday-studio-src="' + url + '"]');
      if (existing) {
        existing.addEventListener('load', resolve, {once:true});
        existing.addEventListener('error', () => reject(new Error('A required file could not be loaded.')), {once:true});
        return;
      }
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.dataset.holidayStudioSrc = url;
      script.onload = resolve;
      script.onerror = () => reject(new Error('A required file could not be loaded from the content library.'));
      document.head.append(script);
    });
  }

  async function importFile(file) {
    if (!file) return;
    const year = Number($('holidayYear').value);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error('Choose the calendar year before importing.');
    const ext = file.name.toLowerCase().split('.').pop();
    let parsed = [];
    if (ext === 'csv' || ext === 'txt') {
      parsed = parseGrid(parseCsv(await file.text()), year);
    } else if (ext === 'xlsx' || ext === 'xls') {
      await loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', () => Boolean(window.XLSX));
      const workbook = window.XLSX.read(await file.arrayBuffer(), {type:'array', cellDates:true});
      const first = workbook.SheetNames[0];
      if (!first) throw new Error('The workbook has no visible sheet.');
      parsed = parseGrid(window.XLSX.utils.sheet_to_json(workbook.Sheets[first], {header:1, raw:false, defval:''}), year);
    } else if (ext === 'pdf') {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', () => Boolean(window.pdfjsLib));
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdf = await window.pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
      const lines = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        lines.push(...groupPdfLines(content.items));
      }
      parsed = parsePdfLines(lines, year);
      if (!parsed.length) {
        throw new Error('No readable holiday rows were found. This PDF may be scanned or use a complex table. Use Excel/CSV, or add the dates in the editable grid.');
      }
    } else if (ext === 'json') {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data)) {
      if (data.length && !Array.isArray(data[0]) && typeof data[0] === 'object') {
        parsed = data.map(item => ({
          date:parseDate(item.date || item.Date, year),
          name:String(item.name || item.holiday || item.Holiday || '').trim(),
          type:classifyType(item.type || item.category || item.Type || ''),
          moon:Boolean(item.moon) || classifyMoon(item.notes || item.note || '')
        })).filter(item => item.date && item.name);
      } else parsed = parseGrid(data, year);
    }
      else if (data && Array.isArray(data.holidays)) {
        parsed = (data.holidays || []).map(item => ({date:parseDate(item.date, year),name:item.name,type:'closed',moon:Boolean(item.moon)}))
          .concat((data.restricted || []).map(item => ({date:parseDate(item.date, year),name:item.name,type:'restricted',moon:Boolean(item.moon)})));
      }
    } else {
      throw new Error('Supported formats are PDF, Excel (.xlsx/.xls), CSV, TXT and JSON.');
    }
    parsed = parsed.filter(row => row.date && row.name);
    if (!parsed.length) throw new Error('No valid holiday rows were found. Check the source columns or add rows manually.');
    if (parsed.length > MAX_ROWS) throw new Error('This list has more than ' + MAX_ROWS + ' rows. Split it into smaller lists or remove duplicates.');
    rows = parsed;
    $('holidayImportSummary').textContent = parsed.length + ' holiday rows imported. Review the dates, names and categories before generating the calendar.';
    renderRows();
    setDirty(true);
    setStatus('Import complete. Check every row before saving or publishing.', false);
  }

  function rowHtml(item, index) {
    return '<tr data-row="' + index + '">' +
      '<td><input type="date" data-field="date" value="' + esc(item.date) + '" aria-label="Holiday date ' + (index + 1) + '"></td>' +
      '<td><input type="text" data-field="name" maxlength="160" value="' + esc(item.name) + '" aria-label="Holiday name ' + (index + 1) + '"></td>' +
      '<td><select data-field="type" aria-label="Holiday category ' + (index + 1) + '">' +
        '<option value="closed"' + (item.type === 'closed' ? ' selected' : '') + '>Closed / Gazetted</option>' +
        '<option value="restricted"' + (item.type === 'restricted' ? ' selected' : '') + '>Restricted / Optional</option>' +
      '</select></td>' +
      '<td><label class="holiday-moon-cell"><input type="checkbox" data-field="moon"' + (item.moon ? ' checked' : '') + '> Moon-dependent</label></td>' +
      '<td><button type="button" class="secondary holiday-remove-row" data-remove="' + index + '" aria-label="Remove row ' + (index + 1) + '">Remove</button></td>' +
      '</tr>';
  }

  function renderRows() {
    const tbody = $('holidayRows');
    tbody.replaceChildren();
    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'holiday-no-rows';
      td.textContent = 'No holiday rows yet. Import a source file or add rows manually.';
      tr.append(td);
      tbody.append(tr);
    } else {
      tbody.innerHTML = rows.map(rowHtml).join('');
      tbody.querySelectorAll('[data-field]').forEach(input => {
        input.addEventListener('input', onRowEdit);
        input.addEventListener('change', onRowEdit);
      });
      tbody.querySelectorAll('[data-remove]').forEach(button => {
        button.addEventListener('click', () => {
          rows.splice(Number(button.dataset.remove), 1);
          renderRows();
          setDirty(true);
        });
      });
    }
    $('holidayRowCount').textContent = rows.length + ' rows';
    $('holidayImportSummary').textContent = rows.length
      ? rows.length + ' rows loaded. Review all dates, names and categories.'
      : 'No holidays loaded yet.';
  }

  function onRowEdit(event) {
    const tr = event.target.closest('tr[data-row]');
    if (!tr) return;
    const index = Number(tr.dataset.row);
    const field = event.target.dataset.field;
    if (!rows[index] || !field) return;
    rows[index][field] = field === 'moon' ? event.target.checked : event.target.value;
    setDirty(true);
  }

  function readWeeklyOffDays() {
    return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day, index) =>
      $('holidayOff' + day).checked ? index : null).filter(value => value !== null);
  }

  function fillForm(edition) {
    $('holidayYear').value = edition.year || new Date().getFullYear();
    $('holidayLocation').value = edition.shortName || '';
    $('holidayOfficeTitle').value = edition.name || 'CENTRAL GOVERNMENT OFFICES';
    $('holidayOfficeCode').value = edition.office || slug(edition.shortName);
    restoreJurisdictionControls(edition);
    $('holidaySourceUrl').value = edition.sourceUrl || '';
    $('holidaySourceLabel').value = edition.sourceLabel || 'Official holiday list';
    $('holidaySourceReference').value = edition.sourceReference || '';
    $('holidaySourceDate').value = edition.sourceDate || '';
    $('holidayClosedLabel').value = edition.closedLabel || 'CLOSED HOLIDAYS (GH)';
    $('holidayRestrictedLabel').value = edition.restrictedLabel || 'RESTRICTED HOLIDAYS (RH)';
    $('holidayFooterNote').value = edition.footerNote || '';
    $('holidayDisclaimer').value = edition.disclaimer || 'This calendar is for general reference and convenience only. In case of any discrepancy, official Government orders shall prevail.';
    $('holidayWishingMessage').value = edition.wishingMessage || '';
    $('holidayWishingName').value = edition.wishingName || 'Sarada Sutar';
    $('holidayShowWishing').checked = Boolean(edition.wishingMessage);
    const off = Array.isArray(edition.weeklyOffDays) ? edition.weeklyOffDays : [0,6];
    ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach((day, index) => { $('holidayOff' + day).checked = off.includes(index); });
    rows = (edition.holidays || []).map(item => ({date:item.date,name:item.name,type:'closed',moon:Boolean(item.moon)}))
      .concat((edition.restricted || []).map(item => ({date:item.date,name:item.name,type:'restricted',moon:Boolean(item.moon)})))
      .sort((a,b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    currentOffice = edition.office || '';
    renderRows();
    setDirty(false);
    renderSaved();
    renderPreview();
  }

  function officeCodeFromLocation() {
    const existing = $('holidayOfficeCode').value.trim();
    return slug(existing || $('holidayLocation').value) || 'custom-location';
  }

  function readEdition() {
    const year = Number($('holidayYear').value);
    const location = $('holidayLocation').value.trim();
    const officeTitle = $('holidayOfficeTitle').value.trim();
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error('Enter a year from 2000 to 2100.');
    if (!location) throw new Error('Enter the place or jurisdiction.');
    if (!officeTitle) throw new Error('Enter the office heading.');
    if (!rows.length) throw new Error('Import or add at least one holiday.');
    const cleaned = [];
    const seen = new Set();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const date = parseDate(row.date, year);
      const name = String(row.name || '').trim();
      if (!date || !name) throw new Error('Holiday row ' + (i + 1) + ' needs a valid date in ' + year + ' and a name.');
      const key = date + '|' + name.toLowerCase() + '|' + row.type;
      if (seen.has(key)) throw new Error('Duplicate holiday row: ' + date + ' · ' + name + '.');
      seen.add(key);
      cleaned.push({date,name,type:row.type === 'restricted' ? 'restricted' : 'closed',moon:Boolean(row.moon)});
    }
    const closed = cleaned.filter(row => row.type === 'closed').sort((a,b) => a.date.localeCompare(b.date)).map(row => ({
      date:row.date,name:row.name,moon:row.moon,id:slug('closed-' + row.date + '-' + row.name)
    }));
    const restricted = cleaned.filter(row => row.type === 'restricted').sort((a,b) => a.date.localeCompare(b.date)).map(row => ({
      date:row.date,name:row.name,moon:row.moon,id:slug('restricted-' + row.date + '-' + row.name)
    }));
    return {
      office:officeCodeFromLocation(),
      jurisdictionType:$('holidayGovernmentType').value === 'state' ? 'state' : 'central',
      year,
      name:officeTitle,
      shortName:location,
      sourceUrl:$('holidaySourceUrl').value.trim(),
      sourceLabel:$('holidaySourceLabel').value.trim() || 'Source document supplied by administrator',
      sourceReference:$('holidaySourceReference').value.trim(),
      sourceDate:$('holidaySourceDate').value.trim(),
      closedLabel:$('holidayClosedLabel').value.trim() || 'CLOSED HOLIDAYS (GH)',
      restrictedLabel:$('holidayRestrictedLabel').value.trim() || 'RESTRICTED HOLIDAYS (RH)',
      footerNote:$('holidayFooterNote').value.trim(),
      disclaimer:$('holidayDisclaimer').value.trim(),
      wishingMessage:$('holidayShowWishing').checked ? $('holidayWishingMessage').value.trim() : '',
      wishingName:$('holidayWishingName').value.trim() || 'Sarada Sutar',
      weeklyOffDays:readWeeklyOffDays(),
      holidays:closed,
      restricted
    };
  }

  function calculateStats(edition) {
    const year = edition.year;
    const total = isLeap(year) ? 366 : 365;
    const off = new Set(edition.weeklyOffDays || [0,6]);
    let weeklyOffCount = 0;
    for (let d = 1; d <= total; d++) {
      const date = new Date(Date.UTC(year,0,d));
      if (off.has(date.getUTCDay())) weeklyOffCount++;
    }
    const closedDates = new Set((edition.holidays || []).map(item => item.date));
    const restrictedDates = new Set((edition.restricted || []).map(item => item.date));
    const workingClosed = [...closedDates].filter(key => !off.has(new Date(key + 'T00:00:00Z').getUTCDay())).length;
    const workingRestricted = [...restrictedDates].filter(key =>
      !closedDates.has(key) && !off.has(new Date(key + 'T00:00:00Z').getUTCDay())).length;
    const closedDays = weeklyOffCount + workingClosed;
    const potential = total - closedDays;
    const regular = potential - workingRestricted;
    return {total,weeklyOffCount,closedDays,workingRestricted,potential,regular};
  }

  function formatShortDate(key) {
    const parts = key.split('-').map(Number);
    return parts[2] + ' ' + shortMonths[parts[1]-1];
  }

  function renderMonth(year, month, edition, closed, restricted, off) {
    const firstDay = new Date(Date.UTC(year,month,1)).getUTCDay();
    const offset = (firstDay + 6) % 7;
    const days = new Date(Date.UTC(year,month+1,0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<span class="hc-day is-blank"></span>');
    for (let day = 1; day <= days; day++) {
      const key = dateKey(year,month,day);
      const dow = new Date(Date.UTC(year,month,day)).getUTCDay();
      const classes = ['hc-day'];
      if (off.has(dow)) classes.push('is-weekoff');
      if (closed.has(key)) classes.push('is-closed');
      else if (restricted.has(key)) classes.push('is-restricted');
      cells.push('<span class="' + classes.join(' ') + '">' + day + '</span>');
    }
    while (cells.length < 42) cells.push('<span class="hc-day is-blank"></span>');
    const weekday = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
      .map(day => '<span class="hc-weekday">' + day + '</span>').join('');
    return '<section class="hc-month"><h3>' + monthNames[month] + '</h3><div class="hc-weekdays">' + weekday +
      '</div><div class="hc-days">' + cells.join('') + '</div></section>';
  }

  function renderHolidayList(items, label) {
    const compactClass = items.length > 36 ? ' is-compact' : '';
    const rowsHtml = items.length ? items.map(item =>
      '<div class="hc-holiday-row"><time>' + formatShortDate(item.date) + '</time><span>' + esc(item.name) +
      (item.moon ? '<small>May change with moon sighting</small>' : '') + '</span></div>').join('') :
      '<div class="hc-empty-holidays">No entries in this category</div>';
    return '<section class="hc-holiday-list' + compactClass + '"><h3>' + esc(label) + '</h3><div class="hc-holiday-items">' + rowsHtml + '</div></section>';
  }

  function buildSheet(edition) {
    const stats = calculateStats(edition);
    const off = new Set(edition.weeklyOffDays || [0,6]);
    const closed = new Set((edition.holidays || []).map(item => item.date));
    const restricted = new Set((edition.restricted || []).map(item => item.date));
    const monthsLeft = [0,1,2,3,4,5].map(month => renderMonth(edition.year,month,edition,closed,restricted,off)).join('');
    const monthsRight = [6,7,8,9,10,11].map(month => renderMonth(edition.year,month,edition,closed,restricted,off)).join('');
    const countText = edition.holidays.length + ' Closed Holidays · ' + edition.restricted.length + ' Restricted Holidays';
    const headingFontSize = Math.max(17, Math.min(31, 31 * Math.min(1, 30 / Math.max(30, edition.name.length))));
    const sourceLine = [
      edition.sourceLabel ? 'Source: ' + edition.sourceLabel : '',
      edition.sourceReference || '',
      edition.sourceDate || ''
    ].filter(Boolean).join(' · ');
    const moonNote = (edition.holidays.concat(edition.restricted)).some(item => item.moon)
      ? 'Dates marked as moon-dependent may change after local sighting.'
      : '';
    const footerNote = [edition.footerNote, moonNote].filter(Boolean).join(' ');
    return '<div class="hc-sheet" id="holidayPrintSheet">' +
      '<header class="hc-header">' +
        '<div class="hc-year"><strong>' + edition.year + '</strong><span>YEAR AT A GLANCE</span></div>' +
        '<div class="hc-heading"><small>ANNUAL HOLIDAY CALENDAR</small><h1 style="font-size:' + headingFontSize + 'px">' + esc(edition.name) + '</h1><p>IN ' + esc(edition.shortName.toUpperCase()) + '</p><span>' + countText + '</span></div>' +
        '<div class="hc-source-card"><strong>' + esc(edition.sourceReference || 'SOURCE DOCUMENT') + '</strong><span>' + esc(edition.sourceLabel || 'Official holiday list') + '</span><small>' + esc(edition.sourceDate || 'Verify with the issuing office') + '</small></div>' +
      '</header>' +
      '<main class="hc-calendar-body">' +
        '<div class="hc-month-column">' + monthsLeft + '</div>' +
        '<div class="hc-holidays-column"><div class="hc-holidays-heading">HOLIDAYS</div>' +
          '<div class="hc-holidays-grid">' + renderHolidayList(edition.holidays,edition.closedLabel) +
            renderHolidayList(edition.restricted,edition.restrictedLabel) + '</div></div>' +
        '<div class="hc-month-column">' + monthsRight + '</div>' +
      '</main>' +
      '<footer class="hc-footer">' +
        '<div class="hc-stats">' +
          '<div><span>Regular weekdays (excluding RH)</span><strong>' + stats.regular + '</strong></div>' +
          '<div><span>Closed days (GH / weekly offs)</span><strong>' + stats.closedDays + '</strong></div>' +
          '<div><span>Working-day RH</span><strong>' + stats.workingRestricted + '</strong></div>' +
          '<div class="hc-potential"><span>' + stats.potential + ' potential workdays</span><strong>' + stats.total + ' calendar days</strong></div>' +
        '</div>' +
        (sourceLine ? '<p class="hc-source-line">' + esc(sourceLine) + '</p>' : '') +
        (footerNote ? '<p class="hc-footer-note">' + esc(footerNote) + '</p>' : '') +
        '<div class="hc-disclaimer-row"><p>' + esc(edition.disclaimer || '') + '</p>' +
        (edition.wishingMessage ? '<div class="hc-wishing"><strong>' + esc(edition.wishingMessage) + '</strong><span>' + esc(edition.wishingName || 'Sarada Sutar') + '</span></div>' : '') +
        '</div>' +
      '</footer>' +
    '</div>';
  }

  function renderPreview(edition) {
    previewData = edition;
    const viewport = $('holidayPreviewViewport');
    const content = $('holidayPreviewContent');
    content.innerHTML = buildSheet(edition);
    viewport.hidden = false;
    const page = $('holidayPrintSheet');
    const scaleBox = $('holidayPreviewScale');
    const fit = () => {
      const available = Math.max(280, viewport.clientWidth - 20);
      const scale = Math.min(1, available / 1600);
      scaleBox.style.width = '1600px';
      scaleBox.style.height = (1131 * scale) + 'px';
      scaleBox.style.transform = 'scale(' + scale + ')';
    };
    fit();
    window.addEventListener('resize', fit, {passive:true});
    $('holidayPreviewHint').textContent = 'Landscape year-at-a-glance preview. The A4 and A3 downloads use the same one-page design at different paper sizes.';
  }

  function validateEdition(edition) {
    const errors = [];
    if (!edition.holidays.length && !edition.restricted.length) errors.push('Add at least one holiday.');
    const total = edition.holidays.length + edition.restricted.length;
    if (total > MAX_ROWS) errors.push('Keep the yearly list to ' + MAX_ROWS + ' entries or fewer.');
    if (edition.holidays.length > 65 || edition.restricted.length > 65) errors.push('This one-page print layout supports up to 65 entries in each holiday list. Split very large lists or use a separate published edition.');
    const validUrl = value => !value || /^https:\/\/[^\s]+$/i.test(value);
    if (!validUrl(edition.sourceUrl)) errors.push('Source link must be an HTTPS URL.');
    if (edition.wishingMessage && edition.wishingMessage.length > 140) errors.push('Wishing message is too long.');
    return errors;
  }

  async function loadHtml2Pdf() {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js', () => typeof window.html2pdf === 'function');
  }

  async function makePdf(edition, format) {
    await loadHtml2Pdf();
    renderPreview(edition);
    const node = $('holidayPrintSheet');
    if (!node) throw new Error('Calendar preview is unavailable.');
    const options = {
      margin:0,
      filename:'holiday-calendar-' + slug(edition.shortName) + '-' + edition.year + '-' + format.toUpperCase() + '.pdf',
      image:{type:'jpeg',quality:0.92},
      html2canvas:{scale:2.2,useCORS:true,backgroundColor:'#fffdf6',width:1600,height:1131,windowWidth:1600,logging:false},
      jsPDF:{unit:'mm',format:format,orientation:'landscape',compress:true},
      pagebreak:{mode:['avoid-all','css','legacy']}
    };
    const blob = await window.html2pdf().set(options).from(node).outputPdf('blob');
    if (!(blob instanceof Blob) || blob.size < 1000) throw new Error('The PDF could not be generated.');
    if (blob.size > 5 * 1024 * 1024) throw new Error(format.toUpperCase() + ' PDF exceeds the 5 MB upload limit. Use the download option at a lower browser scale or reduce the number of very long holiday names.');
    return blob;
  }

  async function blobBase64(blob) {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 8000);
  }

  async function download(format) {
    const edition = readEdition();
    const errors = validateEdition(edition);
    if (errors.length) throw new Error(errors.join(' '));
    setBusy(true);
    try {
      setStatus('Preparing the ' + format.toUpperCase() + ' PDF…');
      const blob = await makePdf(edition, format);
      downloadBlob(blob,'holiday-calendar-' + slug(edition.shortName) + '-' + edition.year + '-' + format.toUpperCase() + '.pdf');
      setStatus(format.toUpperCase() + ' calendar downloaded. Review the PDF before circulation.');
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    if (!request || !backendReady) throw new Error('The Admin backend extension is not installed yet. Download the updated admin-controls file, replace the existing Apps Script file and deploy a new version.');
    const edition = readEdition();
    const errors = validateEdition(edition);
    if (errors.length) throw new Error(errors.join(' '));
    setBusy(true);
    try {
      setStatus('Saving the draft in the administration spreadsheet…');
      const result = await request('saveHolidayEdition',{edition,publish:false});
      updateSavedRecord(result);
      currentOffice = edition.office;
      setDirty(false);
      setStatus('Draft saved. The currently published calendar, if any, remains unchanged.');
      return result;
    } finally {
      setBusy(false);
    }
  }

  function updateSavedRecord(record) {
    if (!record || !record.id) return;
    const index = savedRecords.findIndex(item => item.id === record.id);
    if (index >= 0) savedRecords[index] = record;
    else savedRecords.unshift(record);
    renderSaved();
  }

  function cachePublishedEdition(edition) {
    try {
      const key = 'sarada-public-holiday-editions-v1';
      const cached = JSON.parse(localStorage.getItem(key) || 'null');
      const items = Array.isArray(cached?.editions) ? cached.editions : [];
      const next = items.filter(item => !(item.office === edition.office && item.year === edition.year));
      next.push({...edition,dynamic:true});
      localStorage.setItem(key,JSON.stringify({savedAt:Date.now(),editions:next}));
    } catch (_) {
      // Publishing is successful even when this browser cannot cache a copy.
    }
  }

  function renderSaved() {
    const select = $('holidaySavedEditions');
    const previous = select.value;
    select.replaceChildren(new Option('Choose a saved edition…',''));
    savedRecords.forEach(record => {
      const state = [record.hasDraft ? 'Draft' : '', record.isPublished ? 'Published' : ''].filter(Boolean).join(' + ');
      const kind = record.edition?.jurisdictionType === 'state' ? 'State Govt' : 'Central Govt';
      const label = record.year + ' · ' + record.jurisdiction + ' · ' + kind + (state ? ' · ' + state : '');
      select.add(new Option(label,record.id));
    });
    if (savedRecords.some(item => item.id === previous)) select.value = previous;
  }

  async function publish() {
    if (!request || !backendReady) throw new Error('The Admin backend extension is not installed yet. Download the updated admin-controls file, replace the existing Apps Script file and deploy a new version.');
    const edition = readEdition();
    const errors = validateEdition(edition);
    if (errors.length) throw new Error(errors.join(' '));
    if (!confirm('Publish the A4 and A3 PDFs publicly in the Government Calendar library and make the holiday list available on the public calendar pages?')) return;
    setBusy(true);
    try {
      setStatus('Creating the A4 calendar…');
      const a4 = await makePdf(edition,'a4');
      setStatus('Uploading the A4 PDF to the public calendar library…');
      const a4Uploaded = await request('uploadPdf',{
        name:'Holiday-Calendar-' + slug(edition.shortName) + '-' + edition.year + '-A4.pdf',
        base64:await blobBase64(a4)
      });
      lastUploadedA4 = a4Uploaded.url;

      setStatus('Creating the A3 calendar…');
      const a3 = await makePdf(edition,'a3');
      setStatus('Uploading the A3 PDF to the public calendar library…');
      const a3Uploaded = await request('uploadPdf',{
        name:'Holiday-Calendar-' + slug(edition.shortName) + '-' + edition.year + '-A3.pdf',
        base64:await blobBase64(a3)
      });
      lastUploadedA3 = a3Uploaded.url;

      edition.pdfA4 = lastUploadedA4;
      edition.pdfA3 = lastUploadedA3;
      edition.pdf = lastUploadedA4;
      setStatus('Publishing the holiday data and both PDF links…');
      const record = await request('saveHolidayEdition',{edition,publish:true});
      updateSavedRecord(record);
      cachePublishedEdition(edition);
      currentOffice = edition.office;
      setDirty(false);
      setStatus('Published successfully. A4 and A3 PDFs are public, and the holiday edition will appear in the public calendar after its data refreshes.',false);
      showPublishedLinks(lastUploadedA4,lastUploadedA3);
    } finally {
      setBusy(false);
    }
  }

  function showPublishedLinks(a4,a3) {
    const box = $('holidayPublishedLinks');
    box.replaceChildren();
    [['A4 PDF',a4],['A3 PDF',a3]].forEach(([label,url]) => {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = label + ' ↗';
      box.append(link);
    });
    box.hidden = false;
  }

  function addRow() {
    rows.push({date:'',name:'',type:'closed',moon:false});
    renderRows();
    setDirty(true);
  }

  function downloadTemplate() {
    const csv = "Date,Holiday,Type,Notes\r\n2027-01-26,Republic Day,Closed,\r\n2027-01-01,New Year's Day,Restricted,\r\n";
    const blob = new Blob([csv],{type:'text/csv;charset=utf-8'});
    downloadBlob(blob,'holiday-list-template.csv');
  }

  function resetForm() {
    currentOffice = '';
    $('holidaySavedEditions').value = '';
    $('holidayYear').value = new Date().getFullYear();
    $('holidayLocation').value = '';
    $('holidayOfficeTitle').value = 'CENTRAL GOVERNMENT OFFICES';
    $('holidayOfficeCode').value = '';
    $('holidayJurisdictionPreset').value = '';
    $('holidayGovernmentType').value = 'central';
    $('holidaySourceUrl').value = '';
    $('holidaySourceLabel').value = 'Official holiday list';
    $('holidaySourceReference').value = '';
    $('holidaySourceDate').value = '';
    $('holidayClosedLabel').value = 'CLOSED HOLIDAYS (GH)';
    $('holidayRestrictedLabel').value = 'RESTRICTED HOLIDAYS (RH)';
    $('holidayFooterNote').value = '';
    $('holidayDisclaimer').value = 'This calendar is for general reference and convenience only. In case of any discrepancy, official Government orders shall prevail.';
    $('holidayWishingMessage').value = 'Wishing You a Happy & Prosperous New Year ' + new Date().getFullYear() + '!';
    $('holidayWishingName').value = 'Sarada Sutar';
    $('holidayShowWishing').checked = true;
    ['Sun','Sat'].forEach(day => { $('holidayOff' + day).checked = true; });
    ['Mon','Tue','Wed','Thu','Fri'].forEach(day => { $('holidayOff' + day).checked = false; });
    rows = [];
    renderRows();
    $('holidayPreviewViewport').hidden = true;
    $('holidayPublishedLinks').hidden = true;
    $('holidayFile').value = '';
    $('holidayImportSummary').textContent = 'No holidays loaded yet.';
    setDirty(false);
    setStatus('Ready for a new yearly holiday list.');
  }

  function loadRecords(records, ready = false) {
    savedRecords = Array.isArray(records) ? records : [];
    backendReady = ready === true;
    const notice = $('holidayStudioBackendNotice');
    if (notice) notice.hidden = backendReady;
    renderSaved();
    if (backendReady) setStatus('Admin edition storage is connected. You can save drafts and publish when the list is verified.');
    else setStatus('Preview and local PDF download are available. Draft saving and public publishing need the updated Apps Script admin-controls file.', true);
  }

  function loadSaved() {
    const record = savedRecords.find(item => item.id === $('holidaySavedEditions').value);
    if (!record || !record.edition) return;
    fillForm(record.edition);
    if (record.publishedEdition && (record.publishedEdition.pdfA4 || record.publishedEdition.pdfA3)) {
      showPublishedLinks(record.publishedEdition.pdfA4,record.publishedEdition.pdfA3);
    } else {
      $('holidayPublishedLinks').hidden = true;
    }
  }

  function initialise(options) {
    request = options.request;
    onDirty = typeof options.onDirty === 'function' ? options.onDirty : null;
    populateJurisdictionPresets();
    $('holidayFile').addEventListener('change', event => {
      const file = event.target.files && event.target.files[0];
      if (file) {
        $('holidayImportSummary').textContent = file.name + ' is ready to import.';
        setStatus('File selected. Choose Import list to read the holiday dates.');
      }
    });
    $('holidayImport').addEventListener('click', async () => {
      const file = $('holidayFile').files[0];
      if (!file) { setStatus('Choose a yearly holiday list first.',true); return; }
      setBusy(true);
      try { await importFile(file); }
      catch (error) { setStatus(error.message,true); }
      finally { setBusy(false); }
    });
    $('holidayPasteImport').addEventListener('click', () => {
      try {
        const parsed = parseGrid(parseCsv($('holidayPaste').value),Number($('holidayYear').value));
        if (!parsed.length) throw new Error('Paste rows in Date, Holiday, Type format. A header row is optional.');
        rows = parsed;
        renderRows();
        setDirty(true);
        setStatus(parsed.length + ' rows imported from the pasted list. Review every row.');
      } catch (error) { setStatus(error.message,true); }
    });
    $('holidayAddRow').addEventListener('click',addRow);
    $('holidayTemplate').addEventListener('click',downloadTemplate);
    $('holidayNew').addEventListener('click',resetForm);
    $('holidaySavedEditions').addEventListener('change',loadSaved);
    $('holidayPreviewButton').addEventListener('click',() => {
      try {
        const edition = readEdition();
        const errors = validateEdition(edition);
        if (errors.length) throw new Error(errors.join(' '));
        renderPreview(edition);
        setStatus('Preview refreshed. Check the month markers, holiday lists and footer before downloading.');
      } catch (error) { setStatus(error.message,true); }
    });
    $('holidaySaveDraft').addEventListener('click',() => saveDraft().catch(error => setStatus(error.message,true)));
    $('holidayDownloadA4').addEventListener('click',() => download('a4').catch(error => setStatus(error.message,true)));
    $('holidayDownloadA3').addEventListener('click',() => download('a3').catch(error => setStatus(error.message,true)));
    $('holidayPublish').addEventListener('click',() => publish().catch(error => setStatus(error.message,true)));
    $('holidayJurisdictionPreset').addEventListener('change', applyJurisdictionDefaults);
    $('holidayGovernmentType').addEventListener('change', applyJurisdictionDefaults);
    $('holidayLocation').addEventListener('input',() => {
      const selected = JURISDICTIONS.find(item => item.slug === $('holidayJurisdictionPreset').value);
      if (selected && $('holidayLocation').value.trim() !== selected.name) $('holidayJurisdictionPreset').value = 'custom';
      const location = $('holidayLocation').value.trim();
      if (location) $('holidayOfficeCode').value = (slug(location) || 'custom-location') + '-' + $('holidayGovernmentType').value;
      currentOffice = '';
      setDirty(true);
    });
    $('holidayYear').addEventListener('input',() => {
      const message = $('holidayWishingMessage').value.trim();
      if (/^Wishing You a Happy & Prosperous New Year \d{4}!$/.test(message)) {
        $('holidayWishingMessage').value = 'Wishing You a Happy & Prosperous New Year ' + $('holidayYear').value + '!';
      }
      setDirty(true);
    });
    document.querySelectorAll('#holidayStudioPanel input:not([type=file]),#holidayStudioPanel textarea,#holidayStudioPanel select')
      .forEach(control => {
        control.addEventListener('change',() => setDirty(true));
        if (control.type !== 'checkbox') control.addEventListener('input',() => setDirty(true));
      });
    resetForm();
  }

  window.SaradaHolidayStudio = {
    init:initialise,
    load:loadRecords,
    reset:resetForm,
    hasUnsavedChanges:() => dirty
  };
})();