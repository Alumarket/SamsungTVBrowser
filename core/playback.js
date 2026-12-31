// Avoid background DOM scans while a large player is active, even during buffering.
export function playerBusy() {
  if (document.getElementById("tp-aurora") || document.fullscreenElement || document.webkitFullscreenElement) return true;
  var videos = document.getElementsByTagName('video');
  for (var i=0; i<videos.length; i++) {
    var v = videos[i];
    if (!v.paused && !v.ended && v.clientWidth >= window.innerWidth * 0.35) return true;
  }
  return false;
}

// Probe only the current document. Do not inject platform APIs into remote sites
// or log media URLs, which can contain temporary credentials.
function nativeStatus(v) {
  var state = 'no-webapis';
  try {
    var api = window.webapis;
    if (api) {
      var av = api.avplay;
      state = 'no-avplay';
      if (av && typeof av.getState === 'function' && typeof av.open === 'function') {
        var value = av.getState();
        state = /^(NONE|IDLE|READY|PLAYING|PAUSED)$/.test(value) ? value : 'unknown';
      }
    }
  } catch (err) { state = 'access-error'; }
  var url = (v.currentSrc || '').split(/[?#]/)[0];
  var source = v.srcObject ? 'object' : /^blob:/i.test(url) ? 'blob' :
    !/^https?:/i.test(url) ? 'other' : /[.]m3u8$/i.test(url) ? 'HLS' :
    /[.]mpd$/i.test(url) ? 'DASH' : /[.]mp4$/i.test(url) ? 'MP4' : 'HTTP';
  return '[AVPlay] api=' + state + ' src=' + source + ' keys=' + !!v.mediaKeys;
}

export function monitorPlayback(log) {
  var events = ['seeking','seeked','playing','waiting','stalled','error','pause','ended'];
  function report(e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO' || v.clientWidth < window.innerWidth * 0.35) return;
    var quality = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality();
    var root = v.closest('.video-js');
    var bar = root && root.querySelector('.vjs-control-bar');
    var style = getComputedStyle(v);
    log('[TV video] ' + e.type + ' t=' + v.currentTime.toFixed(1) +
      ' size=' + v.videoWidth + 'x' + v.videoHeight + ' ready=' + v.readyState + ' network=' + v.networkState +
      ' error=' + (v.error ? v.error.code : 0) +
      ' cursor=' + !!document.querySelector('#tp-pointer.visible') +
      ' bar=' + (bar ? getComputedStyle(bar).opacity : '-') +
      ' inactive=' + !!(root && root.classList.contains('vjs-user-inactive')) +
      ' video=' + style.visibility + '/' + style.opacity +
      (quality ? ' frames=' + quality.totalVideoFrames + ' dropped=' + quality.droppedVideoFrames : ''));
  }
  // Only remote Video.js VOD seeks dispatch this event. Never retry play.
  var cancel = null;
  document.addEventListener('tp-seek-trial', function(e) {
    if (cancel) cancel();
    var v = e.target;
    var root = v.closest('.video-js');
    var src = v.currentSrc;
    var timer, probe, frame;
    var exits = ['pause','ended','emptied','error','loadstart'];
    function valid() {
      return root && root.contains(v) && v.isConnected && !document.hidden &&
        !v.paused && !v.ended && !v.error && v.currentSrc === src &&
        !root.classList.contains('vjs-ad-playing');
    }
    if (!valid()) return;
    function stop() {
      clearTimeout(timer);
      clearTimeout(probe);
      if (frame != null) v.cancelVideoFrameCallback(frame);
      v.removeEventListener('seeked', schedule);
      v.removeEventListener('seeking', stop);
      exits.forEach(function(name) { v.removeEventListener(name, stop); });
      document.removeEventListener('visibilitychange', stop);
      window.removeEventListener('pagehide', stop);
      cancel = null;
    }
    function sample(seconds) {
      if (!valid()) return stop();
      if (seconds === 25) log(nativeStatus(v));
      report({target:v, type:'seek+' + seconds});
      if (typeof v.requestVideoFrameCallback !== 'function' ||
          typeof v.cancelVideoFrameCallback !== 'function') {
        log('[TV video] frame callback unavailable');
        return;
      }
      frame = v.requestVideoFrameCallback(function(now, data) {
        frame = null;
        clearTimeout(probe);
        log('[TV video] +' + seconds + ' presented=' + data.presentedFrames +
          ' media=' + data.mediaTime.toFixed(2));
      });
      probe = setTimeout(function() {
        v.cancelVideoFrameCallback(frame);
        frame = null;
        log('[TV video] +' + seconds + ' frame timeout');
      }, 1200);
    }
    function observe() {
      if (!valid() || v.seeking) return stop();
      log(nativeStatus(v));
      var times = [2, 7, 14, 25];
      var previous = 0;
      function next() {
        if (!times.length) { timer = setTimeout(stop, 1500); return; }
        var seconds = times.shift();
        timer = setTimeout(function() {
          sample(seconds);
          if (cancel === stop) next();
        }, (seconds-previous)*1000);
        previous = seconds;
      }
      next();
    }
    function schedule() {
      if (v.seeking) return;
      clearTimeout(timer);
      v.removeEventListener('seeked', schedule);
      v.addEventListener('seeking', stop);
      observe();
    }
    cancel = stop;
    exits.forEach(function(name) { v.addEventListener(name, stop); });
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('pagehide', stop);
    timer = setTimeout(stop, 15000);
    if (v.seeking) v.addEventListener('seeked', schedule);
    else schedule();
  }, true);
  events.forEach(function(name) { document.addEventListener(name, report, true); });
}
