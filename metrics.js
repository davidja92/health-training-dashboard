(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HealthMath=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=(x,a=0,b=100)=>Math.min(b,Math.max(a,x));
const dayAdd=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const dayKey=(date=new Date(),zone=Intl.DateTimeFormat().resolvedOptions().timeZone)=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);const v=k=>p.find(x=>x.type===k).value;return v('year')+'-'+v('month')+'-'+v('day')};
const series=(end,n)=>Array.from({length:n},(_,i)=>dayAdd(end,i-n+1));
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const ordered=(a,b,primary)=>Number(b.source===primary)-Number(a.source===primary);
function daily(rows,day,primary='garmin'){
 const rec=rows.filter(x=>x.day===day).sort((a,b)=>ordered(a,b,primary));
 const result={day,sources:{}};
 for(const field of ['sleep_seconds','deep_seconds','light_seconds','rem_seconds','awake_seconds','hrv_ms','resting_bpm','steps']){
  const candidates=field==='hrv_ms'?rec.filter(x=>x.source===primary):rec;
  const hit=candidates.find(x=>finite(x[field]));
  result[field]=hit?hit[field]:null;
  if(hit)result.sources[field]=hit.source;
 }
 return result;
}
function baseline(rows,day,field,primary='garmin'){
 const values=series(dayAdd(day,-1),60).map(d=>daily(rows,d,primary)[field]).filter(finite);
 if(values.length<14)return {n:values.length,mean:null,low:null,high:null,sd:null};
 const avg=mean(values),sd=Math.sqrt(values.reduce((a,x)=>a+(x-avg)**2,0)/(values.length-1));
 return {n:values.length,mean:avg,sd,low:avg-1.3*sd,high:avg+1.3*sd};
}
function start(x){if(x.start_utc){let ms=Date.parse(x.start_utc);if(finite(ms))return ms;}return null;}
function dedupe(rows,primary='garmin'){
 const out=[];
 for(const row of [...rows].sort((a,b)=>ordered(a,b,primary))){
  const t=start(row);
  const match=out.find(x=>x.source!==row.source&&t!==null&&start(x)!==null&&Math.abs(start(x)-t)<=300000&&finite(x.duration_seconds)&&finite(row.duration_seconds)&&Math.abs(x.duration_seconds-row.duration_seconds)<=.2*Math.max(x.duration_seconds,row.duration_seconds));
  if(!match){out.push({...row});continue;}
  for(const [k,v] of Object.entries(row))if(match[k]==null&&v!=null&&!['source','activity_id','user_id'].includes(k))match[k]=v;if(row.raw_summary&&typeof row.raw_summary==='object'){const a=match.raw_summary||{};match.raw_summary={...row.raw_summary,...a};for(const k of ['active_kcal','route','route_points'])if(a[k]==null&&row.raw_summary[k]!=null)match.raw_summary[k]=row.raw_summary[k];}
 }
 return out.sort((a,b)=>(start(b)||0)-(start(a)||0)||b.local_day.localeCompare(a.local_day));
}
function trimp(workout,rest,max){
 const dur=workout.duration_seconds,avg=workout.average_bpm;
 if(!finite(dur)||dur<=0||!finite(avg)||!finite(rest)||!finite(max)||max<=rest)return null;
 const r=clamp((avg-rest)/(max-rest),0,1);
 return dur/60*r*.64*Math.exp(1.92*r);
}
function loadDays(rows,workouts,coverage,day,primary,max,n=42){
 return series(day,n).map(d=>{
  const w=workouts.filter(x=>x.local_day===d);
  if(!w.length)return {day:d,value:coverage.some(c=>c.day===d&&c.kind==='activities'&&c.source===primary)?0:null};
  const loads=w.map(x=>trimp(x,daily(rows,d,primary).resting_bpm,max));
  return {day:d,value:loads.every(finite)?loads.reduce((a,x)=>a+x,0):null};
 });
}
function rolling(days,n){const a=days.slice(-n).map(x=>x.value);return a.length===n&&a.every(finite)?mean(a):null}
function readiness({hrv,hrvNormal,sleep,sleepGoal,rest,restNormal,fitness,fatigue}){
 if(![hrv,sleep,rest].some(finite))return {score:null,components:[]};
 const components=[];
 if(finite(hrv)&&finite(hrvNormal)&&hrvNormal>0)components.push({name:'HRV',weight:40,score:clamp(100*hrv/hrvNormal)});
 if(finite(sleep)&&finite(sleepGoal)&&sleepGoal>0)components.push({name:'Sleep',weight:25,score:clamp(100*(sleep/3600)/sleepGoal)});
 if(finite(rest)&&rest>0&&finite(restNormal)&&restNormal>0)components.push({name:'Resting heart rate',weight:20,score:clamp(100*restNormal/rest)});
 if(finite(fitness)&&finite(fatigue))components.push({name:'Load balance',weight:15,score:fatigue===0?100:clamp(100*fitness/fatigue)});
 const weight=components.reduce((a,x)=>a+x.weight,0);
 return {score:weight?Math.round(components.reduce((a,x)=>a+x.score*x.weight,0)/weight):null,components};
}
function typeOf(w){let s=String(w.activity_type||w.activity_name||'').toLowerCase();if(/strength|weight|lift|resistance/.test(s))return 'strength';if(/run|jog|walk|cycling|bike|swim|cardio|elliptical|row/.test(s))return 'cardio';return 'other'}
function muscleEstimate(workouts,day){
 const names=['Chest','Shoulders','Back','Arms','Core','Quads','Glutes','Hamstrings','Calves'];
 const hits=Object.fromEntries(names.map(n=>[n,0]));let count=0;
 for(const w of workouts){let age=(Date.parse(day+'T12:00:00Z')-Date.parse(w.local_day+'T12:00:00Z'))/86400000;
  if(age<0||age>3||!finite(w.duration_seconds))continue;const typ=String(w.activity_type||w.activity_name||'').toLowerCase();
  let groups=/run|walk|jog/.test(typ)?['Quads','Glutes','Hamstrings','Calves','Core']:/bike|cycl/.test(typ)?['Quads','Glutes','Hamstrings','Calves']:/swim|row/.test(typ)?['Back','Shoulders','Arms','Core']:/strength|weight|lift/.test(typ)?names:[];
  if(!groups.length)continue;count++;for(const g of groups)hits[g]+=Math.min(w.duration_seconds/3600,1.5)*Math.exp(-age/1.4)*45;
 }
 return Object.fromEntries(names.map(n=>[n,count?Math.round(clamp(100-hits[n])):null]));
}
function classifyPlan(day,trainingDays=5){
 const dow=new Date(day+'T12:00:00Z').getUTCDay();
 const slots=[1,2,4,5,6,3,0].slice(0,Math.max(1,Math.min(7,trainingDays)));
 if(!slots.includes(dow))return {type:'rest',title:'Recovery'};
 return dow===2||dow===5||dow===0?{type:'cardio',title:'Steady cardio'}:{type:'strength',title:dow===1?'Upper body strength':dow===4?'Lower body strength':'Full body strength'};
}
return {finite,clamp,dayAdd,dayKey,series,mean,daily,baseline,dedupe,trimp,loadDays,rolling,readiness,typeOf,muscleEstimate,classifyPlan};
});

