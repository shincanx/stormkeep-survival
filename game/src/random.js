// Seeded randomness (mulberry32) so screenshot staging is deterministic.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRng(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function rangeRng(rng, min, max) {
  return min + rng() * (max - min);
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

// Frame-rate independent approach: move `v` toward `target` by at most `rate * dt`.
export function approach(v, target, rate, dt) {
  if (v < target) return Math.min(v + rate * dt, target);
  if (v > target) return Math.max(v - rate * dt, target);
  return v;
}
