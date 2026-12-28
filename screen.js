import { GAMES } from './games.js';
import { drawStage } from './draw.js';
import { load } from './world.js';
import { startSocial } from './social.js';
import { makeSync, delayFor, seeded, TICK } from './sync.js';

const $ = id => document.getElementById(id);
const DEFAULT = ['Player 1', 'Player 2'];
const COUNTDOWN = 3, PATIENCE = 10; // seconds; a rival who goes quiet for longer than PATIENCE loses
const PHONE_LAG = 0.08; // how late a flick arrives from the phone, as in the games' own LAG
const MODES = { online: 'Random player', friend: 'Friend online', split: 'Split screen', solo: 'Computer' };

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

  const slots = [null, null]; // this screen's phones: { conn, name, heard }. The second one is only for split screen.
  const hands = [[0.3, 0.9, 0.3], [0.3, 0.9, 0.3]], targets = [...hands]; // where each player's phone points
  let kind = 'pong', mode = 'online', game = null, countdown = 0, paused = false, clock = 0, last = performance.now();
  let audio, muted = true, callTimer, code, peer, shake = 0;
  let me = 0; // the side this screen's player is on
  let rival = null; // the other screen: { conn, name, ready, heard, host: is this screen the host, trips: round trips in ms }
  let match = null; // a game against a rival, which stays until the next one starts: { sync, delay, names, points: yours before it, spare, quiet, forfeit }
  let ready = false, dialing = null, finder = null, finding = 0, swings = [], mine = hands[0];

  const phone = s => (rival || match ? (s === me ? slots[0] : null) : slots[s]);
  // With no phones, the trackpad plays this screen's side. The computer fills whatever is empty.
  const isCpu = s => !match && !slots[s] && !(s === 0 && !slots[1]);
  const nameOf = s => match?.names[s] || slots[s]?.name || (isCpu(s) ? 'Computer' : DEFAULT[s]);
  const myName = () => social.name || slots[0]?.name || 'Player';
  const send = (s, m) => phone(s)?.conn.open && phone(s).conn.send(m);
  const both = m => { send(0, m); send(1, m); };
  const table = {
    views: [0], delay: 0, random: Math.random, hands, isCpu, nameOf, call, sound,
    say: (s, big, sub = '', buzz = 0) => send(s, { t: 'say', big, sub, buzz }),
    aim: (s, d) => (targets[s] = d), // the computer's hand
    recenter: () => both({ t: 'cal' }),
    shake: () => (shake = 1),
  };

  const social = startSocial({
    invite() {
      if (playing() || rival) return null;
      stopFinding();
      mode = 'friend';
      render();
      return { game: kind, room: code };
    },
    accept(room, game) {
      if (rival || playing()) return;
      stopFinding();
      kind = game;
      challenge(room);
    },
    changed() { tell({ t: 'name', name: myName() }); render(); },
  });

  // ---- phones ----
  function host() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    code = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => letters[n % 32]).join('');
    peer?.destroy();
    peer = new Peer('campus-games-' + code);
    peer.on('open', () => {
      showJoin();
      const invite = /^#VS-([A-Z2-9]{5})$/.exec(location.hash.toUpperCase());
      if (!invite) return;
      history.replaceState(null, '', location.pathname);
      challenge(invite[1]);
    });
    peer.on('connection', welcome);
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.disconnected && peer.reconnect(), 2000));
    peer.on('error', e => {
      if (e.type === 'unavailable-id') host();
      else if (e.type === 'peer-unavailable') dialing?.fail();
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

  // Anyone who connects is a phone or a rival's screen, depending on what they say first.
  function welcome(conn) {
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (conn === rival?.conn) return hear(m);
      const i = slots.findIndex(p => p?.conn === conn), s = rival || match ? me : i;
      if (i >= 0) slots[i].heard = Date.now();
      if (m.t === 'ping') conn.send({ t: 'pong' });
      else if (m.t === 'join' && i < 0) join(conn, tidy(m.name));
      else if (m.t === 'rival' && i < 0) meet(conn, m, true);
      else if (m.t === 'aim' && i >= 0 && isDirection(m.d)) targets[s] = m.d;
      else if (m.t === 'swing' && i >= 0 && Number.isFinite(m.p)) onSwing(s, Math.min(1, Math.max(0, m.p)), isDirection(m.v) ? m.v : null);
    });
    conn.on('close', () => { leave(conn); if (conn === rival?.conn) part(true); });
  }

  const tidy = name => String(name ?? '').trim().slice(0, 12);

  function join(conn, name) {
    const i = slots.indexOf(null);
    if (i === 1 && !rival && !finding && !playing()) mode = 'split';
    if (i < 0 || (i === 1 && mode !== 'split')) return conn.send({ t: 'full' });
    slots[i] = { conn, name: name || DEFAULT[i], heard: Date.now() };
    conn.send({ t: 'you', side: rival ? me : i });
    if (rival) tell({ t: 'name', name: myName() });
    if (playing() && match) both({ t: 'game', press: !!GAMES[kind].PRESS });
    else if (playing()) begin(false);
    render();
  }

  function leave(conn) {
    const i = slots.findIndex(p => p?.conn === conn);
    if (i < 0) return;
    slots[i] = null;
    if (playing() && match) call('Phone lost');
    else if (playing()) paused = true;
    render();
  }

  setInterval(() => {
    for (const p of slots) if (p && Date.now() - p.heard > 6000) { p.conn.close(); leave(p.conn); }
    tell({ t: 'ping' });
    if (rival && Date.now() - rival.heard > PATIENCE * 1000) part(true);
  }, 1000);

  // ---- a rival on another screen ----
  const tell = m => rival?.conn.open && rival.conn.send(m);

  function dial(id, fail) {
    const conn = peer.connect(id, { reliable: true, serialization: 'json' });
    const call = dialing = { fail() { if (dialing !== call) return; dialing = null; clearTimeout(timer); conn.close(); fail(); } };
    const timer = setTimeout(call.fail, 8000);
    conn.on('open', () => conn.send({ t: 'rival', name: myName(), code: social.code }));
    conn.on('data', m => {
      if (conn === rival?.conn) return hear(m);
      if (dialing !== call) return;
      if (m?.t === 'busy') call.fail();
      else if (m?.t === 'hello' && Object.hasOwn(GAMES, m.kind)) {
        dialing = null;
        clearTimeout(timer);
        kind = m.kind;
        meet(conn, m, false);
      }
    });
    conn.on('close', () => { if (conn === rival?.conn) part(true); else call.fail(); });
    render();
  }

  function challenge(room) {
    mode = 'friend';
    dial('campus-games-' + room, () => { $('note').textContent = "Couldn't reach them. Ask for a new link."; $('note').role = 'alert'; });
  }

  // One waiting player holds each game's id on the phone-connection server, and the next one to look connects to them.
  // shortcut: one waiting player per game, move the queue to a real server when many people look at once
  function find() {
    const turn = ++finding, id = 'campus-games-find-' + kind, again = () => finding === turn && setTimeout(() => finding === turn && find(), 1500);
    finder?.destroy();
    const spot = finder = new Peer(id);
    spot.on('connection', welcome);
    spot.on('error', e => {
      spot.destroy();
      if (finding !== turn) return;
      if (e.type === 'unavailable-id') dial(id, again);
      else again();
    });
    render();
  }

  function stopFinding() {
    finding = 0;
    dialing = null;
    finder?.destroy();
    finder = null;
  }

  function meet(conn, { name, code: friendCode }, host) {
    if (rival || playing()) return conn.send({ t: 'busy' });
    rival = { conn, name: tidy(name) || 'Player', code: /^[A-Z2-9]{6}$/.test(friendCode) ? friendCode : null, ready: false, heard: Date.now(), host, trips: [] };
    me = host ? 0 : 1;
    ready = !!finding; // looking for a random player already means you want to play
    if (host) {
      tell({ t: 'hello', name: myName(), code: social.code, kind });
      for (let i = 0; i < 6; i++) setTimeout(() => tell({ t: 'echo', at: performance.now() }), i * 120);
    }
    if (ready) tell({ t: 'ready' });
    finding = 0;
    if (conn.provider !== finder) finder?.destroy();
    else finder.disconnect(); // frees the waiting spot but keeps this connection
    if (!ready) mode = 'friend';
    game = match = null;
    send(me, { t: 'you', side: me });
    render();
  }

  // The rival is gone. If a match was on, they lose it.
  function part(theyLeft) {
    if (!rival) return;
    const { conn, name } = rival;
    if (playing() && match) { match.forfeit = theyLeft ? { winner: me, text: `${name} left` } : { winner: 1 - me, text: 'You left' }; }
    rival = null;
    ready = false;
    setTimeout(() => conn.close(), 300); // lets the last message out first
    finder?.destroy();
    finder = null;
    render();
  }

  function hear(m) {
    if (!m || typeof m !== 'object') return;
    rival.heard = Date.now();
    if (m.t === 'i') match?.sync.receive(m.n, cleanInput(m));
    else if (m.t === 'name') rival.name = tidy(m.name) || 'Player';
    else if (m.t === 'kind' && !rival.host && !playing() && Object.hasOwn(GAMES, m.kind)) kind = m.kind;
    else if (m.t === 'echo') { if (rival.host) rival.trips.push(performance.now() - m.at); else tell(m); }
    else if (m.t === 'ready') { rival.ready = true; if (rival.host) setTimeout(tryStart, 900); }
    else if (m.t === 'match' && !rival.host && !playing() && Object.hasOwn(GAMES, m.kind) && Number.isInteger(m.seed) && m.delay >= 4 && m.delay <= 18) startMatch(m);
    else if (m.t === 'late' && playing()) { match.forfeit = { winner: 1 - me, text: 'You were away too long' }; part(false); }
    else if (m.t === 'bye') part(true);
    if (m.t !== 'i' && m.t !== 'ping' && m.t !== 'echo') render();
  }

  // A rival's input, made safe to feed to a game.
  function cleanInput(m) {
    const w = Array.isArray(m.w) && Number.isFinite(m.w[0]) ? [Math.min(1, Math.max(0, m.w[0])), isDirection(m.w[1]) ? m.w[1] : null, m.w[2] ? 1 : 0] : null;
    return { d: isDirection(m.d) ? m.d : [0, 1, 0], w };
  }

  function tryStart() {
    if (!rival?.host || !rival.ready || !ready || playing()) return;
    const m = { t: 'match', kind, id: crypto.randomUUID(), seed: crypto.getRandomValues(new Uint32Array(1))[0], delay: delayFor(rival.trips.sort((a, b) => a - b)[rival.trips.length >> 1] ?? 100) };
    tell(m);
    startMatch(m);
  }

  function startMatch({ kind: k, id, seed, delay }) {
    kind = k;
    ready = rival.ready = false;
    swings = [];
    const names = [];
    names[me] = social.name || slots[0]?.name || 'You';
    names[1 - me] = rival.name;
    match = { id, delay, names, points: social.points, spare: 0, quiet: 0, forfeit: null, random: seeded(seed), sync: makeSync(delay, (n, input) => tell({ t: 'i', n, ...input })) };
    social.started(id, rival.code, kind);
    begin(true);
  }

  // ---- lobby, pause and results ----
  const outcome = () => match?.forfeit ?? game?.result();
  const playing = () => game && !outcome();

  function render() {
    const result = outcome(), split = mode === 'split', waiting = finding || dialing, won = result?.winner;
    if (result && match && !match.told) { match.told = true; social.finished(match.id, won === me); }
    $('panel').hidden = !!game && !paused && !result;
    $('screen').dataset.state = $('panel').hidden ? 'play' : paused ? 'paused' : result ? (split || won === me ? 'win' : 'loss') : rival ? 'versus' : waiting ? 'finding' : 'lobby';
    $('screen').dataset.side = result && split ? won : rival || match ? me : 0; // whose colour the page takes
    $('join').hidden = !!slots[0] && (!split || !!slots[1]);
    const change = result && match?.points !== undefined && social.points !== undefined ? social.points - match.points : 0;
    $('points').hidden = !change;
    $('points').textContent = `${change > 0 ? '+' : '\u2212'}${Math.abs(change)} points`;
    $('menu').hidden = !playing() && !rival;
    $('menu').textContent = playing() ? (match ? 'Give up' : 'Quit game') : 'Leave';
    slots.forEach((p, i) => {
      const li = $('slots').children[i], name = document.createElement('strong'), state = document.createElement('span');
      const them = rival && i, set = them ? rival.ready : rival && ready;
      li.dataset.side = rival ? (i ? 1 - me : me) : i;
      li.className = them ? 'them' : p ? '' : 'empty';
      name.textContent = them ? rival.name : rival ? myName() : p ? p.name : 'Waiting for a phone';
      state.textContent = set ? 'Ready' : them ? 'Not ready yet' : p ? 'Phone connected' : rival ? 'No phone yet' : '';
      li.classList.toggle('ready', !!set);
      li.replaceChildren(name, state);
    });
    $('slots').children[1].hidden = !split && !rival;
    $('games').disabled = waiting || (rival && !rival.host);
    $('modes').hidden = paused || !!rival;
    $('modes').disabled = !!waiting;
    $('games').hidden = paused;
    $('games').querySelector(`[value=${kind}]`).checked = true;
    $('modes').querySelector(`[value=${mode}]`).checked = true;
    $('title').textContent = paused ? 'Paused' : result ? (split ? `${nameOf(won)} wins` : won === me ? 'You win' : `${nameOf(won)} wins`)
      : rival ? `You and ${rival.name}` : finding ? 'Looking for a player' : dialing ? 'Connecting' : 'Pick a game';
    $('note').removeAttribute('role');
    $('note').textContent = paused ? 'A phone dropped out. Scan again to pick up where you left off.'
      : result ? result.text
      : rival ? (rival.host ? 'Pick a game. It starts when you are both ready.' : `${rival.name} picks the game. It starts when you are both ready.`)
      : finding ? 'The match starts as soon as someone else looks for this game too. Keep this page open.'
      : mode === 'friend' ? 'Send your friend this link. They open it on their own laptop.'
      : split ? 'Two players, one laptop. Each of you scans with your own phone.'
      : slots[0] ? 'Choose a game and who to play.' : 'Scan with your phone. It becomes your hand.';
    $('invite').hidden = mode !== 'friend' || !!rival || !code;
    $('invite').value = `${location.origin}${location.pathname}#VS-${code}`;
    $('start').disabled = !!dialing && !finding || ready && !!rival;
    $('start').textContent = paused ? 'Continue without it' : rival ? (ready ? `Waiting for ${rival.name}` : result ? 'Rematch' : 'Ready')
      : waiting ? 'Stop looking' : mode === 'online' ? 'Find a player' : mode === 'friend' ? 'Copy link' : result ? 'Play again' : 'Play';
    $('hint').textContent = GAMES[kind].HOW + (slots[0] ? '' : ' No phone? Move the pointer to aim and click to swing.');
  }

  function choices(box, titles, picked, pick) {
    for (const id in titles) {
      const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span');
      Object.assign(input, { type: 'radio', name: box, value: id, checked: id === picked });
      input.addEventListener('change', () => { pick(id); render(); });
      span.textContent = titles[id];
      if (box === 'games') span.prepend(Object.assign(new Image(480, 270), { src: `art/${id}.webp`, alt: '' }));
      label.append(input, span);
      $(box).append(label);
      if (box === 'games') input.addEventListener('focus', () => span.scrollIntoView({ block: 'nearest', inline: 'center' }));
    }
  }
  choices('games', Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.TITLE])), kind, id => { kind = id; tell({ t: 'kind', kind }); });
  choices('modes', MODES, mode, id => {
    mode = id;
    game = match = null;
    if (mode !== 'split' && slots[1]) { slots[1].conn.send({ t: 'full' }); leave(slots[1].conn); }
  });

  // Runs the countdown. A resumed game keeps its score.
  function begin(fresh) {
    if (fresh) { game = null; clock = 0; }
    if (!match) me = 0;
    table.views = mode === 'split' ? [0, 1] : [me];
    table.delay = match ? match.delay * TICK : 0;
    table.random = match?.random ?? Math.random;
    game ??= GAMES[kind].create(table);
    paused = false;
    countdown = COUNTDOWN;
    both({ t: 'game', press: !!GAMES[kind].PRESS });
    both({ t: 'say', big: 'Get ready', sub: 'Point the top of your phone at the screen' });
    render();
  }

  $('start').addEventListener('click', async () => {
    $('start').blur();
    if (rival) { ready = true; tell({ t: 'ready' }); tryStart(); }
    else if (finding) stopFinding();
    else if (mode === 'online') { match = game = null; find(); }
    else if (mode === 'friend') {
      try { await navigator.clipboard.writeText($('invite').value); $('start').textContent = 'Copied'; }
      catch { $('invite').select(); }
      return;
    } else { match = null; begin(!paused); }
    if ($('panel').hidden === false) render();
  });

  $('menu').addEventListener('click', () => {
    if (rival) { tell({ t: 'bye' }); part(false); }
    game = match = null;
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
  const solo = () => !slots[0] && !isCpu(me);
  $('court').addEventListener('pointermove', e => {
    if (!solo()) return;
    const x = (e.clientX / innerWidth - 0.5) * 3, y = (0.6 - e.clientY / innerHeight) * 3, n = Math.hypot(x, y, 0.5);
    targets[me] = [x / n, y / n, 0.5 / n];
  });
  $('court').addEventListener('pointerdown', () => solo() && onSwing(me, 0.5, null, 0));
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.repeat || !$('panel').hidden || !solo() || e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    onSwing(me, 0.5, null, 0);
  });

  // ---- play ----
  function onSwing(s, power, travel, lag) {
    if (!playing() || paused || countdown) return;
    if (match) swings.push([power, travel, lag === undefined ? 1 : 0]);
    else game.swing(s, power, travel, clock, lag);
  }

  function call(text, stay = 1300) {
    $('call').textContent = text;
    $('call').classList.toggle('count', text.length === 1);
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
    const follow = 1 - Math.exp(-dt * 28), toward = (from, to, k) => from.map((n, i) => n + (to[i] - n) * k);
    if (match && playing()) online(dt, toward);
    else {
      if (!paused) clock += dt;
      for (const s of [0, 1]) hands[s] = toward(hands[s], targets[s], follow);
      if (playing() && !paused) advance(dt);
    }
    // Online, your own hand is drawn where it is now, not where the match, a few steps behind, thinks it is.
    mine = toward(mine, targets[me], follow);
    const synced = hands[me];
    if (match) hands[me] = mine;
    shake = Math.max(0, shake - dt * 5);
    drawStage($('court'), clock, still.matches ? 0 : shake, game);
    hands[me] = synced;
    requestAnimationFrame(frame);
  }

  function advance(dt) {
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

  // Runs as many fixed steps as time and the rival's inputs allow.
  function online(dt, toward) {
    match.spare += dt;
    for (; match.spare >= TICK && playing(); match.spare -= TICK) {
      const inputs = match.sync.next(() => ({ d: targets[me], w: swings.shift() ?? null }));
      if (!inputs) {
        match.spare = Math.min(match.spare, TICK);
        match.quiet += dt;
        if (match.quiet > 1) call(`Waiting for ${rival?.name ?? 'them'}`);
        if (match.quiet > PATIENCE) { tell({ t: 'late' }); part(true); }
        return;
      }
      match.quiet = 0;
      if (me) inputs.reverse();
      clock += TICK;
      inputs.forEach((input, s) => {
        if (!input) return;
        hands[s] = toward(hands[s], input.d, 0.373); // the same smoothing as above, at one fixed step
        if (input.w && !countdown) game.swing(s, input.w[0], input.w[1], clock, table.delay + input.w[2] * PHONE_LAG);
      });
      advance(TICK);
    }
  }

  render();
  host();
  requestAnimationFrame(frame);
}
