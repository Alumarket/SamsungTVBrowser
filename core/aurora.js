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
    shadow.innerHTML = `<style>
:host{--ice:#adc4e9;--shine:linear-gradient(148deg,#ffffff29,#ffffff06 47%,#ffffff13);--rim:inset 0 1px 1px #ffffff59,inset 0 -1px 2px #ffffff24,0 .4em 1.5em #0004}
video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:black}
section{position:absolute;bottom:4%;left:5%;right:5%;border:1px solid #ffffff45;border-radius:1.65em;padding:1.2em 1.55em .9em;background:var(--shine),linear-gradient(110deg,#273446ef,#11141dec 50%,#192331ef);box-shadow:var(--rim);color:white;font:clamp(14px,1.3vw,30px) Arial,sans-serif}
header,nav,footer{display:flex;align-items:center;gap:.7em}
header{display:grid;grid-template-columns:1fr auto 1fr;margin-top:.7em}
footer{justify-self:end}b{font-size:.77em;letter-spacing:.18em;color:var(--ice)}
span{display:block;font-variant-numeric:tabular-nums;margin-top:.15em}
div{background:#ffffff40;border-radius:1em}i{display:block;background:var(--ice);height:100%;border-radius:1em}
button{color:white;font:inherit;background:#ffffff0d;border:1px solid #ffffff30;min-width:2.55em;height:2.55em;border-radius:2em;cursor:pointer;padding:0 .65em}
button.main{background:var(--shine),#ffffff26;box-shadow:var(--rim);height:3.1em;width:3.1em}
button:hover,button:focus,button.chosen{background:var(--ice);color:#101724;outline:2px solid #fff;outline-offset:3px}
small{display:block;text-align:center;font-size:.82em;color:#e3eaf6;margin-top:.75em;white-space:pre-wrap}
aside{text-align:center;color:var(--ice);margin-top:.8em;font-size:.9em}

.resolution{font-size:.94em;display:flex;align-items:center;gap:.6em;background:var(--shine),#ffffff0e}
.resolution:before{content:"";width:1.15em;height:.8em;border:2px solid currentColor;border-radius:.22em}
.resolution:after{content:"";width:.4em;height:.4em;border-left:2px solid;border-top:2px solid;transform:rotate(45deg);margin:.22em .18em 0 0}
.resolution[aria-expanded=true]{color:#111827;background:var(--ice)}
aside.picker{position:absolute;right:4.9em;bottom:calc(100% + .6em);margin:0;padding:.55em;width:14.5em;max-height:62vh;overflow:auto;text-align:left;background:var(--shine),#101622f7;box-shadow:var(--rim);border:1px solid #ffffff45;border-radius:1.25em;color:white}
aside.picker:before{content:"CALIDAD";display:block;letter-spacing:.15em;font-size:.76em;font-weight:bold;color:var(--ice);padding:.65em .95em .85em}
aside button{width:100%;display:flex;align-items:center;text-align:left;gap:.6em;border:0;background:none;font-weight:bold;border-radius:.75em;outline:none!important}
aside button:before{content:"";width:1.2em}
aside button[aria-checked=true]:before{content:"\\2713"}
aside button[data-tag]:after{content:attr(data-tag);margin-left:auto;font-size:.72em;padding:.18em .42em;border-radius:.4em;background:#819cc744;letter-spacing:.05em}

output{box-shadow:var(--rim)}
button.remote{background:#e2efff;color:#101724;outline:.16em solid #adc4e9;outline-offset:.17em}
div.remote{outline:.16em solid #adc4e9;outline-offset:.37em}
div.remote em{box-shadow:0 0 0 .35em #adc4e966}
div:before{content:"";position:absolute;inset:-.6em 0}
</style><video playsinline></video><section><div><i></i></div>
<header><article><b>AURORA</b><span></span></article>
<nav><button data-key="37" aria-label="Retroceder">&#8630; 30</button><button class="main" data-key="13" aria-label="Reproducir o pausar"></button><button data-key="39" aria-label="Adelantar">30 &#8631;</button></nav>
<footer><button class="resolution" aria-label="Calidad" aria-haspopup="menu" aria-expanded="false" >HD</button><button data-key="27" aria-label="Volver">&#8617;</button></footer></header><small></small></section>`;
    var v = shadow.querySelector('video');
    var panel = shadow.querySelector('section');
    var status = shadow.querySelector('span');
    var bar = shadow.querySelector('i');
    var hint = shadow.querySelector('small');
    var rail = bar.parentNode;
    rail.style.position = 'relative';
    rail.style.cursor = 'pointer';
    rail.style.height = '.38em';
    var marker = document.createElement('output');
    marker.style.cssText = 'position:absolute;bottom:20px;background:#11141df5;color:white;border:1px solid #ffffff45;border-radius:12px;padding:8px;text-align:center;font:22px Arial;transform:translateX(-50%);pointer-events:none';
    var thumb = document.createElement('figure');
    thumb.style.cssText = 'margin:0 auto 5px;background-repeat:no-repeat';
    var label = document.createElement('strong');
    marker.appendChild(thumb);
    marker.appendChild(label);
    marker.hidden = true;
    rail.appendChild(marker);
    var target = null, repeats = 0, quality = -1;
    var knob = document.createElement('em');
    knob.style.cssText = 'position:absolute;top:50%;width:24px;height:24px;border-radius:50%;background:white;border:3px solid #adc4e9;transform:translate(-50%,-50%);pointer-events:none';
    rail.appendChild(knob);
    var menu = document.createElement('aside');
    var main = shadow.querySelector('.main');
    var resolution = shadow.querySelector('.resolution');
    var skips = shadow.querySelectorAll('nav button:not(.main)');
    // -1: playback shortcuts, 0: timeline, 1..5: individual controls.
    var controls = [rail, skips[0], main, skips[1], resolution, shadow.querySelector('footer button:last-child')];
    var focusIndex = -1, lastButton = 2;
    function focusControl(next) {
      if (focusIndex >= 0) controls[focusIndex].classList.remove('remote');
      focusIndex = next;
      if (next > 0) lastButton = next;
      if (next >= 0) controls[next].classList.add('remote');
    }
    function hidePanel() {
      focusControl(-1);
      panel.hidden = true;
    }
    var order = [], hoverTimer, mouseMenu = false;
    function openQuality(mouse) {
      if (!ready || closed || cancelLookup || target != null || quality >= 0) return;
      scanMenu();
      order = sources.map(function(x,i){return i;}).sort(function(a,b){
        return parseInt(sources[b].label,10)-parseInt(sources[a].label,10);
      });
      quality = selected;
      mouseMenu = mouse;
      menu.textContent = '';
      menu.className = 'picker';
      menu.setAttribute('role','menu');
      order.forEach(function(i){
        var row = document.createElement('button');
        row.textContent = sources[i].label;
        row.dataset.index = i;
        row.setAttribute('role','menuitemradio');
        row.setAttribute('aria-checked',String(i === selected));
        var h = parseInt(sources[i].label,10);
        if (h >= 720) row.dataset.tag = h >= 2160 ? '4K' : h >= 1440 ? 'QHD' : h >= 1080 ? 'FHD' : 'HD';
        menu.appendChild(row);
      });
      show();
    }
    function leaveQuality() {
      clearTimeout(hoverTimer);
      if (mouseMenu) hoverTimer = setTimeout(function(){
        if (mouseMenu && quality >= 0 && !closed) {
          quality = -1;
          show();
        }
      },450);
    }
    resolution.onmouseenter = function(){ clearTimeout(hoverTimer); openQuality(true); };
    menu.onmouseenter = function(){ clearTimeout(hoverTimer); };
    resolution.onmouseleave = menu.onmouseleave = leaveQuality;
    menu.onmouseover = function(e){
      var row = e.target.closest('button');
      if (quality >= 0 && row) { quality = Number(row.dataset.index); show(); }
    };
    panel.addEventListener('click',function(e) {
      var btn = e.target.closest('button');
      if (!btn || !ready || !active) return;
      if (btn.hasAttribute('data-index')) {
        quality = Number(btn.dataset.index);
        active(13);
      } else {
        if (btn === resolution) { clearTimeout(hoverTimer); mouseMenu = false; openQuality(false); return; }
        active(Number(btn.dataset.key),false,true);
      }
    });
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
    // Keep Video.js available for quality discovery without rendering its
    // paused video underneath Aurora. Preserve the site's own settings.
    var background = null;
    function restoreBackground() {
      if (!background) return;
      var item = background.node;
      if (background.preload == null) item.removeAttribute('preload');
      else item.setAttribute('preload',background.preload);
      if (background.visibility) item.style.setProperty('visibility',background.visibility,background.priority);
      else item.style.removeProperty('visibility');
      background = null;
    }
    function parkBackground() {
      if (!background) background = {node:original,preload:original.getAttribute('preload'),
        visibility:original.style.getPropertyValue('visibility'),priority:original.style.getPropertyPriority('visibility')};
      original.style.setProperty('visibility','hidden','important');
      original.preload = 'metadata';
    }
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
      var timer, poll, previous = original.currentSrc, last = 'no-change';
      var preload = original.getAttribute('preload');
      function finish() {
        clearTimeout(timer);
        clearInterval(poll);
        root.removeEventListener('loadedmetadata',check,true);
        root.removeEventListener('loadeddata',check,true);
        root.removeEventListener('play',check,true);
        if (preload === null) original.removeAttribute('preload');
        else original.setAttribute('preload',preload);
        cancelLookup = null;
      }
      function fail(reason) {
        finish();
        show();
        hint.textContent = 'No se pudo cargar '+entry.label+' ('+reason+'). Se conserva la calidad anterior.';
        log('[Aurora] unavailable '+entry.label+' reason='+reason);
      }
      function check(event) {
        if (closed || cancelLookup !== finish) return;
        if (location.href !== page || !root.isConnected || root.closest('.vjs-ad-playing')) return fail('context');
        var candidate = event && event.target.tagName === 'VIDEO' ? event.target : root.querySelector('video');
        if (!candidate || !candidate.isConnected) { last = 'no-video'; return; }
        if (candidate !== original && !root.contains(original)) {
          original.removeEventListener('play',blockOriginal);
          restoreBackground();
          original = candidate;
          parkBackground();
          preload = original.getAttribute('preload');
          original.addEventListener('play',blockOriginal);
          log('[Aurora] video replaced');
        }
        if (candidate !== original) return;
        if (!original.paused) original.pause();
        if (original.preload === 'none') original.preload = 'metadata';
        var src = original.currentSrc;
        if (src === previous && original.videoHeight !== parseInt(entry.label,10)) return;
        if (!src || !original.readyState || !original.videoHeight) { last = 'metadata'; return; }
        if (original.mediaKeys || !/^https?:\/\/[^?#]+[.]mp4(?:[?#]|$)/i.test(src)) { last = 'not-mp4'; return; }
        if (original.videoHeight !== parseInt(entry.label,10)) { last = 'height-'+original.videoHeight; return; }
        if (!isFinite(original.duration) || Math.abs(original.duration-v.duration)>1) { last = 'duration'; return; }
        finish();
        url = entry.src = src;
        remember(original);
        log('[Aurora] resolved '+entry.label);
        load();
      }
      scanMenu();
      if (!entry.node || !root.contains(entry.node) || page !== location.href) return fail('menu');
      menuRequested = true;
      cancelLookup = finish;
      root.addEventListener('loadedmetadata',check,true);
      root.addEventListener('loadeddata',check,true);
      root.addEventListener('play',check,true);
      if (original.preload === 'none') original.preload = 'metadata';
      timer = setTimeout(function(){ fail(last); },10000);
      poll = setInterval(check,250);
      show();
      try {
        var item = entry.node.querySelector('.vjs-menu-item-text') || entry.node;
        var before = original.getAttribute('src');
        item.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true,buttons:1}));
        item.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,cancelable:true}));
        if (before === original.getAttribute('src') && root.contains(item)) {
          item.dispatchEvent(new MouseEvent('click',{view:window,bubbles:true,cancelable:true,detail:1,button:0}));
        }
        check();
      } catch (ignore) { if (cancelLookup) fail('click'); }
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
    host.onmousemove = function(e){
      if (ready && quality < 0 && !cancelLookup && target == null) {
        var hit = e.composedPath()[0];
        var btn = hit.closest && hit.closest('button');
        var index = rail.contains(hit) ? 0 : controls.indexOf(btn);
        if (index < 0 && e.clientY > innerHeight * 0.86) index = lastButton;
        if (index !== focusIndex) { focusControl(index); paint(); }
      }
      if (panel.hidden) show();
      else if (ready && !v.paused && quality < 0 && !cancelLookup) {
        clearTimeout(hide);
        hide = setTimeout(hidePanel,3500);
      }
    };
    var hide, timeout, closed = false, ready = false;
    function clock(n) { return Math.floor(n/60) + ':' + ('0'+Math.floor(n%60)).slice(-2); }
    function progress() {
      if (panel.hidden || closed) return;
      var text = ready ? (v.paused ? 'Pausa   ' : '') + clock(v.currentTime) + ' / ' + clock(v.duration) + '   |   Vol ' + (v.muted ? 0 : Math.round(v.volume*100)) + '%' : 'Abriendo MP4...';
      if (text !== status.textContent) status.textContent = text;
      var percent = ready && v.duration ? 100*v.currentTime/v.duration : 0;
      knob.style.left = (ready && target != null ? 100*target/v.duration : percent)+'%';
      bar.style.width = percent+'%';
    }
    function paint() {
      if (panel.hidden) return;
      progress();
      resolution.setAttribute('aria-expanded',String(quality >= 0));
      menu.hidden = quality < 0 && target == null && !cancelLookup;
      if (quality < 0) {
        mouseMenu = false;
        clearTimeout(hoverTimer);
        menu.className = '';
        menu.removeAttribute('role');
        menu.textContent = cancelLookup ? 'Consultando calidad en el sitio...' :
          target == null ? '' : 'Destino   '+clock(target)+'    |    Inicio   '+clock(anchor);
      } else {
        Array.prototype.forEach.call(menu.children,function(row) {
          var focused = Number(row.dataset.index) === quality;
          row.classList.toggle('chosen',focused);
          if (focused && !mouseMenu) {
            if (row.offsetTop < menu.scrollTop) menu.scrollTop = row.offsetTop;
            if (row.offsetTop+row.offsetHeight > menu.scrollTop+menu.clientHeight)
              menu.scrollTop = row.offsetTop+row.offsetHeight-menu.clientHeight;
          }
        });
      }
      main.textContent = quality >= 0 ? 'OK' : v.paused ? '\u25b6' : '\u275a\u275a';
      resolution.textContent = ready ? v.videoHeight+'p' : 'HD';
      skips[0].textContent = quality>=0 ? '<' : v.paused ? '-1 s' : '\u21b6 30';
      skips[1].textContent = quality>=0 ? '>' : v.paused ? '+1 s' : '30 \u21b7';
      hint.textContent = quality >= 0 ? 'Arriba / Abajo   Calidad     OK  Elegir      Atr\u00e1s  Cancelar' :
        target != null ? 'Izq / Der   1 s     Mantener   Avance r\u00e1pido     OK   Reproducir aqu\u00ed     Atr\u00e1s   Cancelar' :
        focusIndex === 0 ? 'Izq / Der   Buscar     Abajo   Botones     Arriba   Volver al video' :
        focusIndex > 0 ? 'Izq / Der   Elegir control     OK   Usar     Arriba   Barra de progreso     Atr\u00e1s   Volver al video' :
        v.paused && ready ? 'OK   Reproducir     Izq / Der   Buscar por segundo     Arriba   Calidad     Atr\u00e1s   Salir' :
        'OK   Pausa     \u25bc   Controles     Izq / Der   30 s     CH +/-   Volumen     Atr\u00e1s   Salir';

    }
    function show() {
      panel.hidden = false;
      paint();
      clearTimeout(hide);
      if (ready && !v.paused && quality < 0 && !cancelLookup) hide = setTimeout(hidePanel,3500);
    }
    function blockOriginal() { original.pause(); }
    function close(reason) {
      if (closed) return;
      closed = true;

      clearTimeout(hoverTimer);
      clearTimeout(frameTimer);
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
      restoreBackground();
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
    var frameTimer, waits = 0;
    function samplePlayback() {
      clearTimeout(frameTimer);
      if (!v.getVideoPlaybackQuality) return;
      var before = v.getVideoPlaybackQuality();
      var height = v.videoHeight;
      var startTime = v.currentTime;
      var count = 0;
      waits = 0;
      function report() {
        if (closed || !ready || v.paused || v.videoHeight !== height) return;
        var after = v.getVideoPlaybackQuality();
        var ahead = 0;
        for (var i=0;i<v.buffered.length;i++) {
          if (v.buffered.start(i)<=v.currentTime && v.buffered.end(i)>=v.currentTime)
            ahead = v.buffered.end(i)-v.currentTime;
        }
        log('[Aurora] '+height+'p +'+(++count*10)+'s frames='+(after.totalVideoFrames-before.totalVideoFrames)+
          ' dropped='+(after.droppedVideoFrames-before.droppedVideoFrames)+' waits='+waits+
          ' buffer='+ahead.toFixed(1)+'s advance='+(v.currentTime-startTime).toFixed(1)+'s');
        waits = 0;
        before = after;
        startTime = v.currentTime;
        if (count < 3) frameTimer = setTimeout(report,10000);
      }
      frameTimer = setTimeout(report,10000);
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
        if (!ready) { log('[Aurora] playing'); samplePlayback(); }
        ready = true;
        show();
      };
      v.onwaiting = function(){ if (ready) waits++; };
      v.ontimeupdate = progress;
      v.onpause = function(){ if (!closed) show(); };
      v.onseeked = function(){ log('[Aurora] seeked t=' + v.currentTime.toFixed(1)); };
      v.onerror = function(){ close('media error ' + (v.error ? v.error.code : 0)); };
      v.src = url;
    }
    active = function(k,repeat,direct) {
      // CH rocker controls media volume only. Never capture the TV volume rocker.
      if (k === 427 || k === 428 || k === 33 || k === 34) {
        if (!ready) return;
        var up = k === 427 || k === 33;
        var level = v.muted ? 0 : Math.round(v.volume*100);
        v.volume = Math.min(100,Math.max(0,level+(up ? 5 : -5)))/100;
        v.muted = false;
        show();
        return;
      }
      if (cancelLookup && k !== 413) {
        if ([27,10009,8].includes(k)) { cancelLookup(); show(); }
        return;
      }
      if (ready && (target != null || quality >= 0) && [27,10009,8].includes(k)) {
        if (anchor != null) v.currentTime = anchor;
        anchor = null; target = null; quality = -1; preview(null); show(); return;
      }
      if ([27,10009,8].includes(k) && focusIndex >= 0 && !direct) {
        focusControl(-1); show(); return;
      }
      if ([27,10009,413,8].includes(k)) return close('back');
      if (!ready) return;
      if (!direct && focusIndex >= 0 && quality < 0 && target == null) {
        if (k === 38 || k === 40) {
          if (!repeat) focusControl(k === 38 ? (focusIndex === 0 ? -1 : 0) : lastButton);
          show(); return;
        }
        if (focusIndex > 0 && (k === 37 || k === 39)) {
          focusControl(1 + (focusIndex - 1 + (k === 37 ? 4 : 1)) % 5);
          show(); return;
        }
        if (k === 13 && focusIndex > 0) {
          if (focusIndex === 4) { openQuality(false); return; }
          if (focusIndex === 5) return close('back');
          k = Number(controls[focusIndex].dataset.key);
        }
        if (focusIndex === 0 && (k === 37 || k === 39) && !v.paused) v.pause();
      }
      if (v.paused && k === 38 && target == null && quality < 0) {
        openQuality(false); return;
      }
      if (quality >= 0) {
        mouseMenu = false;
        if ([37,38,39,40].includes(k)) {
          var direction = k===37 || k===38 ? -1 : 1;
          quality = order[(order.indexOf(quality)+order.length+direction)%order.length];
        }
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
      if (k === 40 && !repeat && !direct) focusControl(2);
      show();
    };
    if (pointer) disablePointer();
    parkBackground();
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
    btn.style.cssText = 'position:absolute!important;top:6%!important;left:4%!important;width:172px!important;height:54px!important;background:#192331ed!important;color:#adc4e9!important;border:1px solid #ffffff65!important;border-radius:27px!important;font:bold 20px Arial!important;z-index:1000!important;pointer-events:auto!important;cursor:pointer';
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
    if (![8,13,19,27,32,37,38,39,40,49,80,412,413,415,417,10009,10252,403,404,405,406,427,428,33,34].includes(k)) return;
    held[k] = true;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat || (k >= 37 && k <= 40) || [427,428,33,34].includes(k)) active(k,e.repeat);
  }
  window.addEventListener('keydown',key,true);
  window.addEventListener('keyup',key,true);
}
