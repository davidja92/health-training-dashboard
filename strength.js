(function(root){
'use strict';
const groups=['Chest','Shoulders','Back','Arms','Core','Quads','Glutes','Hamstrings','Calves'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=n=>String(n??'').trim().toLowerCase().replace(/\s+/g,' ');
const uid=()=>crypto.randomUUID();
const num=(v,min,max,integer=false)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max&&(!integer||Number.isInteger(Number(v)))?Number(v):null;
const ex=(name='',muscle='Chest',sets=3,reps=8,rest=90)=>({name,muscle,sets,reps,rest});
const starter={Upper:[ex('Dumbbell bench press','Chest'),ex('Dumbbell row','Back'),ex('Overhead press','Shoulders'),ex('Biceps curl','Arms',2,12,60)],Lower:[ex('Squat','Quads'),ex('Romanian deadlift','Hamstrings'),ex('Hip thrust','Glutes'),ex('Calf raise','Calves',2,12,60)],Full:[ex('Goblet squat','Quads'),ex('Dumbbell press','Chest'),ex('Dumbbell row','Back'),ex('Bird dog','Core',2,10,60)]};
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const clone=x=>JSON.parse(JSON.stringify(x));
function plan(day,routines,sessions,defaultPlan,trainingDays){
 const active=routines.filter(r=>!r.archived&&r.days?.length),dow=new Date(day+'T12:00:00Z').getUTCDay();
 const custom=active.filter(r=>r.days.includes(dow)),logged=sessions.filter(x=>x.day===day);
 if(custom.length)return {type:'strength',title:custom.map(x=>x.name).join(' / '),custom,manualDone:custom.every(r=>logged.some(s=>s.routine_id===r.id))};
 if(active.length){
 const used=new Set(active.flatMap(r=>r.days));const cardio=[2,5,3,0,6,1,4].filter(x=>!used.has(x)).slice(0,Math.max(0,trainingDays-used.size));
 return cardio.includes(dow)?{type:'cardio',title:'Steady cardio',custom:[],manualDone:false}:{type:'rest',title:'Recovery',custom:[],manualDone:false};
 }
 return {...defaultPlan,custom:[],manualDone:defaultPlan.type==='strength'&&logged.length>0};
}
function history(sessions,legacy=[]){
 const rows=[];
 for(const s of sessions)for(const e of s.exercises||[])for(const t of e.actual||[])if(num(t.reps,1,1000,true)!==null&&num(t.weight,0,2000)!==null)rows.push({day:s.day,name:e.name,weight:t.weight,reps:t.reps,muscle:e.muscle,source:'session'});
 for(const r of legacy)if(r.habit==='exercise_log'&&Array.isArray(r.value))for(const e of r.value)if(num(e.reps,1,1000,true)!==null&&num(e.weight,0,2000)!==null&&num(e.sets,1,100,true)!==null)rows.push({day:r.day,name:e.exercise,weight:e.weight,reps:e.reps,count:e.sets,source:'calendar'});
 return rows;
}
function progress(rows,name){
 const all=rows.filter(x=>key(x.name)===key(name)),by=new Map();
 for(const r of all)by.set(r.day,Math.max(by.get(r.day)??0,r.weight));
 const points=[...by].sort(([a],[b])=>a.localeCompare(b)).map(([day,value])=>({day,value}));
 return {points,best:points.length?Math.max(...points.map(x=>x.value)):null,latest:points.at(-1)?.value??null,change:points.length>1?Math.round((points.at(-1).value-points[0].value)*10)/10:null};
}
function recovery(workouts,sessions,day,M){
 const tags=new Map();for(const s of sessions){const used=new Set((s.exercises||[]).filter(e=>e.actual?.length).map(e=>e.muscle));if(used.size)tags.set(s.day,new Set([...(tags.get(s.day)||[]),...used]));}
 // Prefer explicit logged muscle groups on days with strength sessions, rather than treating all muscles as trained.
 const fallback=M.muscleEstimate(workouts.filter(w=>!(tags.has(w.local_day)&&M.typeOf(w)==='strength')),day);
 const hits=Object.fromEntries(groups.map(g=>[g,0]));let any=false;
 for(const [date,gs] of tags){const age=(Date.parse(day+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/86400000;if(age<0||age>3)continue;any=true;for(const g of gs){const setCount=sessions.filter(s=>s.day===date).flatMap(s=>s.exercises||[]).filter(e=>e.muscle===g).reduce((a,e)=>a+(e.actual?.length||0),0);hits[g]+=Math.min(65,setCount*6)*Math.exp(-age/1.4);}}
 return Object.fromEntries(groups.map(g=>[g,any?Math.round(M.clamp((fallback[g]??100)-hits[g])):fallback[g]]));
}
const btn=(label,action,data='',cls='outline-btn')=>'<button type="button" class="'+cls+'" data-strength="'+action+'" '+data+'>'+esc(label)+'</button>';
const field=(label,name,value,extra='')=>'<label>'+esc(label)+'<input name="'+name+'" value="'+esc(value)+'" '+extra+'></label>';
const card=(title,body,cls='span6')=>'<section class="card '+cls+'"><div class="card-head"><h2>'+esc(title)+'</h2></div><div class="card-content">'+body+'</div></section>';
const empty=t=>'<div class="group-empty">'+esc(t)+'</div>';
const opts=(values,current)=>values.map(v=>'<option '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('');
function routineForm(r){
 return '<form id="strength-routine-form" class="studio-form" autocomplete="off">'+field('Routine name','name',r.name,'maxlength="80" required placeholder="e.g. Push day"')+'<div><strong>Schedule (optional)</strong><div class="studio-days">'+weekdays.map((d,i)=>'<label><input name="days" type="checkbox" value="'+i+'" '+(r.days.includes(i)?'checked':'')+'>'+d+'</label>').join('')+'</div></div><div class="studio-list" id="routine-exercises">'+r.exercises.map((e,i)=>'<fieldset class="studio-exercise" data-exercise="'+i+'"><legend>Exercise '+(i+1)+'</legend>'+field('Exercise name','name',e.name,'required maxlength="100" placeholder="e.g. Barbell squat"')+'<label>Primary muscle<select name="muscle">'+opts(groups,e.muscle)+'</select></label><div class="studio-fields">'+field('Sets','sets',e.sets,'type="number" min="1" max="20" required')+field('Reps','reps',e.reps,'type="number" min="1" max="1000" required')+field('Rest (sec)','rest',e.rest,'type="number" min="0" max="900" required')+'</div><div class="studio-actions">'+btn('Move up','move','data-index="'+i+'" data-delta="-1"','small-btn')+btn('Move down','move','data-index="'+i+'" data-delta="1"','small-btn')+btn('Remove','remove','data-index="'+i+'"','small-btn')+'</div></fieldset>').join('')+'</div>'+btn('+ Add exercise','add')+'<div class="studio-actions"><button class="primary">Save routine</button>'+btn('Cancel','cancel')+'</div></form>';
}
function sessionForm(s,today){
 return '<form id="strength-session-form" class="studio-form" autocomplete="off">'+field('Session name','name',s.name,'maxlength="80" required')+field('Workout date','day',s.day,'type="date" max="'+today+'" required')+'<p class="small muted">Enter only completed sets. Leave both fields blank for any set you did not perform. Use 0 lb for actual bodyweight/unweighted sets.</p>'+s.exercises.map((e,i)=>'<fieldset class="studio-exercise" data-session-ex="'+i+'"><legend>'+esc(e.name)+'</legend><div class="row small muted"><span>'+esc(e.muscle)+'</span><span>Target '+e.reps+' reps</span></div>'+e.actual.map((t,j)=>'<div class="studio-set" data-set="'+j+'"><strong>Set '+(j+1)+'</strong>'+field('Reps','reps',t.reps,'type="number" min="1" max="1000" inputmode="numeric"')+field('Weight (lb)','weight',t.weight,'type="number" min="0" max="2000" step=".1" inputmode="decimal"')+btn('Rest '+e.rest+'s','timer','data-seconds="'+e.rest+'"','small-btn')+'</div>').join('')+btn('+ Add set','addset','data-index="'+i+'"')+'</fieldset>').join('')+'<div class="studio-actions"><button class="primary">Save completed workout</button>'+btn('Cancel','cancel')+'</div></form>';
}
function collectRoutine(form,old){
 const exercises=[...form.querySelectorAll('[data-exercise]')].map(f=>({name:f.querySelector('[name=name]').value.trim(),muscle:f.querySelector('[name=muscle]').value,sets:num(f.querySelector('[name=sets]').value,1,20,true),reps:num(f.querySelector('[name=reps]').value,1,1000,true),rest:num(f.querySelector('[name=rest]').value,0,900,true)}));
 return {...old,name:form.querySelector('input[name=name]').value.trim(),days:[...form.querySelectorAll('input[name=days]:checked')].map(i=>+i.value),exercises};
}
function collectSession(form,old){
 return {...old,name:form.querySelector('input[name=name]').value.trim(),day:form.querySelector('[name=day]').value,exercises:old.exercises.map((e,i)=>({...e,actual:[...form.querySelectorAll('[data-session-ex="'+i+'"] [data-set]')].map(f=>({reps:f.querySelector('[name=reps]').value,weight:f.querySelector('[name=weight]').value}))}))};
}
function cleanSession(s){
 let invalid=false;
 const exercises=s.exercises.map(e=>({...e,actual:e.actual.filter(t=>t.reps!==''||t.weight!=='').map(t=>{const reps=num(t.reps,1,1000,true),weight=num(t.weight,0,2000);if(reps===null||weight===null)invalid=true;return {reps,weight};})})).filter(e=>e.actual.length);
 if(invalid||!exercises.length||!s.name.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(s.day))return null;return {...s,exercises};
}
function sample(today){const r={id:'sample-upper',name:'Upper body (sample)',days:[1,4],exercises:clone(starter.Upper),archived:false};return {routines:[r],sessions:[]};}
function create(){
 let tab='routines',draft=null,mode='',selected='',timerUntil=0,timerId=null,busy=false;
 const capture=()=>{const f=document.getElementById(mode==='routine'?'strength-routine-form':'strength-session-form');if(f&&draft)draft=mode==='routine'?collectRoutine(f,draft):collectSession(f,draft);};
 const reset=()=>{tab='routines';draft=null;mode='';selected='';timerUntil=0;clearInterval(timerId);busy=false;};
 function launch(r,day){mode='session';tab='routines';draft={id:uid(),routine_id:r.id,name:r.name,day,exercises:r.exercises.map(e=>({...e,actual:Array.from({length:e.sets},()=>({reps:'',weight:''}))}))};}
 function render(c){
 const n=c.routines.filter(r=>!r.archived),rows=history(c.sessions,c.legacy);
 const header='<div class="studio-top"><div><div class="group-kicker">PRIVATE TRAINING LOG</div><h3>Strength studio</h3><p class="muted small">Your routines and completed sets stay private.</p></div>'+btn('Overview','overview')+'</div><div class="group-tabs studio-tabs">'+['routines','history','progress'].map(t=>btn(t[0].toUpperCase()+t.slice(1),'tab','data-tab="'+t+'"',tab===t?'selected':'')).join('')+'</div><div id="studio-timer" class="studio-timer" '+(timerUntil>Date.now()?'':'hidden')+' role="status"></div>';
 if(c.error&&!draft)return header+empty(c.error)+btn('Retry','retry');
 if(draft)return header+'<div class="grid">'+card(mode==='routine'?'Build your routine':'Log completed sets',mode==='routine'?routineForm(draft):sessionForm(draft,c.today),'span12')+'</div>';
 if(tab==='history')return header+'<div class="grid">'+card('Workout history',c.sessions.length?c.sessions.slice().sort((a,b)=>b.day.localeCompare(a.day)).map(s=>'<div class="studio-history"><strong>'+esc(s.name)+'</strong><div class="small muted">'+esc(s.day)+' · '+s.exercises.length+' exercises</div>'+s.exercises.map(e=>'<p class="small">'+esc(e.name)+': '+e.actual.map(t=>esc(t.reps)+' × '+esc(t.weight)+' lb').join(' / ')+'</p>').join('')+btn('Edit workout','edit-session','data-id="'+esc(s.id)+'"','small-btn')+'</div>').join(''):empty('No completed strength workouts yet.'),'span12')+'</div>';
 if(tab==='progress'){
 const names=[...new Map(rows.map(r=>[key(r.name),r.name])).values()].sort();if(!names.includes(selected))selected=names[0]||'';
 const p=progress(rows,selected);
 const body=names.length?'<label>Exercise<select id="studio-progress-select">'+opts(names,selected)+'</select></label><div class="studio-stats"><div><span>Heaviest logged set</span><strong>'+esc(p.best)+' lb</strong></div><div><span>Latest session best</span><strong>'+esc(p.latest)+' lb</strong></div><div><span>Change from first</span><strong>'+(p.change===null?'—':(p.change>0?'+':'')+p.change+' lb')+'</strong></div></div>'+c.chart(p.points,' lb')+'<p class="small muted">Recorded weights only, not an estimated one-rep max. Compare like exercises and equipment. Older calendar logs are included.</p>':empty('Log completed sets to see strength progress.');
 return header+'<div class="grid">'+card('Strength progress',body,'span12')+card('Body weight trend',c.weightChart,'span6')+card('Cardio trend',c.cardioChart,'span6')+'</div>';
 }
 return header+'<div class="grid">'+card('My routines','<div class="studio-actions">'+btn('+ Create routine','new','','primary')+'</div>'+(n.length?n.map(r=>'<article class="studio-history"><h3>'+esc(r.name)+'</h3><div class="small muted">'+r.exercises.length+' exercises · '+(r.days.length?r.days.map(d=>weekdays[d]).join(', '):'Not scheduled')+'</div><div class="studio-actions">'+btn('Start workout','start','data-id="'+esc(r.id)+'"','primary')+btn('Edit','edit','data-id="'+esc(r.id)+'"')+btn('Archive','archive','data-id="'+esc(r.id)+'"','small-btn')+'</div></article>').join(''):empty('Create a routine from scratch or start with an editable template.')),'span7')+card('Starter routines','<p class="small muted">Suggested templates are editable, not prescribed loads. Choose exercises you know and adjust sets, reps and rest.</p>'+Object.keys(starter).map(k=>btn('Use '+k+' body template','template','data-template="'+k+'"')).join('')+'<p class="small muted">Your goal: '+esc(c.profile.training_goal)+' · '+esc(c.profile.training_days_per_week)+' training days/week. Assign days to your routines to customize the calendar. Remaining training days become steady cardio.</p>','span5')+'</div>';
 }
 function updateTimer(){const el=document.getElementById('studio-timer');if(!el)return;const left=Math.max(0,Math.ceil((timerUntil-Date.now())/1000));el.hidden=false;el.textContent=left?'Rest timer: '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Rest timer finished';if(!left)clearInterval(timerId);}
 async function action(b,c){
 if(busy)return;
 const a=b.dataset.strength,i=+b.dataset.index,r=c.routines.find(r=>r.id===b.dataset.id);
 if(a==='overview'){capture();c.overview();return;}
 if(a==='retry'){await c.reload();return;}
 if(a==='tab'){if(draft&&!confirm('Discard this unsaved draft?'))return;draft=null;mode='';tab=b.dataset.tab;}
 if(a==='new'||a==='template'){mode='routine';draft={id:uid(),name:a==='template'?b.dataset.template+' body':'',days:[],exercises:a==='template'?clone(starter[b.dataset.template]):[ex()],archived:false};}
 if(a==='edit'&&r){mode='routine';draft=clone(r);}
 if(a==='start'&&r){launch(r,b.dataset.day||c.today);}
 if(a==='edit-session'){let s=c.sessions.find(x=>x.id===b.dataset.id);if(s){mode='session';draft=clone(s);draft.exercises=draft.exercises.map(e=>({...e,actual:e.actual.map(x=>({reps:String(x.reps),weight:String(x.weight)}))}));}}
 if(a==='cancel'){if(!confirm('Discard unsaved changes?'))return;draft=null;mode='';timerUntil=0;clearInterval(timerId);}
 if(['add','remove','move','addset'].includes(a)){capture();if(a==='add'&&draft.exercises.length<30)draft.exercises.push(ex());if(a==='remove'&&draft.exercises.length>1)draft.exercises.splice(i,1);if(a==='move'){let j=i+Number(b.dataset.delta);if(j>=0&&j<draft.exercises.length)[draft.exercises[i],draft.exercises[j]]=[draft.exercises[j],draft.exercises[i]];}if(a==='addset'&&draft.exercises[i].actual.length<30)draft.exercises[i].actual.push({reps:'',weight:''});}
 if(a==='timer'){timerUntil=Date.now()+Math.max(0,+b.dataset.seconds)*1000;clearInterval(timerId);updateTimer();timerId=setInterval(updateTimer,250);return;}
 if(a==='archive'&&r){if(!confirm('Archive this routine? Completed workouts will stay in history.'))return;busy=true;try{await c.save('routine_templates',{...r,archived:true});}finally{busy=false;} }
 c.render();if(timerUntil>Date.now())updateTimer();
 }
 async function submit(form,c){
 if(busy)return;capture();let value=draft,table=mode==='routine'?'routine_templates':'strength_sessions';
 if(mode==='routine'&&(!value.name||value.exercises.some(e=>!e.name||e.sets===null||e.reps===null||e.rest===null))){c.notify('Complete each exercise and enter valid targets.');return;}
 if(mode==='session'){value=cleanSession(value);if(!value||value.day>c.today){c.notify('Enter both reps and weight for at least one completed set, and a valid date.');return;}}
 busy=true;try{if(await c.save(table,value)){draft=null;mode='';timerUntil=0;clearInterval(timerId);tab=table==='strength_sessions'?'history':'routines';c.render();}}finally{busy=false;}
 }
 return {render,action,submit,reset,capture,hasDraft:()=>!!draft,launch,select:v=>selected=v};
}
const api={create,history,progress,recovery,plan,cleanSession,sample,starter};root.StrengthStudio=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
