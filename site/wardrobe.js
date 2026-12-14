const wardrobeCategories = {
  background: '背景',
  outfit: '服裝',
  decor: '裝飾'
};

const wardrobeCoin = '<span class="wardrobe-coin" aria-hidden="true">✦</span>';
let wardrobeView;

function openWardrobe() {
  openDialog(
    '森林裝扮',
    `<section class="wardrobe">
      <div class="wardrobe-purse" aria-label="金幣餘額">${wardrobeCoin}<b data-balance>—</b><span>金幣</span></div>
      <p class="wardrobe-loading" role="status">正在打開裝扮收藏…</p>
      <button type="button" class="wardrobe-retry secondary" hidden>重新載入</button>
      <div class="wardrobe-layout" hidden>
        <figure class="wardrobe-frame">
          <div class="wardrobe-landscape" aria-hidden="true"></div>
          <figcaption><span class="wardrobe-preview-label"></span><strong class="wardrobe-piece-name"></strong></figcaption>
        </figure>
        <section class="wardrobe-inventory" aria-label="裝扮收藏">
          <div class="wardrobe-categories" role="group" aria-label="裝扮類別">
            ${Object.entries(wardrobeCategories).map(([key, label]) =>
              `<button type="button" data-category="${key}" aria-pressed="false">${label}</button>`
            ).join('')}
          </div>
          <div class="wardrobe-pieces" role="group" aria-label="選擇裝扮預覽"></div>
          <button class="wardrobe-apply gold" type="button"></button>
          <p class="wardrobe-feedback" role="status" aria-live="polite"></p>
          <div class="wardrobe-earn"><span>首次回覆別人的一顆星可得 <b>5 金幣</b>。</span><a href="#stars">前往星空 <span aria-hidden="true">↗</span></a></div>
        </section>
      </div>
    </section>`
  );
  modal.dataset.room = 'wardrobe';
  const node = modal.querySelector('.wardrobe');
  const view = {
    node,
    category: 'background',
    selected: null,
    catalog: null,
    catalogError: false,
    busy: false,
    message: ''
  };
  wardrobeView = view;
  node.querySelector('.wardrobe-apply').onclick = () => saveWardrobeSelection(view);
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
  return view && view === wardrobeView && view.node.isConnected &&
    modal.open && modal.dataset.room === 'wardrobe';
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
  else if (item.category === 'outfit')
    swatch = '<canvas width="26" height="34"></canvas>';
  else if (item.id !== 'none')
    swatch = '<canvas width="76" height="68"></canvas>';
  else swatch = '<i class="wardrobe-empty-mark"></i>';
  return `<button type="button" class="wardrobe-piece" data-piece="${id}" aria-pressed="false">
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
  node.querySelector('[data-balance]').textContent = data.personal && !readError && !loading
    ? String(data.personal.coins) : '—';
  if (unavailable || pending) return;

  const { coins, equipped, owned } = data.personal;
  const pieces = catalog.filter((item) => item.category === category);
  const selected = pieces.find((item) => item.id === (view.selected || equipped[category])) || pieces[0];
  if (!selected) return;
  view.selected = selected.id;
  for (const tab of node.querySelectorAll('[data-category]')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.category === category));
    tab.disabled = view.busy;
  }
  const list = node.querySelector('.wardrobe-pieces');
  if (list.dataset.category !== category) {
    list.dataset.category = category;
    list.innerHTML = pieces.map(wardrobePieceMarkup).join('');
    for (const button of list.children) {
      const canvas = button.querySelector('canvas');
      if (!canvas) continue;
      if (category === 'outfit') paintTraveler(canvas, 'down', 0, button.dataset.piece);
      else paintForestDecor(canvas, button.dataset.piece);
    }
  }
  for (const [index, button] of [...list.children].entries()) {
    const piece = pieces[index];
    const active = equipped[category] === piece.id;
    button.disabled = view.busy;
    button.setAttribute('aria-pressed', String(piece.id === selected.id));
    button.querySelector('small').textContent = active ? '使用中' :
      owned.includes(piece.id) ? '已收藏' : `${piece.price} 金幣`;
  }
  const applied = equipped[category] === selected.id;
  const collected = owned.includes(selected.id);
  const missing = collected ? 0 : Math.max(0, selected.price - coins);
  const preview = node.querySelector('.wardrobe-landscape');
  renderForestPreview(preview, { ...equipped, [category]: selected.id });
  node.querySelector('.wardrobe-preview-label').textContent = applied ? '目前裝扮' : '試裝預覽';
  node.querySelector('.wardrobe-piece-name').textContent = selected.name;
  const apply = node.querySelector('.wardrobe-apply');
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
      view.message = `已套用「${item.name}」。`;
      render();
    }
  } catch (error) {
    if (currentWardrobe(view))
      view.message = error instanceof FormIssue ? error.message : '裝扮未能儲存，請再試一次。';
  } finally {
    view.busy = false;
    if (currentWardrobe(view)) refreshWardrobe();
  }
}
