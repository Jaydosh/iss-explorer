// Turns the solar wings and radiators to where they are right now: NASA's live readings when they
// arrive, otherwise an estimate. In NASA's 3D file all of these joints sit at zero, and turning a joint
// by minus its reading, about its own axis, gives the real pose.
import * as THREE from 'three';
import { sunFromStation } from './orbit.js';
import { listen } from './telemetry.js';

// Zero is "wing edge-on, cells facing inwards" for the wing joints and "flat" for the rest. That comes from
// NASA's TFAWS 2015 course on station thermal environments, and matches readings from Aug 2025 and Dec 2026.
const facing = { // the reading that points each wing at a Sun `s` degrees towards starboard
  portAft: (s) => 90 - s, portFront: (s) => s - 90, starboardFront: (s) => 90 + s, starboardAft: (s) => 270 - s,
};
const LAST_SEEN = 'December 11, 2026'; // when the radiator angles below were last reported
const JOINTS = {
  STBD_ALPHA_ROT: { item: 'S0000003', main: true, guess: (sun) => sun.around },
  PORT_ALPHA_ROT: { item: 'S0000004', main: true, guess: (sun) => -sun.around },
  PORT_BETA_ROT_2A: { item: 'P4000007', guess: (sun) => facing.portAft(sun.starboard) },
  PORT_BETA_ROT_4A: { item: 'P4000008', guess: (sun) => facing.portFront(sun.starboard) },
  PORT_BETA_ROT_4B: { item: 'P6000007', guess: (sun) => facing.portAft(sun.starboard) },
  PORT_BETA_ROT_2B: { item: 'P6000008', guess: (sun) => facing.portFront(sun.starboard) },
  STBD_BETA_ROT_1A: { item: 'S4000007', guess: (sun) => facing.starboardFront(sun.starboard) },
  STBD_BETA_ROT_3A: { item: 'S4000008', guess: (sun) => facing.starboardAft(sun.starboard) },
  STBD_BETA_ROT_3B: { item: 'S6000007', guess: (sun) => facing.starboardFront(sun.starboard) },
  STBD_BETA_ROT_1B: { item: 'S6000008', guess: (sun) => facing.starboardAft(sun.starboard) },
  STBD_TRRJ_GAMMA_ROT: { item: 'S0000001', radiator: true, guess: () => 44.9 },
  PORT_TRRJ_GAMMA_ROT: { item: 'S0000002', radiator: true, guess: () => 39.9 },
};
const CLOCK = 'TIME_000001'; // ticks whenever the feed is alive, even if nothing is turning

// The station loses contact for a few minutes on most orbits. The main joints turn 4 degrees a minute, so
// their readings go stale at once; the others move little, so their last reading beats an estimate for a while.
const LIVE = 2 * 60000, RECENT = 2 * 3600000;

const AXIS = new THREE.Vector3(0, 0, 1);
const turnBetween = (a, b) => ((((b - a) % 360) + 540) % 360) - 180; // the short way round

export function createPanels(station, { onMove, onChange, telemetry, askOrbit, firstOrbit }) {
  const joints = [];
  station.traverse((o) => {
    const plan = JOINTS[o.userData.name];
    if (plan) joints.push({ ...plan, node: o, rest: o.quaternion.clone(), angle: 0, from: 0, to: 0 });
  });
  const jointOf = (object) => {
    for (let o = object; o; o = o.parent) { const j = joints.find((x) => x.node === o); if (j) return j; }
    return null;
  };
  const readings = new Map();
  let orbit = null, asked = false, heard = 0, state = 'waiting', move = null;

  function setAngles(share) {
    for (const j of joints) {
      j.angle = j.from + turnBetween(j.from, j.to) * share;
      j.node.quaternion.copy(j.rest).multiply(new THREE.Quaternion().setFromAxisAngle(AXIS, THREE.MathUtils.degToRad(-j.angle)));
    }
    station.updateMatrixWorld(true);
  }

  function update(now = Date.now()) {
    if (!asked && !heard) return; // still finding out
    const age = now - heard, sun = orbit && sunFromStation(orbit, now);
    for (const j of joints) {
      const reading = readings.get(j.item);
      j.how = reading !== undefined && age < (j.main ? LIVE : RECENT) ? (age < LIVE ? 'live' : 'recent') : sun || j.radiator ? 'estimate' : 'none';
      j.from = j.angle;
      j.to = j.how === 'none' ? 0 : j.how === 'estimate' ? j.guess(sun) : reading;
    }
    const next = joints.some((j) => j.how === 'live') ? 'live' : age < RECENT ? 'recent' : sun ? 'estimate' : 'none';
    const biggest = Math.max(...joints.map((j) => Math.abs(turnBetween(j.from, j.to))));
    if (biggest > 3 && !matchMedia('(prefers-reduced-motion: reduce)').matches) move = { start: performance.now(), ms: 1500 };
    else if (biggest > 0.05) { move = null; setAngles(1); onMove(true); }
    if (next !== state) { state = next; onChange(state); }
  }

  let queued = 0;
  listen([...Object.values(JOINTS).map((j) => j.item), CLOCK], (item, value, time) => {
    if (time > Date.now() + 5 * 60000) return; // a wrong clock somewhere
    readings.set(item, value);
    heard = Math.max(heard, time);
    if (state !== 'live' && !queued) queued = setTimeout(() => { queued = 0; update(); }, 500); // let the first batch arrive
  }, telemetry);
  const refreshOrbit = async (answer = askOrbit()) => { orbit = await answer ?? orbit; asked = true; if (!move) update(); };
  refreshOrbit(firstOrbit);
  setInterval(() => { if (!document.hidden && !move) update(); }, 5000);
  setInterval(() => { if (!document.hidden) refreshOrbit(); }, 3600000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !move) refreshOrbit(); });

  return {
    // Called for every frame while the page is open; moves the joints smoothly to a new pose.
    step(now) {
      if (!move) return;
      const t = Math.min((now - move.start) / move.ms, 1);
      setAngles(t * t * (3 - 2 * t));
      if (t === 1) move = null;
      onMove(t === 1);
    },
    jointOf,
    get state() { return state; },
    get heard() { return heard; },
    joints,
    // What to tell the visitor about a moving part, as [label, "ok" or "limited", explanation].
    explain(object) {
      const j = jointOf(object);
      if (!j?.how) return null;
      const at = heard && new Date(heard).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
      if (j.how === 'live') return ['Live from NASA', 'ok', 'It is turned to match the readings coming from the station now.'];
      if (j.how === 'recent') return ['Last NASA reading', 'ok', `The station is out of contact for the moment, which is normal. This is its angle from ${at}.`];
      if (j.how === 'none') return ['Not positioned', 'limited', 'Neither NASA\'s live readings nor the station\'s orbit could be reached, so it is shown as in NASA\'s 3D file.'];
      if (j.radiator) return ['Last known position', 'limited', `NASA's live readings aren't arriving. This is the angle last reported, on ${LAST_SEEN}. Radiators often stay parked for days at a time.`];
      return ['Estimated', 'limited', j.main
        ? 'NASA\'s live readings aren\'t arriving, so it is turned to follow the Sun, worked out from the station\'s orbit right now.'
        : 'NASA\'s live readings aren\'t arriving, so it is turned to face the Sun, worked out from the station\'s orbit right now. The real wings are sometimes turned partly away on purpose.'];
    },
  };
}
