(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=v=>typeof v==='number'&&Number.isFinite(v),fmt=(v,n=0)=>finite(v)?v.toLocaleString(undefined,{maximumFractionDigits:n}):'—';
const defs=[
 ['water','Water','fl oz',0,1000,.1],['protein','Protein','g',0,1000,1],['energy','Energy','/5',1,5,1],['calories','Calories','kcal',0,20000,1],['soreness','Muscle soreness','/5',0,5,1],['body_weight','Body weight','lb',1,1500,.1],['supplements','Supplements','',0,0,1]
];
const goalKeys={water:'water_goal_oz',protein:'protein_goal_g',steps:'step_goal',sleep:'sleep_goal_hours'};
const goals=[['water_goal_oz','Water target (fl oz)',.1,1000,.1],['protein_goal_g','Protein target (g)',1,1000,1],['step_goal','Steps target',1,1000000,1]];
const key=s=>String(s??'').trim().toLowerCase();
const unique=a=>[...new Map((a||[]).map(s=>String(s).trim()).filter(Boolean).map(s=>[key(s),s])).values()];
const valueOf=(rows,day,habit)=>rows.find(r=>r.day===day&&r.habit===habit)?.value??null;
function parse(raw,min,max,step=1){
 if(raw===''||raw===null||raw===undefined||String(raw).trim()==='')return null;
 const v=Number(raw);if(!Number.isFinite(v)||v<min||v>max||(step===1&&!Number.isInteger(v))||(step===.1&&Math.abs(v*10-Math.round(v*10))>1e-7))return null;return v;
}
function stats(points,target){
 const recorded=points.filter(p=>finite(p.value));const hit=finite(target)&&target>0?recorded.filter(p=>p.value>=target).length:null;
 return {n:recorded.length,total:points.length,average:recorded.length?recorded.reduce((a,p)=>a+p.value,0)/recorded.length:null,hit,target:finite(target)&&target>0?target:null};
}
function goalProgress(value,target){
 if(!finite(target)||target<=0)return null;
 if(!finite(value))return {target,value:null,ratio:null};
 return {target,value,ratio:Math.min(100,Math.max(0,100*value/target))};
}
function series(rows,end,n,habit,M){return M.series(end,n).map(day=>({day,value:habit==='supplements'?(Array.isArray(valueOf(rows,day,habit))?valueOf(rows,day,habit).length:null):valueOf(rows,day,habit)}));}
const button=(label,act,extra='',className='outline-btn')=>'<button type="button" class="'+className+'" data-journal="'+act+'" '+extra+'>'+esc(label)+'</button>';
const card=(title,body,cls='span6')=>'<section class="card '+cls+' journal-card"><div class="card-head"><h2>'+esc(title)+'</h2></div><div class="card-content">'+body+'</div></section>';
const empty=t=>'<div class="group-empty">'+esc(t)+'</div>';
function create(){
 let tab='log',day=null,period=7,busy=false,goalDraft=null,drafts=new Map();
 const dk=(d,h)=>d+'|'+h;
 function reset(){tab='log';day=null;period=7;busy=false;goalDraft=null;drafts.clear();}
 function validDay(d,today){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=today&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;}
 function datebar(c){return '<div class="journal-dates">'+button('‹','prev','aria-label="Previous day"','small-btn')+'<label class="journal-datepicker">Check-in date<input id="journal-date" type="date" value="'+esc(day)+'" max="'+esc(c.today)+'" aria-label="Check-in date"></label>'+button('›','next','aria-label="Next day" '+(day===c.today?'disabled':''),'small-btn')+button('Today','today')+'</div>';}
 function goalBar(v,t,unit){
 const p=goalProgress(v,t);if(!p)return '';
 return '<div class="journal-goal"><div class="row small"><span class="muted">Your target</span><strong>'+fmt(t,1)+' '+esc(unit)+'</strong></div>'+(p.ratio===null?'<p class="small muted">No reading for this day</p>':'<div class="mini-bar"><span style="width:'+p.ratio+'%"></span></div><div class="small muted">'+fmt(p.ratio)+'% of target</div>')+'</div>';
 }
 function logCard(def,c){
 const [h,label,unit,min,max,step]=def,v=valueOf(c.checkins,day,h),target=c.profile[goalKeys[h]],draft=drafts.get(dk(day,h));
 const display=v===null?'—':h==='supplements'?fmt(Array.isArray(v)?v.length:null):fmt(v,h==='body_weight'||h==='water'?1:0);
 let html='<div class="journal-measure"><div><span class="journal-value">'+esc(display)+'</span>'+(h==='supplements'?' <span class="muted small">logged</span>':' <span class="muted small">'+esc(unit)+'</span>')+'<p class="small muted">'+(v===null?'Not recorded':'Saved for '+esc(c.fmtDay(day)))+'</p></div>';
 if(h==='water')html+='<div class="glass journal-glass" aria-hidden="true">'+(finite(v)&&finite(target)&&target>0?'<div class="water" style="height:'+Math.min(100,100*v/target)+'%"></div>':'')+'</div>';
 if(h==='supplements')html+='<div class="capsules" aria-hidden="true"><div class="capsule"></div><div class="capsule"></div></div>';
 html+='</div>';
 if(h==='water'||h==='protein')html+=goalBar(v,target,unit);
 if(h==='supplements'){
 const taken=Array.isArray(v)?v:[],plan=unique(c.profile.supplement_plan||[]);
 html+=(plan.length?'<div class="journal-list">'+plan.map((name,i)=>{let hit=taken.some(n=>key(n)===key(name));return '<button type="button" class="journal-supplement '+(hit?'taken':'')+'" data-journal="toggle-supplement" data-index="'+i+'" aria-pressed="'+hit+'"><span>'+esc(name)+'</span><strong>'+(hit?'Taken':'Mark taken')+'</strong></button>';}).join('')+'</div>':'<p class="small muted">Add your existing supplements in Goals for one-tap logging.</p>');
 html+='<form id="journal-supplement-form" class="journal-inline"><label>Other supplement<input name="name" id="journal-other-supplement" maxlength="100" value="'+esc(draft??'')+'" placeholder="Name only" required></label><button class="small-btn">Log</button></form>'+taken.filter(n=>!plan.some(p=>key(p)===key(n))).map((name,i)=>'<div class="journal-extra"><span>'+esc(name)+'</span>'+button('Remove','remove-extra','data-index="'+taken.indexOf(name)+'"','small-btn')+'</div>').join('');
 html+=button('Log none taken','none-supplements','','small-btn');
 } else {
 html+='<form id="journal-log-'+h+'" data-habit="'+h+'" class="journal-inline"><label>Enter '+esc(label.toLowerCase())+'<input type="number" name="amount" data-habit="'+h+'" inputmode="'+(step===1?'numeric':'decimal')+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(draft??(finite(v)?v:''))+'" placeholder="Not recorded" required></label><button class="small-btn">Save</button></form>';
 if(h==='water'||h==='protein')html+='<div class="quick journal-quick">'+(h==='water'?[8,16,24]:[10,25,40]).map(n=>button('+'+n+' '+unit,'quick','data-habit="'+h+'" data-amount="'+n+'"','small-btn')).join('')+'</div>';
 if(h==='energy'||h==='soreness')html+='<div class="energy-scale journal-scale">'+Array.from({length:h==='energy'?5:6},(_,i)=>h==='energy'?i+1:i).map(n=>button(String(n),'rating','data-habit="'+h+'" data-amount="'+n+'" aria-pressed="'+(n===v)+'"',n===v?'selected':'')).join('')+'</div><div class="row small muted"><span>'+(h==='energy'?'Low':'None')+'</span><span>'+(h==='energy'?'High':'High')+'</span></div>';
 }
 if(v!==null)html+='<div class="journal-clear">'+button('Clear reading','clear','data-habit="'+h+'"','small-btn')+'</div>';
 return card(label,html);
 }
 function renderGoals(c){
 const data=goalDraft||{water_goal_oz:c.profile.water_goal_oz??'',protein_goal_g:c.profile.protein_goal_g??'',step_goal:c.profile.step_goal??'',supplements:(c.profile.supplement_plan||[]).join('\n')};
 return '<div class="grid">'+card('Your daily targets','<p class="small muted">Optional targets that you choose. Leave a field blank to remove its target. No default nutrition targets are assumed.</p><form id="journal-goals-form" class="journal-form">'+goals.map(([k,label,min,max,step])=>'<label>'+esc(label)+'<input name="'+k+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(data[k])+'" placeholder="Not set"></label>').join('')+'<div class="group-info">Your sleep goal is '+esc(c.profile.sleep_goal_hours)+' hours. Change it in Sources → Personal settings.</div><label>My supplements (one name per line)<textarea rows="5" name="supplements" maxlength="2040" placeholder="List only supplements you already use">'+esc(data.supplements)+'</textarea></label><p class="small muted">This is a checklist, not a dosing schedule. The dashboard does not suggest supplements or calorie restrictions.</p><button class="primary">Save personal targets</button></form>','span8')+card('Privacy','<p>Targets and supplement checklist names stay private. Separately enabled group sharing may show your actual daily readings, never your targets or checklist names.</p>','span4')+'</div>';
 }
 function renderTrends(c){
 const n=period,dates=c.M.series(c.today,n),start=dates[0],history=[
 ...defs.map(([h,label,u])=>({h,label,unit:h==='supplements'?'logged':u,points:series(c.checkins,c.today,n,h,c.M)})),
 ...[['sleep','Sleep duration','h','sleep_seconds'],['steps','Daily steps','steps','steps'],['hrv','HRV','ms','hrv_ms'],['rest','Resting heart rate','bpm','resting_bpm']].map(([h,label,unit,field])=>({h,label,unit,points:dates.map(day=>{let v=c.M.daily(c.metrics,day,c.primary)[field];return {day,value:finite(v)?(h==='sleep'?v/3600:v):null};})}))
 ];
 const daysWithLog=dates.filter(d=>defs.some(([h])=>valueOf(c.checkins,d,h)!==null)).length;
 return '<div class="journal-period"><div><strong>'+esc(c.fmtDay(start))+' – '+esc(c.fmtDay(c.today))+'</strong><p class="small muted">Only recorded readings are included.</p></div><div class="journal-segments">'+[7,30,90].map(v=>button(v+'d','period','data-period="'+v+'" aria-pressed="'+(period===v)+'"',period===v?'selected':'')).join('')+'</div></div><div class="grid">'+card('Check-in consistency','<div class="journal-summary"><strong>'+daysWithLog+' <small>/ '+n+' days</small></strong><span class="muted small">At least one manual entry</span></div><p class="small muted">Unlogged days are unknown, not missed targets.</p>','span12')+history.map(({h,label,unit,points})=>{const s=stats(points,c.profile[goalKeys[h]]);return card(label,'<div class="journal-summary"><strong>'+fmt(s.average,h==='steps'||h==='calories'||h==='protein'?0:1)+' <small>'+esc(unit)+'</small></strong><span class="small muted">'+(s.n?s.n+' of '+s.total+' days recorded · average of available readings':'No readings in this period')+'</span></div>'+(s.hit!==null?'<p class="small muted">Current target met: '+(s.n?s.hit+' of '+s.n+' recorded days':'—')+' (compared with today’s target)</p>':'')+c.chart(points,' '+unit),'span6');}).join('')+'</div>';
 }
 function render(c){
 if(!day||!validDay(day,c.today))day=c.today;
 const top='<div class="studio-top"><div><h3>Daily journal</h3><p class="small muted">Your habits, your targets and trends.</p></div><span class="group-badge">Private</span></div><div class="group-tabs journal-tabs">'+[['log','Log'],['trends','Trends'],['goals','Goals']].map(([t,label])=>button(label,'tab','data-tab="'+t+'" aria-pressed="'+(tab===t)+'"',tab===t?'selected':'')).join('')+'</div>';
 return top+(tab==='goals'?renderGoals(c):tab==='trends'?renderTrends(c):datebar(c)+'<div class="grid">'+defs.map(def=>logCard(def,c)).join('')+'</div>');
 }
 const chosen=()=>day;
 function inputEvent(e){
 const el=e.target; if(el.closest('#journal-goals-form')){const f=new FormData(el.closest('form'));goalDraft=Object.fromEntries(f);}
 else if(el.closest('#journal-supplement-form'))drafts.set(dk(day,'supplements'),el.value);
 else if(el.matches('[data-habit][name=amount]'))drafts.set(dk(day,el.dataset.habit),el.value);
 }
 function changeDate(value,c){if(validDay(value,c.today)){day=value;c.render();}else c.notify('Choose today or an earlier date.');}
 async function save(h,v,c){const d=day;busy=true;try{if(await c.save(d,h,v)){drafts.delete(dk(d,h));c.render();}}finally{busy=false;}}
 async function action(b,c){
 if(busy)return;const a=b.dataset.journal,h=b.dataset.habit,v=valueOf(c.checkins,day,h);
 if(a==='tab'){tab=b.dataset.tab;c.render();return;}
 if(a==='period'){if([7,30,90].includes(+b.dataset.period))period=+b.dataset.period;c.render();return;}
 if(a==='prev'||a==='next'||a==='today'){changeDate(a==='today'?c.today:c.M.dayAdd(day,a==='prev'?-1:1),c);return;}
 if(a==='quick'||a==='rating'){const def=defs.find(x=>x[0]===h),amount=Number(b.dataset.amount);const typed=drafts.get(dk(day,h));const base=typed!==undefined?parse(typed,def[3],def[4],def[5]):v;if(a==='quick'&&typed!==undefined&&typed!==''&&base===null){c.notify('Finish entering a valid number first.');return;}const next=a==='rating'?amount:Math.round(((finite(base)?base:0)+amount)*10)/10;if(parse(next,def[3],def[4],def[5])===null){c.notify('Enter a valid amount.');return;}await save(h,next,c);return;}
 if(a==='clear'){if(!confirm('Clear this reading for '+day+'? The day will show a gap.'))return;busy=true;try{if(await c.clear(day,h)){drafts.delete(dk(day,h));c.render();}}finally{busy=false;}return;}
 if(['toggle-supplement','remove-extra','none-supplements'].includes(a)){const taken=valueOf(c.checkins,day,'supplements');let next=Array.isArray(taken)?[...taken]:[];
 if(a==='none-supplements'){if(next.length&&!confirm('Replace today’s supplement log with none taken?'))return;next=[];}
 if(a==='toggle-supplement'){const name=unique(c.profile.supplement_plan||[])[+b.dataset.index];if(!name)return;next=next.some(n=>key(n)===key(name))?next.filter(n=>key(n)!==key(name)):[...next,name];}
 if(a==='remove-extra'){next.splice(+b.dataset.index,1);}await save('supplements',next,c);}
 }
 async function submit(form,c){
 if(busy)return;
 if(form.id==='journal-goals-form'){
 const f=new FormData(form),next={};
 for(const [k,,min,max,step] of goals){const raw=String(f.get(k)||'').trim();const v=parse(raw,min,max,step);if(raw&&v===null){c.notify('Check the target values.');return;}next[k]=v;}
 const plan=unique(String(f.get('supplements')||'').split(/\r?\n/));if(plan.length>20||plan.some(s=>s.length>100)){c.notify('Use up to 20 names, each 100 characters or fewer.');return;}next.supplement_plan=plan;
 busy=true;try{if(await c.saveGoals(next)){goalDraft=null;tab='log';c.render();}}finally{busy=false;}return;
 }
 if(form.id==='journal-supplement-form'){const name=String(new FormData(form).get('name')||'').trim();if(!name||name.length>100)return;const taken=valueOf(c.checkins,day,'supplements');const next=unique([...(Array.isArray(taken)?taken:[]),name]);if(next.length>100){c.notify('Too many entries for one day.');return;}await save('supplements',next,c);return;}
 const h=form.dataset.habit,def=defs.find(x=>x[0]===h);if(!def)return;const amount=parse(String(new FormData(form).get('amount')||''),def[3],def[4],def[5]);if(amount===null){c.notify('Enter a valid number. Blank means missing.');return;}await save(h,amount,c);
 }
 return {render,reset,inputEvent,action,submit,changeDate,chosen,hasDraft:()=>!!goalDraft||drafts.size>0};
}
const api={create,stats,goalProgress,series,valueOf,parse,unique};root.HabitJournal=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
