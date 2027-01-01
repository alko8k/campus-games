// Phone and laptop share this list, so only small numbers go over the wire.
export const choices = {
  body: ['Default', 'One', 'Two'],
  outfit: ['T-shirt', 'Long sleeves', 'Jacket'],
  hat: ['None', 'Cap', 'Goose cap', 'Gold band'],
  glasses: ['None', 'Round'],
  bag: ['None', 'Backpack'],
  pin: ['None', 'Star'],
  hair: ['Default', 'Short', 'Slicked back', 'Swept', 'Curly', 'Bob', 'Long', 'Ponytail', 'Shaved'],
  color: ['Default', 'Black', 'Brown', 'Blond', 'Red', 'Grey'],
  skin: ['Default', 'Lightest', 'Light', 'Medium', 'Tan', 'Brown', 'Deep'],
  dance: ['Bounce', 'Twist', 'Wave'],
};
const LABELS = { color: 'Hair color', dance: 'Win dance' };
// Won with badges (social/achievements.js): [part, choice, badge reward].
const EARNED = [['hat', 2, 'goose'], ['hat', 3, 'crown'], ['pin', 1, 'star']];
export const REWARDS = EARNED.map(e => e[2]);

export function outfit(raw, unlocked = []) {
  const look = {};
  for (const [key, options] of Object.entries(choices)) look[key] = Number.isInteger(raw?.[key]) && options[raw[key]] ? raw[key] : 0;
  for (const [key, n, reward] of EARNED) if (look[key] === n && !unlocked.includes(reward)) look[key] = 0;
  return look;
}

// The clothes pickers on the phone. Returns a function that sends the current look.
export function closet(box, send) {
  let look = outfit();
  try { look = outfit(JSON.parse(localStorage.campusLook), REWARDS); } catch {}
  const sync = () => send({ t: 'look', look });
  const pickers = {};
  for (const [key, values] of Object.entries(choices)) {
    const label = document.createElement('label'), picker = pickers[key] = document.createElement('select');
    label.textContent = LABELS[key] ?? key[0].toUpperCase() + key.slice(1);
    for (const name of values) picker.add(new Option(name));
    picker.selectedIndex = look[key];
    picker.addEventListener('change', () => {
      look[key] = picker.selectedIndex;
      try { localStorage.campusLook = JSON.stringify(look); } catch {}
      sync();
    });
    label.append(picker);
    box.append(label);
  }
  sync.unlock = earned => {
    for (const [key, n, reward] of EARNED) {
      const option = pickers[key].options[n];
      option.disabled = !earned.includes(reward);
      option.textContent = choices[key][n] + (option.disabled ? ' (win a badge)' : '');
    }
  };
  return sync;
}
