'use strict';

const data = window.dungeonGuide;
const byId = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const map = byId('dungeon-map');
const floorButtons = new Map();
const listButtons = new Map();
let currentFloor = 0;
let selected;

function svg(tag, attributes, parent) {
  const element = document.createElementNS(svgNS, tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  parent.append(element);
  return element;
}

function selectStop(stop) {
  selected = stop;
  if (stop.floor !== currentFloor) currentFloor = stop.floor;
  byId(stop.kind + '-detail').textContent = stop.title + ' — ' + stop.note;
  listButtons.forEach((button, other) => button.setAttribute('aria-current', String(other === stop)));
  drawMap();
}

function drawMap() {
  const floor = data.floors[currentFloor];
  const width = 800;
  const height = Math.round(width * floor.height / floor.width);
  map.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  const bounds = map.getBoundingClientRect();
  const scale = Math.min(bounds.width / width, bounds.height / height);
  const pinScale = Math.max(1, 0.82 / scale);
  const xPosition = x => x * width / 100;
  const yPosition = y => y * height / 100;
  byId('map-drawing').replaceChildren();
  const drawing = byId('map-drawing');
  const fallback = svg('text', { x: width / 2, y: 25, class: 'map-note' }, drawing);
  fallback.textContent = 'Map artwork could not load';
  const art = svg('image', { href: floor.art, width, height }, drawing);
  art.addEventListener('load', () => fallback.remove(), { once: true });
  const route = svg('g', { 'aria-hidden': 'true' }, drawing);
  if (byId('route-toggle').getAttribute('aria-pressed') === 'true') {
    for (const [index, points] of floor.paths.entries()) {
      const d = points.map(([x, y], point) => (point ? 'L' : 'M') + xPosition(x) + ',' + yPosition(y)).join(' ');
      const suffix = index ? ' detour' : '';
      svg('path', { d, class: 'route-outline' + suffix }, route);
      const line = svg('path', { d, class: 'route-line' + suffix }, route);
      if (!index) {
        const length = line.getTotalLength();
        for (let distance = 90; distance < length - 20; distance += 112) {
          const point = line.getPointAtLength(distance);
          const ahead = line.getPointAtLength(distance + 3);
          const angle = Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180 / Math.PI;
          svg('path', {
            d: 'M -5 -4 L 1 0 L -5 4', fill: 'none', stroke: '#edfff6', 'stroke-width': 1.9,
            'stroke-linecap': 'round', 'stroke-linejoin': 'round',
            transform: 'translate(' + point.x + ' ' + point.y + ') rotate(' + angle + ') scale(' + pinScale + ')'
          }, route);
        }
      }
    }
  }
  for (const stop of data.stops.filter(stop => stop.floor === currentFloor && stop.x !== null)) {
    if (stop.kind === 'quest' && byId('quest-toggle').getAttribute('aria-pressed') === 'false') continue;
    const pin = svg('g', {
      transform: 'translate(' + xPosition(stop.x) + ' ' + yPosition(stop.y) + ') scale(' + pinScale + ')',
      class: 'marker' + (stop === selected ? ' selected' : ''),
      role: 'button', tabindex: 0, 'aria-label': stop.title
    }, drawing);
    const fill = stop.kind === 'quest' ? '#ffcb66' : '#57ffcd';
    if (stop.kind === 'quest') {
      svg('rect', { x: -11, y: -11, width: 22, height: 22, rx: 3, fill, class: 'shape' }, pin);
    } else {
      svg('circle', { r: 12, fill, class: 'shape' }, pin);
    }
    svg('text', {}, pin).textContent = stop.pin;
    const activate = () => {
      selectStop(stop);
      if (document.activeElement === document.body) {
        listButtons.get(stop)?.focus({ preventScroll: true });
      }
    };
    pin.addEventListener('click', activate);
    pin.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  }
  floorButtons.forEach((button, number) => button.setAttribute('aria-pressed', String(number === currentFloor)));
}

data.floors.forEach((floor, number) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = floor.label;
  button.addEventListener('click', () => { currentFloor = number; drawMap(); });
  byId('floors').append(button);
  floorButtons.set(number, button);
});
byId('floors').hidden = data.floors.length === 1;

for (const stop of data.stops) {
  if (stop.alt) continue;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'spot';
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = stop.pin;
  button.append(badge, stop.title);
  button.addEventListener('click', () => {
    if (stop.kind === 'quest') byId('quest-toggle').setAttribute('aria-pressed', 'true');
    selectStop(stop);
  });
  byId(stop.kind + '-list').append(button);
  listButtons.set(stop, button);
}

for (const id of ['route-toggle', 'quest-toggle']) {
  byId(id).addEventListener('click', event => {
    const button = event.currentTarget;
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') === 'false'));
    drawMap();
  });
}

for (const button of document.querySelectorAll('.waypoint button')) {
  button.addEventListener('click', async () => {
    const command = button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(command.textContent);
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(command);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Selected';
    }
  });
}
drawMap();
new ResizeObserver(drawMap).observe(map);
