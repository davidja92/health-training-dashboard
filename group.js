(function(root){
'use strict';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const defs={steps:['Steps','steps'],active_days:['Workout days','days'],strength_days:['Strength days','days'],sleep:['Sleep duration','hours'],hrv:['HRV','ms'],resting_hr:['Resting heart rate','bpm'],water:['Water','fl oz'],protein:['Protein','g'],energy:['Energy','/5'],calories:['Calories','kcal'],soreness:['Muscle soreness','/5'],weight:['Body weight','lb'],supplements:['Supplement count','logged'],leaderboard:['Weekly leaderboards','']};
const num=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString(undefined,{maximumFractionDigits:2}):'—';
const val=(key,v)=>v==null?'No reading':(key==='active_days'||key==='strength_days')?(v===1?(key==='strength_days'?'Strength logged':'Workout recorded'):num(v)+' days'):num(v)+' '+(defs[key]?.[1]||'');
const title=k=>defs[k]?.[0]||'Metric';
const card=(heading,body,span='span6')=>'<section class="card '+span+'"><div class="card-head"><h2>'+e(heading)+'</h2></div><div class="card-content">'+body+'</div></section>';
const button=(label,action,id='',extra='')=>'<button type="button" class="outline-btn" data-action="'+e(action)+'" data-id="'+e(id)+'" '+extra+'>'+e(label)+'</button>';
const empty=t=>'<p class="group-empty">'+e(t)+'</p>';
const badge=t=>'<span class="group-badge">'+e(t)+'</span>';
const dateAdd=(d,n)=>{let dt=new Date(d+'T12:00:00Z');dt.setUTCDate(dt.getUTCDate()+n);return dt.toISOString().slice(0,10);};
const disabled=demo=>demo?' disabled':'';
function sample(day){
 return {today:day,status:'approved',alias:'Sample athlete',admin:true,members:3,privacy:[],feed:[{alias:'Alex (sample)',day,metric:'steps',value:7800},{alias:'Sam (sample)',day,metric:'active_days',value:1},{alias:'Alex (sample)',day:dateAdd(day,-1),metric:'active_days',value:1}],leaderboard:[{alias:'Alex (sample)',metric:'steps',value:38500,days:5},{alias:'Sam (sample)',metric:'steps',value:32000,days:4},{alias:'Sam (sample)',metric:'active_days',value:4,days:4}],challenges:[{id:'sample-multi',title:'Daily habits (sample)',metric:'multi',requirements:[{metric:'manual',label:'No energy drinks except coffee',target:7},{metric:'manual',label:'Choose a balanced meal',target:7},{metric:'active_days',target:3}],start:dateAdd(day,-3),end:dateAdd(day,3),joined:true,joined_day:dateAdd(day,-3),mine:true,can_join:true,progress:[{value:2,recorded:3},{value:null},{value:1}],manual_entries:[{day,requirement:1,done:true}],participants:[{alias:'Sam (sample)',progress:[{value:2,recorded:2},{value:1,recorded:2},{value:1}]}]},{id:'sample',title:'Movement together',metric:'active_days',target:4,start:dateAdd(day,-3),end:dateAdd(day,3),joined:false,mine:true,participants:[{alias:'Sam (sample)',value:2}]}],personal:[{id:'sample-private',title:'Steady progress',metric:'active_days',target:5,start:day,end:dateAdd(day,6),value:null}],requests:[{id:'sample-request',alias:'Jordan (sample)',email:'sample@example.invalid',status:'pending'}]};
}
function feed(data){
 const by=new Map();
 for(const x of data.feed||[]){const k=JSON.stringify([x.alias,x.day]);if(!by.has(k))by.set(k,{alias:x.alias,day:x.day,metrics:[]});by.get(k).metrics.push(x);}
 const posts=[...by.values()].map(x=>'<article class="group-post"><div class="group-person"><span class="group-avatar" aria-hidden="true">'+e(Array.from(x.alias||'?')[0].toUpperCase())+'</span><div><strong>'+e(x.alias)+'</strong><div class="small muted">'+e(x.day)+'</div></div></div><div class="shared-metrics">'+x.metrics.map(m=>'<div class="shared-metric"><span>'+e(title(m.metric))+'</span><b>'+e(val(m.metric,m.value))+'</b></div>').join('')+'</div></article>').join('');
 const ranks=['steps','active_days','strength_days'].map(k=>{const rows=(data.leaderboard||[]).filter(r=>r.metric===k);return '<div class="rank-section"><h3>'+e(title(k))+'</h3>'+(rows.length?rows.map((r,i)=>'<div class="group-rank"><span class="rank-number">'+(i+1)+'</span><div><strong>'+e(r.alias)+'</strong><div class="small muted">'+num(r.days)+' recorded days</div></div><b>'+num(r.value)+'</b></div>').join(''):empty('No opted-in readings yet.'))+'</div>';}).join('');
 return card('Activity feed', '<p class="small muted">Shared readings from the last 7 days. Missing measurements are not shown.</p>'+(posts||empty('No members have shared readings yet.')),'span7')+card('Weekly leaderboard','<p class="small muted">Optional · recorded totals, not estimates. Members with incomplete weeks may have fewer recorded days.</p>'+ranks,'span5');
}
function privacy(d,demo){
 const choices=defsKeys().filter(k=>k!=='leaderboard').map(k=>'<label class="share-choice"><span><strong>'+e(title(k))+'</strong><small>'+e(k==='supplements'?'Number logged only; names stay private':k==='active_days'?'A day with a wearable workout, not details':k==='strength_days'?'A day with completed strength sets; no exercises or weights':k==='sleep'?'Total duration only; no sleep stages':k==='hrv'?'Your selected primary source only':'Daily value')+'</small></span><input type="checkbox" name="metric" value="'+e(k)+'" '+((d.privacy||[]).includes(k)?'checked':'')+disabled(demo)+'></label>').join('');
 const leader='<label class="share-choice"><span><strong>Weekly leaderboard</strong><small>Only shared steps, workout days and strength days</small></span><input type="checkbox" name="metric" value="leaderboard" '+((d.privacy||[]).includes('leaderboard')?'checked':'')+disabled(demo)+'></label>';
 return card('Choose what the group can see','<div class="group-info">Only approved group members can see the options you turn on. New consent begins today. Turning a choice off hides that metric on their next refresh. Someone who has already viewed a reading could have saved it.</div><form id="group-privacy-form" class="group-form"><div class="share-choices">'+choices+leader+'</div><button class="primary"'+disabled(demo)+'>Save sharing choices</button></form>','span8')+
 card('Always private','<ul class="group-list"><li>Raw health samples and GPS routes</li><li>Exact workout times and exercise details</li><li>Passwords, keys and account email</li><li>Supplement names and sleep stages</li></ul><p class="small muted">Your group alias is visible when you share a reading or take part in a challenge. Only the administrator sees your email for membership review.</p><form id="group-alias-form" class="group-form"><label>Group display name<input id="group-alias" maxlength="40" required value="'+e(d.alias)+'"'+disabled(demo)+'></label><button class="outline-btn"'+disabled(demo)+'>Save display name</button></form>'+(!d.admin?button('Leave group','group-leave','',disabled(demo)):'<p class="small muted">You are the administrator. All your sharing choices still start off.</p>'),'span4');
}
function defsKeys(){return Object.keys(defs);}
function progress(v,target){
 const ok=typeof v==='number'&&Number.isFinite(v);
 const pct=ok?Math.round(Math.max(0,Math.min(100,v/target*100))):null;
 return '<div class="group-progress"><div class="row"><span>'+e(ok?num(v)+' / '+num(target):'No recorded progress')+'</span><strong>'+e(ok?pct+'%':'—')+'</strong></div>'+(ok?'<div class="mini-bar"><span style="width:'+pct+'%"></span></div>':'')+'</div>';
}

const reqTitle=r=>r.metric==='manual'?r.label:title(r.metric);
function reqRows(req,values=[]){
 const complete=req.filter((r,i)=>typeof values[i]?.value==='number'&&values[i].value>=r.target).length;
 return '<p class="small muted">'+complete+' of '+req.length+' requirements met'+(complete===req.length?' · Challenge complete':'')+'</p>'+req.map((r,i)=>'<div class="multi-req"><strong>'+e(reqTitle(r))+'</strong>'+progress(values[i]?.value,r.target)+(r.metric==='manual'&&values[i]?.recorded ? '<small class="muted">'+num(values[i].recorded)+' days checked in</small>':'')+'</div>').join('');
}
function manualForm(ch,d,demo){
 const req=ch.requirements, rows=req.map((r,i)=>r.metric==='manual'?{...r,i:i+1}:null).filter(Boolean), min=ch.joined_day||ch.start,max=ch.end<d.today?ch.end:d.today;
 if(!rows.length||!ch.joined||min>max)return '';
 return '<form class="group-form multi-checkin" id="group-manual-'+e(ch.id)+'" data-challenge="'+e(ch.id)+'" data-entries="'+e(JSON.stringify(ch.manual_entries||[]))+'"><h4>Your daily check-in</h4><label>Date<input type="date" name="day" min="'+e(min)+'" max="'+e(max)+'" value="'+e(max)+'"'+disabled(demo)+'></label>'+rows.map(r=>{const v=(ch.manual_entries||[]).find(x=>x.day===max&&x.requirement===r.i)?.done;return '<div class="manual-row"><label>'+e(r.label)+'<select name="item-'+r.i+'"'+disabled(demo)+'><option value=""'+(v==null?' selected':'')+'>Not recorded</option><option value="true"'+(v===true?' selected':'')+'>Yes — met it</option><option value="false"'+(v===false?' selected':'')+'>No — not met</option></select></label></div>';}).join('')+'<button class="primary"'+disabled(demo)+'>Save daily check-in</button><p class="small muted">Select Not recorded to clear an entry. Only your totals, not daily answers, are shared when you join a group challenge.</p></form>';
}
function multiCard(ch,group,d,demo){
 const end=ch.end<d.today,scheduled=ch.start>d.today,req=ch.requirements||[];
 let controls=group?(ch.joined?button('Leave challenge','group-challenge-leave',ch.id,disabled(demo)):end?'':button('Join challenge','group-challenge-join',ch.id,disabled(demo)||(!ch.can_join?'disabled':''))):'';
 if(group&&!ch.joined&&!end&&!ch.can_join)controls+='<p class="small muted">Enable the automatic metrics in Privacy before joining.</p>';
 if(!group||ch.mine)controls+=button('Archive','group-challenge-archive',ch.id,disabled(demo));
 return '<article class="group-challenge"><div class="group-tags">'+badge(end?'Ended':scheduled?'Upcoming':'Active')+badge(req.length+' requirements')+'</div><h3>'+e(ch.title)+'</h3><p class="small muted">'+e(ch.start)+' – '+e(ch.end)+' · Complete every requirement</p>'+req.map(r=>'<p class="multi-summary">'+e(reqTitle(r))+' · <b>'+num(r.target)+' '+e(r.metric==='manual'?'days':defs[r.metric]?.[1])+'</b></p>').join('')+(ch.joined?'<div class="participant"><strong>Your progress</strong>'+reqRows(req,ch.progress||[])+'</div>':'')+manualForm(ch,d,demo)+(group?'<div class="group-participants"><h4>Participants</h4>'+((ch.participants||[]).map(p=>'<div class="participant"><strong>'+e(p.alias)+'</strong>'+reqRows(req,p.progress||[])+'</div>').join('')||empty('No participants sharing progress yet.'))+'</div>':'')+'<div class="group-buttons">'+controls+'</div></article>';
}
function requirementRow(demo=false){
 return '<div class="challenge-requirement"><label>Requirement<select name="req-metric"'+disabled(demo)+'><option value="active_days">Workout days</option><option value="strength_days">Strength days</option><option value="steps">Total steps</option><option value="manual">Custom daily yes/no habit</option></select></label><label class="req-custom" hidden>Custom item<input name="req-label" maxlength="100" placeholder="e.g. No energy drinks except coffee"'+disabled(demo)+'></label><label>Target<input name="req-target" type="number" min="1" max="2000000" step="1" required placeholder="Number of days or steps"'+disabled(demo)+'></label><button type="button" class="outline-btn" data-action="group-remove-requirement"'+disabled(demo)+'>Remove item</button></div>';
}
function challengeCard(ch,group,d,demo){
 if(ch.metric==='multi')return multiCard(ch,group,d,demo);
 const end=ch.end<d.today, scheduled=ch.start>d.today;
 const tags=badge(end?'Ended':scheduled?'Upcoming':'Active')+badge(title(ch.metric));
 const participants=group?'<div class="group-participants">'+(ch.participants?.length?ch.participants.map(p=>'<div class="participant"><strong>'+e(p.alias)+'</strong>'+progress(p.value,ch.target)+'</div>').join(''):empty('No participating members with this sharing choice yet.'))+'</div>':progress(ch.value,ch.target);
 let controls=group?(ch.joined?button('Leave challenge','group-challenge-leave',ch.id,disabled(demo)):end?'':button('Join challenge','group-challenge-join',ch.id,disabled(demo)||(!(d.privacy||[]).includes(ch.metric)?'disabled':''))):'';
 if(group&&!ch.joined&&!end&&!(d.privacy||[]).includes(ch.metric))controls+='<p class="small muted">Enable '+e(title(ch.metric))+' in Privacy before joining.</p>';
 if(!group||ch.mine)controls+=button('Archive','group-challenge-archive',ch.id,disabled(demo));
 return '<article class="group-challenge"><div class="group-tags">'+tags+'</div><h3>'+e(ch.title)+'</h3><p class="small muted">'+e(ch.start)+' – '+e(ch.end)+' · Target '+num(ch.target)+' '+e(defs[ch.metric]?.[1])+'</p>'+participants+'<div class="group-buttons">'+controls+'</div></article>';
}
function challenges(d,demo){
 const privateCards=(d.personal||[]).map(ch=>challengeCard(ch,false,d,demo)).join('');
 const groupCards=(d.challenges||[]).map(ch=>challengeCard(ch,true,d,demo)).join('');
 const form='<form id="group-challenge-form" class="group-form settings-grid"><label class="full">Name<input name="title" maxlength="80" required placeholder="e.g. Consistent habits"'+disabled(demo)+'></label><label>Visibility<select name="scope"'+disabled(demo)+'><option value="personal">Only me</option>'+(d.admin?'<option value="group">Approved group</option>':'')+'</select></label><label>Start<input name="start" type="date" required min="'+e(d.today)+'" value="'+e(d.today)+'"'+disabled(demo)+'></label><label>End<input name="end" type="date" required min="'+e(d.today)+'" value="'+e(dateAdd(d.today,6))+'"'+disabled(demo)+'></label><div class="full"><h3>Challenge requirements</h3><p class="small muted">Add up to 10 items. All must reach their own target to complete the challenge. For a daily custom habit, set the target to the number of successful days.</p><div id="challenge-requirements">'+requirementRow(demo)+'</div>'+button('+ Add requirement','group-add-requirement','',disabled(demo))+'</div><button class="primary full"'+disabled(demo)+'>Create challenge</button></form>';
 return card('My private challenges',privateCards||empty('Create a personal goal to follow your own progress.'),'span6')+(d.status==='approved'?card('Group challenges','<p class="small muted">Joining is optional. Your alias and progress totals are visible to approved members when you join. Automatic requirements need matching privacy consent; daily custom answers stay private.</p>'+(groupCards||empty('No group challenges yet.')),'span6'):'')+card('Create a challenge',form,'span12');
}
function manage(d,demo){
 const rows=(d.requests||[]).map(x=>'<div class="group-member"><div><strong>'+e(x.alias)+'</strong><div class="small muted group-email">'+e(x.email)+'</div>'+badge(x.status==='pending'?'Pending':'Approved')+'</div><div class="group-buttons">'+(x.status==='pending'?button('Approve','group-approve',x.id,disabled(demo))+button('Decline','group-deny',x.id,disabled(demo)):button('Remove access','group-deny',x.id,disabled(demo)))+'</div></div>').join('');
 return card('Member approvals','<p class="small muted">Approve only people you recognize. Removing access hides their shared readings and clears group consent, not their private dashboard.</p>'+(rows||empty('No pending requests or other approved members.')),'span8')+card('Invite a new account','<p>First invite their email in Supabase Authentication. After signing in, the person opens Group and requests access. Then approve them here.</p>'+(demo?'': '<a class="outline-btn group-link" href="https://supabase.com/dashboard/project/dywgdwqozuuwerlghtht/auth/users" target="_blank" rel="noreferrer">Open account invitations ↗</a>'),'span4');
}
function overview(d,demo){
 const label=d.status==='pending'?'Approval pending':d.status==='denied'?'Access not approved':d.status==='left'?'Group access ended':'Not a group member';
 return card('Join the approved group','<div class="group-info">'+e(label)+'. Your personal dashboard still works, and no private readings are shared.</div><p>Request access using a display name. The administrator will see your display name and account email to review the request.</p><form id="group-alias-form" class="group-form"><label>Group display name<input id="group-alias" maxlength="40" required placeholder="Choose a name" value="'+e(d.alias||'')+'"'+disabled(demo)+'></label><button class="primary"'+disabled(demo)+'>'+(d.status==='pending'?'Update request':'Request group access')+'</button></form>','span12');
}
function render(d,tab='activity',demo=false,err=''){
 if(err)return '<div class="grid">'+card('Group unavailable','<p>'+e(err)+'</p>'+button('Retry','group-refresh'),'span12')+'</div>';
 if(!d)return '<div class="grid">'+card('Group','<p role="status">Checking your group access…</p>','span12')+'</div>';
 const approved=d.status==='approved',tabs=approved?[['activity','Activity'],['privacy','Privacy'],['challenges','Challenges'],...(d.admin?[['admin','Manage']]:[])]:[['activity','Membership'],['challenges','My goals']];
 if(!tabs.some(x=>x[0]===tab))tab='activity';
 const top='<div class="group-header"><div><span class="group-kicker">'+(approved?'APPROVED GROUP':'PRIVATE MEMBERSHIP')+'</span><div class="group-heading">'+e(approved?d.alias:'Your group')+'</div><p class="small muted">'+e(approved?d.members+' approved '+(d.members===1?'member':'members')+' · '+(d.admin?'Administrator':'Member'):'Private dashboard remains separate')+'</p></div>'+button('Refresh','group-refresh')+'</div>';
 const nav='<nav class="group-tabs" aria-label="Group pages">'+tabs.map(([key,name])=>'<button type="button" data-action="group-tab" data-id="'+key+'" class="'+(tab===key?'selected':'')+'" aria-current="'+(tab===key?'page':'false')+'">'+e(name)+'</button>').join('')+'</nav>';
 const body=tab==='challenges'?challenges(d,demo):tab==='privacy'?privacy(d,demo):tab==='admin'?manage(d,demo):approved?feed(d):overview(d,demo);
 return top+nav+'<div class="grid">'+body+'</div>';
}
root.GroupDashboard={render,sample,defs,requirementRow};
})(typeof globalThis!=='undefined'?globalThis:window);
