const stations = [
  {
    id: 'shop',
    name: '裝扮商城',
    use: '挑選及試穿',
    accent: '#f1be79',
    station: true,
    open: openWardrobe
  },
  { id: 'wish', name: '星願機', use: '探索星願收藏', accent: '#8ee9e2', station: true, open: openWish },
  { id: 'board', name: '校園布告欄', use: '閱讀學校公告', accent: '#f4d99d', station: true, open: openNoticeBoard }
];

function addStationObject(place, spot, approachStation) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'station-object';
  button.dataset.station = place.id;
  button.setAttribute('aria-label', '靠近' + place.name);
  button.style.left = spot.label[0] + 'px';
  button.style.top = spot.base + 'px';
  button.style.height = spot.height + 'px';
  button.onclick = approachStation;
  if (place.id === 'board') {
    const board = new Image();
    board.alt = '';
    board.src = './assets/campus-board.webp';
    button.append(board);
  } else {
    const canvas = document.createElement('canvas');
    paintStation(canvas, place.id);
    button.append(canvas);
  }
  document.getElementById('landmarks').append(button);
  return button;
}

let wishView;
function openWish() {
  openDialog(
    '星願機',
    `
    <section class="wish-studio">
      <div class="wish-scene"><div class="wish-halo" aria-hidden="true"></div><canvas class="wish-orb" aria-hidden="true"></canvas><div class="wish-preview" hidden></div></div>
      <div class="wish-ledger"><span class="wish-count"></span><span class="wish-wealth">${detailIcon('coin')}<b></b>金幣</span></div>
      <div role="status" class="wish-message">正在展開圖鑑…</div>
      <div class="wish-actions">
        <button type="button" class="gold" id="discover" disabled>免費揭曉</button>
        <button type="button" class="gold" id="wish-buy" hidden></button>
      </div>
      <div class="wish-footer"><span>揭曉免費，確認收藏才會扣金幣。</span><button type="button" id="wish-shop">逛商城 ›</button></div>
    </section>`
  );
  modal.dataset.room = 'wish';
  const node = modal.querySelector('.wish-studio');
  paintDetailIcons(node);
  paintStation(node.querySelector('canvas'), 'wish');
  const view = { node, items: [], item: null, busy: false, message: '' };
  wishView = view;
  node.querySelector('#wish-shop').onclick = () => openWardrobe(view.item);
  const next = node.querySelector('#discover');
  async function load() {
    next.disabled = true;
    try {
      view.items = (await loadWardrobeCatalog()).filter((item) => item.collection);
      if (readError) await reloadData();
      if (readError) throw new FormIssue('資料讀取失敗');
      if (wishView === view) refreshWish();
    } catch {
      node.querySelector('.wish-message').textContent = '暫時無法讀取收藏。';
      next.disabled = false;
      next.textContent = '重新載入';
      next.onclick = load;
    }
  }
  function reveal() {
    if (view.busy || loading) return;
    const remaining = view.items.filter(
      (item) => !data.personal.owned.includes(item.id) && item !== view.item
    );
    if (!remaining.length) return;
    view.item = remaining[Math.floor(Math.random() * remaining.length)];
    view.message = '';
    refreshWish();
    const preview = node.querySelector('.wish-preview');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      preview.animate(
        [
          { opacity: 0.25, transform: 'scale(.92)' },
          { opacity: 1, transform: 'scale(1)' }
        ],
        { duration: 420, easing: 'ease-out' }
      );
  }
  view.reveal = reveal;
  node.querySelector('#wish-buy').onclick = async () => {
    if (view.busy || !view.item || loading || readError) return;
    view.busy = true;
    refreshWish();
    try {
      await equipWardrobeItem(view.item.id);
      view.message = '已收藏並套用' + (view.item.category === 'effect' ? '，回到森林即可施放。' : '。');
    } catch (error) {
      view.message = error instanceof FormIssue ? error.message : '暫時無法兌換，請重試。';
    } finally {
      view.busy = false;
      if (wishView === view) refreshWish();
    }
  };
  void load();
}

function refreshWish() {
  const view = wishView;
  if (!view?.node.isConnected || !modal.open || !view.items.length || !data.personal) return;
  const { node, item, items, busy } = view;
  const { owned, coins, equipped } = data.personal;
  const count = items.filter((entry) => owned.includes(entry.id)).length;
  const next = node.querySelector('#discover'),
    buy = node.querySelector('#wish-buy');
  const status = node.querySelector('.wish-message');
  node.querySelector('.wish-count').textContent =
    `星願收藏　${count} / ${items.length}`;
  node.querySelector('.wish-wealth b').textContent = coins;
  next.disabled = busy || loading || readError;
  next.onclick = view.reveal;
  next.textContent = item ? '免費換一件' : '免費揭曉';
  next.hidden = items.every((entry) => entry === item || owned.includes(entry.id));
  status.textContent =
    count === items.length ? '已集滿所有星願收藏。' : '探索 100 件森林收藏，先看效果再決定。';
  if (!item) return;
  const preview = node.querySelector('.wish-preview');
  node.querySelector('.wish-orb').hidden = true;
  preview.hidden = false;
  renderForestPreview(preview, { ...equipped, [item.category]: item.id }, item.category);
  if (item.category === 'effect') playForestEffect(preview, item.id);
  status.innerHTML = `<span class="wish-type">${wardrobeCategories[item.category]}</span><strong>${esc(item.name)}</strong>`;
  if (view.message) {
    const note = document.createElement('small');
    note.textContent = view.message;
    status.append(note);
  }
  if (item.category === 'effect') {
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'replay-wish';
    replay.textContent = '重播';
    replay.onclick = () => playForestEffect(preview, item.id);
    status.append(replay);
  }
  buy.hidden = owned.includes(item.id);
  buy.disabled = busy || coins < item.price || readError || loading;
  buy.textContent = busy
    ? '套用中…'
    : coins < item.price
      ? `還差 ${item.price - coins} 金幣`
      : `用 ${item.price} 金幣收藏並套用`;
}
document.getElementById('play-effect').onclick = () => {
  const id = data.personal?.equipped.effect;
  playForestEffect(document.getElementById('walker'), id);
};
