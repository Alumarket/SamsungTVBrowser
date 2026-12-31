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
  var events = ['playing','waiting','stalled','error','pause','ended'];
  function report(e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO' || v.clientWidth < window.innerWidth * 0.35) return;
    var quality = v.getVideoPlaybackQuality && v.getVideoPlaybackQuality();
    log('[TV video] ' + e.type + ' t=' + v.currentTime.toFixed(1) +
      ' ready=' + v.readyState + ' network=' + v.networkState +
      ' error=' + (v.error ? v.error.code : 0) +
      (quality ? ' frames=' + quality.totalVideoFrames + ' dropped=' + quality.droppedVideoFrames : ''));
  }
  events.forEach(function(name) { document.addEventListener(name, report, true); });
}
