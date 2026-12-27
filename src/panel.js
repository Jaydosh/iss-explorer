// Builds the details shown for a part (facts in modules.js and outside.js) or an experiment.
import { CHECKED } from './modules.js';
import { CREW, POSTS_FROM } from './experiments.js';

export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const number = (value, digits = 0) => value.toLocaleString('en-US', { maximumFractionDigits: digits });
const metres = (m) => `${number(m, 2)} m (${number(m * 3.28084, 1)} ft)`;

function facts(m) {
  const rows = [
    ['Crew', m.crew],
    ['Where', m.location],
    ['Launched', m.launched && `${m.launched}, on ${m.vehicle}`],
    [m.attachedLabel ?? 'Attached', m.attached],
    ['Leaves', m.leaves],
    ['Built by', m.builder],
    ['Size', m.size],
    [m.lengthLabel ?? 'Length', m.length && metres(m.length)],
    ['Diameter', m.diameter && (m.narrow ? `${metres(m.diameter)} at the wide end, ${metres(m.narrow)} at the narrow end` : metres(m.diameter))],
    ['Width with solar wings', m.span && metres(m.span)],
    ['Mass', m.mass && `${number(m.mass)} kg (${number(Math.round(m.mass * 0.220462) * 10)} lb)`],
    ['Volume inside', m.volume && `${number(m.volume, 1)} m³ (${number(m.volume * 35.3147)} cu ft)`],
  ];
  const list = el('dl');
  for (const [name, value] of rows) if (value) list.append(el('dt', name), el('dd', value));
  return list;
}

function link(title, url) {
  const node = el('a', title);
  node.href = url;
  node.target = '_blank';
  node.rel = 'noopener';
  return node;
}

function sources(m) {
  const list = el('ul');
  for (const [title, url] of m.sources) {
    const item = el('li');
    item.append(link(title, url));
    list.append(item);
  }
  return list;
}

// A source with its date, such as "NASA record: EMIT, updated May 2, 2026".
function dated({ title, url, date }) {
  const line = el('p', '', 'small');
  line.append(link(title, url), `, ${date}`);
  return line;
}

function jump(name, note, onClick) {
  const button = el('button');
  button.type = 'button';
  button.append(el('span', name), el('small', note));
  button.addEventListener('click', onClick);
  const item = el('li');
  item.append(button);
  return item;
}

const SURE = { confirmed: 'Confirmed', likely: 'Likely', unknown: 'Location unknown' };

// The experiments in a part, folded away because some modules have dozens.
function experimentsHere(experiments, onExperiment) {
  const box = el('details', '', 'jumps');
  const list = el('ul');
  list.append(...experiments.map((e) => jump(e.name, `Location ${SURE[e.sure].toLowerCase()}`, () => onExperiment(e.id))));
  box.append(el('summary', `Experiments here (${experiments.length})`), list);
  return box;
}

export function experimentDetails(e, { nameOf, stateOf, onPart }) {
  const places = el('ul', '', 'jumps');
  places.append(...e.where.map((id) => jump(nameOf(id), stateOf(id), () => onPart(id))));
  const about = el('dl');
  for (const [name, value] of [['NASA\'s name for it', e.code === e.title ? e.code : `${e.title} (${e.code})`], ['Agency', e.agency], ['Topic', e.topic]]) {
    if (value) about.append(el('dt', name), el('dd', value));
  }
  return [
    ...(e.ended ? [el('p', 'Finished or sent home', 'state limited'), el('p', e.ended)] : []),
    el('h3', 'Where it is'),
    el('p', SURE[e.sure], `state ${e.sure === 'confirmed' ? 'ok' : 'limited'}`),
    ...(e.where.length ? [places] : []),
    el('p', e.why),
    ...(e.placeSource ? [dated(e.placeSource)] : []),
    ...(e.paused ? [el('p', 'It may be paused: NASA powered down nonessential equipment in this module after a cooling loop failed.'), dated(e.paused)] : []),
    el('h3', 'Latest NASA news'),
    ...(e.seen ? [dated(e.seen)] : [el('p', `None of NASA's daily station posts since ${POSTS_FROM} links to it. It may be running quietly, finished or not yet aboard.`)]),
    el('h3', 'About'),
    about,
    el('p', e.listed ? `NASA lists it for Expedition ${CREW}, the current crew. That means planned for this crew, not always running today.`
      : e.unlisted, 'small'),
    ...(e.record ? [dated(e.record)] : []),
  ];
}

// Where a turning part gets its angle from: [label, "ok" or "limited", explanation].
export function positionNow(info) {
  if (!info) return [];
  const [label, state, why] = info;
  return [el('h3', 'Position now'), el('p', label, `state ${state}`), el('p', why)];
}

export function partDetails(m, experiments = [], onExperiment, position) {
  return [
    el('p', m.purpose),
    el('h3', 'Status'),
    el('p', m.label, `state ${m.state}`),
    el('p', m.status),
    el('p', `Checked ${m.checked ?? CHECKED}`, 'small'),
    ...(position ? [position] : []),
    facts(m),
    ...(m.note ? [el('p', m.note, 'small')] : []),
    ...(experiments.length ? [experimentsHere(experiments, onExperiment)] : []),
    el('h3', 'Sources'),
    sources(m),
  ];
}
