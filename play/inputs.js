export function swipe(dx, dy) {
  const length = Math.hypot(dx, dy);
  return length < 14 ? null : [dx / length, -dy / length, 0];
}

export function lagEstimate(previous, rtt) {
  // A moving average dampens jitter. Motion adds a separate peak-detection window.
  const sample = Math.min(0.13, Math.max(0, rtt / 2000));
  return previous == null ? sample : previous * 0.75 + sample * 0.25;
}

export function sensitivity(powers) {
  const median = [...powers].sort((a,b) => a - b)[1];
  return Math.min(10, Math.max(3, Math.round((3 + 12 * median) * 1.1) / 2));
}
