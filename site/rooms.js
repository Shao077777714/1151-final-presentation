const roomView = {
  page: 0,
  openLetter: false,
  inbox: false,
  privateLetter: null,
  diaryId: null
};
const roomMeta = {
  stars: {
    en: 'STELLAR OBSERVATORY',
    instruction: '拖曳星空，尋找一顆讓你停下來的星。'
  },
  diary: { en: 'THE BOOK COTTAGE', instruction: '輕點書頁下角，翻閱留在這裡的日常。' },
  ideas: {
    en: 'FOREST POST OFFICE',
    instruction: '公開提議可附議，老師寄來的個別通知請到「我的來信」查看。'
  }
};
function resetRoomView() {
  StarDome.reset();
  Treehouse.reset();
  MealHall.reset();
  Object.assign(roomView, {
    page: 0,
    openLetter: false,
    inbox: false,
    privateLetter: null,
    diaryId: null
  });
  diaryFilter = '';
}
function pageOf(items, size) {
  const count = Math.max(1, Math.ceil(items.length / size));
  roomView.page = Math.max(0, Math.min(roomView.page, count - 1));
  return {
    slice: items.slice(roomView.page * size, (roomView.page + 1) * size),
    count
  };
}
function pageControls(count, label) {
  if (count < 2) return '';
  return `<nav class="room-pager" aria-label="${label}"><button data-room="previous" aria-label="上一${label}" ${roomView.page === 0 ? 'disabled' : ''}>‹</button><span>${roomView.page + 1} / ${count}</span><button data-room="next" aria-label="下一${label}" ${roomView.page === count - 1 ? 'disabled' : ''}>›</button></nav>`;
}
function roomButton(action, label, id = '', classes = 'prop') {
  return `<button type="button" class="${classes}" data-room="${action}" data-id="${esc(id)}">${label}</button>`;
}
function roomFoot(note, controls) {
  return `<footer class="room-foot"><span>${note}</span><div>${controls}</div></footer>`;
}
function emptyProp(text) {
  return `<p class="scene-empty">${text}</p>`;
}
function starRoom() {
  return StarDome.markup(data.stars);
}
function diaryRoom() {
  const pages = data.diary
    .filter((d) => !diaryFilter || d.date === diaryFilter)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (roomView.diaryId) {
    const index = pages.findIndex((d) => d.id === roomView.diaryId);
    if (index >= 0) roomView.page = index;
  }
  const { slice, count } = pageOf(diaryFilter ? pages : [...pages, null], 1),
    entry = slice[0];
  roomView.diaryId = entry?.id || null;
  const [year, month, date] = (entry?.date || day()).split('-');
  const contents = entry
    ? `<div class="page-caption">${esc(year)} 年 ${esc(month)} 月</div><div class="journal-day">${esc(date)}<span>日</span></div><div class="journal-mood">✧　${esc(entry.mood)}</div>`
    : `<div class="book-flower">❦</div><p>新的篇章</p><small class="blank-page-date">${esc(year)} · ${esc(month)} · ${esc(date)}</small>`;
  return `<div class="journal-stage play-area"><div class="open-book" tabindex="-1" aria-label="日記書本"><div class="book-left"><div class="book-ribbon" aria-hidden="true"></div>${contents}<label class="date-filter" for="diary-date">依日期找書頁<input id="diary-date" type="date" value="${esc(diaryFilter)}"></label>${diaryFilter ? btn('顯示全部', 'clear-filter', '', 'text-button') : ''}</div><article class="book-right"><div class="page-caption">私人手記</div>${entry ? `<p class="journal-text">${esc(entry.text)}</p><div class="ink-actions">${btn('編輯', 'edit-diary', entry.id, 'text-button')}${btn('刪除', 'delete-diary', entry.id, 'text-button')}</div>` : `<p class="journal-text">${diaryFilter ? '這天沒有日記，可以改選日期。' : '這一頁，留給下一段日常。\n\n不必是特別的一天，想記下的都值得留下。'}</p>${diaryFilter ? '' : btn('✎　在這一頁寫日記', 'new-diary', '', 'text-button blank-page-write')}`}<small class="folio-number">—　${roomView.page + 1}　—</small></article><span class="book-spine" aria-hidden="true"></span><button type="button" class="book-corner corner-previous" data-room="previous" aria-label="翻到上一頁" ${roomView.page === 0 ? 'disabled' : ''}>‹</button><button type="button" class="book-corner corner-next" data-room="next" aria-label="翻到下一頁" ${roomView.page === count - 1 ? 'disabled' : ''}>›</button></div><span class="book-turn-status" role="status" aria-live="polite"></span></div>${roomFoot(usingAccount() ? '私人日記 · 帳號保存' : '私人日記 · 僅存於這個瀏覽器', pageControls(count, '頁') + btn('✎　新增日記', 'new-diary', '', 'gold'))}`;
}
function mailRoom() {
  const letters = data.letters || [];
  const unread = letters.filter((item) => !item.read).length;
  const tabs = `<nav class="mail-tabs" aria-label="信件類別">
    <button type="button" data-room="proposals" aria-pressed="${!roomView.inbox}">匿名提議</button>
    <button type="button" data-room="inbox" aria-pressed="${roomView.inbox}">我的來信${unread && !roomView.privateLetter ? ' · ' + unread : ''}</button>
  </nav>`;
  if (roomView.inbox) {
    const back = roomView.privateLetter ? roomButton('inbox', '‹ 回到來信', '', 'gold') : '';
    return tabs + studentMail() + roomFoot(`✉　${letters.length} 封個別通知`, back);
  }
  if (roomView.openLetter) {
    const index = data.ideas.findIndex(
      (idea) => idea.id === roomView.openLetter
    );
    if (index >= 0) roomView.page = index;
    else roomView.openLetter = false;
  }
  const { slice, count } = pageOf(data.ideas, 1),
    letter = slice[0];
  const envelope = letter
    ? roomButton(
        'unseal',
        `<span class="envelope-fold"></span><span class="envelope-to">致　校園裡的旅人</span><span class="wax-seal">✦</span><small>點選拆信</small>`,
        letter.id,
        'envelope'
      )
    : '';
  const opened =
    letter && roomView.openLetter
      ? `<article class="letter-paper"><div class="letter-head"><span>匿名校園來信</span><span class="postmark">${esc(letter.status)}</span></div><p tabindex="0">${esc(letter.text)}${letter.reply ? `<span class="official-reply"><b>校方回覆</b>${esc(letter.reply)}</span>` : ''}</p><div class="letter-sign">${btn(`${letter.voted ? '已附議' : '蓋章附議'} · ${letter.votes}`, 'vote', letter.id, 'stamp-button', letter.voted)}${roomButton('fold', '收起信件', '', 'text-button')}</div></article>`
      : '';
  return tabs + `<div class="post-stage play-area">${opened || envelope || emptyProp('信箱目前是空的。投進第一封校園提議吧。')}${btn('✎　投遞提議', 'new-idea', '', 'mail-slot-action')}</div>${roomFoot(`✉　${data.ideas.length} 封匿名來信`, pageControls(count, '封'))}`;
}
function renderRoom(place) {
  DiaryBook.stop();
  StarDome.unmount();
  if (place.id === 'meals') {
    if (!loading && !readError) return MealHall.mount(panel);
    MealHall.reset();
    panel.innerHTML = '<h2 id="module-title" class="room-heading">森林餐酒館</h2>' +
      emptyProp(loading ? '正在讀取飯局…' : '暫時無法讀取飯局。' + roomButton('retry', '重新載入', '', 'text-button'));
    return;
  }
  if (place.id === 'booking') {
    if (!loading && !readError) return Treehouse.mount(panel);
    panel.innerHTML = '<h2 id="module-title" class="room-heading">占卜樹屋</h2>' +
      emptyProp(loading ? '正在讀取約談時段…' : '暫時無法讀取時段。' + roomButton('retry', '重新載入', '', 'text-button'));
    return;
  }
  const painters = {
    stars: starRoom,
    diary: diaryRoom,
    ideas: mailRoom
  };
  const content = loading
    ? emptyProp('正在讀取森林資料…')
    : readError
      ? emptyProp(
          usingAccount()
            ? '無法載入帳號資料，請確認連線後再試。'
            : '無法讀取本機資料，請確認瀏覽器設定後重試。'
        )
      : painters[place.id]();
  const meta = roomMeta[place.id];
  const instruction = place.id === 'ideas' && roomView.inbox
    ? '個別通知只送給你。打開信件後，寄件老師會看到已讀狀態。'
    : meta.instruction;
  panel.innerHTML = `<header class="room-heading"><div class="room-kicker"><span>✧</span> ${meta.en}</div><h2 id="module-title">${place.name}</h2><p>${instruction}</p></header>${content}<span class="data-mark">${demoMode ? '虛構展示' : usingAccount() ? '帳號保存' : '本機原型'}</span>`;
  if (place.id === 'stars' && !loading && !readError) StarDome.mount(panel, data.stars);
}
function handleRoomAction(action, id) {
  if (selected === 'meals') return MealHall.action(action, id);
  if (selected === 'booking') return Treehouse.action(action, id);
  const turningDiary = selected === 'diary' && ['previous', 'next'].includes(action);
  if (turningDiary && DiaryBook.busy()) return;
  const previousSpread = turningDiary ? DiaryBook.snapshot(panel) : null;
  switch (action) {
    case 'read-letter':
      void readTeacherLetter(id);
      return;
    case 'proposals':
    case 'inbox':
      roomView.inbox = action === 'inbox';
      roomView.privateLetter = null;
      break;
    case 'previous':
    case 'next':
      roomView.page += action === 'next' ? 1 : -1;
      roomView.diaryId = null;
      roomView.openLetter = false;
      break;
    case 'unseal':
      roomView.openLetter = id;
      break;
    case 'fold':
      roomView.openLetter = false;
      break;
    default:
      return;
  }
  render();
  if (turningDiary && DiaryBook.turn(panel, action, previousSpread)) return;
  const focus = {
    unseal: '.letter-paper button:not(:disabled)',
    fold: '.envelope'
  };
  const nextFocus =
    panel.querySelector(
      focus[action] || `[data-room="${action}"]:not(:disabled)`
    ) || panel.querySelector('.room-pager button:not(:disabled)');
  nextFocus?.focus({ preventScroll: true });
}
