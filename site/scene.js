const stage = $('#stage'),
  world = $('#world'),
  walker = $('#walker');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const worldSize = { w: 1536, h: 1024 };
const player = { x: 778, y: 552 };
const camera = { x: 0, y: 0, scale: 1 };
let nearby,
  currentArea,
  routePoints = [],
  frame = 0,
  last = 0,
  walkingDistance = 0,
  facing = 'down',
  lastPose = '';
const heldKeys = new Set(),
  touches = new Map();
const directions = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const movementKeys = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right'
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const objects = {
  stars: [784, 377, 78, 67],
  meals: [305, 345, 183, 112],
  diary: [1286, 399, 170, 112],
  booking: [1100, 149, 115, 65],
  ideas: [381, 648, 35, 62]
};
const destinations = [...places, ...stations];
const markers = new Map();
const stationObjects = new Map();
paintDetailIcons($('#wardrobe-button'));
for (const place of destinations) {
  const spot = landmarks[place.id];
  const marker = document.createElement('button');
  marker.className = 'landmark';
  marker.type = 'button';
  marker.dataset.place = place.id;
  marker.setAttribute('aria-label', `走向${place.name}，${place.use}`);
  marker.style.left = spot.label[0] + 'px';
  marker.style.top = spot.label[1] + 'px';
  marker.style.setProperty('--accent', place.accent);
  marker.innerHTML = `<span class="mark-symbol">${spot.symbol}</span><span>${place.name}</span>`;
  marker.onclick = () => approach(place);
  if (place.station) stationObjects.set(spot, addStationObject(place, spot, () => approach(place)));
  $('#landmarks').append(marker);
  markers.set(place.id, marker);
  const dot = document.createElement('i');
  dot.style.cssText = `left:${(spot.x / worldSize.w) * 100}%;top:${(spot.y / worldSize.h) * 100}%;--accent:${place.accent}`;
  $('#mini-marks').append(dot);
}
for (let i = 0; i < 23; i++) {
  const light = document.createElement('i');
  light.style.cssText = `left:${8 + ((i * 47) % 87)}%;top:${34 + ((i * 19) % 57)}%;animation-delay:-${i % 6}s;animation-duration:${3 + (i % 5)}s;`;
  $('#fireflies').append(light);
}
function inRange(id) {
  return distance(player, landmarks[id]) < 75;
}
function updateLocation() {
  const nearest = destinations.reduce((a, b) =>
    distance(player, landmarks[a.id]) <= distance(player, landmarks[b.id])
      ? a
      : b
  );
  const close = inRange(nearest.id) ? nearest : null;
  const current =
    distance(player, landmarks[nearest.id]) < 180 ? nearest : null;
  if (current !== currentArea) {
    $('#location-name').textContent = current?.name || '森林步道';
    $('#location-desc').textContent = current
      ? landmarks[current.id].description
      : '沿步道走到發光的地標旁，與景觀互動。';
    currentArea = current;
  }
  if (nearby !== close) {
    nearby = close;
    const interact = $('#interact');
    interact.hidden = !nearby;
    if (nearby)
      interact.querySelector('span').textContent = '進入' + nearby.name;
    for (const [id, marker] of markers)
      marker.classList.toggle('near', id === nearby?.id);
    for (const [spot, station] of stationObjects)
      station.classList.toggle('near', spot === landmarks[nearby?.id]);
  }
}
// Mobile cameras cannot see both verges at once. Keep the original walk-to
// button reachable as an edge sign until its station comes into view.
function positionStationSign(marker, spot, width, height, rows) {
  const [x, y] = spot.label;
  const sx = (x - camera.x) * camera.scale;
  const margin = marker.dataset.place === 'board' ? 59 : 52;
  const portrait = width < height && height >= 560;
  const side = portrait && sx < margin ? 'left' : portrait && sx > width - margin ? 'right' : '';
  if (side) {
    const edge = side === 'left' ? margin : width - margin;
    const row = rows[side]++;
    marker.style.left = camera.x + edge / camera.scale + 'px';
    marker.style.top = camera.y + (height * .61 + row * 42) / camera.scale + 'px';
    marker.dataset.edge = side;
  } else if (marker.dataset.edge) {
    delete marker.dataset.edge;
    marker.style.left = x + 'px';
    marker.style.top = y + 'px';
  }
}
function paint(animate = false, snap = false) {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  const scale = camera.scale;
  const vw = w / scale,
    vh = h / scale;
  // In reduced-motion mode, keep the camera still until the traveller nears an edge.
  const quietCamera = reduced.matches && !snap;
  const x = quietCamera
    ? clamp(camera.x, player.x - vw * 0.74, player.x - vw * 0.26)
    : player.x - vw * 0.5;
  // Keep the distant valley in view at the starting point. Short landscapes
  // need extra ground below the traveller for both the stalls and controls.
  const anchor = h < 540 ? vh * 0.56 : Math.max(vh * 0.61, Math.min(555, vh * 0.69));
  const y = quietCamera
    ? clamp(camera.y, player.y - vh * 0.76, player.y - vh * 0.3)
    : player.y - anchor;
  const tx = clamp(x, 0, worldSize.w - vw);
  const ty = clamp(y, 0, worldSize.h - vh);
  const blend = snap || reduced.matches ? 1 : 0.22;
  camera.x += (tx - camera.x) * blend;
  camera.y += (ty - camera.y) * blend;
  world.style.transform = `translate(${-camera.x * scale}px,${-camera.y * scale}px) scale(${scale})`;
  const rows = { left: 0, right: 0 };
  for (const [spot, station] of stationObjects) {
    station.classList.toggle('in-front', player.y < spot.base - 12);
    const behind = player.y < spot.base - 12 && player.y > spot.base - spot.height &&
      Math.abs(player.x - spot.label[0]) < spot.radius + 8;
    station.classList.toggle('occluding', behind);
    const marker = markers.get(station.dataset.station);
    marker.classList.toggle('occluding', behind);
    positionStationSign(marker, spot, w, h, rows);
  }
  world.style.setProperty(
    '--leaf-x',
    reduced.matches ? '0px' : (160 - camera.x) * 0.014 + 'px'
  );
  world.style.setProperty(
    '--leaf-y',
    reduced.matches ? '0px' : (80 - camera.y) * 0.018 + 'px'
  );
  walker.style.left = player.x + 'px';
  walker.style.top = player.y + 'px';
  walker.style.setProperty(
    '--depth',
    clamp(0.8 + (player.y - 190) / 1450, 0.8, 1.32)
  );
  const step =
    animate && !reduced.matches
      ? 1 + (Math.floor(walkingDistance / 13) % 2)
      : 0;
  const outfit = world.dataset.outfit || 'traveler';
  const pose = facing + step + outfit + world.dataset.accessory;
  if (lastPose !== pose) {
    paintTraveler(walker.querySelector('canvas'), facing, step, outfit, world.dataset.accessory);
    lastPose = pose;
  }
  $('#mini-player').style.left = (player.x / worldSize.w) * 100 + '%';
  $('#mini-player').style.top = (player.y / worldSize.h) * 100 + '%';
  updateLocation();
  return Math.abs(camera.x - tx) + Math.abs(camera.y - ty) > 0.35;
}
function resize() {
  camera.scale = Math.max(
    (stage.clientWidth / worldSize.w) * 1.06,
    (stage.clientHeight / worldSize.h) * 1.035,
    0.71
  );
  world.style.setProperty('--unscale', 1 / camera.scale);
  paint(false, true);
}
function start() {
  if (!frame && !sheet.open && !modal.open) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function clearTarget() {
  routePoints = [];
  $('#destination').hidden = true;
}
function stop() {
  heldKeys.clear();
  touches.clear();
  clearTarget();
  cancelAnimationFrame(frame);
  frame = 0;
  document
    .querySelectorAll('#touch-pad .pressed')
    .forEach((b) => b.classList.remove('pressed'));
  paint(false, true);
}
function gotoPoint(point) {
  routePoints = findPath(player, point);
  if (!routePoints.length) return;
  const end = routePoints[routePoints.length - 1],
    marker = $('#destination');
  marker.style.left = end.x + 'px';
  marker.style.top = end.y + 'px';
  marker.hidden = false;
  stage.focus({ preventScroll: true });
  start();
}
function approach(place) {
  if (inRange(place.id)) enterDestination(place);
  else gotoPoint(landmarks[place.id]);
}
function enterDestination(place) {
  if (place.station) {
    stop();
    place.open();
    if (reduced.matches) return;
    const source = stationObjects.get(landmarks[place.id]).getBoundingClientRect();
    const target = modal.getBoundingClientRect();
    const x = source.left + source.width / 2 - target.left;
    const y = source.top + source.height / 2 - target.top;
    modal.animate([
      { opacity: 0, transform: 'scale(.88)', transformOrigin: `${x}px ${y}px` },
      { opacity: 1, transform: 'scale(1)', transformOrigin: `${x}px ${y}px` }
    ], { duration: 240, easing: 'ease-out' });
  } else location.hash = place.id;
}
function walk(dx, dy) {
  const x = player.x + dx,
    y = player.y + dy;
  if (walkable(x, y)) {
    player.x = x;
    player.y = y;
    return;
  }
  if (walkable(x, player.y)) player.x = x;
  if (walkable(player.x, y)) player.y = y;
}
function tick(now) {
  frame = 0;
  if (sheet.open || modal.open || document.hidden) {
    stop();
    return;
  }
  const dt = Math.min(0.045, (now - last) / 1000);
  last = now;
  const controls = new Set(
    [...heldKeys].map((key) => movementKeys[key]).concat([...touches.values()])
  );
  let dx = 0,
    dy = 0;
  for (const key of controls) {
    dx += directions[key][0];
    dy += directions[key][1];
  }
  const origin = { ...player };
  let budget = 230 * dt;
  if (dx || dy) {
    clearTarget();
    const length = Math.hypot(dx, dy);
    walk((dx / length) * budget, (dy / length) * budget * 0.82);
  } else
    while (routePoints.length && budget > 0) {
      const next = routePoints[0],
        remaining = distance(player, next);
      if (remaining < 0.05) {
        routePoints.shift();
        continue;
      }
      const d = Math.min(remaining, budget);
      player.x += ((next.x - player.x) * d) / remaining;
      player.y += ((next.y - player.y) * d) / remaining;
      budget -= d;
      if (remaining <= d) routePoints.shift();
    }
  if (!routePoints.length) $('#destination').hidden = true;
  dx = player.x - origin.x;
  dy = player.y - origin.y;
  const speed = Math.hypot(dx, dy);
  if (speed > 0.05) {
    facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0
          ? 'left'
          : 'right'
        : dy < 0
          ? 'up'
          : 'down';
    walkingDistance += speed;
  }
  const following = paint(speed > 0.05);
  if (controls.size || routePoints.length || following || speed > 0.05)
    frame = requestAnimationFrame(tick);
}
stage.addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  const bounds = stage.getBoundingClientRect();
  const x = (e.clientX - bounds.left) / camera.scale + camera.x;
  const y = (e.clientY - bounds.top) / camera.scale + camera.y;
  const hit = places.find((place) => {
    const [cx, cy, rx, ry] = objects[place.id];
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  });
  if (hit) {
    approach(hit);
    return;
  }
  if (walkable(x, y)) gotoPoint({ x, y });
});
window.addEventListener('keydown', (e) => {
  if (
    e.isComposing ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest('input,textarea,select') ||
    modal.open
  )
    return;
  const key = e.key.toLowerCase();
  if (key === 'm' && !e.repeat) {
    e.preventDefault();
    location.hash = location.hash === '#map' ? 'home' : 'map';
    return;
  }
  if (sheet.open) return;
  if (movementKeys[key]) {
    e.preventDefault();
    heldKeys.add(key);
    start();
  }
  if (key === 'e' && !e.repeat && nearby) {
    e.preventDefault();
    enterDestination(nearby);
  }
});
window.addEventListener('keyup', (e) => heldKeys.delete(e.key.toLowerCase()));
$('#interact').onclick = () => {
  if (nearby) enterDestination(nearby);
};
for (const b of document.querySelectorAll('#touch-pad button')) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, b.dataset.dir);
    b.classList.add('pressed');
    start();
  };
  b.onlostpointercapture = (e) => {
    touches.delete(e.pointerId);
    b.classList.remove('pressed');
  };
  b.onclick = (e) => {
    if (e.detail === 0) {
      const [x, y] = directions[b.dataset.dir];
      gotoPoint({ x: player.x + x * 30, y: player.y + y * 30 });
    }
  };
}
function onRoute(hash) {
  stop();
  const place = places.find((p) => p.id === hash);
  if (place && !inRange(place.id)) {
    Object.assign(player, {
      x: landmarks[place.id].x,
      y: landmarks[place.id].y
    });
    paint(false, true);
  }
  document.body.classList.toggle('paused', sheet.open || document.hidden);
}
window.addEventListener('forestroute', (e) => onRoute(e.detail));
window.addEventListener('forestoutfit', () => paint());
window.addEventListener('resize', resize);
window.addEventListener('blur', stop);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  document.body.classList.toggle('paused', sheet.open || document.hidden);
});
resize();
onRoute(location.hash.slice(1));
decorate();
