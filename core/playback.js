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
    log('[TV video] ' + e.type + ' t=' + v.currentTime.toFixed(1) +
      ' size=' + v.videoWidth + 'x' + v.videoHeight + ' ready=' + v.readyState + ' network=' + v.networkState +
      ' error=' + (v.error ? v.error.code : 0) +
      (quality ? ' frames=' + quality.totalVideoFrames + ' dropped=' + quality.droppedVideoFrames : ''));
  }
  // Bounded diagnostics. Do not repaint the player or poll between seeks.
  var samples = [];
  document.addEventListener('seeking', function(e) {
    var video = e.target;
    if (video.tagName !== 'VIDEO' || video.clientWidth < window.innerWidth * 0.35) return;
    samples.forEach(function(id) { clearTimeout(id); });
    samples = [1,6,12].map(function(seconds) {
      return setTimeout(function() {
        if (video.isConnected) report({target:video, type:'seek+' + seconds});
      }, seconds*1000);
    });
  }, true);
  events.forEach(function(name) { document.addEventListener(name, report, true); });
}
