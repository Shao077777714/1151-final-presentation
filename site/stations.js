const stations = [
  {
    id: 'shop',
    name: '裝扮商城',
    use: '挑選及試穿',
    accent: '#f1be79',
    station: true,
    open: openWardrobe
  },
  { id: 'wish', name: '星願機', use: '探索星願收藏', accent: '#8ee9e2', station: true, open: openWish }
];

function drawStation(canvas, id) {
  canvas.width = 120;
  canvas.height = 110;
  const ctx = canvas.getContext('2d');
  const dark = '#342337';
  function shape(d, color, stroke = dark, width = 1.5) {
    const p = new Path2D(d);
    ctx.fillStyle = color;
    ctx.fill(p);
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke(p);
    }
  }
  function rect(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  function orb(x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  shape('M4 96Q39 78 114 91Q120 105 54 107Q9 104 4 96', '#20152877', null);
  if (id === 'shop') {
    shape('M15 97V31H105V97Z', '#754133');
    rect(22, 37, 76, 42, '#492738');
    rect(20, 40, 5, 40, '#d88d55');
    rect(94, 40, 5, 40, '#dd9556');
    rect(26, 44, 67, 4, '#fdc675');
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(30 + i * 21, 46);
      shape(
        'M9 1V5L1 10L-2 16L3 19L5 16V29H16V16L19 19L22 16L18 9L11 5V1Z',
        ['#5dbea7', '#ebac54', '#cf7795'][i]
      );
      rect(7, 9, 7, 3, '#ffecae');
      ctx.restore();
    }
    shape('M10 73H110V80H10Z', '#eead6a');
    rect(15, 81, 90, 13, '#874439');
    for (let i = 0; i < 8; i++) rect(19 + i * 11, 82, 3, 13, '#ac6150');
    shape('M23 9H96L113 34H7Z', '#f2cf91');
    for (let i = 0; i < 7; i++) {
      const x = 8 + i * 15;
      const fill = i % 2 ? '#ffe0a1' : '#c2574a';
      shape('M' + (24 + i * 10) + ' 10h10L' + (x + 15) + ' 34H' + x + 'Z', fill, null);
      shape('M' + x + ' 33h15v5q-7 9 -15 0Z', fill);
    }
    shape('M46 5H74L78 11L74 22H46L42 13Z', '#28474b', '#f6bd77', 2);
    shape('M60 5L63 11L70 13L63 15L60 21L57 15L50 13L57 11Z', '#ffde80', null);
    for (const x of [13, 107]) {
      rect(x - 1, 41, 2, 9, dark);
      orb(x, 53, 6, '#d68744');
      orb(x, 52, 4, '#ffe8a1');
    }
    return;
  }
  shape('M24 94L31 67H89L96 94L88 101H32Z', '#3c486c');
  shape('M32 92H88V98H32Z', '#df9761');
  shape('M36 68V80H84V68Z', '#f3c373');
  const glass = ctx.createRadialGradient(48, 27, 3, 60, 42, 34);
  glass.addColorStop(0, '#92ffed');
  glass.addColorStop(0.48, '#3686ad');
  glass.addColorStop(1, '#30275f');
  orb(60, 41, 35, dark);
  orb(60, 41, 33, '#e8b577');
  orb(60, 41, 30, glass);
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4,
      r = 9 + ((i * 37) % 19);
    orb(60 + Math.cos(a) * r, 41 + Math.sin(a) * r, i % 2 ? 0.8 : 1.5, '#d1ffff');
  }
  shape('M60 17L66 34L83 40L67 46L60 64L54 47L37 40L54 34Z', '#ffda7c', '#fff5c0');
  shape('M60 22L60 40L42 40L56 36ZM60 40H78L64 44L60 58Z', '#fff9e4', null);
  shape('M37 29Q44 15 56 16Q45 21 40 32Z', '#c4ffff', null);
  shape('M49 10L52 4H68L72 10Z', '#f1b86a');
  rect(43, 81, 34, 10, dark);
  rect(48, 83, 24, 3, '#80e0cf');
  for (const x of [35, 85]) orb(x, 86, 3, '#ffeaaf');
}

function addStationObject(place, spot, approachStation) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'station-object';
  button.dataset.station = place.id;
  button.setAttribute('aria-label', '靠近' + place.name);
  button.style.left = spot.label[0] + 'px';
  button.style.top = spot.y - 26 + 'px';
  button.onclick = approachStation;
  const canvas = document.createElement('canvas');
  drawStation(canvas, place.id);
  button.append(canvas);
  document.getElementById('landmarks').append(button);
}

let wishView;
function openWish() {
  openDialog(
    '星願機',
    `
    <section class="wish-studio">
      <div class="wish-scene"><canvas class="wish-orb" aria-hidden="true"></canvas><div class="wish-preview" hidden></div></div>
      <p class="wish-count"></p>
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
  drawStation(node.querySelector('canvas'), 'wish');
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
    `星願收藏 ${count} / ${items.length}　·　${coins} 金幣`;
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
  renderForestPreview(preview, { ...equipped, [item.category]: item.id });
  if (item.category === 'effect') playForestEffect(preview, item.id);
  status.textContent = `${wardrobeCategories[item.category]}　·　${item.name}　${view.message}`;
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
