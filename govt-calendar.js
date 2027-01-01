/* Public government calendar library. No private admin data or credentials. */
'use strict';
const $=id=>document.getElementById(id);
const Editions = window.SaradaEditions;
async function copyUrl(url, status) {
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = 'Link copied. In Google Calendar, choose Other calendars → From URL on a computer.';
  } catch {
    status.textContent = 'Copy this subscription URL: ' + url;
  }
}

let edition;
let activeEditionFeedUrl = '';
let publishedEditions = [];
const monthFormat = new Intl.DateTimeFormat('en-IN', {month: 'long', timeZone: 'UTC'});

function renderAnnual() {
  if (!edition) return;
  const query = $('holidaySearch').value.trim().toLowerCase();
  const container = $('monthCards');
  const events = Editions.events(edition, $('holidayKind').value);
  container.replaceChildren();
  let count = 0;
  for (let month = 0; month < 12; month++) {
    const title = monthFormat.format(new Date(Date.UTC(edition.year, month, 1)));
    const key = edition.year + '-' + String(month + 1).padStart(2, '0');
    const entries = events.filter(event => event.date.startsWith(key) &&
      (event.name.toLowerCase().includes(query) || title.toLowerCase().includes(query)));
    if (!entries.length) continue;
    count += entries.length;
    const card = document.createElement('article');
    card.className = 'month-card';
    const heading = document.createElement('h3');
    heading.textContent = title;
    card.append(heading);
    for (const event of entries) {
      const row = document.createElement('div');
      row.className = 'holiday-row';
      const date = document.createElement('strong');
      date.textContent = Number(event.date.slice(8)) + ' ' + title.slice(0, 3);
      const detail = document.createElement('span');
      const link = document.createElement('a');
      link.href = Editions.dateLink('./', edition.office, event.date);
      link.textContent = event.name + (event.moon ? ' *' : '');
      detail.append(link);
      const tag = document.createElement('small');
      tag.className = 'holiday-tag ' + event.kind;
      tag.textContent = event.kind === 'closed' ? 'Closed' : 'Restricted';
      detail.append(document.createElement('br'), tag);
      row.append(date, detail);
      card.append(row);
    }
    container.append(card);
  }
  $('annualCount').textContent = count + ' listed';
  if (!count) {
    const empty = document.createElement('p');
    empty.className = 'empty-doc';
    empty.textContent = 'No holidays match your filters.';
    container.append(empty);
  }
}

function compareClosedDates(editions, year) {
  const offices = ['karnataka', 'delhi'];
  const pair = offices.map(office => editions.find(item => item.office === office && item.year === year));
  if (pair.some(item => !item)) return null;
  const dates = new Map();
  for (const [index, item] of pair.entries()) {
    for (const holiday of item.holidays) {
      if (!dates.has(holiday.date)) dates.set(holiday.date, [[], []]);
      dates.get(holiday.date)[index].push(holiday);
    }
  }
  return [...dates].sort(([a], [b]) => a.localeCompare(b));
}

function renderComparison() {
  if (!edition) return;
  const dates = compareClosedDates(publishedEditions, edition.year);
  const table = $('comparisonTable');
  const body = $('comparisonRows');
  body.replaceChildren();
  table.hidden = true;
  $('comparisonYear').textContent = edition.year + ' · Closed holidays by date';
  if (!dates) {
    $('comparisonStatus').textContent = 'Choose a year with published calendars for both offices.';
    return;
  }
  const different = dates.filter(([, offices]) => offices.some(events => !events.length));
  const visible = $('comparisonFilter').value === 'all' ? dates : different;
  $('comparisonStatus').textContent = (dates.length - different.length) + ' dates closed in both offices · ' +
    different.length + ' closed in one office' +
    (visible.some(([, offices]) => offices.flat().some(event => event.moon)) ? ' · * Date may change with moon sighting.' : '');
  table.hidden = !visible.length;

  for (const [date, offices] of visible) {
    const row = document.createElement('tr');
    const day = document.createElement('th');
    day.scope = 'row';
    day.textContent = Editions.formatDate(date).replace(/ \d{4}$/, '');
    row.append(day);
    for (const [index, events] of offices.entries()) {
      const cell = document.createElement('td');
      if (events.length) {
        const link = document.createElement('a');
        link.href = Editions.dateLink('./', index === 0 ? 'karnataka' : 'delhi', date, 'closed');
        link.textContent = events.map(event => event.name + (event.moon ? ' *' : '')).join(' · ');
        cell.append(link);
      } else {
        cell.className = 'comparison-empty';
        cell.textContent = '—';
        cell.setAttribute('aria-label', 'No listed closure');
      }
      row.append(cell);
    }
    body.append(row);
  }
}

function openComparisonFromLink() {
  if (location.hash === '#compareHolidays') $('compareHolidays').open = true;
}
window.addEventListener('hashchange', openComparisonFromLink);
openComparisonFromLink();
$('comparisonFilter').onchange = renderComparison;

function updateEdition(selected) {
  edition = selected;
  $('editionTitle').textContent = edition.shortName + ' · ' + edition.year;
  $('annualEdition').textContent = edition.name + ' · ' + edition.year;
  const image = $('editionImage');
  $('editionCover').hidden = !edition.previewImage;
  if (edition.previewImage) {
    image.src = edition.previewImage;
    image.alt = edition.shortName + ' ' + edition.year + ' calendar preview';
  } else {
    image.removeAttribute('src');
  }
  const a4 = edition.pdfA4 || edition.pdf || '';
  const a3 = edition.pdfA3 || '';
  const hasPdf = Boolean(a4 || a3);
  const availability = $('editionAvailability');
  availability.hidden = hasPdf;
  availability.textContent = hasPdf ? '' : 'The annual holiday list is available below. A printable PDF has not been published for this edition yet.';
  $('editionFileActions').hidden = !hasPdf;
  $('editionPdf').hidden = !a4;
  $('editionPdfDownload').hidden = !a4;
  $('editionPdfA3').hidden = !a3;
  if (a4) $('editionPdf').href = $('editionPdfDownload').href = a4;
  if (a3) $('editionPdfA3').href = a3;
  if (activeEditionFeedUrl) URL.revokeObjectURL(activeEditionFeedUrl);
  activeEditionFeedUrl = '';
  const iCalLink = $('editionIcal');
  if (edition.dynamic) {
    const blob = new Blob([Editions.annualFile(edition)], {type:'text/calendar;charset=utf-8'});
    activeEditionFeedUrl = URL.createObjectURL(blob);
    iCalLink.href = activeEditionFeedUrl;
    iCalLink.download = 'holiday-calendar-' + edition.office + '-' + edition.year + '.ics';
    iCalLink.textContent = 'Download one-time iCal';
    iCalLink.hidden = false;
    $('copyFeed').hidden = true;
    $('editionDigitalHelp').textContent = 'Download a one-time iCal file with closed and restricted holidays. It will not refresh automatically.';
  } else {
    iCalLink.hidden = false;
    iCalLink.href = Editions.feedLink(edition, true);
    iCalLink.download = '';
    iCalLink.textContent = 'Download iCal';
    $('copyFeed').hidden = false;
    $('editionDigitalHelp').textContent = 'Subscribe to closed holidays or download an iCal file for this edition.';
  }
  $('copyFeed').disabled = Boolean(edition.dynamic);
  $('feedStatus').textContent = '';
  Editions.renderSources($('editionSources'), edition);
  const url = new URL(location.href);
  url.searchParams.set('office', edition.office);
  url.searchParams.set('year', edition.year);
  history.replaceState(null, '', url);
  renderAnnual();
  renderComparison();
}

$('editionImage').addEventListener('error', () => { $('editionCover').hidden = true; });
window.addEventListener('beforeunload', () => { if (activeEditionFeedUrl) URL.revokeObjectURL(activeEditionFeedUrl); });
$('copyFeed').onclick = () => copyUrl(Editions.feedLink(edition), $('feedStatus'));
$('holidayKind').onchange = renderAnnual;
$('holidaySearch').oninput = renderAnnual;
Editions.load().then(editions => {
  publishedEditions = editions;
  Editions.bindSelection($('officeSelect'), $('yearSelect'), editions, updateEdition);
}).catch(() => {
  $('monthCards').textContent = $('comparisonStatus').textContent = 'Calendar editions could not load. Please refresh to try again.';
});
$('printAnnual').onclick=()=>{document.body.classList.add('print-year');window.print();};window.addEventListener('afterprint',()=>document.body.classList.remove('print-year'));
function safeUrl(raw,calendar=false){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&(!calendar||u.hostname==='calendar.google.com')?u.href:null;}catch{return null;}}
let documents=[];
function previewUrl(url){const u=new URL(url);const drive=u.hostname==='drive.google.com'&&u.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)\/(?:view|preview)\/?$/);if(drive)return {url:'https://drive.google.com/file/d/'+drive[1]+'/preview',sandbox:'allow-scripts allow-same-origin'};if(u.pathname.toLowerCase().endsWith('.pdf'))return {url,sandbox:''};return null;}
function openViewer(item,pdf){const preview=previewUrl(pdf);if(!preview)return;$('viewerTitle').textContent=item.year+' · '+item.title;$('viewerLink').href=pdf;$('pdfFrame').setAttribute('sandbox',preview.sandbox);$('pdfFrame').src=preview.url;$('pdfViewer').showModal();}
$('closeViewer').onclick=()=>$('pdfViewer').close();$('pdfViewer').addEventListener('close',()=>{$('pdfFrame').src='about:blank';});
function renderDocuments(){const year=$('documentYear').value,region=$('documentRegion').value,shown=documents.filter(c=>(!year||String(c.year)===year)&&(!region||c.jurisdiction===region));$('documentList').replaceChildren();$('documentStatus').hidden=shown.length>0;if(!shown.length){$('documentStatus').textContent=documents.length?'No calendar matches these filters.':'No yearly PDFs published yet. The admin can add a verified public calendar when the backend is connected.';return;}
 for(const c of shown){const pdf=safeUrl(c.pdf),google=safeUrl(c.google,true),card=document.createElement('article');card.className='document-card';const meta=document.createElement('span');meta.className='doc-year';meta.textContent=c.year;const title=document.createElement('h3');title.textContent=c.title;const region=document.createElement('p');region.textContent=c.jurisdiction||'Jurisdiction not specified';const actions=document.createElement('div');actions.className='doc-actions';if(pdf){const a=document.createElement('a');a.href=pdf;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open PDF';actions.append(a);if(previewUrl(pdf)){const b=document.createElement('button');b.type='button';b.textContent='Preview here';b.onclick=()=>openViewer(c,pdf);actions.append(b);}}if(google){if(new URL(google).pathname.toLowerCase().endsWith('.ics')){const b=document.createElement('button');b.type='button';b.textContent='Copy Google subscription URL';b.onclick=()=>copyUrl(google,$('documentActionStatus'));actions.append(b);}else{const a=document.createElement('a');a.href=google;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open Google Calendar';actions.append(a);}}card.append(meta,title,region,actions);$('documentList').append(card);}}
function setFilters(){for(const [id,values,label] of [['documentYear',[...new Set(documents.map(c=>c.year))].sort((a,b)=>b-a),'All years'],['documentRegion',[...new Set(documents.map(c=>c.jurisdiction).filter(Boolean))].sort(),'All jurisdictions']]){const el=$(id);el.replaceChildren(new Option(label,''));for(const value of values)el.append(new Option(value,value));} $('documentFilters').hidden=!documents.length;renderDocuments();}
$('documentYear').onchange=renderDocuments;$('documentRegion').onchange=renderDocuments;
(async()=>{try{const config=await fetch('./india-config.json',{cache:'no-store'}).then(r=>r.json()),endpoint=config.backendUrl;if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint||'')){setFilters();return;}async function request(action,data={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,...data}),credentials:'omit',signal:controller.signal});const v=await r.json();if(!v.ok)throw Error();return v.data;}finally{clearTimeout(timer);}}if(crypto.randomUUID)request('visit',{id:crypto.randomUUID()}).catch(()=>{});const data=await request('public');window.SaradaDashboardLayout?.applyLabels(data.dashboardLayout?.labels);documents=(Array.isArray(data.calendars)?data.calendars:[]).filter(c=>c&&Number.isInteger(c.year)&&(safeUrl(c.pdf)||safeUrl(c.google,true))).sort((a,b)=>b.year-a.year);setFilters();}catch{$('documentStatus').hidden=false;$('documentStatus').textContent='Additional calendars are temporarily unavailable.';}})();
