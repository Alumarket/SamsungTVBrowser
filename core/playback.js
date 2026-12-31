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
  // Alternate repaint and baseline without simulating player activity.
  var stopTrial = null;
  document.addEventListener('tp-seek-trial', function(e) {
    if (stopTrial) stopTrial();
    var v = e.target;
    var root = v.closest('.video-js');
    if (!root || v.paused || v.ended || document.hidden) return;
    var src = v.currentSrc;
    var dot = document.createElement('span');
    dot.setAttribute('aria-hidden','true');
    dot.style.cssText = 'position:absolute;left:5%;top:6%;width:12px;height:12px;pointer-events:none;z-index:99;border-radius:50%';
    var start = performance.now();
    var last = -1;
    var bright = false;
    var exits = ['pause','ended','emptied','error','loadstart'];
    function stop() {
      clearInterval(timer);
      dot.remove();
      exits.forEach(function(name) { v.removeEventListener(name, stop); });
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', stop);
      stopTrial = null;
      log('[TV video] repaint end +' + Math.round((performance.now()-start)/1000));
    }
    function tick() {
      var phase = Math.floor((performance.now()-start)/10000);
      if (!v.isConnected || v.paused || !root.contains(v) || v.currentSrc !== src) return stop();
      if (phase >= 4) {
        stop();
        report({target:v, type:'finish +40'});
        return;
      }
      if (phase !== last) {
        last = phase;
        if (phase % 2) dot.remove();
        else root.appendChild(dot);
        report({target:v, type:(phase % 2 ? 'baseline +' : 'repaint +') + phase*10});
      }
      if (!(phase % 2)) {
        bright = !bright;
        dot.style.backgroundColor = bright ? '#52efe7' : '#168d99';
      }
    }
    var timer = setInterval(tick, 250);
    stopTrial = stop;
    exits.forEach(function(name) { v.addEventListener(name, stop); });
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', stop);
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
