'use strict';
(async()=>{
const M=window.HealthMath,$=id=>document.getElementById(id),demo=document.body.dataset.mode==='demo'||new URLSearchParams(location.search).has('demo');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={today:['Today','Your daily recovery and the session ahead.','◉'],checkin:['Check-in','Record the things your watch cannot.','＋'],training:['Training','Workload, balance and estimated muscle recovery.','▥'],routes:['Routes','Explore recorded GPS traces privately.','⌁'],plan:['Plan','One month at a time. Build consistency.','▦'],group:['Group','Train together. Choose what you share.','◎'],sources:['Sources','Connections, privacy and personal settings.','⚙']};
const defaults={preferred_source:'garmin',sleep_goal_hours:7,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',units:'miles',training_days_per_week:5,training_goal:'Build muscle and improve cardio',max_hr_bpm:null};
const S=window.StrengthStudio,studio=S.create();let routines=[],strengthSessions=[],studioOpen=false,strengthError='Loading strength library…',strengthEpoch=0;
let groupData=null,groupError='',groupTab='activity',groupEpoch=0,groupBusy=false,groupDirty=false;
let user=null,client=null,screen='today',profile={...defaults},metrics=[],workouts=[],coverage=[],statuses=[],checkins=[],lastLoaded=null,loadError='',month=null,routeId=null,zoomed=null,placeholder=null;
const today=()=>M.dayKey(new Date(),profile.timezone||'UTC'),primary=()=>profile.preferred_source||'garmin',sourceName=s=>s==='apple'?'Apple Health':s==='garmin'?'Garmin':s||'—';
const f=(v,n=0)=>M.finite(v)?v.toLocaleString(undefined,{maximumFractionDigits:n,minimumFractionDigits:n}):'—',hours=s=>M.finite(s)?Math.floor(s/3600)+'h '+String(Math.floor(s/60)%60).padStart(2,'0')+'m':'—';
const when=d=>d?new Date(d).toLocaleString([], {dateStyle:'medium',timeStyle:'short',timeZone:profile.timezone||'UTC'}):'Never',fmtDay=d=>new Date(d+'T12:00:00Z').toLocaleDateString([], {timeZone:'UTC',month:'short',day:'numeric'});
const unit=()=>profile.units==='kilometers'?'km':'mi',factor=()=>profile.units==='kilometers'?1000:1609.344,dist=m=>M.finite(m)?(m/factor()).toFixed(2):'—',pace=w=>M.finite(w.duration_seconds)&&M.finite(w.distance_meters)&&w.distance_meters>0?Math.floor(w.duration_seconds/(w.distance_meters/factor())/60)+':'+String(Math.floor(w.duration_seconds/(w.distance_meters/factor())%60)).padStart(2,'0'):'—';
const notify=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').hidden=true,4000)};
const card=(title,body,cls='span6',zoom=true)=>'<section class="card '+cls+'" '+(zoom?'data-zoom="true"':'')+'><div class="card-head"><h2>'+esc(title)+'</h2>'+(zoom?'<button type="button" class="zoom" data-action="zoom" aria-label="Expand '+esc(title)+'">↗</button>':'')+'</div><div class="card-content">'+body+'</div></section>';
const metric=(v,unit='')=>'<div class="metric">'+esc(v)+(unit?'<span class="unit">'+esc(unit)+'</span>':'')+'</div>',empty=t=>'<div class="empty">'+esc(t)+'</div>',bar=v=>'<div class="mini-bar"><span style="width:'+M.clamp(M.finite(v)?v:0)+'%"></span></div>';
const habitValue=(d,h)=>checkins.find(x=>x.day===d&&x.habit===h)?.value??null,digits=v=>M.finite(v)?String(v):'',input=(id,val,type='text',extra='')=>'<input id="'+esc(id)+'" type="'+type+'" value="'+esc(val??'')+'" '+extra+'>';
function chart(values,suffix=''){
 const valid=values.filter(x=>M.finite(x.value));if(!valid.length)return empty('No readings for this period.');
 const lo=Math.min(...valid.map(x=>x.value)),hi=Math.max(...valid.map(x=>x.value)),pad=Math.max((hi-lo)*.12,1),min=lo-pad,max=hi+pad;
 const points=values.map((x,i)=>({x:12+i*296/Math.max(1,values.length-1),y:M.finite(x.value)?94-(x.value-min)/(max-min)*80:null,...x}));let lines=[],cur=[];
 for(const p of points){if(p.y===null){if(cur.length)lines.push(cur);cur=[];}else cur.push(p);}if(cur.length)lines.push(cur);
 return '<div class="chart-wrap"><div class="chart-tip" aria-live="polite">Tap or point to a reading</div><svg class="chart" viewBox="0 0 320 105" preserveAspectRatio="none" role="img" aria-label="Trend chart"><path class="chart-grid" d="M0 24H320 M0 55H320 M0 86H320"/>'+lines.map(l=>'<polyline class="chart-line" points="'+l.map(p=>p.x+','+p.y).join(' ')+'"/>').join('')+points.filter(x=>x.y!==null).map(x=>'<circle class="chart-point" tabindex="0" cx="'+x.x+'" cy="'+x.y+'" r="3.2" data-reading="'+esc(fmtDay(x.day)+' • '+f(x.value,1)+suffix)+'"><title>'+esc(fmtDay(x.day)+' '+f(x.value,1)+suffix)+'</title></circle>').join('')+'</svg><div class="row small muted"><span>'+esc(fmtDay(values[0].day))+'</span><span>'+esc(fmtDay(values.at(-1).day))+'</span></div></div>';
}
function makeDemo(){
 profile={...defaults,max_hr_bpm:190,display_name:'Sample athlete'};const d=today();
 for(let i=0;i<75;i++){const day=M.dayAdd(d,-i),w=Math.sin(i*.63);
 metrics.push({day,source:'garmin',sleep_seconds:Math.round((7.1+.7*w)*3600),deep_seconds:Math.round((1.45+.18*w)*3600),light_seconds:Math.round((3.7+.35*w)*3600),rem_seconds:Math.round((1.95+.17*w)*3600),awake_seconds:Math.round((.36+.1*w)*3600),hrv_ms:Math.round(55+9*Math.sin(i*.4)),resting_bpm:Math.round(57+4*Math.cos(i*.47)),steps:Math.round(8200+1500*Math.sin(i*.8))});
 coverage.push({day,source:'garmin',kind:'activities'});
 if(i%7!==0&&i%7!==3){const run=i%2===0,x={activity_id:'sample-'+i,source:'garmin',local_day:day,start_utc:day+'T16:30:00Z',duration_seconds:run?1890+i*4:3300,activity_name:run?'Steady outdoor run':'Strength session',activity_type:run?'running':'strength_training',average_bpm:run?143:112,distance_meters:run?4900+i*10:null,raw_summary:{}};if(run)x.raw_summary.route=Array.from({length:42},(_,j)=>({lat:34+Math.sin(j*.11)*.005+j*.0001,lon:-117+Math.cos(j*.11)*.006+j*.00005,pace_sec_km:290+Math.sin(j*.52)*60}));workouts.push(x);}}
 statuses=[{source:'garmin',status:'connected',last_success:new Date().toISOString(),newest_day:d,key_expiry:M.dayAdd(d,300),backfill_complete:true}];
 for(const [habit,value] of Object.entries({water:48,protein:105,supplements:['Multivitamin'],energy:4,calories:1620,soreness:2,body_weight:189}))checkins.push({day:d,habit,value});
}
const merged=()=>M.dedupe(workouts,primary());
function ctx(){const d=today(),daily=M.daily(metrics,d,primary()),hrv=M.baseline(metrics,d,'hrv_ms',primary()),rest=M.baseline(metrics,d,'resting_bpm',primary()),w=merged(),ld=M.loadDays(metrics,w,coverage,d,primary(),profile.max_hr_bpm,42),fitness=M.rolling(ld,42),fatigue=M.rolling(ld,7);return {d,daily,hrv,rest,w,ld,fitness,fatigue,score:M.readiness({hrv:daily.hrv_ms,hrvNormal:hrv.mean,sleep:daily.sleep_seconds,sleepGoal:profile.sleep_goal_hours,rest:daily.resting_bpm,restNormal:rest.mean,fitness,fatigue})};}
function vital(label,val,u,n,source){return '<div class="vital"><div class="row"><span class="small">'+esc(label)+'</span><span class="tag">'+esc(sourceName(source))+'</span></div>'+metric(f(val),u)+'<div class="small '+(n.mean===null?'muted':M.finite(val)&&val>=n.low&&val<=n.high?'good':'warn')+'">'+esc(n.mean===null?'Learning your range ('+n.n+'/14)':f(n.low)+'–'+f(n.high)+' '+u+' normal')+'</div></div>'}
function todayScreen(){
 const c=ctx(),x=c.daily,stages=[['Deep',x.deep_seconds,'#7c8cff'],['Light',x.light_seconds,'#55b6f1'],['REM',x.rem_seconds,'#a68af1'],['Awake',x.awake_seconds,'#c5a377']],valid=stages.filter(s=>M.finite(s[1])),total=valid.reduce((a,s)=>a+s[1],0),p=dayPlan(c.d,c.w);
 const readiness='<div class="dial" style="--score:'+(c.score.score??0)+'"><div class="dial-inner">'+metric(c.score.score===null?'—':c.score.score)+'</div></div><div class="center"><strong>'+(c.score.score===null?'Waiting for overnight data':c.score.score>=85?'Ready to train':c.score.score>=65?'Moderate readiness':'Take it steady')+'</strong><div class="small muted">'+(c.score.score===null?'No score until a usable overnight reading is available.':'Based on '+c.score.components.length+' available inputs')+'</div></div>';
 const sleep=metric(hours(x.sleep_seconds))+'<div class="row small"><span class="muted">Goal '+f(profile.sleep_goal_hours,1)+'h</span><span class="tag">'+esc(sourceName(x.sources.sleep_seconds))+'</span></div>'+bar(M.finite(x.sleep_seconds)?100*x.sleep_seconds/(3600*profile.sleep_goal_hours):null)+(total?'<div class="sleep-stage">'+valid.map(s=>'<span style="width:'+s[1]/total*100+'%;background:'+s[2]+'"></span>').join('')+'</div><div class="legend">'+stages.map(s=>'<span><i class="dot" style="background:'+s[2]+'"></i>'+s[0]+' '+esc(hours(s[1]))+'</span>').join('')+'</div>':empty('Sleep stages unavailable.'));
 const steps=metric(f(x.steps),'steps')+'<div class="small muted">'+esc(sourceName(x.sources.steps))+'</div>'+chart(M.series(c.d,7).map(day=>({day,value:M.daily(metrics,day,primary()).steps})),' steps');
 return '<div class="grid">'+card('Readiness',readiness,'span4')+card('Overnight vitals',vital('Heart rate variability',x.hrv_ms,'ms',c.hrv,x.sources.hrv_ms)+vital('Resting heart rate',x.resting_bpm,'bpm',c.rest,x.sources.resting_bpm),'span4')+card('Last night’s sleep',sleep,'span4')+card('Daily movement',steps,'span6')+card('Today’s session','<div class="tag">'+esc(p.type==='rest'?'Recovery day':p.type==='strength'?'Strength':'Cardio')+'</div><h3>'+esc(p.title)+'</h3><p class="small muted">'+(p.done?'Matching workout recorded.':'No matching session recorded yet.')+'</p><button class="outline-btn" data-nav="plan">Open calendar</button>','span6')+'</div>';
}
const habits=[['water','Water','fl oz',0,1000],['protein','Protein','g',0,1000],['supplements','Supplements','',0,0],['energy','Energy','/5',1,5],['calories','Calories','kcal',0,20000],['soreness','Muscle soreness','/5',0,5],['body_weight','Body weight','lb',1,1500]];
function habitCard(h){const [key,label,u,min,max]=h,val=habitValue(today(),key);let content='<div class="habit-grid"><div class="habit-object">';
 if(key==='water')content+='<div class="glass"><div class="water" style="height:'+M.clamp((M.finite(val)?val:0)/80*100)+'%"></div></div>';
 else if(key==='supplements')content+='<div class="capsules"><div class="capsule"></div><div class="capsule"></div></div>';
 else content+=metric(f(val,key==='body_weight'?1:0),u);
 content+='</div><div>';
 if(key==='supplements'){const a=Array.isArray(val)?val:[];content+='<label for="habit-supplements">Taken today</label><input id="habit-supplements" placeholder="Enter supplement" maxlength="100"><div class="quick"><button data-action="add-supplement">Add taken</button></div>'+a.map((v,i)=>'<div class="row small"><span>✓ '+esc(v)+'</span><button class="small-btn" data-action="remove-supplement" data-index="'+i+'">×</button></div>').join('');}
 else {content+='<label for="habit-'+key+'">'+esc(label)+' ('+esc(u)+')</label><div class="habit-input">'+input('habit-'+key,digits(val),'number','min="'+min+'" max="'+max+'" step="'+(key==='body_weight'?'0.1':'1')+'" inputmode="decimal" placeholder="—"')+'<button class="small-btn" data-action="save-habit" data-habit="'+key+'">Save</button></div>';
 if(key==='water'||key==='protein')content+='<div class="quick">'+(key==='water'?[8,16,24]:[10,25,40]).map(n=>'<button data-action="quick-habit" data-habit="'+key+'" data-value="'+n+'">+'+n+'</button>').join('')+'</div>';
 if(key==='energy'||key==='soreness')content+='<div class="energy-scale">'+Array.from({length:key==='energy'?5:6},(_,i)=>key==='energy'?i+1:i).map(n=>'<button class="'+(n===val?'selected':'')+'" data-action="set-habit" data-habit="'+key+'" data-value="'+n+'">'+n+'</button>').join('')+'</div>';}
 return card(label,content+'</div></div><div class="small muted">'+(val===null?'Not logged today':'Saved for today')+'</div>','span6',false);}
const checkinScreen=()=>'<div class="grid">'+habits.map(habitCard).join('')+card('Your check-in','<p class="small muted">Check-ins are saved to your own account. A blank means not logged, not zero.</p>','span6',false)+'</div>';
function muscleBody(v,back){
 const color=n=>v[n]===null?'#293f4d':v[n]<55?'#c5776c':v[n]<80?'#d3a568':'#58c5b4';
 const shape=(d,n)=>'<path d="'+d+'" fill="'+color(n)+'" stroke="#0d2530" stroke-width="2"><title>'+esc(n)+' • '+(v[n]===null?'Unknown':v[n]+'% estimated')+'</title></path>';
 return '<svg viewBox="0 0 110 235" role="img" aria-label="'+(back?'Back':'Front')+' muscle recovery estimate"><circle cx="55" cy="19" r="13" fill="#365365"/><path d="M48 31L46 40L27 49L20 84L12 111L20 118L34 91L38 76L37 121L28 148L31 192L25 221L43 221L50 182L55 154L60 182L67 221L85 221L79 192L82 148L73 121L72 76L76 91L90 118L98 111L90 84L83 49L64 40L62 31Z" fill="#354b5b" stroke="#6992a2" stroke-width="1"/>'+shape('M28 48L45 42L45 62L35 73L22 67Z','Shoulders')+shape('M65 42L82 48L88 67L75 73L65 62Z','Shoulders')+shape('M46 43L54 45L54 82L38 76L38 63Z',back?'Back':'Chest')+shape('M56 45L64 43L72 63L72 76L56 82Z',back?'Back':'Chest')+shape('M38 80L54 84L54 121L39 121Z','Core')+shape('M56 84L72 80L71 121L56 121Z','Core')+shape('M22 69L34 76L28 94L17 112L13 110Z','Arms')+shape('M76 76L88 69L97 110L93 112L82 94Z','Arms')+shape('M39 122L54 124L53 150L34 157L31 142Z','Glutes')+shape('M56 124L71 122L79 142L76 157L57 150Z','Glutes')+shape('M33 160L50 153L46 184L32 190Z',back?'Hamstrings':'Quads')+shape('M60 153L77 160L78 190L64 184Z',back?'Hamstrings':'Quads')+shape('M32 192L45 187L40 216L27 216Z','Calves')+shape('M65 187L78 192L83 216L70 216Z','Calves')+'<text x="55" y="233" text-anchor="middle">'+(back?'BACK':'FRONT')+'</text></svg>';
}
function trainingScreen(){if(studioOpen)return studio.render(studioCtx());const c=ctx(),est=S.recovery(c.w,strengthSessions,c.d,M),week=c.w.filter(w=>w.local_day>=M.dayAdd(c.d,-6)&&w.local_day<=c.d),known=week.filter(w=>M.trimp(w,M.daily(metrics,w.local_day,primary()).resting_bpm,profile.max_hr_bpm)!==null);let easy=0,hard=0;for(const w of known){const rest=M.daily(metrics,w.local_day,primary()).resting_bpm,r=M.clamp((w.average_bpm-rest)/(profile.max_hr_bpm-rest),0,1);if(r>=.7)hard+=w.duration_seconds;else easy+=w.duration_seconds;}
 const ratio=easy+hard?100*easy/(easy+hard):null;
 return '<div class="studio-top"><div><h3>Strength studio</h3><p class="small muted">Build routines, log sets and track progress.</p></div><button class="primary" data-strength="open">Open studio</button></div><div class="grid">'+card('Muscle recovery • estimate','<div class="body-figure">'+muscleBody(est,false)+muscleBody(est,true)+'</div><p class="small muted">Estimates from workout type, logged muscle groups and recency, not measured recovery.</p><div class="muscles">'+Object.entries(est).map(([k,v])=>'<div><div class="row"><span>'+esc(k)+'</span><span class="muted">'+f(v)+(v===null?'':'%')+'</span></div>'+bar(v)+'</div>').join('')+'</div>','span6')+card('Fitness and fatigue','<div class="row"><div><span class="small muted">Fitness · 42 days</span>'+metric(f(c.fitness,1))+'</div><div><span class="small muted">Fatigue · 7 days</span>'+metric(f(c.fatigue,1))+'</div></div><p class="small muted">Daily mean training load. Needs complete observed days.</p>'+chart(c.ld,' load'),'span6')+card('Easy / hard balance',ratio===null?empty('Needs workout heart rate, resting heart rate and a configured maximum heart rate.'):'<div class="row"><span class="good">Easy '+f(ratio)+'%</span><span class="warn">Hard '+f(100-ratio)+'%</span></div>'+bar(ratio)+'<p class="small muted">Average heart-rate reserve, hard ≥70%. '+known.length+' of '+week.length+' sessions usable.</p>','span6')+card('Recent sessions',c.w.length?c.w.slice(0,8).map(w=>'<div class="session"><div class="row"><div><div class="session-title">'+esc(w.activity_name||w.activity_type||'Workout')+'</div><div class="session-meta">'+esc(fmtDay(w.local_day))+' · '+esc(sourceName(w.source))+'</div></div><div class="small muted">Load '+f(M.trimp(w,M.daily(metrics,w.local_day,primary()).resting_bpm,profile.max_hr_bpm),1)+'</div></div></div>').join(''):empty('No recorded sessions.'),'span6')+'</div>';
}
function routePoints(w){const raw=w?.raw_summary?.route||w?.raw_summary?.route_points||[];return Array.isArray(raw)?raw.map(p=>({lat:p.lat??p.latitude,lon:p.lon??p.lng??p.longitude,pace:p.pace_sec_km??null})).filter(p=>M.finite(p.lat)&&M.finite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180):[]}
function routeSvg(w){const pts=routePoints(w);if(pts.length<2)return empty('GPS route is not available for this workout.');
 const minX=Math.min(...pts.map(p=>p.lon)),maxX=Math.max(...pts.map(p=>p.lon)),minY=Math.min(...pts.map(p=>p.lat)),maxY=Math.max(...pts.map(p=>p.lat)),cos=Math.max(.01,Math.cos((minY+maxY)/2*Math.PI/180)),scale=Math.min(290/Math.max((maxX-minX)*cos,1e-7),165/Math.max(maxY-minY,1e-7)),xy=pts.map(p=>[160+(p.lon-(minX+maxX)/2)*cos*scale,100-(p.lat-(minY+maxY)/2)*scale]),paces=pts.map(p=>p.pace).filter(M.finite),lo=Math.min(...paces),hi=Math.max(...paces);
 const color=p=>M.finite(p.pace)?'hsl('+Math.round(190-160*M.clamp((p.pace-lo)/Math.max(1,hi-lo),0,1))+' 80% 62%)':'#76cbd5';
 return '<svg class="route-svg" viewBox="0 0 320 200" role="img" aria-label="GPS trace with pace colors"><defs><pattern id="routegrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#294354" stroke-width=".5"/></pattern></defs><rect width="320" height="200" fill="url(#routegrid)"/>'+xy.slice(1).map((p,i)=>'<line x1="'+xy[i][0]+'" y1="'+xy[i][1]+'" x2="'+p[0]+'" y2="'+p[1]+'" stroke="'+color(pts[i+1])+'" stroke-width="3.5" stroke-linecap="round"/>').join('')+'<circle cx="'+xy[0][0]+'" cy="'+xy[0][1]+'" r="4" fill="#9cf2b0"/><circle cx="'+xy.at(-1)[0]+'" cy="'+xy.at(-1)[1]+'" r="4" fill="#f3b774"/></svg><div class="row small muted"><span>GPS trace • No external map service</span><span>'+(paces.length?'Blue faster · orange slower':'Pace unavailable')+'</span></div>';
}
const workoutKey=w=>w.source+':'+w.activity_id;
function routesScreen(){const all=merged().filter(w=>routePoints(w).length>=2),w=all.find(x=>workoutKey(x)===routeId)||all[0];return '<div class="grid">'+card('Routes',w?routeSvg(w)+'<div class="divider"></div><div class="row"><span>'+esc(w.activity_name||'Workout')+'</span><span class="small muted">'+esc(fmtDay(w.local_day))+'</span></div>':empty('No GPS routes yet. Routes appear only when GPS points are supplied.'),'span8')+card('Recorded routes',all.length?'<div class="route-list">'+all.map(x=>'<button class="outline-btn" data-action="select-route" data-route="'+esc(workoutKey(x))+'">'+esc(fmtDay(x.local_day)+' · '+(x.activity_name||'Workout'))+'</button>').join('')+'</div>':'<p class="small muted">Nothing to display.</p>','span4',false)+card('Location privacy','<p class="small muted">Street imagery is off. GPS traces are drawn directly in this browser, without sending locations to a map service.</p>','span12',false)+'</div>';}
function dayPlan(d,w){const p=S.plan(d,routines,strengthSessions,M.classifyPlan(d,profile.training_days_per_week),profile.training_days_per_week),list=w.filter(x=>x.local_day===d);return {...p,list,done:p.type!=='rest'&&(p.manualDone||(!p.custom.length&&list.some(x=>M.typeOf(x)===p.type)))}}
function planScreen(){const d=today(),w=merged();if(!month)month=d.slice(0,7);const date=new Date(month+'-01T12:00:00Z'),yr=date.getUTCFullYear(),mo=date.getUTCMonth(),offset=date.getUTCDay(),days=new Date(Date.UTC(yr,mo+1,0)).getUTCDate();let cells=['S','M','T','W','T','F','S'].map(v=>'<div class="weekday">'+v+'</div>').join('')+'<div></div>'.repeat(offset),done=0,planned=0;
 for(let i=1;i<=days;i++){let key=month+'-'+String(i).padStart(2,'0'),p=dayPlan(key,w);if(p.type!=='rest')planned++;if(p.done)done++;cells+='<button class="cal-day '+(p.done?'done ':'')+(key===d?'current ':'')+(p.type==='rest'?'rest':'')+'" data-action="day" data-day="'+key+'" aria-label="'+esc(fmtDay(key)+' '+p.title+(p.done?' complete':''))+'">'+i+(p.type!=='rest'?'<span class="status-dot"></span>':'')+'<span class="cal-label">'+esc(p.done?'✓ Done':p.type==='rest'?'Rest':p.type==='strength'?'Strength':'Cardio')+'</span></button>'}
 return '<div class="grid">'+card('Training calendar','<div class="calendar-head"><button class="small-btn" data-action="month" data-step="-1" aria-label="Previous month">‹</button><strong>'+esc(date.toLocaleDateString([],{timeZone:'UTC',month:'long',year:'numeric'}))+'</strong><button class="small-btn" data-action="month" data-step="1" aria-label="Next month">›</button></div><div class="calendar">'+cells+'</div><div class="divider"></div><div class="row small"><span class="good">'+done+' completed</span><span class="muted">'+(planned-done)+' remaining</span></div>'+bar(planned?done/planned*100:0),'span8',false)+card('Your training plan','<div class="tag">'+esc(profile.training_days_per_week)+' days / week</div><h3>'+esc(profile.training_goal||'General fitness')+'</h3><div class="stack small"><div>Strength: use the starter plan or schedule your own routines in Training.</div><div>Cardio: steady efforts at a comfortable pace.</div><div>Recovery: rest or light movement between sessions.</div></div><p class="small muted">Custom routines are ticked off by their own completed strength logs; default sessions match wearable workouts. Tap a day for details.</p>','span4',false)+'</div>';
}
function sourcesScreen(){const status=s=>{const x=statuses.find(v=>v.source===s),exp=x?.key_expiry,soon=exp&&exp<=M.dayAdd(today(),14);return card(sourceName(s),'<div class="source-head"><div class="source-icon">'+(s==='garmin'?'G':'♥')+'</div><div><div class="source-status">'+esc(x?.status==='reconnect'?'Reconnect required':x?.status==='retry'?'Sync paused; retry later':x?.last_success?'Connected':'Not connected')+'</div><div class="muted">Last successful update: '+esc(when(x?.last_success))+'</div></div></div><div class="divider"></div><div class="row small"><span class="muted">Newest reading</span><span>'+esc(x?.newest_day||'—')+'</span></div>'+(s==='garmin'?'<div class="row small"><span class="muted">Key expiry</span><span class="'+(soon?'warn':'')+'">'+esc(exp||'—')+'</span></div><p class="small muted">Each member uses their own private connection. Use a private GitHub sync worker that you own. The dashboard never receives your Garmin API key.</p><a class="outline-btn" href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer">Garmin connection settings ↗</a>':'<p class="small muted">Connect Actually Free Health Data on your iPhone for automatic cloud uploads. Your PC can stay off.</p>'),'span6',false)};
 const field=(label,id,val,type='text',extra='')=>'<label>'+esc(label)+input(id,val,type,extra)+'</label>';
 const settings='<form id="profile-form" class="settings-grid">'+field('Display name','pref-name',profile.display_name||'','text','maxlength="60"')+'<label>Primary source<select id="pref-source"><option value="garmin" '+(primary()==='garmin'?'selected':'')+'>Garmin</option><option value="apple" '+(primary()==='apple'?'selected':'')+'>Apple Health</option></select></label>'+field('Sleep goal (hours)','pref-sleep',profile.sleep_goal_hours,'number','min="1" max="16" step=".25" required')+field('Time zone','pref-zone',profile.timezone,'text','required')+'<label>Distance units<select id="pref-units"><option value="miles" '+(profile.units==='miles'?'selected':'')+'>Miles</option><option value="kilometers" '+(profile.units==='kilometers'?'selected':'')+'>Kilometers</option></select></label>'+field('Training days per week','pref-days',profile.training_days_per_week,'number','min="1" max="7" step="1" required')+field('Training goal','pref-goal',profile.training_goal,'text','maxlength="150"')+field('Known maximum heart rate (bpm)','pref-max',digits(profile.max_hr_bpm),'number','min="40" max="250" step="1" placeholder="Not set"')+'<div class="full small muted">Maximum heart rate is required for training load. Enter a known value; the app does not guess it.</div><button class="primary full">Save preferences</button></form>';
 return '<div class="grid">'+status('garmin')+status('apple')+card('Private Garmin sync',demo?'<p class="small muted">In the personal dashboard, members can create and revoke their own upload key.</p>':'<p class="small muted">Create a key for your personal sync worker. This can upload only your own Garmin records. Never share your Garmin key with the group administrator.</p><button class="primary" data-action="prepare-upload">Create upload key</button> <button class="outline-btn" data-action="revoke-upload">Disconnect upload key</button><p class="small"><a href="member-sync.zip" download>Download private sync worker setup</a></p><button class="outline-btn" data-action="doctor">Check connection &amp; backups</button>','span12',false)+card('Apple Health connection',demo?'<p class="small muted">Sign in to your personal dashboard to set up private iPhone uploads.</p>':'<p class="small muted">Apple Health syncs from your iPhone using a free app. No subscription, Shortcuts or computer required.</p><button class="primary" data-action="apple-setup">Connect Apple Health</button> <button class="outline-btn" data-action="apple-revoke">Disconnect Apple Health</button><p class="small muted">Uploads depend on iOS background access and an unlocked phone. No computer or iCloud files needed.</p>','span12',false)+card('Personal settings',settings,'span8',false)+card('Data privacy','<p class="small muted">All readings, habits and routes are private by default. Choose exactly what approved members see in Group → Privacy. The website does not collect wearable passwords or API keys.</p>','span4',false)+'</div>';
}
function render(){
 if($('detail').open)$('detail').close();
 $('page-title').textContent=labels[screen][0];$('page-sub').textContent=labels[screen][1];$('date-label').textContent=new Date(today()+'T12:00:00Z').toLocaleDateString([],{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'});
 const nav=Object.entries(labels).map(([k,v])=>'<button class="nav-btn '+(screen===k?'active':'')+'" data-nav="'+k+'" aria-current="'+(screen===k?'page':'false')+'"><span class="nav-icon" aria-hidden="true">'+v[2]+'</span><span>'+v[0]+'</span></button>').join('');$('desktop-nav').innerHTML=nav;$('mobile-nav').innerHTML=nav;
 const last=statuses.map(s=>s.last_success).filter(x=>x&&Number.isFinite(Date.parse(x))).sort().at(-1),stale=!last||Date.now()-Date.parse(last)>36*3600000;
 $('freshness').classList.toggle('stale',!demo&&stale);
 $('freshness').innerHTML=demo?'<strong>Updated '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'</strong>Sample data':last?'<strong>Updated '+new Date(last).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',timeZone:profile.timezone||'UTC'})+'</strong>'+(stale?'Data older than 36 hours':'Wearable data'):'<strong>Not synced yet</strong>No wearable update';
 $('notices').innerHTML=loadError?'<div class="notice">'+esc(loadError)+'</div>':'';
 $('screen').innerHTML=({today:todayScreen,checkin:checkinScreen,training:trainingScreen,routes:routesScreen,plan:planScreen,group:groupScreen,sources:sourcesScreen}[screen])();
}
function studioCtx(){const d=today(),weight=checkins.filter(x=>x.habit==='body_weight'&&M.finite(x.value)).map(x=>({day:x.day,value:x.value})).sort((a,b)=>a.day.localeCompare(b.day)),cardio=merged().filter(w=>M.typeOf(w)==='cardio'&&M.finite(w.duration_seconds)).reduce((a,w)=>(a[w.local_day]=(a[w.local_day]||0)+w.duration_seconds/60,a),{});return {routines,sessions:strengthSessions,legacy:checkins,today:d,profile,error:strengthError,chart,weightChart:chart(weight.slice(-60),' lb'),cardioChart:chart(Object.entries(cardio).sort(([a],[b])=>a.localeCompare(b)).slice(-60).map(([day,value])=>({day,value})),' min'),notify,render,save:saveStrength,reload:loadStrength,overview:()=>{studioOpen=false;render();}};}
async function loadStrength(){if(demo||!user)return;const id=user.id,epoch=++strengthEpoch;try{const [r,s]=await Promise.all([allRows('routine_templates','id,name,days,exercises,archived,updated_at','updated_at'),allRows('strength_sessions','id,routine_id,day,name,exercises,updated_at','day')]);if(epoch!==strengthEpoch||user?.id!==id)return;routines=r;strengthSessions=s;strengthError='';}catch{if(epoch!==strengthEpoch||user?.id!==id)return;strengthError='Could not refresh your private strength library. Retry when connected.';}if(['today','plan','training'].includes(screen)&&!(screen==='training'&&studioOpen&&studio.hasDraft()))render();}
async function saveStrength(table,value){if(!demo&&!user)return false;const id=user?.id;const row={...value,updated_at:new Date().toISOString()};try{if(!demo){const {error}=await client.from(table).upsert({...row,user_id:id},{onConflict:'user_id,id'});if(error)throw Error('save failed');if(user?.id!==id)return false;}strengthEpoch++;if(table==='routine_templates')routines=[row,...routines.filter(x=>x.id!==row.id)];else strengthSessions=[row,...strengthSessions.filter(x=>x.id!==row.id)];strengthError='';notify(demo?'Saved in sample preview only.':'Saved to your private account.');return true;}catch{notify('Could not save. Your draft is still here; try again.');return false;}}
function groupScreen(){return window.GroupDashboard.render(demo?window.GroupDashboard.sample(today()):groupData,groupTab,demo,groupError);}
async function groupRefresh(loading=false){
 if(demo){if(screen==='group')render();return;}
 if(!user||screen!=='group'||groupBusy)return;
 const who=user.id,epoch=++groupEpoch;groupError='';if(loading){groupData=null;render();}
 try{const {data,error}=await client.rpc('group_action',{p_action:'snapshot',p_payload:{}});if(error||!data)throw Error();if(user?.id!==who||screen!=='group'||epoch!==groupEpoch)return;groupData=data;groupDirty=false;render();}
 catch{if(user?.id!==who||screen!=='group'||epoch!==groupEpoch)return;groupData=null;groupError='Could not verify group access. Private dashboard data is unchanged. Try again.';render();}
}
async function groupMutate(action,payload,message){
 if(demo||!user||groupBusy)return;
 const who=user.id;groupBusy=true;
 const buttons=[...$('screen').querySelectorAll('button')].filter(b=>!b.disabled);buttons.forEach(b=>b.disabled=true);
 try{const {error}=await client.rpc('group_action',{p_action:action,p_payload:payload});if(error)throw Error();if(user?.id===who)notify(message);}
 catch{if(user?.id===who)notify('Could not confirm the change. Check your settings and try again.');}
 finally{groupBusy=false;buttons.forEach(b=>{if(b.isConnected)b.disabled=false;});if(user?.id===who&&screen==='group'){groupDirty=false;await groupRefresh(true);}}
}
async function groupClick(action,id){
 if(action==='group-tab'){groupTab=id;groupDirty=false;if(demo)render();else await groupRefresh(true);return;}
 if(action==='group-refresh'){groupDirty=false;await groupRefresh(true);return;}
 if(demo)return;
 if(action==='group-approve'){if(!confirm('Approve this person for the private group? Only opted-in readings will be visible.'))return;await groupMutate('review',{id,decision:'approved'},'Member approved.');}
 if(action==='group-deny'){if(!confirm('Decline or remove this person’s group access? Their private health records will stay intact.'))return;await groupMutate('review',{id,decision:'denied'},'Group access removed.');}
 if(action==='group-leave'){if(!confirm('Leave the group and remove all group sharing choices? Your private dashboard and personal goals stay intact.'))return;await groupMutate('leave',{},'Left the group.');groupTab='activity';if(screen==='group')render();}
 if(action==='group-challenge-join'){if(!confirm('Join this challenge? Your alias and progress for the enabled metric will be visible to approved members.'))return;await groupMutate('join_challenge',{id},'Challenge joined.');}
 if(action==='group-challenge-leave'){await groupMutate('leave_challenge',{id},'Challenge sharing stopped.');}
 if(action==='group-challenge-archive'){if(!confirm('Archive this challenge? Its health readings will stay intact.'))return;await groupMutate('archive_challenge',{id},'Challenge archived.');}
}
async function groupSubmit(form){
 if(demo||!user)return;
 const values=new FormData(form);
 if(form.id==='group-alias-form'){const alias=$('group-alias').value.trim();if(!alias)return;await groupMutate('request',{alias},groupData?.status==='approved'?'Group name saved.':'Membership request sent.');}
 if(form.id==='group-privacy-form'){const metrics=values.getAll('metric');if(!confirm('Save these sharing choices? Only selected daily metrics will be visible to approved members, beginning today.'))return;await groupMutate('privacy',{metrics},'Sharing choices saved.');}
 if(form.id==='group-challenge-form'){const obj=Object.fromEntries(values);obj.title=String(obj.title||'').trim();obj.target=Number(obj.target);if(!obj.title||!Number.isInteger(obj.target)||obj.target<1||obj.start<groupData.today||obj.end<obj.start||Date.parse(obj.end)-Date.parse(obj.start)>90*86400000||(['active_days','strength_days'].includes(obj.metric)&&obj.target>(Date.parse(obj.end)-Date.parse(obj.start))/86400000+1)){notify('Check the goal, target and dates. Choose up to 91 calendar days.');return;}await groupMutate('create_challenge',obj,'Challenge created.');}
}
document.addEventListener('input',e=>{if(e.target.closest('form[id^="group-"]'))groupDirty=true;});
document.addEventListener('change',e=>{if(e.target.id==='studio-progress-select'){studio.select(e.target.value);render();}});
setInterval(()=>{if(screen==='group'&&user&&!demo&&!document.hidden&&!groupDirty&&!groupBusy)groupRefresh();},60000);
async function allRows(table,select,sort){const out=[];for(let page=0;page<50;page++){const {data,error}=await client.from(table).select(select).eq('user_id',user.id).order(sort,{ascending:false}).range(page*500,page*500+499);if(error)throw Error('read failed');out.push(...data);if(data.length<500)break;}return out;}
async function load(){if(demo)return;try{const [p,m,w,s,c,cv]=await Promise.all([allRows('profiles','*','user_id'),allRows('daily_metrics','day,source,sleep_seconds,deep_seconds,light_seconds,rem_seconds,awake_seconds,hrv_ms,resting_bpm,steps','day'),allRows('workouts','source,activity_id,local_day,start_local,start_utc,duration_seconds,activity_name,activity_type,average_bpm,max_bpm,distance_meters,raw_summary','local_day'),allRows('source_status','source,last_success,newest_day,key_expiry,status,backfill_complete','source'),allRows('check_ins','day,habit,value','day'),allRows('sync_coverage','source,kind,day','day')]);profile={...defaults,...(p[0]||{})};metrics=m;workouts=w;statuses=s;checkins=c;coverage=cv;lastLoaded=new Date().toISOString();loadError='';}catch{loadError=lastLoaded?'Could not refresh. Showing the last successful readings from this session.':'Could not load private dashboard data. Try again shortly.';}if(screen!=='group'&&!(screen==='training'&&studioOpen&&studio.hasDraft()))render();await loadStrength();}
async function saveCheckin(day,habit,value){if(!demo){const {error}=await client.from('check_ins').upsert({user_id:user.id,day,habit,value,updated_at:new Date().toISOString()},{onConflict:'user_id,day,habit'});if(error){notify('Could not save. Please try again.');return false;}}checkins=checkins.filter(x=>!(x.day===day&&x.habit===habit));checkins.push({day,habit,value});notify(demo?'Sample check-in saved for this preview.':'Saved to your account.');return true;}
async function savePref(){const next={display_name:$('pref-name').value.trim(),preferred_source:$('pref-source').value,sleep_goal_hours:Number($('pref-sleep').value),timezone:$('pref-zone').value.trim(),units:$('pref-units').value,training_days_per_week:Number($('pref-days').value),training_goal:$('pref-goal').value.trim(),max_hr_bpm:$('pref-max').value===''?null:Number($('pref-max').value)};
 try{M.dayKey(new Date(),next.timezone)}catch{notify('Enter a valid time zone, such as America/Los_Angeles.');return;}
 if(!demo){const {error}=await client.from('profiles').upsert({user_id:user.id,...next},{onConflict:'user_id'});if(error){notify('Could not save preferences.');return;}}
 Object.assign(profile,next);notify(demo?'Sample preferences saved.':'Preferences saved.');render();
}
function openCard(c){if($('detail').open)return;zoomed=c;placeholder=document.createElement('div');placeholder.className=c.className;placeholder.style.minHeight=c.offsetHeight+'px';c.before(placeholder);$('detail-title').textContent=c.querySelector('h2').textContent;$('detail-body').replaceChildren(c);$('detail').showModal();}
$('detail').addEventListener('close',()=>{if(zoomed&&placeholder){placeholder.replaceWith(zoomed);zoomed=null;placeholder=null;}$('detail-body').replaceChildren();});
$('detail-close').addEventListener('click',()=>$('detail').close());
function showDay(day){const p=dayPlan(day,merged()),logs=habitValue(day,'exercise_log');let html='<div class="tag">'+esc(p.title)+(p.done?' ✓ Done':'')+'</div><div class="divider"></div>';
 html+=p.list.length?p.list.map(x=>'<div class="session"><div class="session-title">'+esc(x.activity_name||'Workout')+'</div><div class="session-meta">'+esc(sourceName(x.source))+' · '+esc(hours(x.duration_seconds))+'</div>'+(M.typeOf(x)==='cardio'?'<div class="row small"><span>'+dist(x.distance_meters)+' '+unit()+'</span><span>Pace '+pace(x)+' /'+unit()+'</span></div>'+routeSvg(x):'')+'</div>').join(''):empty('No matching workout has been recorded.');
 const manual=strengthSessions.filter(s=>s.day===day);if(manual.length)html+='<div class="divider"></div><h3>Completed strength workouts</h3>'+manual.map(s=>'<div class="session"><strong>'+esc(s.name)+'</strong>'+s.exercises.map(e=>'<p class="small">'+esc(e.name)+': '+e.actual.map(t=>esc(t.reps)+' × '+esc(t.weight)+' lb').join(' / ')+'</p>').join('')+'</div>').join('');if(p.custom.length)html+='<div class="divider"></div><h3>Scheduled routines</h3>'+p.custom.map(r=>'<button class="outline-btn" data-strength="calendar-start" data-day="'+day+'" data-id="'+esc(r.id)+'" '+(day>today()?'disabled':'')+'>'+esc(r.name)+'</button>').join('');
 if(p.type==='strength'||p.list.some(x=>M.typeOf(x)==='strength')){const a=Array.isArray(logs)?logs:[];html+='<div class="divider"></div><h3>Strength exercises</h3>'+a.map((x,i)=>'<div class="row session"><div><div class="session-title">'+esc(x.exercise)+'</div><div class="small muted">'+f(x.sets)+' sets × '+f(x.reps)+' reps · '+f(x.weight,1)+' lb</div></div><button class="small-btn" data-action="remove-exercise" data-day="'+day+'" data-index="'+i+'">Remove</button></div>').join('')+'<form id="exercise-form" data-day="'+day+'" class="settings-grid"><label class="full">Exercise<input id="ex-name" required maxlength="100" placeholder="e.g. Dumbbell press"></label><label>Sets<input id="ex-sets" type="number" min="1" max="100" required></label><label>Reps<input id="ex-reps" type="number" min="1" max="1000" required></label><label>Weight (lb)<input id="ex-weight" type="number" min="0" max="2000" step=".1" required></label><button class="primary full">Save exercise</button></form>';}
 $('detail-title').textContent=fmtDay(day)+' · '+p.title;$('detail-body').innerHTML=html;if(!$('detail').open)$('detail').showModal();
}
document.addEventListener('submit',async e=>{
 if(e.target.id.startsWith('strength-')){e.preventDefault();await studio.submit(e.target,studioCtx());return;}
 if(e.target.id.startsWith('group-')){e.preventDefault();await groupSubmit(e.target);return;}
 if(e.target.id==='profile-form'){e.preventDefault();await savePref();}
 if(e.target.id==='exercise-form'){e.preventDefault();let day=e.target.dataset.day;const a=habitValue(day,'exercise_log')||[];if(await saveCheckin(day,'exercise_log',[...a,{exercise:$('ex-name').value.trim(),sets:Number($('ex-sets').value),reps:Number($('ex-reps').value),weight:Number($('ex-weight').value)}]))showDay(day);}
});
document.addEventListener('click',async e=>{
 const sb=e.target.closest('[data-strength]');if(sb){if(sb.dataset.strength==='open'){studioOpen=true;render();return;}if(sb.dataset.strength==='calendar-start'){const r=routines.find(r=>r.id===sb.dataset.id);if(r&&sb.dataset.day<=today()){if(studio.hasDraft()&&!confirm('Replace the current unsaved draft?'))return;$('detail').close();screen='training';studioOpen=true;studio.launch(r,sb.dataset.day);render();window.scrollTo(0,0);}return;}await studio.action(sb,studioCtx());return;}
 const nav=e.target.closest('[data-nav]');if(nav&&labels[nav.dataset.nav]){if(screen==='training'&&studioOpen)studio.capture();screen=nav.dataset.nav;groupDirty=false;if(screen==='group'){groupTab='activity';groupData=null;groupError='';render();await groupRefresh();}else{groupEpoch++;groupData=null;render();}window.scrollTo(0,0);return;}
 const btn=e.target.closest('[data-action]');if(btn){const {action,habit,value,day,index}=btn.dataset;
 if(action.startsWith('group-')){await groupClick(action,btn.dataset.id);return;}
 if(action==='apple-setup'){appleSetup();return;} if(action==='apple-create'){await appleCreate();return;} if(action==='apple-copy'){await appleCopy();return;} if(action==='apple-copy-url'){await copyAppleSetting(btn);return;} if(action==='apple-revoke'){await appleRevoke();return;} if(action==='prepare-upload'){uploadSetup();return;}
 if(action==='create-upload'){await createUpload();return;}
 if(action==='copy-upload'){await copyUpload();return;}
 if(action==='revoke-upload'){await revokeUpload();return;}
 if(action==='doctor'){await doctor();return;}
 if(action==='zoom'){if($('detail').open)$('detail').close();else openCard(btn.closest('.card'));return;}
 if(['save-habit','quick-habit','set-habit'].includes(action)){const def=habits.find(h=>h[0]===habit),i=$('habit-'+habit),v=action==='quick-habit'?(M.finite(habitValue(today(),habit))?habitValue(today(),habit):0)+Number(value):action==='set-habit'?Number(value):i?.value===''?null:Number(i?.value);if(v===null||!M.finite(v)||v<def[3]||v>def[4]){notify('Enter a valid amount.');return;}if(await saveCheckin(today(),habit,v))render();return;}
 if(action==='add-supplement'){const v=$('habit-supplements').value.trim();if(v&&await saveCheckin(today(),'supplements',[...(habitValue(today(),'supplements')||[]),v]))render();return;}
 if(action==='remove-supplement'){if(await saveCheckin(today(),'supplements',(habitValue(today(),'supplements')||[]).filter((_,i)=>i!==Number(index))))render();return;}
 if(action==='select-route'){routeId=btn.dataset.route;render();return;}
 if(action==='month'){let d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+Number(btn.dataset.step));month=d.toISOString().slice(0,7);render();return;}
 if(action==='day'){showDay(day);return;}
 if(action==='remove-exercise'){if(await saveCheckin(day,'exercise_log',(habitValue(day,'exercise_log')||[]).filter((_,i)=>i!==Number(index))))showDay(day);return;}
 }
 const c=e.target.closest('.card[data-zoom="true"]');if(c&&!e.target.closest('button,input,select,textarea,a,.chart-wrap')){if($('detail').open)$('detail').close();else openCard(c);}
});
for(const ev of ['pointerover','focusin','click'])document.addEventListener(ev,e=>{const p=e.target.closest('[data-reading]');if(p)p.closest('.chart-wrap').querySelector('.chart-tip').textContent=p.dataset.reading;});

let pendingUploadKey=null;
$('detail').addEventListener('close',()=>{pendingUploadKey=null;});
function uploadSetup(){
 if(demo||!user)return;
 $('detail-title').textContent='Create a personal upload key';
 $('detail-body').innerHTML='<p>This will replace your previous dashboard upload key if you have one. It does not change your Garmin key.</p><p>After creating the key, copy it directly into your own private GitHub repository secret named DASHBOARD_UPLOAD_TOKEN. Do not paste it into chat.</p><button class="primary" data-action="create-upload">Create key</button>';
 $('detail').showModal();
}
async function createUpload(){
 if(demo||!user)return;
 try{
 const btn=$('detail-body').querySelector('button');btn.disabled=true;
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
 const {error}=await client.rpc('register_sync_token',{p_source:'garmin',p_hash:hash});if(error)throw Error();
 pendingUploadKey=token;
 $('detail-body').innerHTML='<p>Your upload key is ready. It is not displayed. Copy it once and paste it in the private GitHub secret. The key is lost when you close this screen.</p><button class="primary" data-action="copy-upload">Copy upload key</button>';
 }catch{pendingUploadKey=null;$('detail-body').textContent='Could not create a key. Close this screen and try again.';}
}
async function copyUpload(){
 if(!pendingUploadKey)return;
 try{await navigator.clipboard.writeText(pendingUploadKey);pendingUploadKey=null;$('detail-body').textContent='Copied. Paste into your own private GitHub secret named DASHBOARD_UPLOAD_TOKEN. Close this screen after saving it.';}catch{notify('Clipboard blocked. Please try Copy again.');}
}
async function revokeUpload(){
 if(demo||!user||!confirm('Disconnect your Garmin upload key? Existing health records will stay private and unchanged.'))return;
 const {error}=await client.rpc('revoke_sync_token',{p_source:'garmin'});notify(error?'Could not disconnect. Try again.':'Upload key revoked. Health records retained.');
}
function appleAddress(){return window.HEALTH_CONFIG.url.replace(/\/+$/,'')+'/functions/v1/apple-health';}
function appleFeedback(id,message,state){const el=$(id);if(!el)return;el.dataset.state=state;el.textContent=message;el.hidden=false;}
async function copyAppleText(value){
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(value);return true;}catch{}}
 // Older browsers may only support copying a selected field inside the active dialog.
 const field=document.createElement('textarea');const focused=document.activeElement;
 field.value=value;field.readOnly=true;field.setAttribute('aria-hidden','true');field.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;font-size:16px;';
 try{$('detail').appendChild(field);field.focus({preventScroll:true});field.select();field.setSelectionRange(0,field.value.length);return document.execCommand('copy')===true;}catch{return false;}
 finally{field.value='';field.remove();focused?.focus({preventScroll:true});}
}
async function copyAppleSetting(btn){
 if(await copyAppleText(appleAddress())){btn.textContent='✓ Address copied';appleFeedback('apple-url-status','Connection address copied! Paste it into the app’s Webhook URL.','success');}
 else{btn.textContent='Copy connection address';appleFeedback('apple-url-status','Copy was blocked. Press and hold the address above to select and copy it manually.','error');}
}
function appleSetup(){
 if(demo||!user)return;
 $('detail-title').textContent='Connect Apple Health';
 $('detail-body').innerHTML='<p><strong>1. Install the free app.</strong> <a href="https://apps.apple.com/us/app/actually-free-health-data/id6847408042" target="_blank" rel="noreferrer">Actually Free Health Data</a> by Elijah Murray. No subscription or account.</p><p><strong>2. In the app, add a Webhook destination.</strong> Paste the dashboard address.</p><div class="apple-copy-group"><label for="apple-address">Connection address</label><textarea id="apple-address" rows="3" readonly spellcheck="false"></textarea><button type="button" class="outline-btn" data-action="apple-copy-url">Copy connection address</button><p id="apple-url-status" class="copy-status" role="status" aria-live="polite" hidden></p></div><p><strong>3. Connect your account.</strong> Create your private upload key, then tap Copy. In the app, add a custom header named <b>x-health-upload-token</b> and paste the key as the value. No other keys or headers are needed.</p><div class="apple-copy-group"><button type="button" class="primary" data-action="apple-create">Create Apple upload key</button><p id="apple-key-status" class="copy-status" role="status" aria-live="polite" hidden></p></div><p><strong>4. Allow and sync.</strong> Enable Steps, Resting Heart Rate, HRV, Sleep and Workouts; GPS routes are optional. Allow read access when prompted. Save the destination, tap Send test, then sync. Leave automatic syncing on.</p><p class="small muted">Save your time zone in Personal settings first. Dates are grouped using your saved time zone; the app sends UTC times. Select Apple Health as primary if you do not use Garmin. The first sync may take a while. iOS controls background timing and needs your phone unlocked for Health access. Check Sources for your last received data. Never share your upload key. Copy ordinary text afterward to clear the clipboard.</p><p class="small muted">Step and sleep summaries may differ from Apple Health because one recording source is selected to avoid overlap. We will compare your first readings to your Health app.</p>';
 $('apple-address').value=appleAddress();
 $('detail').showModal();
}
async function appleCreate(){
 if(demo||!user||!confirm('Create a new Apple upload key? This replaces any existing Apple connection key.'))return;
 const btn=$('detail-body').querySelector('[data-action="apple-create"]');btn.disabled=true;btn.textContent='Creating key…';appleFeedback('apple-key-status','Creating your private key. Please wait.','pending');
 try{
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
 const {error}=await client.rpc('register_sync_token',{p_source:'apple',p_hash:hash});if(error)throw Error();
 if(!$('detail').open||!btn.isConnected)return;
 pendingUploadKey=token;btn.dataset.action='apple-copy';btn.textContent='Copy Apple upload key';btn.disabled=false;appleFeedback('apple-key-status','Key created! Tap Copy Apple upload key. It has not been copied yet.','pending');
 }catch{btn.disabled=false;btn.textContent='Create Apple upload key';appleFeedback('apple-key-status','Could not create an Apple key. Try again.','error');}
}
async function appleCopy(){
 if(!pendingUploadKey)return;
 const btn=$('detail-body').querySelector('[data-action="apple-copy"]');
 if(await copyAppleText(pendingUploadKey)){btn.textContent='✓ Key copied (tap to copy again)';appleFeedback('apple-key-status','Apple upload key copied! Paste it as the x-health-upload-token header value in the app.','success');}
 else{btn.textContent='Copy Apple upload key';appleFeedback('apple-key-status','Copy was blocked. Tap Copy Apple upload key again, or open the dashboard directly in Safari or Chrome. Keep this screen open until copied.','error');}
}
async function appleRevoke(){
 if(demo||!user||!confirm('Disconnect Apple Health uploads? Existing readings stay private and unchanged.'))return;
 const {error}=await client.rpc('revoke_sync_token',{p_source:'apple'});notify(error?'Could not disconnect. Try again.':'Apple upload key revoked. Existing data retained.');
}
async function doctor(){
 if(demo||!user)return;
 $('detail-title').textContent='Doctor: connections and backups';$('detail-body').textContent='Checking…';$('detail').showModal();
 try{
 const {data,error}=await client.rpc('member_doctor');if(error)throw Error();
 if(!$('detail').open)return;
 const list=data.sources||[],keys=data.connection_keys||[],recent=!!data.newest_backup&&Date.now()-Date.parse(data.newest_backup)<36*3600000;
 const line=(label,message)=>'<p><strong>'+esc(label)+':</strong> '+esc(message)+'</p>';
 let out=line('Private database','Reachable.');
 for(const s of ['apple','garmin']){
  const x=list.find(v=>v.source===s),registered=keys.includes(s),name=sourceName(s);
  const fix=s==='apple'?'Open Actually Free Health Data and check the destination, permissions and automatic sync.':'Open your private GitHub worker Actions, run doctor, and reconnect Garmin if needed.';
  let info=!registered?'Not connected. '+(s==='apple'?'Use Connect Apple Health in Sources.':'Connect your own private Garmin worker.'):!x?.last_success?'Key registered; no successful upload yet. '+fix:x.status==='reconnect'?'Reconnect required. '+fix:x.status==='retry'?'Retry needed. '+fix:Date.now()-Date.parse(x.last_success)>36*3600000?'Data is stale. '+fix:'Recent successful upload.';
  out+=line(name,info);
  if(x?.last_success)out+=line('Last successful update',when(x.last_success));
  if(x?.newest_day)out+=line('Newest reading',x.newest_day);
  if(s==='garmin'&&registered){
   out+=line('Garmin key expiry',!x?.key_expiry?'Not recorded; set the actual key expiry in your worker.':x.key_expiry<=today()?'Expired. Reconnect Garmin.':x.key_expiry<=M.dayAdd(today(),14)?'Expires '+x.key_expiry+' — renew within 14 days.':x.key_expiry);
   out+=line('Garmin schedule','Check the private worker Actions schedule; the dashboard cannot see another member’s private repository.');
   out+=line('Garmin history',x?.backfill_complete?'Complete.':'Still loading or not verified.');
  }
  if(s==='apple'&&registered)out+=line('Apple automatic sync','The iPhone app controls background delivery; verify its last successful export. This website cannot inspect iOS settings.');
 }
 out+=line('Daily backup schedule',data.backup_schedule_active===true?'Active.':data.backup_schedule_active===false?'Inactive — ask the administrator to restore the scheduled job.':'Not verified.');
 out+=line('Latest scheduled run',data.backup_last_run||'No scheduled run recorded yet.');
 out+=line('Recovery snapshots',(data.backups??0)+' of 7. '+(recent?'Recent.':'Missing or stale — ask the administrator to check backups.'));
 out+=line('Raw Apple sample backup',data.backup_raw_complete?'Included.':'Missing or not verified — ask the administrator to check backups.');
 if(data.newest_backup)out+=line('Latest backup',when(data.newest_backup));
 out+='<p class="small muted">Snapshots are inside this cloud project, not independent off-site backups. Upload keys are not backed up. Keep your health data private.</p>';
 $('detail-body').innerHTML=out;
 }catch{if($('detail').open)$('detail-body').textContent='Cannot reach the connection checker. Try again shortly.';}
}

function showAuth(which='signin',message=''){$('auth').hidden=false;$('app').hidden=true;$('signin').hidden=which!=='signin';$('set-password').hidden=which!=='set-password';$('auth-message').textContent=message;}
async function enter(u){user=u;$('auth').hidden=true;$('app').hidden=false;$('demo-label').hidden=!demo;$('account-label').textContent=demo?'Preview':u?.email||'Member';$('signout').textContent=demo?'Exit demo':'Sign out';render();if(!demo)await load();}
if(demo){makeDemo();const sd=S.sample(today());routines=sd.routines;strengthSessions=sd.sessions;strengthError='';$('signout').addEventListener('click',()=>location.replace(new URL('./',location.href).href));await enter(null);return;}
if(!window.supabase||!window.HEALTH_CONFIG?.publishableKey){showAuth('signin','Account setup is not ready.');$('signin').hidden=true;return;}
const fromInvite=/(?:^|[&#])type=(?:invite|recovery)(?:&|$)/.test(location.hash),issue=/(?:^|[&#])error=/.test(location.hash);
client=window.supabase.createClient(window.HEALTH_CONFIG.url,window.HEALTH_CONFIG.publishableKey,{auth:{storage:sessionStorage,storageKey:'health-training-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
$('signin').addEventListener('submit',async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{let {data,error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('password').value='';if(error||!data.user){$('auth-message').textContent='Sign-in failed. Check your credentials.';return;}await enter(data.user);}catch{$('auth-message').textContent='Connection unavailable.';}finally{b.disabled=false;}});
$('set-password').addEventListener('submit',async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{const {data,error}=await client.auth.updateUser({password:$('new-password').value});$('new-password').value='';if(error||!data.user){$('auth-message').textContent='Password setup failed. Request a fresh link.';return;}await enter(data.user);}catch{$('auth-message').textContent='Connection unavailable.';}finally{b.disabled=false;}});
$('signout').addEventListener('click',async()=>{await client.auth.signOut();user=null;strengthEpoch++;routines=[];strengthSessions=[];studioOpen=false;strengthError='Loading strength library…';studio.reset();groupEpoch++;groupData=null;groupError='';groupTab='activity';groupDirty=false;screen='today';metrics=[];workouts=[];checkins=[];coverage=[];statuses=[];profile={...defaults};lastLoaded=null;showAuth();});
const {data,error}=await client.auth.getUser();if(!error&&data.user){if(fromInvite)showAuth('set-password');else await enter(data.user);}else showAuth('signin',issue?'This link is invalid or expired. Ask for a fresh link.':'');
setInterval(()=>{if(user&&!document.hidden&&!document.getElementById('detail').open)load();},300000);
document.addEventListener('visibilitychange',()=>{if(user&&!document.hidden&&!document.getElementById('detail').open){load();if(screen==='group'&&!groupDirty)groupRefresh(true);}});
})().catch(()=>{document.getElementById('auth-message').textContent='Dashboard unavailable. Please reload.';});
