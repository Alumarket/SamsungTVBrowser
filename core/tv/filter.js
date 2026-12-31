// Scoped subset of EasyList and ABP filters, adapted from PC Lab 0.1.7.
 const rules={"paths": ["/event.php", "/dot/", "/xhr/vast/"], "selectors": ["#addesktop", "#admobileoutstream", "#btasd", "#deskadmiddle", "#movieplayer-box-adv", ".hptab", ".vjs-inplayer-container", "[style=\"margin: 20px auto; height: 275px; width: 900px;\"]"], "names": ["BetterJsPop", "ExoLoader", "exoJsPop101", "getexoloader", "ExoooLoooader", "exoDocumentProtocol", "exo99HL3903jjdxtrnLoad"], "domains": ["exoclick.com", "exosrv.com", "popads.net", "popcash.net", "trafficjunky.net", "adsterra.com"]};
 const hit=k=>{tvStats[k]++;reportSoon()};
 const xml='<VAST version="3.0"></VAST>';
 function vast(raw){
  try{const u=new URL(raw,location.href);return u.origin===location.origin && /^\/xhr\/vast(?:\/|$)/i.test(u.pathname)}catch{return false}
 }
 const orig=window.fetch, open=XMLHttpRequest.prototype.open;
 window.fetch=function(input,...args){
  if(!vast(input instanceof Request?input.url:input))return orig.call(this,input,...args);
  hit('ads');return Promise.resolve(new Response(xml,{headers:{'Content-Type':'application/xml'}}));
 };
 XMLHttpRequest.prototype.open=function(method,url,...args){
  if(!vast(url))return open.call(this,method,url,...args);
  hit('ads');return open.call(this,'GET','data:application/xml,'+encodeURIComponent(xml),args[0]!==false);
 };
 const videoLink=a=>a&&a.origin===location.origin&&/^\/(video-|hd-porn\/)/i.test(a.pathname);
 window.addEventListener('click',e=>{
  if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const t=e.target;
  if(!t.closest||t.closest('button,input,select,textarea,[role=button],[contenteditable],.video-js,.vjs-control-bar,video[controls],#movieplayer'))return;
  const a=t.closest('a[href]');
  if(a&&!videoLink(a)&&!a.getAttribute('href').startsWith('#'))return;
  const stack=document.elementsFromPoint(e.clientX,e.clientY);
  let media=stack.find(x=>x.matches('img,picture,video:not([controls]),.mbimg,.thumb,.thumbnail'));
  if(!media){
   const tile=videoLink(a)?a:t.closest('.mb,.mbcontent,article,li,.video-item,.video-card');
   if(tile)media=[...tile.querySelectorAll('img,video:not([controls])')].find(n=>{
    const r=n.getBoundingClientRect();
    return r.width>=64&&r.height>=36&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
   });
  }
  if(!media||media.closest('.video-js,#movieplayer'))return;
  let dest=a||media.closest('a[href]');
  if(!videoLink(dest)){
   const box=media.closest('.mb,.mbcontent,article,li,.video-item,.video-card');
   if(!box||!box.contains(t))return;
   const links=[...box.querySelectorAll('a[href]')].filter(videoLink);
   if(new Set(links.map(l=>l.href)).size!==1)return;
   dest=links[0];
  }
  e.preventDefault();e.stopImmediatePropagation();hit('thumbs');location.assign(dest.href);
 },true);
 function block(raw){
  try{
   const u=new URL(raw,location.href);
   if(!/^https?:$/.test(u.protocol))return false;
   if(rules.domains.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))return true;
   if(u.origin!==location.origin||/\.(mp4|m4s|webm|m3u8|mpd|ts|vtt|srt)$/i.test(u.pathname))return false;
   return rules.paths.some(s=>s!='/xhr/vast/'&&(s.endsWith('/')?u.pathname.startsWith(s):u.pathname===s));
  }catch{return false}
 }
 const fetch0=window.fetch,open0=XMLHttpRequest.prototype.open,popup=window.open,beacon=navigator.sendBeacon;
 window.fetch=function(input,...rest){
  if(!block(input instanceof Request?input.url:input))return fetch0.apply(this,arguments);
  hit('blocked');return Promise.resolve(new Response(null,{status:204}));
 };
 XMLHttpRequest.prototype.open=function(method,url,async){
  if(!block(url))return open0.apply(this,arguments);
  hit('blocked');return open0.call(this,'GET','data:application/json,%7B%7D',async!==false);
 };
 window.open=function(url){
  if(!block(url))return popup.apply(this,arguments);
  hit('blocked');return null;
 };
 if(beacon)navigator.sendBeacon=function(url){
  if(!block(url))return beacon.apply(this,arguments);
  hit('blocked');return true;
 };
 window.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');
  if(a&&block(a.href)){e.preventDefault();e.stopImmediatePropagation();hit('blocked')}
 },true);
 // Restrict only known ad loader assignments; no external JS or cookie changes.
 for(const key of rules.names){
  if(key in window)continue;
  Object.defineProperty(window,key,{configurable:true,get(){return undefined},set(){hit('blocked')}});
 }
 const targets=rules.selectors.concat(['a[href^="/dot/"]','a[href^="'+location.origin+'/dot/"]','iframe[src^="/dot/"]','iframe[src^="/event.php"]']);
 for(const domain of rules.domains)for(const tag of ['iframe','img']){
  targets.push(tag+'[src^="https://'+domain+'/"]',tag+'[src*=".'+domain+'/"]');
 }
 const guard=':not(video,.video-js,.vjs-control-bar,.vjs-big-play-button,#movieplayer):not(:has(video[controls],.video-js,.vjs-control-bar,.vjs-big-play-button,a[href^="/video-"]))';
 function mountStyle(){
 const style=document.createElement('style');
 style.textContent=targets.map(s=>s+guard).join(',')+'{display:none!important;pointer-events:none!important}';
 (document.head||document.documentElement).appendChild(style);

 }
 if(document.documentElement)mountStyle();else document.addEventListener('DOMContentLoaded',mountStyle,{once:true});
 // Filter dynamic sources before assigning them. HTML parser requests can still pass.
 for(const type of [HTMLImageElement,HTMLScriptElement,HTMLIFrameElement,HTMLMediaElement]){
   const proto=type.prototype,desc=Object.getOwnPropertyDescriptor(proto,'src');
   if(!desc||!desc.set||!desc.configurable)continue;
   Object.defineProperty(proto,'src',{...desc,set(value){
     if(block(value)){hit('blocked');return}
     desc.set.call(this,value);
   }});
 }
 const setAttr=Element.prototype.setAttribute;
 Element.prototype.setAttribute=function(name,value){
   if(name==='src'&&/^(IMG|IFRAME|SCRIPT|AUDIO|VIDEO|SOURCE)$/.test(this.tagName)&&block(value)){
     hit('blocked');return;
   }
   return setAttr.apply(this,arguments);
 };
