import { profiles } from './profiles.js';
import { element } from './ui.js';

export function achievements(p) {
  return [
    ['First win', p.wins, 1, 'win', 'star'],
    ['Untouchable', p.best, 3, 'consecutive wins', 'crown'],
    ['Goose whisperer', p.games.get('geese') || 0, 3, 'Goose chase games', 'goose'],
    ['All-rounder', p.games.size, 5, 'different games'],
    ['Regular', p.played, 20, 'matches'],
  ].map(([name, count, goal, unit, reward]) => ({ name, reward, count: Math.min(count, goal), goal, unit, earned: count >= goal }));
}

export function badgeView({ api, log }) {
  const section = element('section'), people = profiles(log.records);
  if (!people.length) {
    section.append(element('h3', 'Earn your first badge'),
      element('p', 'Win a match, play three games of Goose chase or try five different games.'));
    return section;
  }
  const select = element('select');
  select.setAttribute('aria-label', 'Choose a player');
  const list = element('ul');
  for (const p of people) select.append(element('option', p.name));
  const current = api.names();
  select.selectedIndex = Math.max(0, people.findIndex(p => current.includes(p.name)));
  function paint() {
    list.replaceChildren();
    for (const a of achievements(people[select.selectedIndex])) {
      const li = element('li');
      li.append(element('strong', a.name + (a.earned ? '  ✓ Earned' : '')),
        element('p', a.count + ' of ' + a.goal + ' ' + a.unit));
      if (a.reward) li.append(element('p', (a.earned ? 'Unlocked' : 'Reward') + ' · ' + a.reward));
      list.append(li);
    }
  }
  select.onchange = paint;
  paint();
  section.append(select, list);
  return section;
}
