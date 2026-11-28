/* Sea of Thought — calm background music: seamless 2:00 loop (marimba, vibraphone, solo violin, strings, cello, bongos).
   Starts on the first user interaction (browsers block autoplay), low volume with a slow fade-in, mute remembered, pauses with the tab.
   Applies a Frutiger Aero underwater aquatic filter (lowpass, liquid phaser/echo, subtle slowed warmth) smoothly when submerged below the waterline. */
(function () {
  'use strict';
  var SOT = window.SOT, spr = SOT.px.sprCanvas, KEY = 'sot:music', VOL = .42, FADE = 3000;
  var btn = document.getElementById('music-btn'); if (!btn) return;
  var au = new Audio(); au.loop = true; au.preload = 'none'; au.volume = 0; au.setAttribute('aria-hidden', 'true');
  var canOgg = au.canPlayType('audio/ogg; codecs="vorbis"'); au.src = canOgg ? 'assets/music/sea-of-thought.ogg' : 'assets/music/sea-of-thought.mp3';
  if ('preservesPitch' in au) au.preservesPitch = false;
  else if ('webkitPreservesPitch' in au) au.webkitPreservesPitch = false;
  else if ('mozPreservesPitch' in au) au.mozPreservesPitch = false;

  var muted = false; try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) {}
  var started = false, fadeT = 0, fadeFrom = 0, raf = 0, credit = btn.getAttribute('data-tip');
  var submerge = 0, curRate = 1;
  var actx = null, lp = null, lowBoost = null, dryG = null, wetG = null;

  var ON = ['.......ww...', '......www..w', '..wwwwwww...', '.wwwwwwww.w.', '.wwwwwwww.w.', '..wwwwwww...', '......www..w', '.......ww...'], OFF = ['.......ww...', '......www...', '..wwwwwww.x.', '.wwwwwwww..x', '.wwwwwwww.x.', '..wwwwwww..x', '......www...', '.......ww...'];
  function icon() { var c = btn.firstChild, s = spr(muted ? OFF : ON, { w: '#CAF0F8', x: '#F0A050' }); c.width = 12; c.height = 8; c.style.height = '16px'; var g = c.getContext('2d'); g.clearRect(0, 0, 12, 8); g.drawImage(s, 0, 0); btn.setAttribute('aria-pressed', String(!muted)); btn.setAttribute('aria-label', muted ? 'Unmute music' : 'Mute music'); btn.setAttribute('data-tip', (muted ? 'Music off · ' : '') + credit); }

  function initFilter() {
    if (actx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      actx = new AC();
      var src = actx.createMediaElementSource(au);

      /* Main underwater lowpass: 20 kHz above water -> 1.8 kHz submerged */
      lp = actx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 20000;
      lp.Q.value = 0.85;

      /* Subtle warm low-mid underwater body boost */
      lowBoost = actx.createBiquadFilter();
      lowBoost.type = 'peaking';
      lowBoost.frequency.value = 210;
      lowBoost.Q.value = 1.2;
      lowBoost.gain.value = 0;

      /* Dry path */
      dryG = actx.createGain();
      dryG.gain.value = 1;

      /* Wet Frutiger Aero liquid phaser + dreamy stereo echo path (0 above water, blooms when submerged) */
      wetG = actx.createGain();
      wetG.gain.value = 0;

      var flanger = actx.createDelay(0.05);
      flanger.delayTime.value = 0.0042;
      var lfo = actx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.32;
      var lfoG = actx.createGain();
      lfoG.gain.value = 0.0022;
      lfo.connect(lfoG);
      lfoG.connect(flanger.delayTime);
      lfo.start();

      var fb = actx.createGain();
      fb.gain.value = 0.38;
      flanger.connect(fb);
      fb.connect(flanger);

      var echoL = actx.createDelay(0.5);
      var echoR = actx.createDelay(0.5);
      echoL.delayTime.value = 0.058;
      echoR.delayTime.value = 0.112;
      var echoLp = actx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 1900;
      var echoFb = actx.createGain();
      echoFb.gain.value = 0.24;
      var merger = actx.createChannelMerger(2);
      echoL.connect(merger, 0, 0);
      echoR.connect(merger, 0, 1);
      merger.connect(echoLp);
      echoLp.connect(echoFb);
      echoFb.connect(echoL);
      echoFb.connect(echoR);

      src.connect(lp);
      lp.connect(lowBoost);
      lowBoost.connect(dryG);
      dryG.connect(actx.destination);

      lowBoost.connect(flanger);
      flanger.connect(wetG);
      lowBoost.connect(echoL);
      lowBoost.connect(echoR);
      echoLp.connect(wetG);
      wetG.connect(actx.destination);

      applySubmerge(submerge, true);
    } catch (e) {
      actx = null;
    }
  }

  function applySubmerge(s, immediate) {
    var v = Math.max(0, Math.min(1, s || 0));
    submerge = v;
    /* Smooth subtle slowed-pitch warmth underwater (1.00 above -> 0.94 submerged) */
    var targetRate = 1 - v * 0.06;
    if (immediate) curRate = targetRate;
    else curRate += (targetRate - curRate) * 0.12;
    if (Math.abs(au.playbackRate - curRate) > 0.001) {
      try { au.playbackRate = curRate; } catch (e) {}
    }
    if (!actx || !lp) return;
    var now = actx.currentTime;
    var tc = immediate ? 0.01 : 0.18;
    /* Logarithmic lowpass sweep: 20000 Hz (crisp above water) -> 1850 Hz (glossy submerged) */
    var freq = 20000 * Math.pow(1850 / 20000, v);
    lp.frequency.setTargetAtTime(freq, now, tc);
    lowBoost.gain.setTargetAtTime(v * 2.6, now, tc);
    dryG.gain.setTargetAtTime(1 - v * 0.18, now, tc);
    wetG.gain.setTargetAtTime(v * 0.42, now, tc);
  }

  function fadeTo(v, ms, done) { cancelAnimationFrame(raf); fadeFrom = au.volume; fadeT = performance.now(); (function step() { var k = Math.min(1, (performance.now() - fadeT) / ms); au.volume = Math.max(0, Math.min(1, fadeFrom + (v - fadeFrom) * k)); if (k < 1) raf = requestAnimationFrame(step); else if (done) done(); })(); }
  function play() { if (muted || document.hidden) return; initFilter(); if (actx && actx.state === 'suspended') actx.resume().catch(function () {}); var p = au.play(); started = true; if (p && p.catch) p.catch(function () { started = false; }); fadeTo(VOL, FADE); }
  function pause() { fadeTo(0, 400, function () { au.pause(); }); }
  var evs = ['pointerdown', 'keydown', 'touchend', 'click'];
  function first(e) { if (e.target && e.target.closest && e.target.closest('#music-btn')) return; if (started) return; play(); if (started) evs.forEach(function (n) { removeEventListener(n, first, true); }); }
  evs.forEach(function (n) { addEventListener(n, first, true); });
  btn.addEventListener('click', function () { muted = !muted; try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) {} icon(); if (muted) { pause(); } else { evs.forEach(function (n) { removeEventListener(n, first, true); }); play(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (started) { cancelAnimationFrame(raf); au.pause(); } } else if (started && !muted) { if (actx && actx.state === 'suspended') actx.resume().catch(function () {}); var p = au.play(); if (p && p.catch) p.catch(function () {}); fadeTo(VOL, 1200); } });
  icon();
  SOT.music = {
    audio: au,
    get muted() { return muted; },
    get submerge() { return submerge; },
    setSubmerge: function (v) { applySubmerge(v, false); }
  };
})();
