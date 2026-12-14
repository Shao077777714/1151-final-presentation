// Each sky is painted once, then composited behind the village paths and markers.
const skyColors = {
  saturn: ['18143c', '905bba', 'b184df'],
  whale: ['183758', '77b4c5', '7df9f0'],
  pagoda: ['762f55', 'ffa668', 'ffcc82'],
  iceberg: ['183e72', 'b2f8fa', '71c5ef'],
  airship: ['485a92', 'f0b8a2', 'df9878'],
  eclipse: ['261b32', 'bd543b', 'ff8b49'],
  metropolis: ['25105d', 'ce53aa', 'e365eb'],
  oasis: ['bc633b', 'ffce81', 'e7a559'],
  lighthouse: ['1c3a60', '568394', '71d5dd'],
  rainbow: ['51799b', 'f0d0c7', 'e1c886'],
  fortress: ['554181', 'e2bedf', 'c6a7df'],
  volcano: ['391d36', 'e45224', 'ff7137'],
  bridge: ['4a4f7f', 'eb9688', 'f6847f'],
  kites: ['257696', 'a6d8bb', '81dbae'],
  reef: ['095880', '51ccc7', '37bfae'],
  balloons: ['674e96', 'fca0a7', 'd585b8'],
  mill: ['5e90a4', 'f6c86d', 'f2bf67'],
  bamboo: ['113738', 'adc890', '86bd77'],
  comet: ['151737', '4f56a7', '898feb'],
  manta: ['051d40', '378dc2', '51beda']
};
function addSky(scene, id) {
  scene.querySelector('.forest-sky')?.remove();
  const colors = skyColors[id];
  scene.style.removeProperty('--sky-haze');
  if (!colors) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'forest-sky';
  canvas.width = 600;
  canvas.height = 150;
  const ctx = canvas.getContext('2d');
  const [night, dawn, tint] = colors.map((c) => '#' + c);
  scene.style.setProperty('--sky-haze', tint + '38');
  const sky = ctx.createLinearGradient(0, 0, 0, 145);
  sky.addColorStop(0, night);
  sky.addColorStop(1, dawn);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 600, 150);
  const ink = '#20253f',
    pearl = '#fff3c7',
    sun = '#ffca70';
  function path(d, fill, stroke, width = 1) {
    const p = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(p);
    }
  }
  function oval(x, y, rx, ry, color, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function repeat(xs, draw) {
    for (const [x, y, s] of xs) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      draw();
      ctx.restore();
    }
  }
  for (let i = 0; i < 92; i++)
    oval((i * 137) % 600, (i * i * 37) % 108, 0.5 + (i % 3) / 4, 0.85, '#fffbe488');
  if (!['reef', 'manta', 'metropolis', 'iceberg', 'volcano'].includes(id)) {
    for (let i = 0; i < 32; i++)
      oval((i * 109) % 610, 93 + (i % 5) * 6, 15 + ((i * 17) % 33), 6 + (i % 3) * 3, '#fff4d42b');
  }
  switch (id) {
    case 'saturn':
      oval(295, 59, 90, 13, '#edb18c', -0.28);
      oval(295, 58, 38, 38, '#ffcc8e');
      path('M259 48Q303 58 329 42Q330 73 274 89Q260 77 259 48', '#d7898b');
      path('M209 82Q253 91 379 37', null, pearl, 5);
      oval(374, 84, 8, 8, '#ffd8a6');
      break;
    case 'whale':
      path(
        'M224 67Q231 30 290 48Q337 78 356 48Q354 33 339 27Q363 26 364 42Q373 25 394 31Q367 44 365 56Q353 92 282 91Q234 89 224 67',
        '#465b91',
        pearl
      );
      path('M225 67Q260 86 310 76L298 98L275 80Q231 88 225 67', '#a2e5db');
      oval(245, 59, 3, 3, pearl);
      path('M260 40Q255 10 232 29M261 39Q267 10 286 22', null, '#d4ffff', 3);
      break;
    case 'pagoda':
      oval(313, 59, 37, 37, '#ffdf97');
      for (let i = 0; i < 4; i++) {
        const y = 30 + i * 18,
          w = 18 + i * 8;
        box(287 - i * 3, y, 22 + i * 6, 20, ink);
        path(
          'M' +
            (298 - w) +
            ' ' +
            y +
            'q' +
            w +
            ' -2 ' +
            w +
            ' -14q8 12 ' +
            w +
            ' 14l-6 4h-' +
            (w * 2 - 12) +
            'Z',
          ink
        );
        for (let x = 292 - i * 3; x < 306 + i * 3; x += 8) box(x, y + 6, 4, 7, sun);
      }
      break;
    case 'iceberg':
      path(
        'M0 118L86 64L138 95L235 38L259 68L301 12L370 84L425 41L513 100L561 54L600 111V150H0',
        '#bcecff'
      );
      path(
        'M110 126L235 38L213 80L251 71L301 12L288 65L309 54L272 121ZM303 115L425 41L397 82L449 96L466 123',
        '#5485b0'
      );
      path('M239 71L301 12L322 36L304 29L296 43L284 37Z', pearl);
      break;
    case 'airship':
      oval(297, 48, 65, 25, '#edba72');
      path(
        'M238 43Q290 27 361 43Q307 41 239 53ZM242 56Q303 69 353 53Q313 80 242 56M352 48L379 28V68Z',
        '#ad595c'
      );
      path('M265 69L277 86H315L328 70M280 71V84M308 71V84', null, ink, 2);
      box(275, 81, 42, 9, '#72444a');
      box(281, 82, 27, 3, sun);
      break;
    case 'eclipse':
      for (let i = 12; i > 0; i--) oval(300, 58, 36 + i * 3, 36 + i * 3, '#ff972410');
      oval(300, 58, 38, 38, '#fff1a7');
      oval(299, 56, 36, 36, '#201630');
      path('M300 86L302 94L320 96L302 98L299 106L297 98L275 96L297 94Z', pearl);
      break;
    case 'metropolis':
      for (let i = 0; i < 40; i++) {
        const y = 34 + ((i * 71) % 55);
        box(i * 15, y, 14, 120, ink);
        box(i * 15, y, 12, 2, '#55dfec');
        for (let j = 0; j < 6; j++)
          box(i * 15 + 3, y + 6 + j * 6, j % 2 ? 4 : 9, 2, (i + j) % 3 ? dawn : '#79ddd8');
      }
      path('M282 115L293 45L300 6L305 44L322 115Z', '#293861');
      box(289, 45, 22, 5, '#ff96ec');
      box(293, 33, 14, 3, pearl);
      break;
    case 'oasis':
      oval(308, 53, 30, 30, pearl);
      path('M0 97Q96 38 256 98Q358 47 600 105V150H0', '#f2ae61');
      path('M0 99Q205 123 272 76L340 119Q436 69 600 80V150H0', '#be7448');
      repeat(
        [
          [257, 106, 0.9],
          [272, 109, 0.6],
          [365, 107, 1.05]
        ],
        () => {
          path('M0 0Q9 -26 0 -52L-3 -52Q3 -30 -5 0Z', '#5f413f');
          path(
            'M0 -51Q-20 -70 -30 -47L-5 -52Q-15 -48 -16 -32L0 -49Q15 -45 19 -34Q20 -51 6 -54L25 -51Q15 -69 0 -51',
            '#305456'
          );
        }
      );
      break;
    case 'lighthouse':
      path('M290 44L49 5V83Z', '#fff8bf80');
      path('M255 108L289 82L327 83L361 108Z', ink);
      path('M283 96L294 37H306L317 96Z', pearl);
      path('M287 70H313L310 57H290ZM287 36L300 24L313 36Z', '#c74d44');
      box(290, 36, 20, 13, ink);
      box(293, 37, 14, 9, sun);
      break;
    case 'rainbow':
      for (const [i, color] of [
        '#fa8484',
        '#fab462',
        '#ffdf83',
        '#98ddab',
        '#73cde4',
        '#aa9bea'
      ].entries()) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(299, 115, 98 - i * 6, Math.PI, 2 * Math.PI);
        ctx.stroke();
      }
      for (const x of [219, 370])
        for (let i = 0; i < 5; i++) oval(x + i * 10 - 15, 96 - (i % 2) * 9, 17, 11, '#fff5ed');
      break;
    case 'fortress':
      repeat(
        [
          [246, 96, 0.7],
          [276, 98, 1],
          [317, 102, 1.35],
          [354, 103, 0.8]
        ],
        () => {
          box(-11, -44, 22, 55, '#514865');
          path('M-16 -44L0 -68L16 -44Z', '#9d526f');
          path('M0 -68V-76L13 -72Z', sun);
          box(-4, -36, 8, 12, pearl);
        }
      );
      box(250, 82, 100, 28, '#554f76');
      break;
    case 'volcano':
      path('M0 122L127 80L183 99L281 42H309L406 95L475 70L600 120V150H0', ink);
      path('M249 59L281 42H309L344 62L310 52L333 91L292 49L269 78L279 51Z', '#fd7538');
      for (let i = 0; i < 32; i++)
        oval(294 + Math.sin(i * 39) * i * 2, 39 - (i % 18) * 2, (i % 3) + 1, 1.5, sun);
      break;
    case 'bridge':
      oval(310, 48, 24, 24, pearl);
      path('M60 77Q160 77 232 24Q300 108 368 24Q440 77 540 77M0 88H600', null, ink, 4);
      for (const x of [232, 368]) box(x - 4, 21, 8, 92, '#793846');
      for (let x = 238; x < 367; x += 9)
        box(x, 66 - (x - 300) ** 2 / 110, 1, 24 + (x - 300) ** 2 / 110, ink);
      break;
    case 'kites':
      repeat(
        [
          [269, 36, 1.2],
          [342, 56, 0.8],
          [384, 29, 0.5]
        ],
        () => {
          path('M0 22C29 26 -27 57 15 71', null, pearl, 1.5);
          path('M0 -18L16 -3L0 24L-16 -3Z', '#f68163', pearl);
          path('M0 -18V24L-16 -3Z', sun);
          path('M-5 42L8 35L8 44L-5 36Z', '#d75552');
        }
      );
      break;
    case 'reef':
      for (let i = 0; i < 50; i++)
        oval((i * 97) % 600, (i * 43) % 110, 1 + (i % 4), 1 + (i % 4), '#bfffff55');
      repeat(
        [
          [206, 107, 0.85],
          [264, 110, 1.2],
          [352, 109, 1],
          [405, 103, 0.62]
        ],
        () => {
          path(
            'M0 0V-63M0 -25Q-24 -20 -22 -50M0 -46Q20 -42 19 -65M-21 -34L-33 -44M0 -10Q35 -10 29 -37',
            null,
            '#fc9983',
            7
          );
          path('M0 -57V-68M19 -62V-71M-22 -48V-58', null, '#ffd797', 7);
        }
      );
      break;
    case 'balloons':
      repeat(
        [
          [223, 53, 0.55],
          [275, 42, 1.1],
          [347, 59, 0.8],
          [385, 18, 0.4]
        ],
        () => {
          path('M-6 26C-62 -33 54 -39 6 26Z', '#e76c77', pearl);
          path('M-3 26C-20 -34 20 -34 3 26Z', sun);
          box(-5, 29, 10, 8, ink);
        }
      );
      break;
    case 'mill':
      repeat(
        [
          [233, 99, 0.63],
          [308, 108, 1.05],
          [401, 106, 0.8]
        ],
        () => {
          path('M-18 0L-10 -49H10L18 0Z', '#ffedbb');
          path('M-15 -47L0 -65L15 -47Z', '#8c4942');
          ctx.translate(0, -47);
          ctx.rotate(0.44);
          for (let i = 0; i < 4; i++) {
            path('M0 0V-40H9L6 -12Z', '#68475b', pearl);
            ctx.rotate(Math.PI / 2);
          }
          oval(0, 0, 5, 5, sun);
        }
      );
      break;
    case 'bamboo':
      oval(300, 58, 44, 44, '#ffefbc');
      repeat(
        [
          [258, 125, 1],
          [273, 136, 0.82],
          [329, 120, 0.73],
          [356, 127, 1.2]
        ],
        () => {
          ctx.rotate(0.09);
          box(-3, -126, 6, 126, '#16473d');
          for (let i = 0; i < 4; i++) {
            box(-4, -i * 32, 8, 2, tint);
            ctx.translate(0, -32);
            path('M0 0Q-14 -18 -27 -7L-3 0Q-14 4 -17 15L1 0Q12 15 28 12Q17 0 0 0', '#195749');
          }
        }
      );
      break;
    case 'comet':
      repeat(
        [
          [259, 76, 1],
          [335, 86, 0.72]
        ],
        () => {
          path('M0 0L125 -75L7 7Z', '#89eafa85');
          path('M0 0L84 -48L8 2Z', pearl);
          oval(0, 0, 7, 7, '#cdffff');
          oval(0, 0, 12, 12, '#9cffff60');
        }
      );
      break;
    case 'manta':
      repeat(
        [
          [283, 49, 1.1],
          [380, 75, 0.5],
          [196, 37, 0.42]
        ],
        () => {
          path(
            'M-55 -13Q-30 -23 -8 -4L-4 -13L0 -6L6 -14L9 -5Q37 -24 55 -10Q14 -2 4 15Q-8 46 25 48Q-13 51 -1 15Q-24 -6 -55 -13',
            '#14274e',
            '#9bdadf'
          );
          path('M-32 -10L0 4L34 -11L0 11Z', '#468abc');
        }
      );
      break;
  }
  scene.querySelector('.terrain').after(canvas);
}
