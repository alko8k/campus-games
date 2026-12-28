// The direction of a touch swipe, as a flick's travel. Null for a tap.
export function swipe(dx, dy) {
  const length = Math.hypot(dx, dy);
  return length < 14 ? null : [dx / length, -dy / length, 0];
}

// How late a phone's messages arrive, in seconds, from a round trip in milliseconds. A moving average evens out bumpy Wi-Fi.
export function lagEstimate(previous, trip) {
  const sample = Math.min(0.13, Math.max(0, trip / 2000));
  return previous === undefined ? sample : previous * 0.75 + sample * 0.25;
}

// The "flick needed" setting for three practice flicks, whose powers were read with it at 3: a bit over half of the middle one.
export function sensitivity(powers) {
  const middle = [...powers].sort((a, b) => a - b)[1];
  return Math.min(10, Math.max(3, Math.round((3 + 12 * middle) * 1.1) / 2));
}
