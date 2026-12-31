import { isPointerActive, disablePointer, enablePointer } from '../input/pointer.js';

export function initAurora(log, toast) {
  var active = null;
  var held = {};
  // Never persist signed media addresses or share them across pages or players.
  var seen = new WeakMap();
  function remember(v) {
    if (!v || v.tagName !== 'VIDEO' || !v.closest('.video-js') ||
        v.closest('.vjs-ad-playing,.vjs-live,.vjs-liveui') || v.mediaKeys ||
        !v.videoHeight || !isFinite(v.duration) || v.duration <= 0) return;
    var group = seen.get(v);
    if (!group || group.page !== location.href || Math.abs(group.duration-v.duration)>1 ||
        group.poster !== v.poster) {
      group = {page:location.href,duration:v.duration,poster:v.poster,urls:{}};
      seen.set(v,group);
    }
    group.urls[v.videoHeight] = v.currentSrc;
  }
  document.addEventListener('playing',function(e){remember(e.target);},true);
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
    var hint = shadow.querySelector('small');
    var rail = bar.parentNode;
    rail.style.position = 'relative';
    rail.style.cursor = 'pointer';
    rail.style.height = '14px';
    var marker = document.createElement('output');
    marker.style.cssText = 'position:absolute;bottom:20px;background:#082838;color:#9fffea;border:1px solid #6edbc7;border-radius:12px;padding:8px;text-align:center;font:22px Arial;transform:translateX(-50%);pointer-events:none';
    var thumb = document.createElement('figure');
    thumb.style.cssText = 'margin:0 auto 5px;background-repeat:no-repeat';
    var label = document.createElement('strong');
    marker.appendChild(thumb);
    marker.appendChild(label);
    marker.hidden = true;
    rail.appendChild(marker);
    var target = null, repeats = 0, quality = -1;
    var knob = document.createElement('em');
    knob.style.cssText = 'position:absolute;top:50%;width:24px;height:24px;border-radius:50%;background:white;border:4px solid #28cdbd;transform:translate(-50%,-50%);pointer-events:none';
    rail.appendChild(knob);
    var menu = document.createElement('aside');
    menu.style.cssText = 'margin-top:16px;color:#98ffeb;font:bold 23px Arial;white-space:pre-wrap';
    panel.appendChild(menu);
    var previewTimer, anchor = null;
    var sources = [{src:url,label:original.videoHeight ? original.videoHeight+'p' : 'Original'}];
    function addSource(src,name) {
      try {
        var u = new URL(src,document.baseURI);
        if (!/^https?:$/.test(u.protocol) || !/[.]mp4$/i.test(u.pathname) ||
            sources.some(function(x){return x.src === u.href;})) return;
        var match = String(name || '').match(/[0-9]{3,4}/) || u.pathname.match(/([0-9]{3,4})p/i);
        if (match) sources.push({src:u.href,label:parseInt(match[0],10)+'p'});
      } catch (ignore) {}
    }
    original.querySelectorAll('source').forEach(function(el){
      addSource(el.src,el.getAttribute('label') || el.getAttribute('res') || el.getAttribute('size'));
    });
    try {
      var player = original.closest('.video-js').player;
      if (player && player.currentSources) player.currentSources().forEach(function(x){
        addSource(x.src,x.label || x.res || x.height);
      });
    } catch (ignore) {}
    remember(original);
    var group = seen.get(original);
    if (group && group.page === location.href && group.poster === original.poster &&
        Math.abs(group.duration-original.duration)<=1) {
      Object.keys(group.urls).forEach(function(h){ addSource(group.urls[h],h); });
    }
    try {
      var options = player && player.options && player.options();
      if (options && Array.isArray(options.sources)) options.sources.forEach(function(x){
        if (x && x.src) addSource(x.src,x.label || x.res || x.height);
      });
    } catch (ignore) {}
    var root = original.closest('.video-js');
    var cancelLookup = null;
    var page = location.href;
    var menuRequested = false;
    function scanMenu() {
      var control = root.querySelector('.vjs-control-bar') || root;
      var nodes = control.querySelectorAll('.vjs-menu-item,[role="menuitemradio"],[role="menuitem"],button,li,[data-res],[data-quality],[class*="quality"] [role="option"],[class*="resolution"] [role="option"]');
      var found = [];
      nodes.forEach(function(node) {
        if (node.closest('a,form,.vjs-subs-caps-button,.vjs-audio-button,.vjs-playback-rate,.vjs-ad-playing') ||
            node.querySelector('.vjs-menu-item,li,button') || node.disabled) return;
        var text = (node.getAttribute('data-res') || node.getAttribute('data-quality') ||
          node.getAttribute('aria-label') || node.textContent || '').trim();
        var match = text.match(/(?:^|[^0-9])(2160|1440|1080|720|540|480|360|240|180|144)p/i);
        if (!match && node.closest('[class*="quality"],[class*="resolution"],[data-res],[data-quality]'))
          match = text.match(/^(2160|1440|1080|720|540|480|360|240|180|144)(?![0-9])/);
        var height = match ? match[1] : /^4K/i.test(text) ? '2160' : null;
        if (!height) return;
        var name = height+'p';
        if (found.indexOf(name) !== -1) return;
        found.push(name);
        var entry = sources.find(function(x){return x.label === name;});
        if (!entry) { entry = {label:name}; sources.push(entry); }
        entry.node = node;
      });
      log('[Aurora] menu=' + (found.join(',') || 'none') + ' items=' + nodes.length + ' sources=' + sources.length);
    }
    function change(index) {
      var entry = sources[index];
      function load() {
        selected = index;
        start = v.currentTime;
        ready = false;
        timeout = setTimeout(function(){close('timeout');},15000);
        v.src = entry.src;
        show();
      }
      if (entry.src) return load();
      var timer;
      function finish() {
        clearTimeout(timer);
        original.removeEventListener('loadedmetadata', resolved);
        original.removeEventListener('loadeddata', resolved);
        cancelLookup = null;
      }
      function fail() {
        finish();
        show();
        hint.textContent = 'No se pudo cargar '+entry.label+'. Se conserva la calidad anterior.';
        log('[Aurora] unavailable '+entry.label);
      }
      function resolved() {
        if (closed || !cancelLookup || !original.videoHeight) return;
        if (location.href !== page || original.mediaKeys || original.videoHeight !== parseInt(entry.label,10) ||
            !isFinite(original.duration) || Math.abs(original.duration-v.duration)>1 ||
            !/^https?:\/\/[^?#]+[.]mp4(?:[?#]|$)/i.test(original.currentSrc)) return fail();
        finish();
        url = entry.src = original.currentSrc;
        remember(original);
        log('[Aurora] resolved '+entry.label);
        load();
      }
      if (!entry.node || !root.contains(entry.node) || page !== location.href) return fail();
      menuRequested = true;
      cancelLookup = finish;
      original.addEventListener('loadedmetadata',resolved);
      original.addEventListener('loadeddata',resolved);
      timer = setTimeout(fail,9000);
      show();
      try { entry.node.click(); } catch (ignore) { fail(); }
    }
    scanMenu();
    var selected = 0;
    log('[Aurora] sources=' + sources.length);
    function preview(t) {
      clearTimeout(previewTimer);
      marker.hidden = t == null;
      if (t == null) return;
      label.textContent = clock(t);
      marker.style.left = Math.min(92,Math.max(8,100*t/v.duration))+'%';
      thumb.hidden = true;
      var tracks = original.textTracks;
      for (var i=0; i<tracks.length; i++) {
        var track = tracks[i];
        if (track.kind !== 'metadata' || !track.cues) continue;
        for (var j=0; j<track.cues.length; j++) {
          var cue = track.cues[j];
          if (t < cue.startTime || t >= cue.endTime) continue;
          var parts = String(cue.text).trim().match(/^([^#]+[.](?:jpg|jpeg|png|webp)(?:[?][^#]*)?)#xywh=([0-9]+),([0-9]+),([0-9]+),([0-9]+)$/i);
          if (!parts) continue;
          var node = original.querySelectorAll('track')[i];
          try {
            var image = new URL(parts[1],node && node.src || document.baseURI);
            if (!/^https?:$/.test(image.protocol)) continue;
            thumb.style.width = Math.min(240,+parts[4])+'px';
            thumb.style.height = Math.min(135,+parts[5])+'px';
            thumb.style.backgroundImage = 'url('+JSON.stringify(image.href)+')';
            thumb.style.backgroundPosition = '-'+parts[2]+'px -'+parts[3]+'px';
            thumb.hidden = false;
            return;
          } catch (ignore) {}
        }
      }
      // Reuse only the paused Aurora element. Never create a second decoder.
      if (target != null && v.paused && t === target) {
        previewTimer = setTimeout(function(){
          if (!closed && ready && v.paused && target === t && !v.seeking) v.currentTime = t;
        },550);
      }
    }
    function point(e) {
      var r = rail.getBoundingClientRect();
      return Math.max(0,Math.min(v.duration-0.2,(e.clientX-r.left)*v.duration/r.width));
    }
    rail.onmousemove = function(e){ if (ready) preview(point(e)); };
    rail.onmouseleave = function(){ preview(target); };
    rail.onclick = function(e){
      if (!ready || cancelLookup) return;
      anchor = null; target = null; quality = -1; preview(null);
      v.currentTime = point(e);
      show();
    };
    host.onmousemove = function(){ show(); };
    var hide, timeout, closed = false, ready = false;
    function clock(n) { return Math.floor(n/60) + ':' + ('0'+Math.floor(n%60)).slice(-2); }
    function paint() {
      if (panel.hidden) return;
      if (cancelLookup) { menu.textContent = "Consultando calidad en el sitio..."; return; }
      knob.style.left = (ready ? 100*(target == null ? v.currentTime : target)/v.duration : 0)+'%';
      menu.hidden = !ready || !v.paused;
      menu.textContent = quality >= 0 ? (sources.length === 1 ?
        'Solo '+sources[0].label+' detectada. Prueba otra calidad en el sitio y vuelve a Aurora.' :
        sources.map(function(x,i){return i === quality ? '[ '+x.label+' ]' : x.label;}).join('      ')) :
        target != null ? 'Destino   '+clock(target)+'      |      Inicio   '+clock(anchor) :
        'ARRIBA   Calidad  ('+sources.length+')       |       IZQ / DER   Vista previa';
      hint.textContent = quality >= 0 ? 'Calidad   <   '+sources[quality].label+'   >     OK  Elegir      Atr\u00e1s  Cancelar' :
        target != null ? 'Izq / Der   1 s     Mantener   Avance r\u00e1pido     OK   Reproducir aqu\u00ed     Atr\u00e1s   Cancelar' :
        v.paused && ready ? 'OK   Reproducir     Izq / Der   Buscar por segundo     Arriba   Calidad     Atr\u00e1s   Salir' :
        'OK   Pausa y calidad     Izq / Der   30 s     Arriba / Abajo   Volumen     Atr\u00e1s   Salir';
      status.textContent = ready ? (v.paused ? 'Pausa   ' : '') + clock(v.currentTime) + ' / ' + clock(v.duration) + '   ' + v.videoHeight + 'p' + '   ·   Vol ' + (v.muted ? 0 : Math.round(v.volume*100)) + '%' : 'Abriendo MP4…';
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
      if (cancelLookup) cancelLookup();
      active = null;
      clearTimeout(hide);
      clearTimeout(timeout);
      clearTimeout(previewTimer);
      window.removeEventListener('pagehide', leave);
      original.removeEventListener('play', blockOriginal);
      var sameMovie = menuRequested && page === location.href && root.contains(original) &&
        isFinite(original.duration) && Math.abs(original.duration-v.duration)<=1;
      var time = anchor != null ? anchor : ready ? v.currentTime : start;
      v.pause();
      v.removeAttribute('src');
      v.load();
      host.remove();
      if (reason === 'leave') return;
      if (pointer) enablePointer();
      if (original.isConnected && (original.currentSrc === url || sameMovie)) {
        if (reason === 'back' || selected !== 0 || start !== original.currentTime) {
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
    active = function(k,repeat) {
      if (cancelLookup && k !== 413) {
        if ([27,10009,8].includes(k)) { cancelLookup(); show(); }
        return;
      }
      if (ready && (target != null || quality >= 0) && [27,10009,8].includes(k)) {
        if (anchor != null) v.currentTime = anchor;
        anchor = null; target = null; quality = -1; preview(null); show(); return;
      }
      if ([27,10009,413,8].includes(k)) return close('back');
      if (!ready) return;
      if (v.paused && k === 38 && target == null && quality < 0) {
        scanMenu();
        quality = selected;
        show(); return;
      }
      if (quality >= 0) {
        if (k === 37 || k === 39) quality = (quality + sources.length + (k===37 ? -1 : 1)) % sources.length;
        if ([13,10252,32,415].includes(k)) {
          var nextQuality = quality;
          quality = -1;
          if (nextQuality !== selected) return change(nextQuality);
        }
        show(); return;
      }
      if (v.paused && (k === 37 || k === 39)) {
        if (target == null) anchor = v.currentTime;
        repeats = repeat ? repeats+1 : 0;
        var step = repeats > 14 ? 30 : repeats > 4 ? 5 : 1;
        var base = target == null ? Math.floor(v.currentTime) : target;
        target = Math.max(0,Math.min(Math.ceil(v.duration)-1,base+(k===37 ? -step : step)));
        preview(target); show(); return;
      }
      if (target != null) {
        if (![13,10252,32,415].includes(k)) return;
        if (Math.abs(v.currentTime-target)>0.05) v.currentTime = target;
        anchor = null;
        target = null;
        preview(null);
      }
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
    if (!e.repeat || (k >= 37 && k <= 40)) active(k,e.repeat);
  }
  window.addEventListener('keydown',key,true);
  window.addEventListener('keyup',key,true);
}
