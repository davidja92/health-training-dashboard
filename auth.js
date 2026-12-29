"use strict";
(async () => {
 const el = id => document.getElementById(id);
 const msg = text => { el("message").textContent = text; };
 function show(id) { for (const x of ["signin","set-password","signed-in"]) el(x).hidden = x !== id; }
 if (!window.supabase || !window.HEALTH_CONFIG?.publishableKey) { msg("Account setup is not ready yet. Please return shortly."); return; }
 const fromInvite = /(?:^|[&#])type=(?:invite|recovery)(?:&|$)/.test(location.hash);
 const issue = /(?:^|[&#])error=/.test(location.hash);
 const client = window.supabase.createClient(window.HEALTH_CONFIG.url, window.HEALTH_CONFIG.publishableKey, {auth:{storage:sessionStorage,storageKey:"health-training-auth",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}});
 async function render() {
   const {data,error} = await client.auth.getUser();
   if (error || !data.user) { show("signin"); msg(issue ? "The link is invalid or expired. Ask the administrator for a fresh invitation." : ""); return; }
   show(fromInvite ? "set-password" : "signed-in"); msg("");
 }
 el("signin").addEventListener("submit",async e=>{e.preventDefault();const b=e.currentTarget.querySelector("button");b.disabled=true;try{const {error}=await client.auth.signInWithPassword({email:el("email").value.trim(),password:el("password").value});el("password").value="";if(error){msg("Sign-in failed. Check your email and password, or ask the administrator.");return;}show("signed-in");msg("");}catch{msg("Connection not available. Try again.");}finally{b.disabled=false;}});
 el("set-password").addEventListener("submit",async e=>{e.preventDefault();const b=e.currentTarget.querySelector("button");b.disabled=true;try{const {error}=await client.auth.updateUser({password:el("new-password").value});el("new-password").value="";if(error){msg("Password setup failed. Try again or request a fresh link.");return;}show("signed-in");msg("Password saved.");}catch{msg("Connection not available. Try again.");}finally{b.disabled=false;}});
 el("signout").addEventListener("click",async()=>{await client.auth.signOut();show("signin");msg("");});
 await render();
})().catch(()=>{ document.getElementById("message").textContent="Account login unavailable. Please try again."; });
