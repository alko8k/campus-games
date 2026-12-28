import { lagEstimate } from './play/inputs.js';
import { demo } from './play/demo.js';
import { install } from './social/index.js';
import { podium, showdown } from './play/podium.js';
import { party } from './play/party.js';
import { hub } from './play/hub.js';
import { GAMES } from './games.js';
import { drawStage } from './draw.js';
import { outfit } from './play/wardrobe.js';
import { load, dress, prepare, quality, lobbyHands, themed, cheer } from './world.js';

const $ = id => document.getElementById(id);
const DEFAULT = ['Player 1', 'Player 2'];
const COUNTDOWN = 3;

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

  function graphics() {
    const low = $('quality').value === 'low';
    quality(low);
    try { localStorage.graphics = low ? 'low' : 'high'; } catch {}
  }
  try { $('quality').value = localStorage.graphics === 'low' ? 'low' : 'high'; } catch {}
  $('quality').onchange = graphics;
  graphics();

  let preview = null, previewId = 0;
  const reserved = new Map();
  const slots = [null, null, null, null]; // each: { conn, name, heard }
  const hands = [[0.3, 0.9, 0.3], [0.3, 0.9, 0.3]], targets = [...hands]; // where each player's phone points
  let kind = 'pong', game = null, countdown = 0, paused = false, clock = 0, last = performance.now();
  let audio, muted = true, callTimer, code, peer, shake = 0;

  // With no phones, the trackpad plays the left side. The computer fills whatever is empty.
  const isCpu = s => !slots[s] && !(s === 0 && !slots[1]);
  const nameOf = s => slots[s]?.name || (isCpu(s) ? 'Computer' : DEFAULT[s]);
  const send = (s, m) => slots[s]?.conn.open && slots[s].conn.send(m);
  const both = m => { send(0, m); send(1, m); };
  const table = {
    get difficulty() { return Number($('level').value); },
    hands, isCpu, nameOf, call, sound, touch: s => !!slots[s]?.touch,
    say: (s, big, sub = '', buzz = 0) => send(s, { t: 'say', big, sub, buzz }),
    aim: (s, d) => (targets[s] = d), // the computer's hand
    recenter: () => both({ t: 'cal' }),
    shake: () => { shake = 1; cheer(); },
  };

  const names = () => [nameOf(0), nameOf(1)];
  const snapshot = () => ({ kind, names: names(), cpu: [isCpu(0), isCpu(1)] });
  let outcome = null, ceremony = null;
  function reorder(order) {
    const people = order.map(i => slots[i]);
    slots.forEach((_,s) => {
      slots[s] = people[s] || null;
      if (s < 2) dress(s, outfit(slots[s]?.look, api.unlocks?.(nameOf(s))));
      send(s, {t:'you', side:s});
      refreshLook(s);
    });
    api.emit('roster', snapshot());
  }
  const api = hub({
    reorder,
    panel: $('options'), games: GAMES, names, table, slots, send, both, render,
    get kind() { return kind; },
    get busy() { return !!playing(); },
    select(id) {
      if (playing() || !Object.hasOwn(GAMES, id)) return;
      if (id !== kind) slots.forEach(p => { if (p) p.ready = false; });
      stopPreview();
      kind = id;
      for (const input of $('games').querySelectorAll('input')) input.checked = input.value === id;
      render();
    },
  });
  const series = party(api);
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
      if (m.t === 'ping') {
        conn.send({ t: 'pong', at: m.at });
        if (s >= 0) {
          slots[s].probe = performance.now();
          conn.send({ t: 'probe', at: slots[s].probe });
        }
      } else if (m.t === 'echo' && s >= 0 && slots[s].probe === m.at && Number.isFinite(m.at)) {
        const p = slots[s];
        p.lag = lagEstimate(p.lag, performance.now() - m.at);
        p.probe = null;
      }
      else if (m.t === 'join' && s < 0) join(conn, typeof m.seat === 'string' && m.seat.length <= 64 ? m.seat : '', String(m.name ?? '').trim().slice(0, 12));
      else if (m.t === 'pick' && s >= 0) series.pick(s, m.id);
      else if (m.t === 'look' && s >= 0) {
        slots[s].look = m.look;
        refreshLook(s);
      }
      else if (m.t === 'ready' && s >= 0 && !playing()) {
        slots[s].ready = !slots[s].ready;
        render();
      }
      else if (m.t === 'mode' && s >= 0) slots[s].touch = m.touch === true;
      else if (m.t === 'aim' && s >= 0 && s < 2 && isDirection(m.d)) targets[s] = m.d;
      else if (m.t === 'swing' && s >= 0 && s < 2 && Number.isFinite(m.p)) onSwing(s, Math.min(1, Math.max(0, m.p)), isDirection(m.v) ? m.v : null, (slots[s].lag ?? 0.03) + (slots[s].touch ? 0 : 0.05));
    });
    conn.on('close', () => leave(conn));
  }

  function join(conn, seat, name) {
    const prior = seat ? slots.findIndex(p => p?.seat === seat) : -1;
    const saved = reserved.get(seat);
    const s = prior >= 0 ? prior : saved !== undefined ? saved :
      slots.findIndex((p, i) => i < series.capacity && !p && ![...reserved.values()].includes(i));
    if (prior >= 0) {
      const old = slots[s].conn;
      slots[s] = null;
      old.close();
      if (playing() && s < 2) paused = true;
    }
    if (s < 0) return conn.send({ t: 'full' });
    reserved.delete(seat);
    slots[s] = { conn, seat, name: name || DEFAULT[s], heard: Date.now() };
    conn.send({ t: 'you', side: s });
    refreshLook(s);
    api.emit('roster', snapshot());
    if (s < 2 && paused && !reserved.size) begin(false);
    else if (playing() && !paused && s < 2) send(s, { t: 'game', press: !!GAMES[kind].PRESS, how: GAMES[kind].HOW });
    render();
  }

  function leave(conn) {
    const s = slots.findIndex(p => p?.conn === conn);
    if (s < 0) return;
    if (s < 2 && playing() && slots[s].seat) reserved.set(slots[s].seat, s);
    slots[s] = null;
    if (s < 2) dress(s, {});
    else if (s === 2 && slots[3]) {
      slots[2] = slots[3];
      slots[3] = null;
      send(2, { t:'you', side:2 });
    }
    if (playing() && s < 2) paused = true;
    api.emit('roster', snapshot());
    render();
  }

  setInterval(() => {
    for (const p of slots) if (p && Date.now() - p.heard > 6000) { p.conn.close(); leave(p.conn); }
  }, 1000);

  // ---- lobby, pause and results ----
  const playing = () => game && !game.result();

  function render() {
    const result = outcome, joined = slots.slice(0,2).filter(Boolean).length;
    $('panel').hidden = !!game && !paused && !result;
    $('join').hidden = !!preview || $('panel').hidden;
    $('arena').hidden = kind !== 'sword';
    $('level').hidden = joined === 2;
    $('tally').hidden = !playing() || paused;
    $('menu').hidden = !playing();
    slots.forEach((p, i) => {
      const li = $('slots').children[i];
      li.hidden = i >= series.capacity && !p;
      li.className = p ? '' : 'empty';
      li.textContent = p ? (i > 1 ? 'On deck · ' : '') + p.name + (p.ready ? ' ✓ Ready' : '') : 'Waiting for a phone';
    });
    $('options').hidden = $('games').hidden = paused;
    $('title').textContent = paused ? 'Paused' : result ? `${result.names[result.winner]} wins` : 'Pick a game';
    $('note').textContent = paused ? 'A phone dropped out. Reopen its original tab to reconnect, or continue without it.'
      : result ? result.text : 'Scan with your phone. It becomes your hand.';
    $('start').textContent = paused ? 'Continue without it' : joined === 2 ? 'Play' : 'Play the computer';
    $('hint').textContent = GAMES[kind].HOW + (joined ? '' : ' No phone? Move the pointer to aim and click to swing.');
    series.render({result, paused, names:names()});
    if (!playing()) slots.forEach((p,s) => send(s, { t: 'guide', choices:series.choices(s), how: GAMES[kind].HOW, ready: !!p?.ready }));
    api.emit('render', { ...snapshot(), result, paused });
  }

  const info = {
    pong: [75,2], sword:[60,3], hoops:[40,1], bowling:[65,1], boxing:[60,3],
    longboat:[50,2], geese:[45,2], wall:[35,3], coffee:[42,2], books:[40,1],
    swatter:[35,1], fishing:[45,2], pizza:[40,2], archery:[36,2], curling:[45,2],
    defense:[42,3], cleanup:[35,1], plane:[45,2],
  };
  for (const id in GAMES) {
    const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span');
    Object.assign(input, { type: 'radio', name: 'game', value: id, checked: id === kind });
    input.addEventListener('change', () => api.select(id));
    span.textContent = GAMES[id].TITLE;
    const meta = document.createElement('small'), [seconds, level] = info[id] || [60,2];
    meta.textContent = '~' + seconds + 's · ' + ['','Easy','Medium','Hard'][level];
    span.append(meta);
    label.append(input, span);
    $('games').append(label);
  }

  function stopPreview() {
    previewId++;
    preview = null;
    $('preview').textContent = 'Preview';
  }
  $('preview').onclick = async () => {
    if (preview) return stopPreview();
    const token = ++previewId;
    $('preview').textContent = 'Loading…';
    try {
      await prepare(kind);
      if (token !== previewId || playing()) return;
      preview = themed(kind, $('arena').value, () => demo(GAMES[kind], table.difficulty));
      $('preview').textContent = 'End preview';
      $('join').hidden = true;
    } catch {
      stopPreview();
      $('note').textContent = 'Preview unavailable. Try another game.';
    }
  };
  $('preview').addEventListener('click', () => { if (!preview) render(); });
  $('arena').onchange = () => {
    if (preview) { stopPreview(); $('preview').click(); }
  };
  $('random').onclick = () => {
    const choices = Object.keys(GAMES).filter(id => id !== kind);
    api.select(choices[Math.floor(Math.random() * choices.length)]);
  };

  // Runs the countdown. A resumed game keeps its score.
  function begin(fresh) {
    stopPreview();
    if (fresh) {
      ceremony = outcome = null;
      series.before();
      game = null;
      if (!series.practice) api.emit('start', snapshot());
    }
    game ??= series.sudden ? showdown(table) : themed(kind, $('arena').value, () => GAMES[kind].create(table));
    $('tally').textContent = series.tally;
    reserved.clear();
    paused = false;
    slots.forEach(p => { if (p) p.ready = false; });
    countdown = COUNTDOWN;
    both({ t: 'game', press: series.sudden || !!GAMES[kind].PRESS, how: series.sudden ? 'Wait for green, then flick.' : GAMES[kind].HOW });
    both({ t: 'say', big: 'Get ready', sub: 'Point the top of your phone at the screen' });
    render();
  }

  let loading = false;
  $('start').addEventListener('click', async () => {
    if (loading) return;
    if (series.champion) { $('format').onchange(); return; }
    const id = kind;
    loading = true;
    $('start').disabled = true;
    $('start').textContent = 'Loading…';
    try {
      await prepare(id);
      if (id === kind && (!playing() || paused)) begin(!paused);
    } catch (error) {
      console.error(error);
      $('note').textContent = 'Could not load this game. Pick another or try again.';
      $('start').textContent = 'Retry';
    } finally {
      loading = false;
      $('start').disabled = false;
      if (!playing()) series.render({result:outcome, paused, names:names()});
      $('start').blur();
    }
  });

  $('menu').addEventListener('click', () => {
    api.emit('quit', snapshot());
    game = ceremony = outcome = null;
    countdown = 0;
    reserved.clear();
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
  function finish() {
    const result = game.result();
    if (!result) return;
    call('');
    if (series.practice) {
      game = null;
      begin(true);
      return;
    }
    outcome = { ...snapshot(), ...result };
    if (series.sudden) outcome.kind = 'showdown';
    api.emit('result', outcome);
    const dance = outfit(slots[result.winner]?.look).dance;
    ceremony = podium(outcome, dance, still.matches, series.champion ? series.champion + ' · Champion' : '');
    render();
    $('start').focus();
  }

  function onSwing(s, power, travel, lag) {
    if (playing() && !paused && !countdown) {
      game.swing(s, power, travel, clock, lag);
      finish();
    }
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
    if (!paused && !countdown) clock += dt;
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
        finish();
      }
    }
    shake = Math.max(0, shake - dt * 5);
    if (!game) lobbyHands(hands, slots);
    drawStage($('court'), clock, still.matches ? 0 : shake, preview || ceremony || game);
    requestAnimationFrame(frame);
  }

  function refreshLook(s) {
    const unlocked = api.unlocks?.(nameOf(s)) || [];
    send(s, { t: 'unlocks', unlocked });
    if (s < 2) dress(s, outfit(slots[s]?.look, unlocked));
  }
  window.addEventListener('campus-unlocks', () => slots.forEach((_, s) => refreshLook(s)));
  install(api);
  render();
  host();
  requestAnimationFrame(frame);
}
