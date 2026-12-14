// The map, fitting-room preview and catalogue all use the same pixel artwork.
function paintForestDecor(canvas, decor) {
  canvas.width = 76;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  if (!ctx || decor === 'none') return;
  if (forestIllustrations[decor]) {
    ctx.fillStyle = '#1d213576';
    ctx.beginPath();
    ctx.ellipse(38, 60, 31, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    illustrate(ctx, decor, 6, 0, 64, 64);
    return;
  }
  function block(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function polygon(points, color) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function glow(x, y, radius, center, edge) {
    const light = ctx.createRadialGradient(x, y, 1, x, y, radius);
    light.addColorStop(0, center);
    light.addColorStop(1, edge);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  if (decor === 'lanterns') {
    oval(39, 62, 32, 5, '#36253973');
    glow(35, 38, 26, '#ffc06868', '#ffc06800');
    // Two weathered cedar uprights carry three patterned paper lanterns.
    for (const [x, base, top] of [[10, 60, 12], [63, 58, 6]]) {
      block(x, top, 4, base - top, '#49333c');
      block(x, top + 2, 1, base - top - 2, '#c58b5b');
      block(x - 2, top, 8, 2, '#dac191');
      block(x - 1, top - 2, 6, 2, '#6c5142');
      block(x - 2, base - 1, 8, 3, '#583e42');
      block(x + 1, top + 14, 4, 2, '#dbb27c');
    }
    const cord = [[12, 16], [20, 20], [30, 22], [39, 22], [49, 19], [58, 15], [65, 11]];
    ctx.beginPath();
    ctx.moveTo(...cord[0]);
    for (const p of cord.slice(1)) ctx.lineTo(...p);
    ctx.strokeStyle = '#403440';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (const [x, y, light, shade] of [[21, 24, '#ffd17b', '#b96646'], [38, 27, '#ffe5aa', '#ce8348'], [55, 21, '#ffd688', '#b86249']]) {
      block(x, y - 7, 1, 8, '#56413d');
      glow(x, y + 5, 11, '#ffcf7773', '#ffcf7700');
      oval(x, y + 5, 5.5, 7, shade);
      oval(x - 1, y + 5, 3.5, 6, light);
      block(x - 3, y - 2, 6, 2, '#735247');
      block(x - 4, y + 3, 9, 1, '#ce854e');
      block(x - 3, y + 11, 6, 2, '#996548');
      block(x, y + 13, 1, 3, '#efaf5a');
    }
  } else if (decor === 'moonflowers') {
    oval(37, 60, 31, 5, '#292d4a80');
    polygon([[7, 56], [12, 49], [26, 47], [47, 47], [64, 50], [69, 57], [60, 61], [24, 63], [10, 60]], '#4c5067');
    polygon([[8, 55], [15, 49], [38, 46], [59, 49], [66, 55], [55, 58], [24, 60]], '#647d67');
    for (const [x, y] of [[17, 56], [25, 53], [46, 56], [53, 53]]) {
      polygon([[x, y], [x - 6, y - 3], [x - 8, y - 9], [x - 3, y - 7]], '#368877');
      polygon([[x, y], [x + 2, y - 7], [x + 7, y - 11], [x + 6, y - 5]], '#84b998');
    }
    for (const [x, y, end] of [[18, 36, 55], [53, 33, 55], [39, 18, 53], [28, 28, 54], [44, 39, 56]]) {
      block(x, y + 4, 2, end - y - 4, '#436d65');
      block(x + 1, y + 11, 3, 2, '#9bd7a6');
      block(x + 3, y + 9, 3, 2, '#66a98b');
      block(x - 3, y + 9, 3, 2, '#7db99b');
      glow(x, y, 10, '#b8b7ff96', '#b8b7ff00');
      polygon([[x, y + 5], [x - 4, y + 2], [x - 6, y - 2], [x - 4, y - 5], [x - 1, y - 3], [x + 1, y - 7], [x + 4, y - 6], [x + 4, y - 2], [x + 7, y - 3], [x + 6, y + 1], [x + 3, y + 4]], '#a5a5e3');
      block(x - 4, y - 3, 2, 3, '#edddff');
      block(x + 1, y - 5, 2, 4, '#fff0ff');
      block(x + 4, y - 2, 2, 2, '#e4d7fb');
      block(x - 1, y, 4, 2, '#ffe7a1');
    }
    for (const [x, y] of [[15, 23], [48, 10], [60, 28]]) {
      block(x, y - 2, 1, 5, '#ffe9bb');
      block(x - 1, y, 3, 1, '#ffe9bb');
    }
  }
}

function createForestProps(decor) {
  const props = document.createElement('div');
  props.className = 'forest-props';
  props.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 2; i++) {
    const canvas = document.createElement('canvas');
    paintForestDecor(canvas, decor);
    props.append(canvas);
  }
  return props;
}

function applyForestAppearance(equipped = {}) {
  const world = document.getElementById('world');
  const { background = 'midnight', outfit = 'traveler', decor = 'none' } = equipped;
  world.classList.add('forest-art');
  if (world.dataset.background !== background) {
    world.dataset.background = background;
    addSky(world, background);
    window.dispatchEvent(new Event('forestoutfit'));
  }
  const effect = equipped.effect || 'quiet';
  if (world.dataset.effect !== effect) world.querySelector('.forest-effect')?.remove();
  world.dataset.effect = effect;
  document.getElementById('play-effect').hidden = effect === 'quiet';
  const accessory = equipped.accessory || 'bare';
  if (world.dataset.decor !== decor) {
    world.querySelector('.forest-props')?.remove();
    if (decor !== 'none') world.insertBefore(createForestProps(decor), document.getElementById('landmarks'));
    world.dataset.decor = decor;
  }
  if (world.dataset.outfit !== outfit || world.dataset.accessory !== accessory) {
    world.dataset.outfit = outfit;
    world.dataset.accessory = accessory;
    window.dispatchEvent(new Event('forestoutfit'));
  }
}

function renderForestPreview(container, equipped = {}) {
  const { background = 'midnight', outfit = 'traveler', decor = 'none' } = equipped;
  const scene = document.createElement('div');
  scene.className = 'forest-art';
  scene.dataset.background = background;
  scene.setAttribute('aria-hidden', 'true');
  const landscape = document.createElement('div');
  landscape.className = 'terrain';
  scene.append(landscape);
  addSky(scene, background);
  if (decor !== 'none') scene.append(createForestProps(decor));
  const sprite = document.createElement('canvas');
  sprite.width = 26;
  sprite.height = 34;
  sprite.className = 'preview-traveler';
  paintTraveler(sprite, 'down', 0, outfit, equipped.accessory);
  scene.append(sprite);
  container.classList.add('forest-preview');
  container.replaceChildren(scene);
}
