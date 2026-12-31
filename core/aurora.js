import { isPointerActive, disablePointer, enablePointer } from '../input/pointer.js';

export function initAurora(log, toast) {
  var active = null;
  var held = {};
  function launch(original) {
    log('[Aurora] opening');
    var wasPaused = original.paused;
    var url = original.currentSrc;
    var start = original.currentTime;
    var pointer = isPointerActive();
    var host = document.createElement('div');
    host.id = 'tp-aurora';
    host.style.cssText = 'position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important;background:black!important';
    var shadow = host.attachShadow({mode:'closed'});
    shadow.innerHTML = '<style>video{position:absolute;width:100%;height:100%;object-fit:contain;background:black}section{position:absolute;bottom:5%;left:5%;right:5%;border:1px solid #ffffff45;border-radius:24px;padding:24px 32px;background:linear-gradient(115deg,#102f41f5,#181634ed);color:white;font:24px Arial}b{color:#82f9e4;letter-spacing:3px}span{float:right}div{height:7px;background:#ffffff38;margin:18px 0;border-radius:6px}i{display:block;background:#56eadb;height:100%;border-radius:6px}small{color:#d3dfef;font-size:21px}</style><video playsinline></video><section><b>AURORA</b><span></span><div><i></i></div><small>OK  Pausa / Reproducir　 ◀ ▶  30 s　 ▲ ▼  Volumen　 Atrás  Volver al sitio</small></section>';
    var v = shadow.querySelector('video');
    var panel = shadow.querySelector('section');
    var status = shadow.querySelector('span');
    var bar = shadow.querySelector('i');
    var hide, timeout, closed = false, ready = false;
    function clock(n) { return Math.floor(n/60) + ':' + ('0'+Math.floor(n%60)).slice(-2); }
    function paint() {
      if (panel.hidden) return;
      status.textContent = ready ? (v.paused ? 'Pausa   ' : '') + clock(v.currentTime) + ' / ' + clock(v.duration) + '   ·   Vol ' + (v.muted ? 0 : Math.round(v.volume*100)) + '%' : 'Abriendo MP4…';
      bar.style.width = (v.duration ? 100*v.currentTime/v.duration : 0) + '%';
    }
    function show() {
      panel.hidden = false;
      paint();
      clearTimeout(hide);
      if (ready && !v.paused) hide = setTimeout(function(){ panel.hidden = true; },3500);
    }
    function blockOriginal() { original.pause(); }
    function close(reason) {
      if (closed) return;
      closed = true;
      active = null;
      clearTimeout(hide);
      clearTimeout(timeout);
      window.removeEventListener('pagehide', leave);
      original.removeEventListener('play', blockOriginal);
      var time = v.currentTime;
      v.pause();
      v.removeAttribute('src');
      v.load();
      host.remove();
      if (reason === 'leave') return;
      if (pointer) enablePointer();
      if (original.isConnected && original.currentSrc === url) {
        if (ready && reason === 'back') {
          try { original.currentTime = time; } catch (ignore) {}
        }
        var p = !wasPaused && original.play();
        if (p && p.catch) p.catch(function(){toast('Pulsa Play para continuar',3000);});
      }
      log('[Aurora] ' + reason);
      if (reason !== 'back') toast('MP4 no disponible. Volviendo al sitio',3500);
    }
    function leave(){ close('leave'); }
    function play() {
      var p = v.play();
      if (p && p.catch) p.catch(function(err){
        if (!closed && err.name !== 'AbortError') close('play failed');
      });
    }
    function open() {
      if (closed) return;
      document.documentElement.appendChild(host);
      show();
      v.muted = original.muted;
      v.volume = original.volume;
      v.onloadedmetadata = function(){
        if (closed) return;
        if (!isFinite(v.duration) || v.duration <= 0) return close('invalid duration');
        v.currentTime = Math.min(start, Math.max(0,v.duration-0.2));
        play();
      };
      v.onplaying = function(){
        if (closed) return;
        clearTimeout(timeout);
        if (!ready) log('[Aurora] playing');
        ready = true;
        show();
      };
      v.ontimeupdate = paint;
      v.onpause = function(){ if (!closed) show(); };
      v.onseeked = function(){ log('[Aurora] seeked t=' + v.currentTime.toFixed(1)); };
      v.onerror = function(){ close('media error ' + (v.error ? v.error.code : 0)); };
      v.src = url;
    }
    active = function(k) {
      if ([27,10009,413,8].includes(k)) return close('back');
      if (!ready) return;
      if ([13,10252,32].includes(k)) { if (v.paused) play(); else v.pause(); }
      if (k === 415) play();
      if (k === 19) v.pause();
      if ([37,39,412,417].includes(k)) {
        var delta = k === 37 || k === 412 ? -30 : 30;
        v.currentTime = Math.max(0,Math.min(v.duration-0.2,v.currentTime+delta));
      }
      if (k === 38 || k === 40) {
        v.muted = false;
        v.volume = Math.max(0,Math.min(1,v.volume+(k===38 ? 0.1 : -0.1)));
      }
      show();
    };
    if (pointer) disablePointer();
    original.pause();
    original.addEventListener('play',blockOriginal);
    window.addEventListener('pagehide', leave);
    timeout = setTimeout(function(){close('timeout');},15000);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().then(open,function(){close('fullscreen');});
    } else open();
  }
  function start(original) {
    if (active || !original || !original.isConnected) return;
    if (original.closest('.vjs-ad-playing,.vjs-live,.vjs-liveui')) return;
    if (original.mediaKeys || !/^https?:\/\/[^?#]+\.mp4(?:[?#]|$)/i.test(original.currentSrc)) {
      toast('Aurora requiere un MP4 directo',3000); return;
    }
    launch(original);
  }
  function attach(v) {
    if (!v || v.tagName !== 'VIDEO') return;
    var root = v.closest('.video-js');
    if (!root || root === v || root.querySelector('.tp-aurora-launch')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tp-aurora-launch';
    btn.textContent = '▶  AURORA';
    btn.style.cssText = 'position:absolute!important;top:6%!important;left:4%!important;width:172px!important;height:54px!important;background:#103748!important;color:#89fff1!important;border:1px solid #65daca!important;border-radius:27px!important;font:bold 20px Arial!important;z-index:1000!important;pointer-events:auto!important;cursor:pointer';
    btn.addEventListener('click',function(e){
      e.preventDefault();
      e.stopPropagation();
      start(root.querySelector('video'));
    });
    root.appendChild(btn);
    log('[Aurora] button ready');
  }
  document.addEventListener('playing',function(e){ attach(e.target); },true);
  document.querySelectorAll('.video-js video').forEach(attach);
  var press = null;
  function clearPress() {
    if (press) clearTimeout(press.timer);
    press = null;
  }
  window.addEventListener('blur', clearPress);
  function key(e) {
    var k = e.keyCode;
    if (e.type === 'keyup') {
      if (!held[k]) return;
      delete held[k];
      if (k === 10252 && press) {
        var video = press.video;
        clearPress();
        if (video.isConnected && !active) {
          if (!video.paused) video.pause();
          else {
            var play = video.play();
            if (play && play.catch) play.catch(function(){ toast('Usa Play en el sitio',2500); });
          }
        }
      }
      e.preventDefault(); e.stopImmediatePropagation();
      return;
    }
    if (held[k] && k === 10252 && e.repeat) {
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (!active) {
      if (k === 10252 && !e.repeat) {
        var list = document.querySelectorAll('.video-js video');
        for (var n=0; n<list.length; n++) {
          var item = list[n];
          if ((item.paused && (!item.currentTime || item.ended)) || item.clientWidth < innerWidth*0.35 ||
              item.closest('.vjs-ad-playing,.vjs-live,.vjs-liveui')) continue;
          e.preventDefault(); e.stopImmediatePropagation();
          held[k] = true;
          clearPress();
          press = {video:item, timer:setTimeout(function(){
            clearPress();
            start(item);
          },850)};
          return;
        }
      }
      if (e.repeat || !(k === 49 || (e.altKey && k === 80))) return;
      if (e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
      var videos = document.querySelectorAll('.video-js video');
      var original;
      for (var i=0;i<videos.length;i++) {
        var v = videos[i];
        if (!v.paused && !v.ended && v.clientWidth >= innerWidth*0.35 &&
            !v.closest('.vjs-ad-playing,.vjs-live,.vjs-liveui')) { original = v; break; }
      }
      if (!original) return;
      held[k] = true;
      e.preventDefault(); e.stopImmediatePropagation();
      start(original);
      return;
    }
    if (![8,13,19,27,32,37,38,39,40,49,80,412,413,415,417,10009,10252,403,404,405,406].includes(k)) return;
    held[k] = true;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat || (k >= 37 && k <= 40)) active(k);
  }
  window.addEventListener('keydown',key,true);
  window.addEventListener('keyup',key,true);
}
