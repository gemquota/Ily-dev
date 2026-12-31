// Static GitHub Pages shim: no Muse space backend here. Seed/read-only
// responses only; writes are acknowledged locally and do not persist,
// EXCEPT recordTelemetry: anonymous presence/scene/progress/tap buckets
// (no identity, photos, answers or free text) are forwarded to the
// telemetry relay so /activity/ can show her live public-ILY activity.
(function(){
 const H={"getState": {"beat": 0, "discovered": [], "fragments": [], "finale": false, "growth": 0, "approachStep": 0, "isOwner": false, "locked": false, "answers": [], "coupons": [], "grown": [], "contentOverrides": [], "progressionScenes": [], "progressionRoutes": [], "upgrades": {"balance": 0, "creditHundredths": 0, "lifetimeEarned": 0, "lifetimeCreditHundredths": 0, "tiers": {"bounce": 0, "bar": 0, "frozen": 0, "charge": 0, "shimmer": 0, "ripple": 0, "lens": 0}, "prismUnlocked": false}, "astralJourney": {"step": 0, "progress": 0, "fork": "", "attempts": 0, "reward": "", "revisited": [], "checkpoint": false}, "houseJourney": {"room": 0, "state": "{}", "attempts": 0, "completed": false, "rainforestProgress": 0, "wonderlandProgress": 0, "volcanoProgress": 0, "templeProgress": 0, "wormholeDone": false, "lavaLampFound": false, "lavaHeat": 0}}, "getJournal": {"entries": []}, "__default": {"ok": true}};
 const orig=window.fetch?window.fetch.bind(window):null;
 window.fetch=async function(input,init){
  const url=typeof input==='string'?input:input.url;
  if(url && url.includes('/actions')){
   let action='',args={};
   try{const b=JSON.parse(init.body);action=b.action;args=b.args||{}}catch(e){}
   if(action==='recordTelemetry' && orig){
    try{orig('https://ily-telemetry.vercel.app/api/telemetry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args),keepalive:true}).catch(function(){});}catch(e){}
   }
   let data=(action in H)?H[action]:(H.__default||{ok:true});
   if(typeof data==='function') data=data(args);
   return new Response(JSON.stringify({data}),{status:200,headers:{'content-type':'application/json'}});
  }
  return orig?orig(input,init):Promise.reject(new Error('no fetch'));
 };
})();
