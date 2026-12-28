import { GAMES } from './games.js';
import { drawStage } from './draw.js';
import { load } from './world.js';

const $ = id => document.getElementById(id);
const DEFAULT = ['Player 1', 'Player 2'];
const COUNTDOWN = 3;
const MODES = { solo: 'Against the computer', split: 'Split screen' };

export async function start() {
  try {
    await load($('world'));
  } catch (e) {
    console.error(e);
    $('title').textContent = "Can't load the game";
    $('note').textContent = 'Check your internet and reload. If it keeps happening, turn on hardware acceleration in your browser.';
    $('start').hidden = true;
    return;
  }

  const slots = [null, null]; // each: { conn, name, heard }
  const hands = [[0.3, 0.9, 0.3], [0.3, 0.9, 0.3]], targets = [...hands]; // where each player's phone points
  let kind = 'pong', mode = 'solo', game = null, countdown = 0, paused = false, clock = 0, last = performance.now();
  let audio, muted = true, callTimer, code, peer, shake = 0;

  // With no phones, the trackpad plays side 0. The computer fills whatever is empty.
  const isCpu = s => !slots[s] && !(s === 0 && !slots[1]);
  const nameOf = s => slots[s]?.name || (isCpu(s) ? 'Computer' : DEFAULT[s]);
  const send = (s, m) => slots[s]?.conn.open && slots[s].conn.send(m);
  const both = m => { send(0, m); send(1, m); };
  const table = {
    views: [0], hands, isCpu, nameOf, call, sound,
    say: (s, big, sub = '', buzz = 0) => send(s, { t: 'say', big, sub, buzz }),
    aim: (s, d) => (targets[s] = d), // the computer's hand
    recenter: () => both({ t: 'cal' }),
    shake: () => (shake = 1),
  };

  // ---- phones ----
  function host() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    code = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => letters[n % 32]).join('');
    peer?.destroy();
    peer = new Peer('campus-games-' + code);
    peer.on('open', showJoin);
    peer.on('connection', welcome);
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.disconnected && peer.reconnect(), 2000));
    peer.on('error', e => {
      if (e.type === 'unavailable-id') host();
      else if (peer.destroyed || !peer.open) $('link').textContent = "Can't set up phone controllers. Check your internet, then reload.";
    });
  }

  function showJoin() {
    const url = `${location.origin}${location.pathname}#${code}`;
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    $('qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 0, title: 'Join code', alt: url });
    $('link').textContent = location.protocol === 'https:' ? url : 'Phones need this page to be on an https address before they can use motion.';
  }

  const isDirection = d => Array.isArray(d) && d.length === 3 && d.every(n => Number.isFinite(n) && Math.abs(n) <= 1.01);

  function welcome(conn) {
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      const s = slots.findIndex(p => p?.conn === conn);
      if (s >= 0) slots[s].heard = Date.now();
      if (m.t === 'ping') conn.send({ t: 'pong' });
      else if (m.t === 'join' && s < 0) join(conn, String(m.name ?? '').trim().slice(0, 12));
      else if (m.t === 'aim' && s >= 0 && isDirection(m.d)) targets[s] = m.d;
      else if (m.t === 'swing' && s >= 0 && Number.isFinite(m.p)) onSwing(s, Math.min(1, Math.max(0, m.p)), isDirection(m.v) ? m.v : null);
    });
    conn.on('close', () => leave(conn));
  }

  function join(conn, name) {
    const s = slots.indexOf(null);
    if (s < 0 || (s === 1 && mode === 'solo' && playing())) return conn.send({ t: 'full' });
    if (s === 1) mode = 'split';
    slots[s] = { conn, name: name || DEFAULT[s], heard: Date.now() };
    conn.send({ t: 'you', side: s });
    if (playing()) begin(false);
    render();
  }

  function leave(conn) {
    const s = slots.findIndex(p => p?.conn === conn);
    if (s < 0) return;
    slots[s] = null;
    if (playing()) paused = true;
    render();
  }

  setInterval(() => {
    for (const p of slots) if (p && Date.now() - p.heard > 6000) { p.conn.close(); leave(p.conn); }
  }, 1000);

  // ---- lobby, pause and results ----
  const playing = () => game && !game.result();

  function render() {
    const result = game?.result(), joined = slots.filter(Boolean).length;
    $('panel').hidden = !!game && !paused && !result;
    $('menu').hidden = !playing();
    slots.forEach((p, i) => {
      const li = $('slots').children[i];
      li.className = p ? '' : 'empty';
      li.textContent = p ? p.name : 'Waiting for a phone';
    });
    $('slots').children[1].hidden = mode === 'solo';
    $('games').hidden = $('modes').hidden = paused;
    $('modes').querySelector(`[value=${mode}]`).checked = true;
    $('title').textContent = paused ? 'Paused' : result ? `${nameOf(result.winner)} wins` : 'Pick a game';
    $('note').textContent = paused ? 'A phone dropped out. Scan again to pick up where you left off.'
      : result ? result.text : 'Scan with your phone. It becomes your hand.';
    $('start').textContent = paused ? 'Continue without it' : 'Play';
    $('hint').textContent = GAMES[kind].HOW + (joined ? '' : ' No phone? Move the pointer to aim and click to swing.');
  }

  function choices(box, titles, picked, pick) {
    for (const id in titles) {
      const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span');
      Object.assign(input, { type: 'radio', name: box, value: id, checked: id === picked });
      input.addEventListener('change', () => { pick(id); render(); });
      span.textContent = titles[id];
      label.append(input, span);
      $(box).append(label);
    }
  }
  choices('games', Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.TITLE])), kind, id => (kind = id));
  choices('modes', MODES, mode, id => {
    mode = id;
    if (mode === 'solo' && slots[1]) { slots[1].conn.send({ t: 'full' }); leave(slots[1].conn); }
  });

  // Runs the countdown. A resumed game keeps its score.
  function begin(fresh) {
    if (fresh) game = null;
    table.views = mode === 'split' ? [0, 1] : [0];
    game ??= GAMES[kind].create(table);
    paused = false;
    countdown = COUNTDOWN;
    both({ t: 'game', press: !!GAMES[kind].PRESS });
    both({ t: 'say', big: 'Get ready', sub: 'Point the top of your phone at the screen' });
    render();
  }

  $('start').addEventListener('click', () => { begin(!paused); $('start').blur(); });

  $('menu').addEventListener('click', () => {
    game = null;
    paused = false;
    call('');
    both({ t: 'say', big: "You're in", sub: 'Pick a game on the big screen' });
    render();
  });

  $('sound').addEventListener('click', () => {
    muted = !muted;
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    $('sound').textContent = muted ? 'Sound off' : 'Sound on';
    $('sound').setAttribute('aria-pressed', String(!muted));
  });

  // ---- pointer or space bar, when nobody has a phone ----
  const solo = () => !slots[0] && !isCpu(0);
  $('court').addEventListener('pointermove', e => {
    if (!solo()) return;
    const x = (e.clientX / innerWidth - 0.5) * 3, y = (0.6 - e.clientY / innerHeight) * 3, n = Math.hypot(x, y, 0.5);
    targets[0] = [x / n, y / n, 0.5 / n];
  });
  $('court').addEventListener('pointerdown', () => solo() && onSwing(0, 0.5, null, 0));
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.repeat || !$('panel').hidden || !solo() || e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    onSwing(0, 0.5, null, 0);
  });

  // ---- play ----
  function onSwing(s, power, travel, lag) {
    if (playing() && !paused && !countdown) game.swing(s, power, travel, clock, lag);
  }

  function call(text, stay = 1300) {
    $('call').textContent = text;
    clearTimeout(callTimer);
    callTimer = setTimeout(() => ($('call').textContent = ''), stay);
  }

  function sound(freq, volume = 0.3, length = 0.08) {
    if (muted) return;
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + length);
    v.gain.setValueAtTime(volume, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + length);
    o.connect(v).connect(audio.destination);
    o.start(t);
    o.stop(t + length);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function frame(t) {
    const dt = Math.min(0.1, (t - last) / 1000); // a hidden tab pauses the match instead of skipping ahead
    last = t;
    if (!paused) clock += dt;
    const follow = 1 - Math.exp(-dt * 28);
    for (const s of [0, 1]) hands[s] = hands[s].map((n, i) => n + (targets[s][i] - n) * follow);
    if (playing() && !paused) {
      if (countdown) {
        const before = Math.ceil(countdown);
        countdown = Math.max(0, countdown - dt);
        if (countdown && (Math.ceil(countdown) !== before || before === COUNTDOWN)) call(String(Math.ceil(countdown)));
        if (!countdown) { table.recenter(); call(''); game.begin(clock); }
      } else {
        game.update(clock);
        if (game.result()) { call(''); render(); $('start').focus(); }
      }
    }
    shake = Math.max(0, shake - dt * 5);
    drawStage($('court'), clock, still.matches ? 0 : shake, game);
    requestAnimationFrame(frame);
  }

  render();
  host();
  requestAnimationFrame(frame);
}
