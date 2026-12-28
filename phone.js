import { closet } from './play/wardrobe.js';
import { swipe, sensitivity } from './play/inputs.js';
import { makeHand, makeFlick } from './motion.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ffc53d', '#ff6f59'];

export function start(code) {
  let seat = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  try {
    const key = 'campus-seat-' + code;
    seat = sessionStorage[key] ||= seat;
  } catch {}
  const hand = makeHand();
  let flick = makeFlick();
  function center() {
    hand.calibrate();
    flick = makeFlick();
    $('felt').textContent = 'centered';
  }
  $('center').onclick = center;
  let samples = null;
  function tuning(on) {
    samples = on ? [] : null;
    $('tune').textContent = on ? 'Cancel calibration' : 'Calibrate with 3 flicks';
    $('force').disabled = touch || on;
    center();
    say(on ? 'Try 3 flicks' : 'Ready', on ? 'Point at the screen and flick gently, resting between flicks.' : 'Watch the big screen');
  }
  $('tune').onclick = () => tuning(!samples);
  let peer, conn, lastHeard = 0, retry, side = null, full = false;
  let touch = false, sawMotion = false, sentAim = 0, swingOnPress = false;
  try { $('name').value = localStorage.name || ''; $('force').value = localStorage.flick || 5; } catch { $('force').value = 5; }

  function handed(left) {
    $('lefty').setAttribute('aria-pressed', String(left));
    $('quick').style.flexDirection = left ? 'row' : 'row-reverse';
    $('settings').style.textAlign = left ? 'left' : 'right';
    try { localStorage.lefty = String(left); } catch {}
  }
  $('lefty').onclick = () => handed($('lefty').getAttribute('aria-pressed') !== 'true');
  try { handed(localStorage.lefty === 'true'); } catch { handed(false); }
  const say = (big, sub = '') => { $('big').textContent = big; $('sub').textContent = sub; };
  const send = m => conn?.open && conn.send(m);

  const syncLook = closet(send);

  function setTouch(on) {
    if (touch !== on) flick = makeFlick();
    if (samples) tuning(false);
    $('tune').disabled = on;
    touch = on;
    send({ t: 'mode', touch });
    $('center').disabled = on;
    $('mode').textContent = on ? 'Use motion instead' : 'Use touch instead';
    $('force').disabled = on;
  }

  function sendAim(d, now) {
    if (now - sentAim < 30) return;
    sentAim = now;
    send({ t: 'aim', d: d.map(n => Math.round(n * 1000) / 1000) });
  }

  function sendSwing(m) {
    send({ t: 'swing', ...m });
    const arrow = !m.v ? '' : Math.abs(m.v[0]) > Math.abs(m.v[1]) ? (m.v[0] > 0 ? '→' : '←') : (m.v[1] > 0 ? '↑' : '↓');
    $('impact').textContent = arrow + ' ' + Math.round(100 * m.p) + '%';
    $('tap').classList.add('flash');
    setTimeout(() => $('tap').classList.remove('flash'), 120);
  }

  function onTurn({ alpha, beta, gamma }) {
    if (beta === null || gamma === null) return;
    sawMotion = true;
    if (touch) return;
    const now = performance.now(), d = hand.read(alpha ?? 0, beta, gamma), f = flick(d, now, samples ? 3 : +$('force').value);
    sendAim(d, now);
    if (samples && f) {
      samples.push(f.p);
      if (samples.length < 3) return say((3 - samples.length) + ' left', 'Rest, then flick again');
      $('force').value = sensitivity(samples);
      $('force').dispatchEvent(new Event('input'));
      tuning(false);
      return say('All set', 'Sensitivity saved · ' + $('force').value);
    }
    if (f) { sendSwing(f); $('felt').textContent = `last one ${Math.round(f.p * 100)}%`; }
  }

  function onMessage(m) {
    lastHeard = Date.now();
    if (m.t === 'pong' && Number.isFinite(m.at)) {
      const ms = Math.round(performance.now() - m.at);
      $('signal').textContent = (ms < 90 ? 'Good' : ms < 180 ? 'Fair' : 'Slow') + ' · ' + ms + ' ms';
    }
    if (m.t === 'game' || m.t === 'guide') {
      $('picks').replaceChildren();
      for (const [id, title] of m.choices || []) {
        const b = document.createElement('button');
        b.textContent = title;
        b.onclick = () => send({ t: 'pick', id });
        $('picks').append(b);
      }
      $('ready').hidden = m.t === 'game';
      $('ready').textContent = m.ready ? 'Ready ✓' : 'Ready';
    }
    if (m.how) {
      $('guide').textContent = m.how;
      if (m.t === 'game') $('settings').open = false;
    }
    if (m.t === 'unlocks') syncLook.unlock(m.unlocked);
    if (m.t === 'probe') send({ t: 'echo', at: m.at });
    if (m.t === 'you') {
      side = m.side;
      syncLook();
      send({ t: 'mode', touch });
      $('pad').style.setProperty('--mine', COLORS[side] || '#b4cce4');
      say(side > 1 ? 'On deck' : "You're in", 'Watch the big screen');
    } else if (m.t === 'full') { full = true; say('Game is full', 'Tap to try again when someone leaves'); }
    else if (m.t === 'game') { if (samples) tuning(false); swingOnPress = m.press; }
    else if (m.t === 'cal') center();
    else if (m.t === 'say') { say(m.big, m.sub); if (m.buzz) navigator.vibrate?.(m.buzz); }
  }

  function connect() {
    $('signal').textContent = 'Measuring connection…';
    clearTimeout(retry);
    const previous = peer;
    full = false;
    lastHeard = Date.now();
    say(side === null ? 'Connecting' : 'Reconnecting', 'Keep the big screen open');
    const mine = peer = new Peer();
    previous?.destroy();
    const again = () => { if (mine === peer && !full) { clearTimeout(retry); retry = setTimeout(connect, 2000); } };
    peer.on('open', () => {
      if (mine !== peer) return;
      conn = peer.connect('campus-games-' + code, { reliable: true, serialization: 'json' });
      conn.on('open', () => send({ t: 'join', seat, name: $('name').value }));
      conn.on('data', m => { if (mine === peer) onMessage(m); });
      conn.on('close', again);
    });
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') say("Can't find the game", 'Is the big screen still open? Scan its code again.');
      again();
    });
  }

  $('enter').addEventListener('submit', async e => {
    e.preventDefault();
    // iPhones only show the motion prompt if it is requested first thing in a tap.
    const asked = window.campusNative ? null : window.DeviceOrientationEvent?.requestPermission?.().catch(() => 'denied');
    try { localStorage.name = $('name').value; } catch {}
    $('enter').hidden = true;
    $('pad').hidden = false;
    setTouch(false);
    if (window.campusNative) addEventListener('campusorientation', event => onTurn(event.detail));
    else addEventListener('deviceorientation', onTurn);
    const allowed = !asked || await asked === 'granted';
    if (!allowed) setTouch(true);
    setTimeout(() => { if (!sawMotion) setTouch(true); }, 1500);
    connect();
    keepAwake();
    setInterval(() => {
      send({ t: 'ping', at: performance.now() });
      if (!full && !document.hidden && Date.now() - lastHeard > 12000) connect();
    }, 1000);
  });

  const keepAwake = () => navigator.wakeLock?.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || $('pad').hidden) return;
    keepAwake();
    if (!full && Date.now() - lastHeard > 3000) connect();
  });

  // Touch mode: drag to aim. Ping pong swings when you press, the others when you let go.
  let origin;
  const drag = e => {
    const r = $('tap').getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - 0.5) * 2, y = (0.5 - (e.clientY - r.top) / r.height) * 2;
    const n = Math.hypot(x, y, 0.5);
    sendAim([x / n, y / n, 0.5 / n], performance.now());
  };
  $('tap').addEventListener('pointerdown', e => {
    if (full) return connect();
    if (!touch) return;
    origin = e;
    $('tap').setPointerCapture(e.pointerId);
    drag(e);
    if (swingOnPress) sendSwing({ p: 0.5 });
  });
  $('tap').addEventListener('pointermove', e => { if (touch && e.buttons) drag(e); });
  $('tap').addEventListener('pointerup', e => {
    if (!touch || swingOnPress || origin?.pointerId !== e.pointerId) return;
    sendSwing({ p: 0.5, v: swipe(e.clientX - origin.clientX, e.clientY - origin.clientY) });
    origin = null;
  });
  $('tap').addEventListener('click', e => { if (e.detail === 0 && touch) sendSwing({ p: 0.5 }); }); // keyboard and switch control
  $('ready').onclick = () => send({ t: 'ready' });
  $('mode').addEventListener('click', () => setTouch(!touch));
  $('force').addEventListener('input', () => { try { localStorage.flick = $('force').value; } catch {} });
}
