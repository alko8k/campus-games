// Your player, friends, game invites and the leaderboard. The database behind it is supabase/schema.sql.
import { API, KEY } from './config.js';
import { GAMES } from './games.js';

const $ = id => document.getElementById(id);

// invite() returns { game, room } for a friend to join, accept(room) joins one, and changed() runs when your name or points do.
export function startSocial({ invite, accept, changed }) {
  let secret = null, me = null, dismissed = new Set(), offline = false;
  try { secret = localStorage.player; } catch {}

  async function ask(name, args = {}, key = secret) {
    const answer = await fetch(API + name, {
      method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ key, ...args }), signal: AbortSignal.timeout(10000),
    });
    const body = answer.status === 204 ? null : await answer.json();
    if (!answer.ok) throw Object.assign(new Error(body?.code === 'P0001' ? body.message : "Can't reach the server. Try again."), { ours: body?.code === 'P0001' });
    return body;
  }

  const tell = (text, bad) => { $('social-note').textContent = text; $('social-note').classList.toggle('bad', !!bad); };
  const act = (work, done) => async e => {
    e?.preventDefault();
    try { const got = await work(); if (done) tell(done(got)); await pulse(); } catch (error) { tell(error.ours ? error.message : "Can't reach the server. Try again.", true); }
  };

  async function pulse() {
    if (!secret) return;
    const before = me;
    try { me = await ask('pulse'); offline = false; } catch (e) {
      offline = !e.ours;
      if (e.ours) me = null; // the server doesn't know this player, so offer to make one
    }
    render();
    if (me?.name !== before?.name || me?.points !== before?.points) changed();
  }

  function row(person, ...buttons) {
    const li = document.createElement('li'), name = document.createElement('strong'), detail = document.createElement('span');
    name.textContent = person.name;
    detail.textContent = person.detail ?? '';
    li.append(name, detail, ...buttons);
    li.classList.toggle('on', !!person.online);
    li.dataset.person = JSON.stringify(person);
    return li;
  }

  function button(label, person, run, quiet) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = quiet ? 'quiet' : '';
    b.setAttribute('aria-label', `${label} ${person.name}`);
    b.addEventListener('click', run);
    return b;
  }

  function list(id, rows, empty) {
    // Rebuilding would drop keyboard focus, so only do it when something changed.
    const next = document.createDocumentFragment();
    next.append(...rows);
    const key = JSON.stringify([...next.children].map(li => li.dataset.person));
    if ($(id).dataset.key === key) return;
    $(id).dataset.key = key;
    $(id).replaceChildren(next);
    if (!rows.length && empty) $(id).append(Object.assign(document.createElement('li'), { className: 'none', textContent: empty }));
  }

  function render() {
    $('me').textContent = me ? `${me.name}, ${me.points} points` : 'Create your player';
    $('sign-up').hidden = !!me;
    $('mine').hidden = !me;
    if (!me) { $('invites').replaceChildren(); delete $('invites').dataset.key; return; }
    $('my-code').textContent = me.code;
    $('my-score').textContent = `${me.points} points${me.rank ? `, rank ${me.rank}` : ''}, ${me.wins} won, ${me.losses} lost`;
    list('asks', me.asks.map(p => row({ ...p, detail: 'wants to be friends' },
      button('Accept', p, act(() => ask('add_friend', { friend_code: p.code }), name => `You and ${name} are friends`)),
      button('Decline', p, act(() => ask('remove_friend', { friend_code: p.code })), true))));
    list('friends', me.friends.map(p => row({ ...p, detail: `${p.online ? 'Online' : 'Offline'}, ${p.points} points` },
      ...(p.online ? [button('Invite', p, act(async () => { const game = invite(); if (!game) throw Object.assign(new Error('Finish your match first'), { ours: true }); await ask('invite', { friend_code: p.code, ...game }); }, () => `Invited ${p.name}. The match opens when they accept.`))] : []),
      button('Remove', p, act(() => ask('remove_friend', { friend_code: p.code })), true))), 'No friends yet. Share your code, or type theirs above.');
    const open = me.invites.filter(p => Object.hasOwn(GAMES, p.game) && !dismissed.has(p.code + p.room));
    list('invites', open.map(p => {
      const answer = yes => act(async () => { dismissed.add(p.code + p.room); render(); if (yes) { $('people').close(); accept(p.room, p.game); } await ask('answer_invite', { friend_code: p.code }); });
      return row({ ...p, detail: `wants to play ${GAMES[p.game].TITLE.toLowerCase()}` }, button('Play', p, answer(true)), button('Not now', p, answer(false), true));
    }));
  }

  $('sign-up').addEventListener('submit', act(async () => {
    const fresh = secret || Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2, '0')).join('');
    await ask('join_game', { player_name: $('player-name').value }, fresh);
    secret = fresh;
    try { localStorage.player = secret; } catch {}
  }, () => 'You are in. Share your code with friends.'));

  $('add').addEventListener('submit', act(async () => {
    const name = await ask('add_friend', { friend_code: $('friend-code').value });
    $('friend-code').value = '';
    return name;
  }, name => (me.asks.some(p => p.name === name) ? `You and ${name} are friends` : `Asked ${name}. They need to accept.`)));

  $('me').addEventListener('click', () => { tell(offline ? "Can't reach the server. Try again." : ''); $('people').showModal(); });
  $('ranks').addEventListener('click', async () => {
    $('board').showModal();
    $('board-note').textContent = 'Loading';
    try {
      const top = await ask('leaderboard', {}, secret || '');
      $('top').replaceChildren(...top.map(p => { const li = row({ ...p, detail: `${p.wins} won, ${p.losses} lost` }, Object.assign(document.createElement('b'), { textContent: p.points })); li.className = p.me ? 'you' : ''; return li; }));
      $('board-note').textContent = top.length ? 'Win an online match for 20 points. Lose one and 10 are gone.' : 'Nobody has scored yet. Win an online match to be first.';
    } catch { $('board-note').textContent = "Can't load the leaderboard. Try again."; }
  });
  for (const d of document.querySelectorAll('dialog')) d.querySelector('.close').addEventListener('click', () => d.close());

  render();
  pulse();
  setInterval(pulse, 8000); // a player counts as online for 20 seconds after each one

  const quietly = work => work.catch(e => console.warn(e.message));
  return {
    get name() { return me?.name; },
    get code() { return me?.code; },
    get points() { return me?.points; },
    started: (id, rival, game) => me && rival && quietly(ask('start_match', { match_id: id, rival_code: rival, game })),
    finished: (id, won) => me && quietly(ask('report_match', { match_id: id, won }).then(pulse).then(() => setTimeout(pulse, 2000))), // points move once the rival has reported too
  };
}
