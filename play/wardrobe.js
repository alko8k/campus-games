// Phone and host share a small vocabulary. Never pass arbitrary materials over the wire.
export const choices = {
  outfit: ['Classic', 'Hoodie', 'Varsity jacket', 'Jersey'],
  glasses: ['None', 'Round'],
  bag: ['None', 'Backpack'],
  hat: ['None', 'Cap', 'Goose'],
  skin: ['Default', 'Porcelain', 'Peach', 'Honey', 'Bronze', 'Umber', 'Espresso'],
  hair: ['Default', 'Swoop', 'Curls', 'Buzz'],
  color: ['Default', 'Ink', 'Chestnut', 'Blond', 'Rose', 'Teal'],
};
export function outfit(raw, unlocked = []) {
  const look = {};
  for (const [key, options] of Object.entries(choices)) {
    const n = raw?.[key];
    look[key] = Number.isInteger(n) && options[n] ? n : 0;
  }
  return look;
}

export function closet(send) {
  const box = document.createElement('fieldset');
  box.innerHTML = '<legend>My player</legend>';
  let look = outfit();
  try { look = outfit(JSON.parse(localStorage.campusLook)); } catch {}
  const sync = () => send({ t: 'look', look });
  for (const [key, values] of Object.entries(choices)) {
    const label = document.createElement('label'), picker = document.createElement('select');
    label.textContent = key[0].toUpperCase() + key.slice(1);
    for (const name of values) picker.add(new Option(name));
    picker.selectedIndex = look[key];
    picker.onchange = () => {
      look[key] = picker.selectedIndex;
      try { localStorage.campusLook = JSON.stringify(look); } catch {}
      sync();
    };
    label.append(picker);
    box.append(label);
  }
  document.getElementById('settings').append(box);
  return sync;
}
