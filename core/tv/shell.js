(function(){
 if(window!==window.top || !/^https?:$/.test(location.protocol) || window.__tvBrowser020)return;
 window.__tvBrowser020=true;
 const tvInitialHash=location.hash,tvInitialSearch=location.search;
 let tvStats=null, reportTimer;
 function reportSoon(){
  if(!reportTimer)reportTimer=setTimeout(()=>{reportTimer=0;if(tvStats.report)tvStats.report()},1200);
 }
 function selected(){
  if(!/(^|\.)eporner\.com$/i.test(location.hostname))return false;
  const m=tvInitialHash.match(/[#&]tp=([^&]+)/)||tvInitialSearch.match(/[?&]tp=([^&#]+)/);
  if(m)return JSON.parse(atob(decodeURIComponent(m[1]))).bundleName==='adblock';
  const card=JSON.parse(sessionStorage.getItem('tp_last_card')||'null');
  return card && card.featureBundle==='adblock' && new URL(card.url).origin===location.origin;
 }
 function setup(){
 /* FILTER */
 }
 function cleanPage(){
 /* CLEAN */
 }
 try{
  if(selected()){
   tvStats={phase:document.readyState,ads:0,blocked:0,page:0,thumbs:0};
   setup();
  }
 }catch(e){console.warn('[TV 0.2] early filter',e.message)}
 function boot(){
  if(tvStats)try{cleanPage()}catch(e){console.warn('[TV 0.2] cleanup',e.message)}
  /* RUNTIME */
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
 else boot();
})();
