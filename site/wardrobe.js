const wardrobeCategories = {
  background: '背景',
  outfit: '服裝',
  accessory: '配件',
  decor: '裝飾',
  effect: '特效'
};
const wardrobeTiers = { 5: '入門', 10: '精選', 15: '典藏' };

let wardrobeView;

function openWardrobe(initialItem) {
  openDialog(
    '裝扮商城',
    `<section class="wardrobe">
      <div class="wardrobe-purse" aria-label="金幣餘額">${detailIcon('coin')}<b data-balance>—</b><span>金幣</span></div>
      <p class="wardrobe-loading" role="status">正在打開裝扮收藏…</p>
      <button type="button" class="wardrobe-retry secondary" hidden>重新載入</button>
      <div class="wardrobe-layout" hidden>
        <figure class="wardrobe-frame">
          <div class="wardrobe-landscape" aria-hidden="true"></div>
          <figcaption>
            <span class="wardrobe-preview-label" role="status" aria-live="polite"></span>
            <strong class="wardrobe-piece-name"></strong>
            <button type="button" class="wardrobe-replay" hidden>重播特效</button>
          </figcaption>
        </figure>
        <section class="wardrobe-inventory" aria-label="裝扮收藏">
          <div class="wardrobe-categories" role="group" aria-label="裝扮類別">
            ${Object.entries(wardrobeCategories)
              .map(
                ([key, label]) =>
                  `<button type="button" data-category="${key}" aria-pressed="false">
                    ${detailIcon(key)}<span>${label}</span>
                  </button>`
              )
              .join('')}
          </div>
          <div class="collection-header">
            <select class="wardrobe-price" aria-label="篩選商品價位">
              <option value="">全部價位</option>
              ${Object.entries(wardrobeTiers)
                .map(([price, name]) => `<option value="${price}">${name} ${price} 金幣</option>`)
                .join('')}
            </select>
            <label><input type="checkbox" class="owned-only"> 只看收藏</label>
            <span class="collection-count">星願收藏 <span></span></span>
          </div>
          <div class="wardrobe-pieces" role="group" aria-label="選擇裝扮預覽"></div>
          <button class="wardrobe-apply gold" type="button"></button>
          <button class="wardrobe-position gold" type="button" hidden>調整位置</button>
          <p class="wardrobe-feedback" role="status" aria-live="polite"></p>
          <div class="wardrobe-earn"><span>他人的每顆星，首次回覆得 <b>5 金幣</b></span><a href="#stars">前往星空 <span aria-hidden="true">↗</span></a></div>
        </section>
      </div>
    </section>`,
    '.close'
  );
  modal.dataset.room = 'wardrobe';
  const node = modal.querySelector('.wardrobe');
  paintDetailIcons(node);
  const view = {
    node,
    category: initialItem?.category || 'background',
    selected: initialItem?.id || null,
    catalog: null,
    catalogError: false,
    busy: false,
    message: ''
  };
  wardrobeView = view;
  node.querySelector('.wardrobe-landscape').addEventListener('travelerart', () => {
    if (currentWardrobe(view)) updateWardrobePreviewLabel(view);
  });
  function filterPieces() {
    view.selected = null;
    view.message = '';
    refreshWardrobe();
  }
  node.querySelector('.owned-only').onchange = filterPieces;
  node.querySelector('.wardrobe-price').onchange = filterPieces;
  if (!usingAccount() && !demoMode) {
    node.querySelector('.wardrobe-earn').innerHTML =
      '<span>登入後可回信賺金幣，展示模式也可試玩。</span>';
  }
  node.querySelector('.wardrobe-apply').onclick = () => saveWardrobeSelection(view);
  node.querySelector('.wardrobe-position').onclick = () => openDecorEditor();
  node.querySelector('.wardrobe-replay').onclick = () =>
    playForestEffect(node.querySelector('.wardrobe-landscape'), view.selected);
  node.querySelector('.wardrobe-retry').onclick = async (event) => {
    const retry = event.currentTarget;
    retry.disabled = true;
    try {
      if (readError) await reloadData();
      if (!view.catalog) await fetchWardrobeItems(view);
      if (currentWardrobe(view)) render();
    } finally {
      retry.disabled = false;
    }
  };
  node.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || view.busy) return;
    if (button.dataset.category) {
      view.category = button.dataset.category;
      view.selected = null;
    } else if (button.dataset.piece) {
      view.selected = button.dataset.piece;
    } else return;
    view.message = '';
    refreshWardrobe();
  });
  void fetchWardrobeItems(view);
}

function currentWardrobe(view) {
  return (
    view &&
    view === wardrobeView &&
    view.node.isConnected &&
    modal.open &&
    modal.dataset.room === 'wardrobe'
  );
}

function updateWardrobePreviewLabel(view) {
  const { node, category, selected } = view;
  const state = node.querySelector('.preview-traveler')?.dataset.artStatus;
  node.querySelector('.wardrobe-preview-label').textContent = state === 'loading'
    ? '正在試戴…' : state === 'error' ? '造型圖片暫時無法載入'
    : data.personal.equipped[category] === selected ? '使用中' : wardrobeCategories[category] + '預覽';
}

async function fetchWardrobeItems(view) {
  view.catalogError = false;
  refreshWardrobe();
  try {
    view.catalog = await loadWardrobeCatalog();
  } catch {
    view.catalogError = true;
  }
  if (currentWardrobe(view)) refreshWardrobe();
}

function wardrobePieceMarkup(item) {
  const id = esc(item.id);
  let swatch;
  if (item.category === 'background')
    swatch = `<span class="forest-art" data-background="${id}"><i class="terrain"></i></span>`;
  else if (item.category === 'outfit') swatch = '<canvas width="26" height="34"></canvas>';
  else if (item.category === 'effect' && item.id !== 'quiet')
    swatch = '<canvas class="effect-icon" width="160" height="120"></canvas>';
  else if (item.category === 'accessory' && item.id !== 'bare')
    swatch = '<canvas width="168" height="168"></canvas>';
  else if (item.category === 'decor' && item.id !== 'none')
    swatch = '<canvas width="76" height="68"></canvas>';
  else swatch = '<i class="wardrobe-empty-mark"></i>';
  return `<button type="button" class="wardrobe-piece" data-piece="${id}" data-price="${item.price}" aria-pressed="false">
    <span class="wardrobe-swatch" aria-hidden="true">${swatch}</span>
    <span class="wardrobe-piece-label">${esc(item.name)}</span><small></small></button>`;
}

function refreshWardrobe() {
  const view = wardrobeView;
  if (!currentWardrobe(view)) return;
  const { node, catalog, category } = view;
  const unavailable = view.catalogError || readError;
  const pending = loading || !catalog || !data.personal;
  const status = node.querySelector('.wardrobe-loading');
  status.hidden = !pending && !unavailable;
  status.textContent = unavailable ? '裝扮收藏暫時無法讀取。' : '正在打開裝扮收藏…';
  node.querySelector('.wardrobe-retry').hidden = !unavailable;
  node.querySelector('.wardrobe-layout').hidden = pending || unavailable;
  node.querySelector('[data-balance]').textContent =
    data.personal && !readError && !loading ? String(data.personal.coins) : '—';
  if (unavailable || pending) return;

  const { coins, equipped, owned } = data.personal;
  const ownedOnly = node.querySelector('.owned-only');
  const price = node.querySelector('.wardrobe-price');
  ownedOnly.disabled = view.busy;
  price.disabled = view.busy;
  const available = catalog.filter(
    (item) => item.category === category && (!ownedOnly.checked || owned.includes(item.id))
  );
  const prices = new Set(available.map((item) => item.price));
  for (const option of price.options) {
    option.disabled = !!option.value && !prices.has(Number(option.value));
  }
  // A new category or owned-only view might have no pieces at the previous price.
  if (!prices.has(Number(price.value))) price.value = '';
  const pieces = available
    .filter((item) => !price.value || item.price === Number(price.value))
    .sort((a, b) => a.price - b.price);
  const collection = catalog.filter((item) => item.collection);
  node.querySelector('.collection-count span').textContent =
    `${collection.filter((item) => owned.includes(item.id)).length} / ${collection.length}`;
  const selected = pieces.find((item) => item.id === (view.selected || equipped[category])) || pieces[0];
  if (!selected) return;
  view.selected = selected.id;
  for (const tab of node.querySelectorAll('[data-category]')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.category === category));
    tab.disabled = view.busy;
  }
  const list = node.querySelector('.wardrobe-pieces');
  const listKey = pieces.map((item) => item.id).join(',');
  if (list.dataset.items !== listKey) {
    list.dataset.items = listKey;
    list.innerHTML = pieces.map(wardrobePieceMarkup).join('');
    for (const button of list.children) {
      if (category === 'background') {
        addSky(button.querySelector('.forest-art'), button.dataset.piece);
        continue;
      }
      const canvas = button.querySelector('canvas');
      if (!canvas) continue;
      if (category === 'outfit') paintTraveler(canvas, 'down', 0, button.dataset.piece);
      else if (category === 'accessory')
        illustrate(canvas.getContext('2d'), button.dataset.piece, 2, 2, 164, 164);
      else if (category === 'effect') paintEffect(canvas, button.dataset.piece, 0.55);
      else paintForestDecor(canvas, button.dataset.piece);
    }
    const activeButton = Array.from(list.children).find(
      (button) => button.dataset.piece === selected.id
    );
    list.scrollTop = activeButton ? activeButton.offsetTop - 3 : 0;
  }
  for (const [index, button] of [...list.children].entries()) {
    const piece = pieces[index];
    const active = equipped[category] === piece.id;
    button.disabled = view.busy;
    button.classList.toggle('collected', owned.includes(piece.id));
    button.setAttribute('aria-pressed', String(piece.id === selected.id));
    button.querySelector('small').textContent = active
      ? '使用中'
      : owned.includes(piece.id)
        ? '已收藏'
        : `${wardrobeTiers[piece.price]} ${piece.price} 金幣`;
  }
  const applied = equipped[category] === selected.id;
  const collected = owned.includes(selected.id);
  const missing = collected ? 0 : Math.max(0, selected.price - coins);
  const preview = node.querySelector('.wardrobe-landscape');
  renderForestPreview(preview, { ...equipped, [category]: selected.id }, category);
  const replay = node.querySelector('.wardrobe-replay');
  replay.hidden = category !== 'effect' || selected.id === 'quiet';
  if (!replay.hidden) playForestEffect(preview, selected.id);
  updateWardrobePreviewLabel(view);
  node.querySelector('.wardrobe-piece-name').textContent = selected.name;
  const apply = node.querySelector('.wardrobe-apply');
  const position = node.querySelector('.wardrobe-position');
  position.hidden = !(applied && category === 'decor' && selected.id !== 'none');
  position.disabled = view.busy;
  apply.hidden = !position.hidden;
  apply.disabled = applied || missing > 0 || view.busy;
  if (view.busy) apply.textContent = '套用中…';
  else if (applied) apply.textContent = '已套用';
  else if (missing) apply.textContent = `還差 ${missing} 金幣即可解鎖`;
  else if (collected) apply.textContent = '套用到森林';
  else apply.textContent = `用 ${selected.price} 金幣解鎖並套用`;
  node.querySelector('.wardrobe-feedback').textContent = view.message;
}

async function saveWardrobeSelection(view) {
  if (!currentWardrobe(view) || view.busy) return;
  const item = view.catalog?.find((piece) => piece.id === view.selected);
  if (!item) return;
  view.busy = true;
  view.message = '';
  refreshWardrobe();
  try {
    await equipWardrobeItem(item.id);
    if (currentWardrobe(view)) {
      view.message =
        item.category === 'effect' && item.id !== 'quiet'
          ? '回到森林，點「施放特效」即可重播。'
          : `已套用「${item.name}」。`;
    }
  } catch (error) {
    if (currentWardrobe(view))
      view.message = error instanceof FormIssue ? error.message : '裝扮未能儲存，請再試一次。';
  } finally {
    view.busy = false;
    if (currentWardrobe(view)) refreshWardrobe();
  }
}
