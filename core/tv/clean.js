 const playback=/^\/(video-|hd-porn\/)/i.test(location.pathname);
 const protect='html,body,main,video,audio,nav,form,#movieplayer,.video-js,.vjs-control-bar,.vjs-big-play-button,.vjs-poster,.vjs-tech,.vjs-modal-dialog,[role=dialog],.mb,.video-card';
 const inside='video,audio,form,.vjs-control-bar,.vjs-big-play-button,.video-js,a[href^="/video-"],a[href^="/hd-porn/"]';
 const safe=n=>n&&!n.matches(protect)&&!n.closest('.vjs-control-bar,.vjs-menu,.vjs-modal-dialog,.mb,.video-card,[role=dialog]')&&!n.querySelector(inside);
 const counts=tvStats;
 counts.page=0;
 const css=document.createElement('style');
 css.textContent='[data-lab-hidden]{display:none!important}';
 (document.head||document.documentElement).appendChild(css);
 function hide(n,explicit=false){
  if(!(explicit?allowed(n):safe(n))||n.closest('[data-lab-hidden]')||!n.getClientRects().length)return;
  n.setAttribute('data-lab-hidden','');
  counts.page++;reportSoon();return true;
 }
 const markers='[data-ad-slot],[data-ad-zone],[data-adunit],[data-ad-client],a[rel~="sponsored"],.ad-slot,.ad-zone,.invideo-ad,.inplayer-ad,.player-ad,.video-ad-overlay,[aria-label="advertisement" i],iframe[title*="advertisement" i]';
 const sizes=[[300,250],[300,100],[300,600],[315,300],[728,90],[970,90],[970,250],[160,600],[320,100],[320,50],[468,60]];
 function clean(){
  for(const branch of pending)if(branch.isConnected)detect(branch);pending.clear();if(!playback)return;
  document.querySelectorAll(markers).forEach(n=>hide(n));
  const player=document.querySelector('#movieplayer,.video-js,video');
  if(!player)return;
  const r=player.getBoundingClientRect();
  if(r.width<200)return;
  for(const n of document.querySelectorAll('iframe,a[href] img,a[href] picture')){
   if(n.closest('.mb,.video-card,a[href^="/video-"],a[href^="/hd-porn/"],[data-lab-hidden]'))continue;
   const b=n.getBoundingClientRect();
   if(b.bottom<r.top-300||b.top>r.bottom+450||!sizes.some(([w,h])=>Math.abs(w-b.width)<5&&Math.abs(h-b.height)<5))continue;
   const a=n.closest('a[href]');
   if(a&&(a.origin!==location.origin||a.pathname.startsWith('/dot/')))hide(a);
   if(n.tagName==='IFRAME'&&!/player|embed|captcha/i.test(n.src))hide(n);
  }
  const x=r.left+r.width/2,y=r.top+r.height/2;
  if(y<0||y>innerHeight)return;
  for(const n of document.elementsFromPoint(x,y)){
   if(n===player||n.matches('video'))break;
   for(let box=n;box&&box!==player&&safe(box);box=box.parentElement){
    if(!['absolute','fixed'].includes(getComputedStyle(box).position))continue;
    const text=(box.textContent||'').trim().slice(0,500);
    const promo=box.querySelector('iframe,a[rel~="sponsored"],a[href*="/dot/"],a[target="_blank"] img');
    if(/close\s*(?:&|and|to)\s*play|cerrar\s*(?:y|para)\s*reproducir/i.test(text)||
       (promo&&box.querySelector('[aria-label*="close" i],[class*="close" i],[title*="close" i]')))hide(box);
   }
  }
 }
 const pending=new Set([document.body]);
 let timer;
 function schedule(){if(!timer)timer=setTimeout(()=>{timer=0;clean()},420)}
 new MutationObserver(records=>{
  for(const r of records){
   if(r.target.nodeType===1&&r.target.closest('[data-lab-hidden],.vjs-control-bar'))continue;
   if(r.type==='characterData'){if(r.target.data.trim()==='AD')pending.add(r.target.parentElement)}
   else for(const n of r.addedNodes)if(n.nodeType===1||n.textContent.trim()==='AD')pending.add(r.target);
  }
  if(pending.size)schedule();
 }).observe(document.body,{childList:true,subtree:true,characterData:true});
 for(const event of ['resize','load','scroll'])window.addEventListener(event,schedule,{passive:true});
 schedule();
 const guard='html,body,main,nav,header,footer,form,video,audio,#movieplayer,.video-js,.vjs-control-bar,.vjs-big-play-button,.vjs-tech,.vjs-poster,.vjs-menu,[role=dialog],#lab-menu,#lab-glass';
 function allowed(n){
  return n&&!n.matches(guard)&&!n.closest('.vjs-control-bar,.vjs-menu,[role=dialog],a[href^="/video-"],a[href^="/hd-porn/"]')&&
  !n.querySelector(inside)&&!n.matches('iframe[src*="player" i],iframe[src*="embed" i]')&&n.offsetWidth*n.offsetHeight<innerWidth*innerHeight*.87;
 }
 function detect(branch){
  const labels=branch.querySelectorAll('span,small,b,i,em,strong,ins,div,a,[aria-label="ad" i],[title="ad" i],[data-label="AD"]');
  for(const tag of [branch,...labels]){
   const literal=!tag.childElementCount&&tag.textContent.trim()==='AD';
   const named=tag.matches('[aria-label="ad" i],[title="ad" i],[data-label="AD"]');
   if(!literal&&!named&&!tag.matches('[class*="badge"],[class*="label"],[class*="adtag"]'))continue;
   if(tag.closest('[data-lab-hidden]'))continue;
   if(!literal&&!named&&!['::after','::before'].some(p=>getComputedStyle(tag,p).content==='"AD"'))continue;
   for(let n=tag,i=0;n&&i<5;n=n.parentElement,i++){
    if(n.matches(guard)||n.querySelector('video[controls],.vjs-control-bar,.video-js,form'))break;
    if(!allowed(n))break;
    if(n.querySelector('img,iframe,picture,canvas,a[href]')||n.matches('a[href]')||getComputedStyle(n).backgroundImage!=='none'){
     if(n.offsetWidth>=65&&n.offsetHeight>=32&&n.querySelectorAll('iframe,img').length<4){hide(n,true);break}
    }
   }
  }
 }
