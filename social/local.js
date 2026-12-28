// What this laptop remembers by itself: recent matches, badges and today's challenge. No account and no server.
import { GAMES } from '../games.js';
import { journal, match } from './history.js';
import { profiles } from './profiles.js';
import { achievements } from './achievements.js';
import { challenge } from './daily.js';
import { drawCard } from './card.js';

const $ = id => document.getElementById(id);
const make = (tag, textContent, className = '') => Object.assign(document.createElement(tag), { textContent, className });

// names() lists who is playing on this laptop, pick(id) chooses a game, and changed() runs when badges may have changed.
export function startLocal({ names, pick, changed }) {
  const log = journal(() => localStorage), title = id => GAMES[id]?.TITLE ?? id;

  function render() {
    const { kind, winners } = challenge(GAMES, log.records, Date.now()), here = names(), all = profiles(log.records);
    $('daily').textContent = `Today's challenge: win a match of ${title(kind).toLowerCase()}. ${winners.length ? `Done by ${winners.join(', ')}.` : ''}`;
    const people = all.filter(p => here.includes(p.name));
    $('badges').replaceChildren(...(people.length ? people : all.slice(0, 1)).map(p => {
      const li = document.createElement('li');
      li.append(make('strong', p.name), make('span', `${p.wins} of ${p.played} won, ${p.streak} in a row, best ${p.best}`),
        ...achievements(p).map(a => make('small', a.earned ? a.name : `${a.name} ${a.count}/${a.goal}`, a.earned ? 'on' : '')));
      return li;
    }));
    $('recent').replaceChildren(...log.records.slice(-5).reverse().map(m => {
      const li = document.createElement('li'), save = make('button', 'Picture', 'quiet');
      save.type = 'button';
      save.setAttribute('aria-label', `Save a picture of ${m.names[m.winner]} beating ${m.names[1 - m.winner]}`);
      save.addEventListener('click', () => drawCard(m, title(m.kind)).toBlob(blob => {
        const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'campus-games.png' });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }));
      li.append(make('span', `${m.names[m.winner]} beat ${m.names[1 - m.winner]} at ${title(m.kind).toLowerCase()}. ${m.text}`), save);
      return li;
    }));
    $('keep').checked = log.saved;
    $('forget').hidden = !log.records.length;
  }

  $('daily-pick').addEventListener('click', () => { $('people').close(); pick(challenge(GAMES, [], Date.now()).kind); });
  $('keep').addEventListener('change', () => { log.save($('keep').checked); render(); }); // a blocked store unticks it again
  $('forget').addEventListener('click', () => { log.clear(); render(); changed(); });
  $('local').addEventListener('toggle', render);
  render();

  return {
    render,
    add(result) { log.add(match(result)); render(); changed(); },
    unlocks: name => achievements(profiles(log.records).find(p => p.name === name) ?? { wins: 0, best: 0, played: 0, games: new Map() }).filter(a => a.earned && a.reward).map(a => a.reward),
  };
}
