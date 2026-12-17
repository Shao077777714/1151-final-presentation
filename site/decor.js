// Coordinates are in the original village artwork, independent of zoom or screen size.
// Expand the protected rectangles by the full decoration footprint. The remaining
// ground is exactly where its bottom anchor may be placed.
function decorExclusions({ size, anchor, blocked }) {
  return Object.entries(blocked).map(([id, [left, top, right, bottom]]) => ({
    id, left: left - size / 2, top: top - size + anchor,
    right: right + size / 2, bottom: bottom + anchor
  }));
}

function decorProblem({ x, y }, ground, exclusions) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return '請選擇有效的位置。';
  const overlap = exclusions.find((r) =>
    x > r.left && x < r.right && y > r.top && y < r.bottom
  );
  if (overlap) {
    const place = destinations.find((p) => p.id === overlap.id);
    return `與${place.name}重疊，請移到空地。`;
  }
  if (!inside(x, y, ground)) return '超出空地範圍，請移到亮起的區域。';
  return '';
}

function drawDecorGround(canvas, ground, exclusions) {
  canvas.width = worldSize.w;
  canvas.height = worldSize.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  // Cut a window through the shaded map for all legal positions.
  ctx.beginPath();
  for (const [x, y] of ground) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  for (const r of exclusions) ctx.clearRect(r.left, r.top, r.right - r.left, r.bottom - r.top);
  ctx.globalCompositeOperation = 'source-out';
  ctx.fillStyle = 'rgba(5, 18, 37, .48)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

async function openDecorEditor() {
  const item = data.personal?.equipped.decor;
  if (!item || item === 'none' || loading || readError) return;
  stop();
  openDialog('調整裝飾位置', '<section class="decor-editor"><p role="status">正在展開森林地圖…</p></section>');
  modal.dataset.room = 'decor';
  const node = modal.querySelector('.decor-editor');
  const current = () => modal.open && node.isConnected;
  let layout, catalog;
  try {
    [layout, catalog] = await Promise.all([
      fetch('./decor-layout.json').then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      }),
      loadWardrobeCatalog()
    ]);
  } catch {
    if (current()) {
      node.innerHTML = '<p role="alert">暫時無法展開地圖。</p><button class="secondary">重新載入</button>';
      node.querySelector('button').onclick = openDecorEditor;
    }
    return;
  }
  if (!current()) return;
  const { ground, size, anchor } = layout;
  const exclusions = decorExclusions(layout);
  const name = catalog.find((piece) => piece.id === item)?.name || '裝飾';
  node.innerHTML = `
    <p class="decor-tip" id="decor-tip">拖曳或點選亮起的空地，方向鍵可微調。</p>
    <div class="decor-map" tabindex="0" aria-label="移動${esc(name)}" aria-describedby="decor-tip decor-status" role="group">
      <div class="decor-village forest-art" aria-hidden="true">
        <div class="terrain"></div>
        <canvas class="decor-ground"></canvas>
        <div class="decor-token"><canvas></canvas></div>
      </div>
    </div>
    <div class="decor-tools">
      <div class="decor-summary">
        <strong>${esc(name)}</strong>
        <p id="decor-status" role="status"></p>
      </div>
      <div class="decor-steps" role="group" aria-label="微調位置">
        <button data-step="left" aria-label="向左移">←</button>
        <button data-step="up" aria-label="向上移">↑</button>
        <button data-step="down" aria-label="向下移">↓</button>
        <button data-step="right" aria-label="向右移">→</button>
      </div>
      <div class="decor-actions">
        <button class="secondary" data-action="close">取消</button>
        <button class="gold">確認放置</button>
      </div>
    </div>`;
  const map = node.querySelector('.decor-map');
  const village = node.querySelector('.decor-village');
  const mask = node.querySelector('.decor-ground');
  const token = node.querySelector('.decor-token');
  const status = node.querySelector('#decor-status');
  const save = node.querySelector('.gold');
  const px = (x) => x * 100 / worldSize.w + '%';
  const py = (y) => y * 100 / worldSize.h + '%';
  village.dataset.background = data.personal.equipped.background;
  for (const { id } of stations) {
    const { label, base, height } = landmarks[id];
    const art = stationArt(id);
    art.className = 'decor-station';
    art.style.left = px(label[0]);
    art.style.top = py(base);
    art.style.height = py(height);
    village.insertBefore(art, mask);
  }
  drawDecorGround(mask, ground, exclusions);
  paintForestDecor(token.querySelector('canvas'), item);
  token.style.width = px(size);
  const initial = data.personal.decorPositions?.[item] || defaultDecorPosition;
  let point, drag, busy = false;
  function preview(x, y) {
    if (busy) return;
    point = {
      x: clamp(Math.round(x), size / 2, worldSize.w - size / 2),
      y: clamp(Math.round(y), anchor, worldSize.h - size + anchor)
    };
    token.style.left = px(point.x);
    token.style.top = py(point.y - anchor);
    const problem = decorProblem(point, ground, exclusions);
    node.classList.toggle('blocked', Boolean(problem));
    save.disabled = Boolean(problem);
    const message = problem || '可以放置';
    if (status.textContent !== message) status.textContent = message;
  }
  function coordinates(e) {
    const rect = village.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * worldSize.w / rect.width,
      y: (e.clientY - rect.top) * worldSize.h / rect.height
    };
  }
  map.onpointerdown = (e) => {
    if (busy || drag || e.button !== 0) return;
    map.focus({ preventScroll: true });
    map.setPointerCapture(e.pointerId);
    const pos = coordinates(e);
    // Keep the point grabbed on the illustration under the pointer during a drag.
    const grabbed = token.contains(e.target);
    drag = { id: e.pointerId, dx: grabbed ? point.x - pos.x : 0, dy: grabbed ? point.y - pos.y : 0 };
    if (!grabbed) preview(pos.x, pos.y);
  };
  map.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    const pos = coordinates(e);
    preview(pos.x + drag.dx, pos.y + drag.dy);
  };
  map.onlostpointercapture = () => { drag = null; };
  function nudge(dir) {
    const [dx, dy] = directions[dir];
    preview(point.x + dx * 10, point.y + dy * 10);
  }
  for (const step of node.querySelectorAll('[data-step]'))
    step.onclick = () => nudge(step.dataset.step);
  node.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const dir = movementKeys[e.key.toLowerCase()];
    if (dir) {
      e.preventDefault();
      nudge(dir);
    } else if (e.target === map && e.key === 'Enter' && !e.repeat) save.click();
  };
  save.onclick = async () => {
    if (busy || decorProblem(point, ground, exclusions)) return;
    busy = true;
    save.disabled = true;
    save.textContent = '儲存中…';
    try {
      await updateData(({ personal }) => {
        if (personal.equipped.decor !== item || !personal.owned.includes(item))
          throw new FormIssue('使用中的裝飾已變更，請重新選擇。');
        personal.decorPositions ??= {};
        personal.decorPositions[item] = point;
        return { action: 'move-decor', item, ...point };
      });
      render();
      if (current()) {
        modal.close();
        notify(`已放好「${name}」。`);
      }
    } catch (error) {
      if (!current()) return;
      busy = false;
      status.textContent = error instanceof FormIssue ? error.message : '儲存失敗，請再試一次。';
      save.textContent = '確認放置';
      save.disabled = false;
    }
  };
  preview(initial.x, initial.y);
  map.focus({ preventScroll: true });
}
