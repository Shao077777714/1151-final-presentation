const hero = $('.hero'),
  world = $('#world'),
  walker = $('#walker');
const explore = $('#explore'),
  guide = $('#guide');
let exploring = false,
  position = 0.59,
  destination = 0.59,
  camera = 0,
  frame = 0,
  last = 0;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const held = new Set();
const keys = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };
let nearest = places[0];
$('#landmarks').innerHTML = places
  .map(
    (p) =>
      `<a class="landmark" href="#${p.id}" style="left:${p.x * 100}%;top:${p.y}%">${icon('pin')}${p.name}</a>`
  )
  .join('');
function draw(snap = false) {
  if (!exploring) return;
  const width = world.offsetWidth;
  const target = Math.min(
    width - hero.clientWidth,
    Math.max(0, position * width - hero.clientWidth / 2)
  );
  camera = snap || reduced.matches ? target : camera + (target - camera) * 0.22;
  world.style.transform = `translateX(${-camera}px)`;
  walker.style.left = `${position * 100}%`;
  nearest = places.reduce((a, b) =>
    Math.abs(a.x - position) < Math.abs(b.x - position) ? a : b
  );
  $('#nearby').textContent = `最近地標　${nearest.name} · ${nearest.use}`;
  $('#landmarks')
    .querySelectorAll('a')
    .forEach((a) => a.classList.toggle('current', a.hash === '#' + nearest.id));
  return Math.abs(target - camera) > 0.5;
}
function tick(now) {
  frame = 0;
  if (!exploring || document.hidden) return;
  const seconds = Math.min((now - last) / 1000, 0.04);
  last = now;
  const direction = Number(held.has(1)) - Number(held.has(-1));
  if (direction)
    destination = Math.max(
      0.04,
      Math.min(0.96, position + direction * seconds * 0.27)
    );
  const distance = destination - position;
  position +=
    Math.sign(distance) * Math.min(Math.abs(distance), seconds * 0.32);
  const following = draw();
  if (direction || Math.abs(position - destination) > 0.0001 || following)
    frame = requestAnimationFrame(tick);
}
function move() {
  if (reduced.matches) {
    position = destination;
    draw(true);
    return;
  }
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function step(direction) {
  destination = Math.max(0.04, Math.min(0.96, destination + direction * 0.085));
  move();
}
function setExplore(open) {
  exploring = open;
  hero.classList.toggle('exploring', open);
  explore.setAttribute('aria-expanded', String(open));
  explore.querySelector('span').textContent = open ? '返回星空' : '探索森林';
  $('.walk-ui').hidden = !open;
  held.clear();
  cancelAnimationFrame(frame);
  frame = 0;
  if (open) {
    position = destination = places[0].x;
    draw(true);
  } else world.style.transform = '';
}
function navigate(hash) {
  if (location.hash === '#' + hash) route();
  else location.hash = hash;
}
explore.onclick = () => navigate(exploring ? 'home' : 'map');
guide.onclick = () => {
  const help = $('#guide-text');
  help.hidden = !help.hidden;
  guide.setAttribute('aria-expanded', String(!help.hidden));
};
$('#east').onclick = () => step(1);
$('#west').onclick = () => step(-1);
$('#enter-landmark').onclick = () => navigate(nearest.id);
world.addEventListener('click', (e) => {
  if (!exploring || e.target.closest('a')) return;
  destination = Math.max(
    0.04,
    Math.min(
      0.96,
      (e.clientX - world.getBoundingClientRect().left) / world.offsetWidth
    )
  );
  move();
});
window.addEventListener('keydown', (e) => {
  const direction = keys[e.key.toLowerCase()];
  if (
    !exploring ||
    !direction ||
    modal.open ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest('input,select,textarea')
  )
    return;
  e.preventDefault();
  if (reduced.matches) {
    if (!e.repeat) step(direction);
  } else {
    held.add(direction);
    move();
  }
});
window.addEventListener('keyup', (e) => held.delete(keys[e.key.toLowerCase()]));
function stop() {
  held.clear();
  destination = position;
  cancelAnimationFrame(frame);
  frame = 0;
}
window.addEventListener('blur', stop);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
window.addEventListener('resize', () => draw(true));
window.addEventListener('forestroute', (e) => setExplore(e.detail === 'map'));
setExplore(location.hash === '#map');
decorate();
if (location.hash) requestAnimationFrame(() => route());
