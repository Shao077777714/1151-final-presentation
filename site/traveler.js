// Each costume is cut from the same six cloth values, from deep folds to lit thread.
const travelerCloth = {
  traveler: ['#183339', '#205253', '#317875', '#50998a', '#86b9a1', '#e1d69b'],
  sage: ['#303e32', '#48583a', '#71804a', '#96a35e', '#c3c58a', '#f4df9d'],
  plum: ['#3d2946', '#613a5d', '#8e5079', '#ad6d91', '#d6a0ad', '#f6cda6']
};

function paintTraveler(canvas, facing, step, outfit = 'traveler', accessory = 'bare') {
  pendingSprites.delete(canvas);
  WornTraveler.cancel(canvas);
  const scale = canvas.classList.contains('preview-traveler') ? 6 : 2;
  if (canvas.width !== 52 * scale) canvas.width = 52 * scale;
  if (canvas.height !== 104 * scale) canvas.height = 104 * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.dataset.artStatus = 'procedural';
  canvas.dataset.handX = '39';
  canvas.dataset.handY = '72.5';
  delete canvas.dataset.wornAccessory;
  if (accessory !== 'bare' && WornTraveler.paint(canvas, ctx, scale, facing, step, outfit, accessory)) return;
  const [deep, shade, cloth, mid, light, thread] = travelerCloth[outfit] || travelerCloth.traveler;
  const ink = '#302933', leather = '#835543', brass = '#e5b771';
  const side = facing === 'left' || facing === 'right';
  const back = facing === 'up';
  const stride = step === 1 ? 1 : step === 2 ? -1 : 0;
  const bob = stride ? 1 : 0;
  function shape(color, path) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  function chip(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function star(x, y, color, size = 1) {
    chip(x, y - size, 1, 2 * size + 1, color);
    chip(x - size, y, 2 * size + 1, 1, color);
  }
  function boot(x, shift, lift, far) {
    ctx.save();
    ctx.translate(x + shift, 65 + lift);
    shape(ink, 'M1 0H8L7 7V10L10 12V14H0L-1 12L1 7Z');
    shape(far ? '#5c4342' : leather, 'M2 1H7L6 7L7 10L9 11V12H1V10L3 7Z');
    shape('#ba8659', 'M2 3H7V4H2ZM3 5H6V6H3ZM5 10H7L9 11H5Z');
    chip(1, 12, 8, 1, '#9b7858');
    ctx.restore();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.translate(0, 20);
  if (facing === 'left') {
    ctx.translate(52, 0);
    ctx.scale(-1, 1);
  }
  boot(side ? 21 : 17, side ? -stride * 4 : -stride, stride < 0 ? 1 : -2, true);
  boot(side ? 24 : 27, side ? stride * 4 : stride, stride > 0 ? 1 : -1, false);
  ctx.translate(0, bob);
  // A linen undertunic and a scalloped wool overskirt leave the boots visible.
  shape(ink, 'M16 48L34 48L37 64L38 68L31 70L25 69L20 71L13 68Z');
  shape('#9e8264', 'M18 52H32L35 66L30 68L26 67L21 69L16 67Z');
  shape('#ded0a1', 'M23 54L27 52L30 67L26 66L22 68Z');
  shape(deep, 'M16 41L25 39L33 42L37 48L39 59L42 65L39 66L35 65L32 68L28 67L25 69L19 66L15 67L12 64L7 64L10 55L11 48Z');
  shape(shade, 'M16 43L28 41L34 45L36 52L39 63L35 62L32 65L28 64L25 67L19 64L15 65L13 62L9 63L12 53Z');
  shape(cloth, 'M17 43L26 42L23 55L19 62L15 63L16 56L12 61L14 51ZM29 43L33 46L34 54L37 61L33 60L31 63L28 62Z');
  shape(mid, 'M17 44L22 43L19 47L16 56L14 58L15 50ZM31 47L33 50L33 56L31 55Z');
  shape(light, 'M15 50L17 46L18 46L16 51ZM13 60H15L14 62H12Z');
  shape(thread, 'M10 61L14 62L16 61L16 62L14 64L10 63ZM18 62L20 63L23 63L22 65L19 64ZM28 62L31 63L34 61L34 63L31 65L28 64ZM36 60L39 62L39 63L36 62Z');
  shape(mid, 'M17 49H18V52H17ZM17 53H18V54H17ZM21 55H22V58H21ZM29 53H30V57H29ZM34 55H35V56H34Z');
  if (outfit === 'sage') {
    // Embroidered stems end in pairs of pointed leaves.
    for (const [x, y] of [[13, 57], [30, 58], [35, 55]]) {
      shape(light, 'M' + x + ' ' + y + 'l-2 -4l2 1l1 2l2 -4v3l-2 2v2z');
    }
  } else if (outfit === 'plum') {
    star(15, 56, thread, 2);
    star(33, 57, light);
    star(18, 60, light);
    chip(36, 60, 1, 1, thread);
  } else {
    shape(light, 'M13 58L16 55H17L15 58L16 59H14L12 61ZM33 59L34 57L36 59L34 61Z');
  }
  if (back || side) {
    // Saddle-stitched map case, with a rolled blanket bound across the top.
    ctx.save();
    ctx.translate(side ? -6 : 0, 0);
    shape(ink, 'M18 44L27 43L31 47V57L28 60H19L16 57V48Z');
    shape(leather, 'M18 47L28 46L29 49V56L27 58H19L18 56Z');
    shape('#bd8556', 'M17 46L28 45L30 48L27 52L20 53L17 50Z');
    chip(23, 51, 3, 4, '#75513e'); chip(23, 52, 3, 1, brass);
    shape('#485054', 'M15 44L17 42H29L31 44V47L29 48H17L15 46Z');
    chip(17, 43, 12, 2, '#ab9473'); chip(18, 44, 2, 3, '#6c5649'); chip(27, 43, 2, 4, '#6c5649');
    ctx.restore();
  } else {
    shape('#59423e', 'M31 43L34 45L21 56L17 60L14 59L16 55Z');
    shape('#c8945d', 'M31 44L32 45L18 57H16Z');
    shape('#5b4140', 'M14 56L19 54L23 57V62L18 65L13 62Z');
    shape('#ad7651', 'M14 57L19 55L21 57L18 60L14 60Z');
    chip(17, 59, 2, 2, brass);
  }
  // The lantern-side elbow peeks through a slit in the mantle.
  shape(deep, 'M32 43L36 44L38 48L40 50L39 54L36 55L33 52L32 48Z');
  shape(cloth, 'M33 44L35 45L37 49L39 50L38 52L35 52L34 49Z');
  shape(mid, 'M34 45H35L37 49L35 48Z');
  shape(thread, 'M36 51H39V52L37 53H36Z');
  // The hood has a dark wool lining, broad overlapping folds and narrow piping.
  shape(ink, 'M10 40L7 38V31L9 29L10 24L15 20L22 18L30 19L36 22L39 26L40 34L39 41L36 44L29 46L23 45L19 47L14 45L12 42L8 43Z');
  shape(shade, 'M10 40L9 37V31L11 29L12 25L16 22L23 20L30 21L35 23L37 27L39 34L37 40L34 43L29 45L23 43L19 45L15 44L14 40Z');
  shape(cloth, 'M10 36L12 32L13 26L17 23L23 21L29 22L34 24L36 27L31 25L24 25L19 28L17 33L16 39L13 41L12 38Z');
  shape(mid, 'M12 32L14 27L18 24L23 22L29 23L31 25L24 24L20 26L17 30L15 34L13 36Z');
  shape(light, 'M15 27L18 24L22 23H25L21 24L18 26L17 28ZM12 31L13 30V33L11 35Z');
  // Small broken runs of dyed thread follow the fabric instead of shading it flat.
  shape(mid, 'M10 35H11V37H10ZM14 33H15V35H14ZM16 28H17V29H16ZM20 24H21V25H20ZM25 21H27V22H25ZM31 23H33V24H31Z');
  shape(light, 'M17 26H18V27H17ZM13 32H14V33H13ZM26 23H27V24H26Z');
  if (back) {
    shape(cloth, 'M21 27L27 25L33 27L37 31L37 37L33 40L26 42L21 40L17 41L19 36Z');
    shape(mid, 'M20 32L22 27L25 25H29L25 27L23 31ZM24 39L29 40L33 38L31 40L26 41Z');
    shape(deep, 'M17 39L21 38L26 40L30 40L26 43L20 42L16 43Z');
    for (const [x, y] of [[27,25],[28,28],[28,31],[27,34],[26,37]]) chip(x, y, 1, 2, mid);
  } else {
    ctx.save();
    ctx.translate(side ? 3 : 0, 0);
    shape(deep, side ? 'M22 29L29 26L34 28L36 33L35 39L32 42L27 43L21 39L19 34Z' : 'M16 34L18 29L24 26L31 26L36 30L37 35L35 40L31 43L24 44L19 41Z');
    shape('#704b44', side ? 'M24 31L28 28L33 29L34 32L35 36L33 40L29 41L25 39Z' : 'M18 32L23 28L31 28L35 31V37L32 41L27 43L22 41L19 38Z');
    shape('#dc9b79', side ? 'M26 32L33 31L34 34L36 36L34 37L33 40L30 41L26 39Z' : 'M21 32L25 30H32L34 32V37L31 40L27 41L23 39L21 37Z');
    shape('#ffdab0', side ? 'M29 32H32L33 34V35L35 36L33 37L32 39L29 39L27 37Z' : 'M23 33L26 31H32L33 34V37L30 39H26L23 37Z');
    shape('#624346', side ? 'M22 33L24 29L29 27L33 28L34 30L32 31L30 33V31L28 32L26 35L25 37H23Z' : 'M18 32L22 28L29 27L34 29L35 31L33 32L31 30L29 33L28 31L24 34L25 31L21 34L21 37L19 36Z');
    shape('#a57157', 'M24 29L28 28L31 29L27 29L24 31Z');
    for (const eye of side ? [32] : [24,31]) {
      chip(eye, 34, 2.1, 2.9, '#49383a');
      chip(eye, 34, .75, .75, '#fff1c8');
    }
    chip(side ? 30 : 23, 37, 2, 1, '#eaa187');
    chip(side ? 32 : 28, 39, 1.5, .7, '#b57964');
    ctx.restore();
  }
  if (outfit === 'sage') {
    shape('#adb47a', 'M11 32L10 27L12 28L13 30L13 25L15 23V27L13 30L16 28H18L16 31Z');
    chip(13, 28, 1, 2, '#eedbab');
  } else if (outfit === 'plum') {
    shape('#d9b18c', 'M12 29L14 28L13 30V32L15 33L17 32L16 34H13L11 32Z');
    chip(16, 29, 1, 1, '#ffddac');
  }
  // A collar anchors the hood. Each outfit carries its own tiny clasp.
  shape(deep, 'M15 41L20 42L25 44L33 42L36 40L36 43L30 46L26 48L21 46L16 45Z');
  shape(mid, 'M16 42L21 43L26 45L33 43L30 45L26 47L21 45L17 44Z');
  if (!back) {
    const clasp = side ? 32 : 26;
    if (outfit === 'plum') star(clasp, 46, thread, 2);
    else if (outfit === 'sage') shape(thread, 'M' + (clasp - 2) + ' 47l1 -4l3 -1l-1 4z');
    else { chip(clasp - 1, 45, 3, 2, brass); chip(clasp, 45, 1, 1, '#fff1bf'); }
  }
  // A warm light pool surrounds brass lattice, a wick and the swinging handle.
  ctx.save();
  ctx.translate(side ? stride : 0, stride > 0 ? -1 : 0);
  const glow = ctx.createRadialGradient(43,62,1,43,62,10);
  glow.addColorStop(0, '#ffd26b90'); glow.addColorStop(.55, '#fcb84941'); glow.addColorStop(1, '#ffbb4800');
  chip(33,52,19,20,glow);
  shape('#645044', 'M37 51L39 50L42 52L43 55H41L40 53L38 54Z');
  shape('#e1b188', 'M38 51H40L41 53L39 54L37 53Z');
  shape('#584149', 'M40 57V54L42 52H45L47 54V57H46V55L44 53H43L41 55V57Z');
  shape('#65433a', 'M39 57L42 55H45L48 58L47 60V66L49 68L47 70H40L38 68L40 65Z');
  shape('#b67a46', 'M39 58L42 56H45L47 58ZM40 67H47L48 68L46 69H40Z');
  shape('#dd9c46', 'M41 59H46V65L44 67L41 65Z');
  shape('#ffcb65', 'M42 59H45V65H42Z');
  shape('#fff4b0', 'M42 64L43 61L44 60L45 64L44 66H42Z');
  chip(39,58,8,1,brass); chip(41,66,6,1,'#d69e56');
  chip(40,60,1,5,'#926740'); chip(46,60,1,5,'#926740');
  ctx.restore();
  ctx.restore();
  canvas.dispatchEvent(new Event('travelerart', { bubbles: true }));
}
