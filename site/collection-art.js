// Atlas coordinates are measured on the transparent source sheets, in pixels.
// A few wider brims extend past the nominal grid, so each item has its own bounds.
const hatSprites = {
  crown: [12, 30, 260, 204], bunny: [282, 5, 226, 247],
  sprout: [524, 43, 215, 205], wizard: [740, 22, 251, 228], antlers: [995, 14, 259, 236],
  chef: [4, 265, 262, 217], pirate: [256, 269, 261, 212], halo: [523, 302, 213, 163],
  mushroom: [740, 265, 251, 214], bow: [993, 265, 255, 225],
  propeller: [18, 512, 226, 215], straw: [247, 498, 263, 229], cat: [512, 517, 226, 209],
  lotus: [741, 502, 250, 215], headset: [997, 505, 252, 224],
  santa: [7, 731, 237, 246], sailor: [249, 753, 250, 224],
  feather: [499, 734, 249, 246], acorn: [752, 742, 225, 238], panda: [982, 749, 268, 226],
  candle: [21, 980, 217, 261], viking: [246, 993, 259, 250], beret: [505, 1008, 239, 199],
  frog: [749, 1006, 230, 223], cloud: [989, 983, 261, 249]
};
const decorSprites = {
  piano: [6, 5, 238, 244], tent: [249, 5, 253, 242], teapot: [507, 27, 238, 214],
  swing: [750, 5, 259, 242], fountain: [1018, 7, 232, 240],
  books: [6, 254, 233, 239], gramophone: [268, 251, 226, 245],
  bonsai: [496, 248, 255, 245], picnic: [757, 262, 240, 227], easel: [1017, 250, 231, 247],
  cactus: [8, 495, 228, 253], snowman: [263, 500, 223, 250], stonegate: [492, 496, 262, 253],
  birdhouse: [775, 500, 201, 248], telescope: [1015, 499, 234, 248],
  cake: [2, 770, 245, 221], chest: [249, 752, 247, 240], rocking: [502, 755, 245, 231],
  chimes: [766, 748, 195, 244], well: [1000, 749, 249, 244],
  mushhouse:[2,1001,248,251], sandglass:[287,998,177,251], cello:[524,991,177,263],
  train:[730,1004,259,230], pond:[995,999,259,251]
};
const detailSprites = {
  lanterns: [12, 20, 396, 365], moonflowers: [419, 37, 407, 343],
  coin: [871, 36, 352, 349], background: [30, 466, 370, 289],
  outfit: [434, 412, 366, 398], accessory: [829, 438, 404, 340],
  decor: [87, 807, 259, 410], effect: [401, 815, 415, 408],
  journal: [842, 822, 386, 407]
};
const collectionImages = new Map();
function collectionImage(name) {
  if (!collectionImages.has(name)) {
    const image = new Image();
    image.src = './assets/collection-' + name + '.webp';
    collectionImages.set(name, image);
  }
  return collectionImages.get(name);
}

// A canvas may be reused for a new outfit while the first atlas is still loading.
const pendingSprites = new WeakMap();
function paintRegion(ctx, sheet, crop, x, y, width, height) {
  const image = collectionImage(sheet);
  const canvas = ctx.canvas;
  if (!image.complete) {
    const transform = ctx.getTransform();
    const repaint = () => {
      if (pendingSprites.get(canvas) !== repaint) return;
      pendingSprites.delete(canvas);
      ctx.save();
      ctx.setTransform(transform);
      paintRegion(ctx, sheet, crop, x, y, width, height);
      ctx.restore();
    };
    pendingSprites.set(canvas, repaint);
    image.addEventListener('load', repaint, { once: true });
    return;
  }
  if (!image.naturalWidth) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, ...crop, x, y, width, height);
  ctx.restore();
}

function illustrate(ctx, id, x, y, width, height) {
  const crop = hatSprites[id] || decorSprites[id] || detailSprites[id];
  if (!crop) return;
  const sheet = hatSprites[id] ? 'hats' : decorSprites[id] ? 'objects' : 'details';
  const scale = Math.min(width / crop[2], height / crop[3]);
  const w = crop[2] * scale, h = crop[3] * scale;
  const worn = ctx.canvas.classList.contains('preview-traveler') || ctx.canvas.closest('#walker') || width <= 26;
  // Headbands wrap round the hood. Brims sit just above the eyes.
  if (worn && hatSprites[id]) {
    const headbands = ['bunny','sprout','antlers','cat','headset','feather','panda','candle','cloud'];
    const base = id === 'halo' ? 0.6 : headbands.includes(id) ? 1.16 : 1;
    const hatWidth = id === 'halo' ? width * .78 : width;
    const hatHeight = Math.min(height * base, hatWidth * crop[3] / crop[2]);
    paintRegion(ctx, sheet, crop, x + (width - hatWidth)/2, y + height * base - hatHeight, hatWidth, hatHeight);
  } else {
    paintRegion(ctx, sheet, crop, x + (width-w)/2, y + (height-h)/2, w, h);
  }
}

function paintStation(canvas, id) {
  const shop = id === 'shop';
  canvas.width = shop ? 382 : 302;
  canvas.height = 426;
  paintRegion(canvas.getContext('2d'), 'devices', shop ? [60,0,768,858] : [1064,4,600,854],
    0, 0, canvas.width, canvas.height);
}
function paintDetailIcons(root) {
  for (const canvas of root.querySelectorAll('canvas[data-detail]')) {
    illustrate(canvas.getContext('2d'), canvas.dataset.detail, 0, 0, canvas.width, canvas.height);
  }
}
function detailIcon(name) {
  return `<canvas class="detail-icon" width="92" height="92" data-detail="${name}" aria-hidden="true"></canvas>`;
}
