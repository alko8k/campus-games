import { makeHand, makeFlick } from './motion.js';
import { swipe, sensitivity } from './play/inputs.js';
import { closet } from './play/wardrobe.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ffc53d', '#ff6f59'];

export function start(code) {
  const hand = makeHand();
  let flick = makeFlick(), peer, conn, lastHeard = 0, retry, side = null, full = false;
  let touch = false, sawMotion = false, sentAim = 0, swingOnPress = false, samples = null, from = null;
  let seat = crypto.getRandomValues(new Uint32Array(4)).join('-'); // so a phone that drops out gets its own place back
  try { seat = localStorage.seat ||= seat; } catch {}
  try { $('name').value = localStorage.name || ''; $('force').value = localStorage.flick || 5; } catch { $('force').value = 5; }

  const say = (big, sub = '') => { $('big').textContent = big; $('sub').textContent = sub; };
  const send = m => conn?.open && conn.send(m);
  const sendLook = closet($('closet'), send);
  const shut = () => { for (const d of $('settings').children) d.open = false; };

  function center() {
    hand.calibrate();
    flick = makeFlick();
    $('impact').textContent = 'Centered';
  }

  // Three easy flicks set how hard a flick must be.
  function tune(on) {
    samples = on ? [] : null;
    center();
    if (!on) return;
    shut();
    say('Flick 3 times', 'Point at the screen and flick gently, with a rest between. Tap here to stop.');
  }
  $('tune').addEventListener('click', () => tune(true));
  $('center').addEventListener('click', center);

  function handed(left) {
    $('pad').classList.toggle('lefty', left);
    $('lefty').setAttribute('aria-pressed', String(left));
    try { localStorage.lefty = left ? 1 : ''; } catch {}
  }
  $('lefty').addEventListener('click', () => handed(!$('pad').classList.contains('lefty')));
  try { handed(!!localStorage.lefty); } catch {}

  function setTouch(on) {
    if (samples) tune(false);
    touch = on;
    flick = makeFlick();
    send({ t: 'mode', touch });
    $('mode').textContent = on ? 'Use motion instead' : 'Use touch instead';
    $('force').disabled = $('tune').disabled = $('center').disabled = on;
  }

  function sendAim(d, now) {
    if (now - sentAim < 30) return;
    sentAim = now;
    send({ t: 'aim', d: d.map(n => Math.round(n * 1000) / 1000) });
  }

  function sendSwing(m) {
    send({ t: 'swing', ...m });
    const [x, y] = m.v ?? [0, 0], arrow = !m.v ? '' : Math.abs(x) > Math.abs(y) ? (x > 0 ? '→' : '←') : (y > 0 ? '↑' : '↓');
    $('impact').textContent = `${arrow} ${Math.round(100 * m.p)}% strength`;
    $('tap').classList.add('flash');
    setTimeout(() => $('tap').classList.remove('flash'), 120);
  }

  function onTurn({ alpha, beta, gamma }) {
    if (beta === null || gamma === null) return;
    if (!sawMotion) { sawMotion = true; setTouch(false); } // motion can start later than the check below
    if (touch) return;
    const now = performance.now(), d = hand.read(alpha ?? 0, beta, gamma), f = flick(d, now, samples ? 3 : +$('force').value);
    sendAim(d, now);
    if (samples && f) {
      samples.push(f.p);
      const left = 3 - samples.length;
      if (left) return say(`${left} more`, 'Rest, then flick again.');
      $('force').value = sensitivity(samples);
      $('force').dispatchEvent(new Event('input'));
      tune(false);
      return say('All set', 'Your flick is saved.');
    }
    if (f) sendSwing(f);
  }

  function onMessage(m) {
    lastHeard = Date.now();
    if (m.t === 'pong' && Number.isFinite(m.at)) {
      const ms = performance.now() - m.at;
      $('signal').textContent = ms < 90 ? 'Good signal' : ms < 180 ? 'Fair signal' : 'Slow signal';
    } else if (m.t === 'probe') send({ t: 'echo', at: m.at });
    else if (m.t === 'you') {
      side = m.side;
      sendLook();
      send({ t: 'mode', touch });
      $('pad').style.setProperty('--mine', COLORS[side] ?? ''); // grey while you wait for a turn
      if (!samples) say(side > 1 ? 'Up next' : "You're in", 'Watch the big screen');
    } else if (m.t === 'full') { full = true; say('Game is full', 'Tap to try again when someone leaves'); }
    else if (m.t === 'unlocks') sendLook.unlock(m.unlocked);
    else if (m.t === 'game' || m.t === 'guide') {
      $('guide').textContent = m.how;
      $('picks').replaceChildren(...(m.choices ?? []).map(([id, title]) => {
        const b = document.createElement('button');
        b.textContent = title;
        b.addEventListener('click', () => send({ t: 'pick', id }));
        return b;
      }));
      if (m.choices?.length) say('Your pick', 'Choose the next game');
      if (m.t === 'guide') return;
      swingOnPress = m.press;
      if (samples) tune(false);
      shut();
    } else if (m.t === 'cal') center();
    else if (m.t === 'say') { say(m.big, m.sub); if (m.buzz) navigator.vibrate?.(m.buzz); }
  }

  function connect() {
    $('signal').textContent = '';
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
    if (window.campusNative) addEventListener('campusorientation', e => onTurn(e.detail)); // the iPhone app reads motion itself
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
  const drag = e => {
    const r = $('tap').getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - 0.5) * 2, y = (0.5 - (e.clientY - r.top) / r.height) * 2;
    const n = Math.hypot(x, y, 0.5);
    sendAim([x / n, y / n, 0.5 / n], performance.now());
  };
  $('tap').addEventListener('pointerdown', e => {
    if (full) return connect();
    if (samples) { tune(false); return say('Stopped', 'Watch the big screen'); }
    if (!touch) return;
    from = e;
    $('tap').setPointerCapture(e.pointerId);
    drag(e);
    if (swingOnPress) sendSwing({ p: 0.5 });
  });
  $('tap').addEventListener('pointermove', e => { if (touch && e.buttons) drag(e); });
  $('tap').addEventListener('pointerup', e => {
    if (touch && !swingOnPress && from?.pointerId === e.pointerId) sendSwing({ p: 0.5, v: swipe(e.clientX - from.clientX, e.clientY - from.clientY) });
    from = null;
  });
  $('tap').addEventListener('click', e => { if (e.detail === 0 && touch) sendSwing({ p: 0.5 }); }); // keyboard and switch control
  $('mode').addEventListener('click', () => setTouch(!touch));
  $('force').addEventListener('input', () => { try { localStorage.flick = $('force').value; } catch {} });
}
