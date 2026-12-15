const roomView = {
  page: 0,
  date: '',
  mentor: '',
  openLetter: false,
  inbox: false,
  privateLetter: null,
  diaryId: null,
  newStar: null
};
const roomMeta = {
  stars: {
    en: 'STELLAR OBSERVATORY',
    instruction: '點開一顆星，讀讀旅人的心情，寫一封回信。'
  },
  meals: { en: 'WOODLAND TAVERN', instruction: '選一張桌牌，看看誰在等飯友。' },
  diary: { en: 'THE BOOK COTTAGE', instruction: '翻開書頁，留住今天的心情。' },
  booking: {
    en: 'MOONLIT TREEHOUSE',
    instruction: '翻一張邀約卡，查看師長的談話時段。'
  },
  ideas: {
    en: 'FOREST POST OFFICE',
    instruction: '公開提議可附議，老師寄來的個別通知請到「我的來信」查看。'
  }
};
function resetRoomView() {
  Object.assign(roomView, {
    page: 0,
    date: '',
    mentor: '',
    openLetter: false,
    inbox: false,
    privateLetter: null,
    diaryId: null,
    newStar: null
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
  const { slice, count } = pageOf(data.stars, 5);
  const positions = [
    [24, 41],
    [57, 26],
    [76, 61],
    [40, 73],
    [84, 18]
  ];
  const points = slice.map((_, i) => positions[i].join(',')).join(' ');
  const stars = slice
    .map((s, i) => {
      const [x, y] = positions[i];
      return `<button type="button" class="mood-star${roomView.newStar === s.id ? ' newborn' : ''}" data-action="read-star" data-id="${esc(s.id)}" style="--x:${x}%;--y:${y}%;--light:${moods[s.mood] || '#ffe3ac'}" aria-label="閱讀${esc(s.author)}的${esc(s.mood)}星"><span class="star-sigil" aria-hidden="true">✦</span><span class="star-label">${esc(s.mood)}</span></button>`;
    })
    .join('');
  roomView.newStar = null;
  return `<div class="sky-field play-area" aria-label="可點選的心情星"><div class="optics" aria-hidden="true"><span>N</span></div><div class="sky-plot"><svg class="constellation" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${points}" fill="none" vector-effect="non-scaling-stroke"/></svg>${stars || emptyProp('夜空還沒有心情星。發射第一顆星吧。')}</div></div>${roomFoot(`✧　${data.stars.length} 顆心情星`, pageControls(count, '片星空') + btn('✦　發射心情星', 'new-star', '', 'gold'))}`;
}
function mealRoom() {
  const { slice, count } = pageOf(data.meals, 2);
  const tables = slice
    .map((m, i) => {
      const left = m.capacity - m.others - Number(m.joined);
      return roomButton(
        'table',
        `<span class="table-pin">♨</span><strong>${esc(m.title)}</strong><small>${m.joined ? '已入座' : left ? `空位 ${left} / ${m.capacity}` : '已滿座'}</small>`,
        m.id,
        'table-sign table-' + i
      );
    })
    .join('');
  return `<div class="dining-floor play-area">${tables || emptyProp('還沒有飯局。開一桌，為飯友留個座位。')}</div>${roomFoot(`♨　${data.meals.length} 桌飯局`, pageControls(count, '區餐桌') + btn('＋　建立飯局', 'new-meal', '', 'gold'))}`;
}
function showTable(id) {
  const m = data.meals.find((x) => x.id === id);
  if (!m) return;
  const left = m.capacity - m.others - Number(m.joined);
  openDialog(
    esc(m.title),
    `<div class="ticket"><span class="ticket-type">${esc(m.kind)}</span><p>${mealText(m)}</p><div class="seat-count"><strong>${left}</strong> 個空位 ／ 共 ${m.capacity} 位</div><p class="helper">請在校園公共場所會合。</p>${btn(m.joined ? '退出飯局' : left ? '加入飯局' : '已額滿', m.joined ? 'leave' : 'join', m.id, 'gold', left === 0 && !m.joined)}</div>`
  );
}
function diaryRoom() {
  const pages = data.diary
    .filter((d) => !diaryFilter || d.date === diaryFilter)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (roomView.diaryId) {
    const index = pages.findIndex((d) => d.id === roomView.diaryId);
    if (index >= 0) roomView.page = index;
  }
  const { slice, count } = pageOf(pages, 1),
    entry = slice[0];
  roomView.diaryId = entry?.id || null;
  const [year, month, date] = (entry?.date || day()).split('-');
  const contents = entry
    ? `<div class="page-caption">${esc(year)} 年 ${esc(month)} 月</div><div class="journal-day">${esc(date)}<span>日</span></div><div class="journal-mood">✧　${esc(entry.mood)}</div>`
    : `<div class="book-flower">❦</div><p>我的日記</p>`;
  return `<div class="journal-stage play-area"><div class="open-book"><div class="book-left"><div class="book-ribbon"></div>${contents}<label class="date-filter" for="diary-date">依日期找書頁<input id="diary-date" type="date" value="${esc(diaryFilter)}"></label>${diaryFilter ? btn('顯示全部', 'clear-filter', '', 'text-button') : ''}</div><article class="book-right"><div class="page-caption">私人手記</div>${entry ? `<p class="journal-text">${esc(entry.text)}</p><div class="ink-actions">${btn('編輯', 'edit-diary', entry.id, 'text-button')}${btn('刪除', 'delete-diary', entry.id, 'text-button')}</div>` : `<p class="journal-text">${diaryFilter ? '這天沒有日記，可以改選日期。' : '書頁還空著，寫下今天的第一句話吧。'}</p>`}<small class="folio-number">—　${entry ? roomView.page + 1 : '✧'}　—</small></article></div></div>${roomFoot(usingAccount() ? '私人日記 · 帳號保存' : '私人日記 · 僅存於這個瀏覽器', pageControls(count, '頁') + btn('✎　新增日記', 'new-diary', '', 'gold'))}`;
}
function bookingRoom() {
  const mine = data.booking.filter((b) => b.mine);
  const cards = mentors
    .map((name, i) =>
      roomButton(
        'mentor',
        `<span class="oracle-art" aria-hidden="true"><i></i><b>${i ? '☾' : '☀'}</b><i></i></span><strong>${esc(name)}</strong><small>翻卡查看時段</small>`,
        name,
        'oracle-card oracle-' + i
      )
    )
    .join('');
  let content = `<div class="oracle-deck">${cards}</div>`;
  if (roomView.mentor) {
    if (!roomView.date || roomView.date < schoolDay(1) || roomView.date > schoolDay(14)) {
      let n = 1;
      while (n <= 14 && !allowedSlots(roomView.mentor, schoolDay(n)).length) n++;
      roomView.date = schoolDay(n > 14 ? 1 : n);
    }
    const choices = allowedSlots(roomView.mentor, roomView.date);
    const slots = choices
      .map((time) => {
        const used = data.booking.some(
          (b) =>
            b.mentor === roomView.mentor &&
            b.date === roomView.date &&
            b.time === time
        );
        return `<button class="slot" data-room="reserve" data-id="${esc(time)}" ${used ? 'disabled' : ''}>${esc(time)}${used ? '<small>已預約</small>' : ''}</button>`;
      })
      .join('');
    const available = choices.some(
      (time) =>
        !data.booking.some(
          (b) =>
            b.mentor === roomView.mentor &&
            b.date === roomView.date &&
            b.time === time
        )
    );
    content = `<div class="schedule-card"><div class="schedule-head"><strong>${esc(roomView.mentor)}</strong>${roomButton('deck', '重選師長', '', 'text-button')}</div><label for="visit-date">選擇約談日期（台灣時間）<input id="visit-date" type="date" min="${schoolDay(1)}" max="${schoolDay(14)}" value="${esc(roomView.date)}"></label><div class="slots">${slots}</div><p class="helper">${available ? '點選時段，確認這次模擬約談。' : '這天沒有可用時段，請改選日期或師長。'}</p></div>`;
  }
  return `<div class="tree-stage play-area">${content}</div>${roomFoot('虛構師長 · 模擬約談', roomButton('appointments', `我的約談（${mine.length}）`, '', 'gold'))}`;
}
function reserveSlot(time) {
  const mentor = roomView.mentor,
    date = roomView.date;
  form(
    '確認約談時段',
    usingAccount()
      ? '這張模擬邀約將保存到你的帳號。'
      : '這張邀約只會存入本機的模擬預約。',
    `<div class="appointment-slip"><strong>${esc(mentor)}</strong><p>${esc(date)}　${esc(time)}</p></div>`,
    '送出約談申請',
    (s) => {
      if (
        !allowedSlots(mentor, date, s.availability).includes(time) ||
        s.booking.some(
          (b) => b.mentor === mentor && b.date === date && b.time === time
        )
      )
        throw new FormIssue('此時段已無法預約，請重新選擇。');
      s.booking.unshift({
        id: crypto.randomUUID(),
        mentor,
        date,
        time,
        mine: true
      });
      return { action: 'book', ...s.booking[0] };
    },
    '模擬約談已送出，可在「我的約談」查看。'
  );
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
  const painters = {
    stars: starRoom,
    meals: mealRoom,
    diary: diaryRoom,
    booking: bookingRoom,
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
}
function handleRoomAction(action, id) {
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
    case 'table':
      showTable(id);
      return;
    case 'unseal':
      roomView.openLetter = id;
      break;
    case 'fold':
      roomView.openLetter = false;
      break;
    case 'mentor':
      if (roomView.mentor !== id) roomView.date = '';
      roomView.mentor = id;
      break;
    case 'deck':
      roomView.mentor = '';
      break;
    case 'reserve':
      reserveSlot(id);
      return;
    case 'appointments':
      openDialog(
        '我的約談',
        data.booking
          .filter((b) => b.mine)
          .map(
            (b) =>
              `<article class="appointment-slip"><small>模擬申請 · 已送出</small><p>${esc(b.mentor)}　${esc(b.date)}　${esc(b.time)}</p></article>`
          )
          .join('') ||
          '<p class="helper">還沒有申請。翻開師長邀約卡就能查看時段。</p>'
      );
      return;
    default:
      return;
  }
  render();
  if (
    selected === 'diary' &&
    ['previous', 'next'].includes(action) &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    const page = panel.querySelector('.book-right');
    page?.animate(
      [
        {
          transform:
            'perspective(650px) rotateY(' +
            (action === 'next' ? '-18' : '18') +
            'deg)',
          opacity: 0.68
        },
        { transform: 'none', opacity: 1 }
      ],
      { duration: 260, easing: 'ease-out' }
    );
  }
  const focus = {
    mentor: '#visit-date',
    deck: '[data-room="mentor"]',
    unseal: '.letter-paper button:not(:disabled)',
    fold: '.envelope'
  };
  const nextFocus =
    panel.querySelector(
      focus[action] || `[data-room="${action}"]:not(:disabled)`
    ) || panel.querySelector('.room-pager button:not(:disabled)');
  nextFocus?.focus({ preventScroll: true });
}
