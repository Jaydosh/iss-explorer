// The searchable experiment list in the sidebar.
import { EXPERIMENTS, CREW, LIST_UPDATED } from './experiments.js';
import { PARTS } from './parts.js';
import { el } from './panel.js';

const $ = (id) => document.getElementById(id);
const NO_PLACE = 'Location unknown or not fixed';

export function buildFinder({ onPick, onHover }) {
  const all = [...EXPERIMENTS.values()].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const topics = [...new Set(all.map((e) => e.topic))].sort();
  $('topic').append(...topics.map((t) => new Option(t, t)));
  $('updated').textContent = `NASA's list, updated ${LIST_UPDATED}`;
  let current = null;

  function row(e, place) {
    const button = el('button');
    button.type = 'button';
    button.dataset.experiment = e.id;
    button.append(el('span', e.name), el('small', e.code));
    button.setAttribute('aria-current', String(e.id === current));
    button.addEventListener('click', () => onPick(e.id));
    button.addEventListener('pointerenter', () => onHover(place));
    button.addEventListener('pointerleave', () => onHover(null));
    const item = el('li');
    item.append(button);
    return item;
  }

  function show() {
    const words = $('search').value.toLowerCase().split(/\s+/).filter(Boolean);
    const topic = $('topic').value, sure = $('sure').value;
    const found = all.filter((e) => (!topic || e.topic === topic) && (!sure || e.sure === sure) && words.every((w) => e.text.includes(w)));
    const nodes = [];
    for (const place of [...PARTS.keys(), null]) {
      const here = found.filter((e) => (place ? e.where.includes(place) : !e.where.length));
      if (!here.length) continue;
      const list = el('ul');
      list.append(...here.map((e) => row(e, place)));
      nodes.push(el('h3', `${place ? PARTS.get(place).name : NO_PLACE} (${here.length})`), list);
    }
    $('results').replaceChildren(...nodes);
    $('results').scrollTop = 0;
    $('found').textContent = found.length === all.length ? `${all.length} for Expedition ${CREW}`
      : found.length ? `${found.length} of ${all.length} match` : 'Nothing matches. Try fewer words or another filter.';
  }
  for (const id of ['search', 'topic', 'sure']) $(id).addEventListener('input', show);
  show();

  return {
    mark(id) {
      current = id;
      let first = null;
      for (const button of $('results').querySelectorAll('button')) {
        const on = button.dataset.experiment === id;
        button.setAttribute('aria-current', String(on));
        if (on) first ??= button;
      }
      return first;
    },
  };
}
