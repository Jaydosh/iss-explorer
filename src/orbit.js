// Works out where the station is on its orbit, and where the Sun is as seen from it.
// Good to a fraction of a degree, which is plenty for turning solar wings.
const RAD = Math.PI / 180;
const DAY = 86400000;
const EARTH_MU = 398600.4418, EARTH_RADIUS = 6378.137, J2 = 1.08262668e-3; // km and seconds

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------- Orbit data, published free several times a day ----------
const SOURCES = [
  'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE',
  'https://api.wheretheiss.at/v1/satellites/25544/tles',
];
const KEEP = 'iss-orbit';
const FRESH = 3 * 3600000; // CelesTrak asks for no more than one download every two hours
const TOO_OLD = 14 * DAY; // reboosts and drag make older data misleading

// Reads the standard two-line format, wherever it sits in the text.
export function readOrbit(text) {
  const one = text.match(/1 25544.{62}/)?.[0], two = text.match(/2 25544.{62}/)?.[0];
  if (!one || !two) return null;
  const year = Number(one.slice(18, 20)), n = Number(two.slice(52, 63)) * 2 * Math.PI; // radians a day
  const orbit = {
    epoch: Date.UTC(2000 + year, 0, 1) + (Number(one.slice(20, 32)) - 1) * DAY,
    speedUp: Number(one.slice(33, 43)) * 2 * Math.PI,
    tilt: Number(two.slice(8, 16)) * RAD, node: Number(two.slice(17, 25)) * RAD,
    oval: Number(`0.${two.slice(26, 33)}`), low: Number(two.slice(34, 42)) * RAD, along: Number(two.slice(43, 51)) * RAD, n,
  };
  return Object.values(orbit).every(Number.isFinite) && n > 0 ? orbit : null;
}

function saved() {
  try { return JSON.parse(localStorage.getItem(KEEP)); } catch { return null; }
}

// The newest orbit data, or null. Uses the copy kept in this browser while it is fresh.
export async function getOrbit(sources = SOURCES) {
  const kept = saved();
  if (kept?.orbit && Date.now() - kept.at < FRESH) return kept.orbit;
  for (const url of sources) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(15000) });
      const orbit = reply.ok && readOrbit(await reply.text());
      if (!orbit || Math.abs(Date.now() - orbit.epoch) > TOO_OLD) continue;
      try { localStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), orbit })); } catch { /* private browsing */ }
      return orbit;
    } catch { /* try the next one */ }
  }
  return kept?.orbit && Date.now() - kept.orbit.epoch < TOO_OLD ? kept.orbit : null;
}

// ---------- Positions, as directions among the stars (x towards the March equinox, z north) ----------
export function stationAt(orbit, time) {
  const days = (time - orbit.epoch) / DAY;
  const n = orbit.n / 86400, a = Math.cbrt(EARTH_MU / n ** 2);
  const drift = 1.5 * J2 * (EARTH_RADIUS / (a * (1 - orbit.oval ** 2))) ** 2 * orbit.n; // Earth's bulge slowly turns the orbit
  const node = orbit.node - drift * Math.cos(orbit.tilt) * days;
  const low = orbit.low + drift * (2 - 2.5 * Math.sin(orbit.tilt) ** 2) * days;
  const m = orbit.along + orbit.n * days + orbit.speedUp * days ** 2;
  const u = low + m + 2 * orbit.oval * Math.sin(m);
  const [cu, su, cn, sn, ci, si] = [Math.cos(u), Math.sin(u), Math.cos(node), Math.sin(node), Math.cos(orbit.tilt), Math.sin(orbit.tilt)];
  return {
    up: [cn * cu - sn * su * ci, sn * cu + cn * su * ci, su * si], // from Earth's centre to the station
    left: [sn * si, -cn * si, ci], // square to the orbit
    distance: a * (1 - orbit.oval * Math.cos(m)), // km from Earth's centre
  };
}

export function sunAt(time) {
  const d = time / DAY - 10957.5;
  const g = (357.528 + 0.9856003 * d) * RAD;
  const l = (280.46 + 0.9856474 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = 23.439 * RAD;
  return [Math.cos(l), Math.cos(e) * Math.sin(l), Math.sin(e) * Math.sin(l)];
}

// How the station usually sits: nose about 8 degrees down and 4 degrees to port, from NASA's readings.
const LEAN = [0.997, 0.006, -0.068, -0.0345];
function toBody([w, x, y, z], v) {
  const u = [-x, -y, -z], t = cross(u, v).map((c) => 2 * c), s = cross(u, t);
  return v.map((c, i) => c + w * t[i] + s[i]);
}

// The station's own forward, starboard and down.
export function bodyAxes(orbit, time, lean = LEAN) {
  const { up, left } = stationAt(orbit, time), down = up.map((c) => -c), right = left.map((c) => -c), ahead = cross(right, down);
  const [w, ...rest] = lean, back = [w, ...rest.map((c) => -c)]; // from the station's axes to the orbit's
  return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis) => {
    const [x, y, z] = toBody(back, axis);
    return ahead.map((c, i) => c * x + right[i] * y + down[i] * z);
  });
}

// How far Earth has turned, in radians.
export const earthTurn = (time) => ((280.46061837 + 360.98564736629 * (time / DAY - 10957.5)) % 360) * RAD;

// The spot under the station, for a map, with its height and whether the Sun shines on it.
export function groundTrack(orbit, time) {
  const { up, distance } = stationAt(orbit, time), sun = sunAt(time);
  const turned = (Math.atan2(up[1], up[0]) - earthTurn(time)) / RAD;
  const flat = Math.atan2(up[2], 0.99330562 * Math.hypot(up[0], up[1]));
  const ground = EARTH_RADIUS * (1 - Math.sin(flat) ** 2 / 298.257);
  return {
    latitude: flat / RAD, longitude: ((turned % 360) + 540) % 360 - 180, height: distance - ground,
    sunlit: dot(up, sun) > -Math.sqrt(1 - (EARTH_RADIUS / distance) ** 2),
  };
}

// The Sun as seen from the station, in degrees. `around` turns about the long truss, from straight up
// (away from Earth) towards the back. `starboard` is how far it then sits towards the starboard end.
export function sunFromStation(orbit, time, lean = LEAN) {
  const { up, left } = stationAt(orbit, time), sun = sunAt(time);
  const down = up.map((c) => -c), right = left.map((c) => -c), ahead = cross(right, down);
  const [x, y, z] = toBody(lean, [dot(sun, ahead), dot(sun, right), dot(sun, down)]);
  return { around: Math.atan2(-x, -z) / RAD, starboard: Math.asin(Math.max(-1, Math.min(1, y))) / RAD };
}
