import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import decoderUrl from 'three/examples/jsm/libs/meshopt_decoder.module.js?url';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { GROUPS, PARTS } from './parts.js';
import { MODULES } from './modules.js';
import { OUTSIDE } from './outside.js';
import { partDetails, experimentDetails, positionNow } from './panel.js';
import { EXPERIMENTS, experimentsAt } from './experiments.js';
import { buildFinder } from './finder.js';
import { addMissingPieces } from './additions.js';
import { createPanels } from './panels.js';
import { getOrbit, groundTrack } from './orbit.js';
import { createEarth } from './earth.js';
import { latestHeadline } from './headline.js';

const FACTS = { ...MODULES, ...OUTSIDE };

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (id) => document.getElementById(id);
const canvas = $('view');

// ---------- Scene (1 unit = 1 metre, +X forward, +Y away from Earth, +Z starboard) ----------
function showProblem(message) {
  $('loading').hidden = false;
  $('loading-bar').hidden = true;
  $('loading-text').textContent = message;
}
function createRenderer() {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    showProblem('This browser can\'t show 3D graphics right now. Turn on hardware acceleration in its settings and restart it, or try another browser.');
    throw error;
  }
}
const renderer = createRenderer();
canvas.addEventListener('webglcontextlost', () => showProblem('The graphics card stopped responding. Refresh this page to start again.'));
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const sun = new THREE.DirectionalLight(0xfff4e2, 2.6);
sun.position.set(60, 90, 70);
const earthshine = new THREE.DirectionalLight(0x8fb4e8, 0.7);
earthshine.position.set(-20, -80, -10);
scene.add(sun, earthshine);

const camera = new THREE.PerspectiveCamera(40, 1, 0.2, 1000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.minDistance = 2;
controls.maxDistance = 400;

// Draw only when something changed, so an idle page doesn't work the graphics card.
let needsDraw = true;
let flight = null;
const draw = () => { needsDraw = true; };
let drawBehind = () => {}; // draws Earth, once it is there
controls.addEventListener('change', draw);
controls.addEventListener('start', () => { flight = null; $('help').hidden = true; });

// Keep the depth range tight around the station; a wide one makes thin solar wings flicker from afar.
const stationSphere = new THREE.Sphere();
function fitDepthRange() {
  const distance = camera.position.distanceTo(stationSphere.center);
  camera.near = Math.max((distance - stationSphere.radius) * 0.9, 0.2);
  camera.far = distance + stationSphere.radius * 1.1;
  camera.updateProjectionMatrix();
}

function tick(now) {
  requestAnimationFrame(tick);
  panels.step(now);
  if (flight) {
    const t = THREE.MathUtils.clamp((now - flight.start) / flight.ms, 0, 1);
    const k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    controls.target.lerpVectors(flight.fromTarget, flight.toTarget, k);
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    shiftView(shift.fromArray([
      THREE.MathUtils.lerp(flight.fromShift.x, flight.toShift.x, k), THREE.MathUtils.lerp(flight.fromShift.y, flight.toShift.y, k),
    ]));
    if (t === 1) flight = null;
    draw();
  }
  controls.enableDamping = !flight; // otherwise leftover spin from a drag bends the flight
  controls.update();
  const moved = needsDraw;
  if (needsDraw) {
    needsDraw = false;
    fitDepthRange();
    renderer.render(scene, camera);
  }
  drawBehind(now, moved);
}

// The part of the page left free by the list and the details panel, in pixels.
function freeSpace() {
  const wide = innerWidth > 760, details = !$('card').hidden && !$('card-details').hidden;
  const left = wide && !$('browse').hidden ? 306 : 0;
  const right = innerWidth > 1000 && details ? 356 : 0;
  const bottom = !wide && details ? $('card').offsetHeight + 8 : 0;
  return {
    width: innerWidth - left - right, height: innerHeight - bottom,
    shift: new THREE.Vector2((right - left) / 2, bottom / 2),
  };
}
// Centre the station in the free space, not behind the panels.
const shift = new THREE.Vector2();
let earth = null;
function shiftView({ x, y }) {
  shift.set(x, y);
  camera.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight);
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  earth?.resize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  const free = freeSpace();
  if (flight) flight.toShift.copy(free.shift);
  shiftView(free.shift);
  draw();
}
addEventListener('resize', resize);
resize();

// Evenly spread directions to look from.
const DIRECTIONS = Array.from({ length: 48 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 48, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
});
const sight = new THREE.Raycaster();
sight.firstHitOnly = true;

// Share of a part that can be seen from a spot, from 0 to 1.
function visibleShare(id, from, points) {
  let seen = 0;
  for (const p of points) {
    sight.set(from, p.clone().sub(from).normalize());
    const hit = sight.intersectObjects(pickable, false)[0];
    if (hit && partOf(hit.object) === id) seen++;
  }
  return seen / points.length;
}

// Many parts are tucked behind others, so look for the angle that shows the most of this one,
// leaning towards the current angle to keep the move short.
function clearestDirection(id, center, distance, current) {
  const points = samplePoints(id);
  let best = current, bestScore = -Infinity;
  for (const d of [current, ...DIRECTIONS]) {
    const share = visibleShare(id, center.clone().addScaledVector(d, distance), points);
    const score = share + 0.12 * d.dot(current);
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best.clone();
}

function samplePoints(id, count = 14) {
  const box = boxOf(id).clone().expandByScalar(0.01), points = [], v = new THREE.Vector3();
  const meshes = partMeshes.get(id);
  const total = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  const step = Math.max(1, Math.floor(total / 400));
  for (const m of meshes) {
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (box.containsPoint(v)) points.push(v.clone());
    }
  }
  const stride = Math.max(1, points.length / count);
  return Array.from({ length: Math.min(count, points.length) }, (_, i) => points[Math.floor(i * stride)]);
}

function flyTo(box, { direction, id } = {}) {
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const free = freeSpace();
  const fit = Math.min(free.width, free.height) / innerHeight;
  const distance = Math.max((sphere.radius / Math.sin(halfFov) / fit) * 1.05, controls.minDistance * 1.5);
  const current = camera.position.clone().sub(controls.target).normalize();
  const dir = id ? clearestDirection(id, sphere.center, distance, current) : direction.clone().normalize();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  flight = {
    start: performance.now(), ms: reduced ? 1 : 900,
    fromTarget: controls.target.clone(), toTarget: sphere.center.clone(),
    fromPos: camera.position.clone(), toPos: sphere.center.clone().addScaledVector(dir, distance),
    fromShift: shift.clone(), toShift: free.shift,
  };
}

// ---------- Parts ----------
const partObjects = new Map(); // part id -> Object3D
const partMeshes = new Map(); // part id -> meshes that belong to it and not to a smaller part
const partBoxes = new Map(); // part id -> box used to frame it
const pickable = [];
let station;
let hovered = null;
let selected = null; // the part shown in the panel
let lit = []; // parts glowing: the selected one, or everywhere the selected experiment is
let finder;
let panels; // solar wings and radiators
let indexed = false; // true once every surface is indexed; finding the best angle is far too slow before that
let flyWhenIndexed = false;

const partOf = (object) => {
  for (let o = object; o; o = o.parent) if (PARTS.has(o.userData.name)) return o.userData.name;
  return null;
};

function setUpParts(root) {
  const meshes = [];
  let bodies = {};
  root.traverse((o) => {
    const id = o.userData.name;
    if (PARTS.has(id) && !partObjects.has(id)) { partObjects.set(id, o); partMeshes.set(id, []); }
    if (o.userData.bodies) bodies = o.userData.bodies; // boxes measured by scripts/build-model.mjs
    if (o.isMesh) meshes.push(o);
  });
  const copies = new Map(); // each part gets its own materials so it can light up alone
  for (const mesh of meshes) {
    const id = partOf(mesh);
    const key = `${id}|${mesh.material.uuid}`;
    if (!copies.has(key)) {
      const m = mesh.material.clone();
      m.userData.emissive = m.emissive.clone();
      m.userData.emissiveIntensity = m.emissiveIntensity;
      copies.set(key, m);
    }
    mesh.material = copies.get(key);
    pickable.push(mesh);
    if (id) partMeshes.get(id).push(mesh);
  }
  for (const [id, list] of partMeshes) {
    const b = bodies[id];
    partBoxes.set(id, b
      ? new THREE.Box3(new THREE.Vector3(...b.slice(0, 3)), new THREE.Vector3(...b.slice(3)))
      : list.reduce((box, m) => box.expandByObject(m), new THREE.Box3()));
  }
}

// The wings and radiators turn, so the boxes used to frame them have to follow.
const movingBoxes = []; // [part id, its joint, its box relative to that joint]
function rememberMovingBoxes() {
  for (const [id, object] of partObjects) {
    const joint = panels.jointOf(object)?.node;
    if (joint) movingBoxes.push([id, joint, joint.matrixWorld.clone().invert(), partBoxes.get(id).clone()]);
  }
}
function followPanels(settled) {
  new THREE.Box3().setFromObject(station).getBoundingSphere(stationSphere);
  if (settled) {
    for (const [id, joint, back, box] of movingBoxes) {
      partBoxes.get(id).copy(box).applyMatrix4(new THREE.Matrix4().multiplyMatrices(joint.matrixWorld, back));
    }
  }
  draw();
}

const WINGS = {
  live: 'Solar wings: live from NASA', recent: 'Solar wings: last NASA reading',
  estimate: 'Solar wings: estimated from the Sun', none: 'Solar wings: position not available',
};
const positionBox = document.createElement('div'); // stays in the open panel, so it can change while you read
function showPositions(state) {
  $('wings').textContent = WINGS[state];
  $('wings').hidden = false;
  fillPosition();
}
function fillPosition() {
  positionBox.replaceChildren(...positionNow(selected && panels?.explain(partObjects.get(selected))));
}

async function showHeadline() {
  if (document.hidden && $('headline').textContent) return;
  try {
    const post = await latestHeadline(testSetting('news'));
    if (!post) return;
    $('headline').textContent = post.title;
    $('headline').href = post.url;
    $('headline-date').textContent = `NASA station blog, ${post.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
    $('news').hidden = false;
  } catch (error) {
    console.info('No headline:', error.message); // the page works fine without it
  }
}

// Lets tests on this computer stand in for the outside services. Not part of the published site.
const testSetting = (name) => (import.meta.env.DEV && new URLSearchParams(location.search).get(name)) || undefined;

// Long jobs are done in short slices, so the page keeps responding.
const breathe = () => new Promise((resolve) => { setTimeout(resolve, 0); });
async function inSlices(items, work, onProgress) {
  let sliceStart = performance.now();
  for (let i = 0; i < items.length; i++) {
    work(items[i]);
    if (performance.now() - sliceStart > 30) {
      onProgress?.((i + 1) / items.length);
      await breathe();
      sliceStart = performance.now();
    }
  }
}

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
const texturesOf = (meshes) => [...new Set(meshes.flatMap((m) => MAPS.map((k) => m.material[k]).filter(Boolean)))];

const HOVER = new THREE.Color(0x3a2c12);
const SELECT = new THREE.Color(0x8a5a10);
function paint(id) {
  if (!id) return;
  const color = lit.includes(id) ? SELECT : id === hovered ? HOVER : null;
  for (const { material: m } of partMeshes.get(id)) {
    m.emissive.copy(color ?? m.userData.emissive);
    m.emissiveIntensity = color ? 1 : m.userData.emissiveIntensity;
  }
  draw();
}

function hover(id) {
  if (id === hovered) return;
  const old = hovered;
  hovered = id;
  paint(old);
  paint(id);
  listButtons.get(old)?.classList.remove('hovered');
  listButtons.get(id)?.classList.add('hovered');
  canvas.classList.toggle('over-part', !!id);
}

function light(ids) {
  const old = lit;
  lit = ids;
  for (const id of new Set([...old, ...ids])) paint(id);
}

function showCard(name, role, group, details) {
  $('help').hidden = true;
  $('card').hidden = false;
  $('card-name').textContent = name;
  $('card-role').textContent = role;
  $('card-group').textContent = group;
  $('card-details').hidden = !details.length;
  $('card-details').replaceChildren(...details);
  $('card-details').scrollTop = 0;
}

function select(id, { fly = false } = {}) {
  listButtons.get(selected)?.setAttribute('aria-current', 'false');
  finder?.mark(null);
  selected = id;
  light(id ? [id] : []);
  flyWhenIndexed = false;
  if (!id) { $('card').hidden = true; return; }
  const part = PARTS.get(id), facts = FACTS[id];
  showCard(part.name, part.role, part.group, facts ? partDetails(facts, experimentsAt(id), (e) => selectExperiment(e, { fly: true }), positionBox) : []);
  fillPosition();
  const button = listButtons.get(id);
  button.setAttribute('aria-current', 'true');
  button.scrollIntoView({ block: 'nearest' });
  flyWhenIndexed = fly && !indexed;
  if (fly && indexed) flyTo(boxOf(id), { id });
}

function selectExperiment(id, { fly = false } = {}) {
  const e = EXPERIMENTS.get(id), places = e.where.filter((p) => partMeshes.get(p)?.length);
  select(null);
  light(places);
  showCard(e.name, e.what, e.topic, experimentDetails(e, {
    nameOf: (p) => PARTS.get(p).name, stateOf: (p) => FACTS[p]?.label ?? '', onPart: (p) => select(p, { fly: true }),
  }));
  finder.mark(id)?.scrollIntoView({ block: 'nearest' });
  selected = places[0] ?? null; // the camera goes to the first place
  flyWhenIndexed = fly && !indexed && !!selected;
  if (fly && indexed && selected) flyTo(boxOf(selected), { id: selected });
}

// On a phone the list covers the station, so put it away once something is chosen from it.
function choose(show) {
  show();
  if (innerWidth <= 760) { showList(false); $('toggle-list').focus(); }
}

// Main body only when there is one; cables and cameras can stretch far beyond it.
const boxOf = (id) => partBoxes.get(id);

// ---------- Mouse and touch ----------
const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
const pointer = new THREE.Vector2();
function pick(event) {
  pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pickable, false)[0];
  return hit ? partOf(hit.object) : null;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; $('tip').hidden = true; });
canvas.addEventListener('pointermove', (e) => {
  if (!indexed || e.buttons || e.pointerType === 'touch') return;
  const id = pick(e);
  hover(id);
  const tip = $('tip');
  tip.hidden = !id;
  if (id) {
    tip.textContent = PARTS.get(id).name;
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
    tip.style.transform = `translate(${x}px, ${Math.max(e.clientY - 34, 8)}px)`;
  }
});
canvas.addEventListener('pointerleave', () => { hover(null); $('tip').hidden = true; });
canvas.addEventListener('pointerup', (e) => {
  // A press that moved was a rotation, not a click.
  if (down && e.button === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) select(pick(e));
  down = null;
});
canvas.addEventListener('dblclick', (e) => { const id = pick(e); if (id) select(id, { fly: true }); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.target.closest?.('input, select')) select(null); });

// ---------- List ----------
const listButtons = new Map();
function buildList() {
  for (const group of GROUPS) {
    const ids = Object.keys(group.parts).filter((id) => partMeshes.get(id)?.length);
    if (!ids.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = group.title;
    const ul = document.createElement('ul');
    for (const id of ids) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = PARTS.get(id).name;
      button.addEventListener('click', () => choose(() => select(id, { fly: true })));
      button.addEventListener('pointerenter', () => hover(id));
      button.addEventListener('pointerleave', () => hover(null));
      listButtons.set(id, button);
      const li = document.createElement('li');
      li.append(button);
      ul.append(li);
    }
    $('list').append(heading, ul);
  }
}
function showList(show) {
  $('browse').hidden = !show;
  $('toggle-list').textContent = show ? 'Hide list' : 'Show list';
  $('toggle-list').setAttribute('aria-expanded', String(show));
  resize();
}
$('toggle-list').addEventListener('click', () => showList($('browse').hidden));
if (innerWidth <= 760) showList(false);

function showTab(experiments) {
  $('list').hidden = experiments;
  $('finder').hidden = !experiments;
  $('tab-parts').setAttribute('aria-pressed', String(!experiments));
  $('tab-experiments').setAttribute('aria-pressed', String(experiments));
}
$('tab-parts').addEventListener('click', () => showTab(false));
$('tab-experiments').addEventListener('click', () => showTab(true));

const wholeStation = () => flyTo(new THREE.Box3().setFromObject(station), { direction: new THREE.Vector3(0.72, 0.7, 0.2) });
$('reset').addEventListener('click', () => { select(null); wholeStation(); });
$('card-close').addEventListener('click', () => select(null));

// ---------- Earth ----------
let orbit = null; // the newest orbit data
let earthOn = true;
try { earthOn = localStorage.getItem('iss-earth') !== 'off'; } catch { /* private browsing */ }

async function startEarth() {
  try {
    earth = createEarth($('earth'));
    resize();
    await earth.load();
  } catch (error) {
    console.info('No Earth:', error.message); // the station works fine without it
    earth = null;
    return;
  }
  // The ground drifts by all the time, so draw it steadily, but gently.
  const pause = matchMedia('(prefers-reduced-motion: reduce)').matches ? 2000 : 30;
  let last = -Infinity;
  drawBehind = (now, moved) => {
    if (!earthOn || !orbit || (!moved && now - last < pause)) return;
    last = now;
    earth.draw(orbit, Date.now(), camera);
  };
  showEarth(earthOn);
}
function showEarth(on) {
  earthOn = on;
  const possible = !!orbit && !!earth?.ready;
  $('earth').classList.toggle('shown', on && possible);
  $('toggle-earth').hidden = !possible;
  $('toggle-earth').textContent = on ? 'Hide Earth' : 'Show Earth';
  draw();
}
$('toggle-earth').addEventListener('click', () => {
  showEarth(!earthOn);
  try { localStorage.setItem('iss-earth', earthOn ? 'on' : 'off'); } catch { /* private browsing */ }
});

let placeAt = null;
async function tellPlace() {
  if (document.hidden || !orbit) return;
  placeAt ??= (await import('./places.js')).placeAt;
  const { latitude, longitude, height, sunlit } = groundTrack(orbit, Date.now());
  const place = placeAt(latitude, longitude);
  const where = place ? `${place.near ? 'Near' : 'Over'} ${place.name}`
    : `At ${Math.abs(latitude).toFixed(0)}°${latitude < 0 ? 'S' : 'N'} ${Math.abs(longitude).toFixed(0)}°${longitude < 0 ? 'W' : 'E'}`;
  $('place').textContent = `${where}, about ${Math.round(height / 10) * 10} km up, in ${sunlit ? 'sunlight' : 'Earth\'s shadow'}`;
  $('place').hidden = false;
}

// ---------- Load ----------
function progress(text, share) {
  $('loading-text').textContent = text;
  if (share === undefined) $('loading-bar').removeAttribute('value');
  else $('loading-bar').value = share;
}

async function load() {
  progress('Downloading the station', 0);
  // Loaded as is: its workers look up functions by name, and the build would rename them.
  const { MeshoptDecoder } = await import(/* @vite-ignore */ decoderUrl);
  MeshoptDecoder.useWorkers?.(Math.min(4, navigator.hardwareConcurrency || 2)); // unpack off the main thread
  const file = (import.meta.env.DEV && new URLSearchParams(location.search).get('model')) || 'iss';
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(
    `${import.meta.env.BASE_URL}models/${file}.glb`,
    (e) => {
      if (e.total && e.loaded < e.total) progress('Downloading the station', e.loaded / e.total);
      else progress('Unpacking the station');
    },
  );
  station = gltf.scene;
  addMissingPieces(station);
  station.updateMatrixWorld(true);
  new THREE.Box3().setFromObject(station).getBoundingSphere(stationSphere);
  setUpParts(station);
  const telemetry = testSetting('telemetry');
  panels = createPanels(station, {
    onMove: followPanels, onChange: showPositions,
    telemetry: telemetry && { server: telemetry }, askOrbit, firstOrbit,
  });
  rememberMovingBoxes();
  await inSlices(texturesOf(pickable), (t) => renderer.initTexture(t), (share) => progress('Preparing surfaces', share));
  progress('Preparing lighting', 0);
  await breathe();
  scene.add(station);
  // Asking for a shader's inputs makes the browser finish it now, one at a time, not all at once later.
  const finished = new Set();
  await inSlices(pickable, (mesh) => {
    renderer.compile(mesh, camera, scene);
    const program = renderer.properties.get(mesh.material).currentProgram;
    if (program && !finished.has(program)) { finished.add(program); program.getUniforms(); }
  }, (share) => progress('Preparing lighting', share));
  buildList();
  finder = buildFinder({ onPick: (id) => choose(() => selectExperiment(id, { fly: true })), onHover: hover });
  wholeStation();
  flight.ms = 1;
  $('loading').hidden = true;
  requestAnimationFrame(tick);
  await breathe();
  // Makes clicking fast. Until it is done, a click opens the panel and the camera follows later.
  await inSlices(pickable, (mesh) => mesh.geometry.computeBoundsTree());
  indexed = true;
  startEarth();
  if (flyWhenIndexed) flyTo(boxOf(selected), { id: selected });
  flyWhenIndexed = false;
}

// The orbit service can take a few seconds, so ask while the station downloads.
const orbitSource = testSetting('orbit');
async function askOrbit() {
  const had = orbit;
  orbit = await getOrbit(orbitSource && [orbitSource]) ?? orbit;
  if (!had && orbit) { showEarth(earthOn); tellPlace().catch(console.info); }
  if (!orbit) {
    $('place').textContent = 'Earth not shown: the station\'s orbit couldn\'t be reached';
    $('place').hidden = false;
  }
  return orbit;
}
const firstOrbit = askOrbit();
setInterval(() => tellPlace().catch(console.info), 5000);
showHeadline();
setInterval(showHeadline, 3600000);
load().catch((error) => {
  console.error(error);
  showProblem('The station model could not be loaded. Refresh this page to try again. If that doesn\'t help, run "npm run model" in the project folder.');
});

if (import.meta.env.DEV) {
  window.iss = { THREE, scene, camera, controls, renderer, partObjects, partMeshes, select, selectExperiment, EXPERIMENTS, lit: () => lit, flyTo, boxOf, pick, PARTS, FACTS, freeSpace, draw, visibleShare, samplePoints, flightTarget: () => flight, panels: () => panels, station: () => station, earth: () => earth, orbit: () => orbit };
}
