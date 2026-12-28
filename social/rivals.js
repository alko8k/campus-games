import { button, element } from './ui.js';

export function rivalries(matches) {
  const pairs = new Map();
  for (const m of matches) {
    if (m.cpu.some(Boolean) || m.names[0] === m.names[1]) continue;
    const names = m.names.slice().sort(), key = JSON.stringify(names);
    if (!pairs.has(key)) pairs.set(key, { names, wins: [0, 0] });
    const pair = pairs.get(key);
    pair.wins[names.indexOf(m.names[m.winner])]++;
    pair.latest = m;
  }
  return [...pairs.values()].sort((a,b) => b.latest.at - a.latest.at);
}

export function rivalsView({ api, log, dialog }) {
  const section = element('section'), pairs = rivalries(log.records);
  if (!pairs.length) section.append(element('p', 'Play against a friend with a different nickname to start a head-to-head record.'));
  const list = element('ul');
  for (const { names, wins, latest } of pairs) {
    const row = element('li');
    row.append(element('strong', names[0] + '  ' + wins.join(' – ') + '  ' + names[1]),
      element('p', latest.names[latest.winner] + ' won the last match · ' + latest.text));
    if (api.games[latest.kind]) row.append(button('Pick ' + api.games[latest.kind].TITLE + ' again', () => {
      api.select(latest.kind);
      dialog.close();
    }));
    list.append(row);
  }
  section.append(list);
  return section;
}
