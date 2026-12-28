// Shared laptops forget nicknames at the end of a session unless players opt in.
const KEY = 'campus.games.club.v1';
const LIMIT = 500;
export function match({ names, cpu = [false, false], winner, kind, text }, at = Date.now()) {
  return { names: names.slice(), cpu: cpu.slice(), winner, kind, text, at };
}

export function journal(storage) {
  let saved = false, records = [];
  try {
    const data = JSON.parse(storage().getItem(KEY));
    if (Array.isArray(data)) {
      records = data.slice(-LIMIT).filter(m => m && typeof m.kind === 'string' &&
        Array.isArray(m.names) && m.names.length === 2 && m.names.every(n => typeof n === 'string') &&
        Array.isArray(m.cpu) && [0, 1].includes(m.winner) && Number.isFinite(m.at));
      saved = true;
    }
  } catch { /* Private windows may have no storage. */ }
  function save(enabled) {
    try {
      if (enabled) storage().setItem(KEY, JSON.stringify(records));
      else storage().removeItem(KEY);
      saved = enabled;
      return true;
    } catch { return false; }
  }
  return {
    get records() { return records; },
    get saved() { return saved; },
    save,
    add(record) {
      records = [...records, record].slice(-LIMIT);
      return !saved || save(true);
    },
    clear() {
      if (saved && !save(false)) return false;
      records = [];
      return true;
    },
  };
}
