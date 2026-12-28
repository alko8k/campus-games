import { button, element } from './ui.js';

export function tournaments(club, account) {
  let data;
  const refresh = (body = {}) => account.run('tournament', body, current => { data = current; });
  account.reset.push(() => { data = null; });
  account.sections.push(() => {
    const section = element('section');
    section.append(element('h3','Campus tournament'),
      element('p','Join three students for two semifinals and a final. Each match needs both players to confirm the result.'),
      button(data ? 'Refresh bracket' : 'See today’s draw', () => refresh()));
    if (!data) return section;
    const { kind, names, cup, matches, summaries, resets } = data;
    const title = club.api.games[kind]?.TITLE || kind;
    section.append(element('strong', title), element('p','Play by ' + new Date(resets).toLocaleString()));
    if (!cup) section.append(button('Enter tournament', () => refresh({ join:true })));
    else {
      section.append(element('h3', 'Draw #' + cup + ' · ' + names.length + '/4'), element('p', names.join(' · ')));
      if (names.length < 4) section.append(element('p','Invite friends to enter, then refresh the bracket.'));
      if (club.api.games[kind]) section.append(button('Pick ' + title, () => { club.api.select(kind); club.dialog.close(); }));
      const list = element('ol');
      matches.forEach((m,stage) => {
        const row = element('li');
        row.append(element('strong', (stage === 2 ? 'Final' : 'Semifinal ' + (stage+1)) + ' · ' + m.names.join(' vs ')));
        const send = (action, winner = m.winner) => refresh({ cup, stage, action, winner });
        if (m.confirmed) row.append(element('p', m.winner + (stage === 2 ? ' wins the tournament!' : ' advances')));
        else if (m.names.includes(account.alias)) {
          if (m.reporter) {
            row.append(element('p', m.reporter + ' reported ' + m.winner + ' won.'));
            if (m.reporter !== account.alias) row.append(button('Confirm', () => send('confirm')));
            row.append(button('Dismiss result', () => send('cancel')));
          } else {
            const latest = club.log.records.at(-1);
            if (latest?.kind === kind && latest.at >= resets - 86400000 && !latest.cpu.some(Boolean) &&
                m.names.every(n => latest.names.includes(n))) {
              const winner = latest.names[latest.winner];
              row.append(button('Report win for ' + winner, () => send('report',winner)));
            } else row.append(element('p','Play this match using your registered names. Then report the latest result here.'));
          }
        }
        list.append(row);
      });
      section.append(list);
    }
    if (summaries.length) {
      section.append(element('h3','Today’s champions'),
        element('p', summaries.map(s => '#' + s.cup + ' ' + s.alias).join(' · ')));
    }
    return section;
  });
}
