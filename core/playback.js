// Avoid background DOM scans while a large player is active, even during buffering.
export function playerBusy() {
  if (document.fullscreenElement || document.webkitFullscreenElement) return true;
  var videos = document.getElementsByTagName('video');
  for (var i=0; i<videos.length; i++) {
    var v = videos[i];
    if (!v.paused && !v.ended && v.clientWidth >= window.innerWidth * 0.35) return true;
  }
  return false;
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
  // One bounded A/B/A trial per remote seek. Never move the pointer or change media time.
  var stopTrial = null;
  document.addEventListener('tp-seek-trial', function(e) {
    if (stopTrial) stopTrial();
    var v = e.target;
    var root = v.closest('.video-js');
    var player = root && root.player;
    if (!player || typeof player.userActive !== 'function' ||
        typeof player.reportUserActivity !== 'function' || v.paused) {
      log('[TV video] trial unavailable');
      return;
    }
    var start = Date.now();
    var last = -1;
    function stop() {
      clearInterval(timer);
      ['pause','ended','emptied','error'].forEach(function(name) { v.removeEventListener(name, stop); });
      window.removeEventListener('pagehide', stop);
      stopTrial = null;
      log('[TV video] trial end');
    }
    function tick() {
      var phase = Math.floor((Date.now()-start)/10000);
      if (phase >= 3 || !v.isConnected || v.paused || root.player !== player) return stop();
      if (phase !== last) {
        last = phase;
        log('[TV video] trial ' + (phase === 1 ? 'normal' : 'active') + ' +' + phase*10);
      }
      if (phase !== 1) {
        player.reportUserActivity();
        if (!player.userActive()) player.userActive(true);
      }
    }
    var timer = setInterval(tick, 500);
    stopTrial = stop;
    ['pause','ended','emptied','error'].forEach(function(name) { v.addEventListener(name, stop); });
    window.addEventListener('pagehide', stop);
    tick();
  }, true);
  var samples = [];
  document.addEventListener('seeking', function(e) {
    var video = e.target;
    if (video.tagName !== 'VIDEO' || video.clientWidth < window.innerWidth * 0.35) return;
    samples.forEach(function(id) { clearTimeout(id); });
    samples = [1,6,16,26,36].map(function(seconds) {
      return setTimeout(function() {
        if (video.isConnected) report({target:video, type:'seek+' + seconds});
      }, seconds*1000);
    });
  }, true);
  events.forEach(function(name) { document.addEventListener(name, report, true); });
}
