const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const source = readFileSync(join(__dirname, 'site/effects.js'), 'utf8');

function setup(reduced = false) {
  let now = 0, next = 0;
  const frames = new Map(), timers = new Map(), canvases = [];
  const window = new EventTarget(), dialog = new EventTarget(), label = {};
  const button = Object.assign(new EventTarget(), {
    querySelector: () => label, style: { setProperty() {} }
  });
  const walker = {
    isConnected: true, closest: () => null,
    append(canvas) { canvas.isConnected = true; canvases.push(canvas); }
  };
  const preview = { ...walker, closest: () => dialog };
  const document = Object.assign(new EventTarget(), {
    querySelector: () => dialog.open ? dialog : null,
    getElementById: id => id === 'play-effect' ? button : walker,
    createElement: () => ({
      dataset: {},
      setAttribute() {}, getContext: () => null,
      remove() { this.isConnected = false; }
    })
  });
  const state = {
    document, window, performance: { now: () => now }, matchMedia: () => ({ matches: reduced }),
    requestAnimationFrame(fn) { frames.set(++next, fn); return next; },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout(fn, ms) { timers.set(++next, { fn, due: now + ms }); return next; },
    clearTimeout: id => timers.delete(id)
  };
  vm.runInNewContext(source, state);
  function tick(time) {
    now = time;
    for (const [id, { fn, due }] of [...timers]) {
      if (due <= now) { timers.delete(id); fn(); }
    }
    for (const [id, fn] of [...frames]) { frames.delete(id); fn(now); }
  }
  const click = () => button.dispatchEvent(new Event('click'));
  const key = options => window.dispatchEvent(Object.assign(new Event('keydown'), { key: 'f', ...options }));
  state.refreshEffectButton('firework');
  return { ...state, label, button, click, key, tick, canvases, frames, timers, preview, dialog };
}

test('click and F share a five-second deadline across renders and outfit changes', () => {
  const env = setup();
  env.click();
  assert.equal(env.label.textContent, '冷卻 5 秒');
  assert.equal(env.button.disabled, true);
  env.tick(1000);
  assert.equal(env.label.textContent, '冷卻 4 秒');
  env.refreshEffectButton('quiet');
  assert.equal(env.button.hidden, true);
  env.refreshEffectButton('sparkler');
  assert.equal(env.timers.size, 1);
  env.tick(2800);
  assert.equal(env.frames.size, 0);
  env.tick(4999);
  env.key();
  env.click();
  assert.equal(env.canvases.length, 1);
  assert.equal(env.label.textContent, '冷卻 1 秒');
  env.tick(5000);
  assert.equal(env.button.disabled, false);
  env.key();
  assert.equal(env.canvases.length, 2);
});

test('open dialogs, keyboard repeat, and hidden tabs cannot trigger casting', () => {
  const env = setup();
  env.dialog.open = true;
  env.key();
  env.click();
  env.dialog.open = false;
  env.key({ repeat: true });
  env.key({ ctrlKey: true });
  env.key({ isComposing: true });
  assert.equal(env.canvases.length, 0);
  env.key();
  env.document.hidden = true;
  env.document.dispatchEvent(new Event('visibilitychange'));
  env.tick(5100);
  env.click();
  assert.equal(env.canvases.length, 1);
  assert.equal(env.canvases[0].isConnected, false);
  assert.equal(env.timers.size + env.frames.size, 0);
  env.document.hidden = false;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.button.disabled, false);
});

test('reduced-motion previews have one timer and do not start a forest cooldown', () => {
  const env = setup(true);
  env.dialog.open = true;
  for (let i = 0; i < 100; i++) env.playForestEffect(env.preview, 'sparkler');
  env.tick(16);
  assert.equal(env.canvases.length, 1);
  assert.equal(env.frames.size, 0);
  assert.equal(env.timers.size, 1);
  env.playForestEffect(env.preview, 'firework');
  assert.equal(env.canvases[0].isConnected, false);
  assert.equal(env.timers.size, 0);
  env.tick(32);
  env.dialog.open = false;
  env.dialog.dispatchEvent(new Event('close'));
  assert.equal(env.timers.size + env.frames.size, 0);
  env.click();
  assert.equal(env.canvases.length, 3);
});
