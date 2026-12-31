// Keeps an online match identical on two screens. Both run the same game at the same fixed steps, from the same inputs.
// Each screen sends what its player did a few steps ahead, and a step only runs once both players' inputs for it are here.
export const TICK = 1 / 60;

export function makeSync(delay, send) {
  const inputs = [new Map(), new Map()]; // mine, theirs: step number -> input
  let step = 0, sent = delay;
  return {
    receive(n, input) { if (Number.isInteger(n) && n >= step && n < step + 600) inputs[1].set(n, input); },
    // Returns [mine, theirs] for the next step, or null while theirs is still on its way. read() gives my input now.
    next(read) {
      while (sent <= step + delay) { const input = read(); inputs[0].set(sent, input); send(sent++, input); }
      if (step >= delay && !inputs[1].has(step)) return null;
      const both = inputs.map(m => { const input = m.get(step); m.delete(step); return input ?? null; });
      step++;
      return both;
    },
  };
}

// Steps of input delay that hide a round trip of this many milliseconds, with a little spare for bumpy Wi-Fi.
export const delayFor = trip => Math.min(18, Math.max(4, Math.ceil(trip / 2000 / TICK) + 3));

// The same "random" numbers on both screens (mulberry32).
export function seeded(a) {
  return () => {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
