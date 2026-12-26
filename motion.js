// Turns iPhone orientation into a "hand": which way the top of the phone points, and when it is flicked.
// A hand direction is [right, up, forward] as seen by a player facing the screen.
const RAD = Math.PI / 180;

export function makeHand() {
  let top = [0, 0, 1], face = [0, -1, 0], heading = null;
  const flat = v => { const n = Math.hypot(v[0], v[1]); return n > 0.2 ? [v[0] / n, v[1] / n] : null; };
  return {
    // Treat wherever the player is facing now as "forward". Up always comes from gravity, so it needs no setup.
    calibrate() {
      heading = (Math.abs(top[2]) > 0.6 ? flat([-face[0], -face[1]]) : flat(top)) || heading;
    },
    read(alpha, beta, gamma) {
      const [sa, ca, sb, cb, sg, cg] = [alpha, beta, gamma].flatMap(d => [Math.sin(d * RAD), Math.cos(d * RAD)]);
      top = [-sa * cb, ca * cb, sb];
      face = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
      if (!heading) this.calibrate();
      const [fx, fy] = heading || [0, 1];
      return [top[0] * fy - top[1] * fx, top[2], top[0] * fx + top[1] * fy];
    },
  };
}

// Feed it hand directions and it returns { v, p } once per flick: direction of travel, and power 0 to 1.
export function makeFlick() {
  let past = [], flick = null, last = -1e9, armed = true;
  return (d, now, need) => {
    past.push({ d, now });
    while (past.length > 2 && now - past[1].now > 40) past.shift();
    const a = past[0], dt = (now - a.now) / 1000;
    if (dt < 0.008) return null;
    const v = d.map((n, i) => (n - a.d[i]) / dt), speed = Math.hypot(...v); // radians per second
    if (flick) {
      if (speed > flick.speed) Object.assign(flick, { v, speed });
      if (now - last < 50) return null;
      const done = flick;
      flick = null;
      return { v: done.v.map(n => n / done.speed), p: Math.min(1, (done.speed - need) / 12) };
    }
    if (speed < need * 0.6) armed = true;
    if (speed >= need && armed && now - last > 250) { armed = false; last = now; flick = { v, speed }; }
    return null;
  };
}
