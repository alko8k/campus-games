import { element, button } from './ui.js';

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

export function dailyView({ api, log, dialog }) {
  const section = element('section');
  const { kind, winners, resets } = challenge(api.games, log.records, Date.now());
  if (!kind) {
    section.append(element('p', 'Waiting for games to load.'));
    return section;
  }
  const game = api.games[kind];
  section.append(element('h3', 'Win a match of ' + game.TITLE),
    element('p', game.HOW),
    button('Pick ' + game.TITLE, () => { api.select(kind); dialog.close(); }),
    element('p', 'New challenge at ' + new Date(resets).toLocaleString()),
    element('h3', 'Completed on this laptop'),
    element('p', winners.join(' · ') || 'Be the first today. A win against the computer counts too.'));
  return section;
}
