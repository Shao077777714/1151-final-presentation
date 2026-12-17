// Both the shop and the moving scene use the same scale-independent object art.
function paintForestDecor(canvas, decor) {
  canvas.width = 248;
  canvas.height = 248;
  const ctx = canvas.getContext('2d');
  if (!ctx || decor === 'none') return;
  illustrate(ctx, decor, 1, 1, 246, 246);
}

function createForestProps(decor, interactive = false) {
  const props = document.createElement(interactive ? 'button' : 'div');
  props.className = 'forest-props';
  if (interactive) {
    props.type = 'button';
    props.title = '調整裝飾位置';
    props.setAttribute('aria-label', props.title);
    props.onclick = () => openDecorEditor();
  } else props.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  paintForestDecor(canvas, decor);
  props.append(canvas);
  return props;
}

const defaultDecorPosition = { x: 896, y: 715 };
function applyForestAppearance(equipped = {}, positions = {}) {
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
  refreshEffectButton(effect);
  const accessory = equipped.accessory || 'bare';
  if (world.dataset.decor !== decor) {
    world.querySelector('.forest-props')?.remove();
    if (decor !== 'none') world.insertBefore(createForestProps(decor, true), document.getElementById('landmarks'));
    world.dataset.decor = decor;
  }
  if (decor !== 'none') {
    const props = world.querySelector('.forest-props');
    const { x, y } = positions[decor] || defaultDecorPosition;
    props.style.left = x + 'px';
    props.style.top = y + 'px';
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
  const alignHand = () => {
    container.style.setProperty('--traveler-hand-x', String((Number(sprite.dataset.handX || 39)-26)/84));
    container.style.setProperty('--traveler-hand-y', String((Number(sprite.dataset.handY || 72.5)-104)/84+.04));
  };
  sprite.addEventListener('travelerart', alignHand);
  paintTraveler(sprite, 'down', 0, outfit, equipped.accessory);
  alignHand();
  container.classList.add('forest-preview');
  // Keep the model above the effect canvas in the same preview stacking context.
  container.replaceChildren(scene, sprite);
}
