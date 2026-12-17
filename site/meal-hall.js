// One walkable room per four meals. A seat belongs to a meal, never to a screen position.
const MealHall = (() => {
  const { centers } = MealPaths;
  const directions = {
    w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0],
    arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0]
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const occupied = m => m.others + Number(m.joined);
  const status = m => {
    const left = m.capacity - occupied(m);
    return m.joined ? '已入座' : left > 0 ? `尚餘 ${left} 位` : '已額滿';
  };
  let root, world, actor, observer, events, frame, lastTick, lastPose;
  let page = 0, current = '', seats = [], player, near = -1;
  let facing = 'up', distance = 0, path = [], scale = 1;
  const held = new Set();

  // Source rectangles in the transparent 1254px atlases.
  const tables = [[6, 134, 617, 419], [629, 134, 618, 419],
    [6, 708, 617, 421], [628, 708, 618, 421]];
  const diners = [[87, 0, 270, 417], [478, 0, 294, 417], [893, 0, 270, 417],
    [100, 829, 244, 415], [88, 424, 268, 400], [488, 424, 272, 400],
    [897, 424, 261, 400], [502, 829, 244, 415], [908, 980, 232, 250]];

  function sprite(cls, [x, y, w, h], height, left, top) {
    return `<span class="meal-art ${cls}" style="height:${height}px;width:${height*w/h}px;
      left:calc(50% + ${left}px);top:calc(50% + ${top}px);
      background-size:${125400/w}% ${125400/h}%;
      background-position:${x*100/(1254-w)}% ${y*100/(1254-h)}%"></span>`;
  }

  function seating(m, index) {
    const count = m ? occupied(m) : 0;
    // Larger groups sit along both arcs of the table so the end seats stay visible.
    const back = count <= 2 ? count : count === 5 ? 2 : Math.ceil(count / 2);
    const front = count - back;
    const size = Math.min(143, 615 / Math.max(1, back, front));
    let markup = '';
    for (let i = 0; i < count; i++) {
      const facingAway = i >= back;
      const n = facingAway ? front : back;
      const offset = (facingAway ? i - back : i) - (n - 1) / 2;
      const angle = Math.PI * offset / n;
      const depth = Math.cos(angle);
      // Leave a small gap behind the lamp, especially for odd numbers of diners.
      const x = n === 1 ? (facingAway ? 88 : -69) :
        n === 2 ? offset * (facingAway ? 246 : 184) :
        !facingAway && offset === 0 ? -Math.min(46, size * 0.42) : Math.sin(angle) * 184;
      const top = facingAway
        ? 100 - size - (n > 3 ? (1 - depth) * (86 - size * 0.6) : 0)
        : -151 + (n > 2 ? (1 - depth) * (130 - size * 0.52) : 0);
      const kind = m.joined && i === count - 1 ? 0 : (i + index * 2 + 1) % 4;
      markup += sprite('meal-guest' + (facingAway ? ' meal-front' : ''),
        diners[kind + (facingAway ? 4 : 0)], size, x, top);
    }
    if (!count) {
      for (const x of [-104, 104]) markup += sprite('meal-chair', diners[8], 94, x, -110);
    }
    return markup + sprite('meal-dishes', tables[m ? index % 3 : 3], 221, 0, -123);
  }

  function table(center, i) {
    const m = seats[i];
    const label = m
      ? `<strong>${esc(m.title)}</strong><small>${status(m)}　${occupied(m)} / ${m.capacity}</small>`
      : '<small>＋　空桌</small>';
    const control = m ? `data-room="table" data-id="${esc(m.id)}" aria-expanded="false"`
      : 'data-action="new-meal" aria-label="空桌，建立飯局"';
    return `<button type="button" class="meal-table${m ? '' : ' vacant'}" ${control}
      style="left:${center.x}px;top:${center.y}px;z-index:${center.y + 80}">
      <span class="meal-setting" aria-hidden="true">${seating(m, i)}</span>
      <span class="meal-sign">${label}</span></button>`;
  }

  function detail(m) {
    const left = m.capacity - occupied(m);
    return `<button type="button" data-room="dismiss" class="meal-close" aria-label="收起飯局詳情">×</button>
      <div class="meal-paper" tabindex="0"><small>✧　${esc(m.kind)}</small>
      <h3 id="meal-name">${esc(m.title)}</h3>
      <dl>
        <dt>時間</dt><dd>${esc(m.date)}　${esc(m.time)}${m.kind === '固定午餐桌' ? ' 起，每週同日' : ''}</dd>
        <dt>集合</dt><dd>${esc(m.where)}</dd>
        <dt>發起人</dt><dd>${m.mine ? '我' : esc(m.host || '匿名旅人')}</dd>
        <dt>座位</dt><dd>${occupied(m)} / ${m.capacity} 人　·　${left ? `剩餘 ${left} 位` : '已額滿'}</dd>
      </dl>
      <p>${esc(m.description || '發起人還沒有留下簡介。')}</p></div>
      ${btn(m.joined ? '退出飯局' : left ? '加入飯局' : '已額滿',
        m.joined ? 'leave' : 'join', m.id, 'gold', !left && !m.joined)}`;
  }

  function selectMeal(id, focus = true) {
    const i = seats.findIndex(m => m.id === id);
    if (i < 0) return;
    stop();
    current = id;
    const card = root.querySelector('.meal-detail');
    root.querySelectorAll('[data-room="table"]').forEach((el, n) =>
      el.setAttribute('aria-expanded', String(i === n)));
    card.innerHTML = detail(seats[i]);
    card.hidden = false;
    card.scrollTop = 0;
    root.classList.add('has-detail');
    draw();
    if (focus && !modal.open) {
      const paper = card.querySelector('.meal-paper');
      const scrolls = paper.scrollHeight > paper.clientHeight;
      if (!scrolls) paper.removeAttribute('tabindex');
      (scrolls ? paper : card).focus({ preventScroll: true });
    }
  }

  function closeDetail() {
    if (!current || !root) return false;
    current = '';
    root.querySelector('.meal-detail').hidden = true;
    root.classList.remove('has-detail');
    const trigger = root.querySelector('[aria-expanded="true"]');
    trigger?.setAttribute('aria-expanded', 'false');
    draw();
    trigger?.focus({ preventScroll: true });
    return true;
  }

  function position(focusPoint) {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    scale = Math.max(w / 1440, h / 960, 0.56);
    const index = current ? seats.findIndex(m => m.id === current) : -1;
    const target = centers[index];
    const narrow = w < 730;
    const card = root.querySelector('.meal-detail');
    const cross = root.querySelector('.meal-cross');
    cross.hidden = !narrow || w / scale >= 1070 || !!current;
    const right = player.x < 720;
    cross.classList.toggle('right', right);
    const label = right ? '往右走' : '往左走';
    if (cross.getAttribute('aria-label') !== label) {
      cross.setAttribute('aria-label', label);
      cross.textContent = right ? '›' : '‹';
    }
    const anchor = focusPoint || target || player;
    const offset = (length, span, center) => Math.min(0, Math.max(length - span * scale, length / 2 - center * scale));
    const limit = Math.min(w / scale * 0.31, 132);
    const bias = narrow && !target && !focusPoint ? Math.max(-limit, Math.min(limit, player.x - 720)) : 0;
    const x = offset(w, 1440, anchor.x + bias);
    // Keep the chosen table above the bottom sheet even when it is in the lower row.
    const bottomSheet = target && narrow && h > 464;
    const viewHeight = bottomSheet ? h - card.offsetHeight : h;
    const y = offset(viewHeight, 960, anchor.y - (bottomSheet ? 115 : target ? 60 : 100));
    world.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    if (target) {
      const side = target.x < 720 ? 1 : -1;
      const edge = x + (target.x + side * 212) * scale;
      const left = side > 0 ? edge : edge - card.offsetWidth;
      card.style.setProperty('--card-x', Math.min(w - card.offsetWidth - 14, Math.max(14, left)) + 'px');
      card.style.setProperty('--card-y', Math.max(76, Math.min(h - card.offsetHeight - 12,
        y + target.y * scale - card.offsetHeight / 2)) + 'px');
    }
  }

  function draw(walking = false) {
    actor.style.left = player.x + 'px';
    actor.style.top = player.y + 'px';
    actor.style.zIndex = Math.round(player.y);
    actor.style.setProperty('--depth', 0.83 + player.y / 3000);
    const stride = walking && !reducedMotion.matches ? 1 + Math.floor(distance / 20) % 2 : 0;
    if (lastPose !== facing + stride) {
      const outfit = data.personal.equipped;
      paintTraveler(actor.querySelector('canvas'), facing, stride, outfit.outfit, outfit.accessory);
      lastPose = facing + stride;
    }
    root.querySelectorAll('.meal-table').forEach((el, i) => {
      const depth = centers[i].y - player.y;
      const width = seats[i] ? 184 : 104;
      el.classList.toggle('passing', depth > 0 && depth < 250 &&
        Math.abs(player.x - centers[i].x) < width && !current);
    });
    const next = MealPaths.nearest(player);
    if (near !== next) {
      near = next;
      root.querySelectorAll('.meal-table').forEach((el, i) => el.classList.toggle('near', i === near));
      const hint = root.querySelector('.meal-prompt');
      hint.hidden = near < 0;
      hint.textContent = seats[near] ? '查看 ' + seats[near].title : '建立飯局';
      root.querySelector('.meal-tip').hidden = near >= 0;
    }
    position();
  }

  function stop() {
    cancelAnimationFrame(frame);
    held.clear();
    path = [];
    frame = 0;
    if (!root) return;
    root.querySelector('.meal-target').hidden = true;
    draw();
  }

  function tick(now) {
    frame = 0;
    if (modal.open || !sheet.open || document.hidden) return stop();
    const span = Math.max(0, Math.min(now - lastTick, 50)) * 0.32;
    lastTick = now;
    const from = player;
    if (held.size) {
      let dx = 0, dy = 0;
      for (const key of held) {
        dx += directions[key][0];
        dy += directions[key][1];
      }
      const unit = span / (Math.hypot(dx, dy) || 1);
      player = MealPaths.step(from, dx * unit, dy * unit);
    } else if (path.length) {
      const dx = path[0].x - from.x, dy = path[0].y - from.y;
      const length = Math.hypot(dx, dy);
      player = length <= span ? path.shift() :
        { x: from.x + dx * span / length, y: from.y + dy * span / length };
    }
    const x = player.x - from.x, y = player.y - from.y;
    if (x || y) {
      facing = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
      distance += Math.hypot(x, y);
    }
    if (!held.size && !path.length) return stop();
    draw(Boolean(x || y));
    frame = requestAnimationFrame(tick);
  }

  function start() {
    if (frame) return;
    lastTick = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function approach(event) {
    if (event.target.closest('button')) return;
    if (closeDetail()) return;
    root.focus({ preventScroll: true });
    const bounds = world.getBoundingClientRect();
    const point = { x: (event.clientX - bounds.left) / scale, y: (event.clientY - bounds.top) / scale };
    walkTo(point);
  }

  function walkTo(point) {
    path = MealPaths.route(player, point);
    if (!path.length) return stop();
    const marker = root.querySelector('.meal-target');
    marker.style.left = path.at(-1).x + 'px';
    marker.style.top = path.at(-1).y + 'px';
    marker.hidden = false;
    start();
  }

  function keydown(e) {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || modal.open || !sheet.open ||
      e.target.closest('input, textarea, select')) return;
    const key = e.key.toLowerCase();
    if (key === 'e' && !e.repeat && near >= 0 && !current) {
      e.preventDefault();
      root.querySelectorAll('.meal-table')[near].click();
    } else if (Object.hasOwn(directions, key)) {
      if (current && key.startsWith('arrow') && e.target.closest('.meal-detail')) return;
      e.preventDefault();
      closeDetail();
      path = [];
      root.querySelector('.meal-target').hidden = true;
      held.add(key);
      start();
    }
  }

  function detach() {
    events?.abort();
    observer?.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    held.clear();
    path = [];
    root = world = actor = lastPose = null;
    near = -1;
  }

  function reset() {
    detach();
    player = null;
    current = '';
    seats = [];
    page = 0;
    facing = 'up';
  }

  function mount(panel) {
    detach();
    // The server and form prepend records. Keep existing tables in place as new ones open.
    const meals = data.meals.slice().reverse();
    if (demoMode && meals[0]?.id === 'table2' && meals[1]?.id === 'table1')
      [meals[0], meals[1]] = [meals[1], meals[0]];
    const pages = Math.max(1, Math.ceil(meals.length / centers.length));
    const selectedIndex = meals.findIndex(m => m.id === current);
    if (selectedIndex < 0) current = '';
    page = current ? Math.floor(selectedIndex / centers.length) : Math.min(pages - 1, Math.max(0, page));
    seats = meals.slice(page * centers.length, (page + 1) * centers.length);
    player ??= innerHeight < 490 ? { x: 720, y: 457 }
      : innerWidth < 746 ? { x: 544, y: 556 } : { x: 720, y: 850 };
    const navigation = meals.map((m, i) =>
      `<option value="${esc(m.id)}">${i+1}　${esc(m.title)} · ${status(m)}</option>`).join('');
    const pager = pages > 1 ? `<nav class="meal-pages" aria-label="切換餐區">
      <button data-room="previous" aria-label="上一區" ${page ? '' : 'disabled'}>‹</button>
      第 ${page + 1} / ${pages} 區
      <button data-room="next" aria-label="下一區" ${page + 1 < pages ? '' : 'disabled'}>›</button>
      </nav>` : '';
    panel.innerHTML = `<div class="meal-hall" tabindex="-1">
      <div class="meal-world">
        <span class="meal-fire" aria-hidden="true"></span>
        ${centers.map(table).join('')}
        <span class="meal-target" hidden></span>
        <div class="meal-walker" aria-hidden="true"><canvas></canvas></div>
      </div>
      <header class="meal-head">
        <div class="meal-brand"><small>✧　FOREST TABLE</small><h2 id="module-title">森林餐酒館</h2></div>
        <span class="meal-mode">${demoMode ? '虛構展示' : usingAccount() ? '帳號模式' : '本機模式'}</span>
        <div class="meal-tools">
          <select aria-label="飯局導覽" ${meals.length ? '' : 'disabled'}>
            <option value="">飯局導覽</option>${navigation}
          </select>
          ${btn('＋ 建立飯局', 'new-meal', '', 'gold')}
        </div>
      </header>
      <button type="button" class="meal-cross" data-room="cross" hidden></button>
      <footer class="meal-controls">${pager}
        <span class="meal-tip">${meals.length
          ? '<span>WASD、方向鍵或</span>點地移動　·　直接選桌<span>或靠近按 E</span>'
          : '還沒有飯局，點空桌邀請飯友吧！'}</span>
        <button class="meal-prompt" type="button" data-room="near" aria-live="polite" hidden></button>
      </footer>
      <aside class="meal-detail" tabindex="-1" aria-labelledby="meal-name" hidden></aside>
    </div>`;
    root = panel.querySelector('.meal-hall');
    world = root.querySelector('.meal-world');
    actor = root.querySelector('.meal-walker');
    events = new AbortController();
    const { signal } = events;
    window.addEventListener('keydown', keydown, { signal });
    window.addEventListener('keyup', e => held.delete(e.key.toLowerCase()), { signal });
    window.addEventListener('blur', stop, { signal });
    document.addEventListener('visibilitychange', stop, { signal });
    // Keyboard focus can move to a table outside the cropped phone viewport.
    world.onfocusin = e => {
      if (e.target.matches('.meal-table:focus-visible') && !current) {
        const i = [...world.querySelectorAll('.meal-table')].indexOf(e.target);
        const center = centers[i];
        const bounds = e.target.getBoundingClientRect();
        const room = root.getBoundingClientRect();
        if (bounds.left < room.left || bounds.right > room.right ||
          bounds.top < room.top || bounds.bottom > room.bottom) position(center);
      }
    };
    world.onclick = approach;
    root.querySelector('select').onchange = e => {
      const id = e.target.value;
      e.target.value = '';
      if (!id) return;
      if (seats.some(m => m.id === id)) selectMeal(id);
      else {
        current = id;
        mount(panel);
      }
    };
    observer = new ResizeObserver(() => position());
    observer.observe(root);
    draw();
    if (current) selectMeal(current);
  }

  function action(name, id) {
    if (name === 'retry') return reloadData().then(render);
    if (name === 'table') selectMeal(id);
    if (name === 'dismiss') closeDetail();
    if (name === 'cross') walkTo({ x: player.x < 720 ? 896 : 544, y: 556 });
    if (name === 'near' && near >= 0) root.querySelectorAll('.meal-table')[near].click();
    if (name === 'next' || name === 'previous') {
      current = '';
      page += name === 'next' ? 1 : -1;
      mount(panel);
      const pager = root.querySelector('.meal-pages');
      (pager.querySelector(`[data-room="${name}"]:enabled`) || pager.querySelector(':enabled')).focus();
    }
  }

  return { mount, reset, action, closeDetail, created(id) { current = id; } };
})();
