(function () {
  'use strict';
  const script=document.currentScript;
  const ROOT=new URL('../',script.src);
  const $=id=>document.getElementById(id);
  const input=$('journalArchiveQuery'), categorySelect=$('journalArchiveCategory');
  const list=$('journalArchiveList'), status=$('journalArchiveStatus');
  const count=$('journalArchiveCount'), showMore=$('journalArchiveShowMore');
  if(!input||!categorySelect||!list||!status||!count||!showMore)return;
  const CACHE_KEY='sarada-site-journal-archive-v2', CACHE_TTL=60*60*1000;
  const PAGE_LIMIT=250, VISIBLE_LIMIT=80, params=new URLSearchParams(location.search);
  let entries=[], loading=false, loadState='loading', loadedPages=0, visibleLimit=VISIBLE_LIMIT;
  input.value=params.get('q')||'';

  function clean(value,max){const text=String(value==null?'':value).replace(/\s+/g,' ').trim();return text.length>max?text.slice(0,max-1).trimEnd()+'…':text;}
  function normalize(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function compact(post){
    if(!post||typeof post!=='object')return null;
    const slug=clean(post.slug,180),title=clean(post.title,180);
    if(!slug||!title)return null;
    const category=clean(post.archiveCategory||post.keywords||(post.category==='Journal'?'Journal':post.category)||'Journal',60);
    return {slug,title,category,archiveCategory:category,href:clean(post.href||('./?post='+encodeURIComponent(slug)),260),summary:clean(post.excerpt||post.summary||(post.cover&&post.cover.caption)||'Open this published Journal entry.',240),publishedAt:clean(post.publishedAt||'',80)};
  }
  function readCache(){
    try{
      const data=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');
      if(!data||data.complete!==true||!Array.isArray(data.entries))return null;
      const age=Date.now()-Number(data.savedAt||0);
      if(!Number.isFinite(age)||age<0||age>CACHE_TTL)return null;
      return {entries:data.entries.map(compact).filter(Boolean),pages:Number(data.pages)||0};
    }catch(_){return null;}
  }
  function writeCache(items){
    try{localStorage.setItem(CACHE_KEY,JSON.stringify({savedAt:Date.now(),complete:true,pages:loadedPages,entries:items}));}
    catch(_){status.textContent='Archive loaded for this visit, but browser storage is unavailable.';}
  }
  function appendHighlighted(target,value,tokens){
    const text=String(value||''),terms=Array.from(new Set(tokens.filter(term=>term.length>1))).sort((a,b)=>b.length-a.length);
    if(!terms.length){target.textContent=text;return;}
    const escapeRegex=value=>value.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');
    const pattern=new RegExp('('+terms.map(escapeRegex).join('|')+')','ig');
    let last=0,match;
    while((match=pattern.exec(text))){
      if(match.index>last)target.append(document.createTextNode(text.slice(last,match.index)));
      const mark=document.createElement('mark');mark.textContent=match[0];target.append(mark);
      last=match.index+match[0].length;
    }
    if(last<text.length)target.append(document.createTextNode(text.slice(last)));
  }
  function score(entry,tokens){
    const title=normalize(entry.title),category=normalize(entry.category),summary=normalize(entry.summary),combined=title+' '+category+' '+summary;
    let points=0;
    for(const token of tokens){
      if(!combined.includes(token))return 0;
      points+=title===token?12:title.startsWith(token)?8:title.includes(token)?5:category.includes(token)?3:summary.includes(token)?1:0;
    }
    return points;
  }
  function render(){
    const tokens=normalize(input.value).trim().split(/\s+/).filter(Boolean).slice(0,8),chosen=categorySelect.value;
    const ranked=entries.map(entry=>({entry,score:tokens.length?score(entry,tokens):1}))
      .filter(item=>item.score>0&&(!chosen||item.entry.category===chosen))
      .sort((a,b)=>b.score-a.score||(Date.parse(b.entry.publishedAt)||0)-(Date.parse(a.entry.publishedAt)||0));
    const visible=ranked.slice(0,visibleLimit);
    list.replaceChildren();
    for(const {entry} of visible){
      const link=document.createElement('a');link.className='journal-archive-card';link.href='./?post='+encodeURIComponent(entry.slug);
      const meta=document.createElement('div');meta.className='journal-archive-meta';
      const category=document.createElement('span');category.textContent=entry.category;meta.append(category);
      if(entry.publishedAt){
        const date=new Date(entry.publishedAt);
        if(Number.isFinite(date.getTime())){
          const time=document.createElement('time');time.dateTime=entry.publishedAt;
          time.textContent=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(date);meta.append(time);
        }
      }
      const title=document.createElement('h3');appendHighlighted(title,entry.title,tokens);
      const summary=document.createElement('p');appendHighlighted(summary,entry.summary,tokens);
      const read=document.createElement('span');read.className='journal-archive-read';read.textContent='Read entry →';
      link.append(meta,title,summary,read);list.append(link);
    }
    count.textContent=(tokens.length||chosen)?ranked.length+' matching '+(ranked.length===1?'entry':'entries'):ranked.length+' published '+(ranked.length===1?'entry':'entries');
    showMore.hidden=visible.length>=ranked.length;
    showMore.textContent='Show more entries ('+(ranked.length-visible.length)+' remaining)';
    if(loadState==='loading')status.textContent='Indexing the complete Journal archive · '+entries.length+' entries found so far…';
    else if(loadState==='partial')status.textContent='The archive index is incomplete because the page limit was reached or the service stopped responding. Try again later or browse the regular Journal page.';
    else if(loadState==='error'&&!entries.length)status.textContent='The Journal service is unavailable. Please try again later; the rest of the website remains available.';
    else if(!entries.length)status.textContent='No published Journal entries are currently available.';
    else status.textContent=entries.length+' entries indexed from '+loadedPages+' archive pages. Search matches in titles, categories and summaries.';
  }
  function updateCategories(){
    const selected=categorySelect.value,categories=Array.from(new Set(entries.map(entry=>entry.category).filter(Boolean))).sort((a,b)=>a.localeCompare(b));
    categorySelect.replaceChildren(new Option('All categories',''));categories.forEach(value=>categorySelect.add(new Option(value,value)));
    categorySelect.value=categories.includes(selected)?selected:'';
  }
  async function fetchPage(endpoint,offset){
    const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',cache:'no-store',signal:controller.signal,body:JSON.stringify({action:'blogList',category:'',offset})});
      if(!response.ok)throw new Error('Journal request failed.');
      const result=await response.json();
      if(result.error==='AUTH_REQUIRED'||result.error==='Unknown action.')return {posts:[],nextOffset:null};
      if(!result.ok||!result.data)throw new Error('Journal response unavailable.');
      return result.data;
    }finally{window.clearTimeout(timeout);}
  }
  async function loadArchive(){
    if(loading)return;loading=true;
    const cached=readCache();
    if(cached){entries=cached.entries;loadedPages=cached.pages;loadState='ready';updateCategories();render();loading=false;return;}
    loadState='loading';render();
    try{
      const configResponse=await fetch(new URL('india-config.json',ROOT),{cache:'no-store'});
      if(!configResponse.ok)throw new Error('Journal configuration unavailable.');
      const config=await configResponse.json(),endpoint=config.backendUrl;
      if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint||''))throw new Error('Journal endpoint unavailable.');
      const collected=new Map(),visited=new Set();let offset=0,complete=false;
      while(loadedPages<PAGE_LIMIT){
        const key=String(offset);if(visited.has(key))throw new Error('Repeated page offset.');visited.add(key);
        const data=await fetchPage(endpoint,offset);
        (Array.isArray(data.posts)?data.posts:[]).map(compact).filter(Boolean).forEach(item=>collected.set(item.slug,item));
        loadedPages++;entries=Array.from(collected.values()).sort((a,b)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0));
        const next=data.nextOffset;
        if(next===null||next===undefined||next===''||String(next)===String(offset)){complete=true;break;}
        offset=next;updateCategories();render();
      }
      loadState=complete?'ready':'partial';if(complete)writeCache(entries);
    }catch(_){loadState=entries.length?'partial':'error';}
    loading=false;updateCategories();render();
  }
  input.addEventListener('input',()=>{
    visibleLimit=VISIBLE_LIMIT;const url=new URL(location.href);
    if(input.value.trim())url.searchParams.set('q',input.value.trim());else url.searchParams.delete('q');
    history.replaceState(history.state,'',url);render();
  });
  categorySelect.addEventListener('change',()=>{visibleLimit=VISIBLE_LIMIT;render();});
  showMore.addEventListener('click',()=>{visibleLimit+=VISIBLE_LIMIT;render();});
  loadArchive();
})();