/* A temporary, inert two-sided paper leaf turns over the new spread. The
   real diary content remains in the normal DOM for reading and editing. */
const DiaryBook = (() => {
  let current = null;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function copy(page) {
    const clone = page.cloneNode(true);
    for (const node of [clone, ...clone.querySelectorAll('[id],label[for]')]) {
      node.removeAttribute('id');
      node.removeAttribute('for');
    }
    clone.inert = true;
    clone.setAttribute('aria-hidden', 'true');
    const text = clone.querySelector('.journal-text');
    if (text) text.scrollTop = page.querySelector('.journal-text').scrollTop;
    return clone;
  }
  function snapshot(root) {
    const book = root.querySelector('.open-book');
    if (!book || reduced() || typeof book.animate !== 'function') return null;
    return { left: copy(book.querySelector('.book-left')), right: copy(book.querySelector('.book-right')) };
  }
  function turn(root, direction, before) {
    const book = root.querySelector('.open-book');
    if (!before || !book || reduced()) return false;
    const next = direction === 'next';
    const left = book.querySelector('.book-left');
    const right = book.querySelector('.book-right');
    const leaf = document.createElement('div');
    leaf.className = 'book-turn-leaf ' + (next ? 'turn-next' : 'turn-previous');
    leaf.inert = true;
    leaf.setAttribute('aria-hidden', 'true');
    const front = document.createElement('div');
    const back = document.createElement('div');
    front.className = 'book-turn-face turn-front';
    back.className = 'book-turn-face turn-back';
    front.append(next ? before.right : before.left);
    back.append(copy(next ? left : right));
    leaf.append(front, back);
    const stationary = document.createElement('div');
    stationary.className = 'book-turn-stationary ' + (next ? 'stationary-left' : 'stationary-right');
    stationary.inert = true;
    stationary.setAttribute('aria-hidden', 'true');
    stationary.append(next ? before.left : before.right);
    book.append(stationary, leaf);
    book.classList.add('is-turning');
    book.setAttribute('aria-busy', 'true');
    left.inert = right.inert = true;
    const controls = [...root.querySelectorAll('[data-room="previous"],[data-room="next"]')];
    const disabled = controls.map(button => button.disabled);
    controls.forEach(button => { button.disabled = true; });
    const status = root.querySelector('.book-turn-status');
    status.textContent = next ? '正在翻到下一頁…' : '正在翻到上一頁…';
    book.focus({ preventScroll: true });
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    let animation;
    let cleaned = false;
    function cleanup(focus = false) {
      if (cleaned) return;
      cleaned = true;
      preference.removeEventListener('change', motionChanged);
      animation?.cancel();
      leaf.remove(); stationary.remove();
      book.classList.remove('is-turning');
      book.removeAttribute('aria-busy');
      left.inert = right.inert = false;
      controls.forEach((button, i) => { button.disabled = disabled[i]; });
      if (current?.book === book) current = null;
      if (!book.isConnected) return;
      status.textContent = '已翻到第 ' + (roomView.page + 1) + ' 頁。';
      if (focus && document.activeElement === book) {
        const target = root.querySelector(`.room-pager [data-room="${direction}"]:not(:disabled)`)
          || root.querySelector('.room-pager button:not(:disabled)');
        target?.focus({ preventScroll: true });
      }
    }
    function motionChanged() { if (preference.matches) cleanup(true); }
    preference.addEventListener('change', motionChanged);
    current = { book, cleanup };
    try {
      animation = leaf.animate([
        { transform: 'rotateY(0deg)' },
        { transform: `rotateY(${next ? -90 : 90}deg)`, offset: 0.5 },
        { transform: `rotateY(${next ? -180 : 180}deg)` }
      ], { duration: 850, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
      animation.finished.then(() => cleanup(true), () => cleanup());
    } catch {
      cleanup(true);
    }
    return true;
  }
  return { snapshot, turn, busy: () => Boolean(current), stop: () => current?.cleanup() };
})();
