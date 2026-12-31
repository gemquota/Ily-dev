// Static GitHub Pages shim: no Muse space backend here.
// Deliberately empty dashboard only; no recipient/activity data is
// embedded or fetched. Writes are acknowledged locally, never persist.
(function(){
 const empty={snapshot:null,presence:{lastActivityAt:null,activeNow:false,snapshotCapturedAt:null,snapshotStale:true},taps:{total:0,last24h:0,lastTapAt:null,byScene:[]},heatmap:{cols:18,rows:24,cells:Array(432).fill(0),max:0,plotted:0},activityByDay:[],timeline:[],progressHistory:[]};
 const orig=window.fetch?window.fetch.bind(window):null;
 window.fetch=async function(input,init){
  const url=typeof input==='string'?input:input.url;
  if(url && url.includes('/actions')){
   let action=''; try{action=JSON.parse(init.body).action||''}catch(e){}
   const data=action==='getDashboard'?empty:(action==='refreshFromIly'?{started:false,reason:'Static Pages copy: live data stays in the private ILY Activity space.'}:{ok:true,cleared:true});
   return new Response(JSON.stringify({data}),{status:200,headers:{'content-type':'application/json'}});
  }
  return orig?orig(input,init):Promise.reject(new Error('no fetch'));
 };
})();
