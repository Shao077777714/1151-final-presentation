/* Flexible, two-sided paper strips roll over the spine. Arc length stays
   constant as the sheet bends; the readable diary stays in the normal DOM. */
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
    if (text) text.dataset.paperScroll = page.querySelector('.journal-text').dataset.paperScroll
      ?? String(page.querySelector('.journal-text').scrollTop);
    return clone;
  }
  function snapshot(root) {
    const book = root.querySelector('.open-book');
    if (!book || reduced() || typeof book.animate !== 'function') return null;
    return { left: copy(book.querySelector('.book-left')), right: copy(book.querySelector('.book-right')), reading: book.classList.contains('is-reading') };
  }
  function paperShape(progress, width, direction = 1, count = 22) {
    const t = Math.max(0, Math.min(1, progress));
    const p = t * t * t * (t * (t * 6 - 15) + 10);
    const flex = 1.05 * Math.sin(Math.PI * p) * (1 - p * .25);
    const landing = Math.max(0, (t - .78) / .22);
    const ripple = .075 * Math.sin(landing * Math.PI * 2) * Math.sin(landing * Math.PI);
    const step = width / count;
    let x = 0, z = 0;
    return Array.from({ length: count }, (_, i) => {
      const s = (i + .5) / count;
      // The free edge leads the turn, then gently unfurls onto the other page.
      const bend = Math.max(0, Math.min(Math.PI, Math.PI * p + flex * s ** .8 + ripple * s * s));
      const angle = -direction * bend;
      const strip = { x, z, angle };
      x += direction * Math.cos(bend) * step;
      z += Math.sin(bend) * step;
      return strip;
    });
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
    const width = book.clientWidth / 2, height = book.clientHeight;
    const count = 22, stripWidth = width / count;
    const frontPage = next ? before.right : before.left;
    const backPage = next ? left : right;
    const strips = Array.from({ length: count }, (_, i) => {
      const strip = document.createElement('div');
      strip.className = 'book-paper-strip';
      strip.style.width = (stripWidth + .65) + 'px';
      strip.style.left = next ? '0px' : -stripWidth + 'px';
      strip.style.transformOrigin = next ? '0 50%' : stripWidth + 'px 50%';
      for (const back of [false, true]) {
        const face = document.createElement('div');
        face.className = 'book-turn-face ' + (back ? 'turn-back' : 'turn-front');
        const page = copy(back ? backPage : frontPage);
        const crop = back === next ? count - 1 - i : i;
        page.style.width = width + 'px';
        page.style.height = height + 'px';
        page.style.left = -crop * stripWidth + 'px';
        face.append(page);
        strip.append(face);
      }
      leaf.append(strip);
      return strip;
    });
    const stationary = document.createElement('div');
    stationary.className = 'book-turn-stationary ' + (next ? 'stationary-left' : 'stationary-right');
    stationary.inert = true;
    stationary.setAttribute('aria-hidden', 'true');
    stationary.append(next ? before.left : before.right);
    const shadow = document.createElement('div');
    shadow.className = 'book-paper-shadow';
    shadow.setAttribute('aria-hidden', 'true');
    book.append(shadow, stationary, leaf);
    if (before.reading) {
      book.classList.add('is-reading');
      // Establish the prior reading pose before easing down for this turn.
      void book.offsetWidth;
    }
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
    for (const text of book.querySelectorAll('[data-paper-scroll]')) {
      text.scrollTop = Number(text.dataset.paperScroll);
    }
    let raf = 0, elapsed = 0, last = null;
    let cleaned = false;
    function cleanup(focus = false) {
      if (cleaned) return;
      cleaned = true;
      preference.removeEventListener('change', motionChanged);
      document.removeEventListener('visibilitychange', visibilityChanged);
      resize.disconnect();
      cancelAnimationFrame(raf);
      leaf.remove(); stationary.remove(); shadow.remove();
      if (focus) book.classList.add('is-reading');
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
    function visibilityChanged() {
      cancelAnimationFrame(raf);
      last = null;
      if (!document.hidden && !cleaned) raf = requestAnimationFrame(frame);
    }
    const resize = new ResizeObserver(() => {
      if (Math.abs(book.clientWidth / 2 - width) > 1 || Math.abs(book.clientHeight - height) > 1) cleanup(true);
    });
    function frame(now) {
      if (cleaned || document.hidden) return;
      if (last !== null) elapsed += Math.min(now - last, 64);
      last = now;
      const progress = Math.max(0, Math.min(1, (elapsed - 140) / 1160));
      const shape = paperShape(progress, width, next ? 1 : -1, count);
      shape.forEach((point, i) => {
        strips[i].style.transform = `translate3d(${point.x}px,0,${point.z + .8}px) rotateY(${point.angle}rad)`;
        strips[i].style.setProperty('--paper-shade', String(.02 + Math.abs(Math.sin(point.angle)) * .22));
      });
      const lift = Math.sin(Math.PI * progress);
      const tip = shape[count - 1].x;
      shadow.style.width = Math.max(14, Math.abs(tip)) + 'px';
      shadow.style.transform = `translateX(${Math.min(0, tip)}px)`;
      shadow.style.opacity = String(lift * .3);
      shadow.style.filter = `blur(${5 + lift * 9}px)`;
      if (progress === 1) cleanup(true);
      else raf = requestAnimationFrame(frame);
    }
    preference.addEventListener('change', motionChanged);
    document.addEventListener('visibilitychange', visibilityChanged);
    resize.observe(book);
    current = { book, cleanup };
    // Lay out the flat sheet before its first paint so strips never stack at the spine.
    frame(performance.now());
    return true;
  }
  return { snapshot, turn, paperShape, busy: () => Boolean(current), stop: () => current?.cleanup() };
})();
