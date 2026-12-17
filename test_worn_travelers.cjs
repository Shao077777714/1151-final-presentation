const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = ['collection-art.js', 'worn-traveler-data.js', 'worn-travelers.js', 'traveler.js']
  .map(file => fs.readFileSync(path.join(__dirname, 'site', file), 'utf8')).join('\n');

function setup() {
  const images = [];
  class SpriteImage extends EventTarget {
    constructor() { super(); this.naturalWidth = 0; images.push(this); }
    ready() { this.naturalWidth = 971; this.dispatchEvent(new Event('load')); }
    fail() { this.dispatchEvent(new Event('error')); }
  }
  const state = { Image: SpriteImage, Event, Path2D: class {} };
  vm.runInNewContext(source + '\nthis.paint=paintTraveler; this.art=WORN_TRAVELER_ART;', state);
  function canvas() {
    const draws = [], transforms = [];
    const node = Object.assign(new EventTarget(), {
      dataset: {}, isConnected: true, width: 312, height: 624,
      classList: { contains: name => name === 'preview-traveler' }
    });
    const ctx = new Proxy({ canvas: node, drawImage(...args) { draws.push(args); }, scale(...args) { transforms.push(args); } }, {
      get(target, key) { return key in target ? target[key] : key.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}; }
    });
    node.getContext = () => ctx;
    return { node, draws, transforms };
  }
  return { ...state, images, canvas };
}

test('all catalog accessories have complete body frames for every outfit and direction', () => {
  const env = setup();
  const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'site/wardrobe-catalog.json')));
  const ids = catalog.filter(p => p.category === 'accessory' && p.id !== 'bare').map(p => p.id).sort();
  assert.deepEqual(Object.keys(env.art.accessories).sort(), ids);
  assert.equal(Object.keys(env.art.atlases).length, 15);
  let frames = 0;
  for (const atlas of Object.values(env.art.atlases)) {
    const png = fs.readFileSync(path.join(__dirname, 'site', atlas.src));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), atlas.size[0]);
    assert.equal(png.readUInt32BE(20), atlas.size[1]);
    assert.equal(png[25], 6, 'RGBA transparency');
    for (const row of atlas.frames) for (const frame of row) {
      const [x, y, w, h] = frame.crop, [dx, dy, dw, dh] = frame.draw;
      assert(x >= 0 && y >= 0 && x+w <= atlas.size[0] && y+h <= atlas.size[1]);
      assert(dx >= -1 && dy >= -1 && dx+dw <= 53 && dy+dh <= 105);
      assert(Math.abs(dw/dh - w/h) < .0001, 'whole-person art keeps its aspect ratio');
      assert(frame.hand[0] > 0 && frame.hand[0] < 52 && frame.hand[1] > 0 && frame.hand[1] < 104);
      frames++;
    }
  }
  assert.equal(frames, 225);
});

test('a late atlas load cannot replace the latest outfit or a removed accessory', () => {
  const env = setup(), { node, draws } = env.canvas();
  env.paint(node, 'down', 0, 'traveler', 'bunny');
  assert.equal(node.dataset.artStatus, 'loading');
  env.paint(node, 'down', 0, 'plum', 'wizard');
  env.images[0].ready();
  assert.equal(draws.length, 0);
  assert.equal(node.dataset.wornAccessory, 'wizard');
  env.images[1].ready();
  assert.equal(draws.length, 1);
  assert.equal(node.dataset.artStatus, 'ready');
  assert.equal(node.dataset.wornOutfit, 'plum');
  env.paint(node, 'down', 0, 'sage', 'headset');
  env.paint(node, 'down', 0, 'sage', 'bare');
  env.images[2].ready();
  assert.equal(draws.length, 1);
  assert.equal(node.dataset.artStatus, 'procedural');
});

test('one atlas is reused while the complete person turns and walks', () => {
  const env = setup(), { node, draws, transforms } = env.canvas();
  env.paint(node, 'down', 0, 'traveler', 'panda');
  env.images[0].ready();
  const [group, row] = env.art.accessories.panda;
  const atlas = env.art.atlases[group+'-traveler'];
  assert.deepEqual(draws.at(-1).slice(1, 5), Array.from(atlas.frames[row][0].crop));
  env.paint(node, 'up', 1, 'traveler', 'panda');
  assert.deepEqual(draws.at(-1).slice(1, 5), Array.from(atlas.frames[row][2].crop));
  env.paint(node, 'left', 0, 'traveler', 'panda');
  assert.deepEqual(draws.at(-1).slice(1, 5), Array.from(atlas.frames[row][1].crop));
  assert(transforms.some(([x, y]) => x === -1 && y === 1));
  assert.equal(Number(node.dataset.handX), 52-atlas.frames[row][1].hand[0]);
  assert.equal(env.images.length, 1);
  assert.equal(draws.length, 3);
});

test('failed or disconnected image loads leave a usable base traveler', () => {
  const env = setup(), { node, draws } = env.canvas();
  env.paint(node, 'down', 0, 'traveler', 'crown');
  env.images[0].fail();
  assert.equal(node.dataset.artStatus, 'error');
  assert.equal(draws.length, 0);
  env.paint(node, 'down', 0, 'sage', 'halo');
  node.isConnected = false;
  env.images[1].ready();
  assert.equal(draws.length, 0);
});
