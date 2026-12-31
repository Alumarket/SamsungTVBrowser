/**
 * TizenPortal Pointer Mode
 * 
 * On-screen mouse cursor controlled by D-pad.
 * Provides fallback navigation when spatial nav doesn't work.
 */

import { KEYS } from './keys.js';
import { configRead, configWrite } from '../core/config.js';

/**
 * Get current screen dimensions
 * @returns {{width: number, height: number}}
 */
function getScreenDimensions() {
  return {
    width: window.innerWidth || document.documentElement.clientWidth || 1920,
    height: window.innerHeight || document.documentElement.clientHeight || 1080
  };
}

/**
 * Pointer movement speeds (pixels per key press)
 * Progressive acceleration based on hold duration
 */
var MOVE_SPEED_BASE = 15;    // Initial speed (< ACCEL_THRESHOLD_MEDIUM)
var MOVE_SPEED_MEDIUM = 30;  // After ACCEL_THRESHOLD_MEDIUM
var MOVE_SPEED_FAST = 60;    // After ACCEL_THRESHOLD_FAST

/**
 * Acceleration thresholds (milliseconds)
 */
var ACCEL_THRESHOLD_MEDIUM = 300;
var ACCEL_THRESHOLD_FAST = 600;

/**
 * Scroll amount when pointer reaches edge
 */
var SCROLL_AMOUNT = 100;

/**
 * Pointer element
 */
var pointerElement = null;

/**
 * Currently hovered element
 */
var hoveredElement = null;

/**
 * Current pointer position (centered on init)
 */
var posX = 960;
var posY = 540;

/**
 * Is pointer mode active
 */
var isActive = false;

/**
 * Key repeat tracking for acceleration
 */
var keyHoldStart = {};

/**
 * Initialize the pointer system
 */
export function initPointer() {
  createPointerElement();
  function leaveCard() {
    if (cardHover) moveThroughPlayer(null,null,cardHover.point);
  }
  window.addEventListener('pagehide',leaveCard);
  window.addEventListener('scroll',leaveCard,true);
  document.addEventListener('visibilitychange',leaveCard);
  document.addEventListener('fullscreenchange', syncPlayer);
  document.addEventListener('webkitfullscreenchange', syncPlayer);
  window.addEventListener('keydown', playerKey, true);
  window.addEventListener('keyup', playerKey, true);
  
  // Check if pointer mode was previously enabled
  if (configRead('pointerMode')) {
    enablePointer();
  }
  syncPlayer();
}

/**
 * Create the pointer DOM element
 */
var playerRoot = null;
var temporaryPointer = false;

function syncPlayer() {
  var root = document.fullscreenElement || document.webkitFullscreenElement;
  if (root && (root.matches('video,iframe,object,embed') || !root.querySelector('video'))) root = null;
  if (root === playerRoot) return;
  moveThroughPlayer(null, null, visibleCenter());
  releaseVolume();
  playerRoot = root;
  (root || document.documentElement).appendChild(pointerElement);
  clearHoverHighlight();
  keyHoldStart = {};
  if (root) {
    temporaryPointer = temporaryPointer || !isActive;
    isActive = true;
    wakePointer();
    posX = window.innerWidth / 2;
    posY = window.innerHeight / 2;
  } else if (temporaryPointer) {
    isActive = false;
    clearTimeout(idleTimer);
    pointerElement.classList.remove('visible');
    temporaryPointer = false;
  }
  if (isActive) updatePointerPosition();
}

function playerKey(event) {
  if (!playerRoot || !isActive || ![13,37,38,39,40].includes(event.keyCode)) return;
  if (event.target && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (event.type === 'keyup') handlePointerKeyUp(event);
  else if (event.keyCode !== 13 || !event.repeat) handlePointerKeyDown(event);
}

function createPointerElement() {
  if (pointerElement) return;
  
  pointerElement = document.createElement('div');
  pointerElement.id = 'tp-pointer';
  pointerElement.className = 'tp-pointer';
  pointerElement.innerHTML = '<div class="tp-pointer-cursor"></div>';
  
  // Body transforms on video pages can move fixed children during scrolling.
  document.documentElement.appendChild(pointerElement);
  pointerElement.style.cssText = 'position:fixed!important;pointer-events:none!important;margin:0!important;transform:translate(-50%,-50%)!important;transition:opacity .15s!important';
  var refreshPending = false;
  function refreshPointer() {
    if (!isActive || refreshPending) return;
    refreshPending = true;
    requestAnimationFrame(function() {
      refreshPending = false;
      if (isActive) setPointerPosition(posX, posY);
    });
  }
  window.addEventListener('resize', refreshPointer);
  window.addEventListener('scroll', refreshPointer, true);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', refreshPointer);
  
  // Set up mouse move tracking for hover highlights
  document.addEventListener('mousemove', handleMouseMove, true);
  
  updatePointerPosition();
}

/**
 * Update pointer element position
 */
function visibleCenter() {
  if (pointerElement) {
    var rect = pointerElement.getBoundingClientRect();
    if (rect.width && rect.height) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }
  return { x: posX, y: posY };
}

var volumeVideo = null;
var volumePanel = null;
function endVolume() {
  volumeVideo = null;
  pointerElement.removeAttribute('data-volume');
}
function volumeKey(code) {
  if (!volumeVideo) return false;
  if (!volumeVideo.isConnected || code === KEYS.ENTER) {
    endVolume();
    return true;
  }
  if (![KEYS.LEFT,KEYS.RIGHT,KEYS.UP,KEYS.DOWN].includes(code)) return false;
  var delta = code === KEYS.UP || code === KEYS.RIGHT ? 5 : -5;
  var level = Math.min(100,Math.max(0,Math.round(volumeVideo.volume*100)+delta));
  try {
    volumeVideo.volume = level/100;
    volumeVideo.muted = level === 0;
    pointerElement.setAttribute('data-volume', Math.round(volumeVideo.volume*100)+'%');
  } catch (err) {
    pointerElement.setAttribute('data-volume','N/A');
  }
  return true;
}

function releaseVolume() {
  endVolume();
  if (volumePanel) volumePanel.classList.remove('tp-volume-open');
  volumePanel = null;
}

// Synthetic mousemove alone neither enters a seek bar nor activates CSS :hover.
var hoverPath = [];
var inspectedSheets = new WeakSet();
var lastMotion = null;

// Keep relative sprite URLs and media conditions in the original stylesheet.
// Mirror player and thumbnail hover rules once per accessible sheet.
function mirrorSeekStyles() {
  function visit(group) {
    var rules = group.cssRules;
    for (var i = rules.length - 1; i >= 0; i--) {
      var rule = rules[i];
      if (!rule.selectorText) {
        if (rule.cssRules && rule.insertRule) visit(rule);
        continue;
      }
      var selector = rule.selectorText;
      if (selector.indexOf(':hover') < 0) continue;
      var cardRule = /[.](mb|mbcontent|mbimg|thumb|thumbnail|video-card|video-item)\b/i.test(selector);
      if (!cardRule && !/vjs-(progress|mouse-display|thumbnail|preview)|seek-preview/i.test(selector)) continue;
      // Never duplicate unrelated selectors from comma-separated lists.
      if (cardRule && selector.indexOf(',') >= 0) continue;
      try {
        group.insertRule(selector.replace(/:hover\b/g, cardRule ? '.tp-card-over' : '.tp-seek-path') + '{' + rule.style.cssText + '}', i+1);
      } catch (ignore) { /* read-only rule */ }
    }
  }
  Array.prototype.forEach.call(document.styleSheets, function(sheet) {
    if (inspectedSheets.has(sheet)) return;
    inspectedSheets.add(sheet);
    try { visit(sheet); } catch (ignore) { /* cross-origin sheet */ }
  });
}

function sendMotion(el, type, point, related) {
  var options = {view:window, clientX:point.x, clientY:point.y, relatedTarget:related,
    bubbles:type !== 'enter' && type !== 'leave', cancelable:true};
  options.screenX = window.screenX + point.x;
  options.screenY = window.screenY + point.y;
  if (type === 'move') {
    options.movementX = lastMotion ? point.x - lastMotion.x : 0;
    options.movementY = lastMotion ? point.y - lastMotion.y : 0;
    lastMotion = point;
  }
  if (window.PointerEvent) {
    options.pointerId = 1;
    options.pointerType = 'mouse';
    options.isPrimary = true;
    el.dispatchEvent(new PointerEvent('pointer'+type, options));
  }
  el.dispatchEvent(new MouseEvent('mouse'+type, options));
}

// Only one card receives synthetic hover. Delay entry to skip cards in transit.
var cardHover = null;
function endCard() {
  if (!cardHover) return;
  clearTimeout(cardHover.timer);
  hoverPath.forEach(function(n){ n.classList.remove('tp-card-over'); });
  cardHover = null;
}
function hoverCard(hit, point) {
  if (!hit || !/(^|[.])eporner[.]com$/i.test(location.hostname) ||
      hit.closest('button,input,nav,[data-lab-hidden],.ads,.advertisement')) return false;
  var box = hit.closest('.mb,.video-card,.video-item,article,a[href*="/video-"],a[href*="/hd-porn/"]');
  if (!box) return false;
  box = box.closest('.mb,.video-card,.video-item,article') || box;
  var link = box.matches('a') ? box : box.querySelector('a[href*="/video-"],a[href*="/hd-porn/"]');
  if (!link || link.origin !== location.origin) return false;
  if (cardHover && cardHover.box === box && cardHover.image.isConnected) {
    var area = cardHover.rect;
    if (point.x >= area.left && point.x <= area.right && point.y >= area.top && point.y <= area.bottom) {
      cardHover.point = point;
      cardHover.last = Date.now();
      if (cardHover.entered) moveThroughPlayer(cardHover.image,box,point);
      return true;
    }
  }
  var img = box.querySelector('.mbcontent img,.mbimg img,img.mbimg,.thumb img,a img,img');
  if (!img) return false;
  var r = img.getBoundingClientRect();
  if (r.width < 64 || r.height < 36 || point.x < r.left || point.x > r.right || point.y < r.top || point.y > r.bottom) return false;
  moveThroughPlayer(null,null,point);
  var state = cardHover = {box:box,image:img,rect:r,point:point,last:Date.now()};
  function tick() {
    if (cardHover !== state) return;
    var p = state.point;
    if (!img.isConnected || !box.contains(document.elementFromPoint(p.x,p.y))) {
      moveThroughPlayer(null,null,p);
      return;
    }
    if (!state.entered) {
      mirrorSeekStyles();
      for (var n = img; n; n = n.parentElement) {
        n.classList.add('tp-card-over');
        if (n === box) break;
      }
      state.entered = true;
      state.start = Date.now();
      moveThroughPlayer(img,box,p);
    } else if (Date.now()-state.last > 240) {
      // Some sites scrub an image strip based on the horizontal position.
      var fraction = 0.06 + 0.88*((Date.now()-state.start)%3400)/3400;
      sendMotion(img,'move',{x:r.left+fraction*r.width,y:p.y},null);
    }
    state.timer = setTimeout(tick,180);
  }
  state.timer = setTimeout(tick,180);
  return true;
}
function moveThroughPlayer(target, root, point) {
  if (cardHover && target !== cardHover.image) endCard();
  var path = [];
  for (var el = target; el; el = el.parentElement) {
    path.push(el);
    if (el === root) break;
  }
  var old = hoverPath;
  hoverPath = path;
  if (!target) lastMotion = null;
  if (old[0] !== target) {
    var seeking = target && target.closest('.vjs-progress-control,.vjs-progress-holder');
    if (seeking) mirrorSeekStyles();
    old.forEach(function(node) {
      if (!seeking || path.indexOf(node) < 0) node.classList.remove('tp-seek-path');
    });
    if (seeking) path.forEach(function(node) { node.classList.add('tp-seek-path'); });
    if (old.length) sendMotion(old[0], 'out', point, target);
    old.forEach(function(node) {
      if (path.indexOf(node) < 0) {
        node.classList.remove('tp-seek-over');
        sendMotion(node, 'leave', point, target);
      }
    });
    if (target) sendMotion(target, 'over', point, old[0] || null);
    for (var i=path.length-1; i>=0; i--) {
      if (old.indexOf(path[i]) >= 0) continue;
      if (path[i].matches('.vjs-progress-control,.vjs-progress-holder')) path[i].classList.add('tp-seek-over');
      sendMotion(path[i], 'enter', point, old[0] || null);
    }
  }
  if (target) sendMotion(target, 'move', point, null);
}

function playerHover(target, center) {
  var root = target && (target.closest('.video-js') || target.closest('#movieplayer,.vjs-control-bar') || playerRoot);
  if (root) {
    var player = root.player;
    if (player && typeof player.reportUserActivity === 'function') player.reportUserActivity();
    if (player && typeof player.userActive === 'function' && !player.userActive()) player.userActive(true);
    // Re-test after the controls have become interactive.
    var actual = document.elementFromPoint(center.x, center.y);
    if (actual && root.contains(actual)) target = actual;
  }
  if (root || !hoverCard(target,center)) moveThroughPlayer(root ? target : null, root, center);
  var panel = target && target.closest('.vjs-volume-panel');
  if (panel !== volumePanel) {
    releaseVolume();
    if (panel) {
      volumePanel = panel;
      panel.classList.add('tp-volume-open');
    }
  }
  return !!root;
}

var idleTimer;
function wakePointer() {
  clearTimeout(idleTimer);
  pointerElement.classList.add('visible');
  idleTimer = setTimeout(function() {
    if (!isActive) return;
    pointerElement.classList.remove('visible');
    moveThroughPlayer(null, null, visibleCenter());
    releaseVolume();
    clearHoverHighlight();
    lastMotion = null;
  }, 4000);
}

function updatePointerPosition() {
  if (!pointerElement) {
    console.error('TizenPortal [Pointer]: updatePointerPosition called but pointerElement is null');
    return;
  }
  
  pointerElement.style.left = posX + 'px';
  pointerElement.style.top = posY + 'px';
  
  // Update hover highlight
  var center = visibleCenter();
  if (volumeVideo || !pointerElement.classList.contains('visible')) return;
  var overPlayer = playerHover(document.elementFromPoint(center.x, center.y), center);
  if (playerRoot) {
    if (overPlayer) return;
    var target = document.elementFromPoint(center.x, center.y);
    if (target && playerRoot.contains(target)) {
      target.dispatchEvent(new MouseEvent('mousemove', { bubbles:true, clientX:center.x, clientY:center.y, view:window }));
    }
    return;
  }
  updateHoverHighlight(center.x, center.y);
}

/**
 * Enable pointer mode
 */
export function enablePointer() {
  if (isActive) return;
  
  isActive = true;
  configWrite('pointerMode', true);
  
  if (pointerElement) {
    wakePointer();
  }
  
  // Center pointer on screen
  var screen = getScreenDimensions();
  posX = screen.width / 2;
  posY = screen.height / 2;
  updatePointerPosition();
  
  console.log('TizenPortal: Pointer mode enabled');
}

/**
 * Disable pointer mode
 */
export function disablePointer() {
  if (!isActive) return;
  
  moveThroughPlayer(null, null, visibleCenter());
  releaseVolume();
  temporaryPointer = false;
  isActive = false;
  configWrite('pointerMode', false);
  
  if (pointerElement) {
    clearTimeout(idleTimer);
    pointerElement.classList.remove('visible');
  }
  
  // Clear hover highlight
  if (hoveredElement) {
    hoveredElement.classList.remove('tp-pointer-hover');
    hoveredElement = null;
  }
  
  // Clear key holds
  keyHoldStart = {};
  
  console.log('TizenPortal: Pointer mode disabled');
}

/**
 * Toggle pointer mode
 */
export function togglePointer() {
  if (isActive) {
    disablePointer();
  } else {
    enablePointer();
  }
  return isActive;
}

/**
 * Check if pointer mode is active
 * @returns {boolean}
 */
export function isPointerActive() {
  // Check both the isActive flag and the actual element state
  // This provides redundancy in case of initialization issues
  if (isActive) return true;
  
  // Fallback: check if pointer element exists and is visible
  if (pointerElement && pointerElement.classList.contains('visible')) {
    // Element is visible but isActive is false - resync state
    console.warn('TizenPortal [Pointer]: State mismatch detected, resyncing isActive');
    isActive = true;
    return true;
  }
  
  return false;
}

/**
 * Get current pointer position
 * @returns {{x: number, y: number}}
 */
export function getPointerPosition() {
  return { x: posX, y: posY };
}

/**
 * Handle key down for pointer movement
 * @param {KeyboardEvent} event
 * @returns {boolean} True if handled
 */
export function handlePointerKeyDown(event) {
  if (!isActive) return false;
  
  var keyCode = event.keyCode;
  
  if (keyCode === KEYS.ENTER && event.repeat) return true;
  if ([KEYS.ENTER,KEYS.UP,KEYS.DOWN,KEYS.LEFT,KEYS.RIGHT].indexOf(keyCode) !== -1) {
    var hidden = !pointerElement.classList.contains('visible');
    wakePointer();
    if (hidden && keyCode === KEYS.ENTER) {
      updatePointerPosition();
      return true;
    }
  }
  if (volumeKey(keyCode)) return true;
  // Track key hold start time for acceleration
  if (!event.repeat && !keyHoldStart[keyCode]) {
    keyHoldStart[keyCode] = Date.now();
  }
  
  // Calculate speed based on hold duration (progressive acceleration)
  var holdDuration = Date.now() - (keyHoldStart[keyCode] || Date.now());
  var speed = holdDuration > ACCEL_THRESHOLD_FAST ? MOVE_SPEED_FAST :
              holdDuration > ACCEL_THRESHOLD_MEDIUM ? MOVE_SPEED_MEDIUM :
              MOVE_SPEED_BASE;
  
  var center = visibleCenter();
  var hit = document.elementFromPoint(center.x, center.y);
  if (hit && hit.closest('.vjs-control-bar,.vjs-menu,[role="menu"],.vjs-volume-panel')) {
    speed = Math.min(speed, event.repeat ? 9 : 4);
  }
  var handled = false;
  var scrollDirection = 0;
  
  // Get current screen bounds
  var screen = getScreenDimensions();
  
  switch (keyCode) {
    case KEYS.LEFT:
      posX = Math.max(0, posX - speed);
      handled = true;
      break;
      
    case KEYS.RIGHT:
      posX = Math.min(screen.width - 1, posX + speed);
      handled = true;
      break;
      
    case KEYS.UP:
      var newY = posY - speed;
      if (newY < 0) {
        // Hit top edge - scroll up and clamp pointer
        scrollDirection = -SCROLL_AMOUNT;
        posY = 0;
      } else {
        posY = newY;
      }
      handled = true;
      break;
      
    case KEYS.DOWN:
      var newYDown = posY + speed;
      if (newYDown >= screen.height) {
        // Hit bottom edge - scroll down and clamp pointer
        scrollDirection = SCROLL_AMOUNT;
        posY = screen.height - 1;
      } else {
        posY = newYDown;
      }
      handled = true;
      break;
      
    case KEYS.ENTER:
      // Click at pointer position
      if (clickAtPointer()) return true;
      handled = true;
      break;
  }
  
  if (handled) {
    updatePointerPosition();
    
    // Handle scrolling if needed
    if (!playerRoot && scrollDirection !== 0) {
      scrollPage(scrollDirection);
    }
    
    // Add visual feedback for movement
    if (pointerElement && keyCode !== KEYS.ENTER) {
      pointerElement.classList.add('moving');
    }
  }
  
  return handled;
}

/**
 * Handle key up for pointer
 * @param {KeyboardEvent} event
 * @returns {boolean} True if handled
 */
export function handlePointerKeyUp(event) {
  if (!isActive) return false;
  
  var keyCode = event.keyCode;
  
  // Clear key hold tracking
  delete keyHoldStart[keyCode];
  
  // Remove moving class
  if (pointerElement) {
    pointerElement.classList.remove('moving');
  }
  
  // Check if it's a direction or enter key
  if (keyCode === KEYS.LEFT || keyCode === KEYS.RIGHT || 
      keyCode === KEYS.UP || keyCode === KEYS.DOWN || 
      keyCode === KEYS.ENTER) {
    return true;
  }
  
  return false;
}

/**
 * Scroll the page (no iframe support - direct document scrolling)
 * @param {number} amount - Positive for down, negative for up
 */
function scrollPage(amount) {
  var scrollTarget = document.scrollingElement || document.documentElement || document.body;
  scrollTarget.scrollTop += amount;
}

/**
 * Click at current pointer position (direct document access)
 */
function clickAtPointer() {
  var center = visibleCenter();
  console.log('[Pointer] request=' + posX + ',' + posY + ' visible=' + center.x + ',' + center.y);
  
  // Add click animation
  if (pointerElement) {
    pointerElement.classList.add('clicking');
    setTimeout(function() {
      if (pointerElement) {
        pointerElement.classList.remove('clicking');
      }
    }, 150);
  }
  
  // Get element at pointer position
  var targetElement = document.elementFromPoint(center.x, center.y);
  
  if (targetElement) {
    var seek = targetElement.closest('.vjs-progress-control');
    var bar = seek && seek.querySelector('.vjs-progress-holder');
    if (bar) {
      var bounds = bar.getBoundingClientRect();
      if (bounds.width && center.x >= bounds.left && center.x <= bounds.right) {
        // A remote OK is a single seek, not a drag. Leave live/DVR to the player.
        var owner = bar.closest('.video-js');
        var media = owner && owner.querySelector('video');
        if (media && isFinite(media.duration) && media.duration > 0 &&
            !owner.classList.contains('vjs-live') && !owner.classList.contains('vjs-liveui') &&
            !owner.classList.contains('vjs-ad-playing')) {
          var fraction = (center.x - bounds.left) / bounds.width;
          var seconds = Math.min(fraction * media.duration, Math.max(0, media.duration - 0.1));
          try {
            media.currentTime = seconds;
          } catch (err) {
            simulateClick(bar, center.x, bounds.top + bounds.height/2);
            return true;
          }
          media.dispatchEvent(new Event('tp-seek-trial'));
          moveThroughPlayer(null, null, center);
          clearHoverHighlight();
          return true;
        }
        simulateClick(bar, center.x, bounds.top + bounds.height/2);
        return;
      }
    }
    var panel = targetElement.closest('.vjs-volume-panel,.vjs-volume-control,.vjs-volume-bar');
    var player = panel && panel.closest('.video-js,#movieplayer');
    var video = player && player.querySelector('video');
    if (video) {
      volumeVideo = video;
      pointerElement.setAttribute('data-volume', Math.round(video.muted ? 0 : video.volume*100)+'%');
      return;
    }
    simulateClick(targetElement, center.x, center.y);
  }
}

/**
 * Simulate a click on an element
 * @param {Element} element
 * @param {number} x
 * @param {number} y
 */
function simulateClick(element, x, y) {
  if (!element) return;
  
  console.log('TizenPortal: Clicking on', element.tagName, element.className);
  
  // Focus the element first
  if (!playerRoot && !element.closest('.video-js,#movieplayer,.vjs-menu,[role=menu]') && element.focus) {
    try {
      element.focus({ preventScroll: true });
    } catch (err) {
      // Ignore
    }
  }
  
  // Create and dispatch mouse events
  var eventOptions = {
    bubbles: true,
    cancelable: true,
    view: element.ownerDocument.defaultView,
    clientX: x,
    clientY: y,
    screenX: x,
    screenY: y,
    button: 0
  };
  
  try {
    // MouseEvent sequence: mousedown -> mouseup -> click
    var mousedown = new MouseEvent('mousedown', eventOptions);
    var mouseup = new MouseEvent('mouseup', eventOptions);
    var click = new MouseEvent('click', eventOptions);
    
    element.dispatchEvent(mousedown);
    element.dispatchEvent(mouseup);
    element.dispatchEvent(click);
  } catch (err) {
    // Fallback for older browsers
    try {
      element.click();
    } catch (e) {
      console.warn('TizenPortal: Click simulation failed');
    }
  }
  
  // Handle special elements
  if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
    // Text input - this should trigger IME
    try {
      element.focus({ preventScroll: true });
    } catch (err) {
      // Ignore
    }
  } else if (element.tagName === 'A' && element.href) {
    // Link - might need special handling
    console.log('TizenPortal: Clicked link:', element.href);
  }
}

/**
 * Set pointer position directly
 * @param {number} x
 * @param {number} y
 */
export function setPointerPosition(x, y) {
  var screen = getScreenDimensions();
  posX = Math.max(0, Math.min(screen.width - 1, x));
  posY = Math.max(0, Math.min(screen.height - 1, y));
  updatePointerPosition();
}

/**
 * Update hover highlight for element at position
 * @param {number} x
 * @param {number} y
 */
function updateHoverHighlight(x, y) {
  try {
    var element = findClickableElement(x, y);
    
    // Remove highlight from previous element
    if (hoveredElement && hoveredElement !== element) {
      try {
        hoveredElement.classList.remove('tp-pointer-hover');
      } catch (err) {
        // Element may be from cross-origin iframe
      }
    }
    
    // Add highlight to new element
    if (element && element !== hoveredElement) {
      try {
        element.classList.add('tp-pointer-hover');
      } catch (err) {
        // Element may be from cross-origin iframe
      }
    }
    
    hoveredElement = element;
  } catch (err) {
    // Ignore hover highlight errors
    hoveredElement = null;
  }
}

/**
 * Find clickable element at position (direct document access)
 * @param {number} x
 * @param {number} y
 * @returns {Element|null}
 */
function findClickableElement(x, y) {
  var targetElement = document.elementFromPoint(x, y);
  
  if (!targetElement) return null;
  
  // Walk up to find clickable ancestor
  return findClickableAncestor(targetElement);
}

/**
 * Find nearest clickable ancestor
 * @param {Element} element
 * @returns {Element|null}
 */
function findClickableAncestor(element) {
  var current = element;
  var maxDepth = 10;
  
  while (current && maxDepth > 0) {
    // Check if element is clickable
    if (isClickable(current)) {
      return current;
    }
    current = current.parentElement;
    maxDepth--;
  }
  
  return null;
}

/**
 * Check if element is clickable
 * @param {Element} element
 * @returns {boolean}
 */
function isClickable(element) {
  if (!element || !element.tagName) return false;
  
  var tag = element.tagName.toUpperCase();
  
  // Interactive elements
  if (tag === 'A' || tag === 'BUTTON' || tag === 'INPUT' || 
      tag === 'SELECT' || tag === 'TEXTAREA') {
    return true;
  }
  
  // Elements with click handlers or tabindex
  if (element.onclick || element.getAttribute('tabindex') !== null) {
    return true;
  }
  
  // Elements with role="button" or similar
  var role = element.getAttribute('role');
  if (role === 'button' || role === 'link' || role === 'menuitem' || 
      role === 'tab' || role === 'option') {
    return true;
  }
  
  // Elements with cursor pointer style
  try {
    // Use the element's owner document's defaultView for getComputedStyle
    var win = element.ownerDocument ? element.ownerDocument.defaultView : window;
    if (win) {
      var style = win.getComputedStyle(element);
      if (style && style.cursor === 'pointer') {
        return true;
      }
    }
  } catch (err) {
    // Cross-origin or other error - ignore
  }
  
  return false;
}

/**
 * Handle mouse move for hover highlights (real mouse)
 * @param {MouseEvent} event
 */
function handleMouseMove(event) {
  // Only highlight when pointer mode is NOT active (for real mouse)
  if (!isActive) {
    updateHoverHighlight(event.clientX, event.clientY);
  }
}

/**
 * Clear hover highlight
 */
export function clearHoverHighlight() {
  if (hoveredElement) {
    try {
      hoveredElement.classList.remove('tp-pointer-hover');
    } catch (err) {
      // Element may be from cross-origin iframe
    }
    hoveredElement = null;
  }
}
