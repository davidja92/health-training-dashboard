(function(root){
'use strict';
const KEY='health-training-auth';
function create(local,session,invite=false){
 const memory=new Map();
 const safe=s=>({getItem:k=>{try{return s?.getItem(k)??null}catch{return null}},setItem:(k,v)=>{try{if(!s)throw Error();s.setItem(k,v);return true}catch{return false}},removeItem:k=>{try{s?.removeItem(k)}catch{}}});
 const l=safe(local),t=safe(session);
 // Preserve an existing session-only login without promoting it silently.
 let remembered=!invite&&!t.getItem(KEY);
 const current=()=>remembered?l:t;
 const storage={getItem:k=>current().getItem(k)??memory.get(k)??null,setItem:(k,v)=>{if(current().setItem(k,v))memory.delete(k);else memory.set(k,v)},removeItem:k=>{current().removeItem(k);memory.delete(k)}};
 function choose(value,{move=false}={}){
  const next=!!value;if(next===remembered)return;
  const prior=current(),saved=move?storage.getItem(KEY):null;
  remembered=next;if(saved!==null){storage.setItem(KEY,saved);prior.removeItem(KEY);}
  else memory.delete(KEY);
 }
 function clear(){for(const key of [KEY,KEY+'-code-verifier',KEY+'-user']){l.removeItem(key);t.removeItem(key);memory.delete(key)}}
 return {storage,choose,clear,isRemembered:()=>remembered};
}
root.HealthSession={create};if(typeof module!=='undefined')module.exports=root.HealthSession;
})(typeof window!=='undefined'?window:globalThis);
