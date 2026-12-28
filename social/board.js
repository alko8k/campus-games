import { button, element } from './ui.js';

export function weekly(club, account) {
  let data;
  function update(action, body) {
    account.run(action, body, board => { data = board; });
  }
  account.sections.push(() => {
    const section = element('section'), me = account.alias;
    section.append(element('h3','Weekly campus standings'),
      element('p','One game per pair each UTC day. Both students must agree. Only winners appear on the board.'),
      button(data ? 'Refresh standings' : 'See standings', () => update('board')));
    const m = club.log.records.at(-1);
    if (m && !m.cpu.some(Boolean) && m.names.includes(me) && m.names[0] !== m.names[1] &&
        Date.now() - m.at < 86400000 && Date.now() >= m.at) {
      const opponent = m.names[1 - m.names.indexOf(me)], winner = m.names[m.winner];
      section.append(element('p', 'Last game · ' + club.api.games[m.kind]?.TITLE + ' · ' + winner + ' won'),
        button('Ask ' + opponent + ' to confirm', () => update('report', { opponent, winner, kind:m.kind })));
    } else section.append(element('p','To enter, play a friend using your registered nicknames and report your latest game within a day.'));
    if (!data) return section;
    const pending = element('ul');
    for (const r of data.requests) {
      const li = element('li');
      li.append(element('strong', r.sender + ' vs ' + r.receiver),
        element('p', (club.api.games[r.kind]?.TITLE || r.kind) + ' · ' + r.winner + ' won'));
      if (r.receiver === me) li.append(button('Confirm', () => update('respond', { id:r.id, approve:true })));
      li.append(button(r.receiver === me ? 'Decline' : 'Cancel request', () => update('respond', { id:r.id, approve:false })));
      pending.append(li);
    }
    const list = element('ol');
    let rank = 0;
    data.rankings.forEach(({alias,wins}, i) => {
      if (data.rankings[i-1]?.wins !== wins) rank = i + 1;
      list.append(element('li', '#' + rank + '  ' + alias + ' · ' + wins + (wins === 1 ? ' win' : ' wins')));
    });
    section.append(pending, element('h3', data.rankings.length ? 'Top 50' : 'No confirmed wins yet'),
      element('p','Week ends ' + new Date(data.end).toLocaleString()), list);
    return section;
  });
  account.reset.push(() => { data = null; });
}
