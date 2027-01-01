/* Sarada Sutar — public dashboard. */
'use strict';
let activeHomepageFeedUrl = '';
const $ = id => document.getElementById(id), Core = window.IndiaTools;
const icons = {
  menu:'M4 6h16M4 12h16M4 18h16',
  download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  home:'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4M17 3v4M3 11h18M7 15h2M15 15h2',
  book:'M4 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 1-2ZM3 17h16M7 7h8M7 11h6',
  moon:'M20 14a8 8 0 0 1-10-10A9 9 0 1 0 20 14Z',sun:'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4'
};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'glyph'}))svg.setAttribute(k,v);const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',icons[name]||icons.calendar);svg.append(path);return svg;}
document.querySelectorAll('[data-icon]:not(.dashboard-chrome [data-icon])').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
function readStore(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function writeStore(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
let view=readStore('india-view',{});if(!view||typeof view!=='object'||Array.isArray(view))view={};
function applyView() {
  const dark = view.theme === 'dark';
  document.body.classList.toggle('dark', dark);
  document.body.classList.toggle('large-text', view.size === 'large');
  document.body.classList.toggle('high-contrast', Boolean(view.contrast));
  document.body.classList.toggle('reduced-motion', Boolean(view.motion));
  const button = $('themeToggle');
  button.setAttribute('aria-pressed', String(dark));
  button.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  const label = document.createElement('span');
  label.textContent = dark ? 'Light mode' : 'Dark mode';
  button.replaceChildren(icon(dark ? 'sun' : 'moon'), label);
}
applyView();
$('themeToggle').onclick=()=>{view.theme=view.theme==='dark'?'light':'dark';applyView();writeStore('india-view',view);};
const Editions = window.SaradaEditions;
const today = Editions.today();
async function copyText(text,statusEl,success){try{await navigator.clipboard.writeText(text);statusEl.textContent=success;}catch{statusEl.textContent='Clipboard unavailable. Select and copy: '+text;}}


let publicCalendars = [];
let pdfSettings = null;
let holidayEditions = [];
let refreshCalendarCards = () => {};
const holidayOffice = $('doptOffice');

function initHolidayCalendar(editions) {
  holidayEditions = editions;
  const params = new URLSearchParams(location.search);
  const offices = new Map(editions.map(item => [item.office, item.shortName]));
  holidayOffice.replaceChildren(...Array.from(offices, ([id, name]) => new Option(name, id)));
  const savedOffice = readStore('sarada-calendar-office', 'karnataka');
  holidayOffice.value = [params.get('office'), savedOffice, 'karnataka'].find(id => offices.has(id)) || offices.keys().next().value;
  holidayOffice.disabled = false;

  const kindSelect = $('doptKind');
  if (['all', 'closed', 'restricted'].includes(params.get('show'))) kindSelect.value = params.get('show');
  let years = [];
  let edition;
  let doptYear = Number(today.slice(0, 4));
  let doptMonth = Number(today.slice(5, 7)) - 1;
  let doptSelected = '';
  let doptRange = null;
  let doptSavedRH = [];
  const sharedDate = params.get('date');
  if (Editions.validDate(sharedDate) && editions.some(item => item.office === holidayOffice.value && item.year === Number(sharedDate.slice(0, 4)))) {
    doptSelected = sharedDate;
  }
  const sharedMonth = doptSelected ? doptSelected.slice(0, 7) : params.get('month');
  const matches = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(sharedMonth || '');
  if (matches) {
    doptYear = Number(matches[1]);
    doptMonth = Number(matches[2]) - 1;
  }
  for (let month = 0; month < 12; month++) {
    const label = new Date(2026, month, 1).toLocaleDateString('en-IN', {month: 'short'});
    $('doptJumpMonth').add(new Option(label, month));
  }
  const doptDateKey = (year, month, day) => year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  let monthEvents = [];
  const eventsOnDate = date => monthEvents.filter(event => event.date === date);
  const kindName = event => event.kind === 'closed' ? 'Closed' : 'Restricted';
  const savedKey = () => holidayOffice.value === 'karnataka' ? 'india-dopt-rh-shortlist' : 'sarada-rh-' + holidayOffice.value;
  const shortlist = $('rhShortlist');
  const shortlistSummary = $('doptShortlistCount');
  const shortlistList = $('rhSavedDates');
  $('openShortlist').onclick = () => {
    shortlist.open = true;
    shortlistSummary.focus();
    shortlist.scrollIntoView({block: 'nearest'});
  };

  function changeSavedDate(date, save) {
    const previous = doptSavedRH;
    doptSavedRH = save ? [...previous, date].sort() : previous.filter(value => value !== date);
    if (!writeStore(savedKey(), doptSavedRH)) {
      doptSavedRH = previous;
      $('rhStatus').textContent = 'This browser could not save the change.';
      return false;
    }
    renderDoptCalendar();
    renderShortlist();
    $('rhStatus').textContent = Editions.formatDate(date) + (save ? ' saved.' : ' removed from saved holidays.');
    return true;
  }

  function renderShortlist() {
    const office = holidayOffice.value;
    const editionDates = editions.filter(item => item.office === office).flatMap(item => item.restricted);
    const names = new Map();
    for (const holiday of editionDates) {
      if (!names.has(holiday.date)) names.set(holiday.date, []);
      names.get(holiday.date).push(holiday.name);
    }
    shortlistSummary.textContent = 'Saved restricted holidays (' + doptSavedRH.length + ')';
    $('openShortlist').textContent = 'Saved holidays (' + doptSavedRH.length + ')';
    $('rhEmpty').hidden = doptSavedRH.length > 0;
    shortlistList.replaceChildren();
    for (const [index, date] of doptSavedRH.entries()) {
      const row = document.createElement('li');
      const details = document.createElement('div');
      const dateLabel = Editions.formatDate(date);
      const title = document.createElement('strong');
      title.textContent = dateLabel;
      const description = document.createElement('p');
      description.textContent = names.get(date)?.join(' · ') || 'This date is no longer listed as restricted for this office.';
      details.append(title, description);

      const actions = document.createElement('div');
      actions.className = 'rh-shortlist-actions';
      if (names.has(date)) {
        const view = document.createElement('a');
        view.href = Editions.dateLink('./', office, date, 'restricted');
        view.textContent = 'View date';
        view.setAttribute('aria-label', 'View ' + dateLabel);
        view.onclick = event => {
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (kindSelect.value === 'closed') kindSelect.value = 'all';
          selectDate(date);
        };
        actions.append(view);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'quiet-button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove saved date ' + dateLabel);
      remove.onclick = () => {
        if (changeSavedDate(date, false)) {
          const buttons = shortlistList.querySelectorAll('button');
          (buttons[index] || buttons[index - 1] || shortlistSummary).focus();
        }
      };
      actions.append(remove);
      row.append(details, actions);
      shortlistList.append(row);
    }
  }

const listViewToggle = $('doptListView');
function setHolidayListView(useList) {
  listViewToggle.setAttribute('aria-pressed', String(useList));
  $('doptMonthGrid').hidden = useList;
  $('doptCalendarCard').classList.toggle('is-list-view', useList);
  if (!doptSelected) renderDateDetails();
}
setHolidayListView(readStore('sarada-holiday-list-view', false) === true);
listViewToggle.onclick = () => {
  const useList = listViewToggle.getAttribute('aria-pressed') !== 'true';
  setHolidayListView(useList);
  writeStore('sarada-holiday-list-view', useList);
};

function renderDoptCalendar(){
 edition = editions.find(item => item.office === holidayOffice.value && item.year === doptYear);
 const monthKey = doptYear + '-' + String(doptMonth + 1).padStart(2, '0');
 monthEvents = Editions.events(edition, kindSelect.value).filter(event => event.date.startsWith(monthKey));
 const first=new Date(doptYear,doptMonth,1),days=new Date(doptYear,doptMonth+1,0).getDate(),grid=$('doptMonthGrid');
 $('doptShareStatus').textContent='';
 $('feedStatus').textContent = '';
 if (activeHomepageFeedUrl) URL.revokeObjectURL(activeHomepageFeedUrl);
 activeHomepageFeedUrl = '';
 const hasDigitalFeed = !edition.dynamic;
 $('feedOffice').textContent = hasDigitalFeed ? edition.shortName + ' · Closed holidays' : edition.shortName + ' · Closed and restricted holidays';
 $('editionFeedDownload').hidden = false;
 $('copyHolidayFeed').hidden = !hasDigitalFeed;
 $('copyHolidayFeed').disabled = !hasDigitalFeed;
 $('homeSubscribe').hidden = false;
 $('homeCompare').hidden = Boolean(edition.dynamic);
 $('doptOfficeScope').textContent = edition.name;
 if (hasDigitalFeed) {
   $('editionFeedDownload').href = Editions.feedLink(edition, true);
   $('editionFeedDownload').download = '';
   $('editionFeedDownload').textContent = 'Download ' + edition.year + ' iCal';
 } else {
   const blob = new Blob([Editions.annualFile(edition)], {type:'text/calendar;charset=utf-8'});
   activeHomepageFeedUrl = URL.createObjectURL(blob);
   $('editionFeedDownload').href = activeHomepageFeedUrl;
   $('editionFeedDownload').download = 'holiday-calendar-' + edition.office + '-' + edition.year + '.ics';
   $('editionFeedDownload').textContent = 'Download one-time iCal';
 }
 const libraryLink = hash => Editions.editionLink('./govt-calendar.html', edition, hash);
 $('editionCatalogue').href = libraryLink('');
 const weeklyOffDays = new Set(Array.isArray(edition.weeklyOffDays) ? edition.weeklyOffDays : [0,6]);
 const standardWeekend = weeklyOffDays.size === 2 && weeklyOffDays.has(0) && weeklyOffDays.has(6);
 $('leavePlanner').hidden = !standardWeekend;
 $('openLeavePlanner').hidden = !standardWeekend;
 const pdfEdition = editions.filter(item => item.office === edition.office && item.pdf)
   .reduce((latest, item) => !latest || item.year > latest.year ? item : latest, null);
 $('heroDownloads').href = Editions.editionLink('./govt-calendar.html', pdfEdition || edition, '');
 $('homeCompare').href = libraryLink('compareHolidays');
 $('homeSubscribe').href = libraryLink('subscribe');
 Editions.renderSources($('doptSources'), edition);
 $('doptMonthLabel').textContent=first.toLocaleDateString('en-IN',{month:'long',year:'numeric'});
 $('doptJumpMonth').value=String(doptMonth);$('doptJumpYear').value=String(doptYear);
 grid.replaceChildren();
 for(const [short,long] of [['Su','Sunday'],['Mo','Monday'],['Tu','Tuesday'],['We','Wednesday'],['Th','Thursday'],['Fr','Friday'],['Sa','Saturday']]){const w=document.createElement('span');w.className='dopt-weekday';w.textContent=short;w.setAttribute('aria-label',long);grid.append(w);}
 for(let i=0;i<first.getDay();i++){const blank=document.createElement('span');blank.className='dopt-day-blank';blank.setAttribute('aria-hidden','true');grid.append(blank);}
 for(let day=1;day<=days;day++){
  const key=doptDateKey(doptYear,doptMonth,day),date=new Date(doptYear,doptMonth,day),events=eventsOnDate(key),b=document.createElement('button');
  b.type='button';b.className='dopt-day';b.textContent=day;
  if(weeklyOffDays.has(date.getDay()))b.classList.add('is-weekend');
  if(events.some(e=>e.kind==='closed'))b.classList.add('is-holiday');
  if(events.some(e=>e.kind==='restricted'))b.classList.add('is-restricted');
  if(key===today)b.classList.add('is-today');
  if(key===doptSelected)b.classList.add('is-selected');
  if(doptRange&&key>=doptRange.start&&key<=doptRange.end)b.classList.add('is-leave-range');
  b.setAttribute('aria-label',date.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+(events.length?': '+events.map(e=>e.name).join(', '):''));
  if(events.length)b.title=events.map(e=>e.name).join(' · ');
  b.onclick = () => selectDate(key);
  grid.append(b);
 }
 const list=$('doptHolidayList');list.replaceChildren();
 if(!monthEvents.length){const p=document.createElement('p');p.className='dopt-no-holidays';p.textContent='No holidays match this filter for the month.';list.append(p);}
 const addAgenda=(h)=>{
  const isRH=h.kind==='restricted',row=document.createElement('div');row.className='dopt-agenda-row '+(isRH?'restricted-rh':'compulsory');
  const pick=document.createElement('button');pick.type='button';pick.className='dopt-holiday-item';pick.onclick = () => selectDate(h.date);
  const date=new Date(h.date+'T00:00:00'),day=document.createElement('span');day.className='dopt-holiday-date';day.textContent=date.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  const name=document.createElement('span');name.className='dopt-holiday-name';name.textContent=h.name+(h.moon?' *':'')+' · '+kindName(h);
  pick.append(day,name);row.append(pick);
  if(isRH){const saved=doptSavedRH.includes(h.date),save=document.createElement('button');save.type='button';save.dataset.saveDate=h.date;save.className='dopt-rh-save';save.textContent=saved?'★ Saved':'☆ Save';save.setAttribute('aria-pressed',String(saved));save.setAttribute('aria-label',(saved?'Remove ':'Add ')+h.name+' from personal RH shortlist');save.onclick=()=>{
    if (changeSavedDate(h.date, !saved)) {
      const matching = Array.from(list.querySelectorAll('[data-save-date]')).filter(button => button.dataset.saveDate === h.date);
      (matching.find(button => button.getAttribute('aria-label').endsWith(h.name+' from personal RH shortlist')) || matching[0])?.focus();
    }
  };row.append(save);}
  list.append(row);
 };
 monthEvents.forEach(addAgenda);
 const yearIndex = years.indexOf(doptYear);
 $('doptPrev').disabled = yearIndex === 0 && doptMonth === 0;
 $('doptNext').disabled = yearIndex === years.length - 1 && doptMonth === 11;
 renderDateDetails();
}
function selectDate(date) {
  doptYear = Number(date.slice(0, 4));
  doptMonth = Number(date.slice(5, 7)) - 1;
  doptSelected = date;
  renderDoptCalendar();
  $('doptSelectedDate').focus();
}

function renderDateDetails() {
  const heading = $('doptSelectedDate');
  const list = $('doptDateEvents');
  const note = $('doptDateNote');
  const share = $('doptShareDate');
  const status = $('doptDateStatus');
  const inMonth = doptSelected.startsWith(doptYear + '-' + String(doptMonth + 1).padStart(2, '0'));
  const date = inMonth ? doptSelected : '';
  list.replaceChildren();
  list.hidden = note.hidden = share.hidden = true;
  status.textContent = '';
  if (!date) {
    heading.textContent = $('doptMonthGrid').hidden ? 'Select a holiday to see its details' : 'Select a date to see its details';
    return;
  }

  const entries = eventsOnDate(date);
  heading.textContent = new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  list.hidden = !entries.length;
  note.hidden = entries.length > 0 && !entries.some(event => event.moon);
  note.textContent = entries.length ? '* Dates may change with moon sighting.' : 'No holidays match the current filter.';
  for (const event of entries) {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = event.name + (event.moon ? ' *' : '') + ' · ' + kindName(event);
    const actions = document.createElement('div');
    actions.className = 'holiday-event-actions';
    const google = document.createElement('a');
    google.href = Editions.googleEventLink(event, edition);
    google.target = '_blank';
    google.rel = 'noopener noreferrer';
    google.textContent = 'Add to Google Calendar ↗';
    google.setAttribute('aria-label', 'Add ' + event.name + ' to Google Calendar (opens in a new tab)');
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'quiet-button';
    save.textContent = 'Download .ics';
    save.setAttribute('aria-label', 'Download ' + event.name + ' calendar event');
    save.onclick = () => {
      const blob = new Blob([Editions.eventFile(event, edition)], {type: 'text/calendar;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = edition.office + '-' + event.date + '.ics';
      heading.after(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    };
    actions.append(google, save);
    item.append(name, actions);
    list.append(item);
  }
  share.hidden = false;
  share.onclick = () => {
    const url = Editions.dateLink('./', holidayOffice.value, date, kindSelect.value);
    const title = heading.textContent + ' · ' + edition.shortName;
    return shareCalendarLink(title, url, status, 'Date link copied.');
  };
}

function shareCalendarLink(title, url, status, message) {
  const share = window.SaradaDashboardLayout?.shareLink;
  return share ? share(title, url, status, message) : copyText(url, status, message);
}
 kindSelect.onchange = renderDoptCalendar;
 function moveMonth(step) {
   const next = doptMonth + step;
   if (next < 0 || next > 11) {
     const year = years[years.indexOf(doptYear) + step];
     if (!year) return;
     doptYear = year;
   }
   doptMonth = (next + 12) % 12;
   doptSelected = '';
   renderDoptCalendar();
 }
 $('doptPrev').onclick = () => moveMonth(-1);
 $('doptNext').onclick = () => moveMonth(1);
 for (const id of ['doptJumpMonth', 'doptJumpYear']) $(id).onchange = () => {
   doptMonth = Number($('doptJumpMonth').value);
   doptYear = Number($('doptJumpYear').value);
   doptSelected = '';
   renderDoptCalendar();
 };
 $('doptToday').onclick = () => {
   doptYear = Number(today.slice(0, 4));
   doptMonth = Number(today.slice(5, 7)) - 1;
   doptSelected = today;
   renderDoptCalendar();
 };
$('doptShare').onclick = () => {
  const url = new URL('./', location.href);
  url.searchParams.set('month', doptYear + '-' + String(doptMonth + 1).padStart(2, '0'));
  url.searchParams.set('office', holidayOffice.value);
  if (kindSelect.value !== 'all') url.searchParams.set('show', kindSelect.value);
  url.hash = 'calendar';
  if (edition.dynamic) return;
  const title = $('doptMonthLabel').textContent + ' · ' + edition.shortName + ' holidays';
  const status = $('doptShareStatus');
  return shareCalendarLink(title, url.href, status, 'Month link copied.');
};
$('doptPrint').onclick=()=>{document.body.classList.add('print-dopt');window.print();};
window.addEventListener('afterprint',()=>document.body.classList.remove('print-dopt'));
window.addEventListener('beforeunload', () => { if (activeHomepageFeedUrl) URL.revokeObjectURL(activeHomepageFeedUrl); });

$('copyHolidayFeed').onclick = () => {
  if (edition.dynamic) return;
  copyText(Editions.feedLink(edition), $('feedStatus'),
    'Link copied. In Google Calendar, choose Other calendars → From URL.');
};

const leaveStart = $('leaveStart'), leaveEnd = $('leaveEnd');
const saturdayWorking = $('leaveSaturdayWorking');
const weekendMode = $('weekendMode');
const leaveForm = $('leaveForm');
const leavePlanner = $('leavePlanner');
let officeClosedDates = [];

function renderLongWeekends() {
  const list = $('weekendDates');
  list.replaceChildren();
  const officeName = holidayOffice.selectedOptions[0].textContent;
  $('weekendScope').textContent = officeName + ' · ' +
    (saturdayWorking.checked ? 'Sunday weekend' : 'Saturday and Sunday weekends');
  const options = window.IndiaLeaveWindow.breaks(years, officeClosedDates, today, saturdayWorking.checked, weekendMode.value === 'one');
  $('weekendStatus').textContent = options.length ? '' : 'No matching breaks in the published calendar years.';
  const dateFormat = new Intl.DateTimeFormat('en-IN', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
  for (const option of options.slice(0, 4)) {
    const row = document.createElement('li');
    const details = document.createElement('div');
    const dates = document.createElement('strong');
    dates.textContent = dateFormat.formatRange(new Date(option.start + 'T00:00:00Z'), new Date(option.end + 'T00:00:00Z'));
    const note = document.createElement('small');
    note.textContent = option.days + ' days off · ' +
      (option.leaveDate ? 'Use leave on ' + Editions.formatDate(option.leaveDate) : 'No leave needed');
    if (officeClosedDates.some(holiday => holiday.moon && holiday.date >= option.start && holiday.date <= option.end)) {
      note.textContent += ' · Holiday date may change';
    }
    details.append(dates, note);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiet-button';
    button.textContent = 'Preview';
    button.setAttribute('aria-label', 'Preview break from ' + dates.textContent);
    button.onclick = () => {
      leaveStart.value = option.start;
      leaveEnd.value = option.end;
      leaveForm.requestSubmit();
      $('leaveSummary').focus();
    };
    row.append(details, button);
    list.append(row);
  }
}

$('openLeavePlanner').onclick = () => { leavePlanner.open = true; };
function openPlannerFromHash() {
  if (location.hash === '#leavePlanner') leavePlanner.open = true;
}
openPlannerFromHash();
window.addEventListener('hashchange', openPlannerFromHash);
weekendMode.onchange = renderLongWeekends;
saturdayWorking.onchange = () => {
  clearLeaveResult();
  renderLongWeekends();
};
function selectOffice() {
  const officeEditions = editions.filter(item => item.office === holidayOffice.value);
  officeClosedDates = officeEditions.flatMap(item => item.holidays);
  years = officeEditions.map(item => item.year).sort((a, b) => a - b);
  $('doptJumpYear').replaceChildren(...years.map(year => new Option(year, year)));
  if (!years.includes(doptYear)) {
    doptYear = years.at(-1);
    doptMonth = 0;
  }
  $('doptToday').hidden = !years.includes(Number(today.slice(0, 4)));
  const min = years[0] + '-01-01', max = years.at(-1) + '-12-31';
  for (const input of [leaveStart, leaveEnd]) {
    input.min = min;
    input.max = max;
  }
  if (!leaveStart.value || leaveStart.value < min || leaveStart.value > max) {
    leaveStart.value = today >= min && today <= max ? today : doptYear + '-01-01';
  }
  if (!leaveEnd.value || leaveEnd.value < leaveStart.value || leaveEnd.value > max) {
    const proposed = Core.shift(leaveStart.value, 3);
    leaveEnd.value = proposed > max ? max : proposed;
  }
  const saved = readStore(savedKey(), []);
  doptSavedRH = Array.isArray(saved) ? [...new Set(saved.filter(Editions.validDate))].sort() : [];
  $('rhStatus').textContent = '';
  renderShortlist();
  renderUpcoming();
  renderLongWeekends();
  clearLeaveResult();
  refreshCalendarCards();
}
function renderUpcoming() {
  const upcoming = Editions.upcomingHolidays(editions, holidayOffice.value, today).slice(0, 3);
  const list = $('upcomingDates');
  $('upcomingHolidays').hidden = !upcoming.length;
  $('upcomingOffice').textContent = holidayOffice.selectedOptions[0].textContent;
  list.replaceChildren();
  const monthYear = new Intl.DateTimeFormat('en-IN', {month:'short', year:'numeric', timeZone:'UTC'});
  for (const entry of upcoming) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const date = document.createElement('time');
    date.dateTime = entry.date;
    const day = document.createElement('span');
    day.className = 'upcoming-day';
    day.textContent = Number(entry.date.slice(-2));
    const month = document.createElement('span');
    month.className = 'upcoming-month';
    month.textContent = monthYear.format(new Date(entry.date + 'T00:00:00Z'));
    date.append(day, month);

    const details = document.createElement('span');
    details.className = 'upcoming-detail';
    const name = document.createElement('strong');
    name.textContent = entry.names.join(' · ');
    const distance = document.createElement('small');
    distance.textContent = (entry.daysAway === 0 ? 'Today' : entry.daysAway === 1 ? 'Tomorrow' : 'In ' + entry.daysAway + ' days') +
      (entry.provisional ? ' · Date may change' : '');
    details.append(name, distance);
    const arrow = document.createElement('span');
    arrow.className = 'upcoming-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    button.append(date, details, arrow);
    button.onclick = () => {
      if (kindSelect.value === 'restricted') kindSelect.value = 'closed';
      selectDate(entry.date);
    };
    row.append(button);
    list.append(row);
  }
}

holidayOffice.onchange = () => {
  doptSelected = '';
  writeStore('sarada-calendar-office', holidayOffice.value);
  const url = new URL(location.href);
  url.searchParams.delete('date');
  url.searchParams.set('office', holidayOffice.value);
  url.searchParams.set('month', doptYear + '-' + String(doptMonth + 1).padStart(2, '0'));
  history.replaceState(null, '', url);
  selectOffice();
};
function clearLeaveResult(){doptRange=null;$('leaveResult').hidden=true;$('leaveError').textContent='';renderDoptCalendar();}
[leaveStart,leaveEnd].forEach(el=>el.addEventListener('change',clearLeaveResult));
leaveForm.onsubmit=e=>{
 e.preventDefault();$('leaveError').textContent='';$('leaveResult').hidden=true;
 try{
  const startYear = Number(leaveStart.value.slice(0, 4));
  const endYear = Number(leaveEnd.value.slice(0, 4));
  for (let year = startYear; year <= endYear; year++) {
    if (!years.includes(year)) throw Error('Choose dates covered by published calendar editions.');
  }
  const p = window.IndiaLeaveWindow.plan(leaveStart.value, leaveEnd.value, officeClosedDates, [], saturdayWorking.checked);
  for(const [id,value] of [['leaveTotal',p.span],['leaveWeekend',p.weekends],['leaveClosed',p.closed],['leaveNeeded',p.leaveDays]])$(id).textContent=String(value);
  $('leaveSummary').textContent=p.leaveDays+' possible working '+(p.leaveDays===1?'day':'days')+' in this '+p.span+'-day period. Restricted holidays are not subtracted.';
  const list=$('leaveEvents');list.replaceChildren();
  if(p.events.length){const h=document.createElement('h3');h.textContent='Listed holidays in this window';list.append(h);for(const holiday of p.events){const row=document.createElement('p');row.textContent=new Date(holiday.date+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})+' · '+holiday.name+(holiday.fallsOnWeekend?' (weekend)':'');list.append(row);}}
  doptRange={start:leaveStart.value,end:leaveEnd.value};doptYear=Number(leaveStart.value.slice(0,4));doptMonth=Number(leaveStart.value.slice(5,7))-1;renderDoptCalendar();$('leaveResult').hidden=false;
 }catch(error){doptRange=null;$('leaveError').textContent=error.message;renderDoptCalendar();}
};

  selectOffice();
  if (doptSelected && location.hash === '#calendar') {
    requestAnimationFrame(() => $('doptSelectedDate').focus());
  }
}

// Public notice. Edit the announcement in the admin dashboard.
const legacyWelcomeNotices = new Set([
  'Welcome to India Tools — useful calendars and everyday tools, free for everyone.',
  'Welcome — explore free calendars, calculators and everyday tools by Sarada Sutar.'
]);
const noticeDefaults={enabled:true,label:'Notice',text:'2027 Karnataka and Delhi holiday calendars are available to download.',link:'',speed:'normal'};
let dashboardLayout = null;
const dashboardChrome = $('dashboardChrome');
if ('ResizeObserver' in window) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--dashboard-chrome-height', dashboardChrome.offsetHeight + 'px');
  }).observe(dashboardChrome);
}
refreshCalendarCards = () => window.SaradaDashboardLayout?.renderCalendarCards(
  dashboardLayout, publicCalendars, pdfSettings, holidayEditions, holidayOffice.value);
Editions.load().then(initHolidayCalendar).catch(() => {
  $('doptSelectedDate').textContent = 'Calendar editions could not load. Try refreshing or open Calendar downloads.';
  refreshCalendarCards();
});
function cleanNotice(v){if(!v||typeof v!=='object')throw Error('Invalid notice settings');const link=String(v.link||'').trim();if(link){const u=new URL(link);if(u.protocol!=='https:'||u.username||u.password)throw Error('Use an HTTPS link without credentials.');}return {enabled:v.enabled===true,label:['Notice','Quote of the day','Announcement'].includes(v.label)?v.label:'Notice',text:legacyWelcomeNotices.has(v.text)?noticeDefaults.text:String(v.text||'').slice(0,1000),link,speed:['slow','normal','fast'].includes(v.speed)?v.speed:'normal'};}
const noticeRows = [$('noticeUpperRow'), $('noticeLowerRow')];
for (const [index, row] of noticeRows.entries()) {
  const button = row.querySelector('.notice-pause');
  button.onclick = () => {
    const paused = row.classList.toggle('is-paused');
    button.textContent = paused ? 'Resume' : 'Pause';
    button.setAttribute('aria-label', button.textContent + (index === 0 ? ' upper notice row' : ' lower notice row'));
  };
}

function renderNoticeRow(row, messages, link) {
  const viewport = row.querySelector('.notice-window');
  viewport.replaceChildren();
  row.hidden = messages.length === 0;
  if (row.hidden) return;

  const track = document.createElement('span');
  track.className = 'notice-track';
  const run = document.createElement('span');
  run.className = 'notice-run';
  for (const text of messages) {
    const entry = document.createElement('span');
    entry.className = 'notice-entry';
    entry.textContent = text;
    run.append(entry);
  }
  const duplicate = run.cloneNode(true);
  duplicate.classList.add('notice-duplicate');
  duplicate.setAttribute('aria-hidden', 'true');
  track.append(run, duplicate);

  if (!link) {
    viewport.append(track);
    return;
  }
  const anchor = document.createElement('a');
  anchor.className = 'notice-link';
  anchor.href = link;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.append(track);
  viewport.append(anchor);
}

function showNotice(config) {
  const lines = config.text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
  const board = $('noticeBoard');
  const position = dashboardLayout?.noticePosition || 'pinned';
  const pinned = position === 'pinned';
  if (pinned && board.parentElement !== dashboardChrome) dashboardChrome.append(board);
  if (!pinned && board.parentElement === dashboardChrome) $('noticeHome').before(board);
  board.classList.toggle('notice-static', dashboardLayout?.noticeMotion === 'static');
  board.hidden = !config.enabled || position === 'hidden' || lines.length === 0;
  $('noticeLabel').textContent = config.label;
  board.style.setProperty('--notice-duration', {slow: '45s', normal: '28s', fast: '16s'}[config.speed]);
  renderNoticeRow(noticeRows[0], lines.slice(0, 1), config.link);
  renderNoticeRow(noticeRows[1], lines.slice(1), config.link);
}
showNotice(noticeDefaults);
const fallbackNoticeReady = fetch('./notice-board.json', {cache: 'no-store'})
  .then(response => response.ok ? response.json() : null)
  .then(notice => { if (notice) showNotice(cleanNotice(notice)); })
  .catch(() => {});

(async () => {
  try {
    const config = await fetch('./india-config.json', {cache: 'no-store'}).then(response => response.json());
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(config.backendUrl || '')) return;
    async function request(data) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetch(config.backendUrl, {method: 'POST',
          headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(data),
          credentials: 'omit', signal: controller.signal});
        const result = await response.json();
        if (!result.ok) throw Error();
        return result.data;
      } finally {
        clearTimeout(timer);
      }
    }
    if (crypto.randomUUID) request({action: 'visit', id: crypto.randomUUID()}).catch(() => {});
    const [data] = await Promise.all([request({action: 'public'}), fallbackNoticeReady]);
    dashboardLayout = data.dashboardLayout || null;
    window.SaradaDashboardLayout?.applyLabels(dashboardLayout?.labels);
    if (data.notice) showNotice(cleanNotice(data.notice));
    publicCalendars = Array.isArray(data.calendars) ? data.calendars.filter(Boolean) : [];
    pdfSettings = data.dashboardPdfs;
    refreshCalendarCards();
  } catch {
    // The published PDF links and holiday list are available without this request.
  }
})();

if('serviceWorker' in navigator && location.protocol==='https:'){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}),{once:true});
}

