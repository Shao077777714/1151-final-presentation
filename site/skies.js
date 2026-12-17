// The horizon in each panoramic atlas has five rows, with a slight inset at the seams.
const skies = {
  saturn: ['sky-a', 3, 2, '#b184df'],
  whale: ['sky-a', 890, 2, '#7df9f0'],
  pagoda: ['sky-a', 3, 180, '#ffcc82'],
  iceberg: ['sky-a', 890, 180, '#71c5ef'],
  airship: ['sky-a', 3, 357, '#df9878'],
  eclipse: ['sky-a', 890, 357, '#ff8b49'],
  metropolis: ['sky-a', 3, 534, '#e365eb'],
  oasis: ['sky-a', 890, 534, '#e7a559'],
  lighthouse: ['sky-a', 3, 712, '#71d5dd'],
  rainbow: ['sky-a', 890, 712, '#e1c886'],
  fortress: ['sky-b', 3, 2, '#c6a7df'],
  volcano: ['sky-b', 890, 2, '#ff7137'],
  bridge: ['sky-b', 3, 180, '#f6847f'],
  kites: ['sky-b', 890, 180, '#81dbae'],
  reef: ['sky-b', 3, 357, '#37bfae'],
  balloons: ['sky-b', 890, 357, '#d585b8'],
  mill: ['sky-b', 3, 534, '#f2bf67'],
  bamboo: ['sky-b', 890, 534, '#86bd77'],
  comet: ['sky-b', 3, 712, '#898feb'],
  manta: ['sky-b', 890, 712, '#51beda']
};
function addSky(scene, id) {
  scene.querySelector('.forest-sky')?.remove();
  scene.style.removeProperty('--sky-haze');
  if (!skies[id]) return;
  const [sheet, x, y, tint] = skies[id];
  const canvas = document.createElement('canvas');
  canvas.className = 'forest-sky';
  canvas.setAttribute('aria-hidden', 'true');
  const thumbnail = scene.closest('.wardrobe-swatch');
  canvas.width = thumbnail ? 440 : 881;
  canvas.height = thumbnail ? 85 : 171;
  paintRegion(canvas.getContext('2d'), sheet, [x,y,881,171], 0,0,canvas.width,canvas.height);
  scene.style.setProperty('--sky-haze', tint + '90');
  scene.querySelector('.terrain').after(canvas);
}
