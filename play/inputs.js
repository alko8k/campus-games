export function swipe(dx, dy) {
  const length = Math.hypot(dx, dy);
  return length < 14 ? null : [dx / length, -dy / length, 0];
}
