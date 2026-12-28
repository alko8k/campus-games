export function shuffled(ids, random = Math.random) {
  const list = [...ids];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Indices in the returned array are the new seats for a winner-stays queue or bracket.
export function rotation(mode, round, winner, count) {
  const loser = 1 - winner;
  if (mode === 'hill') return [winner, 2, ...(count === 4 ? [3] : []), loser];
  if (mode === 'four' && !round) return [2, 3, winner, loser];
  if (mode === 'four' && round === 1) return [2, winner, 3, loser];
  return null;
}

export function party(api) {
  const $ = id => document.getElementById(id);
  const mode = $('format'), line = $('series');
  let score = [0,0], pool = [], round = 0, next = null, champion = '', chooser = null;
  let rotating = false;
  let streak = 0, lastWinner;
  const count = () => api.slots.filter(Boolean).length;
  const reset = () => {
    round = streak = 0;
    next = lastWinner = chooser = null;
    champion = '';
    score = [0,0];
    pool = shuffled(Object.keys(api.games)).slice(0,5);
  };
  mode.onchange = () => {
    reset();
    if (mode.value === 'cup') api.select(pool[0]);
    else api.render();
  };
  $('resetSeries').onclick = () => mode.onchange();
  api.on('roster', () => {
    if (!rotating && !api.busy && round) {
      reset();
      if (mode.value === 'cup') api.select(pool[0]);
    }
  });
  api.on('result', ({winner,names,kind}) => {
    const name = names[winner];
    if (mode.value === 'cup') {
      score[winner]++;
      pool = pool.filter(id => id !== kind);
      if (score[winner] === 3) champion = name;
      else chooser = 1 - winner;
    }
    if (mode.value === 'four' && round === 2) champion = name;
    if (mode.value === 'hill') {
      streak = name === lastWinner ? streak + 1 : 1;
      lastWinner = name;
    }
    // Keep the match result but abandon an incomplete bracket if a waiting phone left.
    if ((mode.value === 'four' && count() < 4) || (mode.value === 'hill' && count() < 3)) {
      reset();
      return;
    }
    next = rotation(mode.value, round, winner, count());
    round++;
    if (mode.value === 'cup' && !champion) api.select(pool[0]);
  });
  function options() {
    return pool.map(id => [id, api.games[id].TITLE]);
  }
  function pick(side, id) {
    if (mode.value === 'cup' && !api.busy && side === chooser && pool.includes(id)) api.select(id);
  }
  function before() {
    if (next) {
      const order = next;
      next = null;
      rotating = true;
      api.reorder(order);
      rotating = false;
    }
    chooser = null;
  }
  function render({result,paused,names}) {
    const m = mode.value, n = count();
    const cup = m === 'cup';
    const required = m === 'four' ? 4 : m === 'hill' ? 3 : 0;
    const missing = Math.max(0, required - n);
    $('start').disabled = !paused && missing > 0;
    $('resetSeries').hidden = paused || !['cup','four','hill'].includes(m);
    $('games').hidden = paused || cup;
    $('random').hidden = cup;
    line.replaceChildren();
    if (paused) return;
    if (champion) {
      line.textContent = '🏆 ' + champion + ' wins ' + (cup ? 'Campus Cup · ' + score.join(' – ') : 'the tournament');
      $('start').textContent = 'New series';
    } else if (cup) {
      line.textContent = 'Campus Cup · ' + score.join(' – ') + (round === 4 ? ' · Sudden death' : ' · First to 3');
      if (round === 4) {
        line.append(' · Wait for green. First flick wins. Early flick loses.');
        $('start').textContent = 'Play tiebreak';
        return;
      }
      const note = document.createElement('div');
      note.textContent = chooser === null ? 'First game' : names[chooser] + ' picks next';
      line.append(note);
      for (const [id, label] of options()) {
        const b = document.createElement('button');
        b.textContent = label;
        b.disabled = chooser === null || id === api.kind;
        b.onclick = () => pick(chooser, id);
        line.append(b);
      }
      $('start').textContent = 'Play ' + api.games[api.kind].TITLE;
    } else if (missing) line.textContent = 'Scan to join · Need ' + missing + ' more ' + (missing === 1 ? 'phone' : 'phones');
    else if (m === 'four' || m === 'hill') {
      const pair = (next || [0,1]).slice(0,2).map(i => api.slots[i]?.name);
      line.textContent = (m === 'four' ? ['Semi-final 1','Semi-final 2','Final'][round] :
        streak ? lastWinner + ' · ' + streak + ' in a row' : 'Winner stays') + ' · ' + pair.join(' vs ');
      $('start').textContent = 'Play next match';
    } else if (m === 'practice') {
      line.textContent = 'Practice · Unlimited unranked rounds';
      $('start').textContent = 'Practice';
    } else if (result && result.kind === api.kind) $('start').textContent = 'Rematch';
  }
  return { render, pick, before, get champion() { return champion; },
    get practice() { return mode.value === 'practice'; },
    get capacity() { return ['four','hill'].includes(mode.value) ? 4 : 2; },
    get sudden() { return mode.value === 'cup' && round === 4; },
    get tally() { return mode.value === 'cup' ? 'Cup · ' + score.join(' – ') : ''; },
    choices: s => round < 4 && s === chooser ? options() : [] };
}
