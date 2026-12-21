/* Sarada Sutar — public dashboard. */
'use strict';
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
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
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
const sidebar = $('siteSidebar');
const sidebarToggle = $('sidebarToggle');
const narrowLayout = matchMedia('(max-width: 760px)');

function setSidebar(open, restoreFocus = false) {
  sidebar.classList.toggle('is-open', open);
  sidebarToggle.setAttribute('aria-expanded', String(open));
  if (open) $('sidebarClose').focus();
  else if (restoreFocus) sidebarToggle.focus();
}
sidebarToggle.onclick = () => setSidebar(!sidebar.classList.contains('is-open'), true);
$('sidebarClose').onclick = () => setSidebar(false, true);
narrowLayout.addEventListener('change', () => setSidebar(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && sidebar.classList.contains('is-open')) setSidebar(false, true);
});
document.addEventListener('pointerdown', event => {
  if (sidebar.classList.contains('is-open') && !sidebar.contains(event.target) && !sidebarToggle.contains(event.target)) {
    setSidebar(false, sidebar.contains(document.activeElement));
  }
});
for (const link of sidebar.querySelectorAll('.site-nav a')) {
  link.addEventListener('click', () => {
    if (narrowLayout.matches) setSidebar(false, link.hash === location.hash || link.getAttribute('href').startsWith('#'));
  });
}

function highlightNavigation() {
  const hash = location.hash || '#main';
  for (const link of document.querySelectorAll('.site-nav a')) {
    if (link.getAttribute('href') === hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
highlightNavigation();
window.addEventListener('hashchange', highlightNavigation);

function localISO(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const today=localISO();
async function copyText(text,statusEl,success){try{await navigator.clipboard.writeText(text);statusEl.textContent=success;}catch{statusEl.textContent='Clipboard unavailable. Select and copy: '+text;}}

// Compact DoPT holiday calendar for Central Government offices outside Delhi/New Delhi.
// The Bengaluru/Karnataka local three optional holidays are intentionally not inferred.
const doptHolidays=[
 {date:'2026-01-26',name:'Republic Day'},{date:'2026-03-21',name:'Id-ul-Fitr',moon:true},{date:'2026-03-31',name:'Mahavir Jayanti'},{date:'2026-04-03',name:'Good Friday'},{date:'2026-05-01',name:'Buddha Purnima'},{date:'2026-05-28',name:'Id-ul-Zuha (Bakrid) — revised for Bengaluru',moon:true},{date:'2026-06-26',name:'Muharram',moon:true},{date:'2026-08-15',name:'Independence Day'},{date:'2026-08-26',name:'Milad-un-Nabi / Id-e-Milad',moon:true},{date:'2026-10-02',name:'Mahatma Gandhi’s Birthday'},{date:'2026-10-20',name:'Dussehra (Vijaya Dashami)'},{date:'2026-11-08',name:'Diwali (Deepavali)'},{date:'2026-11-24',name:'Guru Nanak’s Birthday'},{date:'2026-12-25',name:'Christmas Day'},
 {date:'2027-01-26',name:'Republic Day'},{date:'2027-03-10',name:'Id-ul-Fitr',moon:true},{date:'2027-03-26',name:'Good Friday'},{date:'2027-04-19',name:'Mahavir Jayanti'},{date:'2027-05-17',name:'Id-ul-Zuha (Bakrid)',moon:true},{date:'2027-05-20',name:'Buddha Purnima'},{date:'2027-06-16',name:'Muharram',moon:true},{date:'2027-08-15',name:'Independence Day'},{date:'2027-08-15',name:'Milad-un-Nabi / Id-e-Milad',moon:true},{date:'2027-10-02',name:'Mahatma Gandhi’s Birthday'},{date:'2027-10-09',name:'Dussehra (Vijaya Dashmi)'},{date:'2027-10-29',name:'Diwali (Deepavali)'},{date:'2027-11-14',name:'Guru Nanak’s Birthday'},{date:'2027-12-25',name:'Christmas Day'}
];
const doptRestricted=[
 {date:'2026-01-01',name:'New Year’s Day'},{date:'2026-01-03',name:'Hazarat Ali’s Birthday'},{date:'2026-01-14',name:'Makar Sankranti / Magha Bihu / Pongal'},{date:'2026-01-23',name:'Sri Panchami / Basant Panchami'},{date:'2026-02-01',name:'Guru Ravi Das’s Birthday'},{date:'2026-02-12',name:'Swami Dayananda Saraswati’s Birthday'},{date:'2026-02-15',name:'Maha Shivratri'},{date:'2026-02-19',name:'Shiva Ji Jayanti'},{date:'2026-03-03',name:'Holika Dahan / Dolyatra'},{date:'2026-03-19',name:'Chaitra Sukladi / Gudi Padava / Ugadi / Cheti Chand'},{date:'2026-03-20',name:'Jamat-Ul-Vida'},{date:'2026-04-05',name:'Easter Sunday'},{date:'2026-04-14',name:'Vaisakhi / Vishu / Meshadi'},{date:'2026-04-15',name:'Vaisakhadi / Bahag Bihu'},{date:'2026-05-09',name:'Guru Rabindranath Tagore’s Birthday'},{date:'2026-07-16',name:'Rath Yatra'},{date:'2026-08-15',name:'Parsi New Year / Nauraj'},{date:'2026-08-26',name:'Onam / Thiru Onam'},{date:'2026-08-28',name:'Raksha Bandhan'},{date:'2026-09-14',name:'Ganesh Chaturthi / Vinayak Chaturthi'},{date:'2026-10-18',name:'Dussehra (Saptami)'},{date:'2026-10-19',name:'Dussehra (Mahashtami)'},{date:'2026-10-20',name:'Dussehra (Mahanavami)'},{date:'2026-10-26',name:'Maharishi Valmiki’s Birthday'},{date:'2026-10-29',name:'Karaka Chaturthi / Karwa Chauth'},{date:'2026-11-08',name:'Naraka Chaturdasi'},{date:'2026-11-09',name:'Govardhan Puja'},{date:'2026-11-11',name:'Bhai Duj'},{date:'2026-11-15',name:'Chhath Puja'},{date:'2026-11-24',name:'Guru Teg Bahadur’s Martyrdom Day'},{date:'2026-12-23',name:'Hazarat Ali’s Birthday'},{date:'2026-12-24',name:'Christmas Eve'},
 {date:'2027-01-01',name:'New Year’s Day'},{date:'2027-01-14',name:'Makar Sankranti / Magha Bihu'},{date:'2027-01-15',name:'Pongal / Guru Gobind Singh’s Birthday'},{date:'2027-02-11',name:'Sri Panchami / Basant Panchami'},{date:'2027-02-19',name:'Shiva Ji Jayanti'},{date:'2027-02-20',name:'Guru Ravi Das’s Birthday'},{date:'2027-03-02',name:'Swami Dayananda Saraswati’s Birthday'},{date:'2027-03-05',name:'Jamat-Ul-Vida'},{date:'2027-03-06',name:'Maha Shivratri'},{date:'2027-03-22',name:'Holika Dahan / Dolyatra'},{date:'2027-03-28',name:'Easter Sunday'},{date:'2027-04-07',name:'Chaitra Sukladi / Gudi Padava / Ugadi / Cheti Chand / Navratra'},{date:'2027-04-14',name:'Vaisakhi / Vishu / Meshadi'},{date:'2027-04-15',name:'Vaisakhadi / Bahag Bihu'},{date:'2027-05-09',name:'Guru Rabindranath Tagore’s Birthday'},{date:'2027-07-05',name:'Rath Yatra'},{date:'2027-08-15',name:'Parsi New Year / Navroz'},{date:'2027-08-17',name:'Raksha Bandhan'},{date:'2027-09-04',name:'Ganesh Chaturthi / Vinayak Chaturthi'},{date:'2027-09-12',name:'Onam / Thiru Onam'},{date:'2027-10-06',name:'Dussehra (Saptami)'},{date:'2027-10-07',name:'Dussehra (Mahashtami)'},{date:'2027-10-08',name:'Dussehra (Mahanavami)'},{date:'2027-10-15',name:'Maharishi Valmiki’s Birthday'},{date:'2027-10-18',name:'Karaka Chaturthi / Karwa Chauth'},{date:'2027-10-28',name:'Naraka Chaturdasi'},{date:'2027-10-30',name:'Govardhan Puja'},{date:'2027-10-31',name:'Bhai Duj'},{date:'2027-11-04',name:'Chhath Puja'},{date:'2027-11-24',name:'Guru Teg Bahadur’s Martyrdom Day'},{date:'2027-12-12',name:'Hazarat Ali’s Birthday'},{date:'2027-12-24',name:'Christmas Eve'}
];
const doptBengaluruClosed2026=[
 {date:'2026-01-14',name:'Makara Sankranti'},{date:'2026-03-19',name:'Ugadi'},{date:'2026-09-14',name:'Ganesh Chaturthi'}
];
const doptBengaluruRH2026=[
 {date:'2026-01-01',name:'New Year’s Day'},{date:'2026-01-03',name:'Hazrat Ali’s Birthday'},{date:'2026-01-23',name:'Basant Panchami / Sri Panchami'},{date:'2026-02-01',name:'Guru Ravidas’s Birthday'},{date:'2026-02-12',name:'Swami Dayananda Saraswati’s Birthday'},{date:'2026-02-15',name:'Maha Shivaratri'},{date:'2026-02-19',name:'Shivaji Jayanti'},{date:'2026-03-03',name:'Holika Dahan'},{date:'2026-03-04',name:'Holi'},{date:'2026-03-19',name:'Chaitra Sukladi / Gudi Padava / Ugadi / Cheti Chand'},{date:'2026-03-20',name:'Jamat-Ul-Vida'},{date:'2026-03-26',name:'Ram Navami'},{date:'2026-04-05',name:'Easter Sunday'},{date:'2026-04-14',name:'Vaisakhi / Meshadi (Tamil New Year)'},{date:'2026-04-15',name:'Vaisakhadi / Bahag Bihu / Vishu'},{date:'2026-05-09',name:'Guru Rabindranath Tagore’s Birthday'},{date:'2026-07-16',name:'Rath Yatra'},{date:'2026-08-15',name:'Parsi New Year / Nauraj'},{date:'2026-08-26',name:'Onam / Thiru Onam'},{date:'2026-08-28',name:'Varamahalakshmi Vrata'},{date:'2026-08-28',name:'Raksha Bandhan'},{date:'2026-09-04',name:'Janmashtami'},{date:'2026-10-18',name:'Dussehra (Saptami)'},{date:'2026-10-19',name:'Dussehra (Mahashtami)'},{date:'2026-10-20',name:'Dussehra (Mahanavami)'},{date:'2026-10-26',name:'Maharishi Valmiki’s Birthday'},{date:'2026-10-29',name:'Karaka Chaturthi / Karwa Chauth'},{date:'2026-11-01',name:'Kannada Rajyotsava'},{date:'2026-11-08',name:'Naraka Chaturdashi'},{date:'2026-11-09',name:'Govardhan Puja'},{date:'2026-11-11',name:'Bhai Duj'},{date:'2026-11-15',name:'Pratihar Shashthi / Chhath Puja'},{date:'2026-11-24',name:'Guru Teg Bahadur’s Martyrdom Day'},{date:'2026-12-23',name:'Hazrat Ali’s Birthday'},{date:'2026-12-24',name:'Christmas Eve'}
];
const doptKarnatakaRH2027=[
 {date:'2027-01-01',name:'New Year’s Day'},{date:'2027-02-15',name:'Madhva Navami'},{date:'2027-03-05',name:'Jamat-ul-Vida'},{date:'2027-04-15',name:'Sri Ramanavami'},{date:'2027-05-10',name:'Ramanujacharya Jayanti'},{date:'2027-05-11',name:'Shankaracharya Jayanti'},{date:'2027-05-20',name:'Buddha Purnima'},{date:'2027-08-13',name:'Varamahalakshmi Vrata'},{date:'2027-08-16',name:'Rig Upakarma'},{date:'2027-08-17',name:'Yajur Upakarma'},{date:'2027-08-24',name:'Krishna Janmashtami'},{date:'2027-09-03',name:'Swarna Gowri Vrata'},{date:'2027-09-08',name:'Nativity Feast / Kanyamariamma Jayanti'},{date:'2027-09-14',name:'Ananthapadmanabha Vrata'},{date:'2027-09-15',name:'Brahmashri Narayana Guru Jayanti'},{date:'2027-09-17',name:'Vishwakarma Jayanti'},{date:'2027-10-18',name:'Tula Sankramana Punya Kala'},{date:'2027-12-13',name:'Huttari Festival'},{date:'2027-12-24',name:'Christmas Eve'}
];
let doptYear=new Date().getFullYear(),doptMonth=new Date().getMonth(),doptSelected='',doptRange=null;
if(doptYear<2026||doptYear>2027){doptYear=2027;doptMonth=0;}
const sharedMonth = new URLSearchParams(location.search).get('month');
if (/^202[67]-(0[1-9]|1[0-2])$/.test(sharedMonth || '')) {
  doptYear = Number(sharedMonth.slice(0, 4));
  doptMonth = Number(sharedMonth.slice(5)) - 1;
}
const doptDateKey=(y,m,d)=>y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
for(let m=0;m<12;m++){const option=document.createElement('option');option.value=m;option.textContent=new Date(2026,m,1).toLocaleDateString('en-IN',{month:'short'});$('doptJumpMonth').append(option);}
const doptByDate=date=>doptHolidays.filter(h=>h.date===date);
let doptSavedRH=readStore('india-dopt-rh-shortlist',[]);
if(!Array.isArray(doptSavedRH))doptSavedRH=[];
const doptShowCG=$('doptShowCG'),doptShowKarnataka=$('doptShowKarnataka'),doptShowDelhiRH=$('doptShowDelhiRH');
function doptSelectedRH(){return [...(doptShowCG.checked?doptBengaluruRH2026:[]),...(doptShowKarnataka.checked?doptKarnatakaRH2027:[]),...(doptShowDelhiRH.checked?doptRestricted:[])];}
function doptAllSelectedEvents(date){return [...doptByDate(date).map(h=>({...h,kind:'compulsory'})),...doptBengaluruClosed2026.filter(h=>h.date===date).map(h=>({...h,kind:'bengaluru-closed'})),...doptSelectedRH().filter(h=>h.date===date).map(h=>({...h,kind:doptShowCG.checked&&doptBengaluruRH2026.includes(h)?'bengaluru-rh':doptShowKarnataka.checked&&doptKarnatakaRH2027.includes(h)?'karnataka-rh':'delhi-rh'}))];}
function updateDoptShortlistCount(){$('doptShortlistCount').textContent=doptSavedRH.length+' saved in my RH shortlist';}
function toggleDoptRH(date){const index=doptSavedRH.indexOf(date);if(index>=0)doptSavedRH.splice(index,1);else doptSavedRH.push(date);writeStore('india-dopt-rh-shortlist',doptSavedRH);renderDoptCalendar();}
const listViewToggle = $('doptListView');
function setHolidayListView(useList) {
  listViewToggle.setAttribute('aria-pressed', String(useList));
  $('doptMonthGrid').hidden = useList;
  $('doptCalendarCard').classList.toggle('is-list-view', useList);
  if (!doptSelected) {
    $('doptSelectedDate').textContent = useList ? 'Select a holiday to see its details.' : 'Select a date to see its details.';
  }
}
setHolidayListView(readStore('sarada-holiday-list-view', false) === true);
listViewToggle.onclick = () => {
  const useList = listViewToggle.getAttribute('aria-pressed') !== 'true';
  setHolidayListView(useList);
  writeStore('sarada-holiday-list-view', useList);
};

function renderDoptCalendar(){
 const first=new Date(doptYear,doptMonth,1),days=new Date(doptYear,doptMonth+1,0).getDate(),grid=$('doptMonthGrid');
 $('doptShareStatus').textContent='';
 $('doptMonthLabel').textContent=first.toLocaleDateString('en-IN',{month:'long',year:'numeric'});
 $('doptJumpMonth').value=String(doptMonth);$('doptJumpYear').value=String(doptYear);
 grid.replaceChildren();
 for(const [short,long] of [['Su','Sunday'],['Mo','Monday'],['Tu','Tuesday'],['We','Wednesday'],['Th','Thursday'],['Fr','Friday'],['Sa','Saturday']]){const w=document.createElement('span');w.className='dopt-weekday';w.textContent=short;w.setAttribute('aria-label',long);grid.append(w);}
 for(let i=0;i<first.getDay();i++){const blank=document.createElement('span');blank.className='dopt-day-blank';blank.setAttribute('aria-hidden','true');grid.append(blank);}
 for(let day=1;day<=days;day++){
  const key=doptDateKey(doptYear,doptMonth,day),date=new Date(doptYear,doptMonth,day),events=doptAllSelectedEvents(key),b=document.createElement('button');
  b.type='button';b.className='dopt-day';b.textContent=day;
  if(date.getDay()===0||date.getDay()===6)b.classList.add('is-weekend');
  if(events.some(e=>e.kind==='compulsory'))b.classList.add('is-holiday');
  if(events.some(e=>e.kind==='bengaluru-closed'))b.classList.add('is-cg-closed');
  if(events.some(e=>e.kind==='bengaluru-rh'||e.kind==='karnataka-rh'||e.kind==='delhi-rh'))b.classList.add('is-restricted');
  if(key===today)b.classList.add('is-today');
  if(key===doptSelected)b.classList.add('is-selected');
  if(doptRange&&key>=doptRange.start&&key<=doptRange.end)b.classList.add('is-leave-range');
  b.setAttribute('aria-label',date.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+(events.length?': '+events.map(e=>e.name).join(', '):''));
  if(events.length)b.title=events.map(e=>e.name).join(' · ');
  b.onclick=()=>{doptSelected=key;renderDoptCalendar();showDoptDate(key);};
  grid.append(b);
 }
 const monthKey=doptYear+'-'+String(doptMonth+1).padStart(2,'0');
 const monthEvents=doptHolidays.filter(h=>h.date.startsWith(monthKey)).map(h=>({...h,kind:'compulsory'}));
 const monthClosed=doptBengaluruClosed2026.filter(h=>h.date.startsWith(monthKey)).map(h=>({...h,kind:'bengaluru-closed'}));
 const monthRH=doptSelectedRH().filter(h=>h.date.startsWith(monthKey)).map(h=>({...h,kind:doptShowCG.checked&&doptBengaluruRH2026.includes(h)?'bengaluru-rh':doptShowKarnataka.checked&&doptKarnatakaRH2027.includes(h)?'karnataka-rh':'delhi-rh'}));
 const list=$('doptHolidayList');list.replaceChildren();
 if(!monthEvents.length&&!monthClosed.length&&!monthRH.length){const p=document.createElement('p');p.className='dopt-no-holidays';p.textContent='No holidays or selected RH references listed for this month.';list.append(p);}
 const addAgenda=(h)=>{
  const isRH=h.kind.endsWith('-rh'),row=document.createElement('div');row.className='dopt-agenda-row '+h.kind;
  const pick=document.createElement('button');pick.type='button';pick.className='dopt-holiday-item';pick.onclick=()=>{doptSelected=h.date;renderDoptCalendar();showDoptDate(h.date);};
  const date=new Date(h.date+'T00:00:00'),day=document.createElement('span');day.className='dopt-holiday-date';day.textContent=date.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  const name=document.createElement('span');name.className='dopt-holiday-name';name.textContent=h.name+(h.moon?' *':'')+(h.kind==='compulsory'?' · DoPT':h.kind==='bengaluru-closed'?' · Bengaluru closed':h.kind==='bengaluru-rh'?' · Bengaluru RH':h.kind==='karnataka-rh'?' · Karnataka State RH':' · Delhi RH reference');
  pick.append(day,name);row.append(pick);
  if(isRH){const saved=doptSavedRH.includes(h.date),save=document.createElement('button');save.type='button';save.className='dopt-rh-save';save.textContent=saved?'★ Saved':'☆ Save';save.setAttribute('aria-pressed',String(saved));save.setAttribute('aria-label',(saved?'Remove ':'Add ')+h.name+' from personal RH shortlist');save.onclick=()=>toggleDoptRH(h.date);row.append(save);}
  list.append(row);
 };
 [...monthEvents,...monthClosed,...monthRH].forEach(addAgenda);
 $('doptPrev').disabled=doptYear===2026&&doptMonth===0;$('doptNext').disabled=doptYear===2027&&doptMonth===11;
 updateDoptShortlistCount();
 if(doptSelected&&doptSelected.startsWith(monthKey))showDoptDate(doptSelected);else $('doptSelectedDate').textContent = $('doptMonthGrid').hidden
  ? 'Select a holiday to see its details.' : 'Select a date to see its details.';
}
function showDoptDate(key){
 const events=doptAllSelectedEvents(key),d=new Date(key+'T00:00:00');
 $('doptSelectedDate').textContent=d.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' — '+(events.length?events.map(e=>e.name+' ('+e.kind.replaceAll('-',' ')+')').join(' · '):'No holiday or selected RH reference.');
}
[doptShowCG,doptShowKarnataka,doptShowDelhiRH].forEach(el=>el.onchange=()=>{renderDoptCalendar();if(doptSelected)showDoptDate(doptSelected);});
$('doptPrev').onclick=()=>{if(doptYear===2026&&doptMonth===0)return;const d=new Date(doptYear,doptMonth-1,1);doptYear=d.getFullYear();doptMonth=d.getMonth();doptSelected='';renderDoptCalendar();};
$('doptNext').onclick=()=>{if(doptYear===2027&&doptMonth===11)return;const d=new Date(doptYear,doptMonth+1,1);doptYear=d.getFullYear();doptMonth=d.getMonth();doptSelected='';renderDoptCalendar();};
for(const id of ['doptJumpMonth','doptJumpYear'])$(id).onchange=()=>{doptMonth=Number($('doptJumpMonth').value);doptYear=Number($('doptJumpYear').value);doptSelected='';renderDoptCalendar();};
$('doptToday').onclick=()=>{const now=new Date();if(now.getFullYear()<2026||now.getFullYear()>2027)return;doptYear=now.getFullYear();doptMonth=now.getMonth();doptSelected=localISO(now);renderDoptCalendar();};
$('doptToday').hidden=new Date().getFullYear()<2026||new Date().getFullYear()>2027;
$('doptShare').onclick = () => {
  const url = new URL('./', location.href);
  url.searchParams.set('month', doptYear + '-' + String(doptMonth + 1).padStart(2, '0'));
  url.hash = 'calendar';
  const title = $('doptMonthLabel').textContent + ' · Government holidays';
  const status = $('doptShareStatus');
  if (window.SaradaDashboardLayout?.shareLink) {
    return window.SaradaDashboardLayout.shareLink(title, url.href, status, 'Month link copied.');
  }
  return copyText(url.href, status, 'Month link copied.');
};
$('doptPrint').onclick=()=>{document.body.classList.add('print-dopt');window.print();};
window.addEventListener('afterprint',()=>document.body.classList.remove('print-dopt'));
renderDoptCalendar();

// Public static feed and annual view remain available without an admin backend.
const nextListed=doptHolidays.filter(h=>h.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
if(nextListed){const remaining=Core.days(today,nextListed.date),when=new Date(nextListed.date+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});$('nextHoliday').textContent='Next listed compulsory holiday: '+nextListed.name+' · '+when+' · '+(remaining===0?'today':remaining===1?'tomorrow':remaining+' days away')+(nextListed.moon?' · Moon-dependent date may change.':'');}
else $('nextHoliday').textContent='The 2026–27 holiday reference has ended. Check the issuing authority for later years.';
$('copyHolidayFeed').onclick=()=>copyText(new URL('./central-government-holidays.ics',location.href).href,$('feedStatus'),'Link copied. In Google Calendar, go to Other calendars → From URL.');

// Leave-window preview: local, date-only arithmetic; no personal data is stored.
const leaveStart=$('leaveStart'),leaveEnd=$('leaveEnd');
const leaveDefault=(today>='2026-01-01'&&today<='2027-12-31')?today:'2027-01-01';
leaveStart.value=leaveDefault;
leaveEnd.value=Core.shift(leaveDefault,3)>'2027-12-31'?'2027-12-31':Core.shift(leaveDefault,3);
function clearLeaveResult(){doptRange=null;$('leaveResult').hidden=true;$('leaveError').textContent='';renderDoptCalendar();}
[leaveStart,leaveEnd,$('leaveSaturdayWorking')].forEach(el=>el.addEventListener('change',clearLeaveResult));
$('leaveForm').onsubmit=e=>{
 e.preventDefault();$('leaveError').textContent='';$('leaveResult').hidden=true;
 try{
  const p=window.IndiaLeaveWindow.plan(leaveStart.value,leaveEnd.value,doptHolidays,doptBengaluruClosed2026,$('leaveSaturdayWorking').checked);
  for(const [id,value] of [['leaveTotal',p.span],['leaveWeekend',p.weekends],['leaveClosed',p.closed],['leaveNeeded',p.leaveDays]])$(id).textContent=String(value);
  $('leaveSummary').textContent=p.leaveDays+' possible working '+(p.leaveDays===1?'day':'days')+' in this '+p.span+'-day period. Restricted holidays are not subtracted.';
  const list=$('leaveEvents');list.replaceChildren();
  if(p.events.length){const h=document.createElement('h3');h.textContent='Listed holidays in this window';list.append(h);for(const holiday of p.events){const row=document.createElement('p');row.textContent=new Date(holiday.date+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})+' · '+holiday.name+' ('+holiday.kind+(holiday.fallsOnWeekend?', weekend':'')+')';list.append(row);}}
  doptRange={start:leaveStart.value,end:leaveEnd.value};doptYear=Number(leaveStart.value.slice(0,4));doptMonth=Number(leaveStart.value.slice(5,7))-1;renderDoptCalendar();$('leaveResult').hidden=false;
 }catch(error){doptRange=null;$('leaveError').textContent=error.message;renderDoptCalendar();}
};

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
window.SaradaDashboardLayout?.renderCalendarCards(null, [], null);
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
    const calendars = Array.isArray(data.calendars) ? data.calendars.filter(Boolean) : [];
    window.SaradaDashboardLayout?.renderCalendarCards(dashboardLayout, calendars, data.dashboardPdfs);
  } catch {
    // The published PDF links and holiday list are available without this request.
  }
})();

if('serviceWorker' in navigator && location.protocol==='https:'){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}),{once:true});
}

