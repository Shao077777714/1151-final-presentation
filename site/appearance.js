// Both the shop and the moving scene use the same scale-independent object art.
function paintForestDecor(canvas, decor) {
  canvas.width = 248;
  canvas.height = 248;
  const ctx = canvas.getContext('2d');
  if (!ctx || decor === 'none') return;
  illustrate(ctx, decor, 1, 1, 246, 246);
}

function createForestProps(decor) {
  const props = document.createElement('div');
  props.className = 'forest-props';
  props.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  paintForestDecor(canvas, decor);
  props.append(canvas);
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

function renderForestPreview(container, equipped = {}, category = '') {
  const { background = 'midnight', outfit = 'traveler', decor = 'none' } = equipped;
  container.dataset.preview = category;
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
  sprite.className = 'preview-traveler';
  paintTraveler(sprite, 'down', 0, outfit, equipped.accessory);
  scene.append(sprite);
  container.classList.add('forest-preview');
  container.replaceChildren(scene);
}
