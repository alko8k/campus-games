// Party modes for one shared laptop: who plays next, and what the lobby says. Nothing here runs online or earns points.
export const FORMATS = { one: 'One match', cup: 'Campus Cup', four: 'Four phones', hill: 'Winner stays' };
export const ABOUT = {
  one: 'Two players, one laptop. Each of you scans with your own phone.',
  cup: 'Five games drawn at random. The loser picks the next one, and three wins take the cup.',
  four: 'Two semifinals and a final. Two of you play while two wait, so keep every phone open.',
  hill: 'The winner stays on and the next phone steps up. For three or four players.',
};

export function shuffled(ids, random = Math.random) {
  const list = [...ids];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Which seat each player moves from, for the match after `round`. Null leaves everyone where they are.
export function rotation(format, round, winner, count) {
  const loser = 1 - winner;
  if (format === 'hill') return [winner, 2, ...(count === 4 ? [3] : []), loser];
  if (format === 'four' && !round) return [2, 3, winner, loser];
  if (format === 'four' && round === 1) return [2, winner, 3, loser];
  return null;
}

export function makeParty(ids) {
  let format = 'one', score, pool, round, won, champion, streak;
  function reset(to = format) {
    format = to;
    score = [0, 0]; round = streak = 0; won = champion = null;
    pool = format === 'cup' ? shuffled(ids).slice(0, 5) : [];
  }
  reset();
  const move = count => (won === null ? null : rotation(format, round - 1, won, count));
  return {
    reset,
    get format() { return format; },
    get champion() { return champion; },
    get pool() { return pool; }, // the games left in the cup
    get seats() { return format === 'four' || format === 'hill' ? 4 : 2; },
    get need() { return { four: 4, hill: 3 }[format] ?? 0; },
    get chooser() { return format === 'cup' && won !== null && !champion && round < 4 ? 1 - won : null; },
    get sudden() { return format === 'cup' && round === 4 && !champion; }, // two wins each
    move,
    begin() { won = null; },
    ended(winner, names, kind) {
      streak = round && winner === 0 ? streak + 1 : 1; // the winner always moves to seat 0
      score[winner]++;
      pool = pool.filter(id => id !== kind);
      if (format === 'cup' ? score[winner] === 3 : format === 'four' && round === 2) champion = names[winner];
      won = winner;
      round++;
    },
    // A short line for the lobby: the score, the streak or who is up next.
    line(names) {
      if (format === 'one' || champion || !round && format !== 'four') return '';
      if (format === 'cup') return `${names[0]} ${score[0]}, ${names[1]} ${score[1]}`;
      const [a, b] = move(names.length) ?? [0, 1], next = `${names[a]} v ${names[b]}`;
      return names.length < this.need ? '' : format === 'hill' ? `${streak} in a row. Next: ${next}` : `${round < 2 ? 'Semifinal' : 'Final'}: ${next}`;
    },
  };
}
