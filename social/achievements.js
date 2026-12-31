// Badges for one profile. A reward is a piece of clothing in play/wardrobe.js.
export function achievements(p) {
  return [
    ['First win', p.wins, 1, 'win', 'star'],
    ['Untouchable', p.best, 3, 'consecutive wins', 'crown'],
    ['Goose whisperer', p.games.get('geese') || 0, 3, 'Goose chase games', 'goose'],
    ['All-rounder', p.games.size, 5, 'different games'],
    ['Regular', p.played, 20, 'matches'],
  ].map(([name, count, goal, unit, reward]) => ({ name, reward, count: Math.min(count, goal), goal, unit, earned: count >= goal }));
}
