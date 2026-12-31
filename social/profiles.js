// Guest profiles are local nicknames, never an authenticated identity.
export function profiles(records) {
  const players = new Map();
  for (const row of records) {
    if (row.names[0] === row.names[1]) continue;
    row.names.forEach((name, side) => {
      if (row.cpu[side]) return;
      if (!players.has(name)) players.set(name, { name, played: 0, wins: 0, streak: 0, best: 0, games: new Map() });
      const p = players.get(name);
      p.played++;
      if (side === row.winner) {
        p.wins++;
        p.best = Math.max(p.best, ++p.streak);
      } else p.streak = 0;
      p.games.set(row.kind, (p.games.get(row.kind) || 0) + 1);
      p.last = row.at;
    });
  }
  return [...players.values()].sort((a,b) => b.last - a.last);
}
