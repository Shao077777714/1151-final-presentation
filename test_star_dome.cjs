const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const source = readFileSync(join(__dirname, 'site/star-dome.js'), 'utf8');

// Small browser fakes let us exercise animation timing and cleanup without a
// display, real student content, or changes to browser/system preferences.
function environment(reduce = false, hasCanvas = true) {
  const frames = new Map();
  const dialogs = [];
  let next = 0;
  const ctx = new Proxy({}, { get: (_, key) => key.startsWith('create')
    ? () => ({ addColorStop() {} }) : () => {} });
  const element = () => ({
    listeners: {}, clientWidth: 375, clientHeight: 812, hidden: true,
    style: { setProperty() {} },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    removeEventListener(name) { delete this.listeners[name]; },
    setAttribute() {}, getContext: () => hasCanvas ? ctx : null,
    showModal() { this.open = true; }, close() { this.open = false; },
    remove() { this.removed = true; },
    querySelector(selector) { return this.children[selector]; },
    querySelectorAll: () => []
  });
  const caption = { textContent: '' };
  const field = element();
  field.children = { canvas: element(), '.dome-bearing': {} };
  const root = element();
  root.children = { '.dome-field': field, '[data-dome-home]': element(), '.dome-visible': {} };
  const modal = element();
  const intro = element();
  const preference = { ...element(), matches: reduce };
  const document = {
    hidden: false, addEventListener() {}, removeEventListener() {},
    getElementById: () => intro, body: { append() {} },
    createElement() {
      const dialog = element();
      dialog.children = { canvas: element(), button: element(), '.flight-caption p': caption };
      dialogs.push(dialog);
      return dialog;
    }
  };
  const state = {
    document, modal, location: { hash: '#stars' }, AbortController,
    matchMedia: () => preference, devicePixelRatio: 1,
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame(callback) { frames.set(++next, callback); return next; },
    cancelAnimationFrame: id => frames.delete(id),
    data: { stars: [{ id: 'test-star', mood: '平靜' }] }, moods: { 平靜: '#a7d9c4' }
  };
  vm.runInNewContext(source + '\nthis.dome = StarDome;', state);
  state.dome.mount(root, state.data.stars);
  const tick = time => {
    const pending = [...frames.values()]; frames.clear();
    for (const callback of pending) callback(time);
  };
  return { ...state, frames, dialogs, tick, preference, caption };
}

test('stable star positions span all quadrants of the upper hemisphere', () => {
  const { dome } = environment();
  const quadrants = new Set();
  for (let i = 0; i < 500; i++) {
    const id = 'star-' + i;
    const p = dome.position(id);
    assert.deepEqual(p, dome.position(id));
    assert(p.alt > 0 && p.alt < Math.PI / 2);
    assert(p.az >= 0 && p.az < Math.PI * 2);
    quadrants.add(Math.floor(p.az / (Math.PI / 2)));
  }
  assert.equal(quadrants.size, 4);
});

test('aimed stars are centred on desktop, portrait and landscape viewports', () => {
  const { dome } = environment();
  for (const [w, h] of [[1440, 818], [375, 702], [844, 330]]) {
    for (let i = 0; i < 60; i++) {
      const p = dome.position('star-' + i);
      const point = dome.project(p, { yaw: p.az, pitch: p.alt }, w, h);
      assert(Math.abs(point.x - w / 2) < 1e-7);
      assert(Math.abs(point.y - h / 2) < 1e-7);
    }
    assert.equal(dome.project({ az: Math.PI, alt: 0 }, { yaw: 0, pitch: 0 }, w, h), null);
  }
});

test('reduced motion goes straight to the saved star without a flight overlay', async () => {
  const env = environment(true);
  await env.dome.launch('test-star');
  assert.equal(env.dialogs.length, 0);
  assert.equal(env.data.stars.length, 1);
  env.dome.unmount();
  assert.equal(env.frames.size, 0);
});

test('flight reaches its arrival flare then removes the full-screen overlay', async () => {
  const env = environment();
  const done = env.dome.launch('test-star');
  assert.equal(env.dialogs[0].open, true);
  for (let time = 0; time <= 2304; time += 64) env.tick(time);
  assert.equal(env.caption.textContent, '你的心情，在這裡亮起。');
  for (let time = 2368; time <= 3584; time += 64) env.tick(time);
  await done;
  assert.equal(env.dialogs[0].removed, true);
  assert.equal(env.dialogs[0].open, false);
  env.dome.unmount();
  assert.equal(env.frames.size, 0);
});

test('skip, Escape, navigation and a motion-preference change all clean up', async () => {
  for (const action of ['skip', 'escape', 'navigate', 'reduce']) {
    const env = environment();
    const done = env.dome.launch('test-star');
    const dialog = env.dialogs[0];
    if (action === 'skip') dialog.children.button.onclick();
    if (action === 'escape') dialog.listeners.cancel({ preventDefault() {} });
    if (action === 'navigate') env.dome.reset();
    if (action === 'reduce') {
      env.preference.matches = true;
      env.preference.listeners.change();
    }
    await done;
    assert.equal(dialog.removed, true, action);
    assert.equal(env.data.stars.length, 1, action + ' must keep the saved star');
    env.dome.unmount();
    assert.equal(env.frames.size, 0, action);
  }
});

test('missing Canvas support finishes gracefully and preserves the saved star', async () => {
  const env = environment(false, false);
  const done = env.dome.launch('test-star');
  env.tick(0);
  await done;
  assert.equal(env.dialogs[0].removed, true);
  assert.equal(env.data.stars.length, 1);
  env.dome.unmount();
});
