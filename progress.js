(function(root){
'use strict';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=n=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:1}):'—';
const dayAdd=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const known=v=>typeof v==='number'&&Number.isFinite(v);
const card=(heading,body,span='span6')=>'<section class="card '+span+'"><div class="card-head"><h2>'+e(heading)+'</h2></div><div class="card-content">'+body+'</div></section>';
function measure(req,values){
 const ratios=req.map((r,i)=>known(values?.[i]?.value)&&r.target>0?Math.max(0,Math.min(1,values[i].value/r.target)):null);
 const reported=ratios.filter(x=>x!==null).length,met=ratios.filter(x=>x===1).length;
 return {reported,met,total:req.length,percent:req.length&&reported===req.length?(met===req.length?100:Math.min(99,Math.round(ratios.reduce((a,b)=>a+b,0)/req.length*100))):null};
}
function rank(ch){
 const req=ch.requirements||[{metric:ch.metric,target:ch.target}];
 const rows=(ch.participants||[]).map(p=>({...p,...measure(req,ch.requirements?p.progress:[{value:p.value}])})).sort((a,b)=>(b.percent??-1)-(a.percent??-1)||String(a.alias).localeCompare(String(b.alias)));
 let previous=null,position=0;return rows.map((r,i)=>{if(r.percent===null)return {...r,rank:null};if(r.percent!==previous)position=i+1;previous=r.percent;return {...r,rank:position};});
}
function streak(days,today){
 const unique=[...new Set(days.filter(d=>typeof d==='string'&&d<=today))].sort();let longest=0,run=0,prev=null;
 for(const d of unique){run=prev&&dayAdd(prev,1)===d?run+1:1;longest=Math.max(longest,run);prev=d;}
 return {current:prev&&(prev===today||prev===dayAdd(today,-1))?run:null,longest:longest||null,last:prev};
}
const validHabits=new Set(['water','protein','supplements','energy','calories','muscle_soreness','soreness','body_weight','weight']);
function achievements(c){
 const logs=(c.checkins||[]).filter(x=>validHabits.has(x.habit)&&x.value!==null&&x.value!==undefined&&x.day<=c.today),d=[...new Set(logs.map(x=>x.day))];
 const w=[...new Set((c.workouts||[]).filter(x=>x.local_day<=c.today).map(x=>x.local_day))],s=(c.history||[]).filter(x=>x.day<=c.today),strength=[...new Set(s.map(x=>x.day))];
 const by=new Map();for(const r of s){if(!known(r.weight)||!known(r.reps)||r.reps<=0||!String(r.name||'').trim())continue;const k=String(r.name).trim().toLowerCase().replace(/\s+/g,' '),old=by.get(k);if(!old||r.weight>old.weight||r.weight===old.weight&&r.day>old.day)by.set(k,r);}
 return {streak:streak(d,c.today),loggedToday:d.includes(c.today),badges:[['First check-in',d.length>=1],['3 check-in days',d.length>=3],['One week of check-ins',d.length>=7],['First recorded workout',w.length>=1],['First strength log',strength.length>=1],['5 workout days logged',w.length>=5]],records:[...by.values()].sort((a,b)=>b.day.localeCompare(a.day)||a.name.localeCompare(b.name)).slice(0,6)};
}
function reminders(data,c){
 const items=[];if(!c||!c.today)return items;
 if(!achievements(c).loggedToday)items.push({title:'Daily check-in',text:'No habits recorded today yet.',nav:'checkin'});
 for(const ch of [...(data.personal||[]),...(data.challenges||[])]){
  if(ch.start>data.today&&ch.start<=dayAdd(data.today,7))items.push({title:ch.title,text:'Starts '+ch.start,tab:'challenges'});
  if(!ch.requirements||!ch.joined||ch.start>data.today||ch.end<data.today||(ch.joined_day&&ch.joined_day>data.today))continue;
  const pending=ch.requirements.filter((r,i)=>r.metric==='manual'&&!(known(ch.progress?.[i]?.value)&&ch.progress[i].value>=r.target)&&!(ch.manual_entries||[]).some(v=>v.day===data.today&&v.requirement===i+1)).length;
  if(pending)items.push({title:ch.title,text:pending+' custom '+(pending===1?'answer':'answers')+' still unrecorded today.',tab:'challenges'});
 }
 return items;
}
function render(data,c){
 const a=achievements(c),notices=reminders(data,c),st=a.streak;
 const alerts=notices.length?notices.map(x=>'<div class="progress-reminder"><div><strong>'+e(x.title)+'</strong><p class="small muted">'+e(x.text)+'</p></div><button class="outline-btn" '+(x.nav?'data-nav="'+e(x.nav)+'"':'data-action="group-tab" data-id="'+e(x.tab)+'"')+'>Open</button></div>').join(''):'<p class="group-empty">You’re caught up. No reminders right now.</p>';
 const custom=[...(data.personal||[]),...(data.challenges||[]).filter(ch=>ch.joined&&ch.requirements)].filter(ch=>{const req=ch.requirements||[{target:ch.target}],v=ch.requirements?ch.progress:[{value:ch.value}];return measure(req,v).met===req.length;}).map(ch=>[ch.title,true]); const badges=[...a.badges,...custom].map(([label,done])=>'<div class="achievement '+(done?'earned':'')+'"><span class="achievement-icon" aria-hidden="true">'+(done?'✓':'○')+'</span><div><strong>'+e(label)+'</strong><small>'+ (done?'Earned':'Not recorded yet')+'</small></div></div>').join('');
 const streakHTML='<div class="progress-stat"><span class="muted small">Current recorded streak</span><b>'+ (st.current===null?'—':f(st.current))+'</b><span class="small muted">'+(st.current===null?'No continuing recorded streak':'consecutive days with a manual habit entry')+'</span></div><div class="progress-stat"><span class="muted small">Longest recorded streak</span><b>'+f(st.longest)+'</b></div><p class="small muted">Unlogged days are unknown, not failed habits. Streaks reward keeping a journal, not restricting food or training without rest.</p>';
 const rec=a.records.length?a.records.map(x=>'<div class="progress-reminder"><div><strong>'+e(x.name)+'</strong><p class="small muted">Recorded '+e(x.day)+'</p></div><b>'+f(x.weight)+' lb</b></div>').join(''):'<p class="group-empty">Log completed sets in Strength studio to see your recorded best weights.</p>';
 return card('Reminders',alerts+'<p class="small muted">In-app reminders only. No texts, emails or push messages.</p>','span12')+card('Check-in streaks',streakHTML)+card('Achievements','<div class="achievement-grid">'+badges+'</div>')+card('Personal records',rec+'<p class="small muted">Best recorded weight for each listed exercise. This is private and not a recommendation to lift more.</p><button class="outline-btn" data-nav="training">Open training</button>','span12');
}
function highlights(data){
 return card('Group highlights','<p class="small muted">Members can opt in to share accomplishments. Only shared workout totals and completed group challenges appear.</p>'+((data.milestones||[]).length?data.milestones.map(x=>'<article class="highlight-row"><span class="achievement-icon" aria-hidden="true">'+(x.kind==='challenge'?'★':'✓')+'</span><div><strong>'+e(x.alias)+'</strong><p>'+e(x.kind==='challenge'?'Completed '+x.label:x.label+': '+f(x.count))+'</p></div></article>').join(''):'<p class="group-empty">No shared highlights yet.</p>')+'<button class="outline-btn" data-action="group-tab" data-id="privacy">Sharing choices</button>','span12');
}
root.GroupProgress={measure,rank,streak,achievements,reminders,render,highlights};if(typeof module!=='undefined')module.exports=root.GroupProgress;
})(typeof window!=='undefined'?window:globalThis);


