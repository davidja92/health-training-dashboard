(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HealthMobile=api;})(globalThis,()=>{
const cards={readiness:'Readiness',vitals:'Overnight vitals',sleep:"Last night's sleep",steps:'Daily movement',session:"Today's session",progress:'Your progress',water:'Water',protein:'Protein',calories:'Calories eaten',energy:'Energy',soreness:'Muscle soreness',body_weight:'Body weight',supplements:'Supplements',workout:'Workout summary'};
const standard=['readiness','vitals','sleep','steps','session','progress'];
const types={strength:'Strength',cardio:'Cardio (any)',run:'Running',walk:'Walking',cycle:'Cycling',swim:'Swimming',hiit:'HIIT',yoga:'Yoga / mobility',other:'Other workout',rest:'Rest'};
function prefs(x){return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}
function selected(x){const a=prefs(x).today;return Array.isArray(a)?[...new Set(a.filter(k=>Object.hasOwn(cards,k)))]:standard.slice()}
function override(x,day){const p=prefs(x).plan?.[day];return p&&Object.hasOwn(types,p)?p:null}
function matches(type,w,M){const s=String(w.activity_type||w.activity_name||'').toLowerCase();if(type==='strength'||type==='cardio'||type==='other')return M.typeOf(w)===type;if(type==='run')return /run|jog/.test(s);if(type==='walk')return /walk|hik/.test(s);if(type==='cycle')return /cycl|bike/.test(s);if(type==='swim')return /swim/.test(s);if(type==='hiit')return /hiit|high.intensity.interval/.test(s);if(type==='yoga')return /yoga|pilates|mobility|stretch/.test(s);return false}
function kcal(w){const v=w?.raw_summary?.active_kcal;return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null}
function mapUrl(points){if(!points||points.length<2)return null;const p=points[Math.floor(points.length/2)];return 'https://www.google.com/maps/@?api=1&map_action=map&basemap=satellite&zoom=16&center='+encodeURIComponent(p.lat+','+p.lon)}
return {cards,standard,types,prefs,selected,override,matches,kcal,mapUrl};
});
