import { element } from './ui.js';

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

export function playerView({ api, log }) {
  const section = element('section');
  section.append(element('p', 'Profiles use exact nicknames on this laptop. Use different names to track both players.'));
  const people = profiles(log.records);
  if (!people.length) section.append(element('h3', 'Finish a game to create your first profile.'));
  const list = element('ul');
  for (const p of people) {
    const li = element('li');
    const [favorite] = [...p.games].sort((a,b) => b[1] - a[1])[0];
    li.append(element('strong', p.name),
      element('p', p.wins + ' wins · ' + (p.played - p.wins) + ' losses · ' + Math.round(100 * p.wins / p.played) + '% won'),
      element('p', 'Win streak · ' + p.streak + ' now · ' + p.best + ' best'),
      element('p', 'Most played · ' + (api.games[favorite]?.TITLE || favorite)));
    list.append(li);
  }
  section.append(list);
  return section;
}
