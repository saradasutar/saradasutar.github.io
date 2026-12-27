/* Date-only planning helper. No leave eligibility or office policy inference. */
(function(root){
 'use strict';
 const DAY=86400000;
 function day(value){
  if(!/^\d{4}-(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$/.test(value||''))throw Error('Choose a valid calendar date.');
  const [y,m,d]=value.split('-').map(Number),date=new Date(Date.UTC(y,m-1,d));
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)throw Error('Choose a valid date.');
  return date;
 }
 function isWeekend(date,saturdayWorking){
  const weekday=date.getUTCDay();
  return weekday===0||(!saturdayWorking&&weekday===6);
 }
 function plan(start,end,holidays,localHolidays=[],saturdayWorking=false){
  const first=day(start),last=day(end),span=Math.round((last-first)/DAY)+1;
  if(span<1)throw Error('End date must be on or after start date.');
  if(span>366)throw Error('Choose a period of at most 366 days.');
  const indexed=new Map();
  for(const h of holidays){if(h?.date){const prior=indexed.get(h.date);indexed.set(h.date,{...h,name:prior&&prior.name!==h.name?prior.name+' / '+h.name:h.name,kind:'DoPT compulsory'});}}
  for(const h of localHolidays){if(h?.date&&!indexed.has(h.date))indexed.set(h.date,{...h,kind:'Bengaluru 2026 closed'});}
  let weekends=0,closed=0,leaveDays=0;const events=[];
  for(let i=0;i<span;i++){
   const date=new Date(+first+i*DAY),key=date.toISOString().slice(0,10),weekend=isWeekend(date,saturdayWorking),holiday=indexed.get(key);
   if(weekend)weekends++;else if(holiday)closed++;else leaveDays++;
   if(holiday)events.push({date:key,name:holiday.name,kind:holiday.kind,fallsOnWeekend:weekend});
  }
  return {span,weekends,closed,leaveDays,events};
 }
 function breaks(years,holidays,from,saturdayWorking=false,withLeave=false){
  if(!years.length)return [];
  const first=day(from), allowed=new Set(years);
  const last=day(Math.max(...years)+'-12-31');
  const closed=new Set(holidays.map(holiday=>holiday.date));
  const runs=[];
  let run;
  for(let tick=+first;tick<=+last;tick+=DAY){
   const date=new Date(tick);
   const key=date.toISOString().slice(0,10);
   const weekend=isWeekend(date,saturdayWorking);
   const holiday=closed.has(key);
   if(!allowed.has(date.getUTCFullYear())||(!weekend&&!holiday)){
    run=undefined;
    continue;
   }
   if(!run){
    run={start:key,end:key,days:0,weekend:false,holiday:false};
    runs.push(run);
   }
   run.end=key;
   run.days++;
   run.weekend ||= weekend;
   run.holiday ||= holiday;
  }
  if(!withLeave)return runs.filter(item=>item.days>=3&&item.weekend&&item.holiday);
  const options=[];
  for(let i=1;i<runs.length;i++){
   const left=runs[i-1], right=runs[i];
   if(!(left.weekend||right.weekend)||!(left.holiday||right.holiday))continue;
   if(+day(right.start)-day(left.end)!==2*DAY)continue;
   const leaveDate=new Date(+day(left.end)+DAY);
   if(!allowed.has(leaveDate.getUTCFullYear()))continue;
   options.push({start:left.start,end:right.end,days:left.days+right.days+1,
    leaveDate:leaveDate.toISOString().slice(0,10)});
  }
  return options;
 }
 const api={plan,breaks};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.IndiaLeaveWindow=api;
})(typeof globalThis!=='undefined'?globalThis:this);
