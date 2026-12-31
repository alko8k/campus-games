// One game a day, the same for everybody. The day turns over at midnight UTC.
export const day = time => Math.floor(time / 86400000);
export function challenge(games, records, at) {
  const today = day(at);
  const ids = Object.keys(games).sort(), kind = ids[today % ids.length];
  const winners = new Set();
  for (const m of records) {
    if (day(m.at) === today && kind === m.kind && !m.cpu[m.winner] && m.names[0] !== m.names[1]) {
      winners.add(m.names[m.winner]);
    }
  }
  return { kind, winners: [...winners], resets: (today + 1) * 86400000 };
}
